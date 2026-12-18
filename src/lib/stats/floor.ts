/**
 * The floor on which the units are arranged: an open patch in front of the blocks of drives
 * at the site, turned so that every drive keeps the heading it has in the first sequence.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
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
