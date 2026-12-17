/**
 * Cameras of "Internet from space" that no other file of this part has: the whole Earth with all its
 * satellites, and the ways between the pictures of the heights, the constellation, the spacecraft and
 * the links. Pure functions of the window and of the local time of a step.
 */
import { type Over, over } from '../ocean/globe-views';
import { saturate, smoothstep, track } from '../world/math';
import { blendPose, clonePose, type Pose } from '../world/pose';
import { roomBeside } from '../travel/camera';
import { type Frame, globeDistance } from './frame';
import { roomBesideLists } from './travel-explore';

// ── Time ────────────────────────────────────────────────────────────────────

export const ramp = (t: number, from: number, to: number): number => saturate((t - from) / (to - from));
export const up = (t: number, from: number, to: number): number => smoothstep(from, to, t);
export const down = (t: number, from: number, to: number): number => 1 - smoothstep(from, to, t);
/** Up between two moments and down again between two others. */
export const span = (t: number, a: number, b: number, c: number, d: number): number =>
	Math.min(up(t, a, b), down(t, c, d));

/** Sets out softly, keeps its speed, and arrives softly: for ways over many orders of magnitude. */
export function glide(k: number, soft = 0.34): number {
	const x = saturate(k);
	if (x > 0.5) return 1 - glide(1 - x, soft);
	const s = Math.min(1, x / soft);
	return (soft * (s ** 3 - s ** 4 / 2) + Math.max(0, x - soft)) / (1 - soft);
}

/**
 * Seconds that a clock has gone on after `t` seconds, if within `over` seconds its pace changes from
 * one number to another. The pace never jumps, so nothing that moves with the clock does.
 */
export function pacing(t: number, from: number, to: number, over: number): number {
	const x = saturate(t / over);
	return from * t + (to - from) * ((x ** 3 - x ** 4 / 2) * over + Math.max(0, t - over));
}

// ── The whole Earth ─────────────────────────────────────────────────────────

/** Where the camera is over the globe at a moment. Longitudes run on, so that it turns the way that is meant. */
export interface Stop extends Over {
	readonly t: number;
	/** For a stop so close that the edge of the Earth is a horizon: where it is highest, see `overHorizon`. */
	readonly top?: readonly [wide: number, tall: number];
}

/**
 * The camera around the Earth, through stops at which it comes to rest, or which it passes if the way
 * goes on in the same direction. Equal ratios of distance take equal times.
 * @param start the pose that the first stop has exactly, if another file has made it
 */
export function around(stops: readonly Stop[], start?: (frame: Frame) => Pose) {
	const made = new Map<string, (t: number) => Pose>();
	const make = (frame: Frame) => {
		// On a tablet that stands upright the height limits the globe, and the numbers end just above the
		// Earth: there it is smaller and lower, so that the satellites around it have room as well.
		const tablet = frame.portrait && frame.aspect > 0.62;
		const placed = (stop: Stop) =>
			stop.top
				? overHorizon(frame, stop, stop.top[frame.portrait ? 1 : 0])
				: over(frame, tablet ? { ...stop, size: stop.size * 0.9, lift: (stop.lift ?? 0) - 0.03 } : stop);
		const poses = stops.map((stop, i) => (i === 0 && start ? start(frame) : placed(stop)));
		const by = (value: (stop: Stop, pose: Pose) => number) =>
			track(stops.map((stop, i) => [stop.t, value(stop, poses[i]!)] as const));
		const [lat, lon] = [by((s) => s.lat), by((s) => s.lon)];
		const far = by((_, p) => Math.log(p.dist));
		const [x, y] = [by((_, p) => p.shiftX), by((_, p) => p.shiftY)];
		return (t: number): Pose => ({
			...over(frame, { lat: lat(t), lon: lon(t), size: 1 }),
			dist: Math.exp(far(t)),
			shiftX: x(t),
			shiftY: y(t)
		});
	};
	return (frame: Frame, t: number): Pose => {
		const key = `${frame.width}x${frame.height}`;
		let at = made.get(key);
		if (!at) {
			if (made.size > 8) made.clear();
			made.set(key, (at = make(frame)));
		}
		return at(t);
	};
}

/**
 * So close that the edge of the Earth goes through the picture like a horizon, and what flies above the
 * ground stands against the paper.
 * @param top where the edge is highest, as a share of the window from above
 */
export function overHorizon(frame: Frame, at: Over, top: number): Pose {
	const room = roomBeside(frame);
	const wide = (room.right - room.left) * frame.aspect * 1.04;
	const high = (room.bottom - room.top) * 1.06;
	return { ...over(frame, at), shiftY: 0.5 - top - (Math.min(wide, high) * at.size) / 2 };
}

/** A way between two pictures that may lie many orders of magnitude apart. `k` runs evenly. */
export function travel(a: Pose, b: Pose, k: number, turn: readonly [number, number] = [0, 1]): Pose {
	if (k <= 0) return clonePose(a);
	const t = glide(k);
	return blendPose(a, b, t, clonePose(a), smoothstep(...turn, k));
}

// ── Free exploration ────────────────────────────────────────────────────────

/** The whole Earth beside the list of views; `size` as a share of the free part of the window. */
export function globeBeside(
	frame: Frame,
	{ lat, lon, size, numbers = false }: Over & { numbers?: boolean }
): Pose {
	const beside = roomBesideLists(frame);
	// In a tall window the numbers stand above the globe.
	const room = numbers && frame.portrait ? { ...beside, top: 164 / frame.height, bottom: 0.57 } : beside;
	const free = Math.min((room.right - room.left) * frame.aspect, room.bottom - room.top);
	return {
		...over(frame, { lat, lon, size: 1 }),
		dist: globeDistance(free * size),
		shiftX: (room.left + room.right) / 2 - 0.5,
		shiftY: 0.5 - (room.top + room.bottom) / 2
	};
}
