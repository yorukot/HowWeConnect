/**
 * Terabits, terabytes and drives.
 *
 * A rate belongs to a fiber, to a pair of fibers or to a whole system, and it is a design figure,
 * what the equipment at the ends is made for, or what is in use. All of that is part of its type,
 * so that a figure of one kind is not accepted where another is meant.
 */
import { GIVEN } from './given';

export type Scope = 'fiber' | 'pair' | 'system';
export type Meaning = 'design' | 'equipped' | 'used';

declare const marked: unique symbol;
/** A rate in one direction, in terabits per second. Made by `perFiber`, `perPair` and `perSystem`. */
export interface Rate<S extends Scope, M extends Meaning = Meaning> {
	readonly tbps: number;
	readonly scope: S;
	readonly meaning: M;
	readonly [marked]?: true;
}

function rate<S extends Scope, M extends Meaning>(tbps: number, scope: S, meaning: M): Rate<S, M> {
	if (!(tbps >= 0 && Number.isFinite(tbps))) throw new RangeError(`not a rate: ${tbps}`);
	return Object.freeze({ tbps, scope, meaning });
}
export const perFiber = <M extends Meaning>(tbps: number, meaning: M) => rate(tbps, 'fiber', meaning);
export const perPair = <M extends Meaning>(tbps: number, meaning: M) => rate(tbps, 'pair', meaning);
export const perSystem = <M extends Meaning>(tbps: number, meaning: M) => rate(tbps, 'system', meaning);

/**
 * One fiber of a pair. The two carry light in opposite directions, and the rate of a pair is
 * stated for one direction: that is the rate of the one fiber that goes there.
 */
export const oneFiberOf = <M extends Meaning>(pair: Rate<'pair', M>): Rate<'fiber', M> =>
	perFiber(pair.tbps, pair.meaning);

/** All pairs of a system together, if they are alike. */
export function systemOf<M extends Meaning>(pair: Rate<'pair', M>, pairs: number): Rate<'system', M> {
	if (!Number.isInteger(pairs) || pairs < 1) throw new RangeError(`not a number of pairs: ${pairs}`);
	return perSystem(pair.tbps * pairs, pair.meaning);
}

/** Decimal units, as in telecommunications and on hard drives: 8 bits to a byte. */
export const BITS_PER_BYTE = 8;
export const terabytesPerSecond = (r: Rate<Scope>): number => r.tbps / BITS_PER_BYTE;
export const terabytesIn = (r: Rate<Scope>, seconds: number): number => terabytesPerSecond(r) * seconds;

/** Drives of `terabytes` each that could be filled in a time, with the last one in part. */
export const drivesIn = (r: Rate<Scope>, seconds: number, terabytes = 1): number =>
	terabytesIn(r, Math.max(0, seconds)) / terabytes;

/** How full each of `count` drives is, 0 to 1, if all are filled at the same time or in turn. */
export function levels(filled: number, count: number, order: 'together' | 'in turn' = 'together'): number[] {
	return Array.from({ length: count }, (_, i) =>
		Math.min(1, Math.max(0, order === 'together' ? filled / count : filled - i))
	);
}

/** The example of the story. */
export const PAIR_DESIGN = perPair(GIVEN.pairDesign.value, 'design');
