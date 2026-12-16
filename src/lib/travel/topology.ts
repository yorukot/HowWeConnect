/**
 * The networks of "How data travels": as lines on the land, and as a diagram above it.
 *
 * Every link has two shapes. The physical one lies on the ground: in greater Taipei along
 * main roads, between cities along the general lie of the land. The logical one is a flat
 * arc in the layer of its network, some kilometres up. Both have the same number of points,
 * so one can turn into the other. The networks are invented
 * (research/network-interconnection/topology.json); only the cities are real.
 *
 * Positions are metres in the frame of the neighbourhood (`QUARTER`): x east, y up, z south,
 * with the curve of the Earth included, so far places lie below the plane.
 */
import { Vector3 } from 'three';
import routes from '../data/travel-routes.json';
import topology from '../data/travel-topology.json';
import { EARTH_RADIUS } from '../physics/facts';
import { DEG, geoToUnit, lerp, saturate, smoothstep } from '../world/math';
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
export function decodeSteps(steps: ArrayLike<number>, grid: number): [number, number][] {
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

// ── The graph ───────────────────────────────────────────────────────────────

export type NetworkId = 'a' | 'b' | 'c' | 'd' | 'e' | 'f';
export type Relation = 'internal' | 'private-interconnection' | 'transit' | 'exchange-port';

export interface WebNode {
	readonly id: string;
	readonly kind: string;
	/** Null for the exchange point, which belongs to none of them. */
	readonly network: NetworkId | null;
	readonly city: string;
	/** On the ground, and in the diagram. */
	readonly ground: Vector3;
	readonly place: Vector3;
	/** The same two on the plane, for drawing between them. */
	readonly groundAt: readonly [number, number];
	readonly placeAt: readonly [number, number];
	readonly up: number;
}

export interface WebLink {
	readonly id: string;
	readonly from: string;
	readonly to: string;
	readonly relation: Relation;
}

/** Order in which the networks come into view; the first is that of the visitor. */
export const NETWORKS: readonly NetworkId[] = topology.networks.map((n) => n.id as NetworkId);
/** Height of the layer of each network in metres. Where they meet, lines climb or descend. */
export const LAYER: Record<NetworkId, number> = {
	a: 8_000,
	b: 13_000,
	c: 11_000,
	d: 23_000,
	e: 18_000,
	f: 28_000
};
const EXCHANGE_UP = 17_000;
/** Marks of one city stand this many times further apart than the topology proposes. */
const SPREAD = 1.75;

const CORE = routes.districts[routes.core as keyof typeof routes.districts] as [string, number, number];
/** The middle of the visitor's network on the ground is across the city from the neighbourhood. */
const ON_GROUND: Record<string, [number, number]> = {
	'a-tpe-core': geoToPlane(CORE[1], CORE[2]),
	'a-tpe-access': [-420, -5.4]
};

export const NODES: readonly WebNode[] = topology.nodes.map((n) => {
	const network = n.network as NetworkId | null;
	const [x, y] = geoToPlane(n.lat, n.lon);
	const up = network ? LAYER[network] : EXCHANGE_UP;
	const placeAt: [number, number] = [
		x + n.drawingOffsetKm[0]! * 1000 * SPREAD,
		y + n.drawingOffsetKm[1]! * 1000 * SPREAD
	];
	const groundAt = ON_GROUND[n.id] ?? [x, y];
	return {
		id: n.id,
		kind: n.kind,
		network,
		city: n.city,
		ground: planeToLocal(...groundAt),
		place: planeToLocal(...placeAt, up),
		groundAt,
		placeAt,
		up
	};
});
const byId = new Map(NODES.map((n) => [n.id, n]));
export const node = (id: string): WebNode => byId.get(id)!;

export const LINKS: readonly WebLink[] = topology.links as WebLink[];
export const EXCHANGE = node(topology.exchange.node);
export const PARTICIPANTS = topology.exchange.participants as NetworkId[];

// ── The exchange point: a shared table, with a port for each participant ────

/** Radius of the ring in metres. */
export const FABRIC_RADIUS = 7_600;

const portLinks = LINKS.filter((l) => l.relation === 'exchange-port');
/** Where each participant reaches the ring: on the side it comes from, at least this far apart. */
const APART = 66 * DEG;
const portAngles = (() => {
	const list = portLinks
		.map(({ from }) => {
			const [x, y] = node(from).placeAt;
			return { from, angle: Math.atan2(y - EXCHANGE.placeAt[1], x - EXCHANGE.placeAt[0]) };
		})
		.sort((a, b) => a.angle - b.angle);
	// Neighbours push each other away until nobody is crowded.
	for (let k = 0; k < 60; k++)
		list.forEach((a, i) => {
			const b = list[(i + 1) % list.length]!;
			const gap = (b.angle - a.angle + 4 * Math.PI) % (2 * Math.PI);
			const push = Math.max(0, APART - gap) / 2;
			a.angle -= push;
			b.angle += push;
		});
	return new Map(list.map((p) => [p.from, p.angle]));
})();
const portAt = (from: string): [number, number] => {
	const a = portAngles.get(from)!;
	return [
		EXCHANGE.placeAt[0] + Math.cos(a) * FABRIC_RADIUS,
		EXCHANGE.placeAt[1] + Math.sin(a) * FABRIC_RADIUS
	];
};
export const PORTS = portLinks.map(({ from }) => ({
	network: node(from).network!,
	at: planeToLocal(...portAt(from), EXCHANGE_UP)
}));

// ── Shapes ──────────────────────────────────────────────────────────────────

type Plane = readonly [number, number];
/** A line on the plane with a height at every point. */
interface Course {
	at: Plane[];
	up: number[];
}

/** Points of an arc between two marks of the diagram. */
const FINE = 28;
function arc(a: Plane, aUp: number, b: Plane, bUp: number, n = FINE, rise = 0.07): Course {
	const apex = rise * Math.hypot(b[0] - a[0], b[1] - a[1]);
	const out: Course = { at: [], up: [] };
	for (let i = 0; i <= n; i++) {
		const t = i / n;
		out.at.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]);
		out.up.push(lerp(aUp, bUp, t) + apex * 4 * t * (1 - t));
	}
	return out;
}

