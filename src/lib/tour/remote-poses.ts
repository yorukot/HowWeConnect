/**
 * Cameras of "Beyond the reach of cables": one shot from the Pacific with its cables to the Earth
 * inside a constellation.
 *
 * Near a thing the camera belongs to it. A shot is given in the axes of the aircraft, the ship or
 * the house, as the cameras of the neighbourhood are (travel/camera.ts), and goes along with
 * whatever moves. Between two things it flies: over the ground along a great circle, or straight
 * along the way that a signal takes through space, at the same speed for the eye from a phone to
 * a satellite (`zoomPath`). Every camera is described by the place it looks at, so the horizon is
 * level wherever it stands.
 *
 * `BEATS` says when things happen, for the cameras here and for the states in remote.ts.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { EARTH_RADIUS } from '../physics/facts';
import aircabin from '../remote/layout/aircabin.json';
import aircraft from '../remote/layout/aircraft.json';
import ice from '../remote/layout/ice.json';
import mountain from '../remote/layout/mountain.json';
import ship from '../remote/layout/ship.json';
import space from '../remote/layout/space.json';
import { CONSTELLATION, satelliteAt, SCENE, servedBy } from '../remote/orbits';
import {
	atSpot,
	attitudeOf,
	bearingOf,
	frameOf,
	HIGH,
	isVehicle,
	type PlaceId,
	positionOf,
	SITES
} from '../remote/places';
import { SEAM, seamPose } from '../remote/seam';
import { COAST_AT, lostAt, REACH, towerFrame, TOWERS, towerTop } from '../remote/towers';
import {
	type Aim,
	around,
	frameShot,
	type Key,
	type Room,
	roomBeside,
	type Shot,
	Take
} from '../travel/camera';
import type { Triple } from '../travel/path';
import { DEG, easeInOut, geoToUnit, lerp, saturate, smoothstep, surfaceFrame, track } from '../world/math';
import { FOV_DEG, type Pose, zoomPath } from '../world/pose';
import { type Frame, globeDistance } from './frame';

const HALF_TAN = Math.tan((FOV_DEG / 2) * DEG);

export type RemoteStepId =
	| 'aloft'
	| 'onboard'
	| 'radome'
	| 'towers'
	| 'relay'
	| 'gateway'
	| 'distance'
	| 'adrift'
	| 'mountains'
	| 'ice'
	| 'together'
	| 'lookup';

// ── A camera over a place ───────────────────────────────────────────────────

/** A camera by the place it looks at, wherever that is between the sea and the satellites. */
export interface Stand {
	/** Direction from the middle of the Earth to that place, and its height above the surface. */
	at: Vector3;
	up: number;
	/** Metres from it. */
	dist: number;
	/** Compass bearing at which the camera stands, and degrees above the horizon there. */
	az: number;
	el: number;
	shiftX: number;
	shiftY: number;
	/** See `Pose.lens`: below 1 a wider view, for the narrow inside of an aircraft. */
	lens: number;
	/**
	 * Metres by which the point of interest lies behind the place. The camera is the same whatever
	 * it is; for views of the whole globe it makes the middle of the Earth what one turns around.
	 */
	deep: number;
}

/** A camera that may move, as a function of time. */
export type Rig = (t: number, frame: Frame) => Stand;

const POLE = new Vector3(0, 1, 0);

/** Axes of the camera. Unlike `lookFrom` this has an answer straight above a place, too. */
function axes(at: Vector3, azimuth: number, elevation: number) {
	const east = POLE.clone().cross(at).normalize();
	const north = at.clone().cross(east);
	const [ca, sa] = [Math.cos(azimuth * DEG), Math.sin(azimuth * DEG)];
	const [ce, se] = [Math.cos(elevation * DEG), Math.sin(elevation * DEG)];
	const right = north.clone().multiplyScalar(sa).addScaledVector(east, -ca);
	const back = north
		.multiplyScalar(ca * ce)
		.addScaledVector(east, sa * ce)
		.addScaledVector(at, se)
		.normalize();
	return { right, up: back.clone().cross(right), back };
}

export const triple = (p: readonly number[]): Triple => [p[0]!, p[1]!, p[2]!];

const _m = new Matrix4();
export function standPose(s: Stand): Pose {
	const { right, up, back } = axes(s.at, s.az, s.el);
	// Near the ground the place itself is what matters, also for what is clipped in front of it.
	const deep = s.deep * smoothstep(0.5 * EARTH_RADIUS, 1.5 * EARTH_RADIUS, s.dist);
	return {
		focus: s.at
			.clone()
			.multiplyScalar(EARTH_RADIUS + s.up)
			.addScaledVector(back, -deep),
		dist: s.dist + deep,
		quat: new Quaternion().setFromRotationMatrix(_m.makeBasis(right, up, back)),
		shiftX: s.shiftX,
		shiftY: s.shiftY,
		...(s.lens !== 1 && { lens: s.lens })
	};
}

/** Puts what a stand looks at somewhere else in space. */
function placed(p: Vector3, rest: Omit<Stand, 'at' | 'up'>): Stand {
	const r = p.length();
	return { at: p.clone().divideScalar(r), up: r - EARTH_RADIUS, ...rest };
}

/** A pose of the globe, whose focus is the middle of the Earth, as a stand. */
function overGlobe(pose: Pose): Stand {
	const at = new Vector3(0, 0, 1).applyQuaternion(pose.quat);
	const { east, north } = frameAt(at);
	const up = new Vector3(0, 1, 0).applyQuaternion(pose.quat);
	return {
		at,
		up: 0,
		dist: pose.dist - EARTH_RADIUS,
		az: (Math.atan2(up.dot(east), up.dot(north)) / DEG + 540) % 360,
		el: 90,
		shiftX: pose.shiftX,
		shiftY: pose.shiftY,
		lens: 1,
		deep: EARTH_RADIUS
	};
}
function frameAt(at: Vector3) {
	const east = POLE.clone().cross(at).normalize();
	return { east, north: at.clone().cross(east) };
}

// ── Cameras that belong to a thing ──────────────────────────────────────────

/** The two satellites and the tower that can be looked at from close by, besides the places. */
export type Thing = PlaceId | 'high' | 'low' | 'tower';

/** Index of the low satellite that is shown: it serves the second aircraft. */
const lowOne = (orbit: number) => servedBy('second', orbit)[0] ?? 0;

/**
 * Axes of a thing at a moment of its clock, and the compass bearing of its x axis. Those of places
 * and vehicles are those of places.ts; those of satellites x along the way, y away from the Earth.
 */
export function axesOf(thing: Thing, clock: number): { origin: Vector3; quat: Quaternion; bearing: number } {
	if (thing === 'high') {
		const { origin, quat } = surfaceFrame(HIGH.lat, HIGH.lon, EARTH_RADIUS + HIGH.up);
		return { origin, quat, bearing: 90 };
	}
	if (thing === 'low') {
		const satellite = CONSTELLATION[lowOne(clock)]!;
		const origin = satelliteAt(satellite, clock);
		const up = origin.clone().normalize();
		const ahead = satelliteAt(satellite, clock + 0.5).sub(satelliteAt(satellite, clock - 0.5));
		ahead.addScaledVector(up, -ahead.dot(up)).normalize();
		const right = new Vector3().crossVectors(ahead, up);
		const { east, north } = frameAt(up);
		return {
			origin,
			quat: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(ahead, up, right)),
			bearing: Math.atan2(ahead.dot(east), ahead.dot(north)) / DEG
		};
	}
	if (thing === 'tower') {
		const { origin, quat } = towerFrame(0);
		return { origin, quat, bearing: 90 };
	}
	if (isVehicle(thing)) return { ...attitudeOf(thing, clock), bearing: bearingOf(thing, clock) };
	const { origin, quat } = frameOf(thing);
	return { origin, quat, bearing: 90 };
}

