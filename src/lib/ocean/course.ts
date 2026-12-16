/**
 * A cable system as one connected thing: how far every point of it is from a chosen landing,
 * measured along the cable, and the way from one end to the other.
 *
 * The stored lines are separate: a trunk, and branches that begin at some point of it. Here they
 * are joined again where they touch. Where two parts do not touch, because the way between them
 * is on land (Egypt), the shortest gap is bridged.
 */
import { Vector3 } from 'three';
import type { Cable, Leg } from '../engine/cables';

/** Ends closer than this to a line belong to it, in radians (about 4 km). */
const TOUCH = 6e-4;

interface Node {
	leg: number;
	/** Distance along the leg, in radians. */
	along: number;
	dir: Vector3;
	/** Neighbours: index and distance. */
	ways: { to: number; far: number }[];
}

export interface Course {
	cable: Cable;
	/** Length of every leg and distance along it of every point, in radians. */
	lengths: number[];
	alongs: Float64Array[];
	/** Where the legs meet, and their ends. */
	nodes: Node[];
	/** Distance of every node from the start, in radians, along the cable. */
	from: Float64Array;
	/** The node from which each is reached, −1 for the start. */
	via: Int32Array;
	/** For every leg, the nodes on it: place on the leg, and distance from the start. */
	known: { along: number; from: number }[][];
	/** The farthest point of the system, in radians from the start. */
	reach: number;
	/** And where that is. */
	farthest: Vector3;
}

const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();

export function distances(leg: Leg): Float64Array {
	const along = new Float64Array(leg.length / 3);
	for (let i = 1; i < along.length; i++)
		along[i] = along[i - 1]! + _a.fromArray(leg, (i - 1) * 3).angleTo(_b.fromArray(leg, i * 3));
	return along;
}

/** The space that the points of a leg take up: least and greatest x, y and z. */
function boxOf(leg: Leg): number[] {
	const box = [1, 1, 1, -1, -1, -1];
	for (let i = 0; i < leg.length; i++) {
		const k = i % 3;
		box[k] = Math.min(box[k]!, leg[i]!);
		box[k + 3] = Math.max(box[k + 3]!, leg[i]!);
	}
	return box;
}
/** Arcs between points that are 30 degrees apart reach this far out of the box of their ends. */
const BULGE = 0.035;
const away = (box: number[], p: Vector3): boolean =>
	p.x < box[0]! - BULGE ||
	p.y < box[1]! - BULGE ||
	p.z < box[2]! - BULGE ||
	p.x > box[3]! + BULGE ||
	p.y > box[4]! + BULGE ||
	p.z > box[5]! + BULGE;

/** The point of a leg that is closest to `p`: how far away, and where along the leg, in radians. */
export function nearestOn(leg: Leg, along: Float64Array, p: Vector3): { far: number; along: number } {
	let far = Infinity;
	let at = 0;
	for (let i = 0; i < along.length - 1; i++) {
		const span = along[i + 1]! - along[i]!;
		if (span <= 0) continue;
		_a.fromArray(leg, i * 3);
		_b.fromArray(leg, i * 3 + 3);
		// The foot of the perpendicular on the great circle through both, if it lies between them.
		_c.crossVectors(_a, _b).normalize();
		const height = p.dot(_c);
		_c.multiplyScalar(-height).add(p);
		const inside = _c.angleTo(_a) <= span && _c.angleTo(_b) <= span;
		const [u, v] = [p.angleTo(_a), p.angleTo(_b)];
		const d = inside ? Math.abs(Math.asin(Math.min(1, Math.max(-1, height)))) : Math.min(u, v);
		if (d < far) [far, at] = [d, along[i]! + (inside ? _c.angleTo(_a) : u < v ? 0 : span)];
	}
	return { far, along: at };
}

