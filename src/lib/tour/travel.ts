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
import { type Aim, around, shotPose, Take } from '../travel/camera';
import type { Triple } from '../travel/path';
import { FOOT, leg, linkLength, route } from '../travel/routes';
import { signal, STILL, type Travel } from '../travel/state';
import { QUARTER_LON } from '../travel/place';
import { type Web, WEB_STILL } from '../travel/topology';
import { lerp, saturate, smoothstep, track } from '../world/math';
import type { Pose } from '../world/pose';
import type { Layers } from '../world/layers';
import type { World } from '../world/state';
import { type Frame, openingPose } from './frame';
import {
	INTERCONNECT_CUES,
	INTERCONNECT_MARKS,
	type InterconnectMark,
	interconnectView
} from './interconnect';
import { PAPER } from './online';
import type { StepTiming } from './machine';
import type { Cue, Mark as StepMark } from './step';
import { DESCENT_S, descentPose, HANDOVER, MAP_SCENES, type MapMark, type MapSceneId } from './travel-poses';

export type TravelStepId = 'connect' | 'local' | 'cellular' | 'provider' | 'internet' | 'coast';

/** The name of a thing, and when it stands beside it. Text belongs to the interface. */
export interface Mark extends StepMark {
	id: MarkId;
}
export type MarkId =
	| 'ethernet'
	| 'router'
	| 'terminal'
	| 'phone'
	| 'antenna'
	| 'cabinet'
	| 'station'
	| 'ducts'
	| 'exchange'
	| 'frame'
	| 'line-terminal'
	| 'core-router'
	| InterconnectMark
	| MapMark['id'];

/** Everything a moment of this part consists of. */
export interface Moment extends Pick<Layers, 'travel' | 'web'>, Partial<Pick<Layers, 'interconnect'>> {
	pose: Pose;
	world: World;
}

