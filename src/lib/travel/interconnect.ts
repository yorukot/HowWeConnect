/**
 * "A network of networks" as a diagram: six invented networks round a table, and the shared
 * place in the middle of it, an Internet exchange point.
 *
 * Each network is a disc with a rim, a thing closed in itself, with a few pale lines of its
 * own. Strong lines run between networks only, and end at a port on the rim: direct ones
 * between every two, fifteen in all, or one from each network to the exchange.
 *
 * Positions are kilometres on the table: x to the right, y up, z towards the visitor, from
 * the middle of the table. It floats over the north of Taiwan and is level there. The
 * networks are invented; only the first one has a shape that was seen before, the lines of
 * greater Taipei (`METRO`). There are two tables, a wide one and one for tall windows.
 */
import { Quaternion, Vector3 } from 'three';
import { clamp, DEG, lerp, saturate, smoothstep } from '../world/math';
import layout from './layout/interconnect.json';
import { Path, rounded, type Triple } from './path';
import { inQuarter, QUARTER } from './place';
import { DISTRICTS, METRO, planeToLocal } from './topology';

// ── The networks ────────────────────────────────────────────────────────────

/** Compass bearing at which the visitor stands. */
export const TABLE_BEARING = 165;
/** Kilometres from the land up to the table. */
export const DROP = 26;
/** Metres in a kilometre of the table. */
export const KM = 1000;

export type NetId = 'you' | 'video' | 'cloud' | 'university' | 'mobile' | 'other';

/** A mark inside a network: where it is, as a share of its radius, and how large. */
type Spot = readonly [x: number, z: number, size: 1 | 2 | 3];

interface Plan {
	id: NetId;
	radius: number;
	colour: string;
	/** Where its name stands on the disc, as a share of its radius towards the visitor. */
	name: number;
	spots: readonly Spot[];
	/** Pairs of marks; −1 is the place on the rim where it meets the exchange. */
	links: readonly (readonly [number, number])[];
}

/**
 * Round the table from the left front, which is also the order of their ports from left to
 * right. Blue belongs to the visitor and their provider; the others are quiet.
 */
