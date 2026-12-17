/**
 * The lines of "Beyond the reach of cables": the signals on their courses, the ways of all places
 * through space, two orbits with their heights, the race, the towers and the fibre on land.
 *
 * Blue is the signal and the way it takes; orbits and heights are drawn in ink. Radio is a thin line
 * of short strokes; fibre is a whole, thicker one with nodes on it, as in Part 04. Where a signal has
 * passed, its way is whole too.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { EARTH_RADIUS, ORBITS } from '../../physics/facts';
import { CONSTELLATION, intoEarthAxes, type LowPlace, servedBy } from '../../remote/orbits';
import { overGround } from '../../remote/paths';
import antennas from '../../remote/layout/antennas.json';
import { frameOf, isVehicle, type PlaceId, SITES, VOYAGES } from '../../remote/places';
import { RACE, type RacerId } from '../../remote/propagation';
import type { CourseId, Remote, RemoteSignal } from '../../remote/state';
import {
	contactAt,
	PHONE_MAST,
	REACH,
	TOWER_HEIGHT,
	towerFrame,
	TOWERS,
	towerServices
} from '../../remote/towers';
import type { Path } from '../../travel/path';
import { clamp, DEG, easeOut, lerp, saturate, smoothstep } from '../../world/math';
import type { View } from '../view';
import {
	beforeOf,
	BEFORE,
	courseOf,
	fillWay,
	GROUND_LINE,
	isHigh,
	makeWay,
	mastEnd,
	partOf,
	racers,
	radioEnd,
	SKY_PLACES,
	type SkyPlace,
	type SkyWay
} from './remote-courses';
import {
	antennaPart,
	CROWN,
	HIGH_POSE,
	heightPoint,
	layerShift,
	lookOf,
	lowShown,
	poseVehicle,
	tieTo
} from './remote-layers';
import { Ribbons, type Stroke, stroke } from './remote-ribbons';
import { circlePoint, RemoteShade } from './remote-shade';
import { PANEL_OUT, PHONE_AT, SECTORS, TILT_DOWN, TILT_UP } from './remote-tower';

/** Length of a pulse with its tail, in CSS pixels, as in Part 04. */
const PULSE = 150;
const RISE = 0.08;
/** Seconds that a connection needs to go over from one satellite to the next, on screen. */
const PASS = 1.1;
/** Metres of flight in which it goes over from one tower to the next, and in which a broken one draws back. */
const JUMP = 9_000;
const BREAK = 15_000;
/** Metres between two points of a line over land where the whole Earth is seen. */
const COARSE = 60_000;

const TRAIL: Stroke = stroke({ half: 1, through: 0.42 });
const BODY: Stroke = stroke({ half: 1.6, pulse: 1, through: 0.85 });
const LINK: Stroke = stroke({ half: 0.6, dots: 9 });
const FIBRE: Stroke = stroke({ half: 1.2 });
const RING: Stroke = stroke({ half: 0.6, ink: 1 });
const REACHES: Stroke = stroke({ half: 0.7 });
const HEIGHT: Stroke = stroke({ half: 0.7, ink: 1 });
/** Pixels between the ways of the race: there, back, there again and back again. */
const LANE = 5;
const AHEAD: Stroke = stroke({ half: 0.55 });
const WAVE: Stroke = stroke({ half: 0.7, through: 0.35 });

const _a = new Vector3();
const _b = new Vector3();
const ENDS = [_a, _b] as const;
const _c = new Vector3();
const _d = new Vector3();
const _x = new Vector3();
const _y = new Vector3();
const _origin = new Vector3();
const _quat = new Quaternion();
const _tied = new Matrix4();

export class RemoteLines {
	readonly #ribbons: Ribbons;
	readonly #way: SkyWay = makeWay();
	#isTied = false;
	readonly #shade: RemoteShade;
	readonly #land: readonly (readonly Vector3[])[];

