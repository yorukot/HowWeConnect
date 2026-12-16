import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { makeAnchor, Units } from '#lib/engine/actors/units.ts';
import { Director } from '#lib/engine/director.ts';
import { around } from '#lib/engine/experience.ts';
import { View } from '#lib/engine/view.ts';
import { en } from '#lib/i18n/locales/en/index.ts';
import { UNIT } from '#lib/stats/field.ts';
import { fromFloor } from '#lib/stats/floor.ts';
import type { Look } from '#lib/stats/show.ts';
import type { Box } from '#lib/ui/labels.ts';
import {
	layoutLeaders,
	type Leader,
	type LeaderRequest,
	placeNames,
	spread,
	type Surroundings
} from '#lib/ui/leaders.ts';

/** Repeatable pseudo-random numbers from 0 to 1. */
const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const between = (next: () => number, low: number, high: number) => low + next() * (high - low);

const boxOf = (r: LeaderRequest, at: Leader): Box => ({
	left: at.left,
	top: at.top,
	right: at.left + r.width,
	bottom: at.top + r.height
});
/** How far two boxes reach into each other, in pixels; nothing if they do not meet. */
const overlap = (a: Box, b: Box) =>
	Math.max(
		0,
		Math.min(
			Math.min(a.right, b.right) - Math.max(a.left, b.left),
			Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
		)
	);
/** Names are set in lines with air above and below: a pixel is not yet a collision. */
const TOUCH = 1.01;

/** Pairs of names that cover each other, names over the text, and names outside the window. */
function faults(requests: readonly LeaderRequest[], found: readonly (Leader | null)[], s: Surroundings) {
	const boxes = found.map((at, i) => at && boxOf(requests[i]!, at));
	const out: string[] = [];
	boxes.forEach((a, i) => {
		if (!a) return;
		const { bounds, text } = s;
		if (
			a.left < bounds.left - TOUCH ||
			a.right > bounds.right + TOUCH ||
			a.top < bounds.top - TOUCH ||
			a.bottom > bounds.bottom + TOUCH
		)
			out.push(`${i} leaves the window`);
		if (text && overlap(a, text) > TOUCH) out.push(`${i} covers the text`);
		boxes.slice(i + 1).forEach((b, k) => {
			if (b && overlap(a, b) > TOUCH) out.push(`${i} covers ${i + 1 + k}`);
		});
	});
	return out;
}

describe('spreading names along an edge', () => {
	const cases = Array.from({ length: 300 }, (_, seed) => {
		const next = random(seed + 1);
		const n = 1 + Math.floor(next() * 12);
		const size = Array.from({ length: n }, () => between(next, 14, 30));
		const at = Array.from({ length: n }, () => between(next, -40, 640)).sort((a, b) => a - b);
		const low = between(next, 0, 60);
		const total = size.reduce((a, b) => a + b, 0);
		return { at, size, low, high: low + total + next() * 400 };
	});
	const gaps = (out: readonly number[], size: readonly number[]) =>
		out.slice(1).map((y, i) => y - out[i]! - (size[i]! + size[i + 1]!) / 2);

	it('leaves names alone that are far enough apart', () => {
		expect(spread([20, 60, 100], [20, 20, 20], 0, 200)).toEqual([20, 60, 100]);
		expect(spread([], [], 0, 200)).toEqual([]);
	});
	it('moves two that meet by the same amount in opposite directions', () => {
		expect(spread([50, 50], [20, 20], 0, 200)).toEqual([40, 60]);
	});
	it('keeps the order, the distances and the limits', () => {
		for (const { at, size, low, high } of cases) {
			const out = spread(at, size, low, high);
			for (const gap of gaps(out, size)) expect(gap).toBeGreaterThan(-1e-6);
			expect(out[0]! - size[0]! / 2).toBeGreaterThan(low - 1e-6);
			expect(out.at(-1)! + size.at(-1)! / 2).toBeLessThan(high + 1e-6);
		}
	});
	it('moves them no farther than necessary', () => {
		const cost = (out: readonly number[], at: readonly number[]) =>
			out.reduce((sum, y, i) => sum + (y - at[i]!) ** 2, 0);
		for (const { at, size, low, high } of cases) {
			const out = spread(at, size, low, high);
			// No run of neighbours can be pushed to a better place without breaking a rule.
			for (let a = 0; a < out.length; a++)
				for (let b = a + 1; b <= out.length; b++)
					for (const by of [-0.5, 0.5]) {
						const other = out.map((y, i) => (i >= a && i < b ? y + by : y));
						const allowed =
							gaps(other, size).every((gap) => gap > -1e-9) &&
							other[0]! - size[0]! / 2 >= low &&
							other.at(-1)! + size.at(-1)! / 2 <= high;
						if (allowed) expect(cost(other, at)).toBeGreaterThan(cost(out, at) - 1e-6);
					}
		}
	});
	it('changes nothing when asked again', () => {
		for (const { at, size, low, high } of cases) {
			const once = spread(at, size, low, high);
			spread(once, size, low, high).forEach((y, i) => expect(y).toBeCloseTo(once[i]!, 6));
		}
	});
	it('starts at the top and stays in order where there is not room for all', () => {
		const out = spread([10, 20, 30, 40], [30, 30, 30, 30], 0, 70);
		expect(out).toEqual([15, 45, 75, 105]);
	});
});

