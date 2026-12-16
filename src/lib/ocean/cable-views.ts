/**
 * Cameras around the cable at the deep place, down to a single fiber in it.
 *
 * Positions are metres in the frame in which the cable stands (layout/subsea.json): x along it,
 * y up, z to the right; the origin is on the ground below the place where it is cut. Very small
 * things are seen through a long lens, so that they look like an engineering drawing and not
 * like a tunnel. Nothing here draws.
 */
import { Quaternion, Vector3 } from 'three';
import type { Frame } from '../tour/frame';
import { type Room, roomBeside } from '../travel/camera';
import { DEG, easeInOut, lerp } from '../world/math';
import { blendPose, clonePose, type Pose } from '../world/pose';
import subsea from './layout/subsea.json';

const { exhibit, layers, fiber } = subsea;

/** Where the cable stands: `Way.place()`. */
export interface Stand {
	origin: Vector3;
	quat: Quaternion;
}

/** What a picture shows: a point, the height of the window there in metres, and from where. */
export interface Close {
	at: readonly [x: number, y: number, z: number];
	height: number;
	/** The same on tall windows. */
	tall: number;
	/** Degrees round the vertical from looking across the cable towards its end, and above the level. */
	az: number;
	el: number;
	lens: number;
}

const CUT = [0, exhibit.height, 0] as const;
const beyond = (x: number): Close['at'] => [x, exhibit.height, 0];
/** End of the coating of the fiber that is magnified, when the layers are apart. */
const TIP = layers.fibers.front.apart;

export const CLOSE = {
	/** The cable as it lies there, from the height of a hand. */
	lying: { at: [0, 0.008, 0], height: 0.3, tall: 0.42, az: 48, el: 28, lens: 1 },
	/** Beside a pencil and a coin. */
	beside: { at: [-0.04, 0.005, 0.026], height: 0.155, tall: 0.3, az: 14, el: 56, lens: 4 },
	/** The cut face from the front. */
	face: { at: CUT, height: 0.044, tall: 0.07, az: 48, el: 14, lens: 6 },
	stepped: { at: beyond(0.018), height: 0.075, tall: 0.17, az: 36, el: 24, lens: 5 },
	apart: { at: beyond(0.056), height: 0.128, tall: 0.27, az: 34, el: 24, lens: 5 },
	/** Beside the type that lies near the coast. */
	armored: { at: [-0.01, 0.02, -0.04], height: 0.15, tall: 0.26, az: 45, el: 22, lens: 4 },
	/** The end of one fiber, true size: a hair fills the window. */
	fiber: { at: beyond(TIP + 0.00032), height: 0.00078, tall: 0.0013, az: 0, el: 12, lens: 3 },
	/** With its neighbours. */
	pairs: { at: beyond(TIP), height: 0.0046, tall: 0.0056, az: 8, el: 22, lens: 3 },
	/** Three hard drives beside the cable, all at their true size. */
	store: { at: [-0.045, 0.03, -0.11], height: 0.46, tall: 0.86, az: 24, el: 34, lens: 2 }
} as const satisfies Record<string, Close>;
export type CloseId = keyof typeof CLOSE;

const Y = new Vector3(0, 1, 0);
const X = new Vector3(1, 0, 0);

export function closePose(place: Stand, frame: Frame, shot: Close, room: Room = roomBeside(frame)): Pose {
	const quat = place.quat
		.clone()
		.multiply(new Quaternion().setFromAxisAngle(Y, shot.az * DEG))
		.multiply(new Quaternion().setFromAxisAngle(X, -shot.el * DEG));
	return {
		focus: new Vector3(...shot.at).applyQuaternion(place.quat).add(place.origin),
		dist: (frame.portrait ? shot.tall : shot.height) / (2 * Math.tan(14 * DEG)),
		quat,
		shiftX: (room.left + room.right) / 2 - 0.5,
		shiftY: 0.5 - (room.top + room.bottom) / 2,
		lens: shot.lens
	};
}

/** From one picture to the next; the turn comes to rest together with the rest. */
export function between(a: Pose, b: Pose, t: number): Pose {
	return blendPose(a, b, easeInOut(t), clonePose(a));
}

/** Widths of the fiber on screen, for tests: the coating is a quarter of a millimeter. */
export const FIBER_WIDTH = fiber.coating;

/** A picture between two, described by the same numbers. */
export const mix = (a: Close, b: Close, t: number): Close => ({
	at: [0, 1, 2].map((i) => lerp(a.at[i]!, b.at[i]!, t)) as unknown as Close['at'],
	height: Math.exp(lerp(Math.log(a.height), Math.log(b.height), t)),
	tall: Math.exp(lerp(Math.log(a.tall), Math.log(b.tall), t)),
	az: lerp(a.az, b.az, t),
	el: lerp(a.el, b.el, t),
	lens: Math.exp(lerp(Math.log(a.lens), Math.log(b.lens), t))
});
