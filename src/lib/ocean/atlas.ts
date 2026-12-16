/**
 * Cables packed for drawing: what the vertex shader needs to know about each piece of line to let
 * it grow, step back, or lie down round the equator. Computed once; nothing here runs per frame.
 */
import { Vector3 } from 'three';
import { type Cable, type Leg, simplify } from '../engine/cables';
import { clamp, DEG } from '../world/math';
import { type Course, courseOf, distanceAt, distances, type Line } from './course';
import { TOTAL_LOOPS } from './lengths';
import { drawnLength, landingsOf, type RegionId, regionOf, REGIONS } from './regions';
import { arrivalOf, type Laid, layOut } from './winding';

/** Kinds of line: in service, and planned, being built or not yet lit. */
export const FULL = 0;
export const BROKEN = 1;

/** Arrays for one instanced ribbon per piece. */
export interface Pieces {
	count: number;
	/** Both ends on the unit sphere. */
	a: Float32Array;
	b: Float32Array;
	/** The same two points on the simplified line, and the weight and the group as the fourth. */
	smoothA: Int16Array;
	smoothB: Int16Array;
	/** When the growing line reaches both ends, 0 to 1; and their distance along the leg. */
	grow: Float32Array;
	/** Place of both ends on the line round the equator, in trips; and when they arrive there. */
	wind: Float32Array;
	/** Weight 0 to 255, group, kind, and whether it belongs to the line itself (1) or a branch (0). */
	info: Uint8Array;
}

/** What has to be known about a cable besides its course. */
export interface Standing {
	region: RegionId;
	/** Legs not in service: drawn broken, and not part of the length that goes round the equator. */
	planned: (leg: number) => boolean;
}

/** One leg with everything about it. */
export interface Strand {
	leg: Leg;
	/** When growth reaches a point at this distance along the leg, 0 to 1. */
	arrival: (along: number) => number;
	/** 0 a line of local importance, 1 an ocean crossing. */
	weight: number;
	group: number;
	kind: number;
	main: boolean;
	laid: Laid | null;
	/** Trips round the equator per radian of this leg. */
	stretch: number;
}

const _p = new Vector3();
const _q = new Vector3();
const _r = new Vector3();

/** Half the width of the window over which a line is averaged to become simpler, in radians. */
const SMOOTH = 0.2;

/** Returns the average position around a point of the leg; the ends stay where they are. */
export function smoother(leg: Leg, along: Float64Array): (s: number, out: Vector3) => Vector3 {
	const n = along.length;
	const length = along[n - 1]!;
	const sums = new Float64Array(n * 3);
	for (let i = 1; i < n; i++)
		for (let k = 0; k < 3; k++)
			sums[i * 3 + k] =
				sums[i * 3 - 3 + k]! + ((along[i]! - along[i - 1]!) * (leg[i * 3 + k]! + leg[i * 3 - 3 + k]!)) / 2;
	const before = (s: number, out: Vector3): Vector3 => {
		let low = 0;
		let high = n - 1;
		while (high - low > 1) {
			const middle = (low + high) >> 1;
			if (along[middle]! <= s) low = middle;
			else high = middle;
		}
		const span = along[high]! - along[low]!;
		const d = clamp(s - along[low]!, 0, span);
		const t = span > 0 ? d / span : 0;
		const at = (k: number) => {
			const p = leg[low * 3 + k]!;
			return sums[low * 3 + k]! + d * (p + ((leg[high * 3 + k]! - p) * t) / 2);
		};
		return out.set(at(0), at(1), at(2));
	};
	return (s, out) => {
		const w = Math.min(SMOOTH, s, length - s);
		if (w < 1e-7) return pointAt(leg, along, s, out);
		before(s + w, out).sub(before(s - w, _r));
		return out.normalize();
	};
}

function pointAt(leg: Leg, along: Float64Array, s: number, out: Vector3): Vector3 {
	let i = 1;
	while (i < along.length - 1 && along[i]! < s) i++;
	const span = along[i]! - along[i - 1]!;
	const t = span > 0 ? clamp((s - along[i - 1]!) / span, 0, 1) : 0;
	out.fromArray(leg, i * 3 - 3);
	return between(out, _r.fromArray(leg, i * 3), t, out);
}

