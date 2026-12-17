/**
 * Everything that can change in "Beyond the reach of cables", apart from its surroundings
 * (sky, clouds, sea: surroundings.ts).
 *
 * Plain numbers, as in src/lib/travel/state.ts: a step describes them as a function of its own
 * time, and going from one step to another blends them. Two kinds need more care. A signal
 * belongs to a course; one that changes courses fades out where it is and in where it is
 * wanted. A clock cannot be blended while something is seen that follows it: satellites would
 * race around the Earth. What follows the clock fades out instead, and comes back in its new
 * place.
 */
import { lerp, saturate, smoothstep } from '../world/math';

/**
 * - `cabin` from a device to the antenna on board the first aircraft
 * - `first`, `second`, `ship`, `home`, `station` from that place through space to its ground station
 * - `tower` from the aircraft over land to the tower in charge
 * - `land` from the ground station of the first aircraft to the server
 * - `house` from the terminal of the cabin in the mountains to the device in it
 */
export type CourseId =
	'cabin' | 'first' | 'second' | 'ship' | 'home' | 'station' | 'tower' | 'land' | 'house';

export interface RemoteSignal {
	/** Course it is on; '' for none. */
	on: CourseId | '';
	/** How far it has come, as a share of the course: ways through space change their length. */
	at: number;
	/** 0 invisible, 1 as bright as it gets. */
	glow: number;
	/** How strongly the way behind it stays marked. */
	trail: number;
	/** Share of the course at which the marked way begins, 0 if not given. From a greater one the signal runs back. */
	from?: number;
}

export interface Remote {
	// Things that are there: 0 nothing, 1 complete.
	first: number;
	second: number;
	overland: number;
	ship: number;
	home: number;
	station: number;
	/** The ground station of the first aircraft. */
	gateway: number;
	/** The high satellite and one of the low ones, as models to look at from close by. */
	high: number;
	low: number;
	/** The towers on the ground, and beside each of them one for phones. */
	towers: number;

	// Things that open: 0 closed, 1 open.
	/** Panels of the fuselage. */
	shell: number;
	/** The steered antenna under its cover, and the flat one, taken apart. */
	radome: number;
	flat: number;
	/** The corner of the cabin in the mountains behind which the router stands. */
	house: number;

	/** Access points, equipment and cables on board are set apart from everything else. */
	equipment: number;
	/** Orbits with their heights, drawn around the Earth: to 1 the low one grows, to 2 the high one. */
	orbits: number;
	/** The two signals of the race. */
	racing: number;
	/** Circles around the towers that show how far each of them reaches; they grow from the tower. */
	reach: number;
	/** Where the panels of both kinds of tower look: up to the sky, and down to the ground. */
	fans: number;
	/** The beam of an antenna that is open, towards its satellite. */
	beams: number;
	/** The screen of the phone: 0 to 1 a message appears, to 2 it waits, to 3 the answer appears. */
	message: number;
	/** Units of data that run through the cabin. */
	sharing: number;
	/** Active passengers; a fraction is one on its way. */
	passengers: number;

	// The view of the whole Earth, in the order in which it fills.
	/** Marks of the places that are too small to be seen. */
	marks: number;
	/**
	 * Of these places only the house in the mountains, which a low satellite serves: 0 all of them, 1 only
	 * this one. The others belong to the high satellite, far outside of the picture, or to the pole.
	 */
	few: number;
	/** Connections of the places through space. */
	links: number;
	/** Satellites that serve them. */
	satellites: number;
	gateways: number;
	/** Fibre on land, and submarine cables. */
	fibre: number;
	cables: number;
	/** 0 only the satellites that serve somebody, 1 the whole constellation. */
	swarm: number;

	/** Surroundings step back into the paper: 0 full colour, 1 hardly more than outlines. */
	quiet: number;
	/** Paper behind the column of text: 0 none, 1 clear. */
	margin: number;

	// Clocks, in seconds.
	/** Since the first aircraft, the one over land and the ship set out. */
	flown: number;
	/** Of the low satellites and the second aircraft. */
	orbit: number;
	/** Of the race, on screen; propagation.ts slows it down. Below 0 it has not begun. */
	race: number;
	/** Of the data that is shared on board. */
	flow: number;
	/** Of the movement with which an antenna that is open shows how it follows a satellite. */
	sweep: number;
	/** How many times faster than life the satellites are shown at the moment; for the note beside them. */
	lapse: number;

	signals: readonly [RemoteSignal, RemoteSignal, RemoteSignal, RemoteSignal];
}

export const remoteSignal = (
	on: RemoteSignal['on'] = '',
	at = 0,
	glow = on ? 1 : 0,
	trail = 0,
	from = 0
): RemoteSignal => ({ on, at, glow, trail, from });

/** Nothing is there. */
export const REMOTE_STILL: Remote = {
	first: 0,
	second: 0,
	overland: 0,
	ship: 0,
	home: 0,
	station: 0,
	gateway: 0,
	high: 0,
	low: 0,
	towers: 0,
	shell: 0,
	radome: 0,
	flat: 0,
	house: 0,
	equipment: 0,
	orbits: 0,
	racing: 0,
	reach: 0,
	fans: 0,
	beams: 0,
	message: 0,
	sharing: 0,
	passengers: 1,
	marks: 0,
	few: 0,
	links: 0,
	satellites: 0,
	gateways: 0,
	fibre: 0,
	cables: 0,
	swarm: 0,
	quiet: 0,
	margin: 1,
	flown: 0,
	orbit: 0,
	race: 0,
	flow: 0,
	sweep: 0,
	lapse: 1,
	signals: [remoteSignal(), remoteSignal(), remoteSignal(), remoteSignal()]
};

