/**
 * The sea floor along the computed course of the Pacific Light Cable Network, and the way down it
 * from the beach of Toucheng to the deep place where the visitor meets the cable.
 *
 * Three things are kept apart here.
 * - True numbers: `depthAt`, `firstAt`, `DEEP`. Meters below the sea and kilometers along the course
 *   from the waterline, from GEBCO_2026 (scripts/data/build_ocean_profile.py). It is the sea floor
 *   below a drawn line, not a survey of the cable.
 * - The way down: `descent`. The true floor does not fall all the time; it rises over the Ryukyu Arc,
 *   and it is deeper in the Nansei-Shoto Trench than at the deep place behind it.
 *   The way consists of those stretches on which the floor is deeper than ever before, so the depth
 *   only grows, and every depth it gives is the true one at the distance it gives. What lies between
 *   the stretches is in `LEFT_OUT`.
 * - The drawing: `drawnAt`, `LENGTH`. Heights keep their true meters. Horizontal distances are
 *   shortened (`COMPRESSION`), so that slopes of one or two degrees can be seen as slopes.
 *
 * Depth is positive downwards; below zero it is land.
 */
import stored from '../data/ocean-profile.json';
import { clamp, lerp, saturate, smoothstep } from '../world/math';

// ── True numbers ────────────────────────────────────────────────────────────

/** Kilometers along the course from the waterline, and the depth there, for every stored point. */
export const PROFILE: { readonly km: readonly number[]; readonly depth: readonly number[] } = (() => {
	const km: number[] = [];
	const depth: number[] = [];
	let k = 0;
	let d = 0;
	for (let i = 0; i < stored.steps.length; i += 2) {
		km.push((k += stored.steps[i]!) / 10);
		depth.push((d += stored.steps[i + 1]!));
	}
	return { km, depth };
})();

/** Kilometers of the course from the waterline to its end in California. */
export const LENGTH_KM = stored.lengthKm;
/** The stored course begins this far inland. */
export const SHORE_KM = stored.shoreKm;

/** Where a distance from the waterline lies on the whole stored course, as a share of it. */
export const shareOfCourse = (km: number): number => saturate((km + SHORE_KM) / (LENGTH_KM + SHORE_KM));

/** Depth of the sea floor in meters at a distance along the course in kilometers. */
export function depthAt(km: number): number {
	const { km: at, depth } = PROFILE;
	let low = 0;
	let high = at.length - 1;
	while (high - low > 1) {
		const middle = (low + high) >> 1;
		if (at[middle]! <= km) low = middle;
		else high = middle;
	}
	return lerp(depth[low]!, depth[high]!, saturate((km - at[low]!) / (at[high]! - at[low]! || 1)));
}

/** How steeply the floor falls along the course, in meters per meter, over `over` kilometers. */
export const slopeAt = (km: number, over = 2): number =>
	(depthAt(km + over / 2) - depthAt(km - over / 2)) / (over * 1000);

/** The deep place: the middle of the first wide plain, beyond the Nansei-Shoto Trench: the Kita-Daito Basin. */
export const DEEP = { ...stored.deep, depth: depthAt(stored.deep.km) } as const;

interface Stretch {
	fromKm: number;
	toKm: number;
	/** Depth at both ends of the gap. */
	depth: number;
}

/** The floor wherever it is deeper than at any place before; equal depths mark a gap. */
const deepest = (() => {
	const km = [0];
	const depth = [0];
	const { km: at, depth: d } = PROFILE;
	for (let i = 1; i < at.length; i++) {
		const most = depth.at(-1)!;
		if (at[i]! <= 0 || d[i]! <= most) continue;
		const begin =
			d[i - 1]! >= most ? at[i - 1]! : lerp(at[i - 1]!, at[i]!, (most - d[i - 1]!) / (d[i]! - d[i - 1]!));
		if (begin > km.at(-1)! + 1e-9) {
			km.push(begin);
			depth.push(most);
		}
		km.push(at[i]!);
		depth.push(d[i]!);
	}
	return { km, depth };
})();

/** Kilometers along the course at which the floor is this deep for the first time; `undefined` if never. */
export function firstAt(depth: number): number | undefined {
	if (depth <= 0) return 0;
	const i = deepest.depth.findIndex((d) => d >= depth);
	if (i < 0) return undefined;
	const [a, b] = [deepest.depth[i - 1]!, deepest.depth[i]!];
	return lerp(deepest.km[i - 1]!, deepest.km[i]!, (depth - a) / (b - a));
}

/** Depths named on the scale, as far as the way down passes them. */
export const DEPTH_MARKS: readonly { depth: number; km: number }[] = [0, 100, 500, 1000, 2000, 4000, 5000]
	.filter((depth) => depth <= DEEP.depth)
	.map((depth) => ({ depth, km: firstAt(depth)! }));

/** Parts of the course between beach and deep place that the way down passes over, longest first. */
export const LEFT_OUT: readonly Stretch[] = (() => {
	const out: Stretch[] = [];
	const { km, depth } = deepest;
	for (let i = 1; i < km.length && depth[i]! <= DEEP.depth; i++)
		if (depth[i] === depth[i - 1]) out.push({ fromKm: km[i - 1]!, toKm: km[i]!, depth: depth[i]! });
	out.push({ fromKm: firstAt(DEEP.depth)!, toKm: DEEP.km, depth: DEEP.depth });
	return out.sort((a, b) => b.toKm - b.fromKm - (a.toKm - a.fromKm));
})();

// ── The drawing ─────────────────────────────────────────────────────────────

