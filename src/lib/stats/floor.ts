/**
 * The floor on which the units are arranged: an open patch in front of the blocks of drives
 * at the site, turned so that every drive keeps the heading it has in the first sequence.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { HDD } from '../physics/facts';
import type { Field } from './field';
import { BLOCK_BEARING, DRIVE_AXES, SITE, beside } from '../world/layout';

export const FLOOR = {
	origin: beside(BLOCK_BEARING, 2.5, -2.05),
	right: DRIVE_AXES.z.clone().negate(),
	up: SITE.up,
	toward: DRIVE_AXES.x,
	/** Orientation of the floor's own axes (right, up, towards the viewer). */
	quat: new Quaternion().setFromRotationMatrix(
		new Matrix4().makeBasis(DRIVE_AXES.z.clone().negate(), SITE.up, DRIVE_AXES.x)
	),
	/** Compass bearing of a viewer who sees the rows squarely. */
	bearing: BLOCK_BEARING - 38
} as const;

const _d = new Vector3();

export function toFloor(world: Vector3): [number, number, number] {
	_d.copy(world).sub(FLOOR.origin);
	return [_d.dot(FLOOR.right), _d.dot(FLOOR.up), _d.dot(FLOOR.toward)];
}

export function fromFloor(x: number, y: number, z: number, out = new Vector3()): Vector3 {
	return out
		.copy(FLOOR.origin)
		.addScaledVector(FLOOR.right, x)
		.addScaledVector(FLOOR.up, y)
		.addScaledVector(FLOOR.toward, z);
}

/** Layers in one stack of a block of drives; a layer is two by two. */
export const LAYERS = 73;

const BLOCK = toFloor(beside(BLOCK_BEARING, 1.72, 0));

/**
 * Where a drive lies before it is taken: in the first block that was set down, `layer` drives
 * below its top, in the left or right column and the near or far row of that layer.
 */
export function sourceOf(layer: number, column: number, row: number): [number, number, number] {
	return [
		BLOCK[0] + (column - 0.5) * (HDD.width + 0.004),
		BLOCK[1] + (LAYERS - 1 - layer) * HDD.height,
		BLOCK[2] + (0.5 - row) * (HDD.depth + 0.004)
	];
}

/** Layers taken from the first block: a hundred drives, four to a layer. */
const TAKEN = 25;
const CONTACT = 0.0005;
const near = (a: number, b: number) => Math.abs(a - b) < CONTACT;

/** Whether another drive lies right under a drive (`side` −1) or right on top of it (1). */
export function touching({ at, present }: Field, unit: number, side: 1 | -1): boolean {
	const [x, y, z] = [at[unit * 3]!, at[unit * 3 + 1]! + side * HDD.height, at[unit * 3 + 2]!];
	for (let j = 0; j < present.length; j++)
		if (present[j]! > 0.5 && near(at[j * 3 + 1]!, y) && near(at[j * 3]!, x) && near(at[j * 3 + 2]!, z))
			return true;
	return false;
}

/** Whether a drive still lies where it was before it was taken: on the block or on another drive. */
export function inStack(field: Field, unit: number): boolean {
	const [left, base, close] = sourceOf(TAKEN - 1, 0, 0);
	const [right, , back] = sourceOf(TAKEN - 1, 1, 1);
	const [x, y, z] = [field.at[unit * 3]!, field.at[unit * 3 + 1]!, field.at[unit * 3 + 2]!];
	if (y < base - CONTACT) return false;
	if (near(y, base)) return (near(x, left) || near(x, right)) && (near(z, close) || near(z, back));
	return touching(field, unit, -1);
}