/**
 * A square of drives cut into blocks, as it stands beside the text: every block that touches
 * the outside of the square has a name there, like the groups of a table.
 */
function invented(seed: number) {
	const next = random(seed);
	const wide = next() < 0.5;
	const [width, height] = wide ? [1440, 900] : [1000, 640];
	const plate: Box = { left: width * 0.42, top: height * 0.22, right: width * 0.8, bottom: height * 0.78 };
	let blocks: Box[] = [plate];
	const count = 3 + Math.floor(next() * 9);
	while (blocks.length < count) {
		const size = (b: Box) => (b.right - b.left) * (b.bottom - b.top);
		const [b, ...others] = [...blocks].sort((p, q) => size(q) - size(p));
		const share = between(next, 0.25, 0.75);
		const across = b!.right - b!.left > b!.bottom - b!.top;
		const x = b!.left + (b!.right - b!.left) * share;
		const y = b!.top + (b!.bottom - b!.top) * share;
		blocks = [
			...others,
			...(across
				? [
						{ ...b!, right: x },
						{ ...b!, left: x }
					]
				: [
						{ ...b!, bottom: y },
						{ ...b!, top: y }
					])
		];
	}
	const objects = blocks.map((b) => ({
		left: b.left + 4,
		top: b.top + 4,
		right: b.right - 4,
		bottom: b.bottom - 4
	}));
	const requests = objects.flatMap((group): LeaderRequest[] => {
		const [cx, cy] = [(group.left + group.right) / 2, (group.top + group.bottom) / 2];
		const sides = [
			{ away: plate.right - group.right, x: group.right, y: cy, dx: 1, dy: 0 },
			{ away: group.left - plate.left, x: group.left, y: cy, dx: -1, dy: 0 },
			{ away: group.top - plate.top, x: cx, y: group.top, dx: 0, dy: -1 },
			{ away: plate.bottom - group.bottom, x: cx, y: group.bottom, dx: 0, dy: 1 }
		].sort((a, b) => a.away - b.away);
		const { away, ...edge } = sides[0]!;
		return [
			{
				...edge,
				reach: away < 5 ? 0 : away,
				width: between(next, 60, 190),
				height: 24,
				group,
				fill: 0.9,
				weight: Math.max(1, Math.round(((group.right - group.left) * (group.bottom - group.top)) / 4000))
			}
		];
	});
	const text = next() < 0.6 ? { left: 28, top: 150, right: between(next, 260, 400), bottom: 330 } : null;
	const bounds = { left: 8, top: 60, right: width - 8, bottom: height - 72 };
	return { requests, surroundings: { bounds, objects, text, longest: 0.17 * Math.hypot(width, height) } };
}
const INVENTED = Array.from({ length: 400 }, (_, i) => invented(i + 1));

describe('lines from names to groups', () => {
	it('start on the rim of the group and end beside its name', () => {
		for (const { requests, surroundings } of INVENTED) {
			const { bounds, objects, text } = surroundings;
			layoutLeaders(requests, bounds, objects, text).forEach(({ line, ...at }, i) => {
				const r = requests[i]!;
				expect(line[0]).toEqual([r.x, r.y]);
				const [x, y] = line.at(-1)!;
				const box = boxOf(r, { ...at, line });
				expect(x).toBeGreaterThan(box.left - 12);
				expect(x).toBeLessThan(box.right + 12);
				expect(y).toBeGreaterThan(box.top - 1);
				expect(y).toBeLessThan(box.bottom + 1);
			});
		}
	});
	it('keep the order of the groups on each side', () => {
		let pairs = 0;
		for (const { requests, surroundings } of INVENTED) {
			const { bounds, objects, text } = surroundings;
			const found = layoutLeaders(requests, bounds, objects, text);
			// Lines of names to the left or right end at half their height, those on poles do not.
			const level = (i: number) =>
				Math.abs(found[i]!.line.at(-1)![1] - found[i]!.top - requests[i]!.height / 2) < 0.01;
			for (const flush of [true, false]) {
				const column = requests
					.map((r, i) => ({ y: r.y, top: found[i]!.top, i }))
					.filter(({ i }) => found[i]!.flush === flush && level(i))
					.sort((a, b) => a.y - b.y || a.top - b.top);
				for (const [k, { top }] of column.slice(1).entries()) expect(top).toBeGreaterThan(column[k]!.top);
				pairs += Math.max(0, column.length - 1);
			}
		}
		expect(pairs).toBeGreaterThan(500);
	});
	it('put no name over the drives, if it stands beside them', () => {
		for (const { requests, surroundings } of INVENTED)
			placeNames(requests, surroundings).forEach((at, i) => {
				if (!at?.line.length) return;
				for (const o of surroundings.objects) expect(overlap(boxOf(requests[i]!, at), o)).toBeLessThan(TOUCH);
			});
	});
});

