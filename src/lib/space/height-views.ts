/**
 * "How far is space?" and "Three orbits": where everything stands, when it happens, where the camera is.
 *
 * In `heights` the camera goes from an airliner straight up to the Moon. The Moon of this site stands
 * above the equator at 153° W, so there the line up meets, one above the other and each where it really
 * can be: an aircraft on its way from Honolulu to Papeete, the space station, satellites for
 * broadband, a navigation satellite, the geostationary ring, the Moon. Nothing is enlarged.
 *
 * In `orbits` three kinds of orbit run under one clock. The camera first keeps still among the stars,
 * then it comes to rest on the turning Earth (`frames.ts`). Nothing else changes between the two.
 *
 * Heights count from the ground; only the distance of the Moon counts from the middle of the Earth.
 * Everything here is a pure function of the local time of a step and of the shape of the window.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import {
	CRUISE_ALTITUDE,
	EARTH_RADIUS,
	ISS_ALTITUDE,
	MOON_DISTANCE,
	MOON_RADIUS,
	ORBITS
} from '../physics/facts';
import type { Frame } from '../tour/frame';
import type { Mark } from '../tour/step';
import { type Room, roomBeside } from '../travel/camera';
import { NORTH, ORIGIN, RULER } from '../world/layout';
import {
	DEG,
	easeInOut,
	geoToUnit,
	lerp,
	lookFrom,
	saturate,
	smoothstep,
	surfaceFrame,
	track
} from '../world/math';
import { blendPose, clonePose, distToFitHeight, distToFitWidth, FOV_DEG, type Pose } from '../world/pose';
import { TEACHING } from './constellation';
import { cameraTurn, comeToRest, turnQuaternion } from './frames';
import {
	type Elements,
	elementsOver,
	GEO_ALTITUDE,
	GEO_RADIUS,
	type Orbit,
	orbitOf,
	synchronous
} from './orbit';
import type { Heights } from './state';

const HALF_TAN = Math.tan((FOV_DEG / 2) * DEG);

// ── The line ────────────────────────────────────────────────────────────────

const toMoon = RULER.along;
/** The place on the sea from which the line goes up: on the equator, below the Moon of this site. */
export const FOOT = {
	lat: Math.asin(toMoon.y) / DEG,
	lon: Math.atan2(-toMoon.z, toMoon.x) / DEG
} as const;
const frameAtFoot = surfaceFrame(FOOT.lat, FOOT.lon, EARTH_RADIUS);
/** A point on the line, in metres above the ground. */
export const onLine = (height: number, out = new Vector3()): Vector3 =>
	out.copy(toMoon).multiplyScalar(EARTH_RADIUS + height);

/** Height of the orbits of navigation satellites (GPS), in metres: gps.gov, ILRS. */
export const NAVIGATION_ALTITUDE = 20_200e3;

/** Heights above the ground in metres at which the line carries a mark. */
export const STOPS = {
	aircraft: CRUISE_ALTITUDE,
	station: ISS_ALTITUDE,
	broadband: TEACHING.altitude,
	oneweb: ORBITS.oneweb,
	navigation: NAVIGATION_ALTITUDE,
	geostationary: GEO_ALTITUDE
} as const;
export type Stop = keyof typeof STOPS;
export const STOP_IDS = Object.keys(STOPS) as readonly Stop[];
/** Where the line ends: on the near side of the Moon, as a height above the ground. */
export const MOON_SURFACE = MOON_DISTANCE - MOON_RADIUS - EARTH_RADIUS;

// ── Time ────────────────────────────────────────────────────────────────────

/** Seconds of the step `heights` at which the camera arrives and leaves; `end` is its length. */
export const JOURNEY = {
	beside: 0,
	rise: 2.2,
	station: 7.4,
	leave: 9.9,
	navigation: 17.2,
	go: 19.6,
	ring: 23.2,
	moon: 26.6,
	back: 31,
	skin: 34.6,
	end: 38
} as const;

/** Seconds of the step `orbits`. */
export const THREE = {
	out: 0,
	whole: 3.4,
	marked: 10.5,
	change: 14,
	still: 18.5,
	down: 19,
	end: 28
} as const;

