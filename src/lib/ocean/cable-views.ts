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
import { DEG, easeInOut, lerp, smoothstep } from '../world/math';
import { blendPose, clonePose, type Pose } from '../world/pose';
import { onGround } from './globe-views';
import subsea from './layout/subsea.json';

const { exhibit, layers, fiber, amplifier: AMPLIFIER } = subsea;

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
	/** Degrees by which the picture is turned clockwise. */
	roll?: number;
	/** Where the point stands, as shares of the window from the middle of its room. */
	aside?: readonly [x: number, y: number];
	/** What is different on tall windows, where things stand upright with their names to the right. */
	upright?: Partial<Omit<Close, 'height' | 'tall' | 'upright'>>;
}

const CUT = [0, exhibit.height, 0] as const;
const beyond = (x: number, up = 0): Close['at'] => [x, exhibit.height + up, 0];
/** End of the coating of the fiber that is magnified, when the layers are apart. */
const TIP = layers.fibers.front.apart;
/** The end of its glass, where the picture of one fiber and its light has its zero. */
const ZERO = TIP + fiber.bare * 1e-6;
/** A point of that picture, in micrometers. */
const inFiber = (x: number, y: number) => beyond(ZERO + x * 1e-6, y * 1e-6);

export const CLOSE = {
	/** The cable as it lies there, from the height of a hand. */
	lying: { at: [0, 0.008, 0], height: 0.3, tall: 0.42, az: 48, el: 28, lens: 1 },
	/** Beside a pencil and a coin. */
	beside: { at: [-0.04, 0.005, 0.026], height: 0.155, tall: 0.3, az: 14, el: 56, lens: 4 },
	/** The cut face from the front, with room for names to the right of it. */
	face: {
		at: CUT,
		height: 0.03,
		tall: 0.0372,
		az: 54,
		el: 12,
		lens: 6,
		aside: [-0.07, 0],
		upright: { az: 62, aside: [-0.28, 0.02] }
	},
	stepped: {
		at: beyond(0.018),
		height: 0.075,
		tall: 0.1,
		az: 36,
		el: 24,
		lens: 5,
		upright: { at: beyond(0.012), az: 70, el: 34, aside: [-0.2, 0] }
	},
	apart: {
		at: beyond(0.056),
		height: 0.128,
		tall: 0.185,
		az: 34,
		el: 24,
		lens: 5,
		upright: { at: beyond(0.05), az: 76, el: 42, aside: [-0.2, 0] }
	},
	/** An amplifier on the cable, as it lies there. */
	amplifier: { at: [AMPLIFIER.x, 0.1, 0.15], height: 2.3, tall: 3.9, az: 30, el: 20, lens: 1.4 },
	/** Beside the type that lies near the coast. */
	armored: { at: [-0.01, 0.02, -0.04], height: 0.15, tall: 0.26, az: 45, el: 22, lens: 4 },
	/** The end of one fiber, true size: a hair fills the window. Its coating is on the left, the glass goes on. */
	fiber: {
		at: inFiber(-490, 90),
		height: 0.00082,
		tall: 0.00105,
		az: 0,
		el: 12,
		lens: 3,
		aside: [0.045, 0],
		upright: { at: inFiber(-590, 10), roll: 52, aside: [0, 0] }
	},
	/** A piece of it alone, with the ways of four signals. */
	signals: {
		at: inFiber(-280, -30),
		height: 0.0011,
		tall: 0.00178,
		az: 0,
		el: 10,
		lens: 3,
		upright: { at: inFiber(-280, 0), roll: 90, aside: [-0.12, 0] }
	},
	/** With its partner, a bracket beside both, and the other pairs below. */
	pair: {
		at: inFiber(-128, -213),
		height: 0.0011,
		tall: 0.00145,
		az: 0,
		el: 10,
		lens: 3,
		upright: { at: inFiber(-205, -102), roll: 90 }
	},
	/** Three hard drives in front of the open end, all at their true size. */
	store: {
		at: [0.105, 0.02, -0.07],
		height: 0.46,
		tall: 0.9,
		az: 12,
		el: 40,
		lens: 2,
		upright: { el: 46, aside: [-0.13, 0] }
	},
	/** From far above, where the cable is only a line on the map: the line keeps its angle on the page. */
	aloft: { at: [0, 0, 0], height: 6e4, tall: 1.2e5, az: 0, el: 90, lens: 1 }
} as const satisfies Record<string, Close>;
export type CloseId = keyof typeof CLOSE;

