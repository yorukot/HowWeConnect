/**
 * The lines of "Beyond the reach of cables": the signals on their courses, the ways of all places
 * through space, two orbits with their heights, the race, the towers and the fibre on land.
 *
 * Blue is the signal and the way it takes; orbits, heights and fibre are drawn in ink.
 */
import { Quaternion, Vector3 } from 'three';
import { EARTH_RADIUS, ORBITS } from '../../physics/facts';
import { CONSTELLATION, intoEarthAxes, type LowPlace, servedBy } from '../../remote/orbits';
import { overGround } from '../../remote/paths';
import { frameOf, isVehicle, type PlaceId, SITES } from '../../remote/places';
import { race, RACE, type RacerId } from '../../remote/propagation';
import type { CourseId, Remote, RemoteSignal } from '../../remote/state';
import { contactAt, towerServices, towerTop } from '../../remote/towers';
import type { Path } from '../../travel/path';
import { clamp, easeOut, lerp, saturate, smoothstep } from '../../world/math';
import type { View } from '../view';
import {
	beforeOf,
	BEFORE,
	courseOf,
	fillWay,
	isHigh,
	makeWay,
	partOf,
	radioEnd,
	SKY_PLACES,
	type SkyPlace,
	type SkyWay
} from './remote-courses';
import { HIGH_POSE, heightPoint, layerShift, lowShown, poseVehicle } from './remote-layers';
import { Ribbons, type Stroke, stroke } from './remote-ribbons';

/** Length of a pulse with its tail, in CSS pixels, as in Part 04. */
const PULSE = 150;
const RISE = 0.08;
/** Seconds that a connection needs to go over from one satellite or tower to the next, on screen. */
const PASS = 1.1;
/** Metres between two points of a line over land where the whole Earth is seen. */
const COARSE = 60_000;

const TRAIL: Stroke = stroke({ half: 0.85, through: 0.5 });
const BODY: Stroke = stroke({ half: 3.6, pulse: 1, through: 0.6 });
const LINK: Stroke = stroke({ half: 0.6 });
const FIBRE: Stroke = stroke({ half: 0.85, ink: 1 });
const RING: Stroke = stroke({ half: 0.55, ink: 1 });
const HEIGHT: Stroke = stroke({ half: 0.6, ink: 1 });
/** Both directions of a way run beside each other, this many pixels from its middle. */
const ASIDE = 2.6;
const AHEAD: Stroke = stroke({ half: 0.55, aside: ASIDE });
const WAVE: Stroke = stroke({ half: 0.8, through: 0.35 });

const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();
const _d = new Vector3();
const _x = new Vector3();
const _y = new Vector3();
const _origin = new Vector3();
const _quat = new Quaternion();
const _shift = new Vector3();

export class RemoteLines {
	readonly #ribbons: Ribbons;
	readonly #way: SkyWay = makeWay();
	readonly #land: readonly (readonly Vector3[])[];