function between(p: Vector3, q: Vector3, t: number, out: Vector3): Vector3 {
	const w = p.angleTo(q);
	if (w < 1e-6 || t <= 0 || t >= 1) return t >= 1 ? out.copy(q) : out.copy(p).lerp(q, clamp(t, 0, 1));
	const [k, m] = [Math.sin((1 - t) * w), Math.sin(t * w)];
	return out.set(p.x * k + q.x * m, p.y * k + q.y * m, p.z * k + q.z * m).normalize();
}

/**
 * Cuts strands into pieces no longer than `longest` radians, after dropping bends smaller than
 * `tolerance`. Strands keep their order, which is the order of drawing.
 */
export function pack(
	strands: readonly Strand[],
	tolerance: number,
	longest: number,
	loops = TOTAL_LOOPS.exact
): Pieces {
	const a: number[] = [];
	const b: number[] = [];
	const smoothA: number[] = [];
	const smoothB: number[] = [];
	const grow: number[] = [];
	const wind: number[] = [];
	const info: number[] = [];
	const s = new Vector3();
	const e = new Vector3();
	const short = (v: Vector3, out: number[]) =>
		out.push(Math.round(v.x * 32767), Math.round(v.y * 32767), Math.round(v.z * 32767), 0);
	for (const strand of strands) {
		const { leg, laid } = strand;
		const along = distances(leg);
		const length = along.at(-1)!;
		const soft = smoother(leg, along);
		const run = (d: number) => (laid ? laid.from + (laid.reversed ? length - d : d) * strand.stretch : -1);
		// With few cables each is stretched more, and the loops must be as round as with many.
		const step = longest / Math.max(1, (strand.stretch * 2 * Math.PI) / 1.25);
		const kept = tolerance > 0 ? simplify(leg, tolerance) : Array.from(along.keys());
		for (let k = 1; k < kept.length; k++) {
			const [i, j] = [kept[k - 1]!, kept[k]!];
			_p.fromArray(leg, i * 3);
			_q.fromArray(leg, j * 3);
			const pieces = Math.max(1, Math.ceil(_p.angleTo(_q) / step));
			const span = along[j]! - along[i]!;
			s.copy(_p);
			for (let m = 1; m <= pieces; m++) {
				between(_p, _q, m / pieces, e);
				const from = along[i]! + (span * (m - 1)) / pieces;
				const to = along[i]! + (span * m) / pieces;
				a.push(s.x, s.y, s.z);
				b.push(e.x, e.y, e.z);
				short(soft(from, _hold), smoothA);
				short(soft(to, _hold), smoothB);
				grow.push(strand.arrival(from), strand.arrival(to), from, to);
				const [u, v] = [run(from), run(to)];
				wind.push(u, v, laid ? arrivalOf(u / loops) : 0, laid ? arrivalOf(v / loops) : 0);
				info.push(Math.round(strand.weight * 255), strand.group, strand.kind, strand.main ? 1 : 0);
				s.copy(e);
			}
		}
	}
	return {
		count: a.length / 3,
		a: new Float32Array(a),
		b: new Float32Array(b),
		smoothA: new Int16Array(smoothA),
		smoothB: new Int16Array(smoothB),
		grow: new Float32Array(grow),
		wind: new Float32Array(wind),
		info: new Uint8Array(info)
	};
}
const _hold = new Vector3();

/** Share of a group's time in which its shortest line is drawn; long ones take all of it. */
const QUICK = 0.3;

const KM = 1 / 6371;
/** From a line within a country to one across an ocean. */
const weightOf = (length: number) => clamp(Math.log(length / (250 * KM)) / Math.log(24), 0, 1);

export interface Atlas {
	/** All cables but the one that has a drawing of its own. */
	strands: Strand[];
	/** Legs of the one, with growth from its own start. */
	one: Strand[];
	/** Longitude in degrees at which the first loop begins. */
	start: number;
	/** Sum of the drawn lengths that are laid round the equator, in kilometers, as drawn. */
	drawnKm: number;
	standings: Standing[];
}

/**
 * Everything about all cables. `one` is the cable that the story follows, `line` its way from
 * one end to the other; it is laid round the equator before the others.
 */
