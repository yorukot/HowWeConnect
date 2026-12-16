/**
 * Fourth part of the tour: how data travels.
 *
 * One shot without a cut, from the globe into a flat, along the cables and through the air
 * to the exchange and back up over the city. A step says when its sentences appear, where
 * the camera is and what the signal does, all as functions of its own time; nothing here
 * draws. Every step begins exactly where the one before it ends.
 *
 * The signal leads. It is told by tables of moments and distances along its route, and the
 * camera keys that follow it are placed with the same tables.
 */
import type { Vector3 } from 'three';
import cell from '../travel/layout/cell.json';
import exchange from '../travel/layout/exchange.json';
import home from '../travel/layout/home.json';
import street from '../travel/layout/street.json';
import { type Aim, around, type Shot, shotPose, Take } from '../travel/camera';
import type { Triple } from '../travel/path';
import { leg, linkLength, route } from '../travel/routes';
import { signal, STILL, type Travel } from '../travel/state';
import { type Web, WEB_STILL, webAnchor } from '../travel/topology';
import { QUARTER } from '../travel/place';
import { lerp, saturate, smoothstep, track } from '../world/math';
import type { Pose } from '../world/pose';
import type { Layers } from '../world/layers';
import type { World } from '../world/state';
import { type Frame, openingPose } from './frame';
import { PAPER } from './online';
import type { StepTiming } from './machine';
import type { Cue, Mark as StepMark } from './step';
import { DESCENT_S, descentPose, HANDOVER, MAP_SCENES, type MapSceneId } from './travel-poses';

export type TravelStepId = 'connect' | 'local' | 'cellular' | 'provider' | 'internet' | 'coast';

/** The name of a thing, and when it stands beside it. Text belongs to the interface. */
export interface Mark extends StepMark {
	id: MarkId;
	/** Metres in the neighbourhood. */
	at: Triple;
}
export type MarkId =
	| 'ethernet'
	| 'router'
	| 'terminal'
	| 'mobile'
	| 'station'
	| 'ducts'
	| 'exchange'
	| 'illustrative'
	| 'peering'
	| 'exchange-point'
	| 'taipei'
	| 'los-angeles';

/** Everything a moment of this part consists of. */
export interface Moment extends Pick<Layers, 'travel' | 'web'> {
	pose: Pose;
	world: World;
}

/** Like `Step`, without what the sequence adds to it. */
export interface TravelStep extends StepTiming {
	id: TravelStepId;
	chapter: 'travel';
	cues: readonly Cue[];
	stills: readonly number[];
	marks: readonly Mark[];
	subject(time: number): 'earth' | 'quarter';
	compose(time: number, frame: Frame): Moment;
}

const xyz = (v: Vector3): Triple => [v.x, v.y, v.z];
const plus = (p: Triple | readonly number[], x: number, y: number, z: number): Triple => [
	p[0]! + x,
	p[1]! + y,
	p[2]! + z
];
/** A point of a route, a number of metres after the start of one of its legs. */
const on = (id: 'home' | 'mobile', s: number): Triple => xyz(route(id).path.point(s));

// ── Places ──────────────────────────────────────────────────────────────────

const { devices, building, flat } = home;
const { racks } = exchange;
const JACK: Triple = on('home', 0);
const ROUTER = plus(devices.router.at, 0, 0.1, 0);
const TERMINAL = plus(devices.ont.at, 0, 0.06, 0);
const PHONE = devices.phone.at as unknown as Triple;
const LAPTOP = plus(devices.laptop.at, 0, 0.1, 0);
const ANTENNA = cell.antenna as unknown as Triple;

/** Where the line of the cell site comes to the ground, along its route. */
const FOOT = (() => {
	const { points, at } = route('mobile').path;
	return at[points.findIndex((p) => p.y < 0.5)]!;
})();

const box = (x: readonly number[], y: readonly number[], z: readonly number[]): Triple[] =>
	[0, 1, 2, 3, 4, 5, 6, 7].map((i) => [x[i & 1]!, y[(i >> 1) & 1]!, z[i >> 2]!]);