/** Share of the length of a line at which each of its points lies. */
function shares(at: readonly Plane[]): number[] {
	const out = [0];
	for (let i = 1; i < at.length; i++)
		out.push(out[i - 1]! + Math.hypot(at[i]![0] - at[i - 1]![0], at[i]![1] - at[i - 1]![1]));
	const length = out.at(-1)! || 1;
	return out.map((s) => s / length);
}

function sample(c: Course, at: readonly number[], t: number): { at: [number, number]; up: number } {
	let i = 1;
	while (i < at.length - 1 && at[i]! < t) i++;
	const k = saturate((t - at[i - 1]!) / (at[i]! - at[i - 1]! || 1));
	const [p, q] = [c.at[i - 1]!, c.at[i]!];
	return { at: [lerp(p[0], q[0], k), lerp(p[1], q[1], k)], up: lerp(c.up[i - 1]!, c.up[i]!, k) };
}

/** A link in both of its shapes, point for point. */
export interface Shape {
	readonly physical: readonly Vector3[];
	readonly logical: readonly Vector3[];
	/** Share of the length of the logical shape at every point. */
	readonly share: readonly number[];
}

function shape(physical: Course, logical: Course): Shape {
	const [a, b] = [shares(physical.at), shares(logical.at)];
	// The bends of both, without those that fall on top of each other.
	const share = [...a, ...b].sort((x, y) => x - y).filter((s, i, all) => i === 0 || s - all[i - 1]! > 1e-5);
	const lift = (c: Course, at: readonly number[]) =>
		share.map((t) => {
			const p = sample(c, at, t);
			return planeToLocal(...p.at, p.up);
		});
	return { physical: lift(physical, a), logical: lift(logical, b), share };
}