export function atlasOf(
	cables: readonly Cable[],
	one: { cable: Cable; course: Course; line: Line },
	told: (cable: Cable) => Partial<Standing> = () => ({}),
	loops = TOTAL_LOOPS.exact
): Atlas {
	const R = 6371;
	const courses = cables.map((cable) => (cable === one.cable ? one.course : courseOf(cable)));
	const standings = cables.map((cable, c): Standing => {
		const known = told(cable);
		// Where the one is measured from Taiwan, its landings are still all of its ends.
		const ends = cable === one.cable ? courseOf(cable) : courses[c]!;
		return {
			region: known.region ?? regionOf(landingsOf(ends)),
			planned: known.planned ?? (() => false)
		};
	});
	interface Draft extends Strand {
		cable: number;
		length: number;
	}
	const drafts: Draft[] = [];
	cables.forEach((cable, c) => {
		const { region, planned } = standings[c]!;
		const own = cable === one.cable;
		const course = courses[c]!;
		const most = Math.max(0, ...course.lengths) / 2;
		const size = weightOf(drawnLength(course));
		cable.legs.forEach((leg, i) => {
			const length = course.lengths[i]!;
			// A ferry's width, rounded away in the stored coordinates.
			if (length < 1e-9) return;
			const main = own && one.line.parts.some((p) => p.leg === i);
			const reach = own ? one.line.length : Math.max(course.reach, most);
			// Short cables take less time than long ones, but none is there at once.
			const time = own ? 1 : QUICK + (1 - QUICK) * Math.min(1, reach / LONGEST);
			const branch = clamp(length / (900 * KM), 0.35, 1);
			drafts.push({
				leg,
				arrival: (along) => Math.min(1, (distanceAt(course, i, along) / reach) * time),
				weight: own ? 1 : size * branch,
				group: REGIONS.indexOf(region),
				kind: planned(i) ? BROKEN : FULL,
				main,
				laid: null,
				stretch: 0,
				cable: c,
				length
			});
		});
	});
	const going = drafts.filter((d) => d.kind === FULL);
	const total = going.reduce((sum, d) => sum + d.length, 0);
	const { laid, start } = layOut(
		going.map(({ leg, length }) => {
			const [from, to] = [lonOf(leg, 0), lonOf(leg, leg.length / 3 - 1)];
			const east = ((((to - from + 180) % 360) + 360) % 360) - 180;
			return { length, middle: middleOf(leg), eastwards: east >= 0 };
		}),
		loops,
		going.findIndex((d) => d.main)
	);
	going.forEach((d, i) => Object.assign(d, { laid: laid[i]!, stretch: loops / total }));
	// Fine lines first, so that the long ones lie over them.
	const others = drafts.filter((d) => !d.main).sort((x, y) => x.weight - y.weight);
	return {
		strands: others,
		one: drafts.filter((d) => d.main),
		start,
		drawnKm: total * R,
		standings
	};
}
/** Half of an ordinary ocean crossing: lines of this length take all the time of their group. */
const LONGEST = 5000 * KM;

const lonOf = (leg: Leg, i: number) => Math.atan2(-leg[i * 3 + 2]!, leg[i * 3]!) / DEG;
function middleOf(leg: Leg): number {
	let [x, z] = [0, 0];
	const along = distances(leg);
	for (let i = 1; i < along.length; i++) {
		const w = along[i]! - along[i - 1]!;
		x += w * (leg[i * 3]! + leg[i * 3 - 3]!);
		z += w * (leg[i * 3 + 2]! + leg[i * 3 - 1]!);
	}
	return Math.atan2(-z, x) / DEG;
}

/**
 * One system drawn over the others, growing from its start to its farthest end. `planned` says
 * which legs are not in service. Round the equator it makes `trips` trips, for the comparison.
 */
export function systemOf(
	course: Course,
	trips: number,
	planned: (leg: number) => boolean = () => false
): Strand[] {
	const { cable, lengths, reach } = course;
	const total = lengths.reduce((a, b) => a + b, 0);
	const order = cable.legs
		.map((_, i) => i)
		.sort((a, b) => distanceAt(course, a, lengths[a]! / 2) - distanceAt(course, b, lengths[b]! / 2));
	let at = 0;
	const strands: Strand[] = [];
	for (const i of order) {
		const length = lengths[i]!;
		const reversed = distanceAt(course, i, 0) > distanceAt(course, i, length);
		strands.push({
			leg: cable.legs[i]!,
			arrival: (along) => distanceAt(course, i, along) / reach,
			weight: 1,
			group: 0,
			kind: planned(i) ? BROKEN : FULL,
			main: true,
			laid: { from: at, reversed },
			stretch: trips / total
		});
		at += (length / total) * trips;
	}
	return strands;
}
