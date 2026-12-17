import type { Vector3 } from 'three';
import { EARTH_RADIUS } from '../physics/facts';
import { clamp, DEG, lookFrom } from '../world/math';
import { globeFrame, ORIGIN } from '../world/layout';
import { FOV_DEG, type Pose } from '../world/pose';
import { type Frame, globeDistance } from '../tour/frame';
import type { Leg } from './cables';
import { LOWEST_ORBIT } from './controls';

const TAN = Math.tan((FOV_DEG / 2) * DEG);

/** The part of the window that text leaves free, as fractions from the top left corner. */
export interface Room {
	left: number;
	right: number;
	top: number;
	bottom: number;
}

/** Width of the column of text beside the globe, with its margins, in CSS pixels. */
export const COLUMN = 372;

export function roomBesideText(frame: Frame): Room {
	if (frame.portrait) return { left: 0.1, right: 0.9, top: 96 / frame.height, bottom: 0.5 };
	// The names of landing points need some room beside their dots.
	const right = 1 - 100 / frame.width;
	return { left: Math.min(0.5, COLUMN / frame.width), right, top: 0.1, bottom: frame.short ? 0.84 : 0.88 };
}

/**
 * The closest view, north up, in which a whole cable can be seen in the free part of the
 * window. A cable that reaches around more of the globe than can be seen at once gets the
 * whole disc.
 */
export function cablePose(frame: Frame, legs: readonly Leg[], centre: Vector3): Pose {
	const room = roomBesideText(frame);
	const width = room.right - room.left;
	const height = room.bottom - room.top;
	const lat = clamp(Math.asin(clamp(centre.y, -1, 1)) / DEG, -80, 80);
	const lon = Math.atan2(-centre.z, centre.x) / DEG;
	const quat = lookFrom(globeFrame, -lon, lat);
	const e = quatAxes(quat);
	// Coordinates of every point along the camera's own axes.
	const own: number[] = [];
	for (const leg of legs)
		for (let i = 0; i < leg.length; i += 3) {
			const [x, y, z] = [leg[i]!, leg[i + 1]!, leg[i + 2]!];
			own.push(
				x * e[0]! + y * e[1]! + z * e[2]!,
				x * e[3]! + y * e[4]! + z * e[5]!,
				x * e[6]! + y * e[7]! + z * e[8]!
			);
		}
	const farthest = globeDistance(Math.min(height, width * frame.aspect, 0.8)) / EARTH_RADIUS;
	let d = 1 + (LOWEST_ORBIT * 1.35) / EARTH_RADIUS;
	let box: { x: number; y: number };
	for (; ; d = Math.min(farthest, 1 + (d - 1) * 1.025)) {
		let [x0, x1, y0, y1, hidden] = [Infinity, -Infinity, Infinity, -Infinity, false];
		for (let i = 0; i < own.length; i += 3) {
			const z = own[i + 2]!;
			if (z < 1 / d + 0.02) {
				hidden = true;
				if (z < 1 / d) continue;
			}
			const x = own[i]! / (d - z) / (2 * TAN * frame.aspect);
			const y = own[i + 1]! / (d - z) / (2 * TAN);
			x0 = Math.min(x0, x);
			x1 = Math.max(x1, x);
			y0 = Math.min(y0, y);
			y1 = Math.max(y1, y);
		}
		box = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
		if (d >= farthest) {
			// The whole disc is shown, so it is the disc that is centred.
			box = { x: 0, y: 0 };
			break;
		}
		if (!hidden && x1 - x0 <= width && y1 - y0 <= height) break;
	}
	return {
		focus: ORIGIN.clone(),
		dist: d * EARTH_RADIUS,
		quat,
		shiftX: (room.left + room.right) / 2 - 0.5 - box.x,
		shiftY: 0.5 - (room.top + room.bottom) / 2 - box.y
	};
}

/**
 * Where the camera stands to look at a satellite, in degrees: not above it, from where its height
 * could not be seen, but to the side and a little towards the north of the equator, so that the
 * orbit is an ellipse around the globe.
 */
export function besideSatellite(at: Vector3): { lat: number; lon: number } {
	const r = at.length();
	const lat = Math.asin(clamp(at.y / r, -1, 1)) / DEG;
	return { lat: lat * 0.5 + 14, lon: Math.atan2(-at.z, at.x) / DEG - 26 };
}

/** The view in which the orbit of a satellite fits into the part of the window beside the text. */
export function satellitePose(frame: Frame, at: Vector3): Pose {
	const room = roomBesideText(frame);
	const { lat, lon } = besideSatellite(at);
	const fit = Math.min(room.bottom - room.top, (room.right - room.left) * frame.aspect) * 0.94;
	return {
		focus: ORIGIN.clone(),
		dist: globeDistance(fit, at.length()),
		quat: lookFrom(globeFrame, -lon, lat),
		shiftX: (room.left + room.right) / 2 - 0.5,
		shiftY: 0.5 - (room.top + room.bottom) / 2
	};
}

/** Right, up and back of a camera with this orientation, row by row. */
function quatAxes({ x, y, z, w }: { x: number; y: number; z: number; w: number }): number[] {
	return [
		1 - 2 * (y * y + z * z),
		2 * (x * y + w * z),
		2 * (x * z - w * y),
		2 * (x * y - w * z),
		1 - 2 * (x * x + z * z),
		2 * (y * z + w * x),
		2 * (x * z + w * y),
		2 * (y * z - w * x),
		1 - 2 * (x * x + y * y)
	];
}
