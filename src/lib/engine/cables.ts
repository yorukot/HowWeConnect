import { Vector3 } from 'three';
import network from '../data/network.json';
import { DEG, geoToUnit } from '../world/math';

/** One unbroken stretch of cable: points on the unit sphere, x y z after each other. */
export type Leg = Float32Array;

export interface Cable {
	/** Position in the list, which is also its position in the details file. */
	index: number;
	id: string;
	name: string;
	/** Start of service, or null where no source gives it. */
	year: number | null;
	/** The route as stored. */
	legs: Leg[];
	/** How many of the legs, at the end of the list, begin at another leg and not on a coast. */
	spurs?: number;
	/** Direction of the middle of the smallest circle around the whole cable. */
	centre: Vector3;
	/** Radius of that circle in radians. */
	radius: number;
}

/** Undoes the storage format: parts of a degree, each point relative to the last. */
export function decodeLeg(flat: readonly number[], per = 1000): Leg {
	const out = new Float32Array((flat.length / 2) * 3);
	const p = new Vector3();
	let lat = 0;
	let lon = 0;
	for (let i = 0; i < flat.length; i += 2) {
		lat += flat[i]!;
		lon += flat[i + 1]!;
		geoToUnit(lat / per, lon / per, p).toArray(out, (i / 2) * 3);
	}
	return out;
}

const _a = new Vector3();
const _b = new Vector3();
const _n = new Vector3();
const _c = new Vector3();

/** Smallest circle on the sphere around a set of points (Bădoiu–Clarkson iteration). */
export function enclosingCap(legs: readonly Leg[]): { centre: Vector3; radius: number } {
	const centre = new Vector3();
	for (const leg of legs) for (let i = 0; i < leg.length; i += 3) centre.add(_a.fromArray(leg, i));
	if (centre.lengthSq() < 1e-12) centre.set(1, 0, 0);
	centre.normalize();
	/** The point farthest from the centre, and how far it is: a chord, which stays exact for short cables. */
	const farthest = (out: Vector3): number => {
		let most = -1;
		for (const leg of legs)
			for (let i = 0; i < leg.length; i += 3) {
				const d = (centre.x - leg[i]!) ** 2 + (centre.y - leg[i + 1]!) ** 2 + (centre.z - leg[i + 2]!) ** 2;
				if (d > most) {
					most = d;
					out.fromArray(leg, i);
				}
			}
		return Math.sqrt(most);
	};
	for (let k = 1; k <= 60; k++) {
		farthest(_b);
		centre.lerp(_b, 1 / (k + 1)).normalize();
	}
	return { centre, radius: 2 * Math.asin(Math.min(1, farthest(_b) / 2)) };
}

interface Stored {
	id: string;
	name: string;
	year: number | null;
	legs: number[][];
	spurs?: number;
	/** Into how many parts a degree is divided; 1000 unless it says so. Short cables need more. */
	per?: number;
}

export const CABLES: Cable[] = (network.cables as Stored[]).map((c, index) => {
	const legs = c.legs.map((leg) => decodeLeg(leg, c.per));
	return { index, id: c.id, name: c.name, year: c.year, legs, spurs: c.spurs ?? 0, ...enclosingCap(legs) };
});

/** Every place where one of these cables comes ashore, once: x y z after each other. */
export function shores(cables: readonly Cable[]): Float32Array {
	const seen = new Map<string, Float32Array>();
	// Short cables are stored more finely than long ones, so the ends are compared in the coarser unit.
	const place = ([x, y, z]: Float32Array) =>
		[Math.asin(y!), Math.atan2(-z!, x!)].map((angle) => Math.round((angle / DEG) * 1000)).join();
	for (const { legs, spurs = 0 } of cables)
		legs.forEach((leg, i) => {
			const ends = [leg.subarray(leg.length - 3)];
			if (i < legs.length - spurs) ends.push(leg.subarray(0, 3));
			for (const p of ends) seen.set(place(p), p);
		});
	return new Float32Array([...seen.values()].flatMap((p) => [...p]));
}