/** A shot in the axes of a thing as a stand. Distances in a shot are those of the real camera. */
export function standAt(thing: Thing, clock: number, shot: Shot, lens = 1): Stand {
	const { origin, quat, bearing } = axesOf(thing, clock);
	const focus = new Vector3(...shot.focus).applyQuaternion(quat).add(origin);
	const { dist, az, el, shiftX, shiftY } = shot;
	return placed(focus, {
		dist: dist / lens,
		az: az + bearing - 90,
		el,
		shiftX,
		shiftY,
		lens,
		deep: 0
	});
}

/** A take in the axes of a thing that moves on its own clock. */
const onThing =
	(
		thing: Thing,
		take: Take,
		clock: (t: number) => number = () => 0,
		lens: (t: number, frame: Frame) => number = () => 1
	): Rig =>
	(t, frame) =>
		standAt(thing, clock(t), take.at(t, frame), lens(t, frame));

/** The bearing and the elevation at which somebody stands who looks from one point at another. */
export function from(eye: Triple, at: Triple): { az: number; el: number } {
	const [x, y, z] = [eye[0] - at[0], eye[1] - at[1], eye[2] - at[2]];
	return { az: (Math.atan2(x, -z) / DEG + 360) % 360, el: Math.atan2(y, Math.hypot(x, z)) / DEG };
}

/** The shot of a camera at a given point. What it looks at stands in the middle of the free room. */
const stationed =
	(eye: Triple, at: Triple, tall: { eye: Triple; at?: Triple } | null = null, turn = 0) =>
	(frame: Frame): Shot => {
		const [e, a] = frame.portrait && tall ? [tall.eye, tall.at ?? at] : [eye, at];
		const { az, el } = from(e, a);
		const { shiftX, shiftY } = inRoom(frame);
		return {
			focus: a,
			dist: Math.hypot(e[0] - a[0], e[1] - a[1], e[2] - a[2]),
			az: az + turn,
			el,
			shiftX,
			shiftY
		};
	};

/** The middle of the part of the window that the text leaves free. */
export function inRoom(frame: Frame, room: Room = roomBeside(frame)): { shiftX: number; shiftY: number } {
	return { shiftX: (room.left + room.right) / 2 - 0.5, shiftY: 0.5 - (room.top + room.bottom) / 2 };
}

// ── Cameras over the ground ─────────────────────────────────────────────────

interface Sight {
	/** Points in metres from the middle of the Earth that have to be inside the room. */
	points: readonly Vector3[];
	az: number;
	el: number;
	far?: number;
	/** What the camera looks at; the middle of the points, on the ground, if not given. */
	middle?: Vector3;
	room?: Room;
}

/** The nearest camera at the wanted angles that has all points inside the room. */
export function sightOf(
	frame: Frame,
	{ points, az, el, far = 1, middle, room = roomBeside(frame) }: Sight
): Stand {
	const sum = points.reduce((s, p) => s.add(p), new Vector3());
	const focus = middle ?? sum.normalize().multiplyScalar(EARTH_RADIUS);
	const at = focus.clone().normalize();
	const { right, up, back } = axes(at, az, el);
	const corners = points.map((p) => {
		const v = p.clone().sub(focus);
		return [v.dot(right), v.dot(up), v.dot(back)] as const;
	});
	const reach = (dist: number) => {
		let [l, r, b, t] = [Infinity, -Infinity, Infinity, -Infinity];
		for (const [x, y, z] of corners) {
			const depth = Math.max(dist - z, 1);
			const [u, v] = [x / depth / (2 * HALF_TAN * frame.aspect), y / depth / (2 * HALF_TAN)];
			[l, r, b, t] = [Math.min(l, u), Math.max(r, u), Math.min(b, v), Math.max(t, v)];
		}
		return { l, r, b, t };
	};
	let [near, wide] = [10, 1e9];
	for (let i = 0; i < 60; i++) {
		const dist = Math.sqrt(near * wide);
		const s = reach(dist);
		if (s.r - s.l <= room.right - room.left && s.t - s.b <= room.bottom - room.top) wide = dist;
		else near = dist;
	}
	const dist = wide * far;
	const s = reach(dist);
	return placed(focus, {
		dist,
		az,
		el,
		shiftX: (room.left + room.right) / 2 - 0.5 - (s.l + s.r) / 2,
		shiftY: 0.5 - (room.top + room.bottom) / 2 - (s.b + s.t) / 2,
		lens: 1,
		deep: 0
	});
}

/** Points all round the edge of the Earth as it is seen from above a place, for sights of all of it. */
function limb(at: Vector3, count = 12): Vector3[] {
	const { east, north } = frameAt(at);
	return Array.from({ length: count }, (_, i) => {
		const a = (i / count) * 2 * Math.PI;
		return new Vector3()
			.addScaledVector(east, Math.cos(a) * EARTH_RADIUS)
			.addScaledVector(north, Math.sin(a) * EARTH_RADIUS);
	});
}

// ── Flights ─────────────────────────────────────────────────────────────────

export interface Flight {
	readonly from: number;
	readonly to: number;
	/** Over the ground along a great circle, or straight, as a signal goes between a place and a satellite. */
	readonly way: 'arc' | 'beam';
	/** How far it rises on the way: a larger number is a higher and shorter flight. */
	readonly rho?: number;
	/** Degrees by which the camera looks further down in the middle of the way. */
	readonly lift?: number;
	/** When the turning and the sinking of the camera begin and end, as shares of the time. */
	readonly turn?: readonly [number, number];
	/** How much longer the flight stays where it is highest. */
	readonly linger?: number;
	/** Takes the long way round when the camera turns. */
	readonly round?: boolean;
}

const turned = (a: number, b: number, round: boolean) => {
	const short = ((((b - a) % 360) + 540) % 360) - 180;
	return round ? short - Math.sign(short || 1) * 360 : short;
};

const _a = new Vector3();
const _b = new Vector3();

/** How far a flight has come along its way: 0 at the beginning, 1 at the goal. */
export interface Course extends Rig {
	share(t: number, frame: Frame): number;
}

/** Share of a flight in which it gets going, and in which it comes to rest. */
const SOFT = 0.36;

/** Where on a path of `zoomPath` the camera is furthest away, as a share of it. */
function highest(separation: number, d0: number, d1: number, rho: number): number {
	if (separation < 1) return -1;
	const r2 = rho * rho;
	const common = (r2 * separation) ** 2;
	const start = -Math.asinh(((d1 - d0) * (d1 + d0) + common) / (2 * d0 * r2 * separation));
	const end = -Math.asinh(((d1 - d0) * (d1 + d0) - common) / (2 * d1 * r2 * separation));
	return -start / (end - start);
}

