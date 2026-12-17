/**
 * The lines of "How data travels" on the land: those that spread from the exchange over
 * greater Taipei, along main roads, and the one from the city to the sea, along the general
 * lie of the land. They are drawn freely and are not the course of any real cable.
 *
 * Positions are metres in the frame of the neighbourhood (`QUARTER`): x east, y up, z south,
 * with the curve of the Earth included, so far places lie below the plane.
 */
import { Vector3 } from 'three';
import routes from '../data/travel-routes.json';
import { EARTH_RADIUS } from '../physics/facts';
import { DEG, geoToUnit, lerp, saturate } from '../world/math';
import { Path } from './path';
import { inQuarter, QUARTER, QUARTER_LAT, QUARTER_LON } from './place';

// ── Places ──────────────────────────────────────────────────────────────────

/** Degrees of latitude in metres on the plane that the stored lines are measured on. */
const DEGREE = 111_194.93;
const SQUEEZE = Math.cos(QUARTER_LAT * DEG);

export interface Geo {
	lat: number;
	lon: number;
	/** Metres above the sphere. */
	up: number;
}

/** A place on the globe in the metres of the neighbourhood. */
export function geoToLocal(lat: number, lon: number, up = 0, out = new Vector3()): Vector3 {
	geoToUnit(lat, lon, out)
		.multiplyScalar(EARTH_RADIUS + up)
		.sub(QUARTER.origin);
	return out.set(out.dot(QUARTER.east), out.dot(QUARTER.up), -out.dot(QUARTER.north));
}

export function localToGeo(p: Vector3): Geo {
	const v = inQuarter(p.x, p.y, p.z);
	const r = v.length();
	return { lat: Math.asin(v.y / r) / DEG, lon: Math.atan2(-v.z, v.x) / DEG, up: r - EARTH_RADIUS };
}

/** Metres east and north of the neighbourhood on the plane of the stored lines. */
export const geoToPlane = (lat: number, lon: number): [number, number] => [
	(lon - QUARTER_LON) * DEGREE * SQUEEZE,
	(lat - QUARTER_LAT) * DEGREE
];
export const planeToLocal = (x: number, y: number, up = 0, out = new Vector3()): Vector3 =>
	geoToLocal(QUARTER_LAT + y / DEGREE, QUARTER_LON + x / (DEGREE * SQUEEZE), up, out);

/** Undoes the storage format: steps in units of a grid, east and north in turn. */
function decodeSteps(steps: ArrayLike<number>, grid: number): [number, number][] {
	const out: [number, number][] = [];
	let x = 0;
	let y = 0;
	for (let i = 0; i < steps.length; i += 2) {
		x += steps[i]!;
		y += steps[i + 1]!;
		out.push([x * grid, y * grid]);
	}
	return out;
}

/** The two ends of the question at the end of the part (places as on the globe's own hubs). */
export const TAIPEI: Geo = { lat: 25.04, lon: 121.57, up: 0 };
export const LOS_ANGELES: Geo = { lat: 34.05, lon: -118.24, up: 0 };
/**
 * Where the line along the land comes to the sea: a beach of Toucheng in Yilan. It has the
 * precision of the town; it is not the place of a landing station.
 */
export const SHORE: Geo = { lat: routes.coast[0]!, lon: routes.coast[1]!, up: 0 };

/** Outline of the main island, coarse, on the plane of the stored lines. */
export const OUTLINE = decodeSteps(routes.outline.points, routes.outline.grid);

// ── Lines ───────────────────────────────────────────────────────────────────

type Plane = readonly [number, number];
/** A line on the land, whose points lie on the plane of the stored lines. */
type Course = readonly Plane[];

const onLand = (course: Course): Vector3[] => course.map((p) => planeToLocal(...p));

export interface MetroLink {
	readonly from: string;
	readonly to: string;
	/** Districts that are reached through it; 0 for the links that only close a ring. */
	readonly load: number;
	/** Metres from the exchange to its start along the network. */
	readonly start: number;
	readonly length: number;
	/** It belongs to the connection of the visitor. */
	readonly own: boolean;
	readonly course: Course;
}

/** The network of greater Taipei, in the order in which it grows out of the exchange. */
export const METRO: readonly MetroLink[] = (() => {
	const all = routes.metro.links.map((l) => ({ ...l, course: decodeSteps(l.points, routes.metro.grid) }));
	const own = new Set<string>();
	for (let at: string | undefined = routes.core; at && at !== 'exchange';) {
		own.add(at);
		const goal: string = at;
		at = all.find((l) => l.to === goal && l.load > 0)?.from;
	}
	return all
		.map(({ from, to, load, start, course }) => {
			const length = course.reduce(
				(sum, p, i) => (i ? sum + Math.hypot(p[0] - course[i - 1]![0], p[1] - course[i - 1]![1]) : 0),
				0
			);
			return { from, to, load, start, length, own: own.has(to) && load > 0, course };
		})
		.sort((a, b) => a.start - b.start);
})();
/** The districts it reaches, each at the end of the line that comes first. */
export const DISTRICTS = METRO.filter((l) => l.load > 0).map((l) => {
	const name = routes.districts[l.to as keyof typeof routes.districts][0] as string;
	return { id: l.to, name, link: l, ground: planeToLocal(...l.course.at(-1)!) };
});
/** Metres from the exchange to the farthest end. */
export const METRO_REACH = Math.max(...METRO.map((l) => l.start + l.length));