describe('names that are shown', () => {
	it('never cover each other or the text and never leave the window', () => {
		for (const { requests, surroundings } of INVENTED)
			expect(faults(requests, placeNames(requests, surroundings), surroundings)).toEqual([]);
	});
	it('do not cover each other on the groups themselves, if these lie side by side', () => {
		let inside = 0;
		for (const { requests, surroundings } of INVENTED.filter((i) => i.requests.length > 4)) {
			const found = placeNames(requests, { ...surroundings, inside: true });
			expect(faults(requests, found, surroundings)).toEqual([]);
			inside += found.filter((at) => at && !at.line.length).length;
		}
		expect(inside).toBeGreaterThan(500);
	});
	it('do not cover each other on groups that are seen at a slant, whose boxes overlap', () => {
		// "File delivery" and "Live streaming" as they lay in a window of 768 × 1024.
		const groups = [
			{ left: 482, top: 312, right: 674, bottom: 462 },
			{ left: 409, top: 331, right: 540, bottom: 484 },
			...[0, 1, 2].map((k) => ({ left: 100, top: 520 + 60 * k, right: 300, bottom: 570 + 60 * k }))
		];
		const requests = groups.map((group, i): LeaderRequest => {
			const [x, y] = [group.right, (group.top + group.bottom) / 2];
			const width = [122, 128][i] ?? 80;
			return { x, y, dx: 1, dy: 0, reach: 0, width, height: 24, group, fill: 0.75, weight: 11 - i };
		});
		const surroundings = { bounds: { left: 8, top: 92, right: 760, bottom: 952 }, inside: true };
		expect(faults(requests, placeNames(requests, surroundings), surroundings)).toEqual([]);
	});
	it('are nearly all of them where there is room', () => {
		let [shown, all] = [0, 0];
		for (const { requests, surroundings } of INVENTED) {
			all += requests.length;
			shown += placeNames(requests, surroundings).filter(Boolean).length;
		}
		expect(shown / all).toBeGreaterThan(0.85);
	});
	it('are the same for the same picture', () => {
		for (const { requests, surroundings } of INVENTED.slice(0, 50))
			expect(placeNames(requests, surroundings)).toEqual(placeNames(requests, surroundings));
	});
	it('go without a place rather than without order when none can be found', () => {
		const { requests, surroundings } = INVENTED[0]!;
		const nowhere = { ...surroundings, bounds: { left: 0, top: 0, right: 10, bottom: 10 } };
		const small = requests.map((r) => ({ ...r, fill: 0 }));
		expect(placeNames(small, nowhere).every((at) => at === null)).toBe(true);
		expect(placeNames([], nowhere)).toEqual([]);
	});

	/** Names for a column of groups on the right, all the same size, in a window for `room` of them. */
	const column = (weights: readonly number[], room: number) => {
		const requests = weights.map((weight, i): LeaderRequest => {
			const y = 20 + i * 12;
			const group = { left: 80, top: y - 5, right: 100, bottom: y + 5 };
			return { x: 100, y, dx: 1, dy: 0, reach: 0, width: 80, height: 20, group, fill: 0, weight };
		});
		return placeNames(requests, { bounds: { left: 0, top: 0, right: 400, bottom: room * 23 } });
	};
	it('are dropped one at a time, and only as many as necessary', () => {
		for (let room = 1; room <= 8; room++)
			expect(column([8, 7, 6, 5, 4, 3, 2, 1], room).filter(Boolean)).toHaveLength(room);
	});
	it('drop the least important first, if it stands at the end of the row', () => {
		expect(column([8, 7, 6, 5, 4, 3], 4).map(Boolean)).toEqual([true, true, true, true, false, false]);
	});
	it('drop the least important first, wherever it stands in the row', () => {
		expect(column([3, 4, 5, 6, 7, 8], 4).map(Boolean)).toEqual([false, false, true, true, true, true]);
	});
});

// ── The real tables, as they stand in real windows ──────────────────────────

const label = (id: string) => String((en.ui as Record<string, unknown>)[`mix.${id}`]);