/** Seconds of simulated time in one second of `orbits`: a quarter of an hour. In `heights` time stands still. */
export const ORBITS_LAPSE = 900;
/**
 * The moment of `heights`, as local solar time at the foot of the line: the afternoon, so that the
 * Sun stands behind the camera and lights the aircraft, the station and the side of the Earth that is seen.
 */
const LOCAL_HOUR = 16;
/** Seconds after `epoch` (milliseconds since 1970) at which it is that time. `Clock` below counts from here. */
export const momentAfter = (epoch: number): number => {
	const day = 86_400;
	const there = epoch / 1000 + (FOOT.lon / 360) * day;
	return (((LOCAL_HOUR * 3600 - there) % day) + day) % day;
};

/** The clock begins to run while the camera moves back. */
const START = { from: 0.6, to: 3.4 } as const;
/** Simulated seconds since the moment of `heights`. */
export function orbitsTime(time: number): number {
	const x = saturate((time - START.from) / (START.to - START.from));
	// The integral of a smooth step, then a straight line.
	const soft = (x ** 3 - x ** 4 / 2) * (START.to - START.from);
	return ORBITS_LAPSE * (soft + Math.max(0, time - START.to));
}

// ── Orbits ──────────────────────────────────────────────────────────────────

/** Orbits are counted from the moment of `heights`, when each kind has one satellite on the line. */
export type Kind = 'station' | 'low' | 'medium' | 'ring';
export interface Course {
	readonly kind: Kind;
	readonly orbit: Orbit;
	/** Satellites on it: how far each is ahead of the one that gives the orbit, in degrees. */
	readonly ahead: readonly number[];
}

const around = (first: Elements, planes: number): Elements[] =>
	Array.from({ length: planes }, (_, i) => ({
		...first,
		node: first.node + (360 / planes) * i,
		phase: first.phase + (360 / planes) * 0.37 * i
	}));

/** The orbit of the station and of the satellites on the line, southwards or northwards over its foot. */
export const STATION_ORBIT = elementsOver(FOOT, STOPS.station, 51.6, false);
const LOW = elementsOver(FOOT, STOPS.broadband, TEACHING.inclination, true);
const MEDIUM = elementsOver(FOOT, STOPS.navigation, 55, true);
/** Longitude above which the chosen geostationary satellite stays: over the equator on Borneo. */
export const STANDS_OVER = { lat: 0, lon: 113 } as const;

export const COURSES: readonly Course[] = [
	{ kind: 'station', orbit: orbitOf(STATION_ORBIT), ahead: [] },
	...around(LOW, 3).map((e): Course => ({ kind: 'low', orbit: orbitOf(e), ahead: [0, 120, 240] })),
	...around(MEDIUM, 3).map((e): Course => ({ kind: 'medium', orbit: orbitOf(e), ahead: [0, 180] })),
	{ kind: 'ring', orbit: synchronous(STANDS_OVER.lon), ahead: [0, 90, 180, 270] }
];

// ── Cameras ─────────────────────────────────────────────────────────────────

const middle = (room: Room) => ({
	shiftX: (room.left + room.right) / 2 - 0.5,
	shiftY: 0.5 - (room.top + room.bottom) / 2
});

/** A machine of a given size in the room beside the text. */
function closeUp(
	frame: Frame,
	focus: Vector3,
	across: number,
	high: number,
	fill: number,
	az: number,
	el: number
): Pose {
	const room = roomBeside(frame);
	const [w, h] = [(room.right - room.left) * fill, (room.bottom - room.top) * fill];
	return {
		focus,
		dist: Math.max(distToFitWidth(across, w, frame.aspect), distToFitHeight(high, h)),
		quat: lookFrom(frameAtFoot, az, el),
		...middle(room)
	};
}

/** The station flies a little beside the line, so that the line does not run through it. */
export const BESIDE = { station: 95, navigation: 9 } as const;
const _side = new Vector3();
/** Where a machine stands: at its height, `BESIDE` metres to the right of the line as seen from its camera. */
export function besideLine(id: keyof typeof BESIDE, out = new Vector3()): Vector3 {
	const az = VIEW[id].az * DEG;
	_side.copy(frameAtFoot.north).multiplyScalar(Math.sin(az)).addScaledVector(frameAtFoot.east, -Math.cos(az));
	return onLine(STOPS[id], out).addScaledVector(_side, BESIDE[id]);
}

