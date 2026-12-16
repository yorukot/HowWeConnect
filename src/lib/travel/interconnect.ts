/**
 * "A network of networks" as a diagram: six invented networks round a table, and the shared
 * place in the middle of it, an Internet exchange point.
 *
 * Each network is a disc with a rim, a thing closed in itself, with a few pale lines of its
 * own. Strong lines run between networks only. Five lines of every network, one to each of
 * the others, can close up into a single one that ends at a port of the exchange: the same
 * line in two shapes, point for point.
 *
 * Positions are kilometres on the table: x to the right, y up, z towards the visitor, from
 * the middle of the table. It floats over the north of Taiwan and is level there. The
 * networks are invented; only the first one has a shape that was seen before, the lines of
 * greater Taipei (`METRO`).
 */
import { Quaternion, Vector3 } from 'three';
import { DEG, lerp, saturate, smoothstep } from '../world/math';
import layout from './layout/interconnect.json';
import { Path, rounded, type Triple } from './path';
import { inQuarter, QUARTER } from './place';
import { DISTRICTS, METRO, planeToLocal } from './topology';

// ── The table ───────────────────────────────────────────────────────────────

/** Compass bearing at which the visitor stands. */
export const TABLE_BEARING = 165;
/** Kilometres from the land up to the table. */
export const DROP = 26;
/** Metres in a kilometre of the table. */
export const KM = 1000;

/** Distance of the networks from the middle, to the sides and to the front. */
const RING = [68, 76] as const;

export type NetId = 'you' | 'video' | 'cloud' | 'university' | 'mobile' | 'other';

/** A mark inside a network: where it is, as a share of its radius, and how large. */
type Spot = readonly [x: number, z: number, size: 1 | 2 | 3];

interface Plan {
	id: NetId;
	/** Place round the table in degrees, clockwise from the far side. */
	angle: number;
	radius: number;
	colour: string;
	/** Where its name stands on the disc, as a share of its radius towards the visitor. */
	name: number;
	spots: readonly Spot[];
	/** Pairs of marks; −1 is the place on the rim where it meets others. */
	links: readonly (readonly [number, number])[];
}

/**
 * Round the table from the left front, which is also the order of their ports from left to
 * right. Blue belongs to the visitor and their provider; the others are quiet.
 */
