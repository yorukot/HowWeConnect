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
import { MOONWARD, NORTH, ORIGIN } from '../world/layout';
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
	groundVelocityAt,
	GEO_ALTITUDE,
	GEO_RADIUS,
	type Orbit,
	orbitOf,
	synchronous
} from './orbit';
import type { Heights } from './state';

const HALF_TAN = Math.tan((FOV_DEG / 2) * DEG);

// ── The line ────────────────────────────────────────────────────────────────

const toMoon = MOONWARD.along;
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
	navigation: 17.3,
	go: 19.2,
	ring: 22.4,
	moon: 25,
	back: 28,
	skin: 30.8,
	end: 34
} as const;

/** Seconds of the step `orbits`. */
export const THREE = {
	out: 0,
	whole: 3.4,
	marked: 4.2,
	change: 5.4,
	still: 8.2,
	down: 8.4,
	/** The clock begins to come to rest: nothing may say that time runs when the picture stands still. */
	slow: 15,
	end: 17.2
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

/** Seconds that a clock has gone on if it sets out softly between two moments. */
function since(time: number, from: number, to: number): number {
	const x = saturate((time - from) / (to - from));
	// The integral of a smooth step, then a straight line.
	return (x ** 3 - x ** 4 / 2) * (to - from) + Math.max(0, time - to);
}
/** Simulated seconds since the moment of `heights`. The clock sets out while the camera moves back. */
export const orbitsTime = (time: number): number =>
	ORBITS_LAPSE * (since(time, 0.6, THREE.whole) - since(time, THREE.slow, THREE.end));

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
/**
 * Longitude above which the chosen geostationary satellite stays: the equator on Sumatra. From there
 * it is in front of the Earth, not at the edge of the ring, when the camera comes to rest.
 */
export const STANDS_OVER = { lat: 0, lon: 101 } as const;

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

/** Honolulu to Papeete, where it crosses the equator. */
const AIRCRAFT_BEARING = 167;
/**
 * Where the machines are and which way they fly. Each is on the line, at its height; a navigation
 * satellite turns around the line to the Earth so that its wings can face the Sun, see the actor.
 */
export const MACHINES = {
	aircraft: {
		origin: onLine(STOPS.aircraft),
		ahead: frameAtFoot.north
			.clone()
			.multiplyScalar(Math.cos(AIRCRAFT_BEARING * DEG))
			.addScaledVector(frameAtFoot.east, Math.sin(AIRCRAFT_BEARING * DEG))
	},
	station: {
		origin: onLine(STOPS.station),
		ahead: groundVelocityAt(orbitOf(STATION_ORBIT), 0, new Vector3()).normalize()
	},
	navigation: {
		origin: onLine(STOPS.navigation),
		ahead: groundVelocityAt(orbitOf(MEDIUM), 0, new Vector3()).normalize()
	}
} as const;

/** Bearing at which the camera stands and its height above the horizon, for each machine. */
const VIEW = {
	// From above: the globe is a polyhedron, and at this height its horizon would show the corners.
	aircraft: { az: 222, el: 22 },
	station: { az: 203, el: 21 },
	// The Earth fills the lower part of the picture.
	navigation: { az: 236, el: 72 },
	/** Seen from 20° north of the equator, west of the line: the ring is an ellipse, the line lies across. */
	whole: { az: 290, el: 0 }
} as const;

const aircraftView = (frame: Frame, t: number): Pose =>
	closeUp(
		frame,
		MACHINES.aircraft.origin,
		64,
		30,
		0.8 - 0.1 * t,
		VIEW.aircraft.az + 5 * t,
		VIEW.aircraft.el + t
	);
const stationView = (frame: Frame, t: number): Pose =>
	closeUp(frame, MACHINES.station.origin, 108, 76, 0.86 + 0.06 * t, VIEW.station.az + 7 * t, VIEW.station.el);
const navigationView = (frame: Frame, t: number): Pose =>
	closeUp(
		frame,
		MACHINES.navigation.origin,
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
	/**
	 * The way up the line: at a share of the time, what the camera looks at and how far away it is, as
	 * log10 of metres. The same ratio takes the same time, and each height that has a mark takes longer.
	 * The first and the last distance are those of the two views. Without it, the way of `blendPose`.
	 */
	readonly climb?: {
		readonly height: (x: number) => number;
		readonly away: readonly (readonly [number, number])[];
		/** Share of the turn. Without it the camera turns so that the edge of the Earth keeps its place. */
		readonly turn?: (x: number) => number;
	};
}
const L = Math.log10;
const ringAt = (JOURNEY.ring - JOURNEY.go) / (JOURNEY.moon - JOURNEY.go);
const LEGS: readonly Leg[] = [
	{
		from: JOURNEY.rise,
		to: JOURNEY.station,
		a: (f) => aircraftView(f, 1),
		b: (f) => stationView(f, 0),
		climb: {
			height: track([
				[0.16, L(STOPS.aircraft)],
				[0.62, L(STOPS.station)]
			]),
			away: [
				[0.32, 4.9],
				[0.56, 5.95]
			],
			turn: easeInOut
		}
	},
	{
		from: JOURNEY.leave,
		to: JOURNEY.navigation,
		a: (f) => stationView(f, 1),
		b: (f) => navigationView(f, 0),
		climb: {
			height: track([
				[0.2, L(STOPS.station)],
				[0.33, L(STOPS.broadband)],
				[0.46, L(STOPS.oneweb) - 0.05],
				[0.53, L(STOPS.oneweb) + 0.05],
				[0.72, L(STOPS.navigation)]
			]),
			away: [
				[0.28, 5.9],
				[0.46, 6.45],
				[0.61, 7.4]
			]
		}
	},
	{
		from: JOURNEY.go,
		to: JOURNEY.moon,
		a: (f) => navigationView(f, 1),
		b: moonView,
		climb: {
			height: track([
				[0.34, L(STOPS.navigation)],
				[ringAt, L(STOPS.geostationary * 0.9)],
				[1, L(MOON_DISTANCE / 2 - EARTH_RADIUS)]
			]),
			away: [
				[0.5, 7.85],
				[ringAt, 8.2]
			],
			// Only when the Earth has become small enough to stay in the picture.
			turn: (x) => smoothstep(0.36, 0.97, x)
		}
	},
	{ from: JOURNEY.back, to: JOURNEY.skin, a: moonView, b: (f) => skinView(f, 0) }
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

const _back = new Vector3();
const _eye = new Vector3();
/** Angle from the middle of the picture down to the edge of the Earth. */
function limb(pose: Pose): number {
	_back.set(0, 0, 1).applyQuaternion(pose.quat);
	_eye.copy(pose.focus).addScaledVector(_back, pose.dist);
	return _eye.angleTo(_back) - Math.asin(Math.min(1, EARTH_RADIUS / _eye.length()));
}
/** Turns a pose between two others until the edge of the Earth is where it should be at this moment. */
function hold(out: Pose, a: Pose, b: Pose, x: number): void {
	const wanted = lerp(limb(a), limb(b), smoothstep(0, 1, x));
	const off = (turn: number) => {
		out.quat.copy(a.quat).slerp(b.quat, turn);
		return limb(out) - wanted;
	};
	const [first, last] = [off(0), off(1)];
	// Nothing in between reaches it: the end that comes closer.
	if (first * last >= 0) {
		off(Math.abs(first) < Math.abs(last) ? 0 : 1);
		return;
	}
	let [low, high] = [0, 1];
	for (let i = 0; i < 24; i++) {
		const mid = (low + high) / 2;
		if (off(mid) * first > 0) low = mid;
		else high = mid;
	}
}
function onTheWay({ climb, ...leg }: Leg, frame: Frame, x: number): Pose {
	const [a, b] = [leg.a(frame), leg.b(frame)];
	if (!climb || x <= 0 || x >= 1) return blendPose(a, b, easeInOut(x), clonePose(a));
	const t = easeInOut(x);
	const out = clonePose(a);
	onLine(10 ** climb.height(x), out.focus);
	out.dist = 10 ** track([[0, L(a.dist)], ...climb.away, [1, L(b.dist)]])(x);
	out.shiftX = lerp(a.shiftX, b.shiftX, t);
	out.shiftY = lerp(a.shiftY, b.shiftY, t);
	if (climb.turn) out.quat.slerp(b.quat, climb.turn(x));
	else hold(out, a, b, x);
	return out;
}

/** The camera of the step `heights`. */
export function heightsView(frame: Frame, time: number): Pose {
	for (const { from, to, at } of HOLDS)
		if (time <= to && time >= from) return at(frame, (time - from) / (to - from));
	const leg = LEGS.find(({ from, to }) => time > from && time < to);
	if (leg) return onTheWay(leg, frame, (time - leg.from) / (leg.to - leg.from));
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

/** Local time at a share of the way from the station to the navigation satellite. */
const toNavigation = (x: number) => lerp(JOURNEY.leave, JOURNEY.navigation, x);
/** How far the line has been drawn; it runs a little ahead of the camera. */
const reached = track([
	// From the surface of the sea, while the camera still comes down; its end is at the aircraft first.
	[-3.2, 2.8],
	[-2.6, 3.6],
	[-1.9, L(STOPS.aircraft)],
	[lerp(JOURNEY.rise, JOURNEY.station, 0.14), L(STOPS.aircraft)],
	[lerp(JOURNEY.rise, JOURNEY.station, 0.56), L(STOPS.station)],
	[toNavigation(0.16), L(STOPS.station)],
	[toNavigation(0.29), L(STOPS.broadband)],
	[toNavigation(0.44), L(STOPS.oneweb)],
	[toNavigation(0.66), L(STOPS.navigation)],
	[lerp(JOURNEY.go, JOURNEY.moon, 0.24), L(STOPS.navigation)],
	[JOURNEY.ring - 0.5, L(STOPS.geostationary)],
	[JOURNEY.ring + 0.3, L(STOPS.geostationary * 1.04)],
	[JOURNEY.moon + 0.1, L(MOON_SURFACE)]
]);
const rise = (time: number, at: number, over = 0.8) => smoothstep(at, at + over, time);

/**
 * The state of the step `heights`. The line goes up once and stays. The low orbits come when the camera
 * is far enough above them to see them as circles. On the way back the wide ones go: around the Earth
 * alone they would be lines without an end, across everything that is said.
 */
export function heightsAt(time: number): Heights {
	const low = rise(time, toNavigation(0.46));
	const wide = 1 - rise(time, lerp(JOURNEY.back, JOURNEY.skin, 0.3));
	return {
		line: 1,
		reach: reached(time),
		station: low,
		low,
		medium: rise(time, JOURNEY.go + 1.2) * wide,
		ring: rise(time, lerp(JOURNEY.go, JOURNEY.ring, 0.55), 1.2) * wide,
		fixed: 0
	};
}

/**
 * The state of the step `orbits`. The wide orbits come while the camera moves back, as soon as they fit
 * into the picture. `fixed` first points out the satellite, then draws the line down.
 */
export function orbitsAt(time: number): Heights {
	const away = 1 - rise(time, THREE.out, 1);
	return {
		line: away,
		reach: L(MOON_SURFACE),
		station: away,
		low: 1,
		medium: rise(time, THREE.out + 1.3, 1.2),
		ring: rise(time, THREE.out + 1.7, 1.2),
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
/**
 * A point of a machine, in metres ahead, up and to the right of its middle: its name stands on top of
 * it while it is near, and on the mark of the line when it is too small to be seen.
 */
function on({ origin, ahead }: (typeof MACHINES)[keyof typeof MACHINES], x: number, y: number) {
	const p = origin.clone().addScaledVector(toMoon, y).addScaledVector(ahead, x);
	const r = p.length();
	return { lat: Math.asin(p.y / r) / DEG, lon: Math.atan2(-p.z, p.x) / DEG, up: r - EARTH_RADIUS };
}
/** Names on the line in `heights`, for `marks` of the step. */
export const HEIGHT_MARKS: readonly Mark[] = [
	{
		id: 'aircraft',
		at: on(MACHINES.aircraft, 8, 4),
		from: 0.7,
		to: lerp(JOURNEY.rise, JOURNEY.station, 0.6)
	},
	// On the ship that is docked on top.
	{
		id: 'station',
		at: on(MACHINES.station, -23.6, 8.2),
		from: JOURNEY.station - 1.6,
		to: toNavigation(0.3)
	},
	{ id: 'broadband', at: place(STOPS.broadband), from: toNavigation(0.28), to: toNavigation(0.46) },
	{ id: 'oneweb', at: place(STOPS.oneweb), from: toNavigation(0.46), to: toNavigation(0.62) },
	{
		id: 'navigation',
		at: on(MACHINES.navigation, 1.35, 1.7),
		from: toNavigation(0.66),
		to: JOURNEY.moon - 0.4
	},
	{ id: 'geostationary', at: place(STOPS.geostationary), from: JOURNEY.ring - 0.8, to: JOURNEY.back + 1 },
	{ id: 'moon', at: place(MOON_DISTANCE - EARTH_RADIUS), from: JOURNEY.moon - 0.1, to: JOURNEY.back + 1 },
	{ id: 'low', at: place(STOPS.broadband), from: JOURNEY.skin - 0.6, to: JOURNEY.end + 0.8 }
];
/**
 * Names in `orbits` (`Orbiters.anchor`): above the highest point of a low orbit, clear of the Earth, and
 * at a satellite of each other kind. The name of the one in front of the Earth hangs outside its ring.
 */
export const ORBIT_MARKS: readonly Mark[] = [
	{ id: 'low', at: 'heights:low', from: THREE.whole - 0.6, to: THREE.end + 0.8 },
	{ id: 'medium', at: 'heights:medium', from: THREE.whole - 0.2, to: THREE.end + 0.8 },
	{
		id: 'geostationary',
		at: 'heights:fixed',
		side: 'below',
		from: THREE.whole + 0.2,
		to: THREE.end + 0.8
	}
];
