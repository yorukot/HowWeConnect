/**
 * From one picture beside a vehicle to another one beside the same vehicle.
 *
 * An aircraft flies on while a step plays. Who goes back, or opens a view of it, comes from where it
 * was then to where it is now, which may be kilometres apart. That is no journey for somebody who
 * stands beside it: the camera stays with the aircraft, and the aircraft goes over to its other place.
 */
import { Quaternion } from 'three';
import { lerp } from '../world/math';
import type { Pose } from '../world/pose';
import { attitudeOf, positionOf, type VehicleId } from './places';
import type { Remote } from './state';

/** What such a change needs to know about a picture. */
interface Picture {
	pose: Pose;
	remote?: Remote;
}

const VEHICLES: readonly VehicleId[] = ['first', 'second', 'overland', 'ship'];
/** Metres between the middle of a vehicle and what the camera looks at, if that is on or beside it. */
const BESIDE = 400;

const clockOf = (id: VehicleId) => (id === 'second' ? 'orbit' : 'flown');

/** The vehicle that the camera looks at, if it is there. */
export function besideOf({ pose, remote }: Picture): VehicleId | null {
	if (!remote) return null;
	const at = (id: VehicleId) => positionOf(id, remote[clockOf(id)]).distanceTo(pose.focus);
	return VEHICLES.find((id) => remote[id] > 0.002 && at(id) < BESIDE) ?? null;
}

/** The same picture at another second of the flight. */
function moved<P extends Picture>(picture: P, id: VehicleId, seconds: number): P {
	const remote = picture.remote!;
	const [was, is] = [attitudeOf(id, remote[clockOf(id)]), attitudeOf(id, seconds)];
	const turn = new Quaternion().multiplyQuaternions(is.quat, was.quat.invert());
	const { pose } = picture;
	return {
		...picture,
		pose: {
			...pose,
			focus: pose.focus.clone().sub(was.origin).applyQuaternion(turn).add(is.origin),
			quat: turn.clone().multiply(pose.quat)
		},
		remote: { ...remote, [clockOf(id)]: seconds }
	};
}

/**
 * Two pictures between which a change is at the share `t`. If both are beside the same vehicle they
 * come back at the same second of its flight, so that only the way around it is left between them.
 */
export function alongside<A extends Picture, B extends Picture>(a: A, b: B, t: number): [A, B] {
	if (t >= 1) return [a, b];
	const id = besideOf(b);
	if (!id || besideOf(a) !== id) return [a, b];
	const clock = clockOf(id);
	const now = lerp(a.remote![clock], b.remote![clock], t);
	return [moved(a, id, now), moved(b, id, now)];
}
