import {
	ORIGIN,
	MOON_POSITION,
	SITE,
	beside,
	facingMoonLine,
	globeFrame,
	BLOCK_BEARING
} from '../world/layout';
import { EARTH_RADIUS, HDD, MOON_DISTANCE } from '../physics/facts';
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

/**
 * Where the sentences above the subject end on a tall screen, as a share of its height. The sizes
 * are those of Captions.svelte.
 * @param lines of text on each row
 * @param figure one more row holds a large number
 */
export function textEnd({ width, height }: Frame, lines: readonly number[], figure = false): number {
	const within = (low: number, share: number, high: number) => Math.min(high, Math.max(low, share * width));
	const size = within(25, 0.066, 42);
	const rows = lines.reduce((sum, n) => sum + 1.16 * n, 0) + 0.55 * (lines.length - 1);
	const large = figure ? 0.92 * within(84, 0.23, 168) + 0.1 * size : 0;
	return ((width > 700 ? 92 : 82) + rows * size + large) / height;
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

/** The Earth and the Moon at their true distance. The line between them stands upright on tall screens. */
export const moonPose = (frame: Frame): Pose => ({
	focus: MOON_POSITION.clone().multiplyScalar(0.5),
	dist: frame.portrait
		? distToFitHeight(MOON_DISTANCE, 0.68)
		: distToFitWidth(MOON_DISTANCE, 0.68, frame.aspect),
	quat: facingMoonLine(62, frame.portrait ? 1 : 0),
	shiftX: 0,
	shiftY: 0
});