const PLANS: readonly Plan[] = [
	{ id: 'you', angle: 212, radius: 24, colour: '#2454e6', name: 0.5, spots: [], links: [] },
	{
		id: 'video',
		angle: 270,
		radius: 21.5,
		colour: '#7257d5',
		name: 0.5,
		// Two stores, from which everything goes out.
		spots: [
			[0.34, -0.12, 3],
			[-0.3, -0.18, 3],
			[-0.02, -0.62, 1],
			[0.46, -0.58, 1],
			[-0.52, -0.58, 1],
			[-0.72, -0.02, 1],
			[0.02, 0.14, 1]
		],
		links: [
			[-1, 0],
			[0, 1],
			[0, 2],
			[0, 3],
			[1, 2],
			[1, 4],
			[1, 5],
			[0, 6],
			[1, 6]
		]
	},
	{
		id: 'cloud',
		angle: 328,
		radius: 23.5,
		colour: '#3e8e8a',
		name: -0.48,
		// Three halls, each joined to both others.
		spots: [
			[0.22, 0.34, 3],
			[-0.42, 0.3, 3],
			[-0.06, -0.06, 3],
			[0.56, 0.02, 1],
			[-0.7, 0.0, 1],
			[-0.14, 0.72, 1]
		],
		links: [
			[-1, 0],
			[0, 1],
			[1, 2],
			[0, 2],
			[0, 3],
			[1, 4],
			[1, 5],
			[0, 5]
		]
	},
	{
		id: 'university',
		angle: 32,
		radius: 19,
		colour: '#ad8a45',
		name: -0.46,
		// A tree: one middle, and the institutes.
		spots: [
			[-0.12, 0.3, 2],
			[0.36, 0.12, 1],
			[0.5, 0.46, 1],
			[0.14, 0.7, 1],
			[-0.46, -0.02, 1],
			[0.06, -0.06, 1],
			[-0.64, 0.3, 1]
		],
		links: [
			[-1, 0],
			[0, 1],
			[0, 2],
			[0, 3],
			[0, 4],
			[0, 5],
			[0, 6]
		]
	},
	{
		id: 'mobile',
		angle: 90,
		radius: 22.5,
		colour: '#4a4f54',
		name: 0.5,
		// Cells: masts at equal distances.
		spots: [
			[-0.18, -0.22, 2],
			[0.2, -0.22, 1],
			[0.58, -0.22, 1],
			[0.01, -0.56, 1],
			[0.39, -0.56, 1],
			[-0.37, -0.56, 1],
			[0.01, 0.12, 1],
			[0.39, 0.12, 1],
			[-0.37, 0.12, 1]
		],
		links: [
			[-1, 0],
			[0, 1],
			[1, 2],
			[0, 3],
			[3, 4],
			[0, 5],
			[0, 6],
			[6, 7],
			[0, 8],
			[1, 4]
		]
	},
	{
		id: 'other',
		angle: 148,
		radius: 22,
		colour: '#8a8f86',
		name: 0.5,
		// A ring through its towns, with branches.
		spots: [
			[-0.26, -0.42, 2],
			[0.2, -0.56, 1],
			[0.48, -0.2, 2],
			[0.12, 0.1, 1],
			[-0.36, 0.02, 1],
			[0.76, 0.02, 1],
			[0.56, -0.58, 1],
			[-0.68, -0.14, 1]
		],
		links: [
			[-1, 0],
			[0, 1],
			[1, 2],
			[2, 3],
			[3, 4],
			[4, 0],
			[2, 5],
			[2, 6],
			[4, 7]
		]
	}
];
export const NETS: readonly NetId[] = PLANS.map((p) => p.id);

/** One network on the table. */
export interface Island {
	readonly id: string;
	/** Its number among the six, or −1 for those that only join at the end. */
	readonly net: number;
	readonly x: number;
	readonly z: number;
	readonly radius: number;
	readonly colour: string;
	/** Unit vector to where it meets others. */
	readonly gate: readonly [number, number];
	/** When it comes into view among those of its kind, from 0 to 1. */
	readonly late: number;
	readonly spots: readonly { x: number; z: number; size: number }[];
	readonly links: readonly (readonly [number, number])[];
}

const round = (angle: number, radius: number): [number, number] => [
	Math.sin(angle * DEG) * radius,
	-Math.cos(angle * DEG) * radius
];

export const ISLANDS: readonly Island[] = PLANS.map((p, net) => {
	const [x, z] = [Math.sin(p.angle * DEG) * RING[0], -Math.cos(p.angle * DEG) * RING[1]];
	const far = Math.hypot(x, z);
	return {
		id: p.id,
		net,
		x,
		z,
		radius: p.radius,
		colour: p.colour,
		gate: [-x / far, -z / far],
		late: net / PLANS.length,
		spots: p.spots.map(([u, v, size]) => ({ x: x + u * p.radius, z: z + v * p.radius, size })),
		links: p.links
	};
});
export const island = (id: NetId): Island => ISLANDS[NETS.indexOf(id)]!;

// ── Where the table is in the world ─────────────────────────────────────────

const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (180 - TABLE_BEARING) * DEG);
/** The middle of the lines of greater Taipei, on the ground, in metres of the neighbourhood. */
const CITY = (() => {
	const all = METRO.flatMap((l) => l.course.at);
	const [x, y] = [0, 1].map((k) => {
		const v = all.map((p) => p[k]!);
		return (Math.min(...v) + Math.max(...v)) / 2;
	});
	return planeToLocal(x!, y!);
})();
/** The disc of the visitor's provider floats straight above the city whose lines it takes. */
const ORIGIN = (() => {
	const you = new Vector3(ISLANDS[0]!.x, 0, ISLANDS[0]!.z).applyQuaternion(turn).multiplyScalar(KM);
	return new Vector3(CITY.x, 0, CITY.z).sub(you).setY(DROP * KM);
})();

