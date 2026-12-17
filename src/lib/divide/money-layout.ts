/** Shared floor geometry for the income chart, work clocks, their cameras and labels. */
import { Vector3 } from 'three';
import data from '../data/divide-cost.json';
import { fromFloor } from '../stats/floor';
import { QUARTER } from '../travel/place';
import type { Triple } from '../travel/path';

// ── Share of monthly income ────────────────────────────────────────────────

const { groups, target } = data.income;
const maximum = Math.max(target.pct, ...groups.map((g) => g.pct));
/** Floor metres. The camera looks straight down so a percentage point is the same length in every row. */
export const BAR = { left: -1, width: 2, height: 0.018, depth: 0.12 };
export const barLength = (pct: number) => (BAR.width * pct) / maximum;
export const targetX = BAR.left + barLength(target.pct);
export const barZ = (index: number, tall: boolean) =>
	(index - (groups.length - 1) / 2) * (tall ? 0.58 : 0.36);
export const targetHalf = (tall: boolean) => -barZ(0, tall) + BAR.depth;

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