const grounded = (steps: readonly number[], grid: number): Course => {
	const at = decodeSteps(steps, grid);
	return { at, up: at.map(() => 0) };
};
const joined = (parts: readonly Course[]): Course => ({
	at: parts.flatMap((p, i) => (i ? p.at.slice(1) : p.at)),
	up: parts.flatMap((p, i) => (i ? p.up.slice(1) : p.up))
});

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
	const all = routes.metro.links.map((l) => ({ ...l, course: grounded(l.points, routes.metro.grid) }));
	const own = new Set<string>();
	for (let at: string | undefined = routes.core; at && at !== 'exchange';) {
		own.add(at);
		const goal: string = at;
		at = all.find((l) => l.to === goal && l.load > 0)?.from;
	}
	return all
		.map(({ from, to, load, start, course }) => {
			const length = course.at.reduce(
				(sum, p, i) => (i ? sum + Math.hypot(p[0] - course.at[i - 1]![0], p[1] - course.at[i - 1]![1]) : 0),
				0
			);
			return { from, to, load, start, length, own: own.has(to) && load > 0, course };
		})
		.sort((a, b) => a.start - b.start);
})();
/** The districts it reaches, each at the end of the line that comes first. */
export const DISTRICTS = METRO.filter((l) => l.load > 0).map((l) => {
	const name = routes.districts[l.to as keyof typeof routes.districts][0] as string;
	return { id: l.to, name, link: l, ground: planeToLocal(...l.course.at.at(-1)!) };
});
/** Metres from the exchange to the farthest end. */
export const METRO_REACH = Math.max(...METRO.map((l) => l.start + l.length));

const island = routes.island.links as Record<string, number[]>;
/** The way of a link over the land; a straight line where none is stored. */
function ground(link: WebLink): Course {
	const stored = island[link.id];
	if (stored) return grounded(stored, routes.island.grid);
	if (link.id === HOME_LINK) return joined(METRO.filter((l) => l.own).map((l) => l.course));
	const [a, b] = [node(link.from), node(link.to)];
	return { at: [a.groundAt, b.groundAt], up: [0, 0] };
}
/** From the access point of the visitor to the middle of the network. */
export const HOME_LINK = LINKS.find((l) => l.from === 'a-tpe-access')!.id;

function inDiagram(link: WebLink): Course {
	const [a, b] = [node(link.from), node(link.to)];
	if (link.relation === 'exchange-port')
		return arc(a.placeAt, a.up, portAt(link.from), EXCHANGE_UP, 14, 0.02);
	const short = link.relation !== 'internal' || a.city === b.city;
	return arc(a.placeAt, a.up, b.placeAt, b.up, short ? 14 : FINE, short ? 0.02 : 0.07);
}

export const SHAPES: ReadonlyMap<string, Shape> = new Map(
	LINKS.map((l) => [l.id, shape(ground(l), inDiagram(l))])
);

/**
 * The line from the city to the sea, which belongs to no link: on the land drawn freely along
 * the lie of the country, in the diagram on the arc towards Yilan, where the stored topology
 * ends, and from there down to the shore.
 */
export const SHORE_SHAPE: Shape = (() => {
	const coast = grounded(island.coast!, routes.island.grid);
	const [from, to] = [node('a-tpe-core'), node('a-iln-aggregation')];
	return shape(
		coast,
		joined([
			arc(from.placeAt, from.up, to.placeAt, to.up),
			arc(to.placeAt, to.up, coast.at.at(-1)!, 0, 14, 0)
		])
	);
})();

/** Each line of greater Taipei shrinks into the mark of its network as the diagram forms. */
export const METRO_SHAPES: readonly Shape[] = METRO.map(({ course }) => {
	const mark = node('a-tpe-core');
	const small = (p: Plane): [number, number] => [
		mark.placeAt[0] + (p[0] - mark.groundAt[0]) * 0.05,
		mark.placeAt[1] + (p[1] - mark.groundAt[1]) * 0.05
	];
	return {
		physical: course.at.map((p) => planeToLocal(...p)),
		logical: course.at.map((p) => planeToLocal(...small(p), mark.up)),
		share: shares(course.at)
	};
});

/** How much later than the middle of the visitor's network a point leaves the ground. */
export const lag = (logical: Vector3): number => {
	const { x, z } = node('a-tpe-core').place;
	return saturate(Math.hypot(logical.x - x, logical.z - z) / 420_000);
};
/** How far a point has gone from its place on the land to the one in the diagram. */
export const turned = (logical: number, later: number): number =>
	smoothstep(0, 1, logical * 1.5 - later * 0.5);