	constructor(parent: ConstructorParameters<typeof Ribbons>[0], most = 2400) {
		this.#ribbons = new Ribbons(parent, most);
		// From every ground station that has land between itself and the server.
		this.#land = (['gateway', 'gateway-low', 'gateway-north'] as const).map((id) => {
			const line = overGround(SITES[id], SITES.server);
			const every = Math.max(1, Math.round(COARSE / 5000));
			return line.filter((_, i) => i % every === 0 || i === line.length - 1);
		});
	}

	get count(): number {
		return this.#ribbons.count;
	}

	update(view: View, r: Remote, time: number): void {
		const lines = this.#ribbons;
		lines.begin(view);
		if (r.orbits > 0.004) this.#orbits(view, r);
		if (r.fibre > 0.004) this.#fibre(view, r.fibre);
		if (r.links > 0.004) this.#links(view, r);
		if (r.overland > 0.004 && r.towers > 0.004) this.#tower(r);
		if (r.racing > 0.004) this.#race(view, r);
		for (const s of r.signals) if (s.on && s.glow > 0.004) this.#signal(view, r, s, time);
		lines.end();
	}

	// ── Signals ─────────────────────────────────────────────────────────────

	/** Metres that a number of pixels covers at a point, without running away close to the camera. */
	#perPixel(view: View, at: Vector3): number {
		return view.metresPerPixel(Math.max(at.distanceTo(view.position), view.dist * 0.15));
	}
	#tail(view: View, at: Vector3): number {
		return PULSE * clamp(Math.min(view.width, view.height) / 800, 0.62, 1.1) * this.#perPixel(view, at);
	}

	#signal(view: View, r: Remote, s: RemoteSignal, time: number): void {
		const on = s.on as CourseId;
		const glow = saturate(s.glow);
		if ((SKY_PLACES as readonly string[]).includes(on)) {
			const way = fillWay(on as SkyPlace, r, this.#way);
			if (!way.count) return;
			const before = beforeOf(on);
			const whole = before + way.at[way.count - 1]!;
			const head = saturate(s.at) * whole;
			this.#wayPoint(way, head - before, _d);
			if (head < before) this.#onCables(on, head, r, _d);
			const tail = this.#tail(view, _d);
			TRAIL.alpha = TRAIL.toAlpha = 0.8 * s.trail * glow;
			BODY.alpha = BODY.toAlpha = glow;
			if (s.trail > 0.004) this.#onWay(way, 0, head - before, TRAIL, 0, 1);
			this.#onWay(way, head - before - tail, head - before + RISE * tail, BODY, head - before, tail);
			let from = 0;
			for (const { axes, path } of BEFORE[on] ?? []) {
				if (s.trail > 0.004) this.#along(path, axes as PlaceId, r, from, 0, head, TRAIL, 0, 1);
				this.#along(path, axes as PlaceId, r, from, head - tail, head + RISE * tail, BODY, head, tail);
				from += path.length;
			}
			return;
		}
		const course = courseOf(on, r);
		if (!course) return;
		const head = saturate(s.at) * course.length;
		let leg = course.legs.length - 1;
		while (leg > 0 && course.legs[leg]!.from > head) leg--;
		const at = course.legs[leg]!;
		at.path.point(head - at.from, _d);
		this.#place(at.axes, r, partOf(at));
		this.#lift(_d);
		const tail = this.#tail(view, _d);
		TRAIL.alpha = TRAIL.toAlpha = 0.8 * s.trail * glow;
		BODY.alpha = BODY.toAlpha = glow;
		for (const { axes, path, from, medium, ...rest } of course.legs) {
			const part = (rest as { part?: string }).part;
			const strong = medium === 'indoors' ? 0.4 : 1;
			if (s.trail > 0.004) {
				TRAIL.alpha = TRAIL.toAlpha = 0.8 * s.trail * glow * strong;
				this.#along(path, axes, r, from, 0, head, TRAIL, 0, 1, part);
			}
			this.#along(path, axes, r, from, head - tail, head + RISE * tail, BODY, head, tail, part);
			if (medium === 'indoors') this.#waves(view, path, axes as PlaceId, r, head - from, glow, time);
		}
	}

	/** Sets the axes in which the points of a leg are given. */
	#place(axes: PlaceId | 'earth', r: Remote, part?: string): void {
		_shift.set(0, 0, 0);
		if (axes === 'earth') {
			_origin.set(0, 0, 0);
			_quat.identity();
			return;
		}
		if (isVehicle(axes)) poseVehicle(axes, axes === 'second' ? r.orbit : r.flown, _origin, _quat);
		else {
			const frame = frameOf(axes);
			_origin.copy(frame.origin);
			_quat.copy(frame.quat);
		}
		if (part) layerShift('steered', part, r.radome, _shift);
	}
	#lift(p: Vector3): Vector3 {
		return p.add(_shift).applyQuaternion(_quat).add(_origin);
	}

	#onCables(on: CourseId, s: number, r: Remote, out: Vector3): void {
		let from = 0;
		for (const { axes, path } of BEFORE[on] ?? []) {
			if (s <= from + path.length) {
				path.point(s - from, out);
				this.#place(axes, r);
				this.#lift(out);
				return;
			}
			from += path.length;
		}
	}

	/**
	 * Draws a stretch of a line.
	 * @param start distance of the beginning of the line from the beginning of its course
	 * @param low and `high`: the stretch, counted along the course
	 * @param zero and `unit`: numbers along a pulse count from here backwards, in this unit
	 */
	#along(
		path: Path,
		axes: PlaceId | 'earth',
		r: Remote,
		start: number,
		low: number,
		high: number,
		s: Stroke,
		zero: number,
		unit: number,
		part?: string
	): void {
		const from = Math.max(0, low - start);
		const to = Math.min(path.length, high - start);
		if (to <= from) return;
		this.#place(axes, r, part);
		const { points, at } = path;
		let i = 1;
		while (i < at.length - 1 && at[i]! <= from) i++;
		let last = from;
		this.#lift(path.point(from, _a));
		for (; i < at.length && last < to; i++) {
			const next = Math.min(at[i]!, to);
			if (next <= last) continue;
			if (next === at[i]) _b.copy(points[i]!);
			else path.point(next, _b);
			this.#lift(_b);
			this.#ribbons.piece(_a, _b, ...numbers(s, start + last, start + next, zero, unit), s);
			_a.copy(_b);
			last = next;
		}
	}

	#wayPoint(way: SkyWay, s: number, out: Vector3): Vector3 {
		let i = 1;
		while (i < way.count - 1 && way.at[i]! < s) i++;
		const [a, b] = [way.at[i - 1]!, way.at[i]!];
		return out.lerpVectors(way.points[i - 1]!, way.points[i]!, saturate((s - a) / Math.max(b - a, 1e-9)));
	}

	#onWay(way: SkyWay, low: number, high: number, s: Stroke, zero: number, unit: number): void {
		const from = Math.max(0, low);
		const to = Math.min(way.at[way.count - 1]!, high);
		for (let i = 1; i < way.count; i++) {
			const a = Math.max(from, way.at[i - 1]!);
			const b = Math.min(to, way.at[i]!);
			if (b <= a) continue;
			this.#wayPoint(way, a, _a);
			const span = way.at[i]! - way.at[i - 1]!;
			_b.lerpVectors(way.points[i - 1]!, way.points[i]!, (b - way.at[i - 1]!) / span);
			_a.lerpVectors(way.points[i - 1]!, way.points[i]!, (a - way.at[i - 1]!) / span);
			this.#ribbons.piece(_a, _b, ...numbers(s, a, b, zero, unit), s);
		}
	}

	/** Radio in a room goes out on all sides; a few fronts on the way to the other end say so. */
	#waves(view: View, path: Path, axes: PlaceId, r: Remote, head: number, glow: number, time: number): void {
		const length = path.length;
		const near = smoothstep(-0.5, 0.1, head) * (1 - smoothstep(length, length + 0.8, head)) * glow;
		if (near < 0.01) return;
		this.#place(axes, r);
		this.#lift(_a.copy(path.points[0]!));
		this.#lift(_b.copy(path.points.at(-1)!));
		_x.subVectors(_b, _a).normalize();
		// Fronts are seen best from the side: they bend in the plane that faces the camera.
		_y.subVectors(view.position, _a).cross(_x).normalize();
		const begin = _c.copy(_a);
		for (let k = 0; k < WAVES; k++) {
			const at = ((time * 0.55 + k) / WAVES) % 1;
			const radius = Math.max(0.03, at * length);
			WAVE.alpha = WAVE.toAlpha = 0.5 * near * Math.sin(Math.PI * at);
			for (let i = 0; i <= ARC; i++) {
				const w = lerp(-0.46, 0.46, i / ARC);
				_b.copy(begin)
					.addScaledVector(_x, radius * Math.cos(w))
					.addScaledVector(_y, radius * Math.sin(w));
				if (i) this.#ribbons.piece(_a, _b, 0, 1, WAVE);
				_a.copy(_b);
			}
		}
	}

	// ── The whole Earth ─────────────────────────────────────────────────────

	/** Connections of all places. One that has just changed goes over softly. */
	#links(view: View, r: Remote): void {
		const heavy = smoothstep(2e7, 2e6, view.dist);
		LINK.half = 0.6 + 0.25 * heavy;
		for (const id of SKY_PLACES) {
			const there = r.links * this.#there(id, r);
			if (there < 0.004) continue;
			const share = isHigh(id) ? 1 : sinceChange(id, r.orbit, PASS * r.lapse);
			LINK.alpha = LINK.toAlpha = 0.62 * there * share;
			const way = fillWay(id, r, this.#way);
			if (way.count) this.#onWay(way, 0, way.at[way.count - 1]!, LINK, 0, 1);
			if (share >= 1 || isHigh(id)) continue;
			const by = servedBy(id as LowPlace, r.orbit - PASS * r.lapse);
			if (!by.length) continue;
			LINK.alpha = LINK.toAlpha = 0.62 * there * (1 - share);
			const old = fillWay(id, r, this.#way, by);
			this.#onWay(old, 0, old.at[old.count - 1]!, LINK, 0, 1);
		}
	}
	/** In the view of the whole Earth every marked place has its connection. */
	#there(id: SkyPlace, r: Remote): number {
		return Math.max(r.marks, r[id]);
	}

	#fibre(view: View, grown: number): void {
		FIBRE.alpha = FIBRE.toAlpha = 0.85 * smoothstep(0, 0.15, grown);
		FIBRE.half = 0.75 + 0.2 * smoothstep(2e7, 2e6, view.dist);
		for (const points of this.#land) {
			const last = (points.length - 1) * easeOut(grown);
			for (let i = 0; i < last; i++) {
				const k = Math.min(1, last - i);
				_b.lerpVectors(points[i]!, points[i + 1]!, k);
				this.#ribbons.piece(points[i]!, _b, 0, 1, FIBRE);
			}
		}
	}

	/** Two circles at their true size, and from the ground to each of them a line that is its height. */
	#orbits(view: View, r: Remote): void {
		const low = lowShown(r.orbit);
		const drawn = easeOut(r.orbits);
		const ring = (p: Vector3, q: Vector3, radius: number, strong: number) => {
			RING.alpha = RING.toAlpha = strong * r.orbits;
			const n = 160;
			for (let i = 0; i <= n * drawn; i++) {
				const w = (i / n - drawn / 2) * 2 * Math.PI;
				_b.copy(p)
					.multiplyScalar(Math.cos(w) * radius)
					.addScaledVector(q, Math.sin(w) * radius);
				if (i) this.#ribbons.piece(_a, _b, 0, 1, RING);
				_a.copy(_b);
			}
		};
		_x.copy(HIGH_POSE.origin).normalize();
		ring(_x, _y.set(0, 1, 0).cross(_x), EARTH_RADIUS + ORBITS.geo, 0.55);
		if (low >= 0) {
			const s = CONSTELLATION[low]!;
			// Begins at the satellite, so that the circle grows from it to both sides.
			const now = s.phase + s.rate * r.orbit;
			_c.copy(s.p).multiplyScalar(Math.cos(now)).addScaledVector(s.q, Math.sin(now));
			_d.copy(s.q).multiplyScalar(Math.cos(now)).addScaledVector(s.p, -Math.sin(now));
			ring(intoEarthAxes(_c, r.orbit), intoEarthAxes(_d, r.orbit), s.radius, 0.75);
		}
		HEIGHT.alpha = HEIGHT.toAlpha = 0.9 * r.orbits;
		for (const which of ['high', 'low'] as const) {
			if (which === 'low' && low < 0) continue;
			heightPoint(which, 0, r.orbit, _a);
			heightPoint(which, drawn, r.orbit, _b);
			this.#ribbons.piece(_a, _b, 0, 1, HEIGHT);
			// A short stroke across at both ends, as in a drawing with measures.
			_x.copy(_a).normalize();
			_y.copy(view.back).cross(_x).normalize();
			for (const end of [_a, _b]) {
				const half = 5 * view.metresPerPixel(end.distanceTo(view.position));
				_c.copy(end).addScaledVector(_y, half);
				_d.copy(end).addScaledVector(_y, -half);
				this.#ribbons.piece(_c, _d, 0, 1, HEIGHT);
			}
		}
	}

	/** The way there beside the way back; what a signal has behind it is drawn in full. */
	#race(view: View, r: Remote): void {
		const now = race(r.race);
		for (const id of ['high', 'low'] as const satisfies readonly RacerId[]) {
			const { travelled, arrived, position } = now[id];
			const tail = Math.min(this.#tail(view, position), 0.9 * RACE[id].length);
			for (const { from, to, start, length } of RACE[id].legs) {
				const done = clamp(travelled - start, 0, length);
				AHEAD.alpha = AHEAD.toAlpha = 0.24 * r.racing;
				_b.lerpVectors(from, to, done / length);
				if (done < length) this.#ribbons.piece(_b, to, 0, 1, AHEAD);
				AHEAD.alpha = AHEAD.toAlpha = 0.85 * r.racing;
				if (done > 0) this.#ribbons.piece(from, _b, 0, 1, AHEAD);
				if (arrived || r.race <= 0) continue;
				const low = Math.max(0, travelled - tail - start);
				const high = Math.min(length, travelled + RISE * tail - start);
				if (high <= low) continue;
				BODY.alpha = BODY.toAlpha = r.racing;
				BODY.aside = ASIDE;
				_a.lerpVectors(from, to, low / length);
				_b.lerpVectors(from, to, high / length);
				this.#ribbons.piece(
					_a,
					_b,
					(travelled - start - low) / tail,
					(travelled - start - high) / tail,
					BODY
				);
				BODY.aside = 0;
			}
		}
	}

	/** The radio link to the tower in charge. It grows thin towards the end of its reach. */
	#tower(r: Remote): void {
		radioEnd('overland', r, _a);
		const { tower, strength } = contactAt(r.flown);
		const there = r.overland * r.towers;
		const share = sinceTower(r.flown);
		LINK.half = 0.8;
		if (tower >= 0) {
			LINK.alpha = LINK.toAlpha = there * share * (0.16 + 0.6 * strength);
			this.#ribbons.piece(_a, towerTop(tower, _b), 0, 1, LINK);
		}
		if (share >= 1) return;
		const before = contactAt(r.flown - PASS);
		if (before.tower < 0) return;
		LINK.alpha = LINK.toAlpha = there * (1 - share) * (0.16 + 0.6 * before.strength);
		this.#ribbons.piece(_a, towerTop(before.tower, _b), 0, 1, LINK);
	}

	dispose(): void {
		this.#ribbons.dispose();
	}
}
const WAVES = 4;
const ARC = 10;

