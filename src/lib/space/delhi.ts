/**
 * The built-up land around Delhi, where many people share the satellites in view, and the users of our
 * example on it. Made by scripts/data/build_delhi.py: where the settlements are and how many people they
 * have is from GeoNames; how much land that takes is calculated; the users are invented.
 * Method and limits: research/part-07/satellite-coverage.md.
 */
import { Vector3 } from 'three';
import { EARTH_RADIUS } from '../physics/facts';
import { surfaceFrame } from '../world/math';
import { PLACE } from './constellation';
import DATA from './layout/delhi.json';

const GROUND = surfaceFrame(PLACE.lat, PLACE.lon, EARTH_RADIUS);
const KM = 1000 / EARTH_RADIUS;

/** Unit vector from the middle of the Earth to a place so many kilometres to the east and north of the middle. */
function at(east: number, north: number, out = new Vector3()): Vector3 {
	return out
		.copy(GROUND.up)
		.addScaledVector(GROUND.east, east * KM)
		.addScaledVector(GROUND.north, north * KM)
		.normalize();
}

/** Directions of the users from the middle of the Earth. The first one stands at the place itself. */
export const USERS: readonly Vector3[] = DATA.users.map((text) => {
	const [east, north] = text.split(' ').map(Number);
	return at(east!, north!);
});

export const EAST: Vector3 = GROUND.east;
export const NORTH: Vector3 = GROUND.north;
/** Width of a cell in radii of the Earth. */
export const CELL = DATA.cellKm * KM;
/** Share of the tone that is left at so many kilometres from the middle: nothing of it ends at a straight edge. */
const FADES = { from: 90, to: 198 } as const;

/**
 * All cells with something built on them, five numbers each: the unit vector to its middle, how much of it is
 * built up, and how much of its tone is left so far out.
 */
export function builtUp(): Float32Array<ArrayBuffer> {
	const out: number[] = [];
	const v = new Vector3();
	const half = DATA.rows.length / 2;
	DATA.rows.forEach((row, r) => {
		for (let c = 0; c < row.length; c++) {
			const share = Number(row[c]) / 9;
			if (!(share > 0)) continue;
			const [east, north] = [(c + 0.5 - half) * DATA.cellKm, (half - r - 0.5) * DATA.cellKm];
			const t = (Math.hypot(east, north) - FADES.from) / (FADES.to - FADES.from);
			const left = 1 - Math.min(1, Math.max(0, t));
			if (left > 0) out.push(...at(east, north, v).toArray(), share, left);
		}
	});
	return new Float32Array(out);
}