/** The point of a leg at a distance from its beginning. */
export function pointOn(leg: Leg, along: Float64Array, s: number, out = new Vector3()): Vector3 {
	let low = 0;
	let high = along.length - 1;
	while (high - low > 1) {
		const middle = (low + high) >> 1;
		if (along[middle]! <= s) low = middle;
		else high = middle;
	}
	const span = along[high]! - along[low]!;
	const t = span > 0 ? Math.min(1, Math.max(0, (s - along[low]!) / span)) : 0;
	out.fromArray(leg, low * 3);
	return out.lerp(_c.fromArray(leg, high * 3), t).normalize();
}

/**
 * @param starts directions from which the distances are counted: the nearest end of the system to
 * each. Without any, every end that is not a branching point at sea counts: distances are then
 * those from the nearest landing.
 * @param bridges pairs of places between which the system goes on although no line is drawn there,
 * because the way is on land or a section is missing. They come before the shortest gap.
 */
export function courseOf(
	cable: Cable,
	starts?: readonly Vector3[],
	bridges: readonly (readonly [Vector3, Vector3])[] = []
): Course {
	const { legs } = cable;
	const alongs = legs.map(distances);
	const lengths = alongs.map((a) => a.at(-1)!);
	const boxes = legs.map(boxOf);
	const nodes: Node[] = [];
	const add = (leg: number, along: number, dir: Vector3) => nodes.push({ leg, along, dir, ways: [] }) - 1;
	const link = (a: number, b: number, far: number) => {
		nodes[a]!.ways.push({ to: b, far });
		nodes[b]!.ways.push({ to: a, far });
	};
	const ends = legs.map((leg, i) => [
		add(i, 0, new Vector3().fromArray(leg, 0)),
		add(i, lengths[i]!, new Vector3().fromArray(leg, leg.length - 3))
	]);
	// An end that touches another line is joined to it there.
	const atSea = new Set<number>();
	const inner: number[][] = legs.map(() => []);
	for (const pair of ends)
		for (const end of pair) {
			const { dir, leg: own } = nodes[end]!;
			legs.forEach((leg, j) => {
				if (j === own || away(boxes[j]!, dir)) return;
				const hit = nearestOn(leg, alongs[j]!, dir);
				if (hit.far > TOUCH) return;
				if (hit.along < TOUCH) return link(end, ends[j]![0]!, hit.far);
				if (hit.along > lengths[j]! - TOUCH) return link(end, ends[j]![1]!, hit.far);
				const node = add(j, hit.along, dir);
				inner[j]!.push(node);
				link(end, node, hit.far);
				atSea.add(end);
			});
		}
	legs.forEach((_, i) => {
		const all = [...ends[i]!, ...inner[i]!].sort((a, b) => nodes[a]!.along - nodes[b]!.along);
		for (let k = 1; k < all.length; k++)
			link(all[k - 1]!, all[k]!, nodes[all[k]!]!.along - nodes[all[k - 1]!]!.along);
	});

	const from = new Float64Array(nodes.length).fill(Infinity);
	const via = new Int32Array(nodes.length).fill(-1);
	const open: number[] = [];
	const begin = (i: number, at: number, back = -1) => {
		if (at >= from[i]!) return;
		from[i] = at;
		via[i] = back;
		open.push(i);
	};
	const flat = ends.flat();
	const closest = (s: Vector3) =>
		flat.reduce((a, b) => (nodes[b]!.dir.distanceToSquared(s) < nodes[a]!.dir.distanceToSquared(s) ? b : a));
	for (const [a, b] of bridges) link(closest(a), closest(b), a.angleTo(b));
	if (starts?.length) for (const s of starts) begin(closest(s), 0);
	else for (const end of flat) if (!atSea.has(end)) begin(end, 0);
	for (;;) {
		while (open.length) {
			let k = 0;
			for (let i = 1; i < open.length; i++) if (from[open[i]!]! < from[open[k]!]!) k = i;
			const [i] = open.splice(k, 1) as [number];
			for (const { to, far } of nodes[i]!.ways) begin(to, from[i]! + far, i);
		}
		// Parts that nothing touches: go on from the shortest gap.
		let gap = { far: Infinity, a: -1, b: -1 };
		for (const a of flat)
			if (from[a] === Infinity)
				for (let b = 0; b < nodes.length; b++)
					if (from[b]! < Infinity) {
						const far = nodes[a]!.dir.distanceTo(nodes[b]!.dir);
						if (far < gap.far) gap = { far, a, b };
					}
		if (gap.a < 0) break;
		begin(gap.a, from[gap.b]! + gap.far, gap.b);
	}
	const farthest = nodes[0]?.dir ?? new Vector3(1, 0, 0);
	const known: Course['known'] = legs.map(() => []);
	nodes.forEach((n, i) => known[n.leg]!.push({ along: n.along, from: from[i]! }));
	const course: Course = { cable, lengths, alongs, nodes, from, via, known, reach: 0, farthest };
	for (const pair of ends)
		for (const end of pair)
			if (from[end]! > course.reach) Object.assign(course, { reach: from[end]!, farthest: nodes[end]!.dir });
	// Between two landings the farthest point is somewhere on the way.
	for (let i = 0; i < legs.length; i++)
		for (const a of alongs[i]!) course.reach = Math.max(course.reach, distanceAt(course, i, a));
	return course;
}

