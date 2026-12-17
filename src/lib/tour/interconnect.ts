/**
 * "A network of networks": the cameras and the story of the table in `travel/interconnect.ts`.
 *
 * It begins with the last picture over greater Taipei, whose lines rise as a network of their
 * own, and it ends with a camera that stands over a place like those of `travel-poses.ts`, so
 * that the flight to the coast can go on from there.
 *
 * Told in this order: one network; many of them, each closed in itself; a direct connection
 * between two; a direct one between every two, which is too many; the shared place instead, to
 * which each has one; a look at the switch there, while a signal crosses it twice; all together,
 * with the same six and the same place still named in the middle.
 */
import { Vector3 } from 'three';
import { EARTH_RADIUS } from '../physics/facts';
import { type Aim, frameShot, type Room, roomBeside, type Shot, Take, toCamera } from '../travel/camera';
import {
	type Crossing,
	crossing,
	type Interconnect,
	INTERCONNECT_STILL,
	type Island,
	inRoom,
	isTall,
	KM,
	type NetId,
	NETS,
	type Table,
	TABLE_BEARING,
	type TableName,
	tableOf,
	type WayId
} from '../travel/interconnect';
import layout from '../travel/layout/interconnect.json';
import type { Triple } from '../travel/path';
import { inQuarter, QUARTER } from '../travel/place';
import { DEG, lerp, lookFrom, smoothstep, track } from '../world/math';
import type { Pose } from '../world/pose';
import type { Frame } from './frame';
import type { Flat } from './step';

export const INTERCONNECT_S = 34.6;

// ── Places ──────────────────────────────────────────────────────────────────

/** Width of the list of places at the right edge, in CSS pixels. */
const LIST = 200;
/** Between the sentences and that list, or below the sentences. */
const clear = (frame: Frame): Room => {
	const beside = roomBeside(frame);
	if (frame.portrait)
		return {
			left: 0.045,
			right: 0.955,
			top: (frame.width > 700 ? 216 : 160) / frame.height,
			bottom: 1 - 122 / frame.height
		};
	if (frame.short) return { ...beside, top: 46 / frame.height };
	return {
		...beside,
		left: Math.min(beside.left, 396 / frame.width),
		right: 1 - LIST / frame.width,
		top: 96 / frame.height,
		bottom: 1 - 120 / frame.height
	};
};

const AZ = TABLE_BEARING;
const { switch: box, ports, room: hall, tray } = layout;

/** What the cameras look at on one of the two tables. */
function aimsOn(table: Table) {
	/** Cameras are found in kilometres, because `frameShot` ends at 100 000 of whatever it is given. */
	const km = (x: number, y: number, z: number): Triple => {
		const p = table.toLocal(x, y, z).divideScalar(KM);
		return [p.x, p.y, p.z];
	};
	const roomKm = (x: number, y: number, z: number) => km(...inRoom(x, y, z));
	const brim = (i: Island, grow = 1): Triple[] =>
		Array.from({ length: 12 }, (_, k) => {
			const a = (k * Math.PI) / 6;
			return km(i.x + Math.sin(a) * i.radius * grow, 0, i.z + Math.cos(a) * i.radius * grow);
		});
	/** Not all of the last networks have to be in sight; the picture has no edge. */
	const reach = (x: number, z0: number, z1: number) => [
		km(-x, 0, z0),
		km(x, 0, z0),
		km(-x, 0, z1),
		km(x, 0, z1)
	];
	const you = table.island('you');
	const tall = table === tableOf(true);
	return {
		own: { points: brim(you, 1.1), az: AZ, el: 50, room: clear, tall: { el: 58, far: 1.05 } },
		ring: {
			points: table.islands.flatMap((i) => brim(i)),
			az: AZ,
			el: 55,
			room: clear,
			tall: { el: tall ? 60 : 58 },
			short: { el: 52 }
		},
		pair: {
			points: [...brim(you, 1.08), ...brim(table.island('video'), 1.08)],
			az: AZ,
			el: 52,
			room: clear,
			tall: { el: 58, far: 1.02 }
		},
		/** The front of the switch with the cables that end there. */
		switch: {
			points: [
				roomKm(box.x[0]! - 0.12, box.y[0]! + 0.16, box.z),
				roomKm(box.x[1]! + 0.12, box.y[0]! + 0.16, box.z),
				roomKm(box.x[0]!, ports.y + 0.34, box.z),
				roomKm(box.x[1]!, ports.y + 0.34, box.z)
			],
			az: AZ + 7,
			el: 13,
			room: clear,
			tall: { az: AZ + 5, el: 16, far: 1.02, room: roomBeside },
			short: { far: 0.95 }
		},
		/** The room on its own, from the floor to the cables below the ceiling. */
		hall: {
			points: [hall.x[0]!, hall.x[1]!].flatMap((x) => [
				roomKm(x, 0, hall.z[0]!),
				roomKm(x, -0.12, hall.z[1]!),
				roomKm(x, tray.y + 0.1, hall.z[0]!)
			]),
			az: AZ + 10,
			el: 22,
			room: clear,
			tall: { el: 24 }
		},
		whole: {
			points: reach(118, -168, 98),
			az: AZ,
			el: 52,
			room: clear,
			tall: tall ? { points: reach(60, -172, 80), el: 58 } : { points: reach(116, -176, 104), el: 54 },
			short: { points: reach(84, -112, 88), el: 50 }
		},
		/** The same where a window has less room beside the sentences, or names would be wider than networks. */
		closer: { points: reach(93, -150, 94), az: AZ, el: 52, room: clear }
	} satisfies Record<string, Aim>;
}
const aims: (ReturnType<typeof aimsOn> | undefined)[] = [];
const aimsFor = (frame: Frame) => {
	const tall = isTall(frame.width, frame.height);
	return (aims[+tall] ??= aimsOn(tableOf(tall)));
};

