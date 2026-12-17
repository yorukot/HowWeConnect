/**
 * The connections of everybody else around the home.
 *
 * Every house near by has a line to the street in front of it, and the lines of a street go
 * together to the exchange, by the shortest way along the streets. That is worked out here,
 * once, from the houses and streets of the layout. It is an illustration of how connections
 * gather, not a plan of a real network; the lines of the mobile network are not part of it.
 */
import { Vector3 } from 'three';
import street from './layout/street.json';
import { houses, streets } from './city';

export interface Branch {
	readonly points: readonly Vector3[];
	/** Metres still to go to the exchange, at the first and at the last point. */
	readonly from: number;
	readonly to: number;
	/** Share of all homes whose lines run here, from 0 to 1. */
	readonly load: number;
	/** Number of the house that it belongs to, or −1 for a line that several share. */
	readonly house: number;
}

type Spot = readonly [number, number];
interface Edge {
	a: number;
	b: number;
	length: number;
	/** Points of the street between its two ends. */
	line: Spot[];
	/** Houses on it: metres from the end `a`. */
	doors: { at: number; house: number; spot: Spot }[];
}

/** Houses within this many metres from the middle of the model have a line. */
const REACH = 400;
const MIDDLE: Spot = [-90, 0];
/** The lines under the street lie in the upper ducts, as deep as the main cable; a house is left higher up. */
const DEEP = street.ducts.top - street.ducts.outer / 2;
const DOOR = -0.45;
/** Where the line of the home turns off the street and into the exchange. */
const GATE: Spot = [-190, street.ducts.z];

const distance = (a: Spot, b: Spot) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const mix = (a: Spot, b: Spot, t: number): Spot => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Nearest place on a line: metres along it, metres away, and the place itself. */
function nearest(line: readonly Spot[], p: Spot): { along: number; off: number; spot: Spot } {
	let best = { along: 0, off: Infinity, spot: line[0]! };
	let start = 0;
	for (let i = 1; i < line.length; i++) {
		const [a, b] = [line[i - 1]!, line[i]!];
		const length = distance(a, b);
		const t = Math.min(
			1,
			Math.max(0, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (length * length || 1))
		);
		const spot = mix(a, b, t);
		const off = distance(spot, p);
		if (off < best.off) best = { along: start + t * length, off, spot };
		start += length;
	}
	return best;
}

/** Where two lines cross, if they do. */
function crossings(a: readonly Spot[], b: readonly Spot[]): Spot[] {
	const out: Spot[] = [];
	for (let i = 1; i < a.length; i++)
		for (let k = 1; k < b.length; k++) {
			const [p, q, r, s] = [a[i - 1]!, a[i]!, b[k - 1]!, b[k]!];
			const d = (q[0] - p[0]) * (s[1] - r[1]) - (q[1] - p[1]) * (s[0] - r[0]);
			if (Math.abs(d) < 1e-9) continue;
			const t = ((r[0] - p[0]) * (s[1] - r[1]) - (r[1] - p[1]) * (s[0] - r[0])) / d;
			const u = ((r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0])) / d;
			if (t >= 0 && t <= 1 && u >= 0 && u <= 1) out.push(mix(p, q, t));
		}
	return out;
}

/** The streets as lines that lie where their ducts are. */
function ducts(): { width: number; line: Spot[] }[] {
	const { road } = street;
	const middle = (road.pavement[0]! + road.farPavement[1]!) / 2;
	return streets()
		.filter(({ line }) => line.some((p) => distance(p, MIDDLE) < REACH + 60))
		.map(({ width, line }) => {
			const along = line.every((p) => Math.abs(p[1] - middle) < 1.5);
			// The street of the home has its ducts near the north side. Elsewhere they are a little
			// beside the middle, which leaves the line of the cell site a way of its own.
			const moved = line.map((p, i): Spot => {
				if (along) return [p[0], street.ducts.z];
				const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
				const l = distance(a, b) || 1;
				return [p[0] - ((b[1] - a[1]) / l) * 1.9, p[1] + ((b[0] - a[0]) / l) * 1.9];
			});
			return { width, line: moved };
		});
}

function network(): { nodes: Spot[]; edges: Edge[]; gate: number } {
	const lines = ducts();
	// A lane ends at the edge of a street; its ducts go on to those of the street.
	const full = lines.map(({ line }, i) => {
		const reach = (end: Spot): Spot | null => {
			let best: { off: number; spot: Spot } | null = null;
			lines.forEach((other, k) => {
				if (k === i) return;
				const n = nearest(other.line, end);
				if (n.off < other.width / 2 + 5 && n.off > 0.01 && (!best || n.off < best.off)) best = n;
			});
			return (best as { spot: Spot } | null)?.spot ?? null;
		};
		const [head, tail] = [reach(line[0]!), reach(line.at(-1)!)];
		return [...(head ? [head] : []), ...line, ...(tail ? [tail] : [])];
	});
	const nodes: Spot[] = [];
	const node = (p: Spot): number => {
		const known = nodes.findIndex((q) => distance(p, q) < 1.2);
		return known >= 0 ? known : nodes.push(p) - 1;
	};
	const edges: Edge[] = [];
	full.forEach((line, i) => {
		const stops = [line[0]!, line.at(-1)!];
		full.forEach((other, k) => {
			if (k === i) return;
			stops.push(...crossings(line, other));
			for (const end of [other[0]!, other.at(-1)!]) {
				const n = nearest(line, end);
				if (n.off < 0.5) stops.push(n.spot);
			}
		});
		const gate = nearest(line, GATE);
		if (gate.off < 0.5) stops.push(gate.spot);
		const ordered = stops
			.map((p) => ({ id: node(p), at: nearest(line, p).along }))
			.sort((a, b) => a.at - b.at)
			.filter((s, n, all) => n === 0 || (s.id !== all[n - 1]!.id && s.at - all[n - 1]!.at > 0.5));
		for (let n = 1; n < ordered.length; n++) {
			const [a, b] = [ordered[n - 1]!, ordered[n]!];
			const inner = line.filter((p) => {
				const { along } = nearest(line, p);
				return along > a.at + 0.5 && along < b.at - 0.5;
			});
			edges.push({
				a: a.id,
				b: b.id,
				length: b.at - a.at,
				line: [nodes[a.id]!, ...inner, nodes[b.id]!],
				doors: []
			});
		}
	});
	return { nodes, edges, gate: node(GATE) };
}