/** Kilometres on the table → metres of the neighbourhood. */
export const tableToLocal = (x: number, y: number, z: number, out = new Vector3()): Vector3 =>
	out.set(x, y, z).applyQuaternion(turn).multiplyScalar(KM).add(ORIGIN);
const back = turn.clone().invert();
/** Metres of the neighbourhood → kilometres on the table. */
export const localToTable = (p: Vector3, out = new Vector3()): Vector3 =>
	out.copy(p).sub(ORIGIN).divideScalar(KM).applyQuaternion(back);

/** Its middle in Earth-centred metres, and the turn of its axes. */
export const TABLE = {
	origin: inQuarter(ORIGIN.x, ORIGIN.y, ORIGIN.z),
	quat: QUARTER.quat.clone().multiply(turn)
};

// ── The network of the visitor's provider ───────────────────────────────────

/** The lines of the city are laid on the disc a little smaller, clear of the name. */
const SHRINK = (() => {
	const reach = Math.max(
		...METRO.flatMap((l) =>
			l.course.at.map((p) => {
				const q = planeToLocal(...p).sub(CITY);
				return Math.hypot(q.x, q.z) / KM;
			})
		)
	);
	return (ISLANDS[0]!.radius * 0.86) / reach;
})();

/** A point of the city on the land and on the disc, both in kilometres of the table. */
export interface Lifted {
	readonly land: Vector3;
	readonly disc: Vector3;
}
function lifted(x: number, y: number): Lifted {
	const land = localToTable(planeToLocal(x, y));
	const { x: cx, z: cz, radius } = ISLANDS[0]!;
	return {
		land,
		disc: new Vector3(cx + (land.x - cx) * SHRINK, LIFT, cz - radius * 0.13 + (land.z - cz) * SHRINK)
	};
}
/** Lines lie this far above a disc. */
export const LIFT = 0.25;

/** The lines of the city, and which of them belong to the visitor's own connection. */
export const CITY_LINES: readonly { own: boolean; points: readonly Lifted[] }[] = METRO.map((l) => ({
	own: l.own,
	points: l.course.at.map((p) => lifted(...p))
}));
export const CITY_MARKS: readonly Lifted[] = DISTRICTS.map((d) => lifted(...d.link.course.at.at(-1)!));

/** Where a network ends and others begin. */
export const gateOf = (i: Island, y = LIFT): Vector3 =>
	new Vector3(i.x + i.gate[0] * i.radius, y, i.z + i.gate[1] * i.radius);

// ── The room in the middle ──────────────────────────────────────────────────

const { scale: ROOM } = layout;
export const ROOM_SIZE = ROOM;
/** How far the middle of the room stands before that of the table, so that it covers no network. */
export const ROOM_BEFORE = layout.before;
/** A place in the room in kilometres of the table. */
export const inRoom = (x: number, y: number, z: number): Triple => [
	x * ROOM,
	y * ROOM,
	z * ROOM + ROOM_BEFORE
];
const portAt = (net: number): Triple => inRoom(layout.ports.x[net]!, layout.ports.y, layout.switch.z + 0.02);
/** Thickness of a cable, in kilometres of the table. */
export const CABLE = layout.cable * ROOM;

// ── Lines between networks ──────────────────────────────────────────────────

const AIR = 18;
const bezier = (p: readonly Vector3[], t: number): Vector3 => {
	const s = 1 - t;
	return new Vector3()
		.addScaledVector(p[0]!, s * s * s)
		.addScaledVector(p[1]!, 3 * s * s * t)
		.addScaledVector(p[2]!, 3 * s * t * t)
		.addScaledVector(p[3]!, t * t * t);
};

