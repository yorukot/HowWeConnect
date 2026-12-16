/**
 * What stands for things that are too small to be seen where a whole continent or the Earth is in
 * view: places, ground stations, towers, and all satellites. A sign gives way as soon as the thing
 * itself is larger than it.
 */
import { type Object3D, Quaternion, Vector3 } from 'three';
import { CONSTELLATION, type LowPlace, satelliteAt, servedBy } from '../../remote/orbits';
import { LOW_GATEWAYS, type PlaceId, positionOf } from '../../remote/places';
import type { Remote } from '../../remote/state';
import { TOWERS, towerTop } from '../../remote/towers';
import { saturate, smoothstep } from '../../world/math';
import type { View } from '../view';
import { HIGH_POSE, lowShown, poseSatellite } from './remote-layers';
import { type Sign, Sprites } from './remote-sprites';

const PLACES: readonly (readonly [PlaceId, number])[] = [
	['first', 64],
	['second', 64],
	['ship', 334],
	['home', 12],
	['station', 116]
];
const LOW_PLACES: readonly LowPlace[] = ['second', 'home', 'station'];
/** Length of a satellite with its wings in metres. */
const SPAN = { high: 40, low: 30 } as const;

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
		ahead?: Vector3
	): void {
		if (alpha < 0.004 || view.behindEarth(at)) return;
		const pixels = size / view.metresPerPixel(at.distanceTo(view.position));
		const left = alpha * (1 - smoothstep(0.8, 2.4, pixels / radius));
		this.#signs.add(sign, at, radius, left, 1, ahead ?? null);
	}

	update(view: View, r: Remote): void {
		const signs = this.#signs;
		signs.begin(view);
		const small = view.width < 640 ? 0.82 : 1;
		// Seen from within the air the sky is a sky, and not a map of it.
		const outside = smoothstep(1.2e5, 1.2e6, view.altitude);
		if (r.swarm > 0.004 && outside > 0) this.#swarm(view, r, outside, small);
		if (r.satellites > 0.004 || r.links > 0.004 || r.orbits > 0.004) this.#serving(view, r, outside, small);
		if (r.marks > 0.004)
			for (const [id, size] of PLACES) {
				positionOf(id, id === 'second' ? r.orbit : r.flown, _at);
				this.#mark(view, 'place', _at, size, 4.6 * small, r.marks);
			}
		const stations = Math.max(r.gateways, r.gateway);
		if (stations > 0.004) this.#mark(view, 'station', positionOf('gateway', 0, _at), 30, 4 * small, stations);
		for (const id of LOW_GATEWAYS)
			this.#mark(view, 'station', positionOf(id, 0, _at), 20, 4 * small, r.gateways);
		if (r.fibre > 0.004) this.#mark(view, 'dot', positionOf('server', 0, _at), 1, 3.4 * small, r.fibre);
		if (r.towers > 0.004)
			for (let i = 0; i < TOWERS.length; i++)
				this.#mark(view, 'tower', towerTop(i, _at), 30, 5.5 * small, r.towers);
		signs.end();
	}

	#swarm(view: View, r: Remote, outside: number, small: number): void {
		// Far away they are many small strokes; their number shows, not each of them.
		const radius = 2.6 * small;
		for (const s of CONSTELLATION) {
			const alpha = saturate((r.swarm - 0.85 * turnOf(s.index)) / 0.15) * outside * 0.62;
			if (alpha < 0.004) continue;
			satelliteAt(s, r.orbit, _at);
			if (view.behindEarth(_at)) continue;
			const pixels = SPAN.low / view.metresPerPixel(_at.distanceTo(view.position));
			this.#signs.add('satellite', _at, radius, alpha * (1 - smoothstep(0.8, 2.4, pixels / radius)));
		}
	}

	/** The satellites that carry the connections of the places, larger than the others. */
	#serving(view: View, r: Remote, outside: number, small: number): void {
		const there = Math.max(r.satellites, r.links, r.orbits);
		_ahead.set(0, 1, 0);
		this.#mark(view, 'satellite', HIGH_POSE.origin, SPAN.high, 8.5 * small, there * outside, _ahead);
		if (r.orbits > 0.004) {
			const low = lowShown(r.orbit);
			if (low >= 0) this.#low(view, low, r, r.orbits * outside, small);
		}
		const others = Math.max(r.satellites, r.links) * outside;
		if (others < 0.004) return;
		for (const place of LOW_PLACES)
			for (const by of servedBy(place, r.orbit)) this.#low(view, by, r, others, small);
	}
	#low(view: View, index: number, r: Remote, alpha: number, small: number): void {
		poseSatellite(CONSTELLATION[index]!, r.orbit, _at, _quat);
		_ahead.set(1, 0, 0).applyQuaternion(_quat);
		this.#mark(view, 'satellite', _at, SPAN.low, 6.5 * small, alpha, _ahead);
	}

	dispose(): void {
		this.#signs.dispose();
	}
}