	constructor(parent: ConstructorParameters<typeof Ribbons>[0], most = 2400) {
		this.#ribbons = new Ribbons(parent, most);
		this.#shade = new RemoteShade(parent);
		// From every ground station that has land between itself and the server.
		const every = Math.max(1, Math.round(COARSE / 5000));
		const others = (['gateway-low', 'gateway-north'] as const).map((id) => {
			const line = overGround(SITES[id], SITES.server);
			return line.filter((_, i) => i % every === 0 || i === line.length - 1);
		});
		this.#land = [GROUND_LINE, ...others];
	}

	get count(): number {
		return this.#ribbons.count;
	}

	update(view: View, r: Remote, time: number): void {
		const lines = this.#ribbons;
		// Closer to the ground the paper behind the text lies over everything, see remote-veil.ts.
		lines.begin(view, r.margin * smoothstep(6e5, 3e6, view.altitude));
		this.#shade.begin(view);
		if (r.reach > 0.004) this.#reach(view, r);
		if (r.fans > 0.004) this.#fans(view, r);
		if (r.beams > 0.004) this.#beams(r);
		if (r.orbits > 0.004) this.#orbits(view, r);
		if (r.fibre > 0.004) this.#fibre(view, r.fibre);
		if (r.links > 0.004) this.#links(view, r);
		if (r.overland > 0.004 && r.towers > 0.004) this.#tower(r);
		if (r.racing > 0.004) this.#race(view, r);
		for (const s of r.signals)
			if (s.on && (s.glow > 0.004 || s.trail > 0.004)) this.#signal(view, r, s, time);
		lines.end();
		this.#shade.end();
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
		// A way may stay marked after the light on it has gone out.
		const glow = saturate(s.glow);
		const trail = saturate(s.trail);
		if ((SKY_PLACES as readonly string[]).includes(on)) {
			const way = fillWay(on as SkyPlace, r, this.#way);
			if (!way.count) return;
			const before = beforeOf(on);
			const whole = before + way.at[way.count - 1]!;
			const head = saturate(s.at) * whole;
			this.#wayPoint(way, head - before, _d);
			if (head < before) this.#onCables(on, head, r, _d);
			const { low, high, first, last, tail } = this.#stretch(
				head,
				saturate(s.from ?? 0) * whole,
				this.#tail(view, _d)
			);
			TRAIL.alpha = TRAIL.toAlpha = trail;
			BODY.alpha = BODY.toAlpha = glow;
			if (trail > 0.004) this.#onWay(way, low - before, high - before, TRAIL, 0, 1);
			this.#onWay(way, first - before, last - before, BODY, head - before, tail);
			let from = 0;
			for (const { axes, path } of BEFORE[on] ?? []) {
				if (trail > 0.004) this.#along(path, axes as PlaceId, r, from, low, high, TRAIL, 0, 1);
				this.#along(path, axes as PlaceId, r, from, first, last, BODY, head, tail);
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
		const { low, high, first, last, tail } = this.#stretch(
			head,
			saturate(s.from ?? 0) * course.length,
			this.#tail(view, _d)
		);
		TRAIL.alpha = TRAIL.toAlpha = trail;
		// It comes out of the phone and goes into it; nothing of it lies on the screen meanwhile.
		BODY.alpha = BODY.toAlpha = on === 'cabin' ? glow * smoothstep(0, 0.5, head / Math.abs(tail)) : glow;
		for (const { axes, path, from, medium, ...rest } of course.legs) {
			const part = (rest as { part?: string }).part;
			const strong = medium === 'indoors' ? 0.4 : 1;
			if (trail > 0.004) {
				TRAIL.alpha = TRAIL.toAlpha = trail * strong;
				this.#along(path, axes, r, from, low, high, TRAIL, 0, 1, part);
			}
			this.#along(path, axes, r, from, first, last, BODY, head, tail, part);
			if (medium === 'indoors') this.#waves(view, path, axes as PlaceId, r, head - from, glow, time);
		}
	}

	/**
	 * What is marked of a course and what is lit, for a signal that has come from `from` to `head`.
	 * The tail has a sign: below 0 the signal runs backwards.
	 */
	#stretch(head: number, from: number, tail: number): Stretch {
		const back = head < from;
		const out = this.#span;
		out.low = Math.min(head, from);
		out.high = Math.max(head, from);
		out.first = back ? head - RISE * tail : Math.max(from, head - tail);
		out.last = back ? Math.min(from, head + tail) : head + RISE * tail;
		out.tail = back ? -tail : tail;
		return out;
	}
	readonly #span: Stretch = { low: 0, high: 0, first: 0, last: 0, tail: 1 };