/**
 * Progress of a flight that takes more time where it is highest. There the globe turns below the
 * camera, and that is what one wants to see; the long way through the air tells nothing.
 */
function lingering(k: number, top: number, more: number, width = 0.07): number {
	if (k <= 0 || k >= 1 || top < 0.1 || top > 0.9) return saturate(k);
	const time = (e: number) => e + more * width * (Math.atan((e - top) / width) + Math.atan(top / width));
	const goal = k * time(1);
	let [low, high] = [0, 1];
	for (let i = 0; i < 48; i++) {
		const middle = (low + high) / 2;
		if (time(middle) < goal) low = middle;
		else high = middle;
	}
	return (low + high) / 2;
}

/**
 * From one camera to another. Both may go on moving: the flight leaves the first one gently and
 * joins the second one gently, so that neither has to stop for it.
 */
export function fly(a: Rig, b: Rig, f: Flight): Course {
	const { way, rho = way === 'beam' ? 1.62 : 1.35, lift = 0, turn = [0, 1], linger = 1, round = false } = f;
	const progress = (t: number) => ran((t - f.from) / (f.to - f.from), 0, 1, SOFT) / (1 - SOFT);
	const between = (t: number, frame: Frame) => {
		const [A, B] = [a(t, frame), b(t, frame)];
		_a.copy(A.at).multiplyScalar(EARTH_RADIUS + A.up);
		_b.copy(B.at).multiplyScalar(EARTH_RADIUS + B.up);
		const angle = Math.atan2(new Vector3().crossVectors(A.at, B.at).length(), A.at.dot(B.at));
		const apart = way === 'beam' ? _a.distanceTo(_b) : Math.hypot(angle * EARTH_RADIUS, A.up - B.up);
		const e = lingering(progress(t), highest(apart, A.dist, B.dist, rho), linger);
		const path = zoomPath(apart, A.dist, B.dist, e, rho);
		return { A, B, e, angle, path, left: apart > 1e-6 ? path.remaining / apart : 1 - e };
	};
	const rig = (t: number, frame: Frame): Stand => {
		if (t <= f.from) return a(t, frame);
		if (t >= f.to) return b(t, frame);
		const { A, B, e, angle, path, left } = between(t, frame);
		// The way is covered mostly in the middle of the time; turning is spread over all of it.
		const u = (t - f.from) / (f.to - f.from);
		const q = smoothstep(turn[0], turn[1], u);
		const rest = {
			dist: path.dist,
			az: A.az + turned(A.az, B.az, round) * q,
			el: lerp(A.el, B.el, q) + lift * Math.sin(Math.PI * u) ** 2,
			shiftX: lerp(A.shiftX, B.shiftX, e),
			shiftY: lerp(A.shiftY, B.shiftY, e),
			lens: Math.exp(lerp(Math.log(A.lens), Math.log(B.lens), e)),
			deep: lerp(A.deep, B.deep, e)
		};
		if (way === 'beam') return placed(_b.clone().addScaledVector(_a.clone().sub(_b), left), rest);
		const at =
			angle < 1e-9
				? B.at.clone()
				: A.at
						.clone()
						.multiplyScalar(Math.sin(angle * left))
						.addScaledVector(B.at, Math.sin(angle * (1 - left)))
						.normalize();
		return { at, up: lerp(B.up, A.up, left), ...rest };
	};
	return Object.assign(rig, {
		share: (t: number, frame: Frame) => (t <= f.from ? 0 : t >= f.to ? 1 : 1 - between(t, frame).left)
	});
}

// ── Time ────────────────────────────────────────────────────────────────────

/**
 * Seconds that a clock has run by a moment when it starts and stops gently. Nothing that flies may
 * jump ahead while one step hands over to the next, so every clock stands still there.
 */
export function ran(t: number, from: number, to: number, soft = 1.6): number {
	const ramp = (x: number) => {
		const s = saturate(x / soft);
		return soft * (s ** 3 - s ** 4 / 2) + Math.max(0, x - soft);
	};
	return ramp(t - from) - ramp(t - (to - soft));
}

/** When things happen, in seconds of each step. */
export const BEATS = {
	aloft: { fly: [0.9, 9], beside: 16.6, window: 24, end: 24.6 },
	onboard: {
		inside: 4.4,
		/** The phone is close, and the message goes off. */
		message: 5.8,
		open: [7, 12.8],
		leave: 9.4,
		wide: 12.6,
		/** The signal at the access point, the server, the modem, the crown. */
		access: [12.6, 14.2],
		server: [16, 17.2],
		modem: [18.2, 19.4],
		climb: 21.1,
		crown: 23.2,
		/** The fuselage is whole again before the next step begins. */
		close: [21.6, 23.9],
		end: 24.4
	},
	radome: { open: [1.6, 7.2], climb: [12, 17.2], end: 20.6 },
	towers: {
		close: [0.1, 1.9],
		/** Only skin fills the window, and the aircraft becomes the one over land. */
		cut: 3.2,
		belly: 4.5,
		/** Down along the link to the tower. */
		down: [5.4, 9.5],
		up: [12.4, 15.6],
		/** The flight from tower to tower and beyond the coast, many times faster than life. */
		fast: [13.9, 20.2],
		alone: [17.8, 22.7],
		end: 23.4
	},
	relay: {
		fly: [0.4, 4.9],
		/** There is nothing but the sky behind the aircraft, and it is the one over the Pacific again. */
		cut: 5.2,
		rise: [7.2, 9.4],
		signal: 9.8,
		follow: [11.8, 19.6],
		through: [19.4, 21],
		end: 25
	},
	gateway: {
		fly: [0.5, 7.6],
		site: [7.8, 10.2],
		land: [10.4, 14.6],
		/** The answer: back over land and through space, and then on board to the phone. */
		answer: [15.2, 20.2],
		device: [15.2, 20.8],
		delivered: 21.8,
		out: [22.8, 27.6],
		/** One light goes the whole way once more, from name to name. */
		again: [27.4, 30],
		end: 30.4
	},
	distance: {
		near: [0.4, 4.8],
		orbits: 7.8,
		race: 8.8,
		out: [12.4, 17],
		dive: [28, 32.2],
		end: 33.8
	},
	adrift: {
		/** From the phone back out of the cabin, and the fuselage closes behind. */
		out: [0.4, 4.2],
		close: [1.5, 3.8],
		sink: [4.4, 12],
		ship: [13.8, 21],
		terminal: 24.6,
		lift: [25, 27],
		signal: 27,
		end: 29.6
	},
	mountains: {
		rise: [0.4, 6.2],
		down: [6.6, 12.2],
		plateau: 13.8,
		cabin: 16,
		terminal: 20.8,
		house: [21, 22.8],
		inside: 24.4,
		end: 26
	},
	ice: { fly: [0.4, 9.4], plain: 9.8, station: 13.8, antenna: 17.8, end: 20.6 },
	together: {
		fly: [0.5, 7.6],
		links: 6.8,
		satellites: 8.2,
		cables: 9.6,
		fibre: 12.4,
		gateways: 12.4,
		end: 18.6
	},
	lookup: { fly: [0.5, 5.6], scene: [3.2, 5.2], follow: [14.8, 22.8], swarm: [15.6, 22.6], end: 26.6 }
} as const;

