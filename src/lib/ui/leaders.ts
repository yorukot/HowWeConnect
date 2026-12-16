/**
 * Places names around a group of objects, each tied to its own by a fine line.
 *
 * Names to the left and right follow the slant of the rim they stand beside and are spread
 * so that none touches its neighbour. Names beyond the far and near side stand on poles
 * like small flags, lower ones in front, so that no line runs through a word.
 */
import type { Box } from './labels';

export interface LeaderRequest {
	/** A point on the rim of the group, and the direction that leads away from all groups. */
	x: number;
	y: number;
	dx: number;
	dy: number;
	/** Pixels in that direction until other groups are passed. */
	reach: number;
	width: number;
	height: number;
	/** Box around the group itself. */
	group: Box;
	/** How much of that box the objects of the group fill, from 0 to 1. */
	fill: number;
	/** Names with more weight stay when there is no room for all of them. */
	weight: number;
}

export interface Leader {
	/** Top left corner of the name. */
	left: number;
	top: number;
	/** The name stands to the left of its line and is set flush right. */
	flush: boolean;
	/** Corners of the line, from the group to the name; empty for a name on the group itself. */
	line: readonly (readonly [number, number])[];
}

export interface Surroundings {
	/** Where names may be. */
	bounds: Box;
	/** Boxes of the objects, which names beside them do not cover. */
	objects?: readonly Box[];
	/** Box of the sentences beside the picture. */
	text?: Box | null;
	/** Longest line that is still easy to follow, in pixels. */
	longest?: number;
	/** How far a line may run over other groups before it seems to belong to them. */
	crossing?: number;
	/** Large groups carry their names themselves, as on a narrow screen. */
	inside?: boolean;
}

/**
 * The best places for as many names as can be shown without touching each other, the text or
 * the edge of the window. Names are given their places in the order of their weight: one is
 * left out only if it does not fit among those that matter more, neither beside its group nor
 * on it.
 */
export function placeNames(
	requests: readonly LeaderRequest[],
	{ bounds, objects = [], text = null, longest = Infinity, crossing = Infinity, inside = false }: Surroundings
): (Leader | null)[] {
	const size = (i: number) => requests[i]!;
	const box = (i: number, at: Leader): Box => ({
		left: at.left - 2,
		top: at.top,
		right: at.left + size(i).width + 2,
		bottom: at.top + size(i).height
	});
	// With few names, one may be wider than its group: nothing next to it is named.
	const wide = requests.length > 4 ? 0.95 : 0.5;
	const roomy = (i: number) => {
		const { group, width, height, fill } = size(i);
		return fill > 0.5 && group.right - group.left > width * wide && group.bottom - group.top > height * 1.6;
	};
	type Places = ReadonlyMap<number, Leader>;
	const boxes = (places: Places) => [...places].map(([i, at]) => box(i, at));

	/** On the group itself: in its middle, or else nearer to its far or near side. */
	const within = (i: number, on: Places): Places | null => {
		const { group, width, height } = size(i);
		const left = (group.left + group.right - width) / 2;
		const spare = group.bottom - group.top - height;
		if (left < bounds.left || left + width > bounds.right) return null;
		for (const part of [0.5, 0.15, 0.85]) {
			const at: Leader = { left, top: group.top + spare * part, flush: false, line: [] };
			const b = box(i, at);
			if (b.top < bounds.top || b.bottom > bounds.bottom || strays(b, group, objects)) continue;
			if (!boxes(on).some((o) => meet(b, o))) return new Map([...on, [i, at]]);
		}
		return null;
	};

	/** Beside their groups, with lines; nothing if one of them does not find a good place. */
	const besides = (names: readonly number[], on: Places): Places | null => {
		const found = layoutLeaders(names.map(size), bounds, objects, text);
		const all = found.map((at, k) => box(names[k]!, at));
		const taken = boxes(on);
		const fine = found.every(({ line }, k) => {
			const b = all[k]!;
			const length = line
				.slice(1)
				.reduce((sum, p, n) => sum + Math.hypot(p[0] - line[n]![0], p[1] - line[n]![1]), 0);
			return (
				b.left >= bounds.left - 3 &&
				b.right <= bounds.right + 3 &&
				b.top >= bounds.top - 1 &&
				b.bottom <= bounds.bottom + 1 &&
				length <= longest &&
				!(text && meet(b, text)) &&
				!taken.some((o) => meet(b, o)) &&
				!all.some((o, j) => j > k && meet(b, o)) &&
				(crossing === Infinity || over(line, objects, size(names[k]!).group) <= crossing)
			);
		});
		return fine ? new Map(found.map((at, k) => [names[k]!, at])) : null;
	};

	const order = requests.map((_, i) => i).sort((a, b) => size(b).weight - size(a).weight);
	const result = (on: Places, aside: Places) => requests.map((_, i) => on.get(i) ?? aside.get(i) ?? null);

	// Most of the time there is room for everyone.
	let on: Places = new Map();
	const out: number[] = [];
	for (const i of order) {
		const next = inside && roomy(i) ? within(i, on) : null;
		if (next) on = next;
		else out.push(i);
	}
	const everyone = besides(out, on);
	if (everyone) return result(on, everyone);

	on = new Map();
	let aside: Places = new Map();
	for (const i of order) {
		const names = [...aside.keys()];
		const onto = () => {
			const next = roomy(i) ? within(i, on) : null;
			const others = next && besides(names, next);
			if (others) [on, aside] = [next, others];
			return !!others;
		};
		if (inside && onto()) continue;
		const next = besides([...names, i], on);
		if (next) aside = next;
		else if (!inside) onto();
	}
	return result(on, aside);
}