// ── Cameras ─────────────────────────────────────────────────────────────────

/** A shot in kilometres that may lean to one side. */
interface Leaning extends Shot {
	roll: number;
}
/** As in `travel-poses.ts`: a place on the ground, and where the camera stands above it. */
export interface Over {
	at: Vector3;
	dist: number;
	az: number;
	el: number;
	shiftX: number;
	shiftY: number;
}

const Y = new Vector3(0, 1, 0);
const level = (at: Vector3) => {
	const east = Y.clone().cross(at).normalize();
	return { east, north: at.clone().cross(east), up: at };
};
const bearings = (back: Vector3, { east, north, up }: { east: Vector3; north: Vector3; up: Vector3 }) => ({
	az: (((Math.atan2(back.dot(east), back.dot(north)) / DEG) % 360) + 360) % 360,
	el: Math.asin(back.dot(up)) / DEG
});

/** The camera of a pose, seen from the neighbourhood, whose ground is level elsewhere than its own. */
function leaning(pose: Pose): Leaning {
	const p = pose.focus.clone().sub(QUARTER.origin).divideScalar(KM);
	const back = new Vector3(0, 0, 1).applyQuaternion(pose.quat);
	const { az, el } = bearings(back, QUARTER);
	const right = new Vector3(1, 0, 0).applyQuaternion(pose.quat);
	const flat = lookFrom(QUARTER, az, el);
	const roll = Math.atan2(
		right.dot(new Vector3(0, 1, 0).applyQuaternion(flat)),
		right.dot(new Vector3(1, 0, 0).applyQuaternion(flat))
	);
	return {
		focus: [p.dot(QUARTER.east), p.dot(QUARTER.up), -p.dot(QUARTER.north)],
		dist: pose.dist / KM,
		az,
		el,
		roll: roll / DEG,
		shiftX: pose.shiftX,
		shiftY: pose.shiftY
	};
}
const posed = (s: Leaning): Pose => ({
	focus: inQuarter(s.focus[0] * KM, s.focus[1] * KM, s.focus[2] * KM),
	dist: s.dist * KM,
	quat: lookFrom(QUARTER, s.az, s.el, s.roll),
	shiftX: s.shiftX,
	shiftY: s.shiftY
});