// ── Shots ───────────────────────────────────────────────────────────────────

export const SHOTS = {
	building: {
		points: box(building.x, [0, building.roof + 3], building.z),
		az: 158,
		el: 32,
		far: 1.25,
		tall: { far: 1.05 }
	},
	flat: {
		points: box([flat.x[0]!, flat.x[1]!], [flat.floor, flat.ceiling], [-7, 0]),
		az: 172,
		el: 43,
		tall: { el: 50, points: box([flat.x[0]!, -3.2], [flat.floor, flat.ceiling], [-5.6, 0]) }
	},
	computer: {
		points: [...around(JACK, 0.16, 0.1, 0.12), plus(JACK, -0.3, 0.12, 0), plus(JACK, 0.14, -0.28, 0)],
		middle: JACK,
		az: 138,
		el: 27,
		far: 1.05
	},
	/** The whole way of the cable through the room. */
	run: {
		points: [
			...around(JACK, 0.25, 0.1, 0.1),
			[home.room.x[1]!, flat.floor, home.room.z[0]!],
			plus(ROUTER, -0.3, -0.5, 0.3),
			[home.room.x[1]!, flat.floor, 0]
		],
		az: 202,
		el: 42
	},
	router: {
		points: [...around(ROUTER, 0.2, 0.13, 0.12), plus(TERMINAL, 0.08, 0, 0)],
		az: 192,
		el: 27,
		far: 1.1
	},
	wifi: {
		points: [...around(LAPTOP, 0.24, 0.16, 0.2), ...around(ROUTER, 0.2, 0.14, 0.1)],
		az: 205,
		el: 30,
		far: 1.02,
		tall: { az: 214, el: 46 }
	},
	both: {
		points: [
			...around(JACK, 0.3, 0.3, 0.2),
			...around(LAPTOP, 0.3, 0.1, 0.2),
			...around(ROUTER, 0.5, 0.15, 0.1),
			[home.room.x[1]!, flat.floor, home.room.z[0]!]
		],
		az: 190,
		el: 40
	},
	terminal: {
		points: [
			...around(ROUTER, 0.18, 0.12, 0.1),
			...around(TERMINAL, 0.2, 0.12, 0.1),
			plus(TERMINAL, 0.5, -0.4, 0.2)
		],
		az: 184,
		el: 25,
		far: 1.05
	},
	riser: {
		points: [
			...around(ROUTER, 0.2, 0.14, 0.1),
			plus(TERMINAL, 0.2, -0.4, 0.2),
			xyz(route('home').path.point(leg('home', 'fiber-riser').from)),
			plus(home.devices.laptop.at, -0.3, 0.2, 0.2)
		],
		az: 196,
		el: 46
	},
	phone: {
		points: around(PHONE, 0.045, 0.005, 0.085),
		az: 174,
		el: 56,
		far: 1.3
	},
	/** The mast with the antenna that hears the phone. */
	station: {
		points: [
			...around([ANTENNA[0] - 0.6, ANTENNA[1] - 0.2, ANTENNA[2] - 0.3], 1.6, 1.4, 1.2),
			...around(plus(cell.cabinet.at, 0, 1, 0), 0.5, 1, 0.5)
		],
		az: 134,
		el: 17
	},
	facade: {
		points: [...around(ANTENNA, 3, 1.5, 2), on('mobile', FOOT), on('mobile', FOOT + 14)],
		middle: [-74, 16, -13],
		az: 140,
		el: 24
	},
	dug: {
		points: box(street.opening.x, [-1.8, 2.5], [0, street.opening.z[1]!]),
		az: 158,
		el: 33
	},
	block: {
		points: [
			[-196, 0, 6],
			[8, 0, 6],
			[0, 16, -10],
			[-190, 18, -30]
		],
		az: 165,
		el: 36,
		tall: { az: 140, el: 42 }
	},
	/** The front of the exchange, cut open from the cellar to the equipment. */
	section: {
		points: box(
			[exchange.pit.x[0]!, exchange.pit.x[1]!],
			[exchange.vault.floor, exchange.hall.ceiling],
			[racks.frame.at[2]!, -14]
		),
		az: 160,
		el: 22
	},
	racks: {
		points: box(
			[racks.frame.at[0]! - 0.5, racks.router.at[0]! + 0.5],
			[exchange.hall.floor + 0.5, exchange.hall.floor + 2.6],
			[racks.frame.at[2]!, racks.frame.at[2]! + 0.3]
		),
		az: 168,
		el: 14
	}
} satisfies Record<string, Aim>;