/** From the rim of a network through the air, over the rack and down to its port. */
function toPort(net: number): Vector3[] {
	const from = gateOf(ISLANDS[net]!);
	const port = portAt(net);
	const front = port[2] + 0.11 * ROOM;
	const top = new Vector3(port[0], layout.tray.y * ROOM, front);
	const along = top.clone().sub(from).setY(0).normalize();
	const arc = [
		from,
		from
			.clone()
			.addScaledVector(along, 9)
			.setY(LIFT + 6),
		top
			.clone()
			.addScaledVector(along, -15)
			.setY(top.y + 3.4),
		top
	];
	const air = Array.from({ length: AIR }, (_, i) => bezier(arc, (i / AIR) * 0.96));
	const near = bezier(arc, 0.96);
	const down = rounded([near.toArray(), top.toArray(), [port[0], port[1], front], port], 0.09 * ROOM);
	return [...air, ...down];
}
const TO_PORT = ISLANDS.map((_, i) => toPort(i));

/**
 * Inside the switch, from one port to another. The case hides it, the signal shines through:
 * below the row of ports, where no cable hangs in front.
 */
function inside(a: number, b: number): Vector3[] {
	const [p, q] = [portAt(a), portAt(b)];
	const z = p[2] - 0.06 * ROOM;
	const y = layout.ports.inside * ROOM;
	return rounded([p, [p[0], p[1], z], [p[0], y, z], [q[0], y, z], [q[0], q[1], z], q], 0.022 * ROOM).slice(
		1,
		-1
	);
}

/** Two networks joined by a line of their own. */
function direct(a: Island, b: Island, rise = 0.11): (t: number) => Vector3 {
	const d = new Vector3(b.x - a.x, 0, b.z - a.z);
	const length = d.length();
	d.divideScalar(length);
	const gap = length - a.radius - b.radius;
	const [x, z] = [a.x + d.x * a.radius, a.z + d.z * a.radius];
	return (t) => new Vector3(x + d.x * gap * t, LIFT + rise * gap * 4 * t * (1 - t), z + d.z * gap * t);
}

/** A line between two of the six, in both of its shapes. */
export interface Join {
	readonly a: number;
	readonly b: number;
	/** Straight from one to the other. */
	readonly direct: readonly Vector3[];
	/** Through the exchange point. */
	readonly shared: readonly Vector3[];
	/** Share of the way at every point. */
	readonly share: readonly number[];
	/** Index of the last point that belongs to the first network. */
	readonly half: number;
	/** When it is drawn, from 0 to 1, after the first one. */
	readonly late: number;
}

export const JOINS: readonly Join[] = (() => {
	const pairs = NETS.flatMap((_, a) => NETS.slice(a + 1).map((_, k) => [a, a + 1 + k] as const));
	return pairs.map(([a, b], i) => {
		const between = inside(a, b);
		const shared = [...TO_PORT[a]!, ...between, ...[...TO_PORT[b]!].reverse()];
		const { at, length } = new Path(shared);
		const share = Array.from(at, (s) => s / length);
		// Crossings lie one above the other.
		const line = direct(ISLANDS[a]!, ISLANDS[b]!, 0.07 + (0.05 * ((i * 7) % 5)) / 4);
		return {
			a,
			b,
			direct: share.map(line),
			shared,
			share,
			half: TO_PORT[a]!.length + Math.floor(between.length / 2) - 1,
			late: i / pairs.length
		};
	});
})();
/** The two networks that show first what a direct connection is. */
export const PAIR: readonly [NetId, NetId] = ['you', 'video'];

// ── The rest of the Internet ────────────────────────────────────────────────

/** Further exchange points, as places on the table. */
export const HUBS: readonly (readonly [number, number])[] = [
	[176, -84],
	[-70, -196],
	[96, -214],
	[148, 108],
	[-188, -92]
];
const QUIET = ['#3e8e8a', '#7257d5', '#ad8a45', '#4a4f54', '#8a8f86'];

