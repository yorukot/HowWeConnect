import { ORIGIN, RULER, SITE, beside, facingChain, globeFrame, BLOCK_BEARING } from '../world/layout';
import { EARTH_RADIUS, HDD, USB } from '../physics/facts';
import { DEG, lookFrom } from '../world/math';
import { distToFitHeight, distToFitWidth, FOV_DEG, type Pose } from '../world/pose';

/** The shape of the window, which decides how every scene is composed. */
export interface Frame {
	width: number;
	height: number;
	aspect: number;
	/** Text sits above the subject instead of beside it. */
	portrait: boolean;
	/** A phone on its side: too little height for text above the subject. */
	short: boolean;
}

export function makeFrame(width: number, height: number): Frame {
	const aspect = width / Math.max(1, height);
	return { width, height, aspect, portrait: aspect < 0.95, short: aspect >= 0.95 && height < 520 };
}

const HALF_TAN = Math.tan((FOV_DEG / 2) * DEG);

/** Distance from the Earth's centre at which its disc spans `fraction` of the frame height. */
export const globeDistance = (fraction: number, radius = EARTH_RADIUS) =>
	radius / Math.sin(Math.atan(fraction * HALF_TAN));

export function globePose(
	frame: Frame,
	lat: number,
	lon: number,
	fraction: number,
	shiftX = 0,
	shiftY = 0
): Pose {
	// On tall screens the width is what limits the globe.
	const fit = frame.portrait ? Math.min(fraction, 1.13 * fraction * frame.aspect) : fraction;
	return {
		focus: ORIGIN.clone(),
		dist: globeDistance(fit),
		quat: lookFrom(globeFrame, -lon, lat),
		shiftX,
		shiftY
	};
}

/** The opening view. Asia and the western Pacific, where many of the cables come ashore. */
export const OPENING = { lat: 17, lon: 108 };
export const openingPose = (frame: Frame, lon = OPENING.lon): Pose =>
	globePose(frame, OPENING.lat, lon, 0.76);

/** A single hard drive. `azimuth` is measured from the bearing the tour looks from. */
export function drivePose(
	frame: Frame,
	azimuth: number,
	elevation: number,
	shiftX: number,
	shiftY: number
): Pose {
	const across = 0.178;
	const dist = frame.portrait
		? distToFitWidth(across, 0.8, frame.aspect)
		: Math.max(distToFitHeight(across, 0.62), distToFitWidth(across, 0.42, frame.aspect));
	return {
		focus: beside(BLOCK_BEARING, 0, 0, HDD.height * 0.5),
		dist,
		quat: lookFrom(SITE, BLOCK_BEARING + azimuth, elevation),
		shiftX,
		shiftY
	};
}

/** The line along which the USB drives are laid; `at` and `span` are metres along it. */
export function chainPose(
	frame: Frame,
	at: number,
	dist: number,
	theta: number,
	aside: number,
	shiftX: number,
	shiftY: number
): Pose {
	return {
		focus: RULER.origin.clone().addScaledVector(RULER.along, at).addScaledVector(RULER.up, aside),
		dist,
		quat: facingChain(theta, frame.portrait),
		shiftX,
		shiftY
	};
}

/** Distance at which `span` metres of the chain fill `fraction` of the long side of the frame. */
export const chainDistance = (frame: Frame, span: number, fraction: number) =>
	frame.portrait ? distToFitHeight(span, fraction) : distToFitWidth(span, fraction, frame.aspect);

export function usbPose(frame: Frame): Pose {
	const dist = frame.portrait
		? distToFitHeight(USB.length, 0.36)
		: distToFitWidth(USB.length, 0.33, frame.aspect);
	return chainPose(
		frame,
		USB.length / 2,
		dist,
		-1.2,
		0,
		frame.portrait ? 0 : 0.085,
		frame.portrait ? -0.16 : 0
	);
}