/** How fast the last step shows the satellites. */
export const LAPSE = SCENE.lapse;
/** Seconds that the aircraft over land has flown when we meet it, half an hour's drive from a tower. */
const MEET = 4;
/** And when nothing is in reach any more. */
const GONE = Math.ceil(lostAt()) + 64;

/** Seconds of flight that each step adds for the first aircraft, so that it never stands where it was. */
const flights = {
	aloft: (t: number) => ran(t, 1, BEATS.aloft.end - 0.2),
	onboard: (t: number) => ran(t, BEATS.onboard.wide - 2, BEATS.onboard.end - 0.2),
	radome: (t: number) => ran(t, 1, BEATS.radome.end - 0.2),
	relay: (t: number) => ran(t, BEATS.relay.fly[1] - 2, BEATS.relay.end - 0.2),
	adrift: (t: number) => ran(t, 1, BEATS.adrift.end - 0.2)
};
const until = (id: keyof typeof flights) => flights[id](BEATS[id].end);
const START = (() => {
	const onboard = SEAM.flown + until('aloft');
	const radome = onboard + until('onboard');
	const towers = radome + until('radome');
	const gateway = towers + until('relay');
	return { onboard, radome, towers, gateway, mountains: gateway + until('adrift') };
})();

/**
 * Moments at which one aircraft takes the place of another in the same picture. In the towers step
 * only the skin of the fuselage fills the window then; in the relay step there is only the sky
 * around it, seen from below.
 */
export const CHANGES = { towers: BEATS.towers.cut, relay: BEATS.relay.cut } as const;

/**
 * In the view of the whole Earth the first aircraft is farther west on its way than in its own scenes,
 * so that it does not stand where the ship is.
 */
const FARTHER_WEST = -9000;

/** The clock `flown` of every step. */
export const FLOWN: Record<RemoteStepId, (t: number) => number> = {
	aloft: (t) => SEAM.flown + flights.aloft(t),
	onboard: (t) => START.onboard + flights.onboard(t),
	radome: (t) => START.radome + flights.radome(t),
	towers(t) {
		if (t < CHANGES.towers) return START.towers;
		const { fast, end } = BEATS.towers;
		const real = MEET + ran(t, CHANGES.towers - 1, end - 0.2);
		const rest = GONE - (MEET + ran(end, CHANGES.towers - 1, end - 0.2));
		return real + rest * easeInOut((t - fast[0]) / (fast[1] - fast[0]));
	},
	relay: (t) => (t < CHANGES.relay ? GONE + ran(t, 0.4, 30) : START.towers + flights.relay(t)),
	gateway: () => START.gateway,
	distance: () => START.gateway,
	adrift: (t) => START.gateway + flights.adrift(t),
	mountains: () => START.mountains,
	ice: () => START.mountains,
	together: (t) => (t < BEATS.together.links - 2 ? START.mountains : FARTHER_WEST),
	lookup: () => FARTHER_WEST
};

/**
 * The clock `orbit` of every step. The second aircraft and the low satellites are only moved on
 * while nothing of them is seen; from the mountains on they move as fast as life, so that the
 * last step begins exactly where its scene does.
 */
const LIVE = ['mountains', 'ice', 'together'] as const;
const liveFrom = (() => {
	let left: number = SCENE.from;
	const starts = {} as Record<(typeof LIVE)[number], number>;
	for (const id of [...LIVE].reverse()) starts[id] = left -= ran(BEATS[id].end, 0.4, BEATS[id].end - 0.2);
	return starts;
})();
const live = (id: (typeof LIVE)[number]) => (t: number) => liveFrom[id] + ran(t, 0.4, BEATS[id].end - 0.2);
export const ORBIT: Record<RemoteStepId, (t: number) => number> = {
	aloft: () => SCENE.race,
	onboard: () => SCENE.race,
	radome: () => SCENE.race,
	towers: () => SCENE.race,
	relay: () => SCENE.race,
	gateway: () => SCENE.race,
	distance: () => SCENE.race,
	// The satellites of before have gone when it changes.
	adrift: (t) => (t < 1.2 ? SCENE.race : liveFrom.mountains),
	mountains: live('mountains'),
	ice: live('ice'),
	together: live('together'),
	lookup(t) {
		const { scene, end } = BEATS.lookup;
		return SCENE.from + LAPSE * ran(t, scene[0], end - 0.2, scene[1] - scene[0]);
	}
};

// ── What there is to see on the aircraft ────────────────────────────────────

const HOLD = 0.35;
/** Keys that rest at the beginning and at the end, so that steps meet exactly. */
function take(end: number, keys: readonly Key[]): Take {
	const [first, last] = [keys[0]!, keys.at(-1)!];
	return new Take([{ ...first, t: HOLD }, ...keys.slice(1), { ...last, t: end - HOLD, walk: false }]);
}

const HALF_SPAN = aircraft.span / 2;
/** Nose, tail, top of the fin, tips of the wings, engines. */
export const WHOLE: readonly Triple[] = [
	[32, -1, 0],
	[-32, 1.5, 0],
	[-30, 10.5, 0],
	[-12.2, 4.8, HALF_SPAN],
	[-12.2, 4.8, -HALF_SPAN],
	[9.2, -4, 10.1],
	[9.2, -4, -10.1]
];
const CROWN = triple(aircraft.radome.at);
const crown = (x: number, low: number, high: number, z: number): Triple[] => [
	...around([CROWN[0], CROWN[1] + (low + high) / 2, CROWN[2]], x, (high - low) / 2, z)
];

/** A window behind the wing, with those on both sides of it. */
export const WINDOW: Aim = { points: around([-10.21, 0.77, 2.94], 1.25, 0.62, 0.1), az: 190, el: 15 };
/** The radome closed, from in front and starboard, where the antenna comes apart best. */
const RADOME: Aim = { points: crown(1.5, -0.1, 0.7, 0.6), az: 132, el: 16 };
/** And with its layers one above the other. */
export const LAYERS: Aim = { points: crown(1.3, -0.15, 2.85, 0.62), az: 132, el: 13 };

const DEVICE: Triple = [-10.14, 0.42, 2.42];
const ACCESS = triple(aircabin.places['access-point'][0]!);
const RACK = triple(aircabin.equipment.rack.at);
/** Middle of the screen of the phone. */
const SCREEN: Triple = [-10.15, 0.37, 2.294];

/** The phone over the shoulder of its owner, through the open side of the aircraft. */
const PHONE: Aim = {
	points: around(SCREEN, 0.12, 0.02, 0.1),
	az: 250,
	el: 54,
	tall: { points: around(SCREEN, 0.11, 0.02, 0.07) }
};

const first = (id: keyof typeof FLOWN, shots: Take, lens?: (t: number, frame: Frame) => number): Rig =>
	onThing('first', shots, FLOWN[id], lens);

// ── 1 to 3: to the aircraft, into it, and to its antenna ────────────────────

const seam: Rig = (_, frame) => overGlobe(seamPose(frame));

const aloft = (() => {
	const { fly: way, beside, window, end } = BEATS.aloft;
	const beyond = take(end, [
		{ t: HOLD, show: { points: WHOLE, az: 236, el: 24, far: 12 } },
		{ t: way[1] - 1.2, show: { points: WHOLE, az: 234, el: 22, far: 6 } },
		{ t: way[1] + 3.4, show: { points: WHOLE, az: 218, el: 11, far: 1.25 } },
		{ t: beside, show: { points: WHOLE, az: 196, el: 4.5, far: 1.08 } },
		{ t: beside + 2, show: { points: WHOLE, az: 190, el: 4, far: 1.02 } },
		{ t: window, show: WINDOW },
		{ t: end, show: WINDOW }
	]);
	return fly(seam, first('aloft', beyond), { from: way[0], to: way[1], way: 'arc', turn: [0.25, 0.95] });
})();

