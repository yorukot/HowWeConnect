/**
 * The neighbourhood for free exploration: where to look at each thing from, what is open
 * while it is looked at, the three ways to connect, and the names of what is there.
 */
import cell from '../travel/layout/cell.json';
import exchange from '../travel/layout/exchange.json';
import home from '../travel/layout/home.json';
import street from '../travel/layout/street.json';
import { type Aim, around, frameShot, type Room, shotPose } from '../travel/camera';
import type { Triple } from '../travel/path';
import { leg, linkLength } from '../travel/routes';
import { signal, STILL, type Travel } from '../travel/state';
import { smoothstep, track } from '../world/math';
import type { Pose } from '../world/pose';
import type { Name } from './explore';
import type { Frame } from './frame';
import type { Side } from './step';
import { type MarkId, SHOTS } from './travel';

export const TRAVEL_PLACES = [
	'neighbourhood',
	'interior',
	'ethernet',
	'wifi',
	'cellular',
	'router',
	'terminal',
	'underground',
	'station',
	'exchange'
] as const;
export type TravelPlace = (typeof TRAVEL_PLACES)[number];

export const CONNECTIONS = ['ethernet', 'wifi', 'cellular'] as const;
export type Connection = (typeof CONNECTIONS)[number];

/** Nothing has to be kept free but a margin and the bar below. */
const wholeWindow = (frame: Frame): Room => ({
	left: 0.06,
	right: 0.94,
	top: frame.short ? 0.08 : 0.1,
	bottom: 1 - Math.min(0.24, 110 / frame.height)
});

const open = (changes: Partial<Travel>): Travel => ({ ...STILL, presence: 1, margin: 0, ...changes });
const indoors = open({ home: 1 });

const { computer, phone, laptop, router, ont } = home.devices;
const eye = (p: readonly number[], up = 0): Triple => [p[0]!, p[1]! + up, p[2]!];

const PLACES: Record<TravelPlace, { aim: Aim; travel: Travel }> = {
	neighbourhood: { aim: SHOTS.block, travel: open({ home: 1, ground: 1, trench: 1, hall: 1 }) },
	interior: { aim: SHOTS.flat, travel: indoors },
	ethernet: { aim: SHOTS.run, travel: { ...indoors, ethernet: 1 } },
	wifi: {
		aim: { ...SHOTS.wifi, points: [...SHOTS.wifi.points, ...around(eye(ont.at, 0.1), 0.12, 0.08)] },
		travel: { ...indoors, wifi: 1 }
	},
	cellular: { aim: SHOTS.air, travel: { ...indoors, cellular: 1, phone: 1 } },
	router: { aim: { ...SHOTS.router, points: around(eye(router.at, 0.08), 0.17, 0.1, 0.1) }, travel: indoors },
	terminal: {
		aim: { ...SHOTS.terminal, points: around(eye(ont.at, 0.03), 0.15, 0.08, 0.1) },
		travel: indoors
	},
	underground: { aim: SHOTS.dug, travel: open({ ground: 1, trench: 1 }) },
	station: { aim: SHOTS.station, travel: open({}) },
	exchange: { aim: SHOTS.section, travel: open({ ground: 1, trench: 1, hall: 1 }) }
};

function pose({ tall, short, ...rest }: Aim, frame: Frame, room = wholeWindow(frame)): Pose {
	const shaped: Aim = { ...rest, ...(frame.portrait ? tall : frame.short ? short : {}) };
	return shotPose(frameShot(frame, { ...shaped, room: () => room }));
}

/**
 * A view of one thing.
 * @param room part of the window that is free, if panels cover some of it
 */
export function travelView(place: TravelPlace, frame: Frame, room?: Room): { pose: Pose; travel: Travel } {
	const { aim, travel } = PLACES[place];
	return { pose: pose(aim, frame, room), travel };
}

// ── Ethernet, Wi-Fi, 4G / 5G ────────────────────────────────────────────────

