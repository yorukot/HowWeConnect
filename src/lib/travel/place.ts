/**
 * Where the neighbourhood of "How data travels" stands.
 *
 * It is invented, but it has a real place on the globe, so that the camera can come down to
 * it from space without a cut. Its axes are those of a map: x east, y up, z south, in metres
 * from the middle of the front of the home building, at street level. Nothing in it shows
 * what is really at these coordinates.
 */
import { Vector3 } from 'three';
import { EARTH_RADIUS } from '../physics/facts';
import { surfaceFrame } from '../world/math';

export const QUARTER_LAT = 25.0405;
export const QUARTER_LON = 121.5455;
export const QUARTER = surfaceFrame(QUARTER_LAT, QUARTER_LON, EARTH_RADIUS);

/** A point of the neighbourhood in Earth-centred metres. */
export function inQuarter(x: number, y: number, z: number, out = new Vector3()): Vector3 {
	return out
		.copy(QUARTER.origin)
		.addScaledVector(QUARTER.east, x)
		.addScaledVector(QUARTER.up, y)
		.addScaledVector(QUARTER.north, -z);
}
