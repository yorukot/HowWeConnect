/**
 * The geographic half of "How data travels": from space down to the neighbourhood, from the
 * exchange up over the city, along the line to the sea, and back into space.
 *
 * Everything here is a pure function of time and of the shape of the window. A camera is
 * described by the place on the ground that it looks at, so the horizon is level wherever it
 * stands, and a flight is a list of moves that may overlap: the next one sets off before the
 * last has stopped, and the sum of two smooth moves is smooth. Every move keeps the same
 * speed for the eye, however far the scale changes (`zoomPath`).
 *
 * `MAP_SCENES` holds the three scenes with the state of the maps that belongs to them. They
 * join: `city` begins at `HANDOVER`, each other one where the one before it ends.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { EARTH_RADIUS } from '../physics/facts';
import { type Room, roomBeside, type Shot } from '../travel/camera';
import type { Interconnect } from '../travel/interconnect';
import { QUARTER, QUARTER_LAT, QUARTER_LON } from '../travel/place';
import {
	geoToLocal,
	LOS_ANGELES,
	METRO,
	planeToLocal,
	SHORE,
	TAIPEI,
	type Web,
	WEB_STILL,
	WEB_ROUTES,
	webSignal
} from '../travel/topology';
import { clamp, DEG, geoToUnit, lerp, saturate, smoothstep, track } from '../world/math';
import { FOV_DEG, type Pose, zoomPath } from '../world/pose';
import { type Frame, globeDistance } from './frame';
import {
	behindTable,
	INTERCONNECT_S,
	INTERCONNECT_STOPS,
	interconnectAt,
	interconnectEnd,
	interconnectPose,
	interconnectSinks
} from './interconnect';
import type { Mark } from './step';

const HALF_TAN = Math.tan((FOV_DEG / 2) * DEG);

// ── A camera over a place ───────────────────────────────────────────────────

interface Stand {
	/** Direction from the middle of the Earth to the place in the middle of the picture. */
	at: Vector3;
	/** Metres from that place. */
	dist: number;
	/** Compass bearing at which the camera stands, and degrees above the horizon there. */
	az: number;
	el: number;
	shiftX: number;
	shiftY: number;
}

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

const _m = new Matrix4();
function standPose(s: Stand): Pose {
	const { right, up, back } = axes(s.at, s.az, s.el);
	return {
		focus: s.at.clone().multiplyScalar(EARTH_RADIUS),
		dist: s.dist,
		quat: new Quaternion().setFromRotationMatrix(_m.makeBasis(right, up, back)),
		shiftX: s.shiftX,
		shiftY: s.shiftY
	};
}

/** The same camera as a pose of the globe, whose focus is the middle of the Earth. */
function overGlobe(pose: Pose): Stand {
	const at = new Vector3(0, 0, 1).applyQuaternion(pose.quat);
	return { at, dist: pose.dist - EARTH_RADIUS, az: 180, el: 90, shiftX: pose.shiftX, shiftY: pose.shiftY };
}

// ── Framing ─────────────────────────────────────────────────────────────────

interface Aim {
	/** Points in metres of the neighbourhood that have to be inside the room. */
	points: readonly Vector3[];
	az: number;
	el: number;
	/** Distance in units of the one that fits. */
	far?: number;
	tall?: Partial<Omit<Aim, 'tall' | 'short'>>;
	short?: Partial<Omit<Aim, 'tall' | 'short'>>;
	room?: (frame: Frame) => Room;
}

const _p = new Vector3();
const toWorld = (p: Vector3) =>
	_p
		.copy(QUARTER.origin)
		.addScaledVector(QUARTER.east, p.x)
		.addScaledVector(QUARTER.up, p.y)
		.addScaledVector(QUARTER.north, -p.z);

