/**
 * The picture that "Beneath the ocean" ends with and "Beyond the reach of cables" starts from: the
 * Pacific between both coasts, all submarine cables in faint lines, and a small aircraft above it.
 *
 * Both parts take it from here, so that going on from one to the other changes nothing on screen.
 * The aircraft is a mark of a fixed size on screen there, far larger than life; it stands where the
 * real one flies, so that the camera finds it when it comes closer.
 */
import { lastView } from '../ocean/globe-views';
import type { Frame } from '../tour/frame';
import { roomBeside } from '../travel/camera';
import { lookFrom } from '../world/math';
import { distToFitHeight, type Pose } from '../world/pose';
import { bearingOf, frameOf, positionOf } from './places';

export const SEAM = {
	vehicle: 'first',
	/** Seconds that the aircraft has flown when the picture stands still. */
	flown: 0,
	/** How far all cables have stepped back, for `Globe.quiet` and for `Remote.cables`. */
	quiet: 0.6
} as const;

/** The camera of that picture. */
export const seamPose = (frame: Frame): Pose => lastView(frame);

/** Wing span of the aircraft in metres, see layout/aircraft.json. */
const SPAN = 62.6;

/**
 * The first look at the real aircraft, from behind and above it, at the end of the way down.
 * @param size its span as a share of the height of the window
 */
export function aircraftPose(frame: Frame, size = 0.06): Pose {
	const room = roomBeside(frame);
	const { vehicle, flown } = SEAM;
	return {
		focus: positionOf(vehicle, flown),
		quat: lookFrom(frameOf(vehicle), bearingOf(vehicle, flown) + 180 + 34, 21),
		dist: distToFitHeight(SPAN, size),
		shiftX: (room.left + room.right) / 2 - 0.5,
		shiftY: 0.5 - (room.top + room.bottom) / 2
	};
}
