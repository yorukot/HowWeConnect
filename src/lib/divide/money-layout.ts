/**
 * Where the things of Scene 03 stand, for the drawing (`actors/divide-money.ts`) and for the names and
 * cameras of its steps (`tour/divide-cost.ts`). Pure geometry from the data; nothing here draws.
 *
 * - On the globe, the gigabytes that USD 10 buys pile up as cubes of equal size at each country's
 *   capital, so that the volume of a pile is proportional to the data: never a cube whose edge grows.
 *   An allowance given by the day is a field of small stacks, one for each day, and what comes once
 *   stands beside it: never one block of data.
 * - On the floor of the first part, one month of average income is a field of a thousand equal blocks,
 *   twenty across and fifty deep: each row of twenty is 2% of the income.
 * - Beside it, one clock for each economy of the working time: a helix of minute marks that rises by
 *   one turn for every hour.
 */
import { Vector3 } from 'three';
import data from '../data/divide-cost.json';
import { EARTH_RADIUS } from '../physics/facts';
import { fromFloor } from '../stats/floor';
import { QUARTER } from '../travel/place';
import type { Triple } from '../travel/path';
import { geoToUnit } from '../world/math';

export type RegionId = 'europe' | 'americas' | 'asia';

/** The countries of the USD 10 test by the part of the world the camera shows them in. */
export const REGION: Record<string, RegionId> = {
	DEU: 'europe',
	ZAF: 'europe',
	USA: 'americas',
	MEX: 'americas',
	BRA: 'americas',
	IND: 'asia',
	THA: 'asia',
	SGP: 'asia',
	TWN: 'asia',
	JPN: 'asia'
};

export interface TenPlace {
	readonly iso3: string;
	readonly code: string;
	readonly lat: number;
	readonly lon: number;
	readonly region: RegionId;
	/** Gigabytes that USD 10 buys for four weeks or more; 0 where it buys no plan. */
	readonly gb: number;
	/** How its cubes stand. */
	readonly pile: Pile;
}

/**
 * The fixed plans that the scene compares: those of ITU's group of similar plans that most countries
 * of the test are in. Plans are compared only within one group, and a plan with a cap is in none.
 */
const tierOf = (h: (typeof data.home)[number]) => (h.tier ? `${h.tier.from}-${h.tier.to}` : '');
const count = (tier: string) => data.home.filter((h) => tierOf(h) === tier).length;
const HOME_TIER = [...new Set(data.home.filter((h) => h.tier).map(tierOf))].reduce((best, tier) =>
	count(tier) > count(best) ? tier : best
);
export const HOME = data.home.filter((h) => tierOf(h) === HOME_TIER);

// ── Cubes on the globe ──────────────────────────────────────────────────────

/** Edge of the room of one gigabyte on the globe, in metres; the cube itself is a little smaller. */
export const CUBE = 160e3;
/** Share of the edge that is the cube, the rest is the gap to its neighbours. */
export const SOLID = 0.84;

/** Cubes along each side of the base of a pile of `n`: as compact as a cube can be. */
export const sideOf = (n: number): number => Math.max(1, Math.ceil(Math.cbrt(n) - 1e-9));

/**
 * Where cube `i` of a pile of `n` stands, in edges: east, up (its middle) and north of the place. Layers
 * fill from the north-west corner, row by row, so a pile is complete but for its top layer.
 */
export function cubeAt(i: number, n: number): [east: number, up: number, north: number] {
	const s = sideOf(n);
	const layer = Math.floor(i / (s * s));
	const j = i % (s * s);
	const row = Math.floor(j / s);
	const column = j % s;
	return [column - (s - 1) / 2, layer + 0.5, (s - 1) / 2 - row];
}

/** The cubes of one place, in edges of a cube around the place: east, up and north. */
export interface Pile {
	readonly count: number;
	/** Where cube `i` stands: east, up (its middle) and north. Cubes are added in this order. */
	at(i: number): [east: number, up: number, north: number];
	/** Half its extent to the east and to the north, and its height. */
	readonly half: readonly [east: number, north: number];
	readonly height: number;
}

/** A pile as compact as a cube can be. */
function compact(n: number): Pile {
	const s = sideOf(n);
	return {
		count: n,
		at: (i) => cubeAt(i, n),
		half: [s / 2, s / 2],
		height: n > 0 ? Math.ceil(n / s ** 2) : 0
	};
}

/**
 * An allowance by the day: a field of stacks of the day's gigabytes, in rows from the north-west,
 * and the gigabytes that come once as a pile of their own to the east, one cube apart.
 */
function byDay({ gb: perDay, days, once }: { gb: number; days: number; once: number }): Pile {
	const columns = Math.ceil(Math.sqrt(days));
	const rows = Math.ceil(days / columns);
	const extra = compact(once);
	const side = sideOf(once);
	const width = columns + (once > 0 ? 1 + side : 0);
	const west = -width / 2 + 0.5;
	const daily = perDay * days;
	return {
		count: daily + once,
		at(i) {
			if (i < daily) {
				const day = Math.floor(i / perDay);
				const [row, column] = [Math.floor(day / columns), day % columns];
				return [west + column, (i % perDay) + 0.5, (rows - 1) / 2 - row];
			}
			const [e, u, n] = extra.at(i - daily);
			return [west + columns + 1 + (side - 1) / 2 + e, u, n];
		},
		half: [width / 2, rows / 2],
		height: Math.max(perDay, extra.height)
	};
}

