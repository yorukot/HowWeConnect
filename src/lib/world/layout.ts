/**
 * Where everything is. One Earth-centred space in metres; nothing is moved between scenes.
 *
 * The hard drives stand in Taipei, next to the tower they are compared with. The USB chain
 * is laid like a ruler alongside the Earth–Moon line: its zero mark is level with the
 * centre of the Earth, so its length can be compared directly with the centre-to-centre
 * distance of the Moon.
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

const towardRuler = geoToUnit(9, 117);
/** Axes of the Earth–Moon line: along it, away from the ruler, and roughly north. */
export const RULER = (() => {
	const up = towardRuler.clone().negate();
	const along = new Vector3().crossVectors(NORTH, towardRuler).normalize();
	const back = new Vector3().crossVectors(along, up).normalize();
	const back0 = along.clone().negate();
	const offset = 5.5 * EARTH_RADIUS;
	return {
		along,
		up,
		back,
		offset,
		/** Distance between neighbouring chains once there are several. */
		spacing: 13_000_000,
		origin: towardRuler.clone().multiplyScalar(offset),
		/** Local frame of a flash drive: x from cap to loop, against the chain, so that its
		 * lettering reads upright; the flat face is turned a little away from the camera. */
		quat: new Quaternion()
			.setFromRotationMatrix(
				new Matrix4().makeBasis(back0, towardRuler, new Vector3().crossVectors(back0, towardRuler))
			)
			.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -34 * DEG))
	};
})();

export const MOON_POSITION = RULER.along.clone().multiplyScalar(MOON_DISTANCE);

/** A point given in the local frame of the site: metres east, up and north. */
export function atSite(east: number, up: number, north: number, out = new Vector3()): Vector3 {
	return out
		.copy(SITE.origin)
		.addScaledVector(SITE.east, east)
		.addScaledVector(SITE.up, up)
		.addScaledVector(SITE.north, north);
}

/** Orientation of a camera facing the chain, turned by `theta` degrees around it: 0 has the
 * Earth behind the chain, 90 looks along the Earth's axis with the chain beside it.
 * `upright` lays the chain vertically, for tall screens. */
export function facingChain(theta: number, upright: boolean): Quaternion {
	const back = towardRuler
		.clone()
		.multiplyScalar(Math.cos(theta * DEG))
		.addScaledVector(RULER.back, Math.sin(theta * DEG));
	const up = new Vector3().crossVectors(back, RULER.along);
	const quat = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(RULER.along, up, back));
	if (upright) quat.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -90 * DEG));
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