// ── Ways of the signal ──────────────────────────────────────────────────────

/**
 * - `home` from the exchange of the neighbourhood through the city to the middle of the network
 * - `peering` over the private interconnection into the next network
 * - `exchange` through the exchange point into another one
 * - `chosen` and `other` two ways to one destination; the chosen one is the longer
 * - `transit` to the network that has no connection of its own
 * - `coast` from the city along the land to the sea
 */
export type WebRouteId = 'home' | 'peering' | 'exchange' | 'chosen' | 'other' | 'transit' | 'coast';

const linkBetween = (a: string, b: string) =>
	LINKS.find((l) => (l.from === a && l.to === b) || (l.from === b && l.to === a))!;

/** Straight across the ring from one port to another. */
const across = (a: string, b: string): Course => arc(portAt(a), EXCHANGE_UP, portAt(b), EXCHANGE_UP, 8, 0);

/** Links one after the other, point for point the same as the links themselves. */
function chain(parts: readonly { shape: Pick<Shape, 'physical' | 'logical'>; back?: boolean }[]): Shape {
	const collect = (key: 'physical' | 'logical') =>
		parts.flatMap(({ shape: s, back }, i) => {
			const points = back ? [...s[key]].reverse() : s[key];
			return i ? points.slice(1) : points;
		});
	const [physical, logical] = [collect('physical'), collect('logical')];
	const { at, length } = new Path(logical);
	return { physical, logical, share: Array.from(at, (s) => s / length) };
}

function follow(nodes: readonly string[]): Shape {
	const parts: Parameters<typeof chain>[0][number][] = [];
	for (let i = 1; i < nodes.length; i++) {
		const link = linkBetween(nodes[i - 1]!, nodes[i]!);
		parts.push({ shape: SHAPES.get(link.id)!, back: link.from !== nodes[i - 1] });
		if (nodes[i] === EXCHANGE.id) {
			const { at, up } = across(nodes[i - 1]!, nodes[i + 1]!);
			const logical = at.map((p, k) => planeToLocal(...p, up[k]!));
			parts.push({ shape: { physical: logical.map(() => EXCHANGE.ground), logical } });
		}
	}
	return chain(parts);
}

const pathNodes = (id: string): string[] => topology.paths.find((p) => p.id === id)!.nodes as string[];
const several = topology.paths.find((p) => p.id === 'several-paths')!.alternatives!;

export const WEB_ROUTES: Record<WebRouteId, Shape> = {
	home: follow(pathNodes('home-to-core')),
	peering: follow(pathNodes('peering')),
	exchange: follow(pathNodes('exchange')),
	chosen: follow(several.find((p) => p.selected)!.nodes),
	other: follow(several.find((p) => !p.selected)!.nodes),
	transit: follow(pathNodes('through-transit')),
	coast: SHORE_SHAPE
};
/** Where both of two possible ways lead. */
export const DESTINATION = several.find((p) => p.selected)!.nodes.at(-1)!;
export const WEB_ROUTE_IDS = Object.keys(WEB_ROUTES) as WebRouteId[];

const made = new Map<string, Path>();
/**
 * A way of the signal as a line that can be followed, in the metres of the neighbourhood.
 * @param logical 0 on the ground, 1 in the diagram; kept for these two, worked out for others
 */
export function webPath(id: WebRouteId, logical: number): Path {
	const build = () => {
		const { physical, logical: above } = WEB_ROUTES[id];
		const points = physical.map((p, i) => p.clone().lerp(above[i]!, turned(logical, lag(above[i]!))));
		// On the ground the links of one city fall together in a point, which has no direction.
		return new Path(points.filter((p, i) => i === 0 || p.distanceTo(points[i - 1]!) > 0.01));
	};
	if (logical !== 0 && logical !== 1) return build();
	const key = `${id}:${logical}`;
	let path = made.get(key);
	if (!path) made.set(key, (path = build()));
	return path;
}