// ── Ways of the signal ──────────────────────────────────────────────────────

/**
 * The stored line to the sea leaves the city from its edge. It is drawn from the place that the map
 * calls Taipei, and joins the stored one this many metres after its start.
 */
const JOINS = 9000;
const stored = new Path(onLand(decodeSteps(routes.island.links.coast, routes.island.grid)));

/**
 * - `home` from the exchange of the neighbourhood through the city to the middle of the network
 * - `coast` from the city along the land to the sea
 */
export type WebRouteId = 'home' | 'coast';

export const WEB_ROUTES: Readonly<Record<WebRouteId, Path>> = {
	home: new Path(onLand(METRO.filter((l) => l.own).flatMap((l, i) => (i ? l.course.slice(1) : l.course)))),
	coast: new Path([
		geoToLocal(TAIPEI.lat, TAIPEI.lon),
		...stored.points.filter((_, i) => stored.at[i]! > JOINS)
	])
};
export const WEB_ROUTE_IDS = Object.keys(WEB_ROUTES) as WebRouteId[];

// ── State ───────────────────────────────────────────────────────────────────

/** The signal on one of its ways. */
export interface WebSignal {
	on: WebRouteId | '';
	/** How far it has come, as a share of the way. */
	at: number;
	/** 0 invisible, 1 as bright as it gets. */
	glow: number;
	/** How strongly the way behind it stays marked. */
	trail: number;
}

/** Everything that can change in the maps and the lines on them, as numbers from 0 to 1. */
export interface Web {
	/** The maps and all lines: 0 nothing, 1 all there. What is drawn depends on the height. */
	presence: number;
	/** Strength of roads, rivers and built-up areas, which step back behind a diagram. */
	land: number;
	/** The network of greater Taipei has grown out of the exchange. */
	metro: number;
	/** The line has grown from the city to the coast, while the network of the city goes. */
	backbone: number;
	/** The marks of Los Angeles (first half) and Taipei (second half) on the globe. */
	places: number;
	/** Clear paper behind the column of text. */
	margin: number;
	signals: readonly [WebSignal, WebSignal];
}

export const webSignal = (on: WebSignal['on'] = '', at = 0, glow = on ? 1 : 0, trail = 0): WebSignal => ({
	on,
	at,
	glow,
	trail
});

export const WEB_STILL: Web = {
	presence: 0,
	land: 1,
	metro: 0,
	backbone: 0,
	places: 0,
	margin: 1,
	signals: [webSignal(), webSignal()]
};

const NUMBERS = (Object.keys(WEB_STILL) as (keyof Web)[]).filter(
	(k): k is Exclude<keyof Web, 'signals'> => k !== 'signals'
);

/** The state between two others; `out` may be one of them. Signals fade, they never leap. */
export function blendWeb(a: Web, b: Web, t: number, out: Web): Web {
	const k = saturate(t);
	for (const key of NUMBERS) out[key] = k >= 1 ? b[key] : lerp(a[key], b[key], k);
	out.signals = out.signals.map((_, i) => {
		const [p, q] = [a.signals[i]!, b.signals[i]!];
		if (k <= 0) return { ...p };
		if (k >= 1) return { ...q };
		if (p.on === q.on && Math.abs(p.at - q.at) < 0.06)
			return {
				on: q.on,
				at: lerp(p.at, q.at, k),
				glow: lerp(p.glow, q.glow, k),
				trail: lerp(p.trail, q.trail, k)
			};
		const s = k < 0.5 ? p : q;
		return { ...s, glow: s.glow * Math.abs(1 - 2 * k), trail: s.trail * Math.abs(1 - 2 * k) };
	}) as unknown as Web['signals'];
	return out;
}

/** How one line or mark looks at a moment. */
export interface Look {
	/** 0 invisible, 1 full ink. */
	ink: number;
	/** Share of its length that has been drawn, from its start. */
	grown: number;
	/** 0 an ordinary line or mark, 1 set apart. */
	strong: number;
}

/** A line of greater Taipei; they grow at one speed, as if something ran through them. */
export function metroLook(l: MetroLink, web: Web): Look {
	return {
		ink: 1 - web.backbone,
		grown: saturate((web.metro * METRO_REACH - l.start) / l.length),
		strong: l.own ? 1 : 0
	};
}