/** A line of the last picture, from the first place to the second. */
export interface Far {
	readonly from: Vector3;
	readonly to: Vector3;
	readonly colours: readonly [string, string];
	readonly late: number;
	/** The direct connection that the story began with, and not one of the background. */
	readonly strong?: boolean;
}

/** Networks around the six, each joined to an exchange point, to a neighbour, or to both. */
export const { others: OTHERS, far: FAR } = (() => {
	let seed = 11;
	const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
	const others: Island[] = [];
	const far: Far[] = [];
	const free = (x: number, z: number, r: number) =>
		[...ISLANDS, ...others].every((o) => Math.hypot(o.x - x, o.z - z) > o.radius + r + 5) &&
		HUBS.every(([hx, hz]) => Math.hypot(hx - x, hz - z) > r + 17);
	const late = (x: number, z: number) => saturate((Math.hypot(x, z) - 85) / 260);
	const add = (x: number, z: number, r: number, gate: readonly [number, number], k: number): Island => {
		const count = 3 + Math.floor(random() * 3);
		const start = random() * 360;
		const spots = [
			{ x, z, size: 2 },
			...Array.from({ length: count }, (_, i) => {
				const [dx, dz] = round(start + (i * 360) / count + random() * 30, r * (0.5 + 0.2 * random()));
				return { x: x + dx, z: z + dz, size: 1 };
			})
		];
		const links = [[-1, 0] as const, ...Array.from({ length: count }, (_, i) => [0, i + 1] as const)];
		const made = {
			id: `far-${others.length}`,
			net: -1,
			x,
			z,
			radius: r,
			colour: QUIET[k % 5]!,
			gate,
			late: late(x, z),
			spots,
			links
		};
		others.push(made);
		return made;
	};
	const join = (a: Island, to: Vector3, colour: string, strong = false) => {
		const d = new Vector3(to.x - a.x, 0, to.z - a.z).normalize();
		const from = new Vector3(a.x + d.x * a.radius, LIFT, a.z + d.z * a.radius);
		far.push({
			from,
			to,
			colours: [a.colour, colour],
			late: strong ? 0 : Math.min(1, late(to.x, to.z) + 0.05),
			strong
		});
	};
	const edge = (a: Island, b: Island) => {
		const d = new Vector3(a.x - b.x, 0, a.z - b.z).normalize();
		return new Vector3(b.x + d.x * b.radius, LIFT, b.z + d.z * b.radius);
	};
	HUBS.forEach(([hx, hz], h) => {
		const count = 7;
		const start = random() * 360;
		for (let i = 0; i < count; i++)
			for (let tries = 0; tries < 8; tries++) {
				const r = 8.5 + random() * 5;
				const [dx, dz] = round(start + (i * 360) / count + random() * 26 - 13, 35 + random() * 14);
				if (!free(hx + dx, hz + dz, r)) continue;
				const length = Math.hypot(dx, dz);
				const made = add(hx + dx, hz + dz, r, [-dx / length, -dz / length], h + i);
				join(made, new Vector3(hx, LIFT + 1.2, hz), made.colour);
				break;
			}
	});
	// Between them: networks without an exchange point, with a neighbour or two.
	for (let tries = 0; tries < 900 && others.length < 62; tries++) {
		const [x, z, r] = [random() * 620 - 300, random() * 520 - 330, 7 + random() * 5.5];
		if (!free(x, z, r) || Math.hypot(x, z) < 100) continue;
		const near = [...ISLANDS, ...others]
			.map((o) => ({ o, d: Math.hypot(o.x - x, o.z - z) - o.radius }))
			.sort((a, b) => a.d - b.d)
			.slice(0, 2);
		if (near[0]!.d > 42) continue;
		const [gx, gz] = [near[0]!.o.x - x, near[0]!.o.z - z];
		const length = Math.hypot(gx, gz);
		const made = add(x, z, r, [gx / length, gz / length], others.length);
		for (const { o, d } of near) if (d < 46) join(made, edge(made, o), o.colour);
	}
	// The six are members elsewhere too, and the first two keep a connection of their own.
	const [you, video, cloud, university, mobile, other] = ISLANDS as [
		Island,
		Island,
		Island,
		Island,
		Island,
		Island
	];
	const hub = (i: number) => new Vector3(HUBS[i]![0], LIFT + 1.2, HUBS[i]![1]);
	join(mobile, hub(0), mobile.colour);
	join(cloud, hub(1), cloud.colour);
	join(university, hub(2), university.colour);
	join(other, hub(3), other.colour);
	join(video, hub(4), video.colour);
	join(you, edge(you, video), video.colour, true);
	return { others, far };
})();