const ETHERNET = leg('home', 'ethernet');
const UPLINK = leg('home', 'patch');
const FLAT = leg('home', 'fiber-flat');
const RISER = leg('home', 'fiber-riser');
const ENTRY = leg('home', 'fiber-entry');
const MAIN = leg('home', 'fiber-main');
const OUT = leg('home', 'fiber-out');

// ── Step 1: down to the room ────────────────────────────────────────────────

const CONNECT_S = 11;

/** The resting globe at the end of the part before. */
const globe = (frame: Frame): Pose => ({ ...openingPose(frame), shiftX: frame.short ? 0.1 : 0 });

/** Two movements one after the other that overlap: the second sets off before the first has stopped. */
function chained(first: Pose, joint: Pose, second: Pose): Pose {
	const quat = second.quat.clone().multiply(joint.quat.clone().invert()).multiply(first.quat);
	return {
		focus: first.focus.clone().add(second.focus).sub(joint.focus),
		dist: (first.dist * second.dist) / joint.dist,
		quat,
		shiftX: first.shiftX + second.shiftX - joint.shiftX,
		shiftY: first.shiftY + second.shiftY - joint.shiftY
	};
}

const approach = new Take([
	{ t: DESCENT_S - 1.7, show: () => HANDOVER },
	{ t: 8.4, show: SHOTS.building },
	{ t: 10.7, show: SHOTS.flat },
	{ t: CONNECT_S, show: SHOTS.flat }
]);

// ── Step 2: the room ────────────────────────────────────────────────────────

const LOCAL_S = 16.4;
const WIFI = linkLength('wifi');

/** When both signals are at the router. */
const MEET = 12.9;
const wired = track([
	[2.3, 0],
	[3.2, 0.55],
	[5.9, ETHERNET.to - 0.4],
	[6.5, ETHERNET.to]
]);

const room = new Take([
	{ t: 0, show: SHOTS.flat },
	{ t: 0.2, show: SHOTS.flat },
	{ t: 2.2, show: SHOTS.computer },
	{ t: 2.9, show: SHOTS.computer },
	{ t: 4.5, show: SHOTS.run },
	{ t: 6.2, show: SHOTS.router },
	{ t: 6.9, show: SHOTS.router },
	{ t: 8.5, show: SHOTS.wifi },
	{ t: 10.4, show: SHOTS.wifi },
	{ t: 11.7, show: SHOTS.both },
	{ t: 13, show: SHOTS.both },
	{ t: 14.3, show: SHOTS.terminal },
	{ t: 14.8, show: SHOTS.terminal },
	{ t: 16.1, show: SHOTS.riser },
	{ t: LOCAL_S, show: SHOTS.riser }
]);

/** The second run of the wired signal, and what leaves the router when both have arrived. */
const again = track([
	[10.6, 0],
	[MEET, ETHERNET.to]
]);
const onward = track([
	[MEET, ETHERNET.to],
	[13.9, UPLINK.from + (UPLINK.to - UPLINK.from) * 0.55],
	[14.7, FLAT.from],
	[16.3, RISER.from + 1.5]
]);
const radio = track([
	[8, 0],
	[10.6, WIFI * 1.6]
]);
const radioAgain = track([
	[11, 0],
	[MEET, WIFI]
]);