/** What a passenger sees: the laptop and the phone on the table, and then the phone. */
const SEAT = { eye: [-10.58, 0.98, 2.0], at: [-10.07, 0.45, 2.42] } as const satisfies Record<string, Triple>;
const HAND = { eye: [-10.49, 0.83, 2.08], at: [-10.14, 0.385, 2.31] } as const satisfies Record<
	string,
	Triple
>;

const onboard = (() => {
	const b = BEATS.onboard;
	// On a tall screen the laptop only fits into a still wider view.
	const [wide, tall] = [0.6, 0.44].map((least) =>
		track([
			[0.4, 1],
			[b.inside - 0.6, least],
			[b.leave, least],
			[b.wide, 1]
		])
	);
	const open: Aim = {
		points: [[-15.5, 2.6, 2.2], [-5, 3.3, 0.5], [-6, -1.5, 2], [-14.5, -0.3, 2.8], ACCESS, DEVICE],
		...from([-4.6, 6.9, 10.2], [-10.4, 0.25, 0.3]),
		tall: { points: [[-12, 1.8, 2.2], [-5.6, 3.2, 0.5], [-6.2, -1.5, 2], ACCESS, DEVICE] }
	};
	const shots = take(b.end, [
		{ t: HOLD, show: WINDOW },
		// Through the window, and into the place of the passenger.
		{ t: 2.1, show: stationed([-10.215, 0.8, 2.98], [-10.15, 0.5, 2.3]), walk: true },
		{ t: 2.8, show: stationed([-10.225, 0.9, 2.62], [-10.03, 0.42, 2.34]), walk: true },
		{ t: 3.6, show: stationed([-10.36, 1.02, 2.24], [-10.04, 0.42, 2.37]), walk: true },
		{ t: b.inside, show: stationed(SEAT.eye, SEAT.at), walk: true },
		{ t: b.message, show: stationed(HAND.eye, HAND.at), walk: true },
		{ t: b.leave - 1.5, show: stationed(HAND.eye, HAND.at), walk: true },
		// Out again through the open side, looking back at the phone.
		{ t: b.leave - 0.1, show: stationed([-10.64, 1.25, 2.95], [-10.1, 0.42, 2.3]), walk: true },
		{ t: b.leave + 1.2, show: stationed([-10.4, 2.1, 5.2], [-9.95, 0.7, 2]), walk: true },
		{ t: b.wide, show: open },
		{ t: b.access[1], show: { ...open, far: 0.93 } },
		{
			t: b.server[0] + 0.2,
			show: {
				points: [...around([RACK[0], RACK[1] + 0.25, RACK[2] + 0.1], 0.9, 0.75, 0.35)],
				...from([-6.6, 2.4, 5.2], [-8.5, -0.95, 0.8])
			}
		},
		{
			t: b.modem[1],
			show: {
				points: [...around([RACK[0], RACK[1] + 0.25, RACK[2] + 0.1], 0.82, 0.68, 0.35)],
				...from([-6.62, 2.35, 5.2], [-8.5, -0.95, 0.8])
			}
		},
		// Along the cable, up the frame to the crown.
		{ t: b.climb, show: { points: around([-7.3, 1.75, 2], 0.8, 1.3, 0.5), az: 152, el: 22 } },
		{ t: b.crown, show: RADOME },
		{ t: b.end, show: RADOME }
	]);
	return first('onboard', shots, (t, frame) => (frame.portrait ? tall : wide)!(t));
})();

const radome = (() => {
	const b = BEATS.radome;
	return first(
		'radome',
		take(b.end, [
			{ t: HOLD, show: RADOME },
			{ t: b.open[0], show: { ...RADOME, far: 0.96 } },
			{ t: b.open[1] - 1.8, show: LAYERS },
			{ t: b.climb[0] - 0.6, show: { ...LAYERS, az: 128 } },
			{ t: b.climb[1] - 1.8, show: { points: crown(0.95, 0.85, 2.0, 0.6), az: 123, el: 14 } },
			{ t: b.climb[1] + 0.2, show: { points: crown(0.95, 0.85, 2.0, 0.6), az: 120, el: 14 } },
			{ t: b.end - 1.2, show: { ...LAYERS, az: 116 } },
			{ t: b.end, show: { ...LAYERS, az: 116 } }
		])
	);
})();

// ── 4: an aircraft over land ────────────────────────────────────────────────

/** Points all round a tower, where its reach ends. */
const reachOf = (i: number) =>
	Array.from({ length: 8 }, (_, k) => {
		const { origin, east, north } = towerFrame(i);
		const a = (k / 8) * 2 * Math.PI;
		return origin
			.clone()
			.addScaledVector(east, Math.cos(a) * REACH)
			.addScaledVector(north, Math.sin(a) * REACH)
			.setLength(EARTH_RADIUS);
	});

/** The towers with the reach of each, the coast, and where the last one is lost. A tall map has the sea above. */
const coast = (frame: Frame): Stand =>
	sightOf(frame, {
		points: [...TOWERS.flatMap((_, i) => reachOf(i)), positionOf('overland', GONE)],
		az: frame.portrait ? 112 : 186,
		el: frame.portrait ? 64 : 58,
		far: 1.02
	});
/** The aircraft alone over the sea, with the last tower behind it. */
const alone = (frame: Frame): Stand =>
	sightOf(frame, {
		points: [towerTop(2), positionOf('overland', COAST_AT), positionOf('overland', GONE + 500)],
		az: frame.portrait ? 112 : 186,
		el: frame.portrait ? 62 : 54,
		far: frame.portrait ? 1.3 : 1.3
	});

const BLADE = triple(aircraft.antennas.find((a) => a.name === 'ground-aft')!.at);
/** A camera on the port side, whose bearings count on from those of the roof without going all the way round. */
const toPort =
	(eye: Triple, at: Triple) =>
	(frame: Frame): Shot => {
		const shot = stationed(eye, at)(frame);
		return { ...shot, az: shot.az > 180 ? shot.az - 360 : shot.az };
	};
/** The panels of the tower against the sky, with the tower for phones behind it. */
const MAST: Aim = {
	points: around([0, 25.5, 0], 2.6, 8.5, 2.6),
	az: 140,
	el: 3,
	tall: { points: around([0, 26.5, 0], 2.2, 7.5, 2.2), az: 146, el: 5 }
};