/** Douglas–Peucker on the sphere: leaves out points closer than `tolerance` radians to the line. */
export function simplify(leg: Leg, tolerance: number): number[] {
	const n = leg.length / 3;
	const keep = new Uint8Array(n);
	keep[0] = keep[n - 1] = 1;
	const stack: [number, number][] = [[0, n - 1]];
	while (stack.length) {
		const [from, to] = stack.pop()!;
		_a.fromArray(leg, from * 3);
		_b.fromArray(leg, to * 3);
		_n.crossVectors(_a, _b);
		const flat = _n.lengthSq() > 1e-14;
		if (flat) _n.normalize();
		let worst = tolerance;
		let at = -1;
		for (let i = from + 1; i < to; i++) {
			_c.fromArray(leg, i * 3);
			const d = flat ? Math.abs(_c.dot(_n)) : _c.distanceTo(_a);
			if (d > worst) {
				worst = d;
				at = i;
			}
		}
		if (at > 0) {
			keep[at] = 1;
			stack.push([from, at], [at, to]);
		}
	}
	const out: number[] = [];
	for (let i = 0; i < n; i++) if (keep[i]) out.push(i);
	return out;
}

/** Segments ready for instancing: both ends, how far along the cable they are, and whose they are. */
export interface Segments {
	count: number;
	a: Float32Array;
	b: Float32Array;
	/** Distance in radians at both ends, a phase per cable, and the direction of its pulses. */
	run: Float32Array;
	cable: Uint16Array;
}

/**
 * Cuts cables into segments no longer than `longest` radians, so that they follow the
 * curve of the globe, after dropping detail smaller than `tolerance` radians.
 */
export function segments(cables: readonly Cable[], tolerance: number, longest: number): Segments {
	const a: number[] = [];
	const b: number[] = [];
	const run: number[] = [];
	const owner: number[] = [];
	const p = new Vector3();
	const q = new Vector3();
	const s = new Vector3();
	const e = new Vector3();
	for (const cable of cables) {
		const phase = (cable.index * 0.618) % 1;
		const sense = cable.index % 2 ? 1 : -1;
		for (const leg of cable.legs) {
			const along = new Float32Array(leg.length / 3);
			for (let i = 1; i < along.length; i++)
				along[i] = along[i - 1]! + p.fromArray(leg, (i - 1) * 3).angleTo(q.fromArray(leg, i * 3));
			const kept =
				tolerance > 0 ? simplify(leg, tolerance) : Array.from({ length: along.length }, (_, i) => i);
			for (let k = 0; k < kept.length - 1; k++) {
				const i = kept[k]!;
				const j = kept[k + 1]!;
				p.fromArray(leg, i * 3);
				q.fromArray(leg, j * 3);
				const pieces = Math.max(1, Math.ceil(p.angleTo(q) / longest));
				s.copy(p);
				for (let m = 1; m <= pieces; m++) {
					between(p, q, m / pieces, e);
					a.push(s.x, s.y, s.z);
					b.push(e.x, e.y, e.z);
					const from = along[i]!;
					const span = along[j]! - from;
					run.push(from + (span * (m - 1)) / pieces, from + (span * m) / pieces, phase, sense);
					owner.push(cable.index);
					s.copy(e);
				}
			}
		}
	}
	return {
		count: owner.length,
		a: new Float32Array(a),
		b: new Float32Array(b),
		run: new Float32Array(run),
		cable: new Uint16Array(owner)
	};
}

function between(p: Vector3, q: Vector3, t: number, out: Vector3): Vector3 {
	if (t >= 1) return out.copy(q);
	const w = p.angleTo(q);
	if (w < 1e-6) return out.copy(p).lerp(q, t);
	return out
		.copy(p)
		.multiplyScalar(Math.sin((1 - t) * w))
		.addScaledVector(q, Math.sin(t * w))
		.normalize();
}

/** Segments to a block; a block that is out of reach is skipped as a whole. */
export const BLOCK = 16;

/** A ball around each run of neighbouring segments: x, y, z and radius, in Earth radii. */
export function blocks(s: Segments): Float32Array {
	const out = new Float32Array(Math.ceil(s.count / BLOCK) * 4);
	for (let i = 0, k = 0; i < s.count; i += BLOCK, k += 4) {
		const end = Math.min(i + BLOCK, s.count);
		_c.set(0, 0, 0);
		for (let j = i * 3; j < end * 3; j += 3) _c.add(_a.fromArray(s.a, j)).add(_b.fromArray(s.b, j));
		_c.divideScalar((end - i) * 2).toArray(out, k);
		for (let j = i * 3; j < end * 3; j += 3)
			out[k + 3] = Math.max(
				out[k + 3]!,
				_c.distanceTo(_a.fromArray(s.a, j)),
				_c.distanceTo(_b.fromArray(s.b, j))
			);
	}
	return out;
}

/** All routes in full detail, for close views and for finding what is under the pointer. */
export const FINE = segments(CABLES, 0, Math.PI / 180);
export const FINE_BLOCKS = blocks(FINE);