const SHARED = leg('home', 'patch');
const FLAT = leg('home', 'fiber-flat');
const RISER = leg('home', 'fiber-riser');
const DOWN = leg('mobile', 'cell-fiber');

/** Seconds that a signal needs for its way through the picture; afterwards the scene rests. */
export const CONNECTION_S = 7;
/** When the air between the devices has been crossed, and the rest goes along cables. */
const ACROSS = 3;
const wired = track([
	[0, 0],
	[4, SHARED.from],
	[5.2, FLAT.from],
	[CONNECTION_S, RISER.from + 2]
]);
const shared = track([
	[ACROSS, SHARED.from],
	[4.6, FLAT.from],
	[CONNECTION_S, RISER.from + 2]
]);
const down = track([
	[ACROSS, 0],
	[5.2, DOWN.from + 8],
	[CONNECTION_S, DOWN.from + 60]
]);

/**
 * One way to connect, marked from the device to the line out of the house, while a signal goes
 * along it once.
 * @param time seconds since it was chosen; from `CONNECTION_S` on nothing changes any more
 */
export function connection(which: Connection, time = CONNECTION_S): Travel {
	const t = Math.min(Math.max(time, 0), CONNECTION_S);
	const last = 1 - smoothstep(CONNECTION_S - 0.8, CONNECTION_S, t);
	const { travel } = PLACES[which];
	if (which === 'ethernet')
		return { ...travel, signals: [signal('home', wired(t), last), signal(), signal()] };
	// The circles stay: they are what the way through the air looks like.
	const link = which === 'wifi' ? 'wifi' : 'cellular';
	const air = signal(link, (linkLength(link) * t) / ACROSS);
	const line =
		which === 'wifi'
			? signal('home', shared(t), smoothstep(ACROSS, ACROSS + 0.4, t) * last)
			: signal('mobile', down(t), smoothstep(ACROSS, ACROSS + 0.4, t) * last);
	return { ...travel, signals: [air, line, signal()] };
}

/** Where the names that lead to a place stand, in metres of the neighbourhood. */
export const TRAVEL_NAMES: Partial<Record<TravelPlace, Triple>> = {
	interior: [-5.5, home.building.roof + 1.2, -6],
	router: eye(router.at, 0.05),
	terminal: eye(ont.at, 0.04),
	underground: [-6, 0.4, street.ducts.z],
	station: eye(cell.antenna, 2),
	exchange: [-190, exchange.building.roof + 1.5, -26]
};

type PartId = MarkId | 'computer' | 'laptop' | 'handhole' | 'chamber';
const name = (id: PartId, at: Triple, side?: Side): Name => ({ id, at, ...(side && { side }) });
const { racks } = exchange;
const rack = (id: keyof typeof racks) => eye(racks[id].at, 1.8);
const ROUTER = name('router', TRAVEL_NAMES.router!);
const TERMINAL = name('terminal', TRAVEL_NAMES.terminal!);

/** The parts of a place that can be seen in it. They lead nowhere. */
export const TRAVEL_PARTS: Partial<Record<TravelPlace, readonly Name[]>> = {
	ethernet: [name('computer', eye(computer.at, 0.4)), ROUTER, TERMINAL],
	wifi: [name('laptop', eye(laptop.at, 0.25)), ROUTER, TERMINAL],
	cellular: [name('phone', eye(phone.at, 0.02)), name('antenna', eye(cell.antenna, 1))],
	underground: [
		name('handhole', eye(street.handhole.at)),
		name('chamber', [street.chamber.cover.x, 0, street.chamber.cover.z]),
		name('ducts', [1.5, street.ducts.top, street.ducts.z])
	],
	station: [name('antenna', eye(cell.antenna, 1)), name('cabinet', eye(cell.cabinet.at, 2))],
	exchange: [
		name('frame', rack('frame'), 'left'),
		name('line-terminal', eye(racks.access.at, 2.2)),
		name('core-router', rack('router'), 'right')
	]
};