/** Comes up and goes down again within `soft` seconds at both ends. */
const during = (t: number, from: number, to: number, soft = 0.35) =>
	smoothstep(from, from + soft, t) * (1 - smoothstep(to - soft, to, t));

const inRoom: Travel = { ...STILL, presence: 1, home: 1 };

// ── Step 3: out to the antenna ──────────────────────────────────────────────

const CELLULAR_S = 14.2;
const AIR = linkLength('cellular');
const INDOORS = linkLength('phone');

/** A camera that stands at one place and looks at another. */
const standing =
	(eye: Triple, at: Triple, shift: (f: Frame) => [number, number], dist?: number) =>
	(f: Frame): Shot => {
		const d = [eye[0] - at[0], eye[1] - at[1], eye[2] - at[2]] as const;
		const length = Math.hypot(...d);
		const k = (dist ?? length) / length;
		const [shiftX, shiftY] = shift(f);
		return {
			focus: [eye[0] - d[0] * k, eye[1] - d[1] * k, eye[2] - d[2] * k],
			dist: dist ?? length,
			az: ((Math.atan2(d[0], -d[2]) * 180) / Math.PI + 360) % 360,
			el: (Math.asin(d[1] / length) * 180) / Math.PI,
			shiftX,
			shiftY
		};
	};
const beside = (f: Frame): [number, number] => (f.portrait ? [0, -0.1] : f.short ? [0.18, 0] : [0.15, 0]);

const JUMPER = leg('mobile', 'cell-jumper');
const BACKHAUL = leg('mobile', 'cell-fiber');

/** Behind the phone, looking the way its signal goes. */
const LEAVING: Aim = { points: around(PHONE, 0.14, 0.06, 0.14), az: 122, el: 36 };

const journey = new Take([
	{ t: 0, show: SHOTS.riser },
	{ t: 0.2, show: SHOTS.riser },
	{ t: 1.9, show: SHOTS.phone },
	{ t: 3.5, show: SHOTS.phone },
	// Up from the phone to the window; the antenna stands in it. Then out where its signal goes,
	// along the street, because there are houses in the direct line.
	{ t: 4.5, show: LEAVING },
	{ t: 4.8, show: LEAVING },
	{ t: 5.8, show: standing([-5.9, 14.62, -1.4], [-8.7, 14.2, -2], beside, 2.6), walk: true },
	{ t: 6.6, show: standing([-6.9, 14.3, -1.62], ANTENNA, beside, 2.6), walk: true },
	{ t: 7.2, show: standing([-9.42, 14.62, -1.74], ANTENNA, beside, 4), walk: true },
	{ t: 7.9, show: standing([-21, 18.4, 1.8], ANTENNA, beside, 30), walk: true },
	{ t: 8.8, show: standing([-41, 27.5, 1], ANTENNA, beside), walk: true },
	{ t: 10.2, show: SHOTS.station },
	{ t: 10.9, show: SHOTS.station },
	{ t: 13.4, show: SHOTS.facade },
	{ t: CELLULAR_S, show: SHOTS.facade }
]);
/** From the phone to the router, once more; then its Wi-Fi is off. */
const radioPhone = track([
	[0, 0],
	[2.4, INDOORS * 1.5]
]);
/** Close to the phone its signal is drawn with fronts as close together as those in the room. */
const outwards = track([
	[4, 0],
	[4.5, 0.32],
	[5.2, 0.85],
	[6.6, linkLength('window') * 1.3]
]);
const air = track([
	[5.2, 2],
	[6.8, 8],
	[10, AIR + 4]
]);
const cellDown = track([
	[10, 0],
	[11.1, JUMPER.to + 0.4],
	[11.4, BACKHAUL.from + 1],
	[13.1, FOOT],
	[CELLULAR_S - 0.2, FOOT + 16]
]);

// ── The maps: the end of step 4, steps 5 and 6 ───────────────────────────────

