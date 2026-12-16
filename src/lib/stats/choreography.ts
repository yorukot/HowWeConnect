/**
 * Motion of the units as a pure function of time.
 *
 * An act starts from a field and applies a list of changes to it. Every change has its own
 * beginning and length for each unit, so a wave can run through a plate while the change
 * after it has already begun elsewhere; evaluating the list at any time gives the same field
 * whether time runs forwards, backwards or is set directly. Speeds start and end at zero
 * and nothing overshoots.
 */
import { easeInOut, saturate } from '../world/math';
import { copyField, DYE, type Field, makeField, UNIT } from './field';

export interface Travel {
	kind: 'travel';
	/** Destination of every unit, x, y, z. */
	to: Float32Array;
	/** Seconds from the start of the act at which each unit sets off, and how long it takes. */
	start: Float32Array;
	lasts: Float32Array;
	/** Height gained on the way, in metres at the crest. */
	rise: Float32Array;
}

export interface Dyeing {
	kind: 'dye';
	to: Float32Array;
	start: Float32Array;
	lasts: Float32Array;
}

/** Units that come into being at a moment. */
export interface Entrance {
	kind: 'enter';
	at: number;
	units: readonly number[];
	from: Float32Array;
}

/** Units that cease to be, once nothing of them can be seen any more. */
export interface Exit {
	kind: 'leave';
	at: number;
	units: readonly number[];
}

export type Change = Travel | Dyeing | Entrance | Exit;

export interface Act {
	readonly from: Field;
	readonly changes: readonly Change[];
	/** When everything has come to rest. */
	readonly duration: number;
}

/** The field of an act at a given time. */
export function play(act: Act, time: number, out: Field): Field {
	copyField(act.from, out);
	const { at, dye, present } = out;
	for (const change of act.changes) {
		if (change.kind === 'leave') {
			if (time >= change.at) for (const i of change.units) present[i] = 0;
			continue;
		}
		if (change.kind === 'enter') {
			if (time < change.at) continue;
			for (const i of change.units) {
				present[i] = 1;
				for (let k = 0; k < 3; k++) at[i * 3 + k] = change.from[i * 3 + k]!;
			}
			continue;
		}
		const { to, start, lasts } = change;
		for (let i = 0; i < present.length; i++) {
			const raw = lasts[i]! > 0 ? (time - start[i]!) / lasts[i]! : time >= start[i]! ? 1 : 0;
			if (raw <= 0) continue;
			const k = easeInOut(saturate(raw));
			if (change.kind === 'dye') {
				for (let c = 0; c < DYE; c++) {
					const j = i * DYE + c;
					dye[j] = dye[j]! + (to[j]! - dye[j]!) * k;
				}
				continue;
			}
			step(at, i, at, to, k, change.rise[i]!, at);
		}
	}
	return out;
}

/**
 * One point of a path: a cubic whose ends are vertical, so a unit lifts off before it moves
 * sideways and is set down from above.
 */
function step(
	from: Float32Array,
	i: number,
	source: Float32Array,
	to: Float32Array,
	k: number,
	rise: number,
	out: Float32Array
): void {
	const j = i * 3;
	const s = k * k * (3 - 2 * k);
	const y = source[j + 1]! + (to[j + 1]! - source[j + 1]!) * (rise > 0 ? s : k) + rise * 4 * k * (1 - k);
	const across = rise > 0 ? s : k;
	out[j] = from[j]! + (to[j]! - from[j]!) * across;
	out[j + 2] = from[j + 2]! + (to[j + 2]! - from[j + 2]!) * across;
	out[j + 1] = y;
}

export const endOf = (changes: readonly Change[]): number =>
	changes.reduce((latest, c) => {
		if (c.kind === 'enter' || c.kind === 'leave') return Math.max(latest, c.at);
		return c.start.reduce((t, s, i) => Math.max(t, s + c.lasts[i]!), latest);
	}, 0);

export function makeAct(from: Field, changes: readonly Change[], rest = 0): Act {
	const start = makeField(from.present.length);
	copyField(from, start);
	return { from: start, changes, duration: endOf(changes) + rest };
}

/** The field an act ends with. */
export const finish = (act: Act): Field => play(act, act.duration + 1, makeField(act.from.present.length));

const spread = (n: number, value: number | ((unit: number) => number)) =>
	Float32Array.from({ length: n }, (_, i) => (typeof value === 'number' ? value : value(i)));

type Each = number | ((unit: number) => number);

export function travel(to: Float32Array, start: Each, lasts: Each, rise: Each = 0): Travel {
	const n = to.length / 3;
	return {
		kind: 'travel',
		to,
		start: spread(n, start),
		lasts: spread(n, lasts),
		rise: spread(n, rise)
	};
}

export function dyeing(to: Float32Array, start: Each, lasts: Each): Dyeing {
	const n = to.length / DYE;
	return { kind: 'dye', to, start: spread(n, start), lasts: spread(n, lasts) };
}

/** Space kept between two units that pass over one another. */
const CLEAR = { x: UNIT.width + 0.002, y: UNIT.height + 0.004, z: UNIT.depth + 0.002 };
const SAMPLES = 48;