// ── Ways of the signal ──────────────────────────────────────────────────────

/** From one network to another, directly or through the exchange point. */
export type WayId = `${NetId}-${NetId}` | `${NetId}=${NetId}`;
/** Those that the story uses: `=` is a direct connection, `-` leads through the exchange. */
export const WAYS: readonly WayId[] = [
	'you=video',
	'you-cloud',
	'you-mobile',
	'university-video',
	'other-cloud'
];

/** A mark inside a network, at which a way begins or ends, and the way from it to the rim. */
function within(i: Island): Vector3[] {
	const gate = gateOf(i);
	if (i.net === 0) {
		const p = CITY_LINES.filter((l) => l.own).flatMap((l) => l.points.map((q) => q.disc));
		const inner = p.reduce((a, b) => (a.distanceTo(gate) > b.distanceTo(gate) ? a : b));
		return [inner.clone(), gate];
	}
	const first = i.links.find((l) => l[0] === -1)![1];
	const next = i.links.find((l) => l[0] === first || (l[1] === first && l[0] !== -1));
	const end = next ? (next[0] === first ? next[1] : next[0]) : first;
	return [end, first].map((k) => new Vector3(i.spots[k]!.x, LIFT, i.spots[k]!.z)).concat(gate);
}

const made = new Map<WayId, Path>();
export function way(id: WayId): Path {
	let path = made.get(id);
	if (!path) {
		const apart = id.includes('=');
		const [a, b] = id.split(/[-=]/).map((n) => NETS.indexOf(n as NetId)) as [number, number];
		const join = JOINS.find((j) => (j.a === a && j.b === b) || (j.a === b && j.b === a))!;
		const middle = [...join[apart ? 'direct' : 'shared']];
		if (join.a !== a) middle.reverse();
		const [from, to] = [within(ISLANDS[a]!), within(ISLANDS[b]!).reverse()];
		// On its own line it leaves the rim on the side of the other; at the exchange, at its gate.
		if (apart) {
			from.pop();
			to.shift();
		}
		const points = [...from, ...middle, ...to].filter(
			(p, i, all) => !i || p.distanceToSquared(all[i - 1]!) > 1e-8
		);
		made.set(id, (path = new Path(points)));
	}
	return path;
}
/** Kilometres from the start of a way to the port at which it enters the switch, and to the one at which it leaves. */
export function portsOf(id: WayId): readonly [number, number] {
	const path = way(id);
	const [a, b] = id.split('-').map((n) => new Vector3(...portAt(NETS.indexOf(n as NetId)))) as [
		Vector3,
		Vector3
	];
	const near = (p: Vector3) =>
		path.at[
			path.points.reduce((best, q, i) => (q.distanceTo(p) < path.points[best]!.distanceTo(p) ? i : best), 0)
		]!;
	return [near(a), near(b)];
}

// ── State ───────────────────────────────────────────────────────────────────

/** A signal on its way from one network to another. */
export interface Crossing {
	on: WayId | '';
	/** How far it has come, as a share of the way. */
	at: number;
	/** 0 invisible, 1 as bright as it gets. */
	glow: number;
}