/** Seconds of a map scene that pass in one second of the tour. */
const PACE: Record<MapSceneId, number> = { city: 1.2, internet: 1.15, coast: 1.25 };
function lasts(id: MapSceneId): number {
	return MAP_SCENES[id].duration / PACE[id];
}
/** A moment of a map scene in the time of its step. */
const when = (id: MapSceneId, t: number) => t / PACE[id];
const onMap = (id: MapSceneId, t: number, frame: Frame) =>
	MAP_SCENES[id].compose(Math.min(t * PACE[id], MAP_SCENES[id].duration), frame);

/** Sentences with the moments that the scene keeps for them. */
const told = (id: MapSceneId, cues: readonly string[]): Cue[] =>
	cues.map((cue, i) => {
		const [from, to] = MAP_SCENES[id].cues[i]!;
		return { id: cue, from: when(id, from), ...(to < MAP_SCENES[id].duration && { to: when(id, to) }) };
	});
const stills = (id: MapSceneId) => MAP_SCENES[id].stills.map((t) => Math.min(when(id, t), lasts(id)));

const NAMES: Partial<Record<string, MarkId>> = { exchange: 'exchange-point' };
const named = (id: MapSceneId): Mark[] =>
	MAP_SCENES[id].marks.map((mark) => {
		const p = webAnchor(mark.id).sub(QUARTER.origin);
		return {
			id: NAMES[mark.id] ?? (mark.id as MarkId),
			at: [p.dot(QUARTER.east), p.dot(QUARTER.up), -p.dot(QUARTER.north)],
			from: when(id, mark.from),
			to: when(id, mark.to)
		};
	});

const COAST_S = 17.6;
/** When Los Angeles comes over the horizon. */
const OVERSEAS = when('coast', 16.2);

// ── Step 4: under the road to the exchange ──────────────────────────────────

/** When the maps take over; the camera is still on its way up. */
const CITY_AT = 13.8;
const PROVIDER_S = CITY_AT + lasts('city');
const FRAME = leg('home', 'patch-access');
const CORE = leg('home', 'patch-router');
const passage = new Take([
	{ t: 0, show: SHOTS.facade },
	{ t: 0.2, show: SHOTS.facade },
	{ t: 2.8, show: SHOTS.dug },
	{ t: 3.9, show: SHOTS.dug },
	{ t: 6.3, show: SHOTS.block },
	{ t: 6.9, show: SHOTS.block },
	{ t: 8.8, show: SHOTS.section },
	{ t: 9.2, show: SHOTS.section },
	{ t: 10.4, show: SHOTS.racks },
	{ t: 12.4, show: SHOTS.racks },
	{ t: 14.9, show: () => HANDOVER },
	{ t: PROVIDER_S, show: () => HANDOVER }
]);
const under = track([
	[2.2, RISER.to - 3],
	[3.8, ENTRY.to],
	[4.5, MAIN.from + 4],
	[8.2, MAIN.to - 4],
	[10, FRAME.from - 0.3],
	[10.9, FRAME.to],
	[11.7, CORE.to],
	[12.5, OUT.from],
	[13.5, OUT.from + 12],
	[15.3, OUT.to]
]);

/** How much of the road is open: as far as the signal has come, and two of its pieces more. */
const trench = (t: number) => {
	const { x, pieces } = street.trench;
	const whole = x[1]! - x[0]!;
	return smoothstep(3.6, 4.6, t) * saturate((under(t) - MAIN.from) / whole + 2 / pieces);
};

// ── The steps ───────────────────────────────────────────────────────────────

/** The globe of the part before, with its cables and satellites until the camera is below them. */
const world = (dist = 0): World => ({
	...PAPER,
	activity: lerp(0, 0.62, smoothstep(3e5, 6e6, dist)),
	satellites: smoothstep(1.5e6, 1.2e7, dist)
});
/** The neighbourhood as seen from high above: the map takes its place. */
const seen = (dist: number) => 1 - smoothstep(1600, 4200, dist);
const maps: Web = { ...WEB_STILL, presence: 1 };