/**
 * Lets units that would pass through one another fly at different heights.
 *
 * The move is run through once in small steps. Wherever two units meet, the one with the
 * longer way to go takes the higher path, together with all units of its group, and the
 * move is tried again. Deterministic, and quick enough to be done when a change is asked for.
 *
 * @param groupOf units that should keep the same height
 * @returns true if nothing touches any more
 */
export function clear(act: Act, move: Travel, groupOf: ArrayLike<number>, tries = 40): boolean {
	const n = act.from.present.length;
	const field = makeField(n);
	const first = Math.min(...move.start);
	const last = move.start.reduce((t, s, i) => Math.max(t, s + move.lasts[i]!), 0);
	const start = play(
		{ ...act, changes: act.changes.slice(0, act.changes.indexOf(move)) },
		first,
		makeField(n)
	);
	const way = new Float32Array(n);
	for (let i = 0; i < n; i++)
		way[i] = Math.hypot(move.to[i * 3]! - start.at[i * 3]!, move.to[i * 3 + 2]! - start.at[i * 3 + 2]!);
	const order = [...start.present.keys()].filter((i) => start.present[i]! > 0.5);
	for (let attempt = 0; attempt < tries; attempt++) {
		const raise = new Set<number>();
		for (let s = 1; s < SAMPLES; s++) {
			play(act, first + ((last - first) * s) / SAMPLES, field);
			const { at } = field;
			// Sorted from left to right, so that only neighbours have to be compared.
			for (let k = 1; k < order.length; k++) {
				const i = order[k]!;
				let to = k;
				for (; to > 0 && at[order[to - 1]! * 3]! > at[i * 3]!; to--) order[to] = order[to - 1]!;
				order[to] = i;
			}
			for (let k = 0; k < order.length; k++) {
				const i = order[k]!;
				for (let m = k + 1; m < order.length; m++) {
					const j = order[m]!;
					if (at[j * 3]! - at[i * 3]! >= CLEAR.x) break;
					if (Math.abs(at[i * 3 + 2]! - at[j * 3 + 2]!) >= CLEAR.z) continue;
					if (Math.abs(at[i * 3 + 1]! - at[j * 3 + 1]!) >= CLEAR.y) continue;
					const higher = way[i]! > way[j]! + 1e-4 ? i : way[j]! > way[i]! + 1e-4 ? j : Math.max(i, j);
					raise.add(higher);
				}
			}
		}
		if (!raise.size) return true;
		const groups = new Set([...raise].map((i) => groupOf[i]!));
		for (let i = 0; i < n; i++)
			if (raise.has(i)) move.rise[i]! += 0.03;
			else if (groups.has(groupOf[i]!) && way[i]! > 0.01) move.rise[i]! += 0.008;
	}
	return false;
}

/** How far out of the paper a plate comes from, which is more than the width of another one. */
const AWAY = 1.7;

/**
 * A change between two arbitrary fields, for interruptions and for free exploration: short
 * ways stay on the floor, long ones rise over the rest, and near units leave first. Units
 * that come or go do so on their own side, the first half of them on the left and the second
 * half on the right, so that a plate never appears inside another.
 */
export interface Passage {
	readonly act: Act;
}

export function passage(from: Field, to: Field, seconds: number, groupOf: ArrayLike<number>): Passage {
	const n = from.present.length;
	const start = makeField(n);
	copyField(from, start);
	const at = to.at.slice();
	const target = to.dye.slice();
	const aside = (i: number) => (i < n / 2 ? -AWAY : AWAY);
	const stays = (i: number) => from.present[i]! >= 0.5 && to.present[i]! >= 0.5;
	const enters = (i: number) => from.present[i]! < 0.5 && to.present[i]! >= 0.5;
	for (let i = 0; i < n; i++) {
		if (stays(i)) continue;
		const [here, color] = enters(i) ? [start, to] : [{ at, dye: target }, from];
		here.at.set(color.at.subarray(i * 3, i * 3 + 3), i * 3);
		here.at[i * 3]! += aside(i);
		here.dye.set(color.dye.subarray(i * DYE, i * DYE + DYE), i * DYE);
		here.dye[i * DYE + DYE - 1] = 1;
		if (enters(i)) start.present[i] = 1;
	}
	const way = (i: number) => Math.hypot(at[i * 3]! - start.at[i * 3]!, at[i * 3 + 2]! - start.at[i * 3 + 2]!);
	// When whole plates change places they set off together and keep their distance.
	const whole = start.present.some((p, i) => p > 0.5 && !stays(i));
	const move = travel(
		at,
		(i) => (whole ? 0 : Math.min(0.25, way(i) * 0.12) * seconds),
		seconds * (whole ? 1 : 0.75),
		(i) => (!whole && way(i) > 0.2 ? 0.05 + way(i) * 0.08 : 0)
	);
	const fade = dyeing(
		target,
		(i) => (enters(i) ? 0.35 * seconds : 0),
		(i) => seconds * (stays(i) ? 0.7 : enters(i) ? 0.6 : 0.55)
	);
	const act = makeAct(start, [move, fade]);
	clear(act, move, groupOf, 12);
	return { act };
}
