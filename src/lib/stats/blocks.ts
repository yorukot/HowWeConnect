/**
 * A drive divided into ten equal blocks, for shares smaller than one drive.
 *
 * The blocks are the drive itself, cut twice across and five times along: they part, lose
 * the print of the cover, and everything runs backwards when they become a drive again.
 */
import { easeInOut, saturate, smoothstep } from '../world/math';
import { UNIT } from './field';
import { placeOf, SIZE } from './plate';

/** Blocks made from one drive: two from left to right, five from front to back. */
export const BLOCKS = 10;
export const BLOCK = { width: UNIT.width / 2, depth: UNIT.depth / 5, height: UNIT.height } as const;
/** Space between the blocks of a drive once they have parted, in metres. */
const APART = 0.0075;
/** `split` at which the first drive is divided and all others are still whole. */
export const LEAD = 0.3;
/** The drive that is divided first, at the near left corner of the plate. */
const FIRST = 0;

/** Width of the wave in which the others follow, as a part of what is left of `split`. */
const WAVE = 0.55;

/** How far a drive has been divided, from 0 to 1, when `split` of the whole plate is done. */
export function division(unit: number, split: number): number {
	if (unit % SIZE === FIRST) return saturate(split / LEAD);
	const [x, z] = placeOf(unit % SIZE);
	const [fx, fz] = placeOf(FIRST);
	const [bx, bz] = placeOf(SIZE - 1);
	const order = Math.hypot(x - fx, z - fz) / Math.hypot(bx - fx, bz - fz);
	return saturate(((split - LEAD) / (1 - LEAD) - order * WAVE) / (1 - WAVE));
}

export interface Piece {
	/** Metres right of the middle of the drive and towards the viewer. */
	x: number;
	z: number;
	/** 0 with the print of the cover, 1 plain metal all over. */
	plain: number;
}

/**
 * One block of a drive.
 * @param block 0 … 9, from left to right and from the front to the back
 * @param divided how far the drive has been divided, from `division`
 */
export function piece(block: number, divided: number, out: Piece): Piece {
	const column = (block % 2) - 0.5;
	const row = 2 - Math.floor(block / 2);
	const apart = APART * easeInOut(saturate(divided / 0.7));
	out.x = column * (BLOCK.width + apart);
	out.z = row * (BLOCK.depth + apart);
	out.plain = smoothstep(0.5, 1, divided);
	return out;
}

/**
 * Blocks of the plate in the order in which they light up, as drive × ten + block: from the
 * middle of the right side inwards, so that a name can stand beside them.
 */
export function outermost(i: number): number {
	const unit = 49 - Math.floor(i / BLOCKS);
	const within = i % BLOCKS;
	return unit * BLOCKS + [2, 1, 3, 0, 4][within % 5]! * 2 + (within < 5 ? 1 : 0);
}