/** Part of a line between two distances from its start. */
function cut(line: readonly Spot[], from: number, to: number): Spot[] {
	const out: Spot[] = [];
	let start = 0;
	for (let i = 1; i < line.length; i++) {
		const [a, b] = [line[i - 1]!, line[i]!];
		const length = distance(a, b) || 1e-9;
		const [t0, t1] = [Math.max(0, (from - start) / length), Math.min(1, (to - start) / length)];
		if (t1 > t0) {
			if (!out.length) out.push(mix(a, b, t0));
			out.push(mix(a, b, t1));
		}
		start += length;
	}
	return out;
}

const under = ([x, z]: Spot, y = DEEP) => new Vector3(x, y, z);

let made: readonly Branch[] | null = null;
/** All lines of the other homes, each from a house or a corner towards the exchange. */
export function branches(): readonly Branch[] {
	if (made) return made;
	const { nodes, edges, gate } = network();
	// Shortest ways from every corner to the exchange.
	const far = nodes.map(() => Infinity);
	const next = nodes.map((): Edge | null => null);
	far[gate] = 0;
	const open = new Set([gate]);
	while (open.size) {
		const here = [...open].reduce((a, b) => (far[b]! < far[a]! ? b : a));
		open.delete(here);
		for (const edge of edges) {
			if (edge.a !== here && edge.b !== here) continue;
			const there = edge.a === here ? edge.b : edge.a;
			const way = far[here]! + edge.length;
			if (way >= far[there]! - 1e-6) continue;
			far[there] = way;
			next[there] = edge;
			open.add(there);
		}
	}
	const all = houses();
	all.forEach((h, house) => {
		if (distance([h.x, h.z], MIDDLE) > REACH) return;
		// Out of the front, and not through the house.
		const a = (h.turn * Math.PI) / 180;
		const front: Spot = [h.x + (Math.sin(a) * h.depth) / 2, h.z + (Math.cos(a) * h.depth) / 2];
		let best: { edge: Edge; along: number; off: number; spot: Spot } | null = null;
		for (const edge of edges) {
			const n = nearest(edge.line, front);
			const ahead = (n.spot[0] - front[0]) * Math.sin(a) + (n.spot[1] - front[1]) * Math.cos(a);
			// Only straight over the pavement: what lies further back has others in front of it.
			if (ahead > 0.9 * n.off && n.off < 15 && (!best || n.off < best.off)) best = { edge, ...n };
		}
		if (best && Number.isFinite(Math.min(far[best.edge.a]!, far[best.edge.b]!)))
			best.edge.doors.push({ at: best.along, house, spot: front });
	});

	const out: Branch[] = [];
	const homes = edges.reduce((n, e) => n + e.doors.length, 0) || 1;
	const piece = (line: Spot[], from: number, to: number, count: number) =>
		out.push({ points: line.map((p) => under(p)), from, to, load: count / homes, house: -1 });
	/** Doors of a street by the end of it that is nearer to the exchange for them. */
	const sides = edges.map(({ a, b, length, doors }) => {
		const left = doors.filter(({ at }) => far[a]! + at <= far[b]! + length - at).sort((p, q) => q.at - p.at);
		const right = doors.filter((d) => !left.includes(d)).sort((p, q) => p.at - q.at);
		return { left, right };
	});
	// How many lines come together at every corner, from the far corners inwards.
	const load = nodes.map(() => 0);
	edges.forEach(({ a, b }, i) => {
		load[a]! += sides[i]!.left.length;
		load[b]! += sides[i]!.right.length;
	});
	for (const id of nodes.map((_, i) => i).sort((p, q) => far[q]! - far[p]!)) {
		const edge = next[id];
		if (!edge || !load[id]) continue;
		const [line, to] = edge.a === id ? [edge.line, edge.b] : [[...edge.line].reverse(), edge.a];
		piece(line, far[id]!, far[to]!, load[id]!);
		load[to]! += load[id]!;
	}
	edges.forEach((edge, i) => {
		const { left, right } = sides[i]!;
		const [a, b] = [far[edge.a]!, far[edge.b]!];
		for (const doors of [left, right])
			for (const { at, house, spot } of doors) {
				const to = doors === left ? a + at : b + edge.length - at;
				const join = nearest(edge.line, spot).spot;
				const points = [under(spot, DOOR), under(mix(spot, join, 0.35)), under(join)];
				out.push({ points, from: to + distance(spot, join), to, load: 0, house });
			}
		// Streets that others pass through are there already.
		const passed = (id: number) => next[id] === edge && load[id]! > 0;
		if (left.length && !passed(edge.b))
			piece(cut(edge.line, 0, left[0]!.at).reverse(), a + left[0]!.at, a, left.length);
		if (right.length && !passed(edge.a))
			piece(cut(edge.line, right[0]!.at, edge.length), b + edge.length - right[0]!.at, b, right.length);
	});
	return (made = out);
}