/** Bearing at which the camera stands and its height above the horizon, for each machine. */
const VIEW = {
	aircraft: { az: 222, el: 7 },
	station: { az: 203, el: 21 },
	navigation: { az: 236, el: 57 },
	/** Seen from 20° north of the equator, west of the line: the ring is an ellipse, the line lies across. */
	whole: { az: 290, el: 0 }
} as const;

const aircraftView = (frame: Frame, t: number): Pose =>
	closeUp(
		frame,
		onLine(STOPS.aircraft),
		64,
		30,
		0.8 - 0.1 * t,
		VIEW.aircraft.az + 5 * t,
		VIEW.aircraft.el + t
	);
const stationView = (frame: Frame, t: number): Pose =>
	closeUp(frame, besideLine('station'), 108, 76, 0.86 + 0.06 * t, VIEW.station.az + 7 * t, VIEW.station.el);
const navigationView = (frame: Frame, t: number): Pose =>
	closeUp(
		frame,
		besideLine('navigation'),
		14,
		9,
		0.8 + 0.06 * t,
		VIEW.navigation.az + 8 * t,
		VIEW.navigation.el
	);

/** The whole way from the Earth to the Moon, as long as the room allows: aslant on wide screens. */
export function moonView(frame: Frame): Pose {
	const room = roomBeside(frame);
	const { width: w, height: h } = frame;
	const inset = frame.portrait ? { x: 0.16 * w, y: 34 } : { x: 0.1 * h + 24, y: 0.1 * h };
	const earth = { x: room.left * w + inset.x, y: room.bottom * h - inset.y };
	const moon = {
		x: room.right * w - inset.x * (frame.portrait ? 1.1 : 0.8),
		y: room.top * h + inset.y * 0.8
	};
	const [dx, dy] = [moon.x - earth.x, earth.y - moon.y];
	const focus = toMoon.clone().multiplyScalar(MOON_DISTANCE / 2);
	return {
		focus,
		dist: distToFitHeight(MOON_DISTANCE, Math.hypot(dx, dy) / h),
		quat: lookFrom(frameAtFoot, VIEW.whole.az, VIEW.whole.el, Math.atan2(dx, dy) / DEG),
		shiftX: (earth.x + moon.x) / 2 / w - 0.5,
		shiftY: 0.5 - (earth.y + moon.y) / 2 / h
	};
}

/** Directions on the Earth as seen with the north up: the camera stands above this place. */
const ABOVE = { lat: VIEW.whole.az - 270, lon: FOOT.lon - 90 } as const;
const northUp = (() => {
	const back = geoToUnit(ABOVE.lat, ABOVE.lon);
	const right = new Vector3().crossVectors(NORTH, back).normalize();
	return new Quaternion().setFromRotationMatrix(
		new Matrix4().makeBasis(right, new Vector3().crossVectors(back, right), back)
	);
})();

/** The Earth alone, large enough to see how close the low orbits are to it. */
export function skinView(frame: Frame, t = 0): Pose {
	const room = roomBeside(frame);
	const share =
		Math.min((room.bottom - room.top) * 0.8, (room.right - room.left) * frame.aspect * 0.8) * (1 - 0.05 * t);
	const at = middle(room);
	return {
		focus: ORIGIN.clone(),
		dist: EARTH_RADIUS / Math.sin(Math.atan(share * HALF_TAN)),
		quat: northUp.clone(),
		shiftX: at.shiftX - 0.02,
		shiftY: at.shiftY
	};
}

/** All three orbits, the widest one from edge to edge of the room. */
export function wholeView(frame: Frame): Pose {
	const room = roomBeside(frame);
	// The near half of the ring looks larger than the far one.
	return {
		focus: ORIGIN.clone(),
		dist: Math.max(
			distToFitWidth(
				2 * GEO_RADIUS * 1.06,
				(room.right - room.left) * (frame.portrait ? 1.06 : 1),
				frame.aspect
			),
			distToFitHeight(2 * GEO_RADIUS * 0.74, room.bottom - room.top)
		),
		quat: northUp.clone(),
		...middle(room)
	};
}

