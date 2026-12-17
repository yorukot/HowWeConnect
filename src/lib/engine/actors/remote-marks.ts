/**
 * What stands for things that are too small to be seen where a whole continent or the Earth is in
 * view: places, ground stations, towers, and all satellites. A sign gives way as soon as the thing
 * itself is larger than it.
 */
import { type Object3D, Quaternion, Vector3 } from 'three';
import { CONSTELLATION, intoEarthAxes, type LowPlace, satelliteAt, servedBy } from '../../remote/orbits';
import aircraft from '../../remote/layout/aircraft.json';
import space from '../../remote/layout/space.json';
import { LOW_GATEWAYS, positionOf } from '../../remote/places';
import { aloneOf, type Remote } from '../../remote/state';
import { TOWERS, towerTop } from '../../remote/towers';
import { easeOut, lerp, saturate, smoothstep } from '../../world/math';
import type { View } from '../view';
import { GROUND_NODES, NODE_SHARES } from './remote-courses';
import { HIGH_POSE, lowShown, poseSatellite, poseVehicle } from './remote-layers';
import { handover, servedBefore } from './remote-lines';
import { type Sign, Sprites } from './remote-sprites';

const PLACES: readonly (readonly ['ship' | 'home' | 'station', number])[] = [
	['ship', 334],
	['home', 12],
	['station', 116]
];
const LOW_PLACES: readonly LowPlace[] = ['second', 'home', 'station'];
/** Length of a satellite with its wings in metres. */
const SPAN = { high: space.geostationary.size[2]!, low: space.low.size[0]! } as const;

/** Aircraft other than the first, which has its own mark on the map since the voyage over the ocean. */
const AIRCRAFT = ['second', 'overland'] as const;

const _at = new Vector3();
const _ahead = new Vector3();
const _quat = new Quaternion();
/** A number between 0 and 1 for each satellite, evenly spread: when it appears. */
const turnOf = (i: number) => (i * 0.618034) % 1;

export class RemoteMarks {
	readonly #signs: Sprites;

	constructor(parent: Object3D) {
		this.#signs = new Sprites(parent, CONSTELLATION.length + 64);
	}

	get count(): number {
		return this.#signs.count;
	}