/** What `Tags.svelte` asks for, with the width of the letters estimated. */
function table(width: number, height: number, look: Look) {
	const director = new Director(width, height);
	director.look(look);
	for (let i = 0; i < 300; i++) director.advance(1 / 30);
	const { field, tags } = director.exhibit;
	const view = Object.assign(new View(), { width, height });
	view.update(director.pose);
	const p = new Vector3();
	const objects = [...field.present.keys()].map((i): Box | null => {
		if (field.present[i]! < 0.5) return null;
		const corners = [0, 1, 2, 3].map((k) => {
			const x = field.at[i * 3]! + (k & 1 ? 0.5 : -0.5) * UNIT.width;
			const z = field.at[i * 3 + 2]! + (k & 2 ? 0.5 : -0.5) * UNIT.depth;
			view.project(fromFloor(x, field.at[i * 3 + 1]! + UNIT.height / 2, z), p);
			return { left: p.x, top: p.y, right: p.x, bottom: p.y };
		});
		return around(corners);
	});
	const area = (b: Box) => (b.right - b.left) * (b.bottom - b.top);
	const narrow = width / height < 0.95;
	const low = height < 520;
	const small = width <= 700 || height <= 480;
	const requests = tags.map((group): LeaderRequest => {
		const anchor = Units.prototype.anchor.call(null as never, field, group, makeAnchor());
		view.project(anchor.edge, p);
		const [x, y] = [p.x, p.y];
		view.project(anchor.edge.clone().addScaledVector(anchor.away, Math.max(0.05, anchor.reach)), p);
		const length = Math.hypot(p.x - x, p.y - y);
		const box = around(group.units.map((u) => objects[u]));
		return {
			x,
			y,
			dx: (p.x - x) / length,
			dy: (p.y - y) / length,
			reach: anchor.reach > 0 ? length : 0,
			width: (small ? 27 : 35) + label(group.id).length * (small ? 5.9 : 6.7),
			height: small ? 19 : 24,
			group: box,
			fill: group.units.reduce((sum, u) => sum + area(objects[u]!), 0) / area(box),
			weight: group.units.length
		};
	});
	const pair = look.network === 'both';
	const left = narrow ? 8 : low ? 306 : 334;
	const there = objects.filter((b) => b !== null);
	// On tall screens each of two squares has its title above it.
	const titles = (pair && narrow ? [objects.slice(0, 100), objects.slice(100)] : []).map((half): Box => {
		const side = around(half);
		const x = Math.max(left, side.left);
		return { left: x, top: side.top - 24, right: x + 112, bottom: side.top - 6 };
	});
	const surroundings = {
		// Beside the list of shares, or above it on tall screens.
		bounds: {
			left,
			top: narrow ? 92 : low ? 44 : 60,
			right: width - 8,
			bottom: narrow ? height * 0.54 : height - (low ? (pair ? 86 : 62) : 72)
		},
		objects: [...there, ...titles],
		longest: 0.17 * Math.hypot(width, height),
		crossing: 0.035 * Math.hypot(width, height),
		inside: narrow || (low && pair)
	};
	return { groups: tags, requests, surroundings, found: placeNames(requests, surroundings) };
}

const LOOKS: readonly Look[] = [
	{ by: 'content', network: 'mobile' },
	{ by: 'apps', network: 'mobile' },
	{ by: 'apps', network: 'fixed' },
	{ by: 'apps', network: 'both' },
	{ by: 'owners', network: 'mobile' },
	{ by: 'owners', network: 'fixed' }
];
const titled = (look: Look) => `${look.by} ${look.network}`;

describe('the names of the real tables', () => {
	it.each([
		[1920, 1080],
		[1440, 900],
		[1280, 800],
		[768, 1024],
		[390, 844],
		[375, 812],
		[844, 390]
	])('do not touch each other or the edge at %i × %i', (width, height) => {
		for (const look of LOOKS) {
			const { requests, found, surroundings } = table(width, height, look);
			expect(requests.length, titled(look)).toBeGreaterThan(5);
			expect(faults(requests, found, surroundings), titled(look)).toEqual([]);
		}
	});
	it.each([
		[1920, 1080],
		[1440, 900],
		[1280, 800]
	])('are all there at %i × %i', (width, height) => {
		for (const look of LOOKS) expect(table(width, height, look).found, titled(look)).not.toContain(null);
	});

	it('are left out only if they do not fit among the more important ones', () => {
		for (const [width, height] of [
			[390, 844],
			[844, 390]
		] as const)
			for (const look of LOOKS) {
				const { groups, requests, found, surroundings } = table(width, height, look);
				requests.forEach((r, i) => {
					if (found[i]) return;
					const heavier = requests.filter((o) => o === r || o.weight >= r.weight);
					// With four names or fewer, other rules apply.
					if (heavier.length < 5) return;
					const alone = placeNames(heavier, surroundings)[heavier.indexOf(r)];
					expect(alone, `${groups[i]!.id} in ${titled(look)} at ${width} × ${height}`).toBeNull();
				});
			}
	});
});