/** One part of the way, from the moment the camera leaves to the one at which it arrives. */
interface Leg {
	readonly from: number;
	readonly to: number;
	readonly a: (frame: Frame) => Pose;
	readonly b: (frame: Frame) => Pose;
	/** Progress along the path of `blendPose`, and of the turn. */
	readonly run: (x: number) => number;
	readonly turn: (x: number) => number;
}
const still = (x: number) => x;
const ringAt = (JOURNEY.ring - JOURNEY.go) / (JOURNEY.moon - JOURNEY.go);
const LEGS: readonly Leg[] = [
	{
		from: JOURNEY.rise,
		to: JOURNEY.station,
		a: (f) => aircraftView(f, 1),
		b: (f) => stationView(f, 0),
		run: easeInOut,
		turn: easeInOut
	},
	{
		from: JOURNEY.leave,
		to: JOURNEY.navigation,
		a: (f) => stationView(f, 1),
		b: (f) => navigationView(f, 0),
		run: easeInOut,
		// Level while both the Earth and the satellite are in the picture, then down on both.
		turn: (x) => easeInOut(still(x))
	},
	{
		from: JOURNEY.go,
		to: JOURNEY.moon,
		a: (f) => navigationView(f, 1),
		b: moonView,
		// Fast while there is nothing but the Earth, slower when the ring is in the picture.
		run: track([
			[0, 0],
			[ringAt, 0.9],
			[1, 1]
		]),
		turn: (x) => easeInOut(saturate(x / 0.8))
	},
	{
		from: JOURNEY.back,
		to: JOURNEY.skin,
		a: moonView,
		b: (f) => skinView(f, 0),
		run: easeInOut,
		turn: easeInOut
	}
];

const HOLDS: readonly {
	readonly from: number;
	readonly to: number;
	readonly at: (f: Frame, x: number) => Pose;
}[] = [
	{ from: JOURNEY.beside, to: JOURNEY.rise, at: aircraftView },
	{ from: JOURNEY.station, to: JOURNEY.leave, at: stationView },
	{ from: JOURNEY.navigation, to: JOURNEY.go, at: navigationView },
	{ from: JOURNEY.moon, to: JOURNEY.back, at: (f) => moonView(f) },
	{ from: JOURNEY.skin, to: JOURNEY.end, at: skinView }
];

/** The camera of the step `heights`. */
export function heightsView(frame: Frame, time: number): Pose {
	for (const { from, to, at } of HOLDS)
		if (time <= to && time >= from) return at(frame, (time - from) / (to - from));
	for (const { from, to, a, b, run, turn } of LEGS) {
		if (time < from || time > to) continue;
		const x = (time - from) / (to - from);
		const [start, goal] = [a(frame), b(frame)];
		return blendPose(start, goal, run(x), clonePose(start), turn(x));
	}
	return time < 0 ? aircraftView(frame, 0) : skinView(frame, 1);
}

/** The camera of the step `orbits`: still among the stars, then still above the Earth. */
export function orbitsView(frame: Frame, time: number): Pose {
	const [start, goal] = [skinView(frame, 1), wholeView(frame)];
	const pose = blendPose(
		start,
		goal,
		easeInOut((time - THREE.out) / (THREE.whole - THREE.out)),
		clonePose(start)
	);
	turnQuaternion(pose.quat, orbitsTurn(time));
	return pose;
}
const REST = comeToRest(orbitsTime(THREE.change), orbitsTime(THREE.still));
/** Radians by which the camera has gone round the axis of the Earth since the step began. */
export const orbitsTurn = (time: number): number => cameraTurn(REST, orbitsTime(time), 0);

// ── What can be seen ────────────────────────────────────────────────────────

const L = Math.log10;
/** How far the line has been drawn; it runs ahead of the camera. */
const reached = track([
	[0.5, L(STOPS.aircraft)],
	[JOURNEY.rise, L(STOPS.aircraft * 1.12)],
	[JOURNEY.rise + 0.62 * (JOURNEY.station - JOURNEY.rise), L(STOPS.station)],
	[JOURNEY.leave + 0.6, L(STOPS.station)],
	[lerp(JOURNEY.leave, JOURNEY.navigation, 0.34), L(STOPS.oneweb)],
	[lerp(JOURNEY.leave, JOURNEY.navigation, 0.6), L(STOPS.navigation)],
	[JOURNEY.go + 1, L(STOPS.navigation)],
	[lerp(JOURNEY.go, JOURNEY.ring, 0.85), L(STOPS.geostationary)],
	[JOURNEY.ring, L(STOPS.geostationary * 1.04)],
	[JOURNEY.moon + 0.4, L(MOON_SURFACE)]
]);
const rise = (time: number, at: number, over = 0.8) => smoothstep(at, at + over, time);

