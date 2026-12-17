/**
 * From the opened coast to the beach: "Our journey continues in Toucheng".
 *
 * `ashoreAt` is a pure function of the seconds since the camera has left the opened coast, and of the
 * window. The block closes while the camera comes to its shore. There stands a small invented station
 * behind the beach. Its hall opens, a signal leaves the rack, the ground opens ahead of it as far as the
 * manhole in the sand, and the camera turns to the sea. It ends exactly where `descentAt(way, 0, …)`
 * begins.
 *
 * Places are metres along the cable: u towards the sea from the line of the water, y up from the sea, v
 * to the right. They are those of `layout/landing.json`; a test compares them.
 */
import { Vector3 } from 'three';
import { EARTH_RADIUS } from '../physics/facts';
import type { Frame } from '../tour/frame';
import { type Key, type Room, roomBeside, frameShot, type Shot, Take } from '../travel/camera';
import type { Triple } from '../travel/path';
import { DEG, lookFrom, smoothstep, track } from '../world/math';
import type { Pose } from '../world/pose';
import { blockPose, descentAt } from './descent';
import type { Landing, Water } from './state';
import { COAST, SEAWARD, theWay, WATERLINE } from './way';

/** Seconds since the camera has left the opened coast. */
export const ASHORE = {
	/** The line of the cable goes, the block closes, and the land appears on what was its top. */
	line: [0.2, 1],
	close: [0.4, 1.8],
	land: [0.9, 1.5],
	/** The station from above the land, and the text beside it. */
	station: 3.2,
	margin: [0.2, 1.1, 5.9, 6.9],
	hall: [3.7, 5.9],
	ground: [5.7, 9.2],
	/** The signal leaves the rack, is at the manhole, and gone in the sand. */
	signal: [6.5, 10.3, 12.6],
	manhole: 10.4,
	/** From behind the chamber one looks along the cable to the sea. */
	seaward: 12.1,
	/** The cable under the sand, as a line into the sea. */
	thread: [11.6, 12.6],
	beach: 13.5,
	end: 14
} as const;

const [SIN, COS] = [Math.sin(SEAWARD * DEG), Math.cos(SEAWARD * DEG)];
/** A place on the axis of the cable, in metres of the coast: x east, y up, z south. */
export const onCourse = (u: number, y: number, v: number): Triple => [
	WATERLINE.east + u * SIN + v * COS,
	y,
	WATERLINE.south - u * COS + v * SIN
];

/** The hall, the rack with the equipment of the line, and the manhole, see `layout/landing.json`. */
export const HALL = { u: [-264, -246], y: [6.85, 11.7], v: [-8, 5.5] } as const;
export const RACK = { u: -254.7, y: 8.2, v: 0.5 } as const;
export const MANHOLE = { u: [-80, -76.4], y: [0.97, 3.32], v: [-0.95, 0.95] } as const;

const corners = ({ u, y, v }: Record<'u' | 'y' | 'v', readonly [number, number]>): Triple[] =>
	u.flatMap((a) => y.flatMap((b) => v.map((c) => onCourse(a, b, c))));

/** Where nothing has to be kept free for a text. */
const open = (frame: Frame): Room =>
	frame.portrait
		? { left: 0.06, right: 0.94, top: 0.24, bottom: 0.82 }
		: // On a phone on its side a name has to find room below the bar at the top.
			{ left: 0.14, right: 0.9, top: frame.short ? 0.3 : 0.14, bottom: 0.84 };

/** Beside the text and the soft edge of its paper. */
const beside = (frame: Frame): Room => {
	const room = roomBeside(frame);
	return frame.portrait ? room : { ...room, left: room.left + 0.05 };
};

const SHOTS = {
	/** Hills and houses behind, the station before them, the beach and the sea to the right. */
	station: (frame: Frame) =>
		frameShot(frame, {
			points: [
				...corners({ u: [-292, -246], y: [6.7, 12], v: [-14, 14] }),
				onCourse(8, 0, 20),
				onCourse(8, 0, -40)
			],
			az: 222,
			el: 25,
			room: beside,
			// The whole station and what lies around it, as the camera comes straight down to it.
			tall: { points: corners({ u: [-285, -246], y: [6.7, 12], v: [-14, 14] }), az: 232, far: 2.1 }
		}),
	/** The open hall from the side of its missing wall. */
	hall: (frame: Frame) => frameShot(frame, { points: corners(HALL), az: 195, el: 27, far: 1.12 }),
	rack: (frame: Frame) =>
		frameShot(frame, {
			points: corners({ u: [-260.5, -246.5], y: [6.6, 9.9], v: [0, 1] }),
			az: 176,
			el: 19,
			room: open,
			tall: { points: corners({ u: [-257.5, -249.5], y: [6.6, 9.9], v: [0, 1] }) }
		}),
	/** Along the ground that opens, over the trees of the wood, with the signal in the middle. */
	along: (u: number, half: number, az: number) => (frame: Frame) =>
		frameShot(frame, {
			points: corners({ u: [u - half, u + half], y: [4.4, 7.6], v: [-1, 1] }),
			az,
			el: 33,
			room: open,
			tall: { points: corners({ u: [u - half * 0.6, u + half * 0.6], y: [4.4, 7.6], v: [-1, 1] }), el: 40 }
		}),
	manhole: (frame: Frame) =>
		frameShot(frame, { points: corners(MANHOLE), az: 208, el: 31, far: 1.25, room: open }),
	/** Over the chamber and the sand to the water. */
	seaward: (frame: Frame) =>
		frameShot(frame, {
			points: corners({ u: [-72, -4], y: [0, 2.4], v: [-3, 3] }),
			az: 240,
			el: 20,
			room: open,
			tall: { points: corners({ u: [-60, -10], y: [0, 2.4], v: [-2, 2] }), az: 246 }
		})
} as const;

