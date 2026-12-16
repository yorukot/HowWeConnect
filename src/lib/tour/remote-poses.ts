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
import { COAST_AT, lostAt, towerTop } from '../remote/towers';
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
	| 'sharing'
	| 'equipment'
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

/** The two satellites that can be looked at from close by, besides the places. */
export type Thing = PlaceId | 'high' | 'low';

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
		lens: (t: number) => number = () => 1
	): Rig =>
	(t, frame) =>
		standAt(thing, clock(t), take.at(t, frame), lens(t));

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

/** The same picture through a wider lens: nearer by as much as the view is wider. */
const through =
	(aim: Aim, lens: number) =>
	(frame: Frame): Shot => {
		const shot = frameShot(frame, aim);
		return { ...shot, dist: shot.dist * lens };
	};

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
	/** When the turning and the sinking of the camera begin and end, as shares of the flight. */
	readonly turn?: readonly [number, number];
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

/**
 * From one camera to another. Both may go on moving: the flight leaves the first one gently and
 * joins the second one gently, so that neither has to stop for it.
 */
export function fly(a: Rig, b: Rig, f: Flight): Course {
	const { way, rho = way === 'beam' ? 1.62 : 1.35, lift = 0, turn = [0, 1], round = false } = f;
	const progress = (t: number) => easeInOut((t - f.from) / (f.to - f.from));
	const between = (t: number, frame: Frame) => {
		const [A, B, e] = [a(t, frame), b(t, frame), progress(t)];
		_a.copy(A.at).multiplyScalar(EARTH_RADIUS + A.up);
		_b.copy(B.at).multiplyScalar(EARTH_RADIUS + B.up);
		const angle = Math.atan2(new Vector3().crossVectors(A.at, B.at).length(), A.at.dot(B.at));
		const apart = way === 'beam' ? _a.distanceTo(_b) : Math.hypot(angle * EARTH_RADIUS, A.up - B.up);
		const path = zoomPath(apart, A.dist, B.dist, e, rho);
		return { A, B, e, angle, path, left: apart > 1e-6 ? path.remaining / apart : 1 - e };
	};
	const rig = (t: number, frame: Frame): Stand => {
		if (t <= f.from) return a(t, frame);
		if (t >= f.to) return b(t, frame);
		const { A, B, e, angle, path, left } = between(t, frame);
		const q = smoothstep(turn[0], turn[1], e);
		const rest = {
			dist: path.dist,
			az: A.az + turned(A.az, B.az, round) * q,
			el: lerp(A.el, B.el, q) + lift * Math.sin(Math.PI * e) ** 2,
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
	aloft: { fly: [0.9, 10], beside: 17, window: 24.2, end: 24.8 },
	onboard: {
		inside: 4.6,
		message: 5.6,
		open: [7.2, 12.6],
		leave: 9.2,
		wide: 12.4,
		/** The signal at the access point, the server, the modem, the crown. */
		access: [12.6, 14.2],
		server: [16, 17.2],
		modem: [18.2, 19.4],
		climb: 21.1,
		crown: 23.2,
		end: 24.4
	},
	radome: { close: [0.3, 2.6], open: [3, 8.6], climb: [13.4, 18.6], end: 22.4 },
	towers: {
		close: [0.2, 2.4],
		fly: [0.9, 7.8],
		belly: 13.6,
		out: [16.8, 20.6],
		/** The flight to the coast and beyond it, many times faster than life. */
		fast: [19.6, 27.6],
		end: 31
	},
	relay: {
		fly: [0.5, 6],
		rise: [8, 11.6],
		signal: 13,
		follow: [13.6, 21.8],
		through: [21.6, 23.2],
		end: 27.4
	},
	gateway: {
		fly: [0.5, 8.4],
		site: [8.6, 11.2],
		land: [11.6, 15.8],
		/** The answer: back over land and through space, and then on board to the phone. */
		answer: [16.4, 22],
		device: [16.4, 22.4],
		delivered: 23.5,
		out: [23.8, 29.8],
		end: 31
	},
	distance: {
		near: [0.4, 5.4],
		orbits: 8,
		out: [11.4, 16.4],
		race: 17.6,
		dive: [28.4, 33.4],
		end: 35.2
	},
	sharing: { wide: [0.4, 4], flow: 2.8, end: 28 },
	equipment: {
		fly: [0.4, 6.4],
		flat: 9.4,
		openFlat: [8, 11.4],
		back: [14.8, 20],
		openSteered: [18.8, 22],
		end: 29
	},
	adrift: { let: [0.8, 4.4], sink: [3.2, 13], ship: [14.6, 21.6], terminal: 25.4, signal: 26.4, end: 30 },
	mountains: {
		rise: [0.4, 7.2],
		down: [7.8, 14.6],
		plateau: 18,
		cabin: 21.2,
		terminal: 24.4,
		house: [24.6, 26.6],
		inside: 28.4,
		end: 30
	},
	ice: { fly: [0.5, 9.4], plain: 10.4, station: 16, antenna: 19.6, end: 22.4 },
	together: { fly: [0.5, 8.6], links: 8, satellites: 10.4, gateways: 12.8, fibre: 15, cables: 17, end: 25.6 },
	lookup: { fly: [0.5, 6], scene: [3.4, 5.4], follow: [15.6, 24.4], swarm: [16.4, 24], end: 29 }
} as const;

/** How fast the last step shows the satellites. */
export const LAPSE = SCENE.lapse;
/** Seconds that the aircraft over land has flown when we meet it, shortly before another tower takes over. */
const MEET = 178;
/** And when nothing is in reach any more. */
const GONE = Math.ceil(lostAt()) + 48;

/** Seconds of flight that each step adds for the first aircraft, so that it never stands where it was. */
const flights = {
	aloft: (t: number) => ran(t, 1, BEATS.aloft.end - 0.2),
	onboard: (t: number) => ran(t, BEATS.onboard.wide - 2, BEATS.onboard.end - 0.2),
	radome: (t: number) => ran(t, 1, BEATS.radome.end - 0.2),
	relay: (t: number) => ran(t, BEATS.relay.fly[1] - 2, BEATS.relay.end - 0.2),
	sharing: (t: number) => ran(t, 1.4, BEATS.sharing.end - 0.2),
	equipment: (t: number) => ran(t, BEATS.equipment.back[1] - 2, BEATS.equipment.end - 0.2),
	adrift: (t: number) => ran(t, 1, BEATS.adrift.end - 0.2)
};
const until = (id: keyof typeof flights) => flights[id](BEATS[id].end);
const START = (() => {
	const onboard = SEAM.flown + until('aloft');
	const radome = onboard + until('onboard');
	const towers = radome + until('radome');
	const gateway = towers + until('relay');
	const equipment = gateway + until('sharing');
	const adrift = equipment + until('equipment');
	return { onboard, radome, towers, gateway, equipment, adrift, mountains: adrift + until('adrift') };
})();

/** Moments at which one aircraft is out of sight and the other one not there yet. */
export const CHANGES = {
	/** In the towers step, from the first aircraft to the one over land; in the relay step, back. */
	towers: (BEATS.towers.fly[0] + BEATS.towers.fly[1]) / 2,
	relay: (BEATS.relay.fly[0] + BEATS.relay.fly[1]) / 2
} as const;

/** The clock `flown` of every step. */
export const FLOWN: Record<RemoteStepId, (t: number) => number> = {
	aloft: (t) => SEAM.flown + flights.aloft(t),
	onboard: (t) => START.onboard + flights.onboard(t),
	radome: (t) => START.radome + flights.radome(t),
	towers(t) {
		if (t < CHANGES.towers) return START.towers;
		const { fast, end } = BEATS.towers;
		const real = MEET + ran(t, CHANGES.towers, end - 0.2);
		const rest = GONE - (MEET + ran(end, CHANGES.towers, end - 0.2));
		return real + rest * easeInOut((t - fast[0]) / (fast[1] - fast[0]));
	},
	relay: (t) => (t < CHANGES.relay ? GONE : START.towers + flights.relay(t)),
	gateway: () => START.gateway,
	distance: () => START.gateway,
	sharing: (t) => START.gateway + flights.sharing(t),
	equipment: (t) => START.equipment + flights.equipment(t),
	adrift: (t) => START.adrift + flights.adrift(t),
	mountains: () => START.mountains,
	ice: () => START.mountains,
	together: () => START.mountains,
	lookup: () => START.mountains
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
/** The second aircraft is left behind half way through the flight back to the first one. */
export const LEFT_BEHIND = (BEATS.equipment.back[0] + BEATS.equipment.back[1]) / 2;

export const ORBIT: Record<RemoteStepId, (t: number) => number> = {
	aloft: () => SCENE.race,
	onboard: () => SCENE.race,
	radome: () => SCENE.race,
	towers: () => SCENE.race,
	relay: () => SCENE.race,
	gateway: () => SCENE.race,
	distance: () => SCENE.race,
	sharing: () => SCENE.race,
	equipment: (t) =>
		t < LEFT_BEHIND ? SCENE.race + ran(t, BEATS.equipment.fly[1] - 2, LEFT_BEHIND) : liveFrom.mountains,
	adrift: () => liveFrom.mountains,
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
const PHONE = triple(aircabin.device.phone.at);
const ACCESS = triple(aircabin.places['access-point'][0]!);
const RACK = triple(aircabin.equipment.rack.at);

/** The phone seen from outside while the side of the aircraft is open. */
const PHONE_OUTSIDE: Aim = {
	points: around([-10.13, 0.46, 2.42], 0.42, 0.26, 0.3),
	az: 186,
	el: 27,
	tall: { points: around([-10.13, 0.46, 2.42], 0.36, 0.26, 0.3) }
};

const first = (id: keyof typeof FLOWN, shots: Take, lens?: (t: number) => number): Rig =>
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

/** What a passenger sees: the laptop and the phone on the table. */
const SEAT = { eye: [-10.52, 0.95, 1.93], at: [-10.09, 0.47, 2.5] } as const satisfies Record<string, Triple>;

const onboard = (() => {
	const b = BEATS.onboard;
	const WIDE = 0.6;
	const lens = track([
		[0.4, 1],
		[b.inside - 0.6, WIDE],
		[b.leave, WIDE],
		[b.wide, 1]
	]);
	const open: Aim = {
		points: [[-15.5, 2.6, 2.2], [-5, 3.3, 0.5], [-6, -1.5, 2], [-14.5, -0.3, 2.8], ACCESS, DEVICE],
		...from([-4.6, 6.9, 10.2], [-10.4, 0.25, 0.3])
	};
	const shots = take(b.end, [
		{ t: HOLD, show: WINDOW },
		// Through the window, and into the place of the passenger.
		{ t: 2.1, show: stationed([-10.215, 0.8, 2.98], [-10.15, 0.5, 2.3]), walk: true },
		{ t: 2.75, show: stationed([-10.222, 0.86, 2.6], [-10.06, 0.4, 2.3]), walk: true },
		{ t: 3.5, show: stationed([-10.3, 0.97, 2.22], [-10.02, 0.44, 2.4]), walk: true },
		{ t: b.inside, show: stationed(SEAT.eye, SEAT.at), walk: true },
		{ t: b.leave - 1.2, show: stationed([-10.5, 0.93, 1.96], SEAT.at), walk: true },
		// Out again through the open side.
		{ t: b.leave + 0.9, show: stationed([-10.5, 1.7, 5], [-9.7, 0.9, 1.9]), walk: true },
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
	return first('onboard', shots, lens);
})();

const radome = (() => {
	const b = BEATS.radome;
	return first(
		'radome',
		take(b.end, [
			{ t: HOLD, show: RADOME },
			{ t: b.open[0], show: { ...RADOME, far: 0.96 } },
			{ t: b.open[1] - 1.8, show: LAYERS },
			{ t: 12.6, show: { ...LAYERS, az: 126 } },
			{ t: 16, show: { points: crown(0.95, 0.85, 2.0, 0.6), az: 121, el: 14 } },
			{ t: 18.4, show: { points: crown(0.95, 0.85, 2.0, 0.6), az: 119, el: 14 } },
			{ t: b.end - 1.2, show: { ...LAYERS, az: 116 } },
			{ t: b.end, show: { ...LAYERS, az: 116 } }
		])
	);
})();

// ── 4: an aircraft over land ────────────────────────────────────────────────

/** The towers, the coast, and where the last tower is lost. */
function coast(frame: Frame): Stand {
	const points = [
		positionOf('overland', 0),
		towerTop(0),
		towerTop(2),
		positionOf('overland', COAST_AT),
		positionOf('overland', GONE)
	];
	return sightOf(frame, { points, az: 186, el: 56, far: frame.portrait ? 1.04 : 1.12 });
}

const towers = (() => {
	const b = BEATS.towers;
	const belly = triple(aircraft.antennas.find((a) => a.name === 'ground-fore')!.at);
	const below = take(b.end, [
		{ t: HOLD, show: { points: WHOLE, az: 124, el: -4, far: 1.5 } },
		{ t: b.fly[1] - 0.8, show: { points: WHOLE, az: 124, el: -4, far: 1.5 } },
		{ t: b.fly[1] + 3, show: { points: WHOLE, az: 136, el: -6, far: 1 } },
		{ t: b.belly, show: { points: around([belly[0], -3.06, 0], 0.62, 0.34, 0.2), az: 190, el: -5 } },
		{ t: b.end, show: { points: around([belly[0], -3.06, 0], 0.56, 0.3, 0.2), az: 197, el: -5 } }
	]);
	const arrive = fly(
		(_, frame) => radome(BEATS.radome.end, frame),
		onThing('overland', below, (t) => FLOWN.towers(Math.max(t, CHANGES.towers))),
		{ from: b.fly[0], to: b.fly[1], way: 'arc', lift: 46 }
	);
	return fly(arrive, (_, frame) => coast(frame), {
		from: b.out[0],
		to: b.out[1],
		way: 'arc',
		turn: [0.1, 0.9]
	});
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
/** Above the satellite with the Earth below it. */
const ABOVE: Aim = {
	points: ALL_SATELLITE,
	az: 222,
	el: 73,
	far: 1.25,
	tall: { far: 1.1 }
};

const relay = (() => {
	const b = BEATS.relay;
	const below = onThing(
		'first',
		take(b.end, [
			{ t: HOLD, show: { points: WHOLE, az: 214, el: -24, far: 1.6 } },
			{ t: b.fly[1] - 0.8, show: { points: WHOLE, az: 214, el: -24, far: 1.5 } },
			{ t: b.rise[0], show: { points: WHOLE, az: 222, el: -20, far: 1.1 } },
			{ t: b.rise[1], show: { points: crown(4, -0.5, 1.5, 2), az: 234, el: 12 } },
			{ t: b.signal, show: { points: crown(2.4, -0.2, 1.2, 1), az: 236, el: 12 } },
			{ t: b.end, show: { points: crown(2.4, -0.2, 1.2, 1), az: 236, el: 12 } }
		]),
		(t) => FLOWN.relay(Math.max(t, CHANGES.relay))
	);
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
	const arrive = fly((_, frame) => coast(frame), below, {
		from: b.fly[0],
		to: b.fly[1],
		way: 'arc',
		turn: [0.2, 1],
		lift: 20
	});
	return fly(arrive, above, { from: b.follow[0], to: b.follow[1], way: 'beam', lift: 52 });
})();

/** Gravel, dish and buildings of the ground station. */
export const SITE: readonly Triple[] = [
	[0, 10.6, 0],
	[-9, 0, 9],
	[25, 4.2, -20],
	[16, 4.2, -8]
];
/** Ends of the connection: satellite, aircraft, ground station, server, and the Earth between them. */
const WHOLE_FROM = { lat: 20, lon: -76 } as const;
export function wholeWay(frame: Frame): Stand {
	const at = geoToUnit(WHOLE_FROM.lat, WHOLE_FROM.lon);
	const stand = sightOf(frame, {
		points: [atSpot(HIGH), ...limb(at)],
		az: 180,
		el: 90,
		far: 1.04,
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
						[-5, 4, 5]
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
	const phone: Rig = (_, frame) => standAt('first', START.gateway, frameShot(frame, PHONE_OUTSIDE));
	const down = fly(sky, site, { from: b.fly[0], to: b.fly[1], way: 'beam', lift: 8, turn: [0.1, 0.95] });
	const over = fly(down, west, { from: b.land[0] - 0.4, to: b.land[1] - 0.6, way: 'arc' });
	const home = fly(over, phone, {
		from: b.device[0],
		to: b.device[1],
		way: 'arc',
		lift: 26,
		turn: [0.1, 0.95]
	});
	const out = fly(home, (_, frame) => wholeWay(frame), {
		from: b.out[0],
		to: b.out[1],
		way: 'arc',
		turn: [0.1, 0.9]
	});
	return { down, out };
})();

// ── 7 to 9: two connections, one cabin, two antennas ────────────────────────

/** Both aircraft above the Pacific, with the low satellite over one of them. */
function bothAircraft(frame: Frame): Stand {
	const [a, b] = [positionOf('first', START.gateway), positionOf('second', SCENE.race)];
	const low = satelliteAt(CONSTELLATION[lowOne(SCENE.race)]!, SCENE.race);
	return sightOf(frame, { points: [a, b, low, positionOf('gateway-low')], az: 200, el: 14, far: 1.3 });
}

const distance = (() => {
	const b = BEATS.distance;
	const whole: Rig = (_, frame) => wholeWay(frame);
	const phone: Rig = (_, frame) => standAt('first', START.gateway, frameShot(frame, PHONE_OUTSIDE));
	const near = fly(whole, (_, frame) => bothAircraft(frame), { from: b.near[0], to: b.near[1], way: 'arc' });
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

const sharing = (() => {
	const b = BEATS.sharing;
	return first(
		'sharing',
		take(b.end, [
			{ t: HOLD, show: PHONE_OUTSIDE },
			{ t: b.wide[1], show: NEIGHBOURS },
			// More and more of the cabin, as more and more of them go online.
			{ t: b.flow + 3.8, show: { ...NEIGHBOURS, far: 1.06 } },
			{ t: b.flow + 7.6, show: CABIN },
			{ t: b.end, show: { ...CABIN, az: 197, far: 0.97 } }
		])
	);
})();

/** The flat antenna comes apart on the crown of the second aircraft, the steered one on the first. */
export const FLAT: Aim = { points: crown(1.3, -0.15, 2.0, 0.62), az: 132, el: 20 };
const STEERED: Aim = { ...LAYERS, az: 130, el: 15 };

const equipment = (() => {
	const b = BEATS.equipment;
	const cabin: Rig = (t, frame) => sharing(BEATS.sharing.end, frame);
	const second = onThing(
		'second',
		take(b.end, [
			{ t: HOLD, show: { points: WHOLE, az: 150, el: 17, far: 1.5 } },
			{ t: b.fly[1] - 0.8, show: { points: WHOLE, az: 146, el: 16, far: 1.4 } },
			{ t: b.flat, show: FLAT },
			{ t: b.back[0], show: { ...FLAT, az: 124 } },
			{ t: b.end, show: { ...FLAT, az: 124 } }
		]),
		(t) => ORBIT.equipment(Math.min(t, LEFT_BEHIND - 1e-3))
	);
	const again = first(
		'equipment',
		take(b.end, [
			{ t: HOLD, show: { ...STEERED, far: 1.2 } },
			{ t: b.back[1] - 0.8, show: { ...STEERED, far: 1.15 } },
			{ t: b.openSteered[1] + 0.6, show: STEERED },
			{ t: b.end - 1, show: { ...STEERED, az: 120 } },
			{ t: b.end, show: { ...STEERED, az: 120 } }
		])
	);
	const there = fly(cabin, second, { from: b.fly[0], to: b.fly[1], way: 'arc', lift: 40, turn: [0.15, 0.9] });
	return fly(there, again, { from: b.back[0], to: b.back[1], way: 'arc', lift: 46 });
})();

// ── 10: down to the sea ─────────────────────────────────────────────────────

const ROOF = triple(ship.antennas.dish.at);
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
			{ t: HOLD, show: { ...STEERED, az: 120 } },
			{ t: b.let[0], show: { ...STEERED, az: 120 } },
			{ t: b.let[1], show: { points: WHOLE, az: 252, el: 12, far: 1.15 } },
			{ t: b.end, show: { points: WHOLE, az: 262, el: 9, far: 1.5 } }
		])
	);
	const aboard = onThing(
		'ship',
		take(b.end, [
			// Far away from it: one sees the sea, and then that something is there.
			{ t: HOLD, show: { points: HULL, az: 262, el: 2.1, far: 11 } },
			{ t: b.ship[0], show: { points: HULL, az: 250, el: 2.4, far: 9.5 } },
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
			{
				t: b.end,
				show: { points: around([ROOF[0] + 0.6, ROOF[1] - 0.4, ROOF[2] + 1], 3.1, 1.8, 2.4), az: 209, el: 12 }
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
			{ t: b.down[1] - 1.4, show: stationed([-8000, 11000, 18000], [1200, 100, -2400]) },
			{ t: b.down[1] + 1, show: stationed([-2400, 1900, 4100], [400, 120, -600]) },
			{ t: b.down[1] + 2.2, show: stationed([-760, 640, 1480], [180, 40, -300]) },
			{
				t: b.plateau,
				show: { points: [...HOUSE, [-40, 0, 20], [40, 25, -60]], ...scene(views.plateau), far: 1.9 }
			},
			{ t: b.cabin, show: { points: HOUSE, ...scene(views.cabin), far: 1.25 } },
			{
				t: b.terminal - 1.4,
				show: {
					points: around([TERMINAL[0], TERMINAL[1] - 0.2, TERMINAL[2]], 0.75, 0.5, 0.5),
					az: 208,
					el: 24
				}
			},
			{
				t: b.terminal,
				show: {
					points: around([TERMINAL[0], TERMINAL[1] - 0.2, TERMINAL[2]], 0.75, 0.5, 0.5),
					az: 202,
					el: 22
				}
			},
			{ t: b.inside, show: INDOORS },
			{ t: b.end, show: INDOORS }
		])
	);
	const up = fly(sailing, sky, { from: b.rise[0], to: b.rise[1], way: 'beam', lift: 14 });
	return [
		fly(up, land, { from: b.down[0], to: b.down[1], way: 'beam', lift: 0, turn: [0.1, 0.95] }),
		up
	] as const;
})();

const DISH = triple(ice.antennas.dish.axes);
export const LINE: readonly Triple[] = [
	[-5, 0, -58],
	[5, 12, 0],
	[5, 0, 58],
	[20, 7, -93]
];
const iceView = (name: string) => {
	const { direction } = ice.camera.views.find((v) => v.name === name)!;
	return from(triple(direction), [0, 0, 0]);
};

const iceRig = (() => {
	const b = BEATS.ice;
	const room: Rig = (_, frame) => mountains(BEATS.mountains.end, frame);
	const plain = onThing(
		'station',
		take(b.end, [
			{ t: HOLD, show: { points: LINE, az: 222, el: 34, far: 26 } },
			{ t: b.plain - 1.6, show: { points: LINE, az: 226, el: 30, far: 18 } },
			{ t: b.plain + 2.4, show: { points: LINE, az: 268, el: 11, far: 3.4 } },
			{ t: b.station, show: { points: LINE, az: 290, el: 8, far: 1.35 } },
			{
				t: b.antenna,
				show: { points: around([DISH[0], DISH[1] - 1.2, DISH[2]], 4.4, 3.6, 4), ...iceView('dish'), far: 1.1 }
			},
			{
				t: b.end - 0.6,
				show: {
					points: around([DISH[0], DISH[1] - 0.6, DISH[2]], 4.6, 4.2, 4),
					...iceView('dish'),
					far: 1.15
				}
			},
			{
				t: b.end,
				show: {
					points: around([DISH[0], DISH[1] - 0.6, DISH[2]], 4.6, 4.2, 4),
					...iceView('dish'),
					far: 1.15
				}
			}
		])
	);
	return fly(room, plain, { from: b.fly[0], to: b.fly[1], way: 'arc', lift: 44, turn: [0.1, 0.95] });
})();

// ── 13 and 14: all of it, and up ────────────────────────────────────────────

/** Above the eastern Pacific, from where all four places can be seen at once. */
const ALL_FROM = { lat: -5, lon: -143 } as const;
export function globeStand(
	frame: Frame,
	from: { lat: number; lon: number },
	fill: number,
	room: Room = roomBeside(frame)
): Stand {
	const at = geoToUnit(from.lat, from.lon);
	const free = Math.min((room.right - room.left) * frame.aspect, room.bottom - room.top);
	const dist = globeDistance(fill * free) - EARTH_RADIUS;
	return { at, up: 0, dist, az: 180, el: 90, ...inRoom(frame, room), lens: 1, deep: EARTH_RADIUS };
}
export const allPlaces = (frame: Frame): Stand => globeStand(frame, ALL_FROM, 0.74);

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
	const points = [SCENE.from + 20, 256, 296].flatMap((t) => [
		positionOf('second', t),
		...servedBy('second', t).map((i) => satelliteAt(CONSTELLATION[i]!, t))
	]);
	return sightOf(frame, { points, az: 214, el: 16, far: 1.12 });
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
	sharing,
	equipment,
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