const towers = (() => {
	const b = BEATS.towers;
	const shots = take(b.end, [
		{ t: HOLD, show: { ...LAYERS, az: 116 } },
		// Over the roof, down the port side behind the wing, and below the belly.
		{ t: 0.9, show: { ...LAYERS, az: 112 } },
		{ t: 1.9, show: toPort([-1.6, 6.6, -5.4], [-6.6, 2.7, -1.2]), walk: true },
		{ t: 2.65, show: toPort([-9.6, 2.6, -8.2], [-10.7, 0.3, -2.8]), walk: true },
		{ t: b.cut, show: toPort([-11.9, -1.75, -5.9], [-11.9, -1.15, -2.7]), walk: true },
		{ t: b.belly, show: toPort([-11.0, -2.7, -3.7], [BLADE[0], -3.08, 0]), walk: true },
		{ t: b.end, show: toPort([-10.9, -2.7, -3.6], [BLADE[0], -3.08, 0]), walk: true }
	]);
	/** One movement in the axes of the aircraft, although it is another one from the cut on. */
	const skin: Rig = (t, frame) =>
		standAt(t < CHANGES.towers ? 'first' : 'overland', FLOWN.towers(t), shots.at(t, frame));
	const mast: Rig = (_, frame) => standAt('tower', 0, frameShot(frame, MAST));
	const down = fly(skin, mast, {
		from: b.down[0],
		to: b.down[1],
		way: 'beam',
		lift: 34,
		rho: 1.4,
		turn: [0, 0.5]
	});
	const up = fly(down, (_, frame) => coast(frame), {
		from: b.up[0],
		to: b.up[1],
		way: 'arc',
		turn: [0, 0.8]
	});
	return fly(up, (_, frame) => alone(frame), { from: b.alone[0], to: b.alone[1], way: 'arc' });
})();

// ── 5 and 6: up to the satellite, and down to the ground ────────────────────

const BODY = space.geostationary;
const NEAR_SATELLITE: readonly Triple[] = around([0, -0.4, 0], BODY.size[0]! / 2, BODY.size[1]! / 2, 7);
export const ALL_SATELLITE: readonly Triple[] = around(
	[0, 0, 0],
	BODY.size[0]! / 2,
	BODY.size[1]! / 2,
	BODY.size[2]! / 2
);
/** Room further up than usual, so that what is far below stands above the buttons. */
const raised =
	(by: number) =>
	(frame: Frame): Room => {
		const { top, bottom, ...sides } = roomBeside(frame);
		return { ...sides, top: top - by, bottom: bottom - by };
	};
/** Above the satellite with the Earth below it: both ends of the connection are in the picture. */
const ABOVE: Aim = {
	points: ALL_SATELLITE,
	az: 222,
	el: 76,
	far: 1.25,
	room: raised(0.08),
	tall: { el: 78, far: 1.1, room: raised(0.1) }
};

const relay = (() => {
	const b = BEATS.relay;
	const shots = take(b.end, [
		{ t: HOLD, show: { points: WHOLE, az: 214, el: -24, far: 1.6 } },
		{ t: b.fly[1] - 0.8, show: { points: WHOLE, az: 214, el: -24, far: 1.5 } },
		{ t: b.rise[0], show: { points: WHOLE, az: 222, el: -20, far: 1.1 } },
		{ t: b.rise[1], show: { points: crown(4, -0.5, 1.5, 2), az: 234, el: 12 } },
		{ t: b.signal, show: { points: crown(2.4, -0.2, 1.2, 1), az: 236, el: 12 } },
		{ t: b.end, show: { points: crown(2.4, -0.2, 1.2, 1), az: 236, el: 12 } }
	]);
	const below: Rig = (t, frame) =>
		standAt(t < CHANGES.relay ? 'overland' : 'first', FLOWN.relay(t), shots.at(t, frame));
	const above = onThing(
		'high',
		take(b.end, [
			{ t: HOLD, show: { points: NEAR_SATELLITE, az: 218, el: -18, far: 1.4 } },
			{ t: b.follow[1] - 0.8, show: { points: NEAR_SATELLITE, az: 218, el: -18, far: 1.4 } },
			{ t: b.through[0] + 0.8, show: { points: NEAR_SATELLITE, az: 214, el: -14, far: 1.06 } },
			{ t: b.end - 0.8, show: ABOVE },
			{ t: b.end, show: ABOVE }
		])
	);
	const arrive = fly((_, frame) => alone(frame), below, {
		from: b.fly[0],
		to: b.fly[1],
		way: 'arc',
		turn: [0.2, 1],
		lift: 20
	});
	// Looking back at the Earth until the satellite is there, then from below it.
	return fly(arrive, above, {
		from: b.follow[0],
		to: b.follow[1],
		way: 'beam',
		lift: 56,
		turn: [0.4, 1]
	});
})();

/** Gravel, dish and buildings of the ground station. */
export const SITE: readonly Triple[] = [
	[0, 10.6, 0],
	[-9, 0, 9],
	[25, 4.2, -20],
	[16, 4.2, -8]
];
/** Ends of the connection: satellite, aircraft, ground station, server, and the Earth between them. */
const WHOLE_FROM = { lat: 20, lon: -88 } as const;
export function wholeWay(frame: Frame, room: Room = roomBeside(frame)): Stand {
	const at = geoToUnit(WHOLE_FROM.lat, WHOLE_FROM.lon);
	const stand = sightOf(frame, {
		points: [atSpot(HIGH), ...limb(at)],
		az: 180,
		el: 90,
		far: 1.04,
		middle: at.clone().multiplyScalar(EARTH_RADIUS),
		room
	});
	return { ...stand, deep: EARTH_RADIUS };
}

/**
 * The same connection almost from where the satellite stands: every station has its own place in the
 * picture, and the satellite floats beside an Earth that is large enough to see them on it.
 */
const CHAIN_FROM = { lat: 4.5, lon: -143.5 } as const;
function chain(frame: Frame): Stand {
	const at = geoToUnit(CHAIN_FROM.lat, CHAIN_FROM.lon);
	const ends = [
		atSpot(HIGH),
		positionOf('first', START.gateway),
		atSpot(SITES.gateway),
		atSpot(SITES.server)
	];
	const stand = sightOf(frame, {
		points: [...ends, ...limb(at)],
		az: 180,
		el: 90,
		far: 1.06,
		middle: at.clone().multiplyScalar(EARTH_RADIUS)
	});
	return { ...stand, deep: EARTH_RADIUS };
}

const gatewayFlights = (() => {
	const b = BEATS.gateway;
	const sky: Rig = (_, frame) => standAt('high', 0, frameShot(frame, ABOVE));
	const site = onThing(
		'gateway',
		take(b.end, [
			{ t: HOLD, show: { points: SITE, az: 219, el: 24, far: 1.5 } },
			{ t: b.fly[1] - 1, show: { points: SITE, az: 219, el: 24, far: 1.5 } },
			{
				t: b.site[0] + 1,
				show: {
					points: [
						[0, 11, 0],
						[0, 0, 0],
						[9, 2.8, -3],
						[-5, 4, 5],
						// The rim of the dish, whichever way it looks.
						...around([-1, 6.2, 1.2], 4, 4, 4)
					],
					az: 206,
					el: 12
				}
			},
			{ t: b.land[0], show: { points: SITE, az: 190, el: 19, far: 1.1 } },
			{ t: b.end, show: { points: SITE, az: 190, el: 19, far: 1.1 } }
		])
	);
	const west: Rig = (_, frame) =>
		sightOf(frame, {
			points: [atSpot(SITES.gateway), atSpot(SITES.server)],
			az: 196,
			el: 50,
			far: 1.5
		});
	const phone: Rig = (_, frame) => standAt('first', START.gateway, frameShot(frame, PHONE));
	const down = fly(sky, site, { from: b.fly[0], to: b.fly[1], way: 'beam', lift: 8, turn: [0.4, 1] });
	const over = fly(down, west, { from: b.land[0] - 0.4, to: b.land[1] - 0.6, way: 'arc' });
	const home = fly(over, phone, {
		from: b.device[0],
		to: b.device[1],
		way: 'arc',
		lift: 26,
		turn: [0.1, 0.95]
	});
	const out = fly(home, (_, frame) => chain(frame), {
		from: b.out[0],
		to: b.out[1],
		way: 'arc',
		turn: [0.1, 0.9]
	});
	return { down, out };
})();