/** A drawn slope is this many times the square root of the true one: gentle ones gain more. */
const STEEPEN = 2.4;
/** Drawn slopes stay between these, in meters per meter (about 6° and 31°). */
const DRAWN = [0.1, 0.6] as const;
/** The last meters of depth over which the ground levels out to the plain. */
const LEVEL = 90;
/** Slope of the drawn beach, and height of the land behind it in meters. Chosen, not measured. */
const BEACH = { slope: 0.045, land: 5, until: 12 } as const;

/** Kilometers of the way down, without the gaps, until each point of `deepest`. */
const run = (() => {
	const out = [0];
	const { km, depth } = deepest;
	for (let i = 1; i < km.length; i++)
		out.push(out[i - 1]! + (depth[i] === depth[i - 1] ? 0 : km[i]! - km[i - 1]!));
	return out;
})();

function runAt(depth: number): number {
	const { depth: d } = deepest;
	let i = 1;
	while (i < d.length - 1 && d[i]! < depth) i++;
	const span = d[i]! - d[i - 1]!;
	return lerp(run[i - 1]!, run[i]!, span > 0 ? saturate((depth - d[i - 1]!) / span) : 1);
}

/** True slope of the way down around a depth, averaged over a part of the depth to both sides. */
function trueSlope(depth: number): number {
	const half = Math.max(10, depth * 0.15);
	const [a, b] = [Math.max(0, depth - half), Math.min(DEEP.depth, depth + half)];
	return (b - a) / (1000 * (runAt(b) - runAt(a)));
}

/** Slope of the drawn ground at a depth, before it levels out. */
function steepened(depth: number): number {
	const slope = clamp(STEEPEN * Math.sqrt(trueSlope(depth)), DRAWN[0], DRAWN[1]);
	return lerp(BEACH.slope, slope, smoothstep(0, BEACH.until, depth));
}

/** Drawn meters from the waterline until each depth of the table. */
const drawn = (() => {
	const x = [0];
	const depth = [0];
	const edge = DEEP.depth - LEVEL;
	const N = 1400;
	for (let i = 1; i <= N; i++) {
		// Small steps at the beach, where the light changes within meters.
		const d = edge * (i / N) ** 1.6;
		const last = depth.at(-1)!;
		x.push(x.at(-1)! + (d - last) / steepened((d + last) / 2));
		depth.push(d);
	}
	// A parabola that ends level at the deep place.
	const slope = steepened(edge);
	const from = x.at(-1)!;
	for (let i = 1; i <= 60; i++) {
		x.push(from + (2 * LEVEL * (i / 60)) / slope);
		depth.push(DEEP.depth - LEVEL * (1 - i / 60) ** 2);
	}
	return { x, depth };
})();

/** Drawn meters from the waterline to the deep place. */
export const LENGTH = drawn.x.at(-1)!;

function read(from: readonly number[], to: readonly number[], v: number): number {
	let low = 0;
	let high = from.length - 1;
	while (high - low > 1) {
		const middle = (low + high) >> 1;
		if (from[middle]! <= v) low = middle;
		else high = middle;
	}
	return lerp(to[low]!, to[high]!, saturate((v - from[low]!) / (from[high]! - from[low]!)));
}

/**
 * Depth of the drawn ground at a drawn distance from the waterline: land before 0, the plain of the
 * deep place beyond `LENGTH`. Never falls back.
 */
export function drawnAt(x: number): number {
	if (x < 0) return -BEACH.land * (1 - Math.exp((x * BEACH.slope) / BEACH.land));
	return read(drawn.x, drawn.depth, x);
}

/** For `Way` (src/lib/ocean/way.ts): the drawn ground. */
export const DRAWN_WAY = { length: LENGTH, depthAt: drawnAt } as const;

/**
 * How much horizontal distance is shortened between the beach and the deep place, as true meters for
 * one drawn meter. `all` counts the whole course between them; `shown` only the stretches that the
 * way down consists of. Vertical distances are never changed.
 */
export const COMPRESSION = {
	all: (DEEP.km * 1000) / LENGTH,
	shown: (runAt(DEEP.depth) * 1000) / LENGTH
} as const;

// ── The way down ────────────────────────────────────────────────────────────

export interface Descent {
	/** Meters below the sea. The true depth of the floor at `km`. */
	depth: number;
	/** Kilometers along the course from the waterline. Leaps over the stretches that are left out. */
	km: number;
	/** How steeply the floor falls there, in meters per meter, averaged over a piece of the way. */
	slope: number;
	/** Place on the drawn way as a share of it (`Water.along`), and in drawn meters. */
	along: number;
	x: number;
	/** True meters for one drawn meter at this place, before the ground levels out to the plain. */
	compression: number;
}

/** How much more slowly the way goes near the surface, where light and color change within meters. */
const GATHER = 3;

/** The way from the beach (0) to the deep place (1). Distance, depth and drawn place only grow. */
export function descent(t: number): Descent {
	const u = saturate(t);
	const depth = u >= 1 ? DEEP.depth : (DEEP.depth * Math.expm1(GATHER * u)) / Math.expm1(GATHER);
	return atDepth(depth);
}

/** The same for a depth, for a scale or a camera that is driven by depth. */
export function atDepth(depth: number): Descent {
	const d = clamp(depth, 0, DEEP.depth);
	const x = read(drawn.depth, drawn.x, d);
	const slope = trueSlope(d);
	const level = Math.sqrt(saturate((DEEP.depth - d) / LEVEL));
	return {
		depth: d,
		km: d >= DEEP.depth ? DEEP.km : firstAt(d)!,
		slope: slope * level,
		along: x / LENGTH,
		x,
		compression: steepened(d) / slope
	};
}
