/**
 * Cameras for the scenes of this part that show the whole Earth. Pure functions of the window and
 * of one or two numbers; the middle of the Earth is always the focus, so that one view blends
 * into the next by turning.
 */
import { Vector3 } from 'three';
import { EARTH_RADIUS } from '../physics/facts';
import { type Frame, globeDistance } from '../tour/frame';
import { type Room, roomBeside } from '../travel/camera';
import { globeFrame, ORIGIN } from '../world/layout';
import { clamp, DEG, easeInOut, geoToUnit, lerp, lookFrom, loglerp, smoothstep, track } from '../world/math';
import type { Pose } from '../world/pose';
import type { Line } from './course';
import { TOTAL_LOOPS } from './lengths';

/** Where the camera stands over the globe, and how large the globe is. */
export interface Over {
	lat: number;
	lon: number;
	/** Diameter of the globe as a share of the free part of the window: more than 1 is cut off. */
	size: number;
	/** Moves the globe up on tall windows, as a share of the free part. */
	lift?: number;
}

/** `room` is the part of the window that is free: beside the sentences of the tour, if nothing else is said. */
export function over(frame: Frame, { lat, lon, size, lift = 0 }: Over, room: Room = roomBeside(frame)): Pose {
	const wide = (room.right - room.left) * frame.aspect;
	const high = room.bottom - room.top;
	// On a phone the width limits the globe; on a tablet, too, it leaves room for the numbers above it.
	const fraction = Math.min(wide * 1.04, high * 1.06) * size;
	return {
		focus: ORIGIN.clone(),
		dist: globeDistance(fraction),
		quat: lookFrom(globeFrame, -lon, clamp(lat, -84, 84)),
		shiftX: (room.left + room.right) / 2 - 0.5,
		shiftY: 0.5 - (room.top + room.bottom) / 2 + lift * high
	};
}

/** The picture in which the part before ends: both coasts of the North Pacific. */
export const PACIFIC: Over = { lat: 34, lon: 181, size: 1 };

/** The same camera, with the middle of the Earth as its focus. Nothing on screen changes. */
export function aboutEarth(pose: Pose): Pose {
	const height = pose.focus.length();
	return { ...pose, focus: ORIGIN.clone(), dist: pose.dist + height, quat: pose.quat.clone() };
}

/** The same camera, with the ground that it looks at as its focus, to go on from there to a near one. */
export function onGround(pose: Pose): Pose {
	const back = new Vector3(0, 0, EARTH_RADIUS).applyQuaternion(pose.quat);
	return {
		...pose,
		focus: pose.focus.clone().add(back),
		dist: pose.dist - EARTH_RADIUS,
		quat: pose.quat.clone()
	};
}

/** Both ends of the one cable. */
export const pacificView = (frame: Frame): Pose => over(frame, PACIFIC);

/**
 * From the Pacific towards Taiwan's northeastern coast, still above the globe: 0 both ends, 1 the
 * island and the sea before Toucheng. What follows is closer to the ground and has other cameras.
 */
export function towardsTaiwan(frame: Frame, k: number): Pose {
	const t = easeInOut(k);
	const from = pacificView(frame);
	const to = { lat: 24.5, lon: 122, altitude: frame.portrait ? 1.5e6 : 1.1e6 };
	// Turn while there is something to see of the way, then come down.
	const turn = smoothstep(0, 0.72, t);
	const pose = over(frame, {
		lat: lerp(PACIFIC.lat, to.lat, turn),
		lon: lerp(PACIFIC.lon, to.lon, turn),
		size: PACIFIC.size
	});
	const fall = smoothstep(0.1, 1, t);
	pose.dist = EARTH_RADIUS + loglerp(from.dist - EARTH_RADIUS, to.altitude, fall);
	return pose;
}

/** Where all cables have appeared and where they come back to: the ocean with the most of them, and its coasts. */
export const ATLANTIC: Over = { lat: 25, lon: -44, size: 1.02 };

/** Degrees that the camera travels from the Pacific to there, westwards over Asia and Africa. */
const ROUND = PACIFIC.lon - ATLANTIC.lon;

/**
 * Longitudes of the camera between which each group of REGIONS appears: where most of its lines
 * are in the half that can be seen. Counted westwards from the Pacific, so that they only fall.
 */
const APPEARS = [PACIFIC.lon, 172, 156, 141, 117, 72, 24, -10, ATLANTIC.lon + 1] as const;
const appeared = track(APPEARS.map((lon, i) => [PACIFIC.lon - lon, i] as const));