const Y = new Vector3(0, 1, 0);
const X = new Vector3(1, 0, 0);
const Z = new Vector3(0, 0, 1);

export function closePose(place: Stand, frame: Frame, shot: Close, room: Room = roomBeside(frame)): Pose {
	const {
		at,
		az,
		el,
		lens,
		roll = 0,
		aside = [0, 0]
	} = {
		...shot,
		...(frame.portrait ? shot.upright : undefined)
	};
	const quat = place.quat
		.clone()
		.multiply(new Quaternion().setFromAxisAngle(Y, az * DEG))
		.multiply(new Quaternion().setFromAxisAngle(X, -el * DEG))
		.multiply(new Quaternion().setFromAxisAngle(Z, roll * DEG));
	return {
		focus: new Vector3(...at).applyQuaternion(place.quat).add(place.origin),
		dist: (frame.portrait ? shot.tall : shot.height) / (2 * Math.tan(14 * DEG)),
		quat,
		shiftX: (room.left + room.right) / 2 - 0.5 + aside[0],
		shiftY: 0.5 - (room.top + room.bottom) / 2 + aside[1],
		lens
	};
}

/** From one picture to the next; the turn comes to rest together with the rest. */
export function between(a: Pose, b: Pose, t: number): Pose {
	return blendPose(a, b, easeInOut(t), clonePose(a));
}

/** Widths of the fiber on screen, for tests: the coating is a quarter of a millimeter. */
export const FIBER_WIDTH = fiber.coating;

/** Share of the way between the cable and the globe at which the camera looks straight down on the line. */
const ALOFT = 0.74;
/** Between these shares of the first part it turns to look down, while only the line is there. */
const TURN = [0.22, 0.82] as const;

/**
 * Between something close to the cable and the whole globe, `k` from 0 to 1. All scales pass at the
 * same pace. The camera first rises above the cable until it looks straight down, and the cable, which
 * is only a line by then, stays where it is on the page. The map comes in under that line.
 */
export function risePose(place: Stand, frame: Frame, inside: Pose, space: Pose, k: number): Pose {
	if (k <= 0) return inside;
	if (k >= 1) return space;
	const above = closePose(place, frame, CLOSE.aloft);
	if (k < ALOFT) {
		const t = k / ALOFT;
		return blendPose(inside, above, t, clonePose(inside), smoothstep(...TURN, t));
	}
	return blendPose(above, onGround(space), (k - ALOFT) / (1 - ALOFT), clonePose(above));
}

/** Share of that way against the share of the time: a soft start, one pace, and a longer arrival at the globe. */
export function rising(t: number): number {
	const [soft, long] = [0.2, 0.46];
	const pace = 1 / (1 - (soft + long) / 2);
	if (t <= 0) return 0;
	if (t >= 1) return 1;
	if (t < soft) return (pace * t * t) / (2 * soft);
	if (t > 1 - long) return 1 - (pace * (1 - t) ** 2) / (2 * long);
	return pace * (t - soft / 2);
}

/** A picture between two, described by the same numbers. */
export const mix = (a: Close, b: Close, t: number): Close => ({
	at: [0, 1, 2].map((i) => lerp(a.at[i]!, b.at[i]!, t)) as unknown as Close['at'],
	height: Math.exp(lerp(Math.log(a.height), Math.log(b.height), t)),
	tall: Math.exp(lerp(Math.log(a.tall), Math.log(b.tall), t)),
	az: lerp(a.az, b.az, t),
	el: lerp(a.el, b.el, t),
	lens: Math.exp(lerp(Math.log(a.lens), Math.log(b.lens), t))
});