// ── 7: two connections ──────────────────────────────────────────────────────

/** Both aircraft above the Pacific, with the low satellite over one of them. */
function bothAircraft(frame: Frame): Stand {
	const [a, b] = [positionOf('first', START.gateway), positionOf('second', SCENE.race)];
	const low = satelliteAt(CONSTELLATION[lowOne(SCENE.race)]!, SCENE.race);
	// The signal to the high satellite rises straight up beside the sentence. On a tall screen the sentence
	// is above, and the signal leaves the picture at its side.
	const beside = roomBeside(frame);
	const room = { ...beside, left: beside.left + (frame.portrait ? 0.1 : 0.05) };
	const points = [a, b, low, positionOf('gateway-low')];
	return sightOf(frame, { points, az: frame.portrait ? 190 : 225, el: 14, far: 1.02, room });
}

const distance = (() => {
	const b = BEATS.distance;
	const whole: Rig = (_, frame) => wholeWay(frame);
	const phone: Rig = (_, frame) => standAt('first', START.gateway, frameShot(frame, PHONE));
	const near = fly(
		(_, frame) => chain(frame),
		(_, frame) => bothAircraft(frame),
		{ from: b.near[0], to: b.near[1], way: 'arc' }
	);
	const out = fly(near, whole, { from: b.out[0], to: b.out[1], way: 'arc' });
	return fly(out, phone, { from: b.dive[0], to: b.dive[1], way: 'arc', turn: [0.1, 0.9] });
})();

/** From where all rows and the antenna above them are seen: high on the starboard side, where the wing hides nothing. */
export const CABIN: Aim = {
	points: [
		[-17.6, 0.6, -2.6],
		[-17.6, 0.2, 2.6],
		[4.6, 0.6, -2.6],
		[4.6, 0.2, 2.6],
		[CROWN[0], CROWN[1] + 0.6, 0]
	],
	az: 206,
	el: 44,
	tall: { az: 232, el: 46 }
};
/** The rows around the passenger whom we know, and the antenna above. */
const NEIGHBOURS: Aim = {
	points: [
		[-13, 0.5, -2.4],
		[-13, 0.1, 2.6],
		[-5, 0.1, 2.6],
		[CROWN[0], CROWN[1] + 0.6, 0]
	],
	az: 198,
	el: 36,
	tall: { az: 214 }
};

/** The flat antenna on the crown of the other aircraft. */
export const FLAT: Aim = { points: crown(1.3, -0.15, 2.0, 0.62), az: 132, el: 20 };
// ── 10: down to the sea ─────────────────────────────────────────────────────

const ROOF = triple(ship.antennas.dish.at);
/** Degrees by which the camera over the sea first looks past the ship. */
const AWAY = 46;
export const HULL: readonly Triple[] = [
	[-167, 12, 0],
	[167, 15, 0],
	[-80, 54, 0],
	[0, 0, 21]
];

const adrift = (() => {
	const b = BEATS.adrift;
	const leaving = first(
		'adrift',
		take(b.end, [
			{ t: HOLD, show: PHONE },
			{ t: 2, show: NEIGHBOURS },
			{ t: b.out[1], show: { points: WHOLE, az: 236, el: 14, far: 1.15 } },
			{ t: b.end, show: { points: WHOLE, az: 250, el: 10, far: 1.3 } }
		])
	);
	const distant: Aim = { points: HULL, az: 250, el: 2.4, far: 8 };
	/** From the same place, turned away from the ship: there is nothing but the sea. */
	const empty = (frame: Frame): Shot => {
		const shot = frameShot(frame, distant);
		const { focus, dist } = shot;
		const [az, el] = [(shot.az + AWAY) * DEG, shot.el * DEG];
		const was = shot.az * DEG;
		const out = dist * Math.cos(el);
		return {
			...shot,
			focus: [
				focus[0] + out * (Math.sin(was) - Math.sin(az)),
				focus[1],
				focus[2] - out * (Math.cos(was) - Math.cos(az))
			],
			az: shot.az + AWAY
		};
	};
	const aboard = onThing(
		'ship',
		take(b.end, [
			// Nothing but the sea at first, and then that something is there.
			{ t: HOLD, show: empty },
			{ t: b.sink[1] + 0.9, show: empty, walk: true },
			{ t: b.ship[0] + 1.4, show: distant, walk: true },
			{ t: b.ship[1], show: { points: HULL, az: 206, el: 11, far: 1.02 } },
			{
				t: b.terminal - 1.6,
				show: {
					points: [
						[-92, 22, 14],
						[-66, 22, 14],
						[-80, 54, 0]
					],
					az: 196,
					el: 14
				}
			},
			{
				t: b.terminal,
				show: { points: around([ROOF[0] + 0.6, ROOF[1] - 0.4, ROOF[2] + 1], 3, 1.7, 2.4), az: 205, el: 14 }
			},
			// The cover is lifted off, and what is below it is what one comes closer to.
			{
				t: b.end,
				show: { points: around([ROOF[0], ROOF[1] + 0.35, ROOF[2]], 1.5, 1.75, 1.5), az: 211, el: 10 }
			}
		]),
		FLOWN.adrift
	);
	return fly(leaving, aboard, { from: b.sink[0], to: b.sink[1], way: 'arc', rho: 1.1, turn: [0.2, 1] });
})();

// ── 11 and 12: a cabin, and a station ───────────────────────────────────────

const scene = ({ eye, target }: { eye: number[]; target: number[] }) => from(triple(eye), triple(target));
const ROUTER = triple(mountain.room.router.middle);
const LAPTOP = triple(mountain.room.laptop.at);
const TERMINAL = triple(mountain.terminal.at);
const ON_ITS_POLE = around([TERMINAL[0], TERMINAL[1] + 0.25, TERMINAL[2]], 0.9, 0.85, 0.5);
export const HOUSE: readonly Triple[] = [
	[-5.5, 0, 3.4],
	[5, 0, 3.4],
	[5, 8.2, 0],
	[-4, 6.6, 0]
];
/** The table with router and laptop behind the corner that opens. */
export const INDOORS: Aim = {
	points: [ROUTER, LAPTOP, ...around([3.45, 1.7, 1], 0.5, 0.36, 0.5)],
	...from([1.5, 2.45, 5.2], [3.35, 1.75, 0.9])
};

