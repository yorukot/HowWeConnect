/**
 * The geographic half of "How data travels": from space down to the neighbourhood, from the
 * exchange up over the city and the island, along the land to the sea, and back into space.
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
import { QUARTER, QUARTER_LAT, QUARTER_LON } from '../travel/place';
import {
	geoToLocal,
	METRO,
	node,
	NODES,
	planeToLocal,
	PORTS,
	SHORE,
	type Web,
	WEB_STILL,
	type WebAnchorId,
	webSignal
} from '../travel/topology';
import { clamp, DEG, geoToUnit, lerp, saturate, smoothstep, track } from '../world/math';
import { FOV_DEG, type Pose, zoomPath } from '../world/pose';
import { type Frame, globeDistance } from './frame';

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

const place = (id: string) => node(id).place;
const CITY_POINTS = METRO.flatMap((l) => {
	const { at } = l.course;
	return [planeToLocal(...at[0]!), planeToLocal(...at.at(-1)!)];
});
/** The four ends of the island, and every mark of the diagram. */
const ISLAND_POINTS = [
	geoToLocal(25.3, 121.54),
	geoToLocal(21.9, 120.86),
	geoToLocal(25.01, 122.0),
	geoToLocal(23.1, 120.04),
	...NODES.map((n) => n.place)
];
const taipei = NODES.filter((n) => n.city === 'Taipei').map((n) => n.place);
/** Two networks meet over Taichung; it stands in the middle, with the country around it. */
const PAIR_POINTS = [
	...['a-txg-core', 'b-txg-core', 'a-tao-aggregation', 'b-hsc-aggregation'].map(place),
	geoToLocal(23.62, 120.62)
];
const RING_POINTS = [...taipei, ...PORTS.map((p) => p.at), geoToLocal(24.86, 121.6)];
const WAYS_POINTS = [
	...['a-txg-core', 'b-txg-core', 'a-tao-aggregation', 'b-tao-access'].map(place),
	...taipei
];

const CITY: Aim = { points: CITY_POINTS, az: 160, el: 52, tall: { az: 168, el: 58 } };
const ISLAND: Aim = {
	points: ISLAND_POINTS,
	az: 138,
	el: 42,
	tall: { az: 163, el: 47 },
	short: { az: 124, el: 46 }
};
const PAIR: Aim = { points: PAIR_POINTS, az: 148, el: 40, tall: { az: 158, el: 46 } };
const RING: Aim = { points: RING_POINTS, az: 146, el: 44, far: 1.35, tall: { az: 156, el: 50, far: 1.15 } };
const WAYS: Aim = { points: WAYS_POINTS, az: 152, el: 46, far: 1.04, tall: { az: 160, el: 50 } };
const WHOLE: Aim = {
	points: ISLAND_POINTS,
	az: 130,
	el: 38,
	tall: { az: 158, el: 44 },
	short: { az: 118, el: 42 }
};

const see = (aim: Aim) => (frame: Frame) => fit(frame, aim);

/** High over the shore, looking north along it: hills and beach on the left, the sea on the right. */
const SHORE_HIGH = (frame: Frame): Stand => ({
	at: geoToUnit(SHORE.lat + 0.002, SHORE.lon + 0.001),
	dist: 2500,
	az: 206,
	el: 21,
	shiftX: frame.portrait ? 0 : 0.1,
	shiftY: frame.portrait ? -0.12 : -0.04
});
/** Low over the beach, looking out to the open sea. */
const SHORE_LOW = (frame: Frame): Stand => ({
	at: geoToUnit(SHORE.lat + (frame.portrait ? -0.0001 : 0.0002), SHORE.lon + 0.0007),
	dist: 400,
	az: 267,
	el: 8.6,
	shiftX: frame.portrait ? 0 : 0.1,
	shiftY: frame.portrait ? -0.2 : -0.1
});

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

/** A mark that has a name, and when it stands beside it. Places come from `webAnchor`. */
export interface MapMark {
	id: WebAnchorId;
	from: number;
	to: number;
}

export interface MapScene {
	readonly duration: number;
	/** Moments at which a sentence belongs to what is on screen. */
	readonly cues: readonly (readonly [number, number])[];
	/** Moments to show when motion is reduced. */
	readonly stills: readonly number[];
	readonly marks: readonly MapMark[];
	compose(t: number, frame: Frame): { pose: Pose; web: Web };
}

const ramp = (t: number, from: number, to: number) => smoothstep(from, to, t);
/** Comes and goes again within `soft` seconds. */
const during = (t: number, from: number, to: number, soft = 0.4) =>
	smoothstep(from, from + soft, t) * (1 - smoothstep(to - soft, to, t));

