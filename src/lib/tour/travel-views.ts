/**
 * The neighbourhood for free exploration: where to look at each thing from, what is open
 * while it is looked at, and the three ways to connect, marked in the same surroundings.
 */
import cell from '../travel/layout/cell.json';
import exchange from '../travel/layout/exchange.json';
import home from '../travel/layout/home.json';
import street from '../travel/layout/street.json';
import { type Aim, around, frameShot, type Room, shotPose } from '../travel/camera';
import { leg, linkLength, route } from '../travel/routes';
import { signal, STILL, type Travel } from '../travel/state';
import { lerp, smoothstep, track } from '../world/math';
import type { Pose } from '../world/pose';
import type { Frame } from './frame';
import { SHOTS } from './travel';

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

const { phone, laptop, router } = home.devices;
const eye = (p: readonly number[], up = 0) => [p[0]!, p[1]! + up, p[2]!] as const;

const PLACES: Record<TravelPlace, { aim: Aim; travel: Travel }> = {
	neighbourhood: { aim: SHOTS.block, travel: open({ home: 1, ground: 1, trench: 1, hall: 1 }) },
	interior: { aim: SHOTS.flat, travel: indoors },
	ethernet: { aim: SHOTS.run, travel: { ...indoors, ethernet: 1 } },
	wifi: { aim: SHOTS.wifi, travel: { ...indoors, wifi: 1 } },
	cellular: {
		aim: {
			points: [...around(eye(phone.at), 1.5, 1), ...around(eye(cell.antenna), 3, 2)],
			az: 196,
			el: 22,
			tall: { az: 246, el: 34 }
		},
		travel: { ...indoors, cellular: 1, phone: 1 }
	},
	router: { aim: { ...SHOTS.router, points: around(eye(router.at, 0.08), 0.17, 0.1, 0.1) }, travel: indoors },
	terminal: {
		aim: { ...SHOTS.terminal, points: around(eye(home.devices.ont.at, 0.03), 0.15, 0.08, 0.1) },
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

const END = route('home').length;
const SHARED = leg('home', 'patch');
const MAIN = leg('home', 'fiber-main');
const DOWN = leg('mobile', 'cell-fiber');

/** Seconds that a signal needs for its whole way; afterwards the scene rests. */
export const CONNECTION_S = 9;
const wired = track([
	[0, 0],
	[2.2, SHARED.from],
	[4.6, MAIN.from],
	[7.4, MAIN.to],
	[CONNECTION_S, END - 120]
]);
const shared = track([
	[2, SHARED.from],
	[4.6, MAIN.from],
	[7.4, MAIN.to],
	[CONNECTION_S, END - 120]
]);
const down = track([
	[3, 0],
	[6, DOWN.from + 40],
	[CONNECTION_S, DOWN.from + 200]
]);

/**
 * One way to connect, marked from the device to the network of its operator, while a signal
 * goes along it once. The same surroundings for all three, so that they can be compared.
 * @param time seconds since it was chosen; from `CONNECTION_S` on nothing changes any more
 */
export function connection(which: Connection, time = CONNECTION_S): Travel {
	const t = Math.min(Math.max(time, 0), CONNECTION_S);
	const last = 1 - smoothstep(CONNECTION_S - 1, CONNECTION_S, t);
	const base = open({
		home: 1,
		ground: 1,
		trench: 1,
		hall: 1,
		quiet: 0.5,
		phone: which === 'cellular' ? 1 : 0,
		[which]: 1
	});
	if (which === 'ethernet') return { ...base, signals: [signal('home', wired(t), last), signal(), signal()] };
	// The waves stay: they are what the way through the air looks like.
	const link = which === 'wifi' ? 'wifi' : 'cellular';
	const air = signal(link, lerp(0, linkLength(link) * 0.92, smoothstep(0, 3, t)));
	const line =
		which === 'wifi'
			? signal('home', shared(t), smoothstep(2, 2.4, t) * last)
			: signal('mobile', down(t), smoothstep(3, 3.4, t) * last);
	return { ...base, signals: [air, line, signal()] };
}

const ENDS = [...around([-6.8, home.flat.floor, -2.4], 3, 1), ...around(eye(cell.antenna), 2, 1.5)];
/** From behind the home over the open flat: the room, the antenna, and the line under the road. */
const COMPARED: Aim = {
	points: ENDS,
	az: 124,
	el: 24,
	// On a tall screen there is room for the opened road below the home, too.
	tall: {
		points: [...ENDS, [street.opening.x[0]!, 0, street.opening.z[1]!], [street.opening.x[1]!, 0, 0]],
		az: 106,
		el: 36
	}
};

/** A view that holds all three ways to connect, for comparing them. */
export const connectionPose = (frame: Frame, room?: Room): Pose => pose(COMPARED, frame, room);

/** Where the names of the things stand, in metres of the neighbourhood. */
export const TRAVEL_NAMES: Partial<Record<TravelPlace, readonly [number, number, number]>> = {
	interior: [-5.5, home.building.roof + 1.2, -6],
	ethernet: route('home').path.point(0.2).toArray() as [number, number, number],
	router: eye(router.at, 0.2),
	terminal: eye(home.devices.ont.at, 0.12),
	wifi: eye(laptop.at, 0.3),
	cellular: eye(phone.at, 0.1),
	underground: [-6, 0.4, street.ducts.z],
	station: eye(cell.antenna, 2),
	exchange: [-190, exchange.building.roof + 1.5, -26]
};