type Plain = Exclude<keyof Remote, 'signals'>;
type ClockId = 'flown' | 'orbit' | 'race' | 'flow' | 'sweep';

/** What is seen of each clock, and how many seconds it may slide without anybody minding. */
const CLOCKS: Record<ClockId, { readonly shows: readonly Plain[]; readonly slide: number }> = {
	flown: { shows: ['first', 'overland', 'ship'], slide: 2 },
	orbit: { shows: ['second', 'low', 'links', 'satellites', 'swarm'], slide: 20 },
	race: { shows: ['racing'], slide: 0.5 },
	flow: { shows: ['sharing'], slide: 0.5 },
	sweep: { shows: ['radome', 'flat'], slide: 3 }
};
const CLOCK_IDS = Object.keys(CLOCKS) as ClockId[];
const FADES = (Object.keys(REMOTE_STILL) as (keyof Remote)[]).filter(
	(k): k is Exclude<Plain, ClockId | 'lapse'> => k !== 'signals' && k !== 'lapse' && !(k in CLOCKS)
);

export const cloneRemote = (r: Remote): Remote => ({
	...r,
	signals: r.signals.map((s) => ({ ...s })) as unknown as Remote['signals']
});

export function copyRemote(from: Remote, to: Remote): Remote {
	const { signals } = to;
	Object.assign(to, from, { signals });
	from.signals.forEach((s, i) => Object.assign(signals[i]!, s));
	return to;
}

/** Things that fill the picture when one is beside them, and the ground below some of them. */
const LARGE: ReadonlySet<Plain> = new Set<Plain>([
	'first',
	'second',
	'overland',
	'ship',
	'home',
	'station',
	'gateway',
	'towers'
]);

/** A signal may slide along its course by this share of it. */
const SLIDE = 0.06;

function blendSignal(a: RemoteSignal, b: RemoteSignal, t: number, out: RemoteSignal): void {
	if (a.on === b.on && Math.abs(a.at - b.at) <= SLIDE) {
		const [at, glow, trail] = [lerp(a.at, b.at, t), lerp(a.glow, b.glow, t), lerp(a.trail, b.trail, t)];
		Object.assign(out, { on: b.on, at, glow, trail, from: lerp(a.from ?? 0, b.from ?? 0, t) });
		return;
	}
	// The old one is gone before the new one appears, and neither leaves its place.
	const { on, at, glow, trail, from = 0 } = t < 0.5 ? a : b;
	const there = Math.abs(1 - 2 * t);
	Object.assign(out, { on, at, glow: glow * there, trail: trail * there, from });
}

const shown = (r: Remote, id: ClockId) => CLOCKS[id].shows.some((k) => r[k] > 0.002);

/** The state between two others; `out` may be `a` or `b`. */
export function blendRemote(a: Remote, b: Remote, t: number, out: Remote): Remote {
	if (t >= 1) return copyRemote(b, out);
	if (t <= 0) return copyRemote(a, out);
	const late = t >= 0.5;
	// `out` may be one of the two.
	const nearer = { ...(late ? b : a) };
	const faded = new Set<Plain>();
	const clocks = CLOCK_IDS.map((id) => {
		const [before, after] = [shown(a, id), shown(b, id)];
		if (before !== after) return before ? a[id] : b[id];
		if (!before || Math.abs(a[id] - b[id]) <= CLOCKS[id].slide) return lerp(a[id], b[id], t);
		CLOCKS[id].shows.forEach((k) => faded.add(k));
		return late ? b[id] : a[id];
	});
	// A number beside a satellite is one of the two, never something between them.
	const lapse = late ? b.lapse : a.lapse;
	for (const key of FADES) {
		const dip = faded.has(key) ? Math.abs(1 - 2 * t) : 1;
		// What only one of them has is never half there while something else is half there too.
		const alone = LARGE.has(key) && (a[key] > 0.002 ? b[key] <= 0.002 : b[key] > 0.002);
		out[key] = alone
			? nearer[key] * smoothstep(0.1, 0.9, Math.abs(1 - 2 * t))
			: lerp(a[key], b[key], t) * dip;
	}
	CLOCK_IDS.forEach((id, i) => (out[id] = clocks[i]!));
	out.lapse = lapse;
	out.signals.forEach((s, i) => blendSignal(a.signals[i]!, b.signals[i]!, t, s));
	return out;
}

/** Numbers that put something into the picture. */
const THINGS: readonly Plain[] = [
	'first',
	'second',
	'overland',
	'ship',
	'home',
	'station',
	'gateway',
	'high',
	'low',
	'towers',
	'orbits',
	'marks',
	'links',
	'satellites',
	'gateways',
	'fibre',
	'cables',
	'swarm'
];
/** True while anything of this part has to be drawn. */
export const presentRemote = (r: Remote): boolean => THINGS.some((k) => saturate(r[k]) > 0.002);

/** 1 while the first aircraft is the only thing on the map, 0 when it stands among others. */
export const aloneOf = (r: Remote): number =>
	1 - saturate(Math.max(r.second, r.overland, r.marks, r.links, r.gateways));