const CITY_S = 6;
const cityFlight = new Flight(() => JOINT, [{ from: 0.1, to: 4.6, stand: see(CITY) }]);
const homewards = track([
	[0, 0.02],
	[1.4, 0.12],
	[5, 1]
]);

const INTERNET_S = 27;
const internetFlight = new Flight(see(CITY), [
	{ from: 0, to: 3.6, stand: see(ISLAND) },
	{ from: 7.6, to: 9.8, stand: see(PAIR) },
	{ from: 12.4, to: 14.8, stand: see(RING) },
	{ from: 18, to: 20, stand: see(WAYS) },
	{ from: 23.2, to: 26, stand: see(WHOLE) }
]);
const overPrivate = track([
	[9.9, 0],
	[10.9, 0.5],
	[12.5, 1]
]);
const overExchange = track([
	[15.6, 0],
	[17.9, 1]
]);
const overChosen = track([
	[21.2, 0],
	[23.9, 1]
]);

const COAST_S = 19;
const coastFlight = new Flight(see(WHOLE), [
	{ from: 0.4, to: 7.4, stand: SHORE_HIGH },
	{ from: 6.4, to: 10, stand: SHORE_LOW },
	{ from: 11.4, to: 17, stand: PACIFIC }
]);
const seawards = track([
	[0.8, 0],
	[2.6, 0.22],
	[5.6, 0.86],
	[7.2, 0.985],
	[8.4, 1]
]);

export const MAP_SCENES: Record<MapSceneId, MapScene> = {
	/** From above the exchange until the lines have reached the last district. */
	city: {
		duration: CITY_S,
		cues: [],
		stills: [CITY_S],
		marks: [],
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
	internet: {
		duration: INTERNET_S,
		cues: [
			[0.4, 3.9],
			[4.1, 7.6],
			[8.2, 12.6],
			[13.2, 18],
			[24, INTERNET_S]
		],
		stills: [3.4, 7.2, 11, 16.8, 22.4, INTERNET_S],
		marks: [
			{ id: 'illustrative', from: 5, to: INTERNET_S + 9 },
			{ id: 'peering', from: 10, to: 12.6 },
			{ id: 'exchange', from: 14.6, to: 18 }
		],
		compose: (t, frame) => ({
			pose: internetFlight.at(t, frame),
			web: {
				...WEB_STILL,
				presence: 1,
				land: lerp(0.6, 0.25, ramp(t, 0.8, 3.4)),
				metro: 1,
				logical: ramp(t, 0.9, 3.9),
				networks: ramp(t, 3.4, 7.4),
				peering: ramp(t, 8.4, 10),
				exchange: ramp(t, 13.4, 15.4),
				paths: ramp(t, 18.6, 22.4),
				whole: ramp(t, 23.4, 26),
				signals: [
					t < 14
						? webSignal('peering', overPrivate(t), during(t, 9.8, 13), 0.5)
						: t < 19.5
							? webSignal('exchange', overExchange(t), during(t, 15.4, 18.4), 0.5)
							: webSignal('chosen', overChosen(t), during(t, 21, 25), 0.7 * (1 - ramp(t, 23.8, 25))),
					webSignal()
				]
			}
		})
	},
	coast: {
		duration: COAST_S,
		cues: [
			[0.6, 6],
			[13.6, 16.8],
			[17.2, COAST_S]
		],
		stills: [5, 10.6, COAST_S],
		marks: [
			{ id: 'los-angeles', from: 14.4, to: COAST_S + 9 },
			{ id: 'taipei', from: 14.4, to: COAST_S + 9 }
		],
		compose: (t, frame) => {
			const pose = coastFlight.at(t, frame);
			return {
				pose,
				web: {
					...WEB_STILL,
					presence: 1,
					land: lerp(0.25, 1, ramp(t, 0.6, 3.4)),
					metro: 0,
					logical: 1 - ramp(t, 0.2, 3),
					networks: 1,
					exchange: 1,
					paths: 1,
					peering: 1,
					whole: 1,
					backbone: ramp(t, 0.2, 2.4),
					places: ramp(t, 13.6, 15.4),
					shore: smoothstep(26_000, 9_000, pose.dist),
					beat: t,
					margin: 1 - 0.6 * during(t, 8, 13, 1.6),
					signals: [
						webSignal('coast', seawards(t), ramp(t, 0.6, 1.4) * (1 - ramp(t, 8, 9.6)), 0.6),
						webSignal()
					]
				}
			};
		}
	}
};

/** Degrees from the neighbourhood to the middle of a view, for tests and for the curious. */
export const awayFromQuarter = (pose: Pose): number =>
	pose.focus.angleTo(geoToUnit(QUARTER_LAT, QUARTER_LON)) / DEG;