// ── State ───────────────────────────────────────────────────────────────────

/** The signal on one of its ways through the networks. */
export interface WebSignal {
	on: WebRouteId | '';
	/** How far it has come, as a share of the way. */
	at: number;
	/** 0 invisible, 1 as bright as it gets. */
	glow: number;
	/** How strongly the way behind it stays marked. */
	trail: number;
}

/** Everything that can change in the maps and the networks, as numbers from 0 to 1. */
export interface Web {
	/** The maps and all lines: 0 nothing, 1 all there. What is drawn depends on the height. */
	presence: number;
	/** Strength of roads, rivers and built-up areas, which step back behind a diagram. */
	land: number;
	/** The network of greater Taipei has grown out of the exchange. */
	metro: number;
	/** 0 lines on the land, 1 marks and arcs above it. */
	logical: number;
	/** 0 only the network of the visitor, 1 all six; they come one after the other. */
	networks: number;
	/** The private interconnection of two networks has been made, and the others step back. */
	peering: number;
	/** The exchange point is there with its five participants. */
	exchange: number;
	/** Up to 0.5 two possible ways to one destination appear alike, then one is chosen. */
	paths: number;
	/** All networks equally strong again, with every connection between them. */
	whole: number;
	/** Back on the land: only the line to the coast is left. */
	backbone: number;
	/** The marks of Los Angeles (first half) and Taipei (second half) on the globe. */
	places: number;
	/** The shore stands there with its sea; only seen from below some kilometres. */
	shore: number;
	/** Clear paper behind the column of text. */
	margin: number;
	/** Seconds that the sea has been moving. Not a share, but it blends like the others. */
	beat: number;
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
	logical: 0,
	networks: 0,
	peering: 0,
	exchange: 0,
	paths: 0,
	whole: 0,
	backbone: 0,
	places: 0,
	shore: 0,
	margin: 1,
	beat: 0,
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

/** How much a network is on show, apart from what the scene is about. */
export function networkShown(id: NetworkId, web: Web): number {
	const i = NETWORKS.indexOf(id);
	if (i === 0) return 1;
	const n = NETWORKS.length - 1;
	// Each takes twice its share of the time, so they overlap.
	return smoothstep(i - 1, i + 1, web.networks * (n + 1)) * smoothstep(0.35, 0.9, web.logical);
}

/** Networks that a scene is not about step back. */
export function networkFocus(id: NetworkId, web: Web): number {
	const apart = 1 - web.whole;
	const pair = id === 'a' || id === 'b' ? 1 : 0.3;
	const there = PARTICIPANTS.includes(id) ? 1 : 0.4;
	const peering = web.peering * (1 - web.exchange) * (1 - web.paths);
	const exchange = web.exchange * (1 - web.paths);
	const paths = saturate(web.paths * 4);
	return lerp(1, lerp(lerp(lerp(1, pair, peering), there, exchange), pair, paths), apart);
}

/** Steps from the first node of its network, for growing outwards. */
const DEPTH: ReadonlyMap<string, number> = (() => {
	const out = new Map<string, number>();
	for (const id of NETWORKS) {
		const inner = LINKS.filter((l) => l.relation === 'internal' && node(l.from).network === id);
		const first = NODES.find((n) => n.network === id && n.kind !== 'access') ?? node(inner[0]!.from);
		const seen = new Map([[first.id, 0]]);
		for (let changed = true; changed;) {
			changed = false;
			for (const l of inner) {
				const [a, b] = [seen.get(l.from), seen.get(l.to)];
				if (a !== undefined && b === undefined) seen.set(l.to, a + 1);
				else if (b !== undefined && a === undefined) seen.set(l.from, b + 1);
				else continue;
				changed = true;
			}
		}
		for (const [k, v] of seen) out.set(k, v);
	}
	return out;
})();

export function nodeLook(n: WebNode, web: Web): Look {
	if (!n.network) return { ink: smoothstep(0, 0.4, Math.max(web.exchange, web.whole)), grown: 1, strong: 1 };
	const shown = networkShown(n.network, web);
	const depth = DEPTH.get(n.id) ?? 0;
	const here =
		n.network === 'a'
			? smoothstep(0.25, 0.8, web.logical)
			: smoothstep(0.12 * depth, 0.12 * depth + 0.4, shown);
	const goal = n.id === DESTINATION ? smoothstep(0, 0.3, web.paths) * (1 - web.whole) : 0;
	return { ink: here * networkFocus(n.network, web) * (1 - web.backbone), grown: 1, strong: goal };
}

export function linkLook(l: WebLink, web: Web): Look {
	const [a, b] = [node(l.from), node(l.to)];
	const rest = 1 - web.backbone;
	const joins = (by: number) => smoothstep(0, 1, saturate(Math.max(by, web.whole)));
	switch (l.relation) {
		case 'internal': {
			const id = a.network!;
			const shown = networkShown(id, web);
			const from = 0.12 * Math.min(DEPTH.get(a.id) ?? 0, DEPTH.get(b.id) ?? 0);
			const focus = networkFocus(id, web);
			if (id !== 'a')
				return {
					ink: smoothstep(from, from + 0.2, shown) * focus * rest,
					grown: smoothstep(from, from + 0.5, shown),
					strong: 0
				};
			return { ink: smoothstep(0, 0.2, web.logical) * focus * rest, grown: 1, strong: 0 };
		}
		case 'private-interconnection': {
			const peering = l.id === PEERING_LINK ? web.peering : 0;
			const by = joins(peering);
			return { ink: by * rest, grown: by, strong: peering * (1 - web.whole) };
		}
		case 'transit':
			return { ink: web.whole * rest, grown: smoothstep(0, 1, web.whole), strong: 0 };
		case 'exchange-port': {
			const by = joins(web.exchange);
			const aside = lerp(
				1,
				0.45,
				web.paths * (1 - web.whole) * (a.network === 'a' || a.network === 'b' ? 0 : 1)
			);
			return {
				ink: by * rest * aside,
				grown: by,
				strong: web.exchange * (1 - web.paths) * (1 - web.whole) * 0.5
			};
		}
	}
}
/** A line of greater Taipei; they grow at one speed, as if something ran through them. */
export function metroLook(l: MetroLink, web: Web): Look {
	const front = web.metro * METRO_REACH;
	return {
		ink: (1 - smoothstep(0, 0.6, web.logical)) * (1 - web.backbone),
		grown: saturate((front - l.start) / l.length),
		strong: l.own ? 1 : 0
	};
}

const PEERING_LINK = linkBetween('a-txg-core', 'b-txg-core').id;
// ── Places for labels ───────────────────────────────────────────────────────

export type WebAnchorId =
	NetworkId | 'illustrative' | 'peering' | 'exchange' | 'paths' | 'taipei' | 'los-angeles';

const middle = (id: string) => {
	const { logical } = SHAPES.get(id)!;
	return logical[Math.floor(logical.length / 2)]!;
};
const NAMED: Record<NetworkId, string> = {
	a: 'a-ttt-aggregation',
	b: 'b-khh-aggregation',
	c: 'c-cyi-access',
	d: 'd-khh-core',
	e: 'e-txg-content',
	f: 'f-hun-aggregation'
};
const ANCHORS: Record<WebAnchorId, Vector3> = {
	a: node(NAMED.a).place,
	b: node(NAMED.b).place,
	c: node(NAMED.c).place,
	d: node(NAMED.d).place,
	e: node(NAMED.e).place,
	f: node(NAMED.f).place,
	// On the open sea beside the south of the island, clear of every line.
	illustrative: geoToLocal(22.35, 121.75),
	peering: middle(PEERING_LINK),
	exchange: EXCHANGE.place,
	paths: node(DESTINATION).place,
	taipei: geoToLocal(TAIPEI.lat, TAIPEI.lon),
	'los-angeles': geoToLocal(LOS_ANGELES.lat, LOS_ANGELES.lon)
};

/** Where a label belongs, in Earth-centred metres. */
export function webAnchor(id: WebAnchorId, out = new Vector3()): Vector3 {
	const p = ANCHORS[id];
	return inQuarter(p.x, p.y, p.z, out);
}
