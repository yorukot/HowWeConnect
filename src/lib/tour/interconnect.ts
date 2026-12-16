/**
 * "A network of networks": the cameras and the story of the table in `travel/interconnect.ts`.
 *
 * It begins with the last picture over greater Taipei, whose lines rise as a network of their
 * own, and it ends with a camera that stands over a place like those of `travel-poses.ts`, so
 * that the flight to the coast can go on from there.
 *
 * Told in this order: one network; many of them, each closed in itself; a direct connection
 * between two; a direct one between every two, which is too many; the shared place, to which
 * each has one; a look at the switch there, while a signal crosses it twice; all together.
 */
import { Vector3 } from 'three';
import { EARTH_RADIUS } from '../physics/facts';
import { type Aim, frameShot, type Room, roomBeside, type Shot, Take, toCamera } from '../travel/camera';
import {
	type Crossing,
	crossing,
	HUBS,
	type Interconnect,
	INTERCONNECT_STILL,
	type Island,
	inRoom,
	island,
	ISLANDS,
	JOINS,
	KM,
	nameOf,
	type NetId,
	NETS,
	portsOf,
	TABLE_BEARING,
	tableToLocal,
	way,
	type WayId
} from '../travel/interconnect';
import layout from '../travel/layout/interconnect.json';
import type { Triple } from '../travel/path';
import { inQuarter, QUARTER } from '../travel/place';
import { DEG, lookFrom, smoothstep, track } from '../world/math';
import type { Pose } from '../world/pose';
import type { Frame } from './frame';

export const INTERCONNECT_S = 33.4;

// ── Places ──────────────────────────────────────────────────────────────────

/** Cameras are found in kilometres, because `frameShot` ends at 100 000 of whatever it is given. */
const km = (x: number, y: number, z: number): Triple => {
	const p = tableToLocal(x, y, z).divideScalar(KM);
	return [p.x, p.y, p.z];
};
const roomKm = (x: number, y: number, z: number) => km(...inRoom(x, y, z));
const brim = (i: Island, grow = 1): Triple[] =>
	Array.from({ length: 12 }, (_, k) => {
		const a = (k * Math.PI) / 6;
		return km(i.x + Math.sin(a) * i.radius * grow, 0, i.z + Math.cos(a) * i.radius * grow);
	});