/** Where the camera stands at the end, over the place on the ground in the middle of the picture. */
export function interconnectEnd(frame: Frame): Over {
	const { whole, closer } = aimsFor(frame);
	const shot = frameShot(frame, frame.width < 1200 && !frame.portrait && !frame.short ? closer : whole);
	const back = new Vector3(...toCamera(shot.az, shot.el));
	const focus = inQuarter(shot.focus[0] * KM, shot.focus[1] * KM, shot.focus[2] * KM);
	const away = QUARTER.east
		.clone()
		.multiplyScalar(back.x)
		.addScaledVector(QUARTER.up, back.y)
		.addScaledVector(QUARTER.north, -back.z);
	// Further along the same line of sight, down to the ground.
	const b = focus.dot(away);
	const down = b - Math.sqrt(b * b - focus.lengthSq() + EARTH_RADIUS ** 2);
	const at = focus.addScaledVector(away, -down).normalize();
	return {
		at,
		dist: shot.dist * KM + down,
		...bearings(away, level(at)),
		shiftX: shot.shiftX,
		shiftY: shot.shiftY
	};
}
const overPose = ({ at, az, el, ...s }: Over): Pose => ({
	focus: at.clone().multiplyScalar(EARTH_RADIUS),
	dist: s.dist,
	quat: lookFrom(level(at), az, el),
	shiftX: s.shiftX,
	shiftY: s.shiftY
});

// ── The story ───────────────────────────────────────────────────────────────

/** Moments that cameras, lines and sentences share. */
const AT = {
	others: 4.2,
	direct: 9.2,
	pairs: 12.6,
	shared: 17.6,
	close: 22.2,
	back: 28.1,
	all: 30.9
} as const;

const ramp = (t: number, from: number, to: number) => smoothstep(from, to, t);
const during = (t: number, from: number, to: number, soft = 0.4) =>
	ramp(t, from, from + soft) * (1 - ramp(t, to - soft, to));

/** A signal that is seen while it goes from one end of its way to the other. */
interface Trip {
	on: WayId;
	from: number;
	to: number;
	at: (t: number) => number;
}
/** One that is seen from afar. The way through the switch is short, that on a direct line is long. */
function glideOver(on: WayId, from: number, to: number): Trip {
	const [a, b] = on.includes('=') ? [0.28, 0.78] : [0.45, 0.55];
	return {
		on,
		from,
		to,
		at: track([
			[from, 0],
			[lerp(from, to, a), 1],
			[lerp(from, to, b), 2],
			[to - 0.15, 3]
		])
	};
}
/** Share of the way to the switch that the close view shows of a cable. */
const SLOW = 0.1;
/** One that enters and leaves the switch at given moments, slower where the close view shows its cables. */
const through = (on: WayId, from: number, inAt: number, outAt: number, to: number): Trip => ({
	on,
	from,
	to,
	at: track([
		[from, 0],
		[inAt - 0.6, 1 - SLOW],
		[inAt, 1],
		[outAt, 2],
		[outAt + 0.6, 2 + SLOW],
		[to, 3]
	])
});
const TRIPS: readonly (readonly Trip[])[] = [
	[
		glideOver('you=video', AT.direct + 1.1, AT.direct + 3.2),
		through('you-cloud', AT.close - 0.4, AT.close + 1.8, AT.close + 2.5, AT.close + 4)
	],
	[through('you-mobile', AT.close + 2.8, AT.close + 4, AT.close + 4.9, AT.back + 1.2)],
	// The others reach each other just as well.
	[glideOver('university-video', AT.back + 0.5, AT.back + 2.8)],
	[glideOver('other-cloud', AT.back + 1.2, AT.back + 3.5)]
];
const signals = (t: number) =>
	TRIPS.map((trips): Crossing => {
		const trip = trips.find(({ to }) => t < to) ?? trips.at(-1)!;
		return crossing(trip.on, trip.at(t), during(t, trip.from, trip.to, 0.35));
	}) as unknown as Interconnect['signals'];