const meet = (a: Box, b: Box) =>
	a.left < b.right && b.left < a.right && a.top < b.bottom - 1 && b.top < a.bottom - 1;

const outside = (o: Box, own: Box) =>
	o.left < own.left - 1 || o.right > own.right + 1 || o.top < own.top - 1 || o.bottom > own.bottom + 1;

/** Whether a name on its group would also cover a good part of what belongs to others. */
function strays(name: Box, own: Box, objects: readonly Box[]): boolean {
	let covered = 0;
	for (const o of objects)
		if (meet(name, o) && outside(o, own))
			covered +=
				(Math.min(name.right, o.right) - Math.max(name.left, o.left)) *
				(Math.min(name.bottom, o.bottom) - Math.max(name.top, o.top));
	return covered > 0.15 * (name.right - name.left) * (name.bottom - name.top);
}

/** Pixels of a line that lie on objects outside a box. */
function over(line: Leader['line'], objects: readonly Box[], own: Box): number {
	const [xs, ys] = [line.map((p) => p[0]), line.map((p) => p[1])];
	const reach = {
		left: Math.min(...xs),
		top: Math.min(...ys),
		right: Math.max(...xs),
		bottom: Math.max(...ys)
	};
	const others = objects.filter(
		(o) =>
			o.left < reach.right &&
			o.right > reach.left &&
			o.top < reach.bottom &&
			o.bottom > reach.top &&
			outside(o, own)
	);
	if (!others.length) return 0;
	const STEP = 5;
	let sum = 0;
	for (let i = 1; i < line.length; i++) {
		const [[ax, ay], [bx, by]] = [line[i - 1]!, line[i]!];
		const n = Math.ceil(Math.hypot(bx - ax, by - ay) / STEP);
		for (let k = 0; k < n; k++) {
			const x = ax + ((bx - ax) * (k + 0.5)) / n;
			const y = ay + ((by - ay) * (k + 0.5)) / n;
			if (others.some((o) => x > o.left && x < o.right && y > o.top && y < o.bottom)) sum += STEP;
		}
	}
	return sum;
}

const CLEAR = 16;
const GAP = 7;
const BETWEEN = 3;

/** Moves values as little as possible so that they keep their order and their distances. */
export function spread(at: readonly number[], size: readonly number[], low: number, high: number): number[] {
	// Distances are taken out first; what remains only has to be in order.
	const before: number[] = [];
	let total = 0;
	for (const s of size) {
		before.push(total + s / 2);
		total += s;
	}
	const blocks: { sum: number; members: number[] }[] = [];
	const mean = (b: { sum: number; members: number[] }) => b.sum / b.members.length;
	at.forEach((value, i) => {
		blocks.push({ sum: value - before[i]!, members: [i] });
		while (blocks.length > 1 && mean(blocks.at(-2)!) > mean(blocks.at(-1)!)) {
			const last = blocks.pop()!;
			blocks.at(-1)!.sum += last.sum;
			blocks.at(-1)!.members.push(...last.members);
		}
	});
	const room = Math.max(low, high - total);
	const out: number[] = new Array<number>(at.length);
	for (const block of blocks)
		for (const i of block.members) out[i] = Math.min(Math.max(mean(block), low), room) + before[i]!;
	return out;
}

/**
 * @param objects boxes of the objects themselves, which no name may cover
 * @param text box of the text beside the picture, which names keep clear of
 */
