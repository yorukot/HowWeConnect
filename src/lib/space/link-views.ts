/**
 * Light between satellites, and the race across the Pacific: when things happen, what is there, where
 * the camera stands. Pure functions of the local time of a step and of the shape of the window.
 *
 * Five steps of the tour. `lasers`: one link, the next ones, a net around the Earth. `paths`: the
 * cable and a way over satellites between the same two cities. `race`: light in glass beside light in
 * empty space, then both signals at once. `both`: a thousand requests, five of which begin in space.
 * `message`: one message that takes a ship, satellites, a ground station, land and a cable.
 *
 * What is calculated: the positions of all satellites, which of them see each other, the way between
 * the cities, and where both signals are at every moment (`route.ts`, `race.ts`). What is invented:
 * who is connected with whom in the net, the places of the thousand points, and the message.
 */
import { Vector3 } from 'three';
import network from '../data/network.json';
import placed from '../data/requests.json';
import { over } from '../ocean/globe-views';
import { PACIFIC_LINE } from '../ocean/pacific';
import { EARTH_RADIUS } from '../physics/facts';
import { atSpot, SITES, VOYAGES } from '../remote/places';
import type { Frame } from '../tour/frame';
import type { Mark } from '../tour/step';
import { frameShot, type Room, roomBeside } from '../travel/camera';
import type { Triple } from '../travel/path';
import { globeFrame, ORIGIN } from '../world/layout';
import {
	clamp,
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
import { blendPose, clonePose, FOV_DEG, type Pose } from '../world/pose';
import { SATELLITES, TEACHING } from './constellation';
import { positionAt } from './orbit';
import { arrivalOf, type Paths, resultOf, SLOWED } from './race';
import {
	DEPARTURE,
	fiberBetween,
	LICENSED,
	LOS_ANGELES,
	networkOf,
	type Path,
	type Place,
	PLACES,
	TAIPEI,
	throughSpace
} from './route';
import type { Links } from './state';

/** A thing that is made when it is first needed, and then kept. */
function once<T>(make: () => T): () => T {
	let made: T | undefined;
	return () => (made ??= make());
}
const ramp = (t: number, from: number, to: number) => saturate((t - from) / (to - from));
/** Up between two moments and down again between two others. */
const span = (t: number, a: number, b: number, c: number, d: number) =>
	smoothstep(a, b, t) * (1 - smoothstep(c, d, t));

// ── State ───────────────────────────────────────────────────────────────────

/** Everything that `actors/links.ts` draws. The group `links` of `state.ts`, and what it lacks. */
export interface LinkScene extends Links {
	/** How far the first signal has come on its chain, in links: 1 is at the second satellite. */
	hop: number;
	/** The Pacific cable from Taipei to Los Angeles: share that is drawn. */
	cable: number;
	/** The mark that measures the height of the orbit above the sea. */
	height: number;
	/** Between which places the two ways run: a number of `PAIRS`. 0 is the story, Taipei to Los Angeles. */
	pair: number;
	/** Milliseconds of its way that a signal leaves lit behind it, the same for both. */
	tail: number;
	/** Glass beside empty space: how far the drawing is open, and its own clock in seconds. */
	lanes: number;
	beat: number;
	/** A thousand requests: there or not, the descent of the five, and the way of all over the ground. */
	crowd: number;
	down: number;
	run: number;
	/** The one message: strength of its course, and how far it has come, 0 to 1. */
	message: number;
	sent: number;
}

export const LINKS_STILL: LinkScene = {
	first: 0,
	spread: 0,
	net: 0,
	route: 0,
	strength: 0,
	elapsed: 0,
	space: 0,
	glass: 0,
	hop: 0,
	cable: 0,
	height: 0,
	pair: 0,
	tail: 2.4,
	lanes: 0,
	beat: 0,
	crowd: 0,
	down: 0,
	run: 0,
	message: 0,
	sent: 0
};

// ── The net ─────────────────────────────────────────────────────────────────

const { planes, perPlane } = TEACHING;
const place = (plane: number, slot: number) =>
	((plane + planes) % planes) * perPlane + (((slot % perPlane) + perPlane) % perPlane);

/** One link of the net: two satellites of the teaching model, and when it appears. */
export interface NetLink {
	readonly from: number;
	readonly to: number;
	/** 0 the first one, 1 those that begin at its ends, and so on. */
	readonly level: number;
	/** Place in the chain that the first signal takes, −1 for all others. */
	readonly chain: number;
}

export interface Net {
	readonly links: readonly NetLink[];
	/** For every satellite the level of the first link that reaches it. */
	readonly reached: readonly number[];
	/** The level of the last links to appear. */
	readonly levels: number;
}

/**
 * The satellites that the first signal visits: four that follow each other in one orbit, from the
 * Philippine Sea to the north of the Pacific at `START`. The first two carry the first link.
 */
export const CHAIN: readonly number[] = [312, 311, 310, 309];
/**
 * Seconds of the teaching model at which the step `lasers` begins. With the epoch of the catalogue this is
 * 00:01 UTC: the Sun is over the Pacific at 179° E and stands 24° high at the first satellite. The sea below
 * is light, and the craft can turn its wings to the Sun and still reach its partner with the terminal.
 * Later in the day the Sun is higher, but the partner comes out of reach.
 */
export const START = 28_881;

/**
 * Who is connected with whom: our example, since no operator publishes it. Three links for each
 * satellite, as many as the spacecraft of this part has lasers: ahead and behind in its orbit, and one
 * to a neighbouring orbit, in turns to the east and to the west. They never change partners.
 */
export const net = once((): Net => {
	const pairs: [number, number][] = [];
	for (let plane = 0; plane < planes; plane++)
		for (let slot = 0; slot < perPlane; slot++) {
			pairs.push([place(plane, slot), place(plane, slot + 1)]);
			// After the last orbit comes the first one again, one place further on: two slots keep the order.
			if ((plane + slot) % 2 === 0)
				pairs.push([place(plane, slot), place(plane + 1, slot + (plane === planes - 1 ? 2 : 0))]);
		}
	const beside: number[][] = SATELLITES.slice(0, planes * perPlane).map(() => []);
	for (const [a, b] of pairs) {
		beside[a]!.push(b);
		beside[b]!.push(a);
	}
	// Links appear in the order in which a signal would reach them from the first one.
	const steps = new Map<number, number>([
		[CHAIN[0]!, 1],
		[CHAIN[1]!, 1]
	]);
	for (const [node, step] of steps)
		for (const next of beside[node]!) if (!steps.has(next)) steps.set(next, step + 1);
	const chainOf = (a: number, b: number) => {
		const [i, j] = [CHAIN.indexOf(a), CHAIN.indexOf(b)];
		return i >= 0 && j >= 0 && Math.abs(i - j) === 1 ? Math.min(i, j) : -1;
	};
	const links = pairs.map(([a, b]): NetLink => {
		const [u, v] = [steps.get(a)!, steps.get(b)!];
		const chain = chainOf(a, b);
		// Every line grows away from the first one.
		const forward = chain >= 0 ? CHAIN.indexOf(a) < CHAIN.indexOf(b) : u <= v;
		return { from: forward ? a : b, to: forward ? b : a, level: chain === 0 ? 0 : Math.min(u, v), chain };
	});
	const reached = new Array<number>(planes * perPlane).fill(Infinity);
	for (const { from, to, level } of links)
		for (const node of [from, to]) reached[node] = Math.min(reached[node]!, level);
	return { links, reached, levels: links.reduce((most, { level }) => Math.max(most, level), 0) };
});

const _a = new Vector3();
const _b = new Vector3();
/** A point of the chain after so many links, at a moment of the teaching model. */
export function onChain(hop: number, clock: number, out = new Vector3()): Vector3 {
	const i = clamp(Math.floor(hop), 0, CHAIN.length - 2);
	positionAt(SATELLITES[CHAIN[i]!]!, clock, _a);
	positionAt(SATELLITES[CHAIN[i + 1]!]!, clock, _b);
	return out.lerpVectors(_a, _b, clamp(hop - i, 0, 1));
}

// ── The two ways ────────────────────────────────────────────────────────────

export interface Pair {
	readonly id: string;
	readonly from: Place;
	readonly to: Place;
	/**
	 * Seconds of the licensed model at which the satellites stand: the moment whose delay is the middle
	 * one of a whole orbit (`overTime`, every 20 s), so that no pair has a lucky one.
	 */
	readonly moment: number;
}
const between = (from: string, to: string, moment: number): Pair => {
	const [a, b] = [from, to].map((name) => PLACES.find((p) => p.city === name)!) as [Place, Place];
	return { id: `${from}-${to}`.toLowerCase().replaceAll(' ', '-'), from: a, to: b, moment };
};
/** What a visitor can compare. The first one is the story; glass wins only between the two that are near. */
export const PAIRS: readonly Pair[] = [
	{ id: 'taipei-los-angeles', from: TAIPEI, to: LOS_ANGELES, moment: DEPARTURE },
	between('London', 'Paris', 4000),
	between('London', 'New York', 5120),
	between('Frankfurt', 'Singapore', 4360),
	between('Perth', 'Johannesburg', 5360)
];
/** The pair that a number stands for; halfway between two numbers it changes. */
export const pairAt = (pair: number): number => clamp(Math.round(pair), 0, PAIRS.length - 1);

const licensed = once(() => networkOf(LICENSED));
const found: Paths[] = [];
/**
 * Both ways of a pair, worked out when they are first needed (some milliseconds) and then kept. Except
 * for the first pair the fiber is an ideal one of planned length that is installed nowhere.
 */
export function waysOf(pair: number): Paths {
	const i = pairAt(pair);
	if (!found[i]) {
		const { from, to, moment } = PAIRS[i]!;
		const { path } = throughSpace(licensed(), from, to, moment);
		if (!path) throw new Error('no way through space');
		found[i] = { glass: fiberBetween(from, to), space: path };
	}
	return found[i];
}
/** Both ways of the story, between Taipei and Los Angeles. */
export const theWays = (): Paths => waysOf(0);
/** The piece of a way through space at whose beginning its height is measured: the end of the long links, or the middle. */
export const summitOf = ({ segments }: Path): number =>
	segments === theWays().space.segments ? 4 : Math.max(1, segments.length >> 1);

/** Where a signal is, `seconds` of physical time after it set out: as `signalAt`, without making anything. */
export function placeOn({ segments, delay }: Path, seconds: number, out: Vector3): Vector3 {
	const passed = clamp(seconds, 0, delay);
	let i = segments.length - 1;
	while (i > 0 && segments[i]!.start > passed) i--;
	const segment = segments[i]!;
	return segment.point((passed - segment.start) / segment.delay, out);
}

// ── A thousand requests ─────────────────────────────────────────────────────

export interface Request {
	/** Directions from the middle of the Earth: where it begins, or comes down, and the city it runs to. */
	readonly from: Vector3;
	readonly to: Vector3;
	/** The middle of that city; the same object for all requests that run there. */
	readonly city: Vector3;
	/** Share of the time of `run` at which it sets out, 0 to 1. */
	readonly delay: number;
	/** For the five: where the user is, and the satellite above, in metres. */
	readonly sky?: Vector3;
}

const CITIES = network.hubs.map((h) => geoToUnit(h.lat, h.lon));
const cityAt = (name: string) => CITIES[network.hubs.findIndex((h) => h.city === name)]!;
/** The city whose disc has a name: one of the two largest, and none of the five from space ends near it. */
export const NAMED = 'Mumbai';
/** Metres above the ground at which the five begin. */
const ABOVE = TEACHING.altitude;
/** Satellite, ground station, and the city of each of the five. All invented. */
const FIVE: readonly (readonly [lat: number, lon: number, lat: number, lon: number, city: string])[] = [
	[47.5, 99, 44.5, 106.5, 'Seoul'],
	[-11.5, 108.5, -7.2, 110.4, 'Jakarta'],
	[14.5, 129, 14.2, 122.6, 'Manila'],
	[-17, 119, -22, 119.5, 'Perth'],
	[40.5, 147, 37.5, 140.2, 'Tokyo']
];
/** A fixed sequence that looks random, so that the picture is always the same. */
const shuffled = (i: number) => (i * 0.618_033_988_75) % 1;

/**
 * 995 places that the camera of `both` can see, and 5 in space. Nobody measured where requests begin. The
 * places are those of people who are online, taken evenly from `static/data/space/people.bin`. Each request
 * runs to the nearest city that it can reach with at most 150 km over water, a strait or a bay, or to another
 * one at most 1.4 times as far. People without such a way, most of them on islands, are left out.
 *
 * So the number of requests that a city gets says nothing about its traffic. The places are worked out
 * beforehand by `scripts/part-07/place_requests.py`, where the whole rule stands.
 */
export const requests = once((): readonly Request[] => {
	const cities = placed.cities.map(cityAt);
	const ground = placed.places.map(([lat, lon, to], i): Request => {
		const city = cities[to!]!;
		return { from: geoToUnit(lat! / 100, lon! / 100), to: beside(city, i), city, delay: shuffled(i + 1) };
	});
	const space = FIVE.map(([lat, lon, down, downLon, city], i): Request => ({
		from: geoToUnit(down, downLon),
		// They end in the middle of the mark of their city, where they can be seen among the others.
		to: cityAt(city),
		city: cityAt(city),
		delay: 0.05 * i,
		sky: geoToUnit(lat, lon).multiplyScalar(EARTH_RADIUS + ABOVE)
	}));
	return [...ground, ...space];
});
/** Requests do not all run to the same point, but to a disc around it, in the order of a sunflower. */
function beside(city: Vector3, i: number): Vector3 {
	const { east, north } = surfaceFrame(Math.asin(city.y) / DEG, Math.atan2(-city.z, city.x) / DEG, 1);
	const r = 0.012 * Math.sqrt(shuffled(i * 7 + 3));
	const a = i * 2.399_963;
	return city
		.clone()
		.addScaledVector(east, r * Math.cos(a))
		.addScaledVector(north, r * Math.sin(a))
		.normalize();
}
/** Share of `run` that one request needs for its way; the rest is for setting out one after the other. */
export const JOURNEY = 0.62;
/** From this share of its way on a request fades into the mark of its city. */
export const ARRIVED = 0.95;
/** How far a request has come when `run` of the whole time has passed. */
export const progressOf = (delay: number, run: number): number =>
	easeInOut(saturate((run - delay * (1 - JOURNEY)) / JOURNEY));

export interface City {
	readonly at: Vector3;
	/** The values of `run` at which a request arrives, in order. */
	readonly arrivals: readonly number[];
}
/** The cities to which the requests run, and when each request gets there. */
export const cities = once((): readonly City[] => {
	const found = new Map<Vector3, number[]>();
	// The moment within a journey at which `progressOf` reaches `ARRIVED`.
	let inside = 0;
	while (easeInOut(inside) < ARRIVED) inside += 0.001;
	for (const { city, delay } of requests()) {
		const arrivals = found.get(city) ?? [];
		found.set(city, arrivals);
		arrivals.push(delay * (1 - JOURNEY) + inside * JOURNEY);
	}
	return [...found].map(([at, arrivals]) => ({ at, arrivals: arrivals.sort((a, b) => a - b) }));
});

// ── One message ─────────────────────────────────────────────────────────────

export type LegId = 'up' | 'between' | 'down' | 'land' | 'sea' | 'home';
export interface Leg {
	readonly id: LegId;
	/** Through space, or on and below the ground: the two have the colours of the two ways of `race`. */
	readonly through: 'space' | 'ground';
	/** Part of the whole course, 0 to 1: as long as it takes to tell, not as long as the light needs. */
	readonly from: number;
	readonly to: number;
	point(share: number, out: Vector3): Vector3;
}

/**
 * The moment of the teaching model at which two linked satellites join the ship and the ground station. Of
 * all such moments it is one with a long link well to the north of the cable, which begins at the same coast.
 */
const HELLO = 3640;
const straight = (a: Vector3, b: Vector3) => (k: number, out: Vector3) => out.lerpVectors(a, b, k);
const overGround = (a: Vector3, b: Vector3) => {
	const angle = a.angleTo(b);
	return (k: number, out: Vector3) =>
		out
			.copy(a)
			.multiplyScalar(Math.sin((1 - k) * angle))
			.addScaledVector(b, Math.sin(k * angle))
			.setLength(EARTH_RADIUS);
};

/** Places on the course of the message, in metres. */
export interface Stops {
	readonly ship: Vector3;
	/** The two satellites. */
	readonly first: Vector3;
	readonly second: Vector3;
	readonly station: Vector3;
	readonly shore: Vector3;
	readonly beach: Vector3;
	readonly server: Vector3;
}
const stopsOf = (): Stops => {
	const shore = PACIFIC_LINE.points.at(-1)!.clone().multiplyScalar(EARTH_RADIUS);
	const beach = PACIFIC_LINE.points[0]!.clone().multiplyScalar(EARTH_RADIUS);
	const ship = atSpot({ ...VOYAGES.ship.from, up: 0 });
	const station = atSpot(SITES['gateway-low']);
	const server = geoToUnit(TAIPEI.lat, TAIPEI.lon).multiplyScalar(EARTH_RADIUS);
	const { path } = throughSpace(
		networkOf(TEACHING),
		{ city: '', ...VOYAGES.ship.from },
		{ city: '', ...SITES['gateway-low'] },
		HELLO
	);
	if (path?.satellites.length !== 2) throw new Error('the message needs two satellites');
	const [first, second] = [path.segments[0]!.to, path.segments[1]!.to];
	return { ship, first, second, station, shore, beach, server };
};

/**
 * From a ship in the Pacific (the one of Part 06) up to a satellite, over a link to a second one, down to a
 * ground station, over land to the coast, through the Pacific cable, and to a server in Taipei.
 * An example that we made up: nobody has seen a message take this way.
 */
export const course = once((): { readonly stops: Stops; readonly legs: readonly Leg[] } => {
	const stops = stopsOf();
	const { ship, first, second, station, shore, beach, server } = stops;
	const legs: [LegId, number, Leg['point']][] = [
		['up', 0.11, straight(ship, first)],
		['between', 0.13, straight(first, second)],
		['down', 0.11, straight(second, station)],
		['land', 0.11, overGround(station, shore)],
		['sea', 0.46, (k, out) => PACIFIC_LINE.point(1 - k, out).multiplyScalar(EARTH_RADIUS)],
		['home', 0.08, overGround(beach, server)]
	];
	let at = 0;
	return {
		stops,
		legs: legs.map(([id, share, point], i) => ({
			id,
			through: i < 3 ? 'space' : 'ground',
			from: at,
			to: (at += share),
			point
		}))
	};
});
/** The piece of the course on which the message is when it has come a share of it. */
export function legAt(share: number): Leg {
	const { legs } = course();
	let i = 0;
	while (i < legs.length - 1 && share > legs[i]!.to) i++;
	return legs[i]!;
}
/** The message when it has come a share of its course. */
export function onCourse(share: number, out: Vector3): Vector3 {
	const k = saturate(share);
	const leg = legAt(k);
	return leg.point(saturate((k - leg.from) / (leg.to - leg.from)), out);
}

// ── When things happen ──────────────────────────────────────────────────────

/** Seconds of the step `lasers`. While a signal is followed time stands still; then the net flies. */
export const LASERS = {
	line: [0.3, 1.5],
	signal: [1.9, 7.9],
	spread: [3.7, 14],
	out: [5.8, 12.4],
	fly: 13.4,
	end: 18
} as const;
/** How much faster than life the net flies at the end of `lasers`. */
export const NET_LAPSE = 60;

/** Seconds of the teaching model: `Space.clock` of `lasers`. */
export function lasersClock(time: number): number {
	const x = saturate((time - LASERS.fly) / 2);
	return START + NET_LAPSE * ((x ** 3 - x ** 4 / 2) * 2 + Math.max(0, time - LASERS.fly - 2));
}

/** Links that the first signal has passed: each takes as long, with a short rest at the satellite. */
const hopAt = track([
	[LASERS.signal[0], 0],
	[4, 1],
	[4.7, 1],
	[6.2, 2],
	[6.4, 2],
	[LASERS.signal[1], 3]
]);
/**
 * At first there is one link alone. The next ones are there when the signal has arrived; then one after
 * the other, faster and faster, while the camera goes back.
 */
const spreadAt = track([
	[LASERS.spread[0], 0],
	[4.6, 1],
	[6.2, 2],
	[7.6, 3],
	[9, 4.6],
	[LASERS.spread[1], 27]
]);

export function lasersAt(time: number): LinkScene {
	return {
		...LINKS_STILL,
		net: 1,
		first: easeInOut(ramp(time, ...LASERS.line)),
		hop: hopAt(time),
		space: span(
			time,
			LASERS.signal[0] - 0.2,
			LASERS.signal[0] + 0.1,
			LASERS.signal[1],
			LASERS.signal[1] + 0.7
		),
		spread: saturate(spreadAt(time) / net().levels)
	};
}

/** Seconds of the step `paths`. */
export const PATHS = {
	turn: [0, 4.6],
	cable: [2.6, 5.6],
	route: [6.2, 11.4],
	height: [11.2, 12.4],
	end: 16
} as const;

export function pathsAt(time: number): LinkScene {
	return {
		...LINKS_STILL,
		// The net goes before the way comes: the two belong to different models.
		net: 1 - smoothstep(0.2, 2.4, time),
		first: 1,
		spread: 1,
		cable: easeInOut(ramp(time, ...PATHS.cable)),
		strength: 1,
		route: easeInOut(ramp(time, ...PATHS.route)),
		height: smoothstep(...PATHS.height, time)
	};
}

/** Seconds of the step `race`. Both races start at one moment each, for both signals. */
export const RACE = {
	open: [0.5, 2.3],
	/** The same light enters both lanes at the beginning of each beat. */
	beats: 2.6,
	close: [10.4, 12.2],
	/** Time to read how long both ways are. Then the light runs once as fast as it is. */
	real: 14.9,
	again: [15.9, 16.5],
	slow: 16.9,
	end: 36
} as const;
/** Of the drawing: seconds between two pulses, and that light needs for the length of the piece in empty space. */
export const BEAT = { every: 3.9, crossing: 2.2 } as const;

/** What the clocks of the race say. In real time nobody could read them, so then no number is shown. */
export interface Clocks {
	/** How many times slower than life: 1 at first, then `SLOWED`. */
	readonly slower: number;
	/** Physical milliseconds since both set out; each stops when its light arrives. */
	readonly space: number;
	readonly glass: number;
	readonly arrived: { readonly space: boolean; readonly glass: boolean };
}
/** The clocks at a moment of `race`, or null while none is running. */
export function clocksAt(time: number): Clocks | null {
	if (time < RACE.real - 0.8) return null;
	const { glass, space } = theWays();
	const slower = time < RACE.again[1] ? 1 : SLOWED;
	const start = slower === 1 ? RACE.real : RACE.slow;
	const ms = (1000 * Math.max(0, time - start)) / slower;
	return {
		slower,
		space: Math.min(ms, space.delay * 1000),
		glass: Math.min(ms, glass.delay * 1000),
		arrived: { space: ms >= space.delay * 1000, glass: ms >= glass.delay * 1000 }
	};
}
/** What stands beside the two ways when both have arrived: metres and seconds, as calculated. */
export const raceResult = once(() => resultOf(theWays()));
/** Seconds of the step at which the slowed signals arrive. */
export const arrivals = () => ({
	space: RACE.slow + arrivalOf(theWays().space),
	glass: RACE.slow + arrivalOf(theWays().glass)
});

export function raceStateAt(time: number): LinkScene {
	const clocks = clocksAt(time);
	// Between the two races both ways come back to rest, and the clocks to zero.
	const on = time < RACE.again[1] ? span(time, RACE.real - 0.5, RACE.real - 0.1, ...RACE.again) : 1;
	const ready = time < RACE.again[1] ? on : smoothstep(RACE.again[1], RACE.slow - 0.1, time);
	return {
		...LINKS_STILL,
		cable: 1,
		route: 1,
		strength: 1,
		height: 1 - smoothstep(RACE.open[0], RACE.open[0] + 0.8, time),
		elapsed: clocks ? Math.max(clocks.space, clocks.glass) : 0,
		space: clocks ? ready : 0,
		glass: clocks ? ready : 0,
		// In real time the light covers most of the ocean while the eye keeps one image.
		tail: clocks?.slower === 1 ? 33 : 2.4,
		lanes: easeInOut(ramp(time, ...RACE.open)) * (1 - easeInOut(ramp(time, ...RACE.close))),
		beat: time - RACE.beats
	};
}

/** Seconds of the step `both`: a thousand requests on the globe. */
export const BOTH = {
	out: [0, 4.4],
	crowd: [4, 5.6],
	down: [8.6, 11],
	run: [11, 19.5],
	end: 21
} as const;
export function bothAt(time: number): LinkScene {
	const ways = 1 - smoothstep(0.6, 2.6, time);
	return {
		...LINKS_STILL,
		cable: 1,
		route: 1,
		strength: ways,
		crowd: smoothstep(...BOTH.crowd, time),
		down: easeInOut(ramp(time, ...BOTH.down)),
		run: ramp(time, ...BOTH.run)
	};
}

/** Seconds of the step `message`. */
export const MESSAGE = {
	sent: [4.4, 19],
	/** The camera goes to the ship, to the way through space, over the ocean, to the server, and back out. */
	moves: [
		[0, 4],
		[5, 7.6],
		[9.8, 13],
		[15.2, 18.4],
		[20, 23.6]
	],
	end: 26
} as const;
const sending = (time: number) => {
	const k = ramp(time, ...MESSAGE.sent);
	return lerp(k, easeInOut(k), 0.35);
};
export function messageAt(time: number): LinkScene {
	return {
		...LINKS_STILL,
		// Gone before its name, 'Illustrative places', leaves the picture with the ground that it stands on.
		crowd: 1 - smoothstep(0, 0.9, time),
		down: 1,
		run: 1,
		message: smoothstep(2.6, 4, time),
		sent: sending(time)
	};
}

// ── Cameras ─────────────────────────────────────────────────────────────────

type RoomOf = (frame: Frame) => Room;
/** A pose that is worked out once for every size of the window and of the room in it. */
function kept(make: (frame: Frame, room: RoomOf) => Pose): (frame: Frame, room?: RoomOf) => Pose {
	const made = new Map<string, Pose>();
	return (frame, room = roomBeside) => {
		const { left, right, top, bottom } = room(frame);
		const key = [frame.width, frame.height, left, right, top, bottom].join();
		let pose = made.get(key);
		if (!pose) {
			if (made.size > 8) made.clear();
			made.set(key, (pose = make(frame, room)));
		}
		return clonePose(pose);
	};
}
const middleOf = (room: Room) => ({
	shiftX: (room.left + room.right) / 2 - 0.5,
	shiftY: 0.5 - (room.top + room.bottom) / 2
});
const M = 1e6;

/** Along the chain, from behind and to one side: how far the camera stands, so that one link fits. */
const followAt = (frame: Frame) =>
	frame.portrait ? { aside: -16, el: 34, dist: 5.6 * M } : { aside: -52, el: 17, dist: 3.5 * M };
const _p = new Vector3();
const _q = new Vector3();
function following(frame: Frame, hop: number): Pose {
	const { aside, el, dist } = followAt(frame);
	const focus = onChain(hop, START);
	const up = _p.copy(focus).normalize();
	const lat = Math.asin(up.y) / DEG;
	const lon = Math.atan2(-up.z, up.x) / DEG;
	const local = surfaceFrame(lat, lon, 1);
	// The bearing of the flight, averaged over the chain, so that the camera keeps its side.
	_q.subVectors(onChain(Math.min(3, hop + 1), START, _q), onChain(Math.max(0, hop - 1), START));
	const bearing = Math.atan2(_q.dot(local.east), _q.dot(local.north)) / DEG;
	return { focus, dist, quat: lookFrom(local, bearing + 180 + aside, el), ...middleOf(roomBeside(frame)) };
}
const followed = track([
	[1.6, 0.42],
	[4, 0.95],
	[6, 1.95],
	[8.4, 2.7]
]);
/** The net in which `lasers` ends. */
const netView = (frame: Frame, time: number): Pose =>
	over(frame, { lat: 20, lon: 168 + 1.1 * Math.max(0, time - LASERS.out[1]), size: 0.86 });
export function lasersView(frame: Frame, time: number): Pose {
	const near = following(frame, followed(time));
	const k = easeInOut(ramp(time, ...LASERS.out));
	if (k <= 0) return near;
	return blendPose(near, netView(frame, time), k, clonePose(near), smoothstep(0, 0.8, k));
}

/** Axes of the globe as `frameShot` has them, in radii: east, up, south. */
const onGlobe = (v: Vector3): Triple => [v.z / EARTH_RADIUS, v.y / EARTH_RADIUS, -v.x / EARTH_RADIUS];
/**
 * Both ways in one picture: the camera stands low over the ocean, so that the way through space rises
 * above the edge of the globe, at its true height, while both cities can still be seen. Nearer, the
 * edge would hide them; from the far north or from above, the height would vanish.
 */
const pacificLow = kept((frame, room) => {
	const R = EARTH_RADIUS;
	const lat = frame.portrait ? -13 : -2;
	const lon = 180.5;
	const { space } = theWays();
	const points = [TAIPEI, LOS_ANGELES].map((c) => onGlobe(geoToUnit(c.lat, c.lon).multiplyScalar(R)));
	for (const s of space.segments) points.push(onGlobe(s.to));
	// Some sea below the cable, and room above the arc for its name.
	points.push(onGlobe(geoToUnit(frame.portrait ? -24 : 3, lon).multiplyScalar(R)));
	points.push(onGlobe(space.segments[4]!.to.clone().multiplyScalar(frame.portrait ? 1.16 : 1.06)));
	const shot = frameShot(frame, { points, middle: [0, 0, 0], az: -lon, el: lat, room });
	// A little farther back than would be enough: the names of the cities need room beside them.
	return {
		focus: ORIGIN.clone(),
		dist: shot.dist * (frame.portrait ? 1.08 : 1.12) * R,
		quat: lookFrom(globeFrame, -lon, lat),
		shiftX: shot.shiftX - (frame.portrait ? 0 : 0.018),
		shiftY: shot.shiftY
	};
});
/**
 * Where the words end in the rest of `race`, in a tall window: three sentences, the lead and its remark, in
 * the sizes of `Captions.svelte` and `Figures.svelte`. CSS pixels from the upper edge.
 */
const wordsEnd = ({ width }: Frame): number => {
	const line = clamp(0.066 * width, 25, 42);
	return 176 + 5.74 * line;
};
/** Below the words there is room for their paper, the name of the way through space, and its pole. */
const NAME_ROOM = 94;
/** On a phone on its side the name stands below the buttons, with a short pole. */
const NAME_LOW = 102;
/**
 * The same camera for the tour. Where words or buttons are above the globe it stands low enough for the
 * name of the way through space, which says that this way is illustrative.
 */
function pacific(frame: Frame): Pose {
	const pose = pacificLow(frame);
	if (!frame.portrait && !frame.short) return pose;
	const least = frame.portrait ? wordsEnd(frame) + NAME_ROOM : NAME_LOW;
	_p.copy(theWays().space.segments[4]!.from);
	const high = _p.dot(_q.set(0, 1, 0).applyQuaternion(pose.quat));
	const depth = pose.dist - _p.dot(_q.set(0, 0, 1).applyQuaternion(pose.quat));
	const top = 0.5 - pose.shiftY - high / (2 * Math.tan((FOV_DEG / 2) * DEG) * depth);
	pose.shiftY -= Math.max(0, least / frame.height - top);
	return pose;
}
export function pathsView(frame: Frame, time: number): Pose {
	const low = pacific(frame);
	const k = easeInOut(ramp(time, ...PATHS.turn));
	if (k >= 1) return low;
	const from = netView(frame, LASERS.end);
	return blendPose(from, low, k, clonePose(from));
}
/** The race needs a camera that keeps still. */
export const raceView = (frame: Frame, _time: number): Pose => pacific(frame);

/**
 * The camera for another pair. It stands to the side of the way, towards the equator, so that the way over
 * satellites lies outside the edge of the globe, and is the one of many that shows the height of the orbit
 * largest while all of both ways can be seen. It looks from so far that the globe is not distorted at the
 * edge of the picture.
 */
function pairLow(pair: number): (frame: Frame, room?: RoomOf) => Pose {
	return kept((frame, room) => {
		const { glass, space } = waysOf(pair);
		const R = EARTH_RADIUS;
		const [a, b] = [glass.segments[0]!.from, glass.segments.at(-1)!.to].map((v) => v.clone().normalize());
		const middle = a!.clone().add(b!).normalize();
		const aside = a!.clone().cross(b!).normalize();
		if (aside.y * middle.y > 0) aside.negate();
		const seen: Vector3[] = [];
		for (let k = 0; k <= 24; k++)
			for (const path of [glass, space]) seen.push(placeOn(path, (path.delay * k) / 24, new Vector3()));
		for (const s of space.segments) seen.push(s.to.clone());
		const points = seen.map(onGlobe);
		const top = space.segments[summitOf(space)]!.from;
		const foot = top.clone().setLength(R);
		const { left, right, top: upper, bottom } = room(frame);
		const eye = new Vector3();
		let [best, pose]: [number, Pose | null] = [-1, null];
		for (let tilt = 4; tilt <= 76; tilt += 3)
			for (let far = 1; far < 2.6; far *= 1.12) {
				eye
					.copy(middle)
					.multiplyScalar(Math.cos(tilt * DEG))
					.addScaledVector(aside, Math.sin(tilt * DEG));
				const { lat, lon } = geo(eye);
				const shot = frameShot(frame, { points, middle: [0, 0, 0], az: -lon, el: lat, far, room });
				const askew = Math.hypot(
					(shot.shiftX - (left + right) / 2 + 0.5) * frame.aspect,
					shot.shiftY - 0.5 + (upper + bottom) / 2
				);
				if (askew > 0.55) continue;
				eye.multiplyScalar(shot.dist * R);
				if (seen.some((p) => hidden(p, eye))) continue;
				const high = _p.copy(top).sub(eye).angleTo(_q.copy(foot).sub(eye));
				if (high <= best) continue;
				best = high;
				pose = {
					focus: ORIGIN.clone(),
					dist: shot.dist * 1.06 * R,
					quat: lookFrom(globeFrame, -lon, lat),
					shiftX: shot.shiftX,
					shiftY: shot.shiftY
				};
			}
		if (!pose) throw new Error('no camera for this pair');
		return pose;
	});
}
/** Whether the Earth stands between a point and the camera, or nearly so. Metres. */
function hidden(point: Vector3, eye: Vector3): boolean {
	const way = _q.subVectors(point, eye);
	const along = -eye.dot(way) / way.lengthSq();
	// A point on the ground is seen when the ground there still faces the camera a little.
	if (along >= 1) return -way.dot(point) / (way.length() * point.length()) < 0.05;
	return _p.copy(eye).addScaledVector(way, along).length() < EARTH_RADIUS * 1.002;
}
/**
 * The camera for two cities that are less far apart than the satellite is high: from the side, with the
 * ground between them as its focus. Seen from above the satellite would seem to lie on the map.
 */
function pairNear(pair: number): (frame: Frame, room?: RoomOf) => Pose {
	return kept((frame, room) => {
		const { glass, space } = waysOf(pair);
		const points = [glass, space].flatMap(({ segments }) => segments.flatMap(({ from, to }) => [from, to]));
		const { lat, lon } = geo(glass.segments[0]!.from.clone().add(glass.segments.at(-1)!.to));
		return shotOf(frame, lat, lon, 24, points, 1.15, { az: 205, room });
	});
}
/** Whether the cities of a pair are so close together that its camera turns around a place on the ground. */
export function isNear(pair: number): boolean {
	const { from, to } = PAIRS[pairAt(pair)]!;
	return (
		geoToUnit(from.lat, from.lon).distanceTo(geoToUnit(to.lat, to.lon)) * EARTH_RADIUS < LICENSED.altitude
	);
}
const pairCameras = PAIRS.map((_, i) => (i === 0 ? pacificLow : isNear(i) ? pairNear(i) : pairLow(i)));
/** Both ways of a pair in one picture. Unless it is near, the focus is the middle of the Earth, to turn it. */
export const pairView = (frame: Frame, pair: number, room: RoomOf = roomBeside): Pose =>
	pairCameras[pairAt(pair)]!(frame, room);

/** Asia from above: most of the thousand places are there. */
const CROWD = { lat: 24, lon: 108, size: 0.94 } as const;
const crowdView = (frame: Frame): Pose => over(frame, CROWD);
export function bothView(frame: Frame, time: number): Pose {
	const from = pacific(frame);
	return blendPose(from, crowdView(frame), easeInOut(ramp(time, ...BOTH.out)), clonePose(from));
}

/** The nearest camera at a bearing that has all points inside the free part of the window. */
function shotOf(
	frame: Frame,
	lat: number,
	lon: number,
	el: number,
	points: readonly Vector3[],
	far = 1,
	{ az = 180, room = roomBeside }: { az?: number; room?: RoomOf } = {}
): Pose {
	const ground = surfaceFrame(lat, lon, EARTH_RADIUS);
	const { origin, east, up, north } = ground;
	const at = points.map((p): Triple => {
		_q.subVectors(p, origin).divideScalar(EARTH_RADIUS);
		return [_q.dot(east), _q.dot(up), -_q.dot(north)];
	});
	const { dist, shiftX, shiftY } = frameShot(frame, { points: at, middle: [0, 0, 0], az, el, room });
	return { focus: origin, dist: dist * far * EARTH_RADIUS, quat: lookFrom(ground, az, el), shiftX, shiftY };
}
const inSea = (shares: readonly number[]) =>
	shares.map((k) => PACIFIC_LINE.point(k, new Vector3()).multiplyScalar(EARTH_RADIUS));
/** Four pictures for the message: the ship, the way through space, the ocean, and the server. */
const shipView = kept((frame) => {
	const { ship, first } = course().stops;
	const { lat, lon } = geo(ship);
	return shotOf(frame, lat + 1, lon + 1, 14, [ship, first], frame.portrait ? 1.25 : 1.7);
});
const spaceView = kept((frame) => {
	const { ship, first, second, station, shore } = course().stops;
	const { lat, lon } = geo(ship.clone().add(station));
	return shotOf(frame, lat, lon, frame.portrait ? 40 : 20, [ship, first, second, station, shore], 1.1);
});
const oceanView = kept((frame) => {
	const { shore, beach } = course().stops;
	const points = [shore, beach, ...inSea([0.2, 0.35, 0.5, 0.65, 0.8])];
	return shotOf(frame, 34, 186, frame.portrait ? 66 : 48, points, 1.04);
});
const homeView = kept((frame) => {
	const { beach, server } = course().stops;
	const { lat, lon } = geo(server);
	// On a tall window the horizon comes down below the text.
	const [el, far] = frame.portrait ? [26, 1.25] : [58, 1.1];
	return shotOf(frame, lat, lon + 2, el, [beach, server, ...inSea([0.02, 0.07])], far);
});
/**
 * The last picture: the whole course of the message, and everything that it used. Seen from so far south the
 * height of the satellites lifts their link off the cable. The step after it begins here.
 */
export const WHOLE = { lat: 8, lon: 186, size: 0.96 } as const;
const wholeView = (frame: Frame): Pose => over(frame, WHOLE);
const shots = [crowdView, shipView, spaceView, oceanView, homeView, wholeView];
export function messageView(frame: Frame, time: number): Pose {
	const moves = MESSAGE.moves;
	let i = moves.length - 1;
	while (i > 0 && time < moves[i]![0]) i--;
	const [start, end] = moves[i]!;
	const k = easeInOut(ramp(time, start, end));
	const from = shots[i]!(frame);
	return k <= 0 ? from : blendPose(from, shots[i + 1]!(frame), k, clonePose(from));
}

// ── The drawing with two lanes ──────────────────────────────────────────────

/** A bar on screen in CSS pixels: its middle, half its length and height, and its direction. */
export interface Bar {
	x: number;
	y: number;
	half: number;
	high: number;
	turn: number;
}
/** Where the two lanes lie when the drawing is open: empty space above, as in the picture behind them. */
export function lanesIn(frame: Frame): { readonly space: Bar; readonly glass: Bar } {
	const room = roomBeside(frame);
	const x = ((room.left + room.right) / 2) * frame.width;
	const y = ((room.top + room.bottom) / 2) * frame.height;
	const half = Math.min(440, ((room.right - room.left) / 2) * frame.width * 0.96);
	const high = clamp(half * 0.11, 21, 48);
	const apart = Math.min(high * 2.4, (room.bottom - room.top) * frame.height * 0.2);
	return {
		space: { x, y: y - apart, half, high, turn: 0 },
		glass: { x, y: y + apart, half, high, turn: 0 }
	};
}
/** How far light has come in a lane `beat` seconds after the drawing began to run: shares of its length. */
export function lightIn(lane: 'space' | 'glass', beat: number, slower: number): number {
	if (beat < 0) return -1;
	const since = beat % BEAT.every;
	return since / BEAT.crossing / (lane === 'glass' ? slower : 1);
}

// ── Names ───────────────────────────────────────────────────────────────────

const geo = (v: Vector3, lift = 0) => {
	const r = v.length();
	return {
		lat: Math.asin(v.y / r) / DEG,
		lon: Math.atan2(-v.z, v.x) / DEG,
		up: Math.max(0, r - EARTH_RADIUS) + lift
	};
};
const shareOfSea = (k: number) => geo(PACIFIC_LINE.point(k, new Vector3()).multiplyScalar(EARTH_RADIUS));
/** Seconds that names stay after the end of a step: it rests with them until the visitor goes on. */
export const STAY = 600;
/** Places for the names of things, by step. `links:` is for the anchors of the actor. */
export const linkMarks = once(() => {
	const { space } = theWays();
	const top = geo(space.segments[4]!.from);
	const cities = [
		{ id: 'taipei', at: { lat: TAIPEI.lat, lon: TAIPEI.lon } },
		{ id: 'los-angeles', at: { lat: LOS_ANGELES.lat, lon: LOS_ANGELES.lon } }
	];
	// In the open sea below the cable: above it the name would cover the way through space.
	const inOcean = { at: shareOfSea(0.9), side: 'left' } as const;
	const { ship, first, station, server } = course().stops;
	const paths: Mark[] = [
		{ ...cities[0]!, from: 3.2, to: PATHS.end + STAY },
		{ ...cities[1]!, from: 4.8, to: PATHS.end + STAY },
		{ id: 'links.cable', ...inOcean, from: PATHS.cable[1], to: PATHS.end + STAY },
		{ id: 'links.space', at: top, from: PATHS.route[1], to: PATHS.height[1] },
		// The name of the way also says its height. A name at the line of the height would cover the way, or
		// stand on the cable and read as the length of it.
		{ id: 'links.space.high', at: top, from: PATHS.height[1], to: PATHS.end + STAY }
	];
	// First the two names say how long each way is, and on arrival also how long the light took.
	const home = arrivals();
	const told = (way: 'space' | 'cable', place: Pick<Mark, 'at' | 'side'>, arrived: number): Mark[] => [
		{ id: `links.${way}.length`, ...place, from: RACE.close[1], to: arrived },
		{ id: `links.${way}.result`, ...place, from: arrived, to: RACE.end + STAY }
	];
	const race: Mark[] = [
		{ id: 'links.lane-space', at: 'links:lane-space', from: RACE.open[1], to: RACE.close[0] },
		{ id: 'links.lane-glass', at: 'links:lane-glass', from: RACE.open[1], to: RACE.close[0] },
		...cities.map((c) => ({ ...c, from: RACE.close[1], to: RACE.end + STAY })),
		...told('space', { at: top }, home.space),
		...told('cable', inOcean, home.glass)
	];
	const sent = (leg: LegId) => {
		const { from } = course().legs.find((l) => l.id === leg)!;
		let t: number = MESSAGE.sent[0];
		while (sending(t) < from) t += 0.05;
		return t;
	};
	const message: Mark[] = [
		{ id: 'links.ship', at: geo(ship), from: MESSAGE.moves[0][1] - 0.4, to: sent('down') },
		{ id: 'links.satellite', at: geo(first), from: sent('between') - 0.4, to: sent('land') + 0.6 },
		{ id: 'links.station', at: geo(station), from: sent('land') - 0.5, to: sent('sea') + 1 },
		{ id: 'links.cable', at: shareOfSea(0.5), from: sent('sea') + 2.4, to: MESSAGE.end + STAY },
		{ id: 'links.server', at: geo(server), from: sent('home'), to: MESSAGE.end + STAY }
	];
	// One disc says what all of them are.
	const both: Mark[] = [
		{ id: 'links.arrived', at: geo(cityAt(NAMED)), from: BOTH.run[1] - 1.5, to: BOTH.end + STAY }
	];
	return { paths, race, both, message };
});