const _numbers: [number, number] = [0, 0];
/** What the shader counts along a piece: shares of a pulse from its head, or metres. */
function numbers(s: Stroke, from: number, to: number, zero: number, unit: number): [number, number] {
	_numbers[0] = s.pulse ? (zero - from) / unit : from;
	_numbers[1] = s.pulse ? (zero - to) / unit : to;
	return _numbers;
}

/** How far a place has gone over to the satellites that serve it now: 1 if they have for a while. */
export function sinceChange(place: LowPlace, orbit: number, passage: number): number {
	const now = servedBy(place, orbit);
	const alike = (t: number) => {
		const then = servedBy(place, t);
		return then.length === now.length && then.every((by, i) => by === now[i]);
	};
	if (alike(orbit - passage)) return 1;
	let [old, recent] = [orbit - passage, orbit];
	for (let i = 0; i < 12; i++) {
		const middle = (old + recent) / 2;
		if (alike(middle)) recent = middle;
		else old = middle;
	}
	return smoothstep(0, 1, (orbit - recent) / passage);
}

function sinceTower(flown: number): number {
	const all = towerServices();
	let i = all.length - 1;
	while (i > 0 && all[i]!.from > flown) i--;
	return i === 0 ? 1 : smoothstep(0, 1, (flown - all[i]!.from) / PASS);
}