/** A scene of the maps alone. No cable is drawn in the sea: what is in it belongs to the next part. */
const above = (id: MapSceneId, t: number, frame: Frame): Moment => {
	const scene = onMap(id, t, frame);
	return { ...scene, world: world(), travel: STILL };
};

/**
 * The last picture of this part, in any window: the Pacific, with Taipei on one side and Los
 * Angeles on the other and nothing between them. The next part begins with it.
 */
export const pacificPose = (frame: Frame): Pose =>
	MAP_SCENES.coast.compose(MAP_SCENES.coast.duration, frame).pose;

export const TRAVEL: readonly TravelStep[] = [
	{
		id: 'connect',
		chapter: 'travel',
		enter: 2.4,
		duration: CONNECT_S,
		hold: 2,
		cues: [{ id: 'connect.lead', from: 0.6 }],
		stills: [CONNECT_S],
		marks: [],
		subject: (t) => (t < DESCENT_S - 2 ? 'earth' : 'quarter'),
		compose: (t, frame) => {
			const down = descentPose(t, globe(frame));
			const pose = chained(down, shotPose(HANDOVER), shotPose(approach.at(t, frame)));
			return {
				pose,
				world: world(pose.dist),
				travel: { ...STILL, presence: seen(pose.dist), home: smoothstep(7.9, 10.6, t) },
				web: { ...maps, presence: smoothstep(0, 0.6, t) }
			};
		}
	},
	{
		id: 'local',
		chapter: 'travel',
		enter: 1.6,
		duration: LOCAL_S,
		hold: 2.5,
		cues: [
			{ id: 'local.ethernet', from: 0.3, to: 6.8 },
			{ id: 'local.wifi', from: 7.1, to: 10.6 },
			{ id: 'local.shared', from: 10.9 }
		],
		stills: [3, 9.7, 12.2, LOCAL_S],
		marks: [
			{ id: 'ethernet', at: on('home', 0.2), from: 2, to: 3.6 },
			{ id: 'router', at: plus(ROUTER, 0, 0.08, 0), from: 11.5, to: 13.5 },
			{ id: 'terminal', at: plus(TERMINAL, 0, 0.08, 0), from: 14.1, to: LOCAL_S + 9 }
		],
		subject: () => 'quarter',
		compose: (t, frame) => ({
			pose: shotPose(room.at(t, frame)),
			world: world(),
			web: maps,
			travel: {
				...inRoom,
				signals: [
					t < 10.5
						? signal('home', wired(t), during(t, 2.1, 7), 12)
						: t < MEET
							? signal('home', again(t), smoothstep(10.5, 11, t), 12)
							: signal('home', onward(t), 1, 12),
					t < 10.8
						? signal('wifi', radio(t), during(t, 7.9, 10.8))
						: signal('wifi', radioAgain(t) + 0.46 * smoothstep(11, MEET, t), during(t, 10.9, 13.4)),
					signal()
				]
			}
		})
	},
	{
		id: 'cellular',
		chapter: 'travel',
		enter: 1.6,
		duration: CELLULAR_S,
		hold: 3,
		cues: [
			{ id: 'cellular.another', from: 0.3, to: 4 },
			{ id: 'cellular.station', from: 4.3, to: 10.3 },
			{ id: 'cellular.physical', from: 10.7 }
		],
		stills: [3.6, 6.1, 10.2, CELLULAR_S],
		marks: [
			{ id: 'mobile', at: plus(ANTENNA, 0, 1.2, 0), from: 9.2, to: 10.9 },
			{ id: 'station', at: plus(cell.cabinet.at, 0, 2, 0), from: 9.4, to: CELLULAR_S + 9 }
		],
		subject: () => 'quarter',
		compose: (t, frame) => ({
			pose: shotPose(journey.at(t, frame)),
			world: world(),
			web: maps,
			travel: {
				...inRoom,
				phone: smoothstep(2.2, 3.3, t),
				signals: [
					t < 4
						? signal('home', RISER.from + 1.5, 1 - smoothstep(0, 1.2, t), 12)
						: signal('mobile', cellDown(t), smoothstep(9.7, 10.2, t), 60),
					signal('cellular', air(t), during(t, 5.6, 10.3, 0.6)),
					t < 3
						? signal('phone', radioPhone(t), 0.55 * during(t, 0.1, 2.3, 0.6))
						: signal('window', outwards(t), during(t, 4, 6.6))
				]
			}
		})
	},
	{
		id: 'provider',
		chapter: 'travel',
		enter: 1.6,
		duration: PROVIDER_S,
		hold: 2,
		cues: [{ id: 'provider.lead', from: 0.4 }],
		stills: [3.6, 6.7, 11.8, PROVIDER_S],
		marks: [
			{ id: 'ducts', at: [0.5, street.ducts.top, street.ducts.z], from: 2.8, to: 4.4 },
			{ id: 'exchange', at: [-190, 19, -20], from: 6, to: 8.2 }
		],
		subject: () => 'quarter',
		compose: (t, frame) => {
			const city = onMap('city', Math.max(0, t - CITY_AT), frame);
			const pose = chained(shotPose(passage.at(t, frame)), shotPose(HANDOVER), city.pose);
			return {
				pose,
				world: world(),
				travel: {
					...inRoom,
					presence: seen(pose.dist),
					phone: 1,
					// The way of the mobile network stays apart from that of the home.
					cellular: 0.5 * smoothstep(4.4, 6.4, t) * (1 - smoothstep(7.4, 9, t)),
					home: 1 - smoothstep(4, 6, t),
					ground: smoothstep(1.1, 3.1, t) * (1 - smoothstep(12.7, 14.5, t)),
					// The road opens a little ahead of the signal.
					trench: trench(t) * (1 - smoothstep(12.7, 14.5, t)),
					hall: smoothstep(6.7, 8.8, t) * (1 - smoothstep(12.5, 14.2, t)),
					traffic: smoothstep(4.2, 6.4, t) * lerp(1, 0.6, smoothstep(7.6, 9.4, t)),
					beat: t,
					signals: [
						t < 1.6
							? signal('mobile', cellDown(CELLULAR_S), 1 - smoothstep(0.2, 1.5, t), 60)
							: signal(
									'home',
									under(t),
									smoothstep(2.2, 2.8, t) * (1 - smoothstep(14.4, 15.4, t)),
									30 + 400 * smoothstep(4.2, 6.6, t)
								),
						signal(),
						signal()
					]
				},
				web: city.web
			};
		}
	},
	{
		id: 'internet',
		chapter: 'travel',
		enter: 1.6,
		duration: lasts('internet'),
		hold: 3,
		cues: [
			...told('internet', ['internet.single', 'internet.independent', 'internet.direct', 'internet.shared']),
			{ id: 'internet.information', from: when('internet', 18.4), to: when('internet', 23.6) },
			{ id: 'internet.together', from: when('internet', 24) }
		],
		stills: stills('internet'),
		marks: named('internet'),
		subject: () => 'earth',
		compose: (t, frame) => above('internet', t, frame)
	},
	{
		id: 'coast',
		chapter: 'travel',
		enter: 1.6,
		duration: COAST_S,
		hold: 4,
		cues: [
			...told('coast', ['coast.cities']),
			// The other shore is on show before it is said what lies between.
			{ id: 'coast.ocean', from: OVERSEAS + 0.4, to: 16 },
			{ id: 'coast.how', from: 16.4 }
		],
		stills: [...stills('coast'), COAST_S],
		marks: named('coast').map((m) => (m.id === 'los-angeles' ? { ...m, from: OVERSEAS } : m)),
		subject: () => 'earth',
		compose: (t, frame) => above('coast', t, frame)
	}
];