/** The nearest camera at the wanted angles that has all points inside the room. */
function fit(frame: Frame, aim: Aim): Stand {
	const a: Aim = { ...aim, ...(frame.portrait ? aim.tall : frame.short ? aim.short : {}) };
	const room = (a.room ?? roomBeside)(frame);
	const world = a.points.map((p) => toWorld(p).clone());
	const at = world.reduce((sum, p) => sum.add(p), new Vector3()).normalize();
	const focus = at.clone().multiplyScalar(EARTH_RADIUS);
	const { right, up, back } = axes(at, a.az, a.el);
	const corners = world.map((p) => {
		p.sub(focus);
		return [p.dot(right), p.dot(up), p.dot(back)] as const;
	});
	const reach = (dist: number) => {
		let [l, r, b, t] = [Infinity, -Infinity, Infinity, -Infinity];
		for (const [x, y, z] of corners) {
			const depth = Math.max(dist - z, 1);
			const u = x / depth / (2 * HALF_TAN * frame.aspect);
			const v = y / depth / (2 * HALF_TAN);
			[l, r, b, t] = [Math.min(l, u), Math.max(r, u), Math.min(b, v), Math.max(t, v)];
		}
		return { l, r, b, t };
	};
	let [near, wide] = [10, 1e8];
	for (let i = 0; i < 60; i++) {
		const dist = Math.sqrt(near * wide);
		const s = reach(dist);
		if (s.r - s.l <= room.right - room.left && s.t - s.b <= room.bottom - room.top) wide = dist;
		else near = dist;
	}
	const dist = wide * (a.far ?? 1);
	const s = reach(dist);
	return {
		at,
		dist,
		az: a.az,
		el: a.el,
		shiftX: (room.left + room.right) / 2 - 0.5 - (s.l + s.r) / 2,
		shiftY: 0.5 - (room.top + room.bottom) / 2 - (s.b + s.t) / 2
	};
}

// ── Flights ─────────────────────────────────────────────────────────────────

/** Gets up to speed, keeps it, and slows down again; `soft` is the share of each end. */
export function glide(t: number, soft = 0.36): number {
	const half = (x: number) => {
		const u = x / soft;
		return x < soft ? soft * (u * u * u - (u * u * u * u) / 2) : x - soft / 2;
	};
	const x = saturate(t);
	return x < 0.5 ? half(x) / (1 - soft) : 1 - half(1 - x) / (1 - soft);
}

interface Move {
	from: number;
	to: number;
	stand: (frame: Frame) => Stand;
}

/** One after the other from `start`; a move may begin before the one before it has ended. */
function fly(start: Stand, moves: readonly { from: number; to: number; stand: Stand }[], t: number): Stand {
	const out: Stand = { ...start, at: start.at.clone() };
	let a = start;
	for (const { from, to, stand: b } of moves) {
		const k = glide((t - from) / (to - from));
		if (k > 0) {
			const angle = 2 * Math.asin(clamp(a.at.distanceTo(b.at) / 2, 0, 1));
			const path = zoomPath(angle * EARTH_RADIUS, a.dist, b.dist, k);
			// Along the ground, as a great circle.
			const left = angle > 1e-9 ? path.remaining / EARTH_RADIUS / angle : 0;
			const here =
				angle > 1e-9
					? a.at
							.clone()
							.multiplyScalar(Math.sin(left * angle) / Math.sin(angle))
							.addScaledVector(b.at, Math.sin((1 - left) * angle) / Math.sin(angle))
					: b.at.clone();
			out.at.add(here).sub(a.at);
			out.dist *= path.dist / a.dist;
			out.az += (b.az - a.az) * k;
			out.el += (b.el - a.el) * k;
			out.shiftX += (b.shiftX - a.shiftX) * k;
			out.shiftY += (b.shiftY - a.shiftY) * k;
		}
		a = b;
	}
	out.at.normalize();
	return out;
}

class Flight {
	readonly #start: (frame: Frame) => Stand;
	readonly #moves: readonly Move[];
	readonly #made = new Map<string, { start: Stand; moves: { from: number; to: number; stand: Stand }[] }>();

	constructor(start: (frame: Frame) => Stand, moves: readonly Move[]) {
		this.#start = start;
		this.#moves = moves;
	}