	#mark(
		view: View,
		sign: Sign,
		at: Vector3,
		size: number,
		radius: number,
		alpha: number,
		ahead?: Vector3,
		blue = false,
		there = 1
	): void {
		if (alpha < 0.004 || view.behindEarth(at)) return;
		const pixels = size / view.metresPerPixel(at.distanceTo(view.position));
		// It stays until the thing itself is at least as large: the sign is two radii wide.
		const left = alpha * (1 - there * smoothstep(1.7, 3.2, pixels / radius));
		this.#signs.add(sign, at, radius, left, blue ? 0 : 1, ahead ?? null);
	}

	/** @param covered how much sky and sea hide of the map, and with it of the mark of the first aircraft */
	update(view: View, r: Remote, covered: number): void {
		const signs = this.#signs;
		signs.begin(view);
		const small = view.width < 640 ? 0.82 : 1;
		// Seen from within the air the sky is a sky, and not a map of it.
		const outside = smoothstep(8e4, 3.5e5, view.altitude);
		if (r.swarm > 0.004 && outside > 0) this.#swarm(view, r, outside, small);
		const serving = Math.max(r.satellites, r.links, r.orbits);
		if (serving > 0.004) this.#serving(view, r, outside, small);
		const others = r.marks * (1 - r.few);
		if (r.marks > 0.004)
			for (const [id, size] of PLACES) {
				positionOf(id, r.flown, _at);
				const alpha = id === 'home' ? r.marks : others;
				this.#mark(view, 'place', _at, size, 4.6 * small, alpha, undefined, false, r[id]);
			}
		for (const id of AIRCRAFT) {
			const there = r[id];
			if (there < 0.004) continue;
			poseVehicle(id, id === 'second' ? r.orbit : r.flown, _at, _quat);
			_ahead.set(1, 0, 0).applyQuaternion(_quat);
			this.#mark(view, 'aircraft', _at, aircraft.span, 8 * small, there, _ahead);
		}
		// Alone on the map it has the mark with which the part before ended.
		const first = Math.max(r.first, others) * Math.max(covered, 1 - aloneOf(r));
		if (first > 0.004) {
			poseVehicle('first', r.flown, _at, _quat);
			_ahead.set(1, 0, 0).applyQuaternion(_quat);
			this.#mark(view, 'aircraft', _at, aircraft.span, 8 * small, first, _ahead);
		}
		const stations = Math.max(r.gateways, r.gateway);
		if (stations > 0.004) this.#mark(view, 'station', positionOf('gateway', 0, _at), 30, 4 * small, stations);
		for (const id of LOW_GATEWAYS)
			this.#mark(view, 'station', positionOf(id, 0, _at), 20, 4 * small, r.gateways);
		this.#ground(view, r, small);
		if (r.towers > 0.004)
			for (let i = 0; i < TOWERS.length; i++)
				this.#mark(view, 'tower', towerTop(i, _at), 30, 5.5 * small, r.towers);
		signs.end();
	}

	/** What lies on the fibre on land, as far as it has grown or a signal has come on it. */
	#ground(view: View, r: Remote, small: number): void {
		const signal = r.signals.find((s) => s.on === 'land');
		const trail = signal ? saturate(signal.trail) : 0;
		if (r.fibre < 0.004 && trail < 0.004) return;
		const reached = (share: number) =>
			Math.max(
				smoothstep(share - 0.04, share + 0.02, easeOut(saturate(r.fibre))),
				trail * smoothstep(share - 0.02, share + 0.02, signal?.at ?? 0)
			);
		GROUND_NODES.forEach((at, i) =>
			this.#mark(view, 'node', at, 1, 4.6 * small, reached(NODE_SHARES[i]!), undefined, true)
		);
		const end = Math.max(saturate(r.fibre), trail);
		this.#mark(view, 'server', positionOf('server', 0, _at), 60, 8 * small, end);
	}

	#swarm(view: View, r: Remote, outside: number, small: number): void {
		// Far away they are many small strokes; their number shows, not each of them.
		const radius = 2.6 * small;
		_quat.identity();
		for (const s of CONSTELLATION) {
			const alpha = saturate((r.swarm - 0.85 * turnOf(s.index)) / 0.15) * outside * 0.62;
			if (alpha < 0.004) continue;
			satelliteAt(s, r.orbit, _at);
			if (view.behindEarth(_at)) continue;
			const pixels = SPAN.low / view.metresPerPixel(_at.distanceTo(view.position));
			// All of them lie along their way, like those that serve somebody.
			const now = s.phase + s.rate * r.orbit;
			_ahead.copy(s.q).multiplyScalar(Math.cos(now)).addScaledVector(s.p, -Math.sin(now));
			intoEarthAxes(_ahead, r.orbit);
			const left = alpha * (1 - smoothstep(0.8, 2.4, pixels / radius));
			this.#signs.add('satellite', _at, radius, left, 1, _ahead);
		}
	}

	/** The satellites that carry the connections of the places, larger than the others. */
	#serving(view: View, r: Remote, outside: number, small: number): void {
		const there = Math.max(r.satellites, r.links, saturate(r.orbits - 1));
		_ahead.set(0, 1, 0);
		this.#mark(
			view,
			'satellite',
			HIGH_POSE.origin,
			SPAN.high,
			8.5 * small,
			there * outside * (1 - r.few),
			_ahead
		);
		if (r.orbits > 0.004) {
			const low = lowShown(r.orbit);
			if (low >= 0) this.#low(view, low, r, saturate(r.orbits) * outside, small);
		}
		const others = Math.max(r.satellites, r.links) * outside;
		if (others < 0.004) return;
		for (const place of LOW_PLACES) {
			// The second aircraft stands for itself; the other places are there with their marks, or
			// while a signal runs on their way.
			const lit = r.signals.find((s) => s.on === place);
			const wanted = Math.max(
				place === 'second' ? r.second : r.marks * (place === 'station' ? 1 - r.few : 1),
				lit ? saturate(Math.max(lit.glow, lit.trail)) : 0
			);
			if (wanted * others < 0.004) continue;
			const share = handover(place, r);
			const now = servedBy(place, r.orbit);
			for (const by of now) this.#low(view, by, r, others * wanted * Math.max(share, 0.35), small);
			// The one before stays until the line has left it.
			if (share < 1)
				for (const by of servedBefore(place, r))
					if (!now.includes(by)) this.#low(view, by, r, others * wanted * (1 - share * share), small);
		}
	}
	#low(view: View, index: number, r: Remote, alpha: number, small: number): void {
		poseSatellite(CONSTELLATION[index]!, r.orbit, _at, _quat);
		_ahead.set(1, 0, 0).applyQuaternion(_quat);
		// Among all others they are only a little larger.
		const radius = lerp(6.5, 3.8, saturate(r.swarm)) * small;
		this.#mark(view, 'satellite', _at, SPAN.low, radius, alpha, _ahead);
	}

	dispose(): void {
		this.#signs.dispose();
	}
}