/** Share of the way at a share of the time: one speed, with a soft start and a soft end. */
function steady(t: number, soft = 0.18): number {
	const x = clamp(t, 0, 1);
	const top = 1 / (1 - soft);
	if (x < soft) return (top * x * x) / (2 * soft);
	if (x > 1 - soft) return 1 - (top * (1 - x) * (1 - x)) / (2 * soft);
	return top * (x - soft / 2);
}

/**
 * The turn in which all cables appear, once in one direction: the Pacific, Asia, Africa, the
 * Atlantic. `k` is the share of its time, 0 to 1.
 */
export function turnView(frame: Frame, k: number): Pose {
	const t = steady(k);
	return over(frame, {
		// Over Asia the camera is a little further south, where the cables run.
		lat: lerp(PACIFIC.lat, ATLANTIC.lat, t) - 11 * Math.sin(Math.PI * t) ** 2,
		lon: PACIFIC.lon - ROUND * t,
		size: lerp(PACIFIC.size, wholeSize(frame), smoothstep(0, 0.3, t))
	});
}

/** `Globe.regions` at the same moment: a group grows while its part of the Earth is in sight. */
export const shownOnTurn = (k: number): number => appeared(ROUND * steady(k));

/**
 * On a phone the globe may be as wide as the window. On a tablet it would reach into the numbers
 * above it: there the height limits it, see `over`.
 */
export const fitted = (frame: Frame, size: number, phone = size) =>
	!frame.portrait ? size : frame.aspect < 0.6 ? phone : 0.93;
const wholeSize = (frame: Frame) => fitted(frame, ATLANTIC.size, 1.06);

/** Longitude at which the line round the equator ends, if it begins at `start`. */
export const endOfLoops = (start: number, loops = TOTAL_LOOPS.exact) => start + 360 * loops;

/**
 * The loops in three-quarter view, with the end of the last one in sight. `k` is how far the
 * camera has come from the view of all cables; `start` is where the first loop begins, `Atlas.start`.
 */
export function loopsView(frame: Frame, k: number, start: number, room?: Room): Pose {
	// The Atlantic stays in view, so that the cables come down where they have risen.
	const to = endOfLoops(start) + 27;
	const lon = to + 360 * Math.round((ATLANTIC.lon - to) / 360);
	const t = easeInOut(k);
	return over(
		frame,
		{
			lat: lerp(ATLANTIC.lat, frame.portrait ? 24 : 26, t),
			lon: lerp(ATLANTIC.lon, lon, t),
			size: lerp(wholeSize(frame), fitted(frame, 1.04, 1), t)
		},
		room
	);
}

/** Close to the end of the last loop, where the loops can be counted. */
export function loopsClose(frame: Frame, start: number): Pose {
	const pose = over(frame, { lat: 12, lon: endOfLoops(start) - 4, size: 1 });
	pose.dist = EARTH_RADIUS + (frame.portrait ? 6.2e6 : 4.4e6);
	return pose;
}

/** Africa and the seas around it, where the longest system lies. */
export const AFRICA: Over = { lat: 6, lon: 22, size: 1.02 };

/**
 * The longest system while it grows. The camera leans towards the growing end and comes to rest
 * over the whole. `grown` 0 to 1; `line` is the way from its beginning to its farthest end.
 */
export function systemView(frame: Frame, grown: number, line: Line | null, whole: Over = AFRICA): Pose {
	const middle = geoToUnit(whole.lat, whole.lon);
	const lean = 0.5 * (1 - smoothstep(0.82, 1, grown));
	if (line && lean > 0) {
		// The average of a stretch around the end: the camera does not follow every bend.
		const mean = new Vector3();
		const p = new Vector3();
		for (let i = -4; i <= 4; i++) mean.add(line.point(clamp(grown, 0, 1) + i * 0.045, p));
		middle
			.multiplyScalar(1 - lean)
			.addScaledVector(mean.normalize(), lean)
			.normalize();
	}
	return over(frame, {
		lat: Math.asin(clamp(middle.y, -1, 1)) / DEG,
		lon: Math.atan2(-middle.z, middle.x) / DEG,
		size: fitted(frame, whole.size)
	});
}

/** The last picture: the Pacific again, a little closer, with Taiwan and North America at its edges. */
export const LAST: Over = { lat: 30, lon: 184, size: 1.12 };
export const lastView = (frame: Frame): Pose =>
	over(frame, { ...LAST, size: frame.portrait ? 1.02 : LAST.size });