export const TEN: readonly TenPlace[] = data.ten.map((c) => {
	const gb = c.headline?.gb ?? 0;
	const daily = c.headline?.daily;
	return {
		iso3: c.iso3,
		code: c.code,
		lat: c.place[0]!,
		lon: c.place[1]!,
		region: REGION[c.iso3]!,
		gb,
		pile: daily ? byDay(daily) : compact(gb)
	};
});

/** Height of the pile of a place in metres. */
export const pileHeight = (place: TenPlace): number => place.pile.height * CUBE;

/** A point above a place on the globe, in Earth-centred metres. */
export const aboveGround = (lat: number, lon: number, up: number, out = new Vector3()): Vector3 =>
	geoToUnit(lat, lon, out).multiplyScalar(EARTH_RADIUS + up);

// ── The thousand blocks ─────────────────────────────────────────────────────

/** One block: a tenth of a drive of the first part, cut as in "Who is using it?". */
export const BLOCK = { width: 0.0508, height: 0.02, depth: 0.0294 } as const;
/** Gaps between the blocks of one drive, and between drives. */
const WITHIN = 0.0075;
const BETWEEN = 0.022;
export const ACROSS = 20;
export const DEEP = 50;

const columnX = (c: number) =>
	Math.floor(c / 2) * (2 * BLOCK.width + WITHIN + BETWEEN) + (c % 2) * (BLOCK.width + WITHIN);
const rowZ = (r: number) =>
	Math.floor(r / 5) * (5 * BLOCK.depth + 4 * WITHIN + BETWEEN) + (r % 5) * (BLOCK.depth + WITHIN);
/** Size of the field from the outer edges of its blocks. */
export const FIELD = {
	width: columnX(ACROSS - 1) + BLOCK.width,
	depth: rowZ(DEEP - 1) + BLOCK.depth
} as const;

/**
 * Middle of the base of block `k`, in metres on the floor of the plates (right, up, towards the
 * viewer). Block 0 is at the near left corner; the first row of twenty runs to the right.
 */
export function blockAt(k: number): [number, number, number] {
	const r = Math.floor(k / ACROSS);
	const c = k % ACROSS;
	return [columnX(c) + BLOCK.width / 2 - FIELD.width / 2, 0, FIELD.depth / 2 - rowZ(r) - BLOCK.depth / 2];
}

/** How far the blocks that the price takes rise above the others, in metres. */
export const RISE = 0.014;

/**
 * The line behind the last row that `units` blocks fill, a whole number of rows: for 2% of the income
 * the line between the first and the second row. It reaches a little beyond the field on both sides.
 */
export function targetLine(units: number): { z: number; from: number; to: number; y: number } {
	const rows = Math.max(1, Math.round(units / ACROSS));
	const z = (blockAt(ACROSS * (rows - 1))[2] + blockAt(ACROSS * rows)[2]) / 2;
	return { z, from: -FIELD.width / 2 - 0.09, to: FIELD.width / 2 + 0.09, y: BLOCK.height + 0.002 };
}

// ── Clocks of working time ──────────────────────────────────────────────────

export const CLOCK = {
	radius: 0.13,
	/** Height of one turn, one hour. */
	rise: 0.034,
	/** Ticks: across the turn, high, and long towards the middle for a minute, five, and the hour. */
	tick: { width: 0.0052, height: 0.0042, minute: 0.02, five: 0.03, hour: 0.04 },
	/** Distance between neighbours. */
	pitch: 0.4,
	/** Between the two rows on tall windows. */
	rowPitch: 0.42
} as const;

/** The economies of the working time, from the shortest to the longest. */
export const WORK = [...data.work].sort((a, b) => a.minutes - b.minutes);

/** Middle of the foot of clock `i`, on the floor of the plates. */
export function clockAt(i: number, rows: number): [number, number, number] {
	const n = WORK.length;
	if (rows < 1.5) return [(i - (n - 1) / 2) * CLOCK.pitch, 0, 0];
	const half = Math.ceil(n / 2);
	const front = i < half;
	const k = front ? i : i - half;
	const count = front ? half : n - half;
	return [(k - (count - 1) / 2) * CLOCK.pitch, 0, front ? CLOCK.rowPitch / 2 : -CLOCK.rowPitch / 2];
}

/** Height of the top of a clock that has wound `minutes`. */
export const clockTop = (minutes: number): number => CLOCK.tick.height + (CLOCK.rise * minutes) / 60;

// ── Names ───────────────────────────────────────────────────────────────────

const _d = new Vector3();

/** A point given in Earth-centred metres as metres of the neighbourhood, which is how names are placed. */
export function inQuarterOf(world: Vector3): Triple {
	_d.copy(world).sub(QUARTER.origin);
	return [_d.dot(QUARTER.east), _d.dot(QUARTER.up), -_d.dot(QUARTER.north)];
}

/** A point on the floor of the plates, as a place for a name. */
export const onFloor = (x: number, y: number, z: number): Triple => inQuarterOf(fromFloor(x, y, z));