	/** Sets the axes in which the points of a leg are given. */
	#place(axes: PlaceId | 'earth', r: Remote, part?: string): void {
		this.#isTied = part !== undefined;
		if (part) tieTo(part, r, _tied);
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
	}
	#lift(p: Vector3): Vector3 {
		if (this.#isTied) p.applyMatrix4(_tied);
		return p.applyQuaternion(_quat).add(_origin);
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
		LINK.half = 0.55 + 0.15 * heavy;
		for (const id of SKY_PLACES) {
			const there = r.links * this.#there(id, r);
			if (there < 0.004) continue;
			const share = isHigh(id) ? 1 : handover(id, r);
			LINK.alpha = LINK.toAlpha = 0.75 * there * share;
			const way = fillWay(id, r, this.#way);
			if (way.count) this.#onWay(way, 0, way.at[way.count - 1]!, LINK, 0, 1);
			if (share >= 1 || isHigh(id)) continue;
			const by = servedBefore(id, r);
			if (!by.length) continue;
			LINK.alpha = LINK.toAlpha = 0.75 * there * (1 - share);
			const old = fillWay(id, r, this.#way, by);
			this.#onWay(old, 0, old.at[old.count - 1]!, LINK, 0, 1);
		}
	}
	/** In the view of the whole Earth every marked place has its connection. The second aircraft has no mark. */
	#there(id: SkyPlace, r: Remote): number {
		return id === 'second' ? r.second : Math.max(r.marks * (id === 'home' ? 1 : 1 - r.few), r[id]);
	}

	#fibre(view: View, grown: number): void {
		const near = smoothstep(2e7, 2e6, view.dist);
		this.#land.forEach((points, k) => {
			FIBRE.alpha = FIBRE.toAlpha = (k ? 0.7 : 0.95) * smoothstep(0, 0.15, grown);
			FIBRE.half = lerp(0.8, k ? 0.9 : 1.2, near);
			const last = (points.length - 1) * easeOut(grown);
			for (let i = 0; i < last; i++) {
				_b.lerpVectors(points[i]!, points[i + 1]!, Math.min(1, last - i));
				this.#ribbons.piece(points[i]!, _b, 0, 1, FIBRE);
			}
		});
	}

	/**
	 * Circles at their true size, and from the ground to each of them a line that is its height: first
	 * the low one, then the high one. While the race is on, they step back behind it.
	 */
	#orbits(view: View, r: Remote): void {
		const low = lowShown(r.orbit);
		const back = lerp(1, 0.3, r.racing);
		const ring = (p: Vector3, q: Vector3, radius: number, alpha: number, drawn: number) => {
			RING.alpha = RING.toAlpha = alpha * back;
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
		for (const which of BOTH) {
			const there = saturate(which === 'low' ? r.orbits : r.orbits - 1);
			if (there < 0.004 || (which === 'low' && low < 0)) continue;
			const drawn = easeOut(there);
			if (which === 'high') {
				_x.copy(HIGH_POSE.origin).normalize();
				ring(_x, _y.set(0, 1, 0).cross(_x), EARTH_RADIUS + ORBITS.geo, 0.7 * there, drawn);
			} else {
				const s = CONSTELLATION[low]!;
				// Begins at the satellite, so that the circle grows from it to both sides.
				const now = s.phase + s.rate * r.orbit;
				_c.copy(s.p).multiplyScalar(Math.cos(now)).addScaledVector(s.q, Math.sin(now));
				_d.copy(s.q).multiplyScalar(Math.cos(now)).addScaledVector(s.p, -Math.sin(now));
				ring(intoEarthAxes(_c, r.orbit), intoEarthAxes(_d, r.orbit), s.radius, 0.85 * there, drawn);
			}
			HEIGHT.alpha = HEIGHT.toAlpha = 0.9 * there * back;
			heightPoint(which, 0, r.orbit, _a);
			heightPoint(which, drawn, r.orbit, _b);
			this.#ribbons.piece(_a, _b, 0, 1, HEIGHT);
			// A short stroke across at both ends, as in a drawing with measures.
			_x.copy(_a).normalize();
			_y.copy(view.back).cross(_x).normalize();
			for (const end of ENDS) {
				const half = 5 * view.metresPerPixel(end.distanceTo(view.position));
				_c.copy(end).addScaledVector(_y, half);
				_d.copy(end).addScaledVector(_y, -half);
				this.#ribbons.piece(_c, _d, 0, 1, HEIGHT);
			}
		}
	}

	/**
	 * Up, down, and up and down again: four ways beside each other. What a signal has behind it is
	 * drawn in full.
	 */
	#race(view: View, r: Remote): void {
		const now = racers(r.race);
		for (const id of BOTH) {
			const { travelled, arrived, position } = now[id];
			const tail = Math.min(this.#tail(view, position), 0.9 * RACE[id].length);
			const gone = now.high.arrived && id === 'low' && now.rounds > 0;
			RACE[id].legs.forEach(({ from, to, start, length }, leg) => {
				const aside = this.#lane(view, id, leg);
				const done = clamp(travelled - start, 0, length);
				AHEAD.aside = aside;
				AHEAD.half = 0.55;
				AHEAD.alpha = AHEAD.toAlpha = 0.28 * r.racing;
				_b.lerpVectors(from, to, done / length);
				if (done < length) this.#ribbons.piece(_b, to, 0, 1, AHEAD);
				AHEAD.half = 0.8;
				AHEAD.alpha = AHEAD.toAlpha = 0.8 * r.racing;
				if (done > 0) this.#ribbons.piece(from, _b, 0, 1, AHEAD);
				if (arrived || gone || r.race <= 0) return;
				const low = Math.max(0, travelled - tail - start);
				const high = Math.min(length, travelled + RISE * tail - start);
				if (high <= low) return;
				BODY.alpha = BODY.toAlpha = r.racing;
				BODY.aside = aside;
				_a.lerpVectors(from, to, low / length);
				_b.lerpVectors(from, to, high / length);
				const at = travelled - start;
				this.#ribbons.piece(_a, _b, (at - low) / tail, (at - high) / tail, BODY);
				BODY.aside = 0;
			});
		}
	}

	/**
	 * Pixels by which a leg of the race stands beside its line, to its left. The two legs to the
	 * aircraft and the two to the ground station share a line each. Where both lines lie on each
	 * other too, because they are seen from far away, they are pushed apart as well.
	 */
	#lane(view: View, id: RacerId, leg: number): number {
		const { legs } = RACE[id];
		const [home, top, ground] = [legs[0]!.from, legs[0]!.to, legs[1]!.to];
		// Across the way up on the screen, to its left.
		_x.copy(view.back).cross(_y.subVectors(top, home)).normalize();
		const apart = _y.subVectors(ground, home).dot(_x) / view.metresPerPixel(view.dist);
		const toGround = apart >= 0 ? 1 : -1;
		const push = toGround * Math.max(0, LANE - Math.abs(apart) / 4);
		// Each leg from the middle of its pair, on the same side for both that lead up.
		const up = leg % 2 === 0;
		const pair = leg === 1 || leg === 2 ? push : -push;
		const own = (leg === 0 || leg === 1 ? -toGround : toGround) * (LANE / 2);
		return (pair + own) * (up ? 1 : -1);
	}

	// ── Towers ──────────────────────────────────────────────────────────────

	/**
	 * The radio link to the tower in charge. It jumps to the next one, gets thin towards the end of its
	 * reach, and behind the last tower it breaks in the middle.
	 */
	#tower(r: Remote): void {
		radioEnd('overland', r, _c);
		const there = r.overland * r.towers;
		const all = towerServices();
		let i = all.length - 1;
		while (i > 0 && all[i]!.from > r.flown) i--;
		const since = (r.flown - all[i]!.from) * VOYAGES.overland.speed;
		const draw = (strength: number, alpha: number) => {
			LINK.half = lerp(0.5, 1, strength);
			LINK.alpha = LINK.toAlpha = there * alpha * lerp(0.55, 0.95, strength);
		};
		const now = all[i]!.by;
		const before = i ? all[i - 1]!.by : -1;
		if (now < 0) {
			const gone = since / BREAK;
			if (before < 0 || gone >= 1) return;
			const left = 0.5 * (1 - easeOut(gone));
			draw(0, 1 - gone * gone);
			mastEnd(before, _c, _d);
			this.#ribbons.piece(_c, _b.lerpVectors(_c, _d, left), 0, 1, LINK);
			this.#ribbons.piece(_d, _b.lerpVectors(_d, _c, left), 0, 1, LINK);
			return;
		}
		const share = i ? smoothstep(0, 1, since / JUMP) : 1;
		draw(contactAt(r.flown).strength, 1);
		mastEnd(now, _c, _d);
		// The new one grows from the aircraft while the old one goes.
		this.#ribbons.piece(_c, _b.lerpVectors(_c, _d, share), 0, 1, LINK);
		if (share >= 1 || before < 0) return;
		draw(contactAt(all[i]!.from - 1).strength, 1 - share);
		this.#ribbons.piece(_c, mastEnd(before, _c, _d), 0, 1, LINK);
	}

	/** How far every tower reaches. The one in charge has the stronger circle. */
	#reach(view: View, r: Remote): void {
		const { tower } = contactAt(r.flown);
		const radius = REACH * easeOut(r.reach);
		for (let i = 0; i < TOWERS.length; i++) {
			const up = _c.copy(towerFrame(i).up);
			if (view.behindEarth(_d.copy(towerFrame(i).origin))) continue;
			const strong = i === tower ? 1 : 0.55;
			this.#shade.circle(up, radius, 0.13 * strong * r.reach);
			REACHES.alpha = REACHES.toAlpha = 0.75 * strong * r.reach;
			_x.set(0, 1, 0).cross(up).normalize();
			_y.crossVectors(up, _x);
			for (let k = 0; k <= ROUND; k++) {
				circlePoint(up, _x, _y, k / ROUND, radius, _b);
				if (k) this.#ribbons.piece(_a, _b, 0, 1, REACHES);
				_a.copy(_b);
			}
		}
	}

	/** Where the panels of the nearest tower look, and those of the one for phones beside it. */
	#fans(view: View, r: Remote): void {
		let best = 0;
		for (let i = 1; i < TOWERS.length; i++)
			if (
				towerFrame(i).origin.distanceToSquared(view.position) <
				towerFrame(best).origin.distanceToSquared(view.position)
			)
				best = i;
		const { origin, east, up, north } = towerFrame(best);
		for (const phone of [false, true]) {
			const tilt = (phone ? TILT_DOWN : TILT_UP) * DEG;
			const out = phone ? PANEL_OUT.phone : PANEL_OUT.mast;
			for (const bearing of SECTORS) {
				_x.copy(east)
					.multiplyScalar(Math.sin(bearing * DEG))
					.addScaledVector(north, Math.cos(bearing * DEG));
				_a.copy(origin)
					.addScaledVector(up, phone ? PHONE_MAST.height : TOWER_HEIGHT)
					.addScaledVector(_x, out);
				if (phone) _a.addScaledVector(east, PHONE_AT.x).addScaledVector(north, -PHONE_AT.z);
				_y.copy(_x).multiplyScalar(Math.cos(tilt)).addScaledVector(up, Math.sin(tilt));
				const alpha = (phone ? 0.34 : 0.26) * r.fans * r.towers;
				_wide.crossVectors(up, _x).multiplyScalar(0.24);
				_tall.crossVectors(_y, _wide).setLength(1.05);
				this.#shade.beam(_a, _y, _wide, _tall, (phone ? 4 : 6) * DEG, phone ? 60 : 24, alpha);
			}
		}
	}

	/** The beam of an antenna that is open: the steered panel turns with it, above the flat one only it moves. */
	#beams(r: Remote): void {
		if (r.first > 0.004 && r.radome > 0.004) {
			lookOf('first', r.flown, r.radome, r.sweep, _look);
			antennaPart('steered', 'antenna-panel', r.radome, _look, _tied);
			const { at, normal, width, height } = antennas.steered.panelFace;
			_a.set(at[0]!, at[1]!, at[2]!).applyMatrix4(_tied);
			_x.set(normal[0]!, normal[1]!, normal[2]!).transformDirection(_tied);
			_wide
				.set(0, 0, width / 2)
				.transformDirection(_tied)
				.multiplyScalar(width / 2);
			_tall.crossVectors(_x, _wide).setLength(height / 2);
			this.#beam('first', r.flown, r.beams * r.first * smoothstep(0.2, 0.7, r.radome));
		}
		if (r.second < 0.004 || r.flat < 0.004) return;
		lookOf('second', r.orbit, r.flat, r.sweep, _look);
		// It leaves from the layer with the small antennas, which the opened stack lifts.
		layerShift('flat', ELEMENTS, r.flat, _a).add(CROWN);
		const { at, length, width } = antennas.flat.face;
		_wide.set(length / 2, 0, 0);
		_tall.set(0, 0, width / 2);
		_a.add(_b.set(at[0]!, 0.1, at[2]!));
		const up = Math.max(_look.elevation, 20) * DEG;
		_x.set(
			Math.cos(_look.azimuth * DEG) * Math.cos(up),
			Math.sin(up),
			Math.sin(_look.azimuth * DEG) * Math.cos(up)
		);
		this.#beam('second', r.orbit, r.beams * r.second * smoothstep(0.2, 0.7, r.flat));
	}
	/** From `_a` in the direction of `_x`, as broad as `_wide` and `_tall`, all in the axes of an aircraft. */
	#beam(on: 'first' | 'second', t: number, alpha: number): void {
		poseVehicle(on, t, _origin, _quat);
		_a.applyQuaternion(_quat).add(_origin);
		_x.applyQuaternion(_quat);
		_wide.applyQuaternion(_quat);
		_tall.applyQuaternion(_quat);
		this.#shade.beam(_a, _x, _wide, _tall, 4.5 * DEG, BEAM, 0.5 * alpha);
	}

	dispose(): void {
		this.#ribbons.dispose();
		this.#shade.dispose();
	}
}
interface Stretch {
	low: number;
	high: number;
	first: number;
	last: number;
	tail: number;
}
/** Metres that are drawn of the beam of an antenna on an aircraft. */
const BEAM = 3.6;
/** Pieces of a circle around a tower. */
const ROUND = 96;
const _look = { azimuth: 0, elevation: 0 };
const _wide = new Vector3();
const _tall = new Vector3();
const ELEMENTS = antennas.flat.layers.find((l) => l.key === 'radiating-elements')!.part;
const WAVES = 4;
const ARC = 10;

const _numbers: [number, number] = [0, 0];
const BOTH = ['high', 'low'] as const satisfies readonly RacerId[];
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

type Passing = Pick<Remote, 'orbit' | 'lapse'>;
/** How far the line of a place has gone over to the satellites that serve it now, as it is drawn. */
export const handover = (place: LowPlace, r: Passing): number => sinceChange(place, r.orbit, PASS * r.lapse);
/** Those that served it before, while it goes over. */
export const servedBefore = (place: LowPlace, r: Passing): readonly number[] =>
	servedBy(place, r.orbit - PASS * r.lapse);