const { switch: box, ports } = layout;
const you = island('you');
const ring = ISLANDS.flatMap((i) => brim(i));
/** Width of the list of places at the right edge, in CSS pixels. */
const LIST = 200;
/** Between the sentences and that list. */
const clear = (frame: Frame): Room => {
	const beside = roomBeside(frame);
	if (frame.portrait) return beside;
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
const OWN: Aim = { points: brim(you, 1.1), az: AZ, el: 50, room: clear, tall: { el: 58, far: 1.05 } };
const RING: Aim = { points: ring, az: AZ, el: 55, room: clear, tall: { el: 62 }, short: { el: 52 } };
const PAIR: Aim = {
	points: [...brim(you, 1.08), ...brim(island('video'), 1.08)],
	az: AZ,
	el: 52,
	room: clear,
	tall: { el: 58, far: 1.02 }
};
/** The front of the switch with the cables that end there. */
const SWITCH: Aim = {
	points: [
		roomKm(box.x[0]! - 0.12, box.y[0]! + 0.16, box.z),
		roomKm(box.x[1]! + 0.12, box.y[0]! + 0.16, box.z),
		roomKm(box.x[0]!, ports.y + 0.34, box.z),
		roomKm(box.x[1]!, ports.y + 0.34, box.z)
	],
	az: AZ + 7,
	el: 13,
	room: clear,
	tall: { az: AZ + 5, el: 16, far: 1.02 },
	short: { far: 0.95 }
};
/** Not all of the last networks have to be in sight; the picture has no edge. */
const reach = (x0: number, x1: number, z0: number, z1: number) => [
	km(x0, 0, z0),
	km(x1, 0, z0),
	km(x0, 0, z1),
	km(x1, 0, z1)
];
const WHOLE: Aim = {
	points: reach(-165, 190, -215, 110),
	az: AZ,
	el: 46,
	room: clear,
	tall: { points: reach(-120, 130, -215, 125), el: 54 },
	short: { points: reach(-150, 190, -190, 100), el: 46 }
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
	const shot = frameShot(frame, WHOLE);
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
	shared: 17,
	close: 21,
	back: 26.9,
	all: 29.7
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
const glideOver = (on: WayId, from: number, to: number): Trip => ({
	on,
	from,
	to,
	at: track([
		[from, 0],
		[to - 0.2, 1]
	])
});
/** One that enters and leaves the switch at given moments, slower where the close view shows its cables. */
function through(on: WayId, from: number, inAt: number, outAt: number, to: number): Trip {
	const { length } = way(on);
	const [a, b] = portsOf(on);
	/** Share of the way that the close view shows of a cable. */
	const slow = 9 / length;
	return {
		on,
		from,
		to,
		at: track([
			[from, 0],
			[inAt - 0.6, a / length - slow],
			[inAt, a / length],
			[outAt, b / length],
			[outAt + 0.6, b / length + slow],
			[to, 1]
		])
	};
}
const TRIPS: readonly (readonly Trip[])[] = [
	[
		glideOver('you=video', AT.direct + 1.2, AT.direct + 3.1),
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
	return {
		...INTERCONNECT_STILL,
		presence: ramp(t, 0, 0.5),
		quiet: ramp(t, 0.5, 2.6),
		lifted: ramp(t, 0.7, 3.2),
		networks: ramp(t, AT.others, AT.others + 3.8) ** 0.8,
		direct: ramp(t, AT.direct, AT.direct + 1.2),
		apart: ramp(t, AT.direct - 0.6, AT.direct + 0.4) * (1 - ramp(t, AT.pairs - 0.5, AT.pairs + 0.5)),
		pairs: ramp(t, AT.pairs, AT.pairs + 3.4) ** 0.9,
		room: ramp(t, AT.shared - 0.2, AT.shared + 1.2),
		merged: ramp(t, AT.shared + 0.9, AT.shared + 3),
		others: ramp(t, AT.all, AT.all + 3),
		// The table itself keeps clear of the sentences.
		margin:
			ramp(t, AT.others, AT.others + 0.6) * (1 - ramp(t, 7, 7.8)) +
			ramp(t, AT.close - 0.6, AT.close + 1) * (1 - ramp(t, AT.back - 0.6, AT.back + 0.6)) +
			ramp(t, AT.all, AT.all + 1.6),
		signals: signals(t)
	};
}

/** The table sinks into the map again while the flight to the coast sets off. */
export const interconnectSinks = (t: number): Interconnect => {
	const last = interconnectAt(INTERCONNECT_S);
	const left = 1 - ramp(t, 0.2, 2.4);
	return { ...last, presence: left, quiet: last.quiet * left, margin: last.margin * left };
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
		const keys: [number, Aim | Shot][] = [
			[0, first],
			[0.34, first],
			[3.2, OWN],
			[4, OWN],
			[7.8, RING],
			[8.5, RING],
			[AT.direct + 0.9, PAIR],
			[AT.pairs - 0.3, PAIR],
			[AT.pairs + 1.8, RING],
			[AT.close - 0.6, RING],
			[AT.close + 1.4, SWITCH],
			[AT.close + 5.1, SWITCH],
			[AT.back + 0.9, RING],
			[AT.all - 0.1, RING],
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

export type TableShot = 'ring' | 'pair';
/** The table from where the story shows it, in another part of the window. */
export const tablePose = (shot: TableShot, frame: Frame, room: Room): Pose => {
	const { tall, short, ...aim } = shot === 'ring' ? RING : PAIR;
	const own = { ...aim, ...(frame.portrait ? tall : frame.short ? short : {}), room: () => room };
	return posed({ ...frameShot(frame, own), roll: 0 });
};

// ── Words ───────────────────────────────────────────────────────────────────

/** Sentences, and when each belongs to the picture. */
export const INTERCONNECT_CUES = [
	{ id: 'internet.single', from: 0.5, to: 4 },
	{ id: 'internet.independent', from: 4.4, to: 8.7 },
	{ id: 'internet.direct', from: 9, to: 12.2 },
	{ id: 'internet.pairs', from: 12.6, to: 16.6 },
	{ id: 'internet.shared', from: 17, to: 20.9 },
	{ id: 'internet.each', from: 21.3, to: 28.9 },
	{ id: 'internet.together', from: 29.3 }
] as const;

/** Moments to show when motion is reduced. */
export const INTERCONNECT_STILLS: readonly number[] = [3.6, 8.2, 11.3, 16.3, 20.2, 23.2, INTERCONNECT_S];

/** The numbers of networks, joined to `net-`, and other things that have a name. */
export type InterconnectMark =
	`net-${NetId}` | 'direct' | 'exchange-point' | 'another-exchange' | 'illustrative';
const metres = (p: Triple): Triple => tableToLocal(...p).toArray() as Triple;

/** A place on the way between the first two networks. */
const direct = JOINS.find((j) => j.a === 0 && j.b === NETS.indexOf('video'))!.direct;
const midway = metres(direct[Math.floor(direct.length * 0.4)]!.toArray());
/** For the name of the room: above its wall, to the right, where no network is. */
const { x: across, wall, z: deep } = layout.room;
const above = (right: number, near: number) => {
	const [x, y, z] = inRoom(across[1]!, wall, deep[0]!);
	return metres([x + right, y, z + near]);
};
/** Names beside a cable in the close view, under its port. */
const atPort = (id: NetId) =>
	metres(inRoom(ports.x[NETS.indexOf(id)]!, ports.y + 0.2, layout.switch.z + 0.2));

/** Names of things, and when they stand there. */
export const INTERCONNECT_MARKS: readonly {
	id: InterconnectMark;
	at: Triple;
	from: number;
	to: number;
	flat?: 'plain' | 'tag';
}[] = [
	...NETS.flatMap((id, i) => {
		const on = { id: `net-${id}` as const, at: metres(nameOf(id)), flat: 'plain' as const };
		const from = i === 0 ? 2.6 : AT.others + 0.9 + i * 0.55;
		const pair = i < 2;
		return [
			{ ...on, from, to: pair ? AT.close - 0.2 : AT.direct - 0.4 },
			...(pair ? [] : [{ ...on, from: AT.pairs + 0.6, to: AT.close - 0.2 }]),
			{ ...on, from: AT.back + 0.6, to: AT.all + 0.9 }
		];
	}),
	{ id: 'net-you', at: atPort('you'), flat: 'tag', from: AT.close + 1, to: AT.close + 5.4 },
	{ id: 'net-cloud', at: atPort('cloud'), flat: 'tag', from: AT.close + 1.6, to: AT.close + 3.5 },
	{ id: 'net-mobile', at: atPort('mobile'), flat: 'tag', from: AT.close + 3.8, to: AT.close + 5.4 },
	{
		id: 'direct',
		at: midway,
		from: AT.direct + 1.1,
		to: AT.pairs - 0.4
	},
	{ id: 'exchange-point', at: above(20, -3), flat: 'plain', from: AT.shared + 1, to: AT.close - 0.1 },
	{ id: 'exchange-point', at: above(20, -3), flat: 'plain', from: AT.back + 0.6, to: AT.all + 0.9 },
	...[
		[7, AT.direct - 0.4, 88],
		[AT.pairs + 0.6, AT.close - 0.2, 88],
		[AT.back + 0.6, AT.all + 0.5, 88],
		[AT.all + 2, INTERCONNECT_S + 9, 120]
	].map(([from, to, z]) => ({
		id: 'illustrative' as const,
		at: metres([0, 0, z!]),
		flat: 'plain' as const,
		from: from!,
		to: to!
	})),
	// The last picture has all of it side by side.
	{ id: 'exchange-point', at: above(31, 2), flat: 'plain', from: AT.all + 1.8, to: INTERCONNECT_S + 9 },
	{
		id: 'direct',
		at: metres([-88, 0, 40]),
		flat: 'plain',
		from: AT.all + 2.2,
		to: INTERCONNECT_S + 9
	},
	{
		id: 'another-exchange',
		at: metres([HUBS[1]![0], 13, HUBS[1]![1] - 8]),
		from: AT.all + 2.6,
		to: INTERCONNECT_S + 9
	}
];