/** Everything that can change on the table, as numbers from 0 to 1. */
export interface Interconnect {
	/** 0 nothing is drawn, 1 the table is there with whatever the other numbers say. */
	presence: number;
	/** The map steps back: 0 as it is, 1 paper with nothing but the outline of Taiwan. */
	quiet: number;
	/** The lines of the city: 0 on the land, 1 on a disc of their own above it. */
	lifted: number;
	/** The other five networks come up one after the other. */
	networks: number;
	/** The direct connection of the first two has grown from both ends. */
	direct: number;
	/** Everything but the first two networks is paler. */
	apart: number;
	/** The other fourteen direct connections, one after the other. */
	pairs: number;
	/** The room of the exchange point stands in the middle. */
	room: number;
	/** The five lines of every network have closed up into one that leads to the room. */
	merged: number;
	/** Many more networks and exchange points all around. */
	others: number;
	/** Clear paper behind the column of text. */
	margin: number;
	/** The first two are the visitor's, the others belong to other networks. */
	signals: readonly [Crossing, Crossing, Crossing, Crossing];
}

export const crossing = (on: Crossing['on'] = '', at = 0, glow = on ? 1 : 0): Crossing => ({ on, at, glow });

export const INTERCONNECT_STILL: Interconnect = {
	presence: 0,
	quiet: 0,
	lifted: 0,
	networks: 0,
	direct: 0,
	apart: 0,
	pairs: 0,
	room: 0,
	merged: 0,
	others: 0,
	margin: 0,
	signals: [crossing(), crossing(), crossing(), crossing()]
};

const NUMBERS = (Object.keys(INTERCONNECT_STILL) as (keyof Interconnect)[]).filter(
	(k): k is Exclude<keyof Interconnect, 'signals'> => k !== 'signals'
);

/** The state between two others; `out` may be one of them. Signals fade, they never leap. */
export function blendInterconnect(
	a: Interconnect,
	b: Interconnect,
	t: number,
	out: Interconnect
): Interconnect {
	const k = saturate(t);
	for (const key of NUMBERS) out[key] = k >= 1 ? b[key] : lerp(a[key], b[key], k);
	out.signals = out.signals.map((_, i) => {
		const [p, q] = [a.signals[i]!, b.signals[i]!];
		if (k <= 0) return { ...p };
		if (k >= 1) return { ...q };
		if (p.on === q.on && Math.abs(p.at - q.at) < 0.04)
			return { on: q.on, at: lerp(p.at, q.at, k), glow: lerp(p.glow, q.glow, k) };
		const s = k < 0.5 ? p : q;
		return { ...s, glow: s.glow * Math.abs(1 - 2 * k) };
	}) as unknown as Interconnect['signals'];
	return out;
}

/** How far one of the six has come up from the land: 0 not there, 1 in its place. */
export function islandShown(net: number, s: Interconnect): number {
	if (net === 0) return s.lifted;
	const n = NETS.length - 1;
	return smoothstep(net - 1, net + 1, s.networks * (n + 1));
}
/** How much of its colour a network keeps. */
export const islandFocus = (net: number, s: Interconnect): number =>
	PAIR.includes(NETS[net]!) ? 1 : 1 - 0.72 * s.apart;

/** How much of a line has been drawn, from both ends at once. */
export function joinGrown(j: Join, s: Interconnect): number {
	if (NETS[j.a] === PAIR[0] && NETS[j.b] === PAIR[1]) return Math.max(s.direct, s.merged > 0 ? 1 : 0);
	const span = 0.22;
	return smoothstep(0, 1, saturate((s.pairs - j.late * (1 - span)) / span));
}

// ── Places for names ────────────────────────────────────────────────────────

/** Where the name of a network stands: on its disc, on the side away from the middle. */
export const nameOf = (id: NetId): Triple => {
	const i = island(id);
	const { name } = PLANS[i.net]!;
	return [i.x, LIFT, i.z + name * i.radius];
};