const PLANS: readonly Plan[] = [
	{ id: 'you', radius: 24, colour: '#2454e6', name: 0.5, spots: [], links: [] },
	{
		id: 'video',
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

/** Every two of the six: a line of its own for each pair. The first is the one the story begins with. */
export const PAIRS: readonly (readonly [number, number])[] = NETS.flatMap((_, a) =>
	NETS.slice(a + 1).map((_, k) => [a, a + 1 + k] as const)
);
/** The two networks that show first what a direct connection is. */
export const PAIR: readonly [NetId, NetId] = ['you', 'video'];

/** One network on the table. */
export interface Island {
	readonly id: string;
	/** Its number among the six, or −1 for those that only join at the end. */
	readonly net: number;
	readonly x: number;
	readonly z: number;
	readonly radius: number;
	readonly colour: string;
	/** Unit vector to where it meets others at an exchange point. */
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
/** Lines lie this far above a disc. */
export const LIFT = 0.25;

// ── Two tables ──────────────────────────────────────────────────────────────

/** Names that stand on the table itself. `pair` is the direct connection seen from close by. */
type Remark = 'exchange' | 'another' | 'direct' | 'pair' | 'illustrative';
/** Half their widths and heights in CSS pixels, in one line and with one word in each. */
const SIZES: Readonly<Record<Remark, readonly [wide: number, narrow: number, words: number]>> = {
	exchange: [84, 46, 2],
	another: [84, 32, 3],
	direct: [62, 34, 2],
	pair: [62, 34, 2],
	illustrative: [66, 35, 2]
};

/** A part of the table that stays free for a name: from x to x, and from z to z. */
type Zone = readonly [number, number, number, number];

interface Setting {
	/** Where the networks stand, in the order of `PLANS`. */
	places: readonly (readonly [number, number])[];
	/** Size of the networks; the room in the middle is always the same. */
	size: number;
	/** How far beside the room the cables of the networks in front aim, as a share of their distance. */
	aside: number;
	/** Further exchange points. The first has its name before it. */
	hubs: readonly (readonly [number, number])[];
	/** Where further networks may stand. */
	reach: Zone;
	/** How many of them there are at most. */
	count: number;
	/** Names on the table itself: the place beside which each stands, and to which side of it. */
	names: Readonly<Record<Remark, readonly [x: number, z: number, right: number, down: number]>>;
	/** Where the note about all of it stands in small windows, where there is no room before the networks. */
	note: readonly [x: number, z: number];
	free: readonly Zone[];
}

const WIDE: Setting = {
	places: [
		[-44, 63],
		[-69, -1],
		[-37, -65],
		[41, -65],
		[69, -1],
		[46, 63]
	],
	size: 1,
	aside: 0.5,
	hubs: [
		[-66, -160],
		[68, -166],
		[152, -44],
		[156, 70],
		[-168, 44]
	],
	reach: [-260, 270, -300, 170],
	count: 64,
	names: {
		exchange: [0, 28, 0, 1],
		another: [17, 0, 1, 0],
		direct: [-58, 33, -1, 0],
		pair: [-58, 33, -1, 0],
		illustrative: [1, 87, 0, 1]
	},
	note: [1, 66],
	free: [
		[-108, -60, 22, 46],
		[-50, 50, -60, 60],
		[-26, 28, 78, 100]
	]
};
const TALL: Setting = {
	places: [
		[-24, 56],
		[-33.5, -50],
		[-15.5, -90],
		[15, -90],
		[33.5, -50],
		[24, 56]
	],
	size: 0.62,
	aside: 0.25,
	hubs: [
		[-14, -154],
		[92, -78],
		[-96, 8],
		[84, 96],
		[60, -190]
	],
	reach: [-130, 130, -250, 150],
	count: 52,
	names: {
		exchange: [0, 26.5, 0, 1],
		another: [-10.5, 0, -1, 0],
		direct: [-31, 6, -1, 0],
		pair: [-25, 3, 1, 0],
		illustrative: [0, 73, 0, 1]
	},
	note: [0, 73],
	free: [
		[-64, -30, -6, 18],
		[-30, 30, -80, 50],
		[-15, 15, 72, 92]
	]
};

/** Whether a window is so tall that the networks stand one behind the other. */
export const isTall = (width: number, height: number): boolean => width < 0.62 * height;

const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (180 - TABLE_BEARING) * DEG);
const back = turn.clone().invert();
/** The turn of the axes of every table. */
export const TABLE_QUAT = QUARTER.quat.clone().multiply(turn);
/** The middle of the lines of greater Taipei, on the ground, in metres of the neighbourhood. */
export const CITY = (() => {
	const all = METRO.flatMap((l) => l.course);
	const [x, y] = [0, 1].map((k) => {
		const v = all.map((p) => p[k]!);
		return (Math.min(...v) + Math.max(...v)) / 2;
	});
	return planeToLocal(x!, y!);
})();
/** Kilometres from there to the farthest end of a line. */
const CITY_REACH = Math.max(
	...METRO.flatMap((l) =>
		l.course.map((p) => {
			const q = planeToLocal(...p).sub(CITY);
			return Math.hypot(q.x, q.z) / KM;
		})
	)
);

/** A point of the city on the land and on the disc, both in kilometres of the table. */
export interface Lifted {
	readonly land: Vector3;
	readonly disc: Vector3;
}

/** A line between networks, from one port to another. */
export interface Line {
	/** Colours of its two ends. */
	readonly colours: readonly [string, string];
	readonly points: readonly Vector3[];
	/** Share of the way at every point. */
	readonly share: readonly number[];
	/** Index of the point at which the second colour begins. */
	readonly half: number;
	/** Share of the way at which it has come into the room of the exchange point. */
	readonly inside: number;
}

/** A line of the last picture, from the first place to the second. */
export interface Far {
	readonly from: Vector3;
	readonly to: Vector3;
	readonly colours: readonly [string, string];
	readonly late: number;
}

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

/** A short thin line from a thing to its name on the table. */
export interface Pointer {
	readonly from: Vector3;
	readonly to: Vector3;
	/** It belongs to a further exchange point, and not to the one in the middle. */
	readonly far: boolean;
	readonly late: number;
}

const AIR = 18;
const bezier = (p: readonly Vector3[], t: number): Vector3 => {
	const s = 1 - t;
	return new Vector3()
		.addScaledVector(p[0]!, s * s * s)
		.addScaledVector(p[1]!, 3 * s * s * t)
		.addScaledVector(p[2]!, 3 * s * t * t)
		.addScaledVector(p[3]!, t * t * t);
};
const shares = (points: Vector3[]): number[] => {
	const { at, length } = new Path(points);
	return Array.from(at, (s) => s / length);
};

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

/** Everything that stands on one of the two tables. */
export class Table {
	readonly islands: readonly Island[];
	/** Its middle in Earth-centred metres, and the turn of its axes. */
	readonly origin: Vector3;
	readonly quat = TABLE_QUAT;
	/** The lines of the city, and which of them belong to the visitor's own connection. */
	readonly cityLines: readonly { own: boolean; points: readonly Lifted[] }[];
	readonly cityMarks: readonly Lifted[];
	/** A direct line for each of `PAIRS`. */
	readonly joins: readonly Line[];
	/** The line of each network to its port at the exchange point. */
	readonly cables: readonly Line[];
	readonly hubs: Setting['hubs'];
	readonly others: readonly Island[];
	readonly far: readonly Far[];
	readonly pointers: readonly Pointer[];
	/** Size of the further networks and rooms. */
	readonly size: number;
	readonly #names: Setting['names'];
	readonly #note: Setting['note'];
	/** The middle in metres of the neighbourhood. */
	readonly #origin: Vector3;
	readonly #ways = new Map<WayId, Path>();

	constructor(setting: Setting) {
		const { places, size, hubs, names } = setting;
		this.size = size;
		this.hubs = hubs;
		this.#names = names;
		this.#note = setting.note;
		this.islands = PLANS.map((p, net) => {
			const [x, z] = places[net]!;
			// Those in front meet the exchange a little to the side, so that its name has room between their cables.
			const aim = z > 0 ? x * setting.aside : 0;
			const far = Math.hypot(x - aim, z - ROOM_BEFORE);
			const radius = p.radius * size;
			return {
				id: p.id,
				net,
				x,
				z,
				radius,
				colour: p.colour,
				gate: [(aim - x) / far, (ROOM_BEFORE - z) / far],
				late: net / PLANS.length,
				spots: p.spots.map(([u, v, size]) => ({ x: x + u * radius, z: z + v * radius, size })),
				links: p.links
			};
		});
		// The disc of the visitor's provider floats straight above the city whose lines it takes.
		const you = this.islands[0]!;
		this.#origin = new Vector3(CITY.x, 0, CITY.z)
			.sub(new Vector3(you.x, 0, you.z).applyQuaternion(turn).multiplyScalar(KM))
			.setY(DROP * KM);
		this.origin = inQuarter(this.#origin.x, this.#origin.y, this.#origin.z);

		// The lines of the city are laid on the disc a little smaller, clear of the name.
		const shrink = (you.radius * 0.86) / CITY_REACH;
		const lifted = (x: number, y: number): Lifted => {
			const land = this.fromLocal(planeToLocal(x, y));
			return {
				land,
				disc: new Vector3(
					you.x + (land.x - you.x) * shrink,
					LIFT,
					you.z - you.radius * 0.13 + (land.z - you.z) * shrink
				)
			};
		};
		this.cityLines = METRO.map((l) => ({ own: l.own, points: l.course.map((p) => lifted(...p)) }));
		this.cityMarks = DISTRICTS.map((d) => lifted(...d.link.course.at(-1)!));

		this.joins = PAIRS.map(([a, b], i) => this.#direct(this.islands[a]!, this.islands[b]!, i));
		this.cables = this.islands.map((i) => this.#cable(i));
		({ others: this.others, far: this.far } = this.#rest(setting));
		const [x, z] = names.exchange;
		const [hx, hz] = hubs[0]!;
		const [right, , side] = names.another;
		this.pointers = [
			{
				from: new Vector3(x, 0.1, layout.room.z[1]! * ROOM + ROOM_BEFORE),
				to: new Vector3(x, 0.1, z),
				far: false,
				late: 0
			},
			{
				from: new Vector3(hx + 10.5 * size * side, 0.1, hz),
				to: new Vector3(hx + right, 0.1, hz),
				far: true,
				late: this.late(hx, hz)
			}
		];
	}

	island(id: NetId): Island {
		return this.islands[NETS.indexOf(id)]!;
	}

	/** Kilometres on the table → metres of the neighbourhood. */
	toLocal(x: number, y: number, z: number, out = new Vector3()): Vector3 {
		return out.set(x, y, z).applyQuaternion(turn).multiplyScalar(KM).add(this.#origin);
	}
	/** Metres of the neighbourhood → kilometres on the table. */
	fromLocal(p: Vector3, out = new Vector3()): Vector3 {
		return out.copy(p).sub(this.#origin).divideScalar(KM).applyQuaternion(back);
	}

	/**
	 * Where the middle of a name belongs, in kilometres of the table. Names have their size in pixels, so
	 * that depends on how many kilometres a pixel is, and on whether every word has a line of its own.
	 */
	name(of: TableName, pixel: number, narrow: boolean): Triple {
		// The table is seen at a slant, so its depth looks shorter.
		const deep = pixel / 0.8;
		if (of.startsWith('port-')) {
			const net = NETS.indexOf(of.slice(5) as NetId);
			return inRoom(layout.ports.x[net]!, layout.ports.y + 0.2, layout.switch.z + 0.2);
		}
		const net = NETS.indexOf(of as NetId);
		if (net >= 0) {
			const i = this.islands[net]!;
			const most = Math.max(0, 1 - ((narrow ? 19 : 14) * deep) / i.radius);
			return [i.x, LIFT, i.z + clamp(PLANS[net]!.name, -most, most) * i.radius];
		}
		if (of === 'switch') {
			const { x, y, z } = layout.switch;
			return inRoom((x[0]! + x[1]!) / 2, y[0]! - 0.07, z);
		}
		const [left, front, right, down] = this.#names[of as Remark];
		const [x, z] = of === 'illustrative' && narrow ? this.#note : [left, front];
		const [wide, word, words] = SIZES[of as Remark];
		const [hx, hz] = of === 'another' ? this.hubs[0]! : [0, 0];
		return [
			hx + x + right * (narrow ? word : wide) * pixel,
			0,
			hz + z + down * (narrow ? 2 + 6.5 * words : 10) * deep
		];
	}

	/** Two networks joined by a line of their own, from rim to rim. Crossings lie one above the other. */
	#direct(a: Island, b: Island, i: number): Line {
		const rise = 0.07 + (0.05 * ((i * 7) % 5)) / 4;
		const d = new Vector3(b.x - a.x, 0, b.z - a.z);
		const length = d.length();
		d.divideScalar(length);
		const gap = length - a.radius - b.radius;
		const [x, z] = [a.x + d.x * a.radius, a.z + d.z * a.radius];
		const pieces = 24;
		const points = Array.from({ length: pieces + 1 }, (_, k) => {
			const t = k / pieces;
			return new Vector3(x + d.x * gap * t, LIFT + rise * gap * 4 * t * (1 - t), z + d.z * gap * t);
		});
		return { colours: [a.colour, b.colour], points, share: shares(points), half: pieces / 2, inside: 0 };
	}

	/** From the rim of a network through the air, over the rack and down to its port. */
	#cable(i: Island): Line {
		const from = gateOf(i);
		const port = portAt(i.net);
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
		const air = Array.from({ length: AIR }, (_, k) => bezier(arc, (k / AIR) * 0.96));
		const near = bezier(arc, 0.96);
		const down = rounded([near.toArray(), top.toArray(), [port[0], port[1], front], port], 0.09 * ROOM);
		const points = [...air, ...down];
		const share = shares(points);
		return { colours: [i.colour, i.colour], points, share, half: points.length, inside: share[AIR]! };
	}

	/** When something at a place comes into view among what joins at the end, from 0 to 1. */
	readonly late = (x: number, z: number): number => saturate((Math.hypot(x, z) / this.size - 85) / 220);

	/** Networks around the six, each joined to an exchange point, to a neighbour, or to both. */
	#rest({ size, hubs, reach, count: most, names, free: kept }: Setting): { others: Island[]; far: Far[] } {
		let seed = 11;
		const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
		const others: Island[] = [];
		const far: Far[] = [];
		// Beside the first hub there is room for its name.
		const [hubX, hubZ] = hubs[0]!;
		const ends = [hubX, hubX + names.another[2] * (names.another[0] * names.another[2] + 50 * size)];
		const zones: Zone[] = [...kept, [Math.min(...ends), Math.max(...ends), hubZ - 10, hubZ + 10]];
		const free = (x: number, z: number, r: number) =>
			[...this.islands, ...others].every((o) => Math.hypot(o.x - x, o.z - z) > o.radius + r + 5 * size) &&
			hubs.every(([hx, hz]) => Math.hypot(hx - x, hz - z) > r + 17 * size) &&
			zones.every(([x0, x1, z0, z1]) => x + r < x0 || x - r > x1 || z + r < z0 || z - r > z1);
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
				late: this.late(x, z),
				spots,
				links
			};
			others.push(made);
			return made;
		};
		const join = (a: Island, to: Vector3, colour: string) => {
			const d = new Vector3(to.x - a.x, 0, to.z - a.z).normalize();
			const from = new Vector3(a.x + d.x * a.radius, LIFT, a.z + d.z * a.radius);
			far.push({ from, to, colours: [a.colour, colour], late: Math.min(1, this.late(to.x, to.z) + 0.05) });
		};
		const edge = (a: Island, b: Island) => {
			const d = new Vector3(a.x - b.x, 0, a.z - b.z).normalize();
			return new Vector3(b.x + d.x * b.radius, LIFT, b.z + d.z * b.radius);
		};
		hubs.forEach(([hx, hz], h) => {
			// The name of the first stands beside it, where no network may be.
			const [count, start, span] = h ? [7, random() * 360, 360] : [6, names.another[2] > 0 ? 128 : 308, 284];
			for (let i = 0; i < count; i++)
				for (let tries = 0; tries < 8; tries++) {
					const r = (8 + random() * 4.5) * size;
					const [dx, dz] = round(
						start + (i * span) / count + random() * 22 - 11,
						(32 + random() * 13) * size
					);
					if (!free(hx + dx, hz + dz, r)) continue;
					const length = Math.hypot(dx, dz);
					const made = add(hx + dx, hz + dz, r, [-dx / length, -dz / length], h + i);
					join(made, new Vector3(hx, LIFT + 1.2, hz), made.colour);
					break;
				}
		});
		// Between them: networks without an exchange point, with a neighbour or two.
		const [x0, x1, z0, z1] = reach;
		for (let tries = 0; tries < 1200 && others.length < most; tries++) {
			const [x, z] = [lerp(x0, x1, random()), lerp(z0, z1, random())];
			const r = (6.5 + random() * 5) * size;
			if (!free(x, z, r)) continue;
			const near = [...this.islands, ...others]
				.map((o) => ({ o, d: Math.hypot(o.x - x, o.z - z) - o.radius }))
				.sort((a, b) => a.d - b.d)
				.slice(0, 2);
			if (near[0]!.d > 42 * size) continue;
			const [gx, gz] = [near[0]!.o.x - x, near[0]!.o.z - z];
			const length = Math.hypot(gx, gz);
			const made = add(x, z, r, [gx / length, gz / length], others.length);
			for (const { o, d } of near) if (d < 46 * size) join(made, edge(made, o), o.colour);
		}
		// The others of the six are members elsewhere too, each at the place that is nearest.
		for (const i of this.islands.slice(1)) {
			const [hx, hz] = hubs.reduce((p, q) =>
				Math.hypot(p[0] - i.x, p[1] - i.z) < Math.hypot(q[0] - i.x, q[1] - i.z) ? p : q
			);
			join(i, new Vector3(hx, LIFT + 1.2, hz), i.colour);
		}
		return { others, far };
	}

	// ── Ways of the signal ──

	/** The line of the visitor's own data through the city, as it lies on the disc. */
	get ownLine(): Vector3[] {
		return this.cityLines
			.filter((l) => l.own)
			.flatMap((l, i) => (i ? l.points.slice(1) : l.points))
			.map((p) => p.disc);
	}
	/** The mark inside a network from which its lines to others go out. */
	core(i: Island): Vector3 {
		if (i.net === 0) return this.ownLine.at(-1)!;
		const { x, z } = i.spots[i.links.find((l) => l[0] === -1)![1]]!;
		return new Vector3(x, LIFT, z);
	}
	/** From a mark inside a network to the one at which its lines to others go out. */
	#within(i: Island): Vector3[] {
		if (i.net === 0) return this.ownLine;
		const first = i.links.find((l) => l[0] === -1)![1];
		const next = i.links.find((l) => l[0] === first || (l[1] === first && l[0] !== -1));
		const end = next ? (next[0] === first ? next[1] : next[0]) : first;
		return [new Vector3(i.spots[end]!.x, LIFT, i.spots[end]!.z), this.core(i)];
	}

	way(id: WayId): Path {
		let path = this.#ways.get(id);
		if (!path) {
			const [a, b] = id.split(/[-=]/).map((n) => NETS.indexOf(n as NetId)) as [number, number];
			let middle: Vector3[];
			if (id.includes('=')) {
				const k = PAIRS.findIndex(([p, q]) => (p === a && q === b) || (p === b && q === a));
				middle = [...this.joins[k]!.points];
				if (PAIRS[k]![0] !== a) middle.reverse();
			} else middle = [...this.cables[a]!.points, ...inside(a, b), ...[...this.cables[b]!.points].reverse()];
			const points = [
				...this.#within(this.islands[a]!),
				...middle,
				...this.#within(this.islands[b]!).reverse()
			].filter((p, i, all) => !i || p.distanceToSquared(all[i - 1]!) > 1e-8);
			this.#ways.set(id, (path = new Path(points)));
		}
		return path;
	}
	/**
	 * Kilometres from the start of a way to the places where it leaves the first network and reaches
	 * the second: the two ends of a direct line, or the two ports of the switch.
	 */
	portsOf(id: WayId): readonly [number, number] {
		const path = this.way(id);
		const ends = id.split(/[-=]/).map((n) => NETS.indexOf(n as NetId)) as [number, number];
		const places = id.includes('=')
			? ends.map((a, i) => this.#portTo(a, ends[1 - i]!))
			: ends.map((a) => new Vector3(...portAt(a)));
		const near = (p: Vector3) =>
			path.at[
				path.points.reduce((best, q, i) => (q.distanceTo(p) < path.points[best]!.distanceTo(p) ? i : best), 0)
			]!;
		return [near(places[0]!), near(places[1]!)];
	}
	/** The port of a network for its direct line to another. */
	#portTo(a: number, b: number): Vector3 {
		const k = PAIRS.findIndex(([p, q]) => (p === a && q === b) || (p === b && q === a));
		return this.joins[k]!.points.at(PAIRS[k]![0] === a ? 0 : -1)!;
	}
}
const QUIET = ['#3e8e8a', '#7257d5', '#ad8a45', '#4a4f54', '#8a8f86'];

/** Where a network ends and the exchange begins. */
export const gateOf = (i: Island, y = LIFT): Vector3 =>
	new Vector3(i.x + i.gate[0] * i.radius, y, i.z + i.gate[1] * i.radius);

const tables: (Table | undefined)[] = [];
/** The table for a window, which is laid when it is first needed. */
export const tableOf = (tall: boolean): Table => (tables[+tall] ??= new Table(tall ? TALL : WIDE));

/** Things on the table that have a name. `pair` is the direct connection seen from close by. */
export type TableName =
	NetId | `port-${NetId}` | 'switch' | 'exchange' | 'another' | 'direct' | 'pair' | 'illustrative';

// ── State ───────────────────────────────────────────────────────────────────

/** A signal on its way from one network to another. */
export interface Crossing {
	on: WayId | '';
	/**
	 * How far it has come, the same on both tables: 0 where it starts, 1 and 2 at the two ports (see
	 * `portsOf`), 3 at its goal.
	 */
	at: number;
	/** 0 invisible, 1 as bright as it gets. */
	glow: number;
}

/** Everything that can change on the table, as numbers from 0 to 1. */
export interface Interconnect {
	/** 0 nothing stands on the table, 1 all of it is there with whatever the other numbers say. */
	presence: number;
	/** The map behind it: 0 as it is, 1 covered by paper with nothing but the outline of Taiwan. */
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
	/** All direct connections have faded away again. */
	faded: number;
	/** One line from every network has reached its port in the room. */
	cables: number;
	/** Only what stands in the room is left, and the ends of the cables in it. */
	indoors: number;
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
	faded: 0,
	cables: 0,
	indoors: 0,
	others: 0,
	margin: 0,
	signals: [crossing(), crossing(), crossing(), crossing()]
};

const NUMBERS = (Object.keys(INTERCONNECT_STILL) as (keyof Interconnect)[]).filter(
	(k): k is Exclude<keyof Interconnect, 'signals'> => k !== 'signals'
);

/**
 * The state between two others; `out` may be one of them. Signals fade, they never leap.
 * A table that comes or goes keeps its form, and stands on paper as long as there is any of it: no
 * invented network is ever seen over a real coast. It is gone before a camera that comes down meets it.
 */
export function blendInterconnect(
	a: Interconnect,
	b: Interconnect,
	t: number,
	out: Interconnect
): Interconnect {
	const k = saturate(t);
	const [goes, comes] = [a.presence > 0 && b.presence <= 0, a.presence <= 0 && b.presence > 0];
	if (k > 0 && k < 1 && (goes || comes)) {
		const s = goes ? a : b;
		const left = goes ? 1 - smoothstep(0.04, 0.26, k) : smoothstep(0.3, 0.8, k);
		const paper = goes ? 1 - smoothstep(0.26, 0.45, k) : smoothstep(0, 0.3, k);
		const signals = s.signals.map((c) => ({ ...c, glow: c.glow * left }));
		return Object.assign(out, s, { presence: s.presence * left, quiet: s.quiet * paper, signals });
	}
	// The small networks hurry: they are many, and lie under the words of the next picture.
	const others = lerp(a.others, b.others, smoothstep(0, 0.35, k));
	for (const key of NUMBERS) out[key] = k >= 1 ? b[key] : lerp(a[key], b[key], k);
	out.others = others;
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

/** How much of the direct line between two of the six has been drawn, from both ends at once. */
export function joinGrown(pair: number, s: Interconnect): number {
	if (pair === 0) return s.direct;
	const span = 0.22;
	return smoothstep(0, 1, saturate((s.pairs - (pair / PAIRS.length) * (1 - span)) / span));
}
/** How much of the line of a network to the exchange point has been drawn, from the network on. */
export function cableGrown(net: number, s: Interconnect): number {
	const span = 0.62;
	return smoothstep(0, 1, saturate((s.cables - (net / (NETS.length - 1)) * (1 - span)) / span));
}

/** How far a signal has come on one of the tables, in kilometres. */
export function travelled(table: Table, { on, at }: Crossing): number {
	if (!on) return 0;
	const stops = [0, ...table.portsOf(on), table.way(on).length];
	const leg = Math.min(2, Math.floor(at));
	return lerp(stops[leg]!, stops[leg + 1]!, at - leg);
}