/** The state of the step `heights`. The line goes up once and stays. */
export function heightsAt(time: number): Heights {
	return {
		line: rise(time, 0.4, 0.6),
		reach: reached(time),
		station: rise(time, JOURNEY.leave + 0.8),
		low: rise(time, lerp(JOURNEY.leave, JOURNEY.navigation, 0.22)),
		medium: rise(time, JOURNEY.go + 1.2),
		ring: rise(time, lerp(JOURNEY.go, JOURNEY.ring, 0.55), 1.2),
		fixed: 0
	};
}

/** The state of the step `orbits`. `fixed` first points out the satellite, then draws the line down. */
export function orbitsAt(time: number): Heights {
	const away = 1 - rise(time, THREE.out, 1);
	return {
		line: away,
		reach: L(MOON_SURFACE),
		station: away,
		low: 1,
		medium: 1,
		ring: 1,
		fixed: 0.5 * rise(time, THREE.marked) + 0.5 * easeInOut((time - THREE.down) / 1.6)
	};
}

// ── Names ───────────────────────────────────────────────────────────────────

/**
 * What a label has to say about a place: a height above the ground, or a distance from the middle of
 * the Earth. The two are never mixed, and each label says which of them it is.
 */
export const MEASURED: Readonly<
	Record<Stop | 'moon', { readonly metres: number; readonly from: 'ground' | 'centre' }>
> = {
	...(Object.fromEntries(STOP_IDS.map((id) => [id, { metres: STOPS[id], from: 'ground' }])) as Record<
		Stop,
		{ metres: number; from: 'ground' }
	>),
	moon: { metres: MOON_DISTANCE, from: 'centre' }
};

const place = (up: number) => ({ lat: FOOT.lat, lon: FOOT.lon, up });
const part = (a: number, b: number, x: number) => lerp(a, b, x);
/** Names on the line in `heights`, for `marks` of the step. */
export const HEIGHT_MARKS: readonly Mark[] = [
	{ id: 'aircraft', at: place(STOPS.aircraft), from: 0.7, to: part(JOURNEY.rise, JOURNEY.station, 0.72) },
	{
		id: 'station',
		at: place(STOPS.station),
		from: JOURNEY.station - 1.2,
		to: part(JOURNEY.leave, JOURNEY.navigation, 0.36)
	},
	{
		id: 'broadband',
		at: place(STOPS.broadband),
		from: part(JOURNEY.leave, JOURNEY.navigation, 0.2),
		to: part(JOURNEY.leave, JOURNEY.navigation, 0.4)
	},
	{
		id: 'oneweb',
		at: place(STOPS.oneweb),
		from: part(JOURNEY.leave, JOURNEY.navigation, 0.3),
		to: part(JOURNEY.leave, JOURNEY.navigation, 0.62)
	},
	{
		id: 'navigation',
		at: place(STOPS.navigation),
		from: part(JOURNEY.leave, JOURNEY.navigation, 0.55),
		to: JOURNEY.moon - 0.6
	},
	{ id: 'geostationary', at: place(STOPS.geostationary), from: JOURNEY.ring - 0.8, to: JOURNEY.back + 1.4 },
	{ id: 'moon', at: place(MOON_DISTANCE - EARTH_RADIUS), from: JOURNEY.moon - 0.6, to: JOURNEY.back + 1 },
	{ id: 'low', at: place(STOPS.broadband), from: JOURNEY.skin - 0.6, to: JOURNEY.end + 0.8 }
];
/** Names in `orbits`; they move with a satellite of each kind (`Orbiters.anchor`). */
export const ORBIT_MARKS: readonly Mark[] = [
	{ id: 'low', at: 'heights:low', from: THREE.whole - 0.6, to: THREE.marked },
	{ id: 'medium', at: 'heights:medium', from: THREE.whole - 0.2, to: THREE.marked },
	{ id: 'geostationary', at: 'heights:fixed', from: THREE.whole + 0.2, to: THREE.end + 0.8 }
];