/** Everything on the table at a moment of the step. */
export function interconnectAt(t: number): Interconnect {
	// Once the direct connections have faded there are none, or they would be seen again on the way to
	// another view. Only the first comes back, at the end.
	const again = t >= AT.shared + 1;
	return {
		...INTERCONNECT_STILL,
		presence: ramp(t, 0, 0.5),
		quiet: ramp(t, 0.5, 2.6),
		lifted: ramp(t, 0.7, 3.2),
		networks: ramp(t, AT.others, AT.others + 3.8) ** 0.8,
		direct: again ? ramp(t, AT.all + 0.4, AT.all + 1.8) : ramp(t, AT.direct, AT.direct + 1.2),
		apart: ramp(t, AT.direct - 0.6, AT.direct + 0.4) * (1 - ramp(t, AT.pairs - 0.5, AT.pairs + 0.5)),
		pairs: again ? 0 : ramp(t, AT.pairs, AT.pairs + 3.4) ** 0.9,
		faded: again ? 0 : ramp(t, AT.shared - 0.1, AT.shared + 1),
		room: ramp(t, AT.shared + 0.3, AT.shared + 1.5),
		cables: ramp(t, AT.shared + 1.1, AT.shared + 3.1),
		others: ramp(t, AT.all, AT.all + 3),
		// The table itself keeps clear of the sentences.
		margin:
			ramp(t, AT.others, AT.others + 0.6) * (1 - ramp(t, 7, 7.8)) +
			ramp(t, AT.direct - 0.6, AT.direct + 0.2) * (1 - ramp(t, AT.pairs, AT.pairs + 1)) +
			ramp(t, AT.close - 0.6, AT.close + 1) * (1 - ramp(t, AT.back + 0.3, AT.back + 1.1)) +
			ramp(t, AT.all, AT.all + 1.6),
		signals: signals(t)
	};
}

/** The exchange point as a visitor of the building would see it: its room, its equipment, its cables. */
export const EXCHANGE_ROOM: Interconnect = {
	...INTERCONNECT_STILL,
	presence: 1,
	quiet: 1,
	room: 1,
	cables: 1,
	indoors: 1
};

/**
 * What is left of the table in the first seconds of the next step. Everything that was invented
 * fades on plain paper, and only then does the paper lift from the map.
 */
export const interconnectSinks = (t: number): Interconnect => {
	const last = interconnectAt(INTERCONNECT_S);
	const presence = 1 - ramp(t, 0, 0.9);
	return { ...last, presence, quiet: 1 - ramp(t, 0.9, 1.9), margin: presence > 0 ? last.margin : 0 };
};

/** The maps behind the table. They are covered in between, so they need not be drawn. */
export const behindTable = (t: number) => (interconnectAt(t).quiet < 1 ? 1 : 0);

const rolls = new Map<string, (t: number) => number>();
const takes = new Map<string, Take>();
/** @param start the last picture of the step before */
export function interconnectPose(t: number, frame: Frame, start: (frame: Frame) => Pose): Pose {
	const name = `${frame.width}x${frame.height}`;
	let [take, roll] = [takes.get(name), rolls.get(name)];
	if (!take || !roll) {
		if (takes.size > 8) [takes, rolls].forEach((m) => m.clear());
		const first = leaning(start(frame));
		const last = leaning(overPose(interconnectEnd(frame)));
		const aim = aimsFor(frame);
		const keys: [number, Aim | Shot][] = [
			[0, first],
			[0.34, first],
			[3.2, aim.own],
			[4, aim.own],
			[7.8, aim.ring],
			[8.5, aim.ring],
			[AT.direct + 0.9, aim.pair],
			[AT.pairs - 0.3, aim.pair],
			[AT.pairs + 1.8, aim.ring],
			[AT.close - 0.6, aim.ring],
			[AT.close + 1.4, aim.switch],
			[AT.close + 5.1, aim.switch],
			[AT.back + 0.9, aim.ring],
			[AT.all - 0.1, aim.ring],
			[INTERCONNECT_S - 0.34, last],
			[INTERCONNECT_S, last]
		];
		take = new Take(keys.map(([at, show]) => ({ t: at, show: 'points' in show ? show : () => show })));
		roll = track([
			[0, first.roll],
			[3.2, 0],
			[AT.all, 0],
			[INTERCONNECT_S, last.roll]
		]);
		takes.set(name, take);
		rolls.set(name, roll);
	}
	return posed({ ...take.at(t, frame), roll: roll(t) });
}

export type TableShot = 'ring' | 'pair' | 'hall';
/** The table from where the story shows it, in another part of the window. */
export const tablePose = (shot: TableShot, frame: Frame, room: Room): Pose => {
	const { tall, short, ...aim }: Aim = aimsFor(frame)[shot];
	const own = { ...aim, ...(frame.portrait ? tall : frame.short ? short : {}), room: () => room };
	return posed({ ...frameShot(frame, own), roll: 0 });
};