/** Distance from the start to a point given by its leg and its place on it, in radians. */
export function distanceAt(course: Course, leg: number, along: number): number {
	let best = Infinity;
	for (const n of course.known[leg]!) best = Math.min(best, n.from + Math.abs(n.along - along));
	return best;
}

/** One line from the start to the end closest to `to`, as points on the unit sphere. */
export class Line {
	readonly points: Vector3[] = [];
	/** Distance from the start, in radians. */
	readonly at: number[] = [];
	/** Parts of the legs that belong to it: leg, from, to. */
	readonly parts: { leg: number; from: number; to: number }[] = [];

	constructor(course: Course, to: Vector3) {
		const { nodes, via, cable, alongs } = course;
		let end = 0;
		for (let i = 0; i < nodes.length; i++)
			if (nodes[i]!.dir.distanceToSquared(to) < nodes[end]!.dir.distanceToSquared(to)) end = i;
		const way: number[] = [];
		for (let i = end; i >= 0; i = via[i]!) way.unshift(i);
		const push = (p: Vector3) => {
			const last = this.points.at(-1);
			const far = last ? last.angleTo(p) : 0;
			if (last && far < 1e-9) return;
			this.at.push((this.at.at(-1) ?? 0) + far);
			this.points.push(p.clone());
		};
		push(nodes[way[0]!]!.dir);
		for (let k = 1; k < way.length; k++) {
			const [a, b] = [nodes[way[k - 1]!]!, nodes[way[k]!]!];
			if (a.leg === b.leg) {
				const along = alongs[a.leg]!;
				const inside = [...along.keys()].filter(
					(i) => along[i]! > Math.min(a.along, b.along) && along[i]! < Math.max(a.along, b.along)
				);
				if (a.along > b.along) inside.reverse();
				for (const i of inside) push(_a.fromArray(cable.legs[a.leg]!, i * 3));
				this.parts.push({ leg: a.leg, from: Math.min(a.along, b.along), to: Math.max(a.along, b.along) });
			}
			push(b.dir);
		}
	}

	get length(): number {
		return this.at.at(-1)!;
	}

	/** The point at a share of the way, 0 to 1. */
	point(share: number, out = new Vector3()): Vector3 {
		const s = Math.min(1, Math.max(0, share)) * this.length;
		let i = 1;
		while (i < this.at.length - 1 && this.at[i]! < s) i++;
		const span = this.at[i]! - this.at[i - 1]!;
		return out
			.lerpVectors(this.points[i - 1]!, this.points[i]!, span > 0 ? (s - this.at[i - 1]!) / span : 0)
			.normalize();
	}

	/** Whether a point of a leg lies on the way. */
	has(leg: number, along: number): boolean {
		return this.parts.some((p) => p.leg === leg && along >= p.from - 1e-9 && along <= p.to + 1e-9);
	}
}