const [mountains, mountainsUp] = (() => {
	const b = BEATS.mountains;
	const { views } = mountain;
	const sailing: Rig = (_, frame) => adrift(BEATS.adrift.end, frame);
	const sky = onThing(
		'high',
		take(b.end, [
			{ t: HOLD, show: { points: ALL_SATELLITE, az: 200, el: 66, far: 1.5 } },
			{ t: b.rise[1], show: { points: ALL_SATELLITE, az: 200, el: 70, far: 1.35 } },
			{ t: b.down[0], show: { points: ALL_SATELLITE, az: 194, el: 74, far: 1.4 } },
			{ t: b.end, show: { points: ALL_SATELLITE, az: 190, el: 76, far: 1.5 } }
		])
	);
	const land = onThing(
		'home',
		take(b.end, [
			{ t: HOLD, show: stationed([-9000, 15000, 22000], [1500, 0, -3000]) },
			{ t: b.down[1] - 1, show: stationed([-8000, 9000, 18000], [1200, 100, -2400]) },
			{ t: b.down[1] + 0.4, show: stationed([-2400, 1500, 4100], [400, 160, -900]) },
			{ t: b.down[1] + 1, show: stationed([-760, 430, 1480], [180, 60, -400]) },
			// Past the slope without a stop, with the peaks behind it in the picture.
			{
				t: b.plateau,
				show: { points: [...HOUSE, [-30, 0, 20], [30, 25, -40]], ...scene(views.plateau), el: 8, far: 1.5 }
			},
			{ t: b.cabin, show: { points: HOUSE, ...scene(views.cabin), far: 1.25 } },
			{ t: b.terminal - 2.6, show: { points: HOUSE, ...scene(views.cabin), far: 1.18 } },
			// From below, so that there is nothing behind it but the mountains and the sky.
			{ t: b.terminal - 1.4, show: { points: ON_ITS_POLE, az: 198, el: -9 } },
			{ t: b.terminal, show: { points: ON_ITS_POLE, az: 190, el: -11 } },
			// Down past the gable to the window, and in where the corner opens.
			{ t: b.house[1] - 0.3, show: stationed([2.6, 3.5, 9.6], [2.9, 2.0, 1]), walk: true },
			{ t: b.inside, show: INDOORS, walk: true },
			{ t: b.end, show: INDOORS }
		])
	);
	const up = fly(sailing, sky, { from: b.rise[0], to: b.rise[1], way: 'beam', lift: 14, turn: [0, 0.6] });
	return [
		fly(up, land, { from: b.down[0], to: b.down[1], way: 'beam', lift: 0, turn: [0.45, 1] }),
		up
	] as const;
})();

const FLAT_TERMINAL = triple(ice.antennas.flat.at);
export const LINE: readonly Triple[] = [
	[-5, 0, -58],
	[5, 12, 0],
	[5, 0, 58],
	[20, 7, -93]
];
/** From where the small antenna on the roof is seen against the snow. */
const ON_ROOF = { az: 222, el: 16 } as const;

const iceRig = (() => {
	const b = BEATS.ice;
	const room: Rig = (_, frame) => mountains(BEATS.mountains.end, frame);
	const plain = onThing(
		'station',
		take(b.end, [
			{ t: HOLD, show: { points: LINE, az: 222, el: 32, far: 13 } },
			{ t: b.plain - 1.6, show: { points: LINE, az: 228, el: 27, far: 8 } },
			{ t: b.plain + 2.4, show: { points: LINE, az: 268, el: 10, far: 2.6 } },
			{ t: b.station, show: { points: LINE, az: 290, el: 8, far: 1.35 } },
			// Along the line of the station to the roof of its last module, with the great dome behind it.
			{ t: b.antenna, show: { points: around(FLAT_TERMINAL, 2, 1.2, 2.3), ...ON_ROOF } },
			{ t: b.end, show: { points: around(FLAT_TERMINAL, 1.8, 1.1, 2.1), ...ON_ROOF, az: ON_ROOF.az + 4 } }
		])
	);
	return fly(room, plain, {
		from: b.fly[0],
		to: b.fly[1],
		way: 'arc',
		lift: 44,
		turn: [0.1, 0.95],
		linger: 1.8
	});
})();

// ── 13 and 14: all of it, and up ────────────────────────────────────────────

/** Above the eastern Pacific, from where all four places can be seen at once. */
const ALL_FROM = { lat: -6, lon: -150 } as const;
export function globeStand(
	frame: Frame,
	from: { lat: number; lon: number },
	fill: number,
	room: Room = roomBeside(frame),
	lens = 1
): Stand {
	const at = geoToUnit(from.lat, from.lon);
	const free = Math.min((room.right - room.left) * frame.aspect, room.bottom - room.top);
	const dist = globeDistance((fill * free) / lens) / lens - EARTH_RADIUS;
	return { at, up: 0, dist, az: 180, el: 90, ...inRoom(frame, room), lens, deep: EARTH_RADIUS };
}
/**
 * All four places, and the high satellite that serves two of them above the edge of the Earth. From as
 * near as usual the camera would stand beside that satellite; so it stands farther away, with a longer lens.
 */
export const allPlaces = (frame: Frame, room?: Room): Stand => {
	const stand = globeStand(frame, ALL_FROM, 0.66, room, 2.1);
	return { ...stand, shiftY: stand.shiftY - (frame.portrait ? 0.02 : 0.06) };
};

const together = fly(
	(_, frame) => iceRig(BEATS.ice.end, frame),
	(_, frame) => allPlaces(frame),
	{
		from: BEATS.together.fly[0],
		to: BEATS.together.fly[1],
		way: 'arc',
		lift: 0,
		turn: [0.12, 0.8]
	}
);

/** The aircraft that a low satellite serves, with both satellites that do so in this scene. */
function handover(frame: Frame): Stand {
	// A tall screen is narrow: the satellite has to stay in it until the camera leaves.
	const times = [SCENE.from + 20, 256, 296, ...(frame.portrait ? [316] : [])];
	const points = times.flatMap((t) => [
		positionOf('second', t),
		...servedBy('second', t).map((i) => satelliteAt(CONSTELLATION[i]!, t))
	]);
	const az = frame.portrait ? 280 : 214;
	return sightOf(frame, { points, az, el: 16, far: frame.portrait ? 1.2 : 1.12 });
}
const CONSTELLATION_FROM = { lat: 24, lon: -128 } as const;

const lookup = (() => {
	const b = BEATS.lookup;
	const near = fly(
		(_, frame) => allPlaces(frame),
		(_, frame) => handover(frame),
		{
			from: b.fly[0],
			to: b.fly[1],
			way: 'arc',
			turn: [0.1, 0.95]
		}
	);
	return fly(near, (_, frame) => globeStand(frame, CONSTELLATION_FROM, 0.82), {
		from: b.follow[0],
		to: b.follow[1],
		way: 'arc',
		turn: [0.05, 0.9]
	});
})();

const RIGS: Record<RemoteStepId, Rig> = {
	aloft,
	onboard,
	radome,
	towers,
	relay,
	gateway: gatewayFlights.out,
	distance,
	adrift,
	mountains,
	ice: iceRig,
	together,
	lookup
};

export const remotePose = (id: RemoteStepId, t: number, frame: Frame): Pose => standPose(RIGS[id](t, frame));
export const remoteStand = (id: RemoteStepId, t: number, frame: Frame): Stand => RIGS[id](t, frame);

/** How far the camera has come along the way of the signal that it follows, from 0 to 1. */
export const FOLLOWED = {
	/** From the first aircraft up to its satellite. */
	relay: relay.share,
	/** From there down to the ground station. */
	gateway: gatewayFlights.down.share,
	/** From the ship up to the same satellite. */
	mountains: mountainsUp.share
} as const;