	at(t: number, frame: Frame): Pose {
		const name = `${frame.width}x${frame.height}`;
		let made = this.#made.get(name);
		if (!made) {
			if (this.#made.size > 8) this.#made.clear();
			made = {
				start: this.#start(frame),
				moves: this.#moves.map(({ from, to, stand }) => ({ from, to, stand: stand(frame) }))
			};
			this.#made.set(name, made);
		}
		return standPose(fly(made.start, made.moves, t));
	}
}

// ── Down to the neighbourhood ───────────────────────────────────────────────

/** Where the maps and the neighbourhood hand over to each other, in both directions. */
export const HANDOVER: Shot = { focus: [0, 0, 0], dist: 650, az: 150, el: 38, shiftX: 0, shiftY: 0 };
const JOINT: Stand = { ...HANDOVER, at: QUARTER.up.clone() };

/** Seconds that the descent needs to be followed with ease. */
export const DESCENT_S = 6;

/**
 * From a pose of the globe down to `HANDOVER`, with north at the top until the streets can
 * be seen. The camera leans back only when there is something to see from the side.
 * @param t seconds, of `seconds`
 */
export function descentPose(t: number, from: Pose, seconds = DESCENT_S): Pose {
	const start = overGlobe(from);
	const s = fly(start, [{ from: 0, to: seconds, stand: JOINT }], t);
	const scale = Math.log10(s.dist);
	s.el = lerp(90, HANDOVER.el, smoothstep(5.9, 2.85, scale));
	s.az = lerp(180, HANDOVER.az, smoothstep(4.7, 2.85, scale));
	return t >= seconds ? standPose(JOINT) : standPose(s);
}

// ── What there is to see ────────────────────────────────────────────────────

const CITY_POINTS = METRO.flatMap(({ course }) =>
	[course[0]!, course.at(-1)!].map((p) => planeToLocal(...p))
);

/** Where it can be said of the whole network that it is not a real one. */
const BELOW_THE_NETWORK = { lat: 24.925, lon: 121.47 };

const CITY: Aim = { points: CITY_POINTS, az: 160, el: 52, tall: { az: 168, el: 58 } };

const see = (aim: Aim) => (frame: Frame) => fit(frame, aim);

/** The north of the island: the line from the city to the sea, with the open ocean beside it. */
const TO_THE_SEA: Aim = {
	points: [
		...[0, 0.35, 0.7, 1].map((k) => WEB_ROUTES.coast.point(k * WEB_ROUTES.coast.length)),
		geoToLocal(25.3, 121.54),
		geoToLocal(24.72, 121.8),
		geoToLocal(24.95, 122.12)
	],
	az: 184,
	el: 60,
	tall: { el: 66 }
};

/** Both coasts of the North Pacific: Taipei and Los Angeles are equally far from the middle. */
const PACIFIC = (frame: Frame): Stand => {
	const room = roomBeside(frame);
	// The whole globe inside the room, or on a tall screen as wide as the room.
	const wide = (room.right - room.left) * frame.aspect;
	const high = frame.portrait ? Infinity : 0.86;
	const fraction = Math.min(wide * 1.06, high, 0.92);
	const middle = (room.top + (frame.portrait ? 0.9 : 1)) / 2;
	return {
		at: geoToUnit(34, 181),
		dist: globeDistance(fraction) - EARTH_RADIUS,
		az: 180,
		el: 90,
		shiftX: (room.left + room.right) / 2 - 0.5,
		shiftY: frame.portrait ? 0.5 - middle : 0
	};
};

// ── The scenes ──────────────────────────────────────────────────────────────

export type MapSceneId = 'city' | 'internet' | 'coast';

/** A place with its name, and when the name stands there. */
export type MapMark = Mark & {
	id: 'taiwan' | 'taipei' | 'coast' | 'los-angeles' | 'illustrative-network';
};

/** The whole of a map, inside another part of the window than the one beside the sentences. */
export function mapPose(id: 'city' | 'coast', frame: Frame, room: Room): Pose {
	const aim = id === 'city' ? CITY : TO_THE_SEA;
	return standPose(fit(frame, { ...aim, room: () => room }));
}

export interface MapScene {
	readonly duration: number;
	/** Moments at which a sentence belongs to what is on screen. */
	readonly cues: readonly (readonly [number, number])[];
	/** Moments to show when motion is reduced. */
	readonly stops: readonly number[];
	readonly marks: readonly MapMark[];
	compose(t: number, frame: Frame): { pose: Pose; web: Web; interconnect?: Interconnect };
}

const ramp = (t: number, from: number, to: number) => smoothstep(from, to, t);

const CITY_S = 6;
const cityFlight = new Flight(() => JOINT, [{ from: 0.1, to: 4.6, stand: see(CITY) }]);
const homewards = track([
	[0, 0.02],
	[1.4, 0.12],
	[5, 1]
]);

const COAST_S = 11.4;
/** When Los Angeles comes over the horizon. */
const OVERSEAS = 7.5;
const coastFlight = new Flight(interconnectEnd, [
	{ from: 0.4, to: 4.2, stand: see(TO_THE_SEA) },
	{ from: 4.4, to: 8.2, stand: PACIFIC }
]);
/** The line grows from the city to the coast, and the signal is at its head. */
const seawards = track([
	[1.5, 0],
	[2.2, 0.14],
	[3.6, 0.86],
	[4.1, 1]
]);

export const MAP_SCENES: Record<MapSceneId, MapScene> = {
	/** From above the exchange until the lines have reached the last district. */
	city: {
		duration: CITY_S,
		cues: [],
		stops: [CITY_S],
		marks: [
			{ id: 'taipei', at: TAIPEI, flat: 'plain', from: 3.4, to: CITY_S + 9 },
			{ id: 'illustrative-network', at: BELOW_THE_NETWORK, flat: 'plain', from: 4.2, to: CITY_S + 9 }
		],
		compose: (t, frame) => ({
			pose: cityFlight.at(t, frame),
			web: {
				...WEB_STILL,
				presence: 1,
				land: lerp(1, 0.6, ramp(t, 2.4, 4.8)),
				metro: ramp(t, 0.3, CITY_S - 0.4) ** 1.4,
				signals: [
					webSignal('home', homewards(t), ramp(t, 0.1, 0.7) * (1 - ramp(t, 5.2, 5.9)), 0.5),
					webSignal()
				]
			}
		})
	},
	/** The networks rise above the map as a diagram, see `interconnect.ts`. */
	internet: {
		duration: INTERCONNECT_S,
		cues: [],
		stops: INTERCONNECT_STOPS,
		marks: [],
		compose: (t, frame) => ({
			pose: interconnectPose(t, frame, (f) => cityFlight.at(CITY_S, f)),
			web: { ...WEB_STILL, presence: behindTable(t), land: 0.6, metro: 1 },
			interconnect: interconnectAt(t)
		})
	},
	/** The table goes, the line runs to the sea, and the camera rises until both shores are seen. */
	coast: {
		duration: COAST_S,
		cues: [
			[0.3, 5],
			[OVERSEAS + 0.1, OVERSEAS + 3.2],
			[OVERSEAS + 3.4, COAST_S]
		],
		stops: [4.6, OVERSEAS + 3.1, COAST_S],
		marks: [
			{ id: 'coast', at: SHORE, from: 4, to: 5.8 },
			{ id: 'los-angeles', at: LOS_ANGELES, from: OVERSEAS, to: COAST_S + 9 },
			{ id: 'taipei', at: TAIPEI, from: 2.2, to: COAST_S + 9 }
		],
		compose: (t, frame) => {
			const interconnect = interconnectSinks(t);
			const along = seawards(t);
			return {
				pose: coastFlight.at(t, frame),
				interconnect,
				web: {
					...WEB_STILL,
					// Nothing is drawn under the paper before it lifts.
					presence: interconnect.quiet < 1 ? 1 : 0,
					backbone: along,
					places: ramp(t, 1.4, 2.4),
					signals: [webSignal('coast', along, ramp(t, 1.5, 1.9) * (1 - ramp(t, 4.2, 5)), 0.6), webSignal()]
				}
			};
		}
	}
};

/** Degrees from the neighbourhood to the middle of a view, for tests and for the curious. */
export const awayFromQuarter = (pose: Pose): number =>
	pose.focus.angleTo(geoToUnit(QUARTER_LAT, QUARTER_LON)) / DEG;