export function layoutLeaders(
	requests: readonly LeaderRequest[],
	bounds: Box,
	objects: readonly Box[] = [],
	text: Box | null = null
): Leader[] {
	const out: (Leader | null)[] = requests.map(() => null);
	const ends = requests.map((r) => [r.x + r.dx * r.reach, r.y + r.dy * r.reach] as const);
	const sideways = requests.map((r) => Math.abs(r.dx) >= Math.abs(r.dy));
	const middle = (bounds.top + bounds.bottom) / 2;

	for (const sign of [-1, 1]) {
		let mine = requests
			.map((_, i) => i)
			.filter((i) => sideways[i] && Math.sign(requests[i]!.dx || 1) === sign)
			.sort((a, b) => ends[a]![1] - ends[b]![1]);
		for (let top = bounds.top; mine.length;) {
			const ys = spread(
				mine.map((i) => ends[i]![1]),
				mine.map((i) => requests[i]!.height + BETWEEN),
				top,
				bounds.bottom
			);
			const found = mine.map((i, k) => beside(requests[i]!, ends[i]!, ys[k]!, sign, objects));
			// Where there is no room at the side, the name goes above or below instead.
			const lost = mine.filter(
				(_, k) => found[k]!.left < bounds.left || found[k]!.left + requests[mine[k]!]!.width > bounds.right
			);
			if (lost.length) {
				for (const i of lost) sideways[i] = false;
				mine = mine.filter((i) => sideways[i]);
				continue;
			}
			const covers =
				text !== null &&
				found.some(
					(at, k) =>
						at.left < text.right + GAP &&
						at.left + requests[mine[k]!]!.width > text.left &&
						at.top < text.bottom &&
						at.top + requests[mine[k]!]!.height > text.top
				);
			if (covers && top < text.bottom) {
				top = text.bottom + GAP;
				continue;
			}
			mine.forEach((i, k) => (out[i] = found[k]!));
			break;
		}
	}

	for (const sign of [-1, 1]) {
		const way = (i: number) => {
			const r = requests[i]!;
			const natural = Math.abs(r.dx) >= Math.abs(r.dy) ? r.y - middle : r.dy;
			return natural < 0 ? -1 : 1;
		};
		const mine = requests
			.map((_, i) => i)
			.filter((i) => !sideways[i] && way(i) === sign)
			.sort((a, b) => ends[b]![0] - ends[a]![0]);
		// From right to left: a name that would cross the pole on its right goes one level up.
		const placed: { x: number; right: number; edge: number }[] = [];
		for (const i of mine) {
			const r = requests[i]!;
			const [tip, rim] = Math.abs(r.dx) >= Math.abs(r.dy) ? ([r.x, r.y] as const) : ends[i]!;
			const x = Math.max(bounds.left, Math.min(tip, bounds.right - r.width - GAP));
			const beyond = (a: number, b: number) => (sign < 0 ? Math.min(a, b) : Math.max(a, b));
			let edge = rim + sign * CLEAR;
			for (const o of objects)
				if (o.right > x - 2 && o.left < x + r.width + GAP)
					edge = beyond(edge, sign < 0 ? o.top - 5 : o.bottom + 5);
			for (const p of placed)
				if (x + r.width + GAP > p.x - 4 && x - 4 < p.right + GAP)
					edge = beyond(edge, p.edge + sign * (r.height + BETWEEN));
			const limit = sign < 0 ? bounds.top + r.height : bounds.bottom - r.height;
			edge = sign < 0 ? Math.max(edge, limit) : Math.min(edge, limit);
			placed.push({ x, right: x + r.width, edge });
			const top = sign < 0 ? edge - r.height : edge;
			out[i] = {
				left: x + GAP - 2,
				top,
				flush: false,
				line: [
					[r.x, r.y],
					[x, rim],
					[x, sign < 0 ? top + 4 : top + r.height - 4]
				]
			};
		}
	}
	return out.map((leader) => leader!);
}

/** A name at a given height left (−1) or right (+1) of everything that stands there. */
function beside(
	r: LeaderRequest,
	[tip]: readonly [number, number],
	y: number,
	sign: number,
	objects: readonly Box[]
): Leader {
	let x = tip + sign * CLEAR;
	const top = y - r.height / 2;
	for (const o of objects)
		if (o.top < top + r.height + 2 && o.bottom > top - 2)
			x = sign < 0 ? Math.min(x, o.left - CLEAR * 0.6) : Math.max(x, o.right + CLEAR * 0.6);
	const straight = Math.abs(y - r.y) < 1.5;
	return {
		left: sign < 0 ? x - GAP - r.width : x + GAP,
		top,
		flush: sign < 0,
		line: straight
			? [
					[r.x, r.y],
					[x, y]
				]
			: [
					[r.x, r.y],
					[x - sign * CLEAR * 0.6, y],
					[x, y]
				]
	};
}