// ── Words ───────────────────────────────────────────────────────────────────

/** Sentences, and when each belongs to the picture. */
export const INTERCONNECT_CUES = [
	{ id: 'internet.single', from: 0.5, to: 4 },
	{ id: 'internet.independent', from: 4.4, to: 8.7 },
	{ id: 'internet.direct', from: 9, to: 12.1 },
	{ id: 'internet.pairs', from: 12.5, to: 17.1 },
	{ id: 'internet.shared', from: 17.5, to: 22.1 },
	{ id: 'internet.each', from: 22.5, to: 30.1 },
	{ id: 'internet.together', from: 30.5 }
] as const;

/** Moments to show when motion is reduced. */
export const INTERCONNECT_STOPS: readonly number[] = [3.9, 8.4, 12, 17, 21.4, 27, INTERCONNECT_S];

/** The view for free exploration that shows what is on the table at a moment. */
export const interconnectView = (t: number): 'networks' | 'peering' | 'exchange-point' =>
	t < AT.direct ? 'networks' : t < AT.shared ? 'peering' : 'exchange-point';

/** The numbers of networks, joined to `net-`, and other things that have a name. */
export type InterconnectMark =
	`net-${NetId}` | 'direct' | 'peering' | 'exchange-point' | 'another-exchange' | 'illustrative' | 'switch';
/** A name on the table. Where that is depends on the window, and `NetworkTable.anchor` knows it. */
export interface TableMark {
	id: InterconnectMark;
	at: `table:${TableName}`;
	flat: Flat;
}
const END = INTERCONNECT_S + 9;

/** Names of things, and when they stand there. */
export const INTERCONNECT_MARKS: readonly (TableMark & { from: number; to: number })[] = [
	// Where two names meet, the first one stays: this is the one that the story is about.
	...[
		[AT.shared + 1.2, AT.close - 0.1],
		[AT.back + 0.6, END]
	].map(([from, to]) => ({
		id: 'exchange-point' as const,
		at: 'table:exchange' as const,
		flat: 'plain' as const,
		from: from!,
		to: to!
	})),
	...NETS.flatMap((id, i) => {
		const on: TableMark = { id: `net-${id}`, at: `table:${id}`, flat: 'plain' };
		const from = i === 0 ? 2.6 : AT.others + 0.9 + i * 0.55;
		const pair = i < 2;
		return [
			{ ...on, from, to: pair ? AT.close - 0.2 : AT.direct - 0.4 },
			...(pair ? [] : [{ ...on, from: AT.pairs + 0.6, to: AT.close - 0.2 }]),
			{ ...on, from: AT.back + 0.6, to: END }
		];
	}),
	{ id: 'net-you', at: 'table:port-you', flat: 'tag', from: AT.close + 1, to: AT.close + 5.4 },
	{ id: 'net-cloud', at: 'table:port-cloud', flat: 'tag', from: AT.close + 1.6, to: AT.close + 3.5 },
	{ id: 'net-mobile', at: 'table:port-mobile', flat: 'tag', from: AT.close + 3.8, to: AT.close + 5.4 },
	{ id: 'peering', at: 'table:pair', flat: 'plain', from: AT.direct + 1.1, to: AT.pairs - 0.4 },
	...[
		[7, AT.direct - 0.4],
		[AT.pairs + 0.6, AT.close - 0.2],
		[AT.back + 0.6, END]
	].map(([from, to]) => ({
		id: 'illustrative' as const,
		at: 'table:illustrative' as const,
		flat: 'plain' as const,
		from: from!,
		to: to!
	})),
	// The last picture has all of it side by side.
	{ id: 'direct', at: 'table:direct', flat: 'plain', from: AT.all + 2, to: END },
	{ id: 'another-exchange', at: 'table:another', flat: 'plain', from: AT.all + 2.4, to: END }
];
/** The names in the room of the exchange point. */
export const ROOM_MARKS: readonly TableMark[] = [{ id: 'switch', at: 'table:switch', flat: 'tag' }];
