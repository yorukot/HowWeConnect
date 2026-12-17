/**
 * Pulses of light in a fiber, as they are drawn: where each of four signals is bright, the way that
 * they take into one fiber and out of it, and the gentle bend that the light follows.
 *
 * Lengths are micrometers in the frame of the fiber: x along it, y up, the cut end of the fiber in the
 * cable at 0. Length and pace of the pulses and the size of the bend are our choice (layout/subsea.json):
 * one real symbol is longer than the whole picture. The shaders of `FiberLight` are the same formulas.
 */
import { DEG } from '../world/math';
import LAYOUT from './layout/subsea.json';

const { slot: SLOT, pace: PACE, bend: BEND, piece: PIECE } = LAYOUT.fiber;

/** Dark and bright slots of each signal, the first to set out on the left. All begin together. */
export const RHYTHMS = [
	'1101001110010110',
	'1001101000111010',
	'1110010110100100',
	'1010011101001100'
] as const;
export const SIGNALS = RHYTHMS.length;
/** Length of a slot of each signal, as a share of SLOT, so that their edges seldom fall together. */
export const PACES = [1, 0.84, 1.17, 0.93] as const;
/** The same as bits, the first slot lowest. */
export const PATTERNS = RHYTHMS.map((r) =>
	[...r].reduce((sum, bit, i) => sum + (bit === '1' ? 2 ** i : 0), 0)
);

/** Whether signal `k` is bright at a distance behind the front of its light. */
export function brightAt(k: number, behind: number): boolean {
	if (behind < 0) return false;
	const { length } = RHYTHMS[k]!;
	return RHYTHMS[k]![Math.floor(behind / (SLOT * PACES[k]!)) % length] === '1';
}

/** Turn of the axis at a place along the fiber, in radians. `bend` as in the state. */
const turned = (s: number, bend: number) =>
	(BEND.turn * DEG * bend * (Math.min(BEND.to, Math.max(BEND.from, s)) - BEND.from)) / (BEND.to - BEND.from);

/** The axis of the fiber at a distance along it: a straight piece, an arc, and straight on. */
export function axisAt(s: number, bend: number): { x: number; y: number; turn: number } {
	const turn = turned(s, bend);
	const curve = (BEND.turn * DEG * bend) / (BEND.to - BEND.from);
	const inside = Math.min(BEND.to, Math.max(BEND.from, s)) - BEND.from;
	const beyond = s - BEND.from - inside;
	const [x, y] = curve < 1e-9 ? [inside, 0] : [Math.sin(turn) / curve, (1 - Math.cos(turn)) / curve];
	return { x: BEND.from + x + Math.cos(turn) * beyond, y: y + Math.sin(turn) * beyond, turn };
}

/** The piece: both of its ends, and its middle. */
export const ENDS = [-PIECE.length, 0] as const;
export const MIDDLE = -PIECE.length / 2;
/** Where the way of signal `k` begins outside the piece; the far ends are the same, mirrored. */
export function outside(k: number): { x: number; y: number } {
	const angle = PIECE.spread * DEG * (1 - (2 * k) / (SIGNALS - 1));
	return { x: ENDS[0] - PIECE.way * Math.cos(angle), y: PIECE.way * Math.sin(angle) };
}
/** Seconds until the light reaches a place of the piece, or of the ways after it. */
export const reaches = (x: number) => (PIECE.way + x - ENDS[0]) / PACE;