/** A camera as numbers, in the metres of the coast. */
export function shotOf(pose: Pose): Shot {
	const p = pose.focus.clone().sub(COAST.origin);
	const back = new Vector3(0, 0, 1).applyQuaternion(pose.quat);
	const az = Math.atan2(back.dot(COAST.east), back.dot(COAST.north)) / DEG;
	return {
		focus: [p.dot(COAST.east), p.dot(COAST.up), -p.dot(COAST.north)],
		dist: pose.dist,
		// The camera goes round the station on its southern side.
		az: az < 60 ? az + 360 : az,
		el: Math.asin(back.dot(COAST.up)) / DEG,
		shiftX: pose.shiftX,
		shiftY: pose.shiftY
	};
}

const inCoast = ([x, y, z]: Triple): Vector3 =>
	COAST.origin
		.clone()
		.addScaledVector(COAST.east, x)
		.addScaledVector(COAST.up, y)
		.addScaledVector(COAST.north, -z);

const poseOf = (s: Shot): Pose => ({
	focus: inCoast(s.focus as Triple),
	dist: s.dist,
	quat: lookFrom(COAST, s.az, s.el),
	shiftX: s.shiftX,
	shiftY: s.shiftY
});

const block = (frame: Frame) => shotOf(blockPose(theWay(), frame));
const beach = (frame: Frame) => shotOf(descentAt(theWay(), 0, frame).pose);

/** Metres of the course: all of it, and as far as the wall of the hall and the joint in the manhole. */
const COURSE = { length: 740.1, wall: 13.6, manhole: 181.4 } as const;

/**
 * The signal in the open ground: seconds, metres of the course, half of the width in the picture, and
 * the bearing of the camera, which goes with it.
 */
const FOLLOWED = [
	[8, 34, 16, 186],
	[8.7, 80, 21, 190],
	[9.4, 130, 18, 197],
	[9.8, 157, 11, 203]
] as const;

const KEYS: readonly Key[] = [
	{ t: -1, show: block },
	{ t: 0, show: block },
	{ t: ASHORE.station, show: SHOTS.station },
	{ t: ASHORE.hall[1] - 0.2, show: SHOTS.hall },
	{ t: ASHORE.signal[0], show: SHOTS.rack },
	{ t: ASHORE.signal[0] + 0.5, show: SHOTS.rack },
	...FOLLOWED.map(([t, run, half, az]) => ({
		t,
		show: SHOTS.along(HALL.u[1] + run - COURSE.wall, half, az)
	})),
	{ t: ASHORE.manhole, show: SHOTS.manhole },
	{ t: ASHORE.manhole + 0.8, show: SHOTS.manhole },
	{ t: ASHORE.seaward, show: SHOTS.seaward },
	{ t: ASHORE.beach, show: beach }
];
const take = new Take(KEYS);

/** Metres of the signal along the course, against time. */
const run = track([
	[ASHORE.signal[0], 0],
	[ASHORE.signal[0] + 0.9, 12],
	...FOLLOWED.map(([t, run]) => [t, run] as const),
	[ASHORE.signal[1], COURSE.manhole - 3],
	[ASHORE.signal[1] + 0.9, COURSE.manhole + 4],
	[ASHORE.signal[2], COURSE.manhole + 60]
]);

export interface AshoreView {
	pose: Pose;
	water: Pick<Water, 'cut' | 'line' | 'thread'>;
	landing: Landing;
}

/** @param t seconds since the camera has left the opened coast; before, it stands still */
export function ashoreAt(t: number, frame: Frame): AshoreView {
	const { line, close, land, margin, hall, ground, signal, thread, end } = ASHORE;
	const pose =
		t <= 0
			? blockPose(theWay(), frame)
			: t >= ASHORE.beach + 0.32
				? descentAt(theWay(), 0, frame).pose
				: poseOf(take.at(t, frame));
	return {
		pose,
		water: {
			cut: 1 - smoothstep(close[0], close[1], t),
			line: 1 - smoothstep(line[0], line[1], t),
			thread: smoothstep(thread[0], thread[1], t)
		},
		landing: {
			// At the end only the beach of the sea floor is in the picture.
			presence: smoothstep(land[0], land[1], t) * (1 - smoothstep(end - 0.4, end - 0.1, t)),
			hall: smoothstep(hall[0], hall[1], t),
			ground: Math.min(1, Math.max(0, (t - ground[0]) / (ground[1] - ground[0]))),
			pulse: run(t) / COURSE.length,
			glow: smoothstep(signal[0], signal[0] + 0.4, t) * (1 - smoothstep(signal[2] - 0.8, signal[2], t)),
			margin: smoothstep(margin[0], margin[1], t) * (1 - smoothstep(margin[2], margin[3], t))
		}
	};
}

/** A place on the axis of the cable as latitude, longitude and height, for a name in the picture. */
export function geoOf(u: number, y: number, v: number): { lat: number; lon: number; up: number } {
	const p = inCoast(onCourse(u, y, v));
	const r = p.length();
	return { lat: Math.asin(p.y / r) / DEG, lon: Math.atan2(-p.z, p.x) / DEG, up: r - EARTH_RADIUS };
}