/** Like `Step`, without what the sequence adds to it. */
export interface TravelStep extends StepTiming {
	id: TravelStepId;
	chapter: 'travel';
	cues: readonly Cue[];
	stops: readonly number[];
	marks: readonly Mark[];
	subject(time: number): 'earth' | 'quarter';
	view(time: number): string | undefined;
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
/** The upper end of the mast. */
const MAST = plus(cell.mast.at, 0, 4.6, 0);

/** The upper edge of a rack of the exchange. */
const rack = (id: keyof typeof racks): Triple => plus(racks[id].at, 0, 2.2, 0.3);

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
	/** From behind the home over its open flat: the phone in the foreground, and the mast that hears it. */
	air: {
		points: [
			...around([-6.6, flat.floor + 0.6, -2.4], 3, 0.8, 2.6),
			...around(MAST, 3, 1, 3),
			// Its name has room above it.
			plus(MAST, 0, 8, 0)
		],
		az: 112,
		el: 27,
		tall: { az: 106, el: 36 }
	},
	/** The mast with the antenna that hears the phone, and the cabinet that belongs to it. */
	station: {
		points: [
			...around(MAST, 1.6, 0.4, 1.2),
			...around(plus(cell.mast.at, 0, 0.2, 0), 1.8, 0.2, 1.4),
			...around(plus(cell.cabinet.at, 0, 1, 0), 0.5, 1, 0.5)
		],
		az: 134,
		el: 17
	},
	facade: {
		points: [
			...around(MAST, 3, 0.6, 2),
			plus(MAST, 0, 4.5, 0),
			on('mobile', FOOT),
			plus(on('mobile', FOOT), 6, 0, 8)
		],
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

const LOCAL_S = 14.8;

/** When the cable has reached the router, and when both signals are there. */
const PLUGGED = 5.7;
const MEET = 12;
const wired = track([
	[2.1, 0],
	[3, 0.55],
	[5.2, ETHERNET.to - 0.4],
	[PLUGGED, ETHERNET.to]
]);

const room = new Take([
	{ t: 0, show: SHOTS.flat },
	{ t: 0.2, show: SHOTS.flat },
	{ t: 2, show: SHOTS.computer },
	{ t: 2.7, show: SHOTS.computer },
	{ t: 4.2, show: SHOTS.run },
	{ t: 5.7, show: SHOTS.router },
	{ t: 6.3, show: SHOTS.router },
	{ t: 7.8, show: SHOTS.wifi },
	{ t: 9.4, show: SHOTS.wifi },
	{ t: 10.8, show: SHOTS.both },
	{ t: 12, show: SHOTS.both },
	{ t: 13.1, show: SHOTS.terminal },
	{ t: 13.4, show: SHOTS.terminal },
	{ t: 14.6, show: SHOTS.riser },
	{ t: LOCAL_S, show: SHOTS.riser }
]);

/** The second run of the wired signal, and what leaves the router when both have arrived. */
const again = track([
	[10, 0],
	[MEET, ETHERNET.to]
]);
/** Where the signal is as it leaves the room. */
const LEAVING = RISER.from + 0.4;
const onward = track([
	[MEET, ETHERNET.to],
	[12.7, UPLINK.from + (UPLINK.to - UPLINK.from) * 0.55],
	[13.4, FLAT.from],
	[14.7, LEAVING]
]);
/** The first circle leaves the laptop, and others follow it as long as the laptop is on show. */
const RADIO_AT = 7;
const radio = (t: number) => Math.max(0, t - RADIO_AT) * 0.95;

/** Comes up and goes down again within `soft` seconds at both ends. */
const during = (t: number, from: number, to: number, soft = 0.35) =>
	smoothstep(from, from + soft, t) * (1 - smoothstep(to - soft, to, t));

const inRoom: Travel = { ...STILL, presence: 1, home: 1 };

// ── Step 3: out to the antenna ──────────────────────────────────────────────

const CELLULAR_S = 12;
const AIR = linkLength('cellular');
const INDOORS = linkLength('phone');

const JUMPER = leg('mobile', 'cell-jumper');
const BACKHAUL = leg('mobile', 'cell-fiber');

const journey = new Take([
	{ t: 0, show: SHOTS.riser },
	{ t: 0.2, show: SHOTS.riser },
	{ t: 1.8, show: SHOTS.phone },
	{ t: 3.1, show: SHOTS.phone },
	// Up out of the open flat, as the circles grow, until the mast that hears the phone is in the picture.
	{ t: 5.6, show: SHOTS.air },
	{ t: 6.6, show: SHOTS.air },
	{ t: 8.2, show: SHOTS.station },
	{ t: 9.2, show: SHOTS.station },
	{ t: 11.4, show: SHOTS.facade },
	{ t: CELLULAR_S, show: SHOTS.facade }
]);
/** From the phone to the router, once more; then its Wi-Fi is off. */
const radioPhone = (t: number) => INDOORS + 0.95 * t;
/** The circles of the phone grow with the picture: as the camera rises, they reach over the roofs. */
const air = track([
	[2.9, 0],
	[3.4, 0.1],
	[3.9, 0.6],
	[4.4, 4],
	[5, 17],
	[6, 42],
	[7.4, AIR],
	[9.4, AIR + 26]
]);
const cellDown = track([
	[8.4, 0],
	[9.3, JUMPER.to + 0.4],
	[9.6, BACKHAUL.from + 1],
	[11.1, FOOT],
	[CELLULAR_S - 0.3, FOOT + 1.6]
]);

// ── The maps: the end of step 4, steps 5 and 6 ───────────────────────────────

/** Seconds of a map scene that pass in one second of the tour. */
const PACE: Record<MapSceneId, number> = { city: 1.45, internet: 1, coast: 1 };
function lasts(id: MapSceneId): number {
	return MAP_SCENES[id].duration / PACE[id];
}
/** A moment of a map scene in the time of its step. */
const when = (id: MapSceneId, t: number) => t / PACE[id];
const onMap = (id: MapSceneId, t: number, frame: Frame) =>
	MAP_SCENES[id].compose(Math.min(t * PACE[id], MAP_SCENES[id].duration), frame);

/** The views of free exploration that show what is in the picture, each from a moment on. */
const shows =
	(...views: readonly (readonly [from: number, id: string | undefined])[]) =>
	(t: number): string | undefined =>
		views.findLast(([from]) => t >= from)?.[1];

/** Sentences with the moments that the scene keeps for them. */
const told = (id: MapSceneId, cues: readonly string[]): Cue[] =>
	cues.map((cue, i) => {
		const [from, to] = MAP_SCENES[id].cues[i]!;
		return { id: cue, from: when(id, from), ...(to < MAP_SCENES[id].duration && { to: when(id, to) }) };
	});
const stops = (id: MapSceneId) => MAP_SCENES[id].stops.map((t) => Math.min(when(id, t), lasts(id)));

const named = (id: MapSceneId, after = 0): Mark[] =>
	MAP_SCENES[id].marks.map((mark) => ({
		...mark,
		from: after + when(id, mark.from),
		to: after + when(id, mark.to)
	}));

// ── Step 4: under the road to the exchange ──────────────────────────────────

/** When the maps take over; the camera is still on its way up. */
const CITY_AT = 12.7;
const PROVIDER_S = CITY_AT + lasts('city');
const FRAME = leg('home', 'patch-access');
const CORE = leg('home', 'patch-router');
const passage = new Take([
	{ t: 0, show: SHOTS.facade },
	{ t: 0.2, show: SHOTS.facade },
	{ t: 2.6, show: SHOTS.dug },
	{ t: 3.6, show: SHOTS.dug },
	{ t: 5.7, show: SHOTS.block },
	{ t: 6.1, show: SHOTS.block },
	{ t: 7.8, show: SHOTS.section },
	{ t: 8, show: SHOTS.section },
	{ t: 9.1, show: SHOTS.racks },
	{ t: 11.6, show: SHOTS.racks },
	{ t: 13.8, show: () => HANDOVER },
	{ t: PROVIDER_S, show: () => HANDOVER }
]);
const under = track([
	[2, RISER.to - 3],
	[3.5, ENTRY.to],
	[4.2, MAIN.from + 4],
	[7.4, MAIN.to - 4],
	[8.9, FRAME.from - 0.3],
	[9.9, FRAME.to],
	[10.8, CORE.to],
	[11.5, OUT.from],
	[12.5, OUT.from + 12],
	[14.2, OUT.to]
]);

/** How much of the road is open: as far as the signal has come, and two of its pieces more. */
const trench = (t: number) => {
	const { x, pieces } = street.trench;
	const whole = x[1]! - x[0]!;
	return smoothstep(3.4, 4.4, t) * saturate((under(t) - MAIN.from) / whole + 2 / pieces);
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
		stops: [CONNECT_S],
		// Names of a map, without a pole; the first one waits until the island can be told from the mainland.
		marks: [
			{ id: 'taiwan', at: { lat: 24.3, lon: 121.15 }, flat: 'plain', from: 1.1, to: 2.4 },
			{ id: 'taipei', at: { lat: 25.05, lon: QUARTER_LON }, flat: 'plain', from: 2.5, to: 3.9 }
		],
		subject: (t) => (t < DESCENT_S - 2 ? 'earth' : 'quarter'),
		view: shows([4.4, 'neighbourhood'], [9, 'interior']),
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
			{ id: 'local.ethernet', from: 0.3, to: 6.1 },
			{ id: 'local.wifi', from: 6.4, to: 10.3 },
			{ id: 'local.shared', from: 10.6 }
		],
		stops: [2.7, 6, 9.2, 11.7, LOCAL_S],
		marks: [
			{ id: 'ethernet', at: on('home', 0.2), from: 1.8, to: 3.4 },
			{ id: 'router', at: plus(devices.router.at, 0, 0.05, 0), from: PLUGGED - 0.2, to: LOCAL_S + 9 },
			{ id: 'terminal', at: plus(devices.ont.at, 0, 0.04, 0), from: 12.8, to: LOCAL_S + 9 }
		],
		subject: () => 'quarter',
		view: shows(
			[0, 'interior'],
			[1.2, 'ethernet'],
			[4.9, 'router'],
			[6.6, 'wifi'],
			[10.2, 'interior'],
			[12.5, 'terminal'],
			[14, 'interior']
		),
		compose: (t, frame) => ({
			pose: shotPose(room.at(t, frame)),
			world: world(),
			web: maps,
			travel: {
				...inRoom,
				ethernet: smoothstep(13.4, 14.4, t),
				signals: [
					t < 9.9
						? signal('home', wired(t), during(t, 1.9, 6.6), 12)
						: t < MEET
							? signal('home', again(t), smoothstep(9.9, 10.4, t), 12)
							: signal('home', onward(t), 1, 12),
					signal('wifi', radio(t), smoothstep(RADIO_AT, RADIO_AT + 0.2, t)),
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
			{ id: 'cellular.another', from: 0.3, to: 4.7 },
			{ id: 'cellular.station', from: 4.9, to: 9.1 },
			{ id: 'cellular.physical', from: 9.4 }
		],
		stops: [2.8, 6.4, 9, CELLULAR_S],
		marks: [
			{ id: 'phone', at: plus(PHONE, 0, 0.05, 0), from: 4.6, to: 7 },
			{ id: 'station', at: MAST, from: 4.9, to: 7.2 },
			{ id: 'antenna', at: plus(ANTENNA, 0, 1, 0), from: 7.7, to: 10.2 },
			{ id: 'cabinet', at: plus(cell.cabinet.at, 0, 2, 0), from: 7.9, to: 10.2 },
			{ id: 'station', at: MAST, from: 10.8, to: CELLULAR_S + 9 }
		],
		subject: () => 'quarter',
		view: shows([0, 'interior'], [1.2, 'cellular'], [7.4, 'station']),
		compose: (t, frame) => ({
			pose: shotPose(journey.at(t, frame)),
			world: world(),
			web: maps,
			travel: {
				...inRoom,
				ethernet: 1 - smoothstep(0, 1.2, t),
				phone: smoothstep(1.9, 2.9, t),
				signals: [
					t < 4
						? signal('home', LEAVING, 1 - smoothstep(0, 1.2, t), 12)
						: signal('mobile', cellDown(t), smoothstep(8.1, 8.6, t), 60),
					t < 2.9
						? signal('phone', radioPhone(t), during(t, 0.1, 2, 0.6))
						: signal('cellular', air(t), during(t, 2.9, 9.4, 0.5)),
					t < 1.2 ? signal('wifi', radio(LOCAL_S), 1 - smoothstep(0, 1, t)) : signal()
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
		stops: [3.4, 6, 11.5, PROVIDER_S],
		marks: [
			{ id: 'ducts', at: [0.5, street.ducts.top, street.ducts.z], from: 2.6, to: 4.2 },
			{ id: 'exchange', at: [-190, 19, -20], from: 5.4, to: 7.4 },
			// In the order in which the signal comes to them.
			{ id: 'frame', at: rack('frame'), from: 9, to: 12 },
			{ id: 'line-terminal', at: rack('access'), from: 9.8, to: 12 },
			{ id: 'core-router', at: rack('router'), from: 10.7, to: 12 },
			...named('city', CITY_AT)
		],
		subject: () => 'quarter',
		view: shows(
			[0, 'station'],
			[1.5, 'underground'],
			[4.4, 'neighbourhood'],
			[6.8, 'exchange'],
			[CITY_AT, 'neighbourhood'],
			[CITY_AT + 0.9, 'metro']
		),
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
					cellular: 0.5 * smoothstep(4, 5.8, t) * (1 - smoothstep(6.6, 8, t)),
					home: 1 - smoothstep(3.8, 5.6, t),
					// What has been opened stays open: the map covers it before it could be seen closing.
					ground: smoothstep(1, 2.9, t),
					// The road opens a little ahead of the signal.
					trench: trench(t),
					hall: smoothstep(6, 7.8, t),
					traffic: smoothstep(4, 5.8, t) * lerp(1, 0.6, smoothstep(6.8, 8.4, t)),
					beat: t,
					signals: [
						t < 1.6
							? signal('mobile', cellDown(CELLULAR_S), 1 - smoothstep(0.2, 1.5, t), 60)
							: signal(
									'home',
									under(t),
									smoothstep(2, 2.6, t) * (1 - smoothstep(13.4, 14.4, t)),
									30 + 400 * smoothstep(4, 6, t)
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
		cues: INTERCONNECT_CUES,
		stops: stops('internet'),
		marks: INTERCONNECT_MARKS,
		subject: () => 'quarter',
		view: interconnectView,
		compose: (t, frame) => above('internet', t, frame)
	},
	{
		id: 'coast',
		chapter: 'travel',
		enter: 1.6,
		duration: lasts('coast'),
		hold: 4,
		cues: told('coast', ['coast.cities', 'coast.ocean', 'coast.how']),
		stops: stops('coast'),
		marks: named('coast'),
		subject: () => 'earth',
		view: shows([0, 'exchange-point'], [1.5, 'backbone'], [6, undefined]),
		compose: (t, frame) => above('coast', t, frame)
	}
];
