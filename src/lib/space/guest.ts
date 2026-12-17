/**
 * A satellite of the catalogue that somebody comes close to: where it is, where it flies, and how the model
 * stands that may take its place. Which one may: `modelFor` in catalog.ts.
 *
 * The attitude is the usual one of its kind and not known of the satellite: antennas to the Earth, wings
 * to the Sun as far as their axis allows.
 */
import { Matrix4, Vector3 } from 'three';
import { DEG } from '../world/math';
import { type ModelKind, modelFor, type Sky } from './catalog';
import { newPlace, type Place, standing } from './craft-views';
import { placeAt } from './interpolate';
import { EARTH_SPIN } from './orbit';

export interface Guest {
	model: ModelKind | null;
	/** Metres from the middle of the Earth. */
	readonly at: Vector3;
	/** Where it flies among the stars, level, as a unit vector. */
	readonly ahead: Vector3;
	/** How the model stands there. Axes: `craft-views.ts` for the flat one; x east, y up, z south for the other. */
	readonly place: Place;
	/** The side from which it is seen best, level, as a unit vector. */
	readonly front: Vector3;
}

export const newGuest = (): Guest => ({
	model: null,
	at: new Vector3(),
	ahead: new Vector3(),
	place: newPlace(),
	front: new Vector3()
});

const _next = new Vector3();
const _up = new Vector3();
const _side = new Vector3();
const _m = new Matrix4();
/** The flat one has its neighbour, to which its terminal looks, so far ahead on the same orbit. */
const NEIGHBOUR = 9 * DEG;
/** Seen from here as in "A satellite from close by": shares of its axes x and z. */
const SEEN = { x: Math.sin(115 * DEG), z: -Math.cos(115 * DEG) } as const;

/** @param sun unit vector to the Sun, in the axes of the engine */
export function guestAt(
	sky: Pick<Sky, 'elements' | 'groups' | 'network'>,
	index: number,
	clock: number,
	sun: Vector3,
	out: Guest
): Guest {
	const { at, ahead, place, front } = out;
	out.model = modelFor(sky, index);
	placeAt(sky.elements, index, clock, at);
	_up.copy(at).normalize();
	// Its way over the ground, and the turn of the Earth on top: for one that stands still that is all.
	ahead.copy(placeAt(sky.elements, index, clock + 1, _next)).sub(at);
	ahead.x += EARTH_SPIN * at.z;
	ahead.z -= EARTH_SPIN * at.x;
	ahead.addScaledVector(_up, -ahead.dot(_up)).normalize();
	if (out.model === 'high') {
		place.origin.copy(at);
		place.quat.setFromRotationMatrix(_m.makeBasis(ahead, _up, _side.crossVectors(ahead, _up)));
		// With the Sun in the back of the viewer, and the wings across the picture.
		front.copy(ahead).multiplyScalar(ahead.dot(sun) < 0 ? -1 : 1);
		front.addScaledVector(_side, 0.35).normalize();
		return out;
	}
	_next
		.copy(at)
		.multiplyScalar(Math.cos(NEIGHBOUR))
		.addScaledVector(ahead, at.length() * Math.sin(NEIGHBOUR));
	standing(at, _next, sun, place);
	front.set(SEEN.x, 0, SEEN.z).applyQuaternion(place.quat);
	return out;
}
