/**
 * Where everything is. One Earth-centred space in metres; nothing is moved between scenes.
 *
 * The hard drives stand in Taipei, next to the tower they are compared with.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { EARTH_RADIUS, MOON_DISTANCE } from '../physics/facts';
import { DEG, geoToUnit, surfaceFrame } from './math';

export const ORIGIN = new Vector3(0, 0, 0);
export const NORTH = new Vector3(0, 1, 0);

/** An open site a short walk from Taipei 101. */
export const SITE_LAT = 25.034;
export const SITE_LON = 121.5645;
export const SITE = surfaceFrame(SITE_LAT, SITE_LON, EARTH_RADIUS);

export const globeFrame = {
	origin: ORIGIN,
	up: NORTH,
	north: new Vector3(1, 0, 0),
	east: new Vector3(0, 0, 1)
};

const aside = geoToUnit(9, 117);
/** Axes of the line from the Earth to the Moon: along it, roughly north, and to a camera that faces it. */
export const MOONWARD = (() => {
	const along = new Vector3().crossVectors(NORTH, aside).normalize();
	return { along, up: new Vector3().crossVectors(aside, along).normalize(), back: aside };
})();

export const MOON_POSITION = MOONWARD.along.clone().multiplyScalar(MOON_DISTANCE);

/** A point given in the local frame of the site: metres east, up and north. */
export function atSite(east: number, up: number, north: number, out = new Vector3()): Vector3 {
	return out
		.copy(SITE.origin)
		.addScaledVector(SITE.east, east)
		.addScaledVector(SITE.up, up)
		.addScaledVector(SITE.north, north);
}

/** Orientation of a camera that has the Earth and the Moon side by side, looking `theta` degrees down on
 * the line between them. `upright`, from 0 to 1, turns the line from lying to standing, for tall screens. */
export function facingMoonLine(theta: number, upright: number): Quaternion {
	const back = MOONWARD.back
		.clone()
		.multiplyScalar(Math.cos(theta * DEG))
		.addScaledVector(MOONWARD.up, Math.sin(theta * DEG));
	const up = new Vector3().crossVectors(back, MOONWARD.along);
	const quat = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(MOONWARD.along, up, back));
	if (upright) quat.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -90 * upright * DEG));
	return quat;
}

/** Compass bearing from which the stack is seen once it reaches into space. */
export const BLOCK_BEARING = 318;

/** The drives' own axes: x from connector to front edge, turned towards the camera. */
export const DRIVE_AXES = (() => {
	const heading = ((BLOCK_BEARING - 38) * Math.PI) / 180;
	const x = new Vector3()
		.addScaledVector(SITE.north, Math.cos(heading))
		.addScaledVector(SITE.east, Math.sin(heading));
	const z = new Vector3().crossVectors(x, SITE.up).normalize();
	return { x, z, quat: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, SITE.up, z)) };
})();

/** Screen axes, as compass directions, for a camera standing at the given bearing. */
export function sightline(bearingDeg: number) {
	const b = (bearingDeg * Math.PI) / 180;
	// Standing at bearing b and looking back, the right hand points to bearing b − 90°.
	return {
		right: { east: -Math.cos(b), north: Math.sin(b) },
		away: { east: -Math.sin(b), north: -Math.cos(b) }
	};
}

/** Position `right` metres to the right of the stack and `away` metres behind it. */
export function beside(bearing: number, right: number, away: number, up = 0): Vector3 {
	const s = sightline(bearing);
	return atSite(s.right.east * right + s.away.east * away, up, s.right.north * right + s.away.north * away);
}
