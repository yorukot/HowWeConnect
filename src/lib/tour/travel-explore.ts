/** "How data travels" for free exploration: the neighbourhood, the ways to connect, the networks. */
import { type Room, roomBeside } from '../travel/camera';
import { INTERCONNECT_STILL } from '../travel/interconnect';
import { WEB_ROUTES, WEB_STILL, type Web } from '../travel/topology';
import type { Pack } from '../engine/stage';
import type { Layers } from '../world/layers';
import { clonePose, type Pose } from '../world/pose';
import type { Choice, Choices, Door, Name, Topic, View } from './explore';
import type { Frame } from './frame';
import {
	EXCHANGE_ROOM,
	INTERCONNECT_MARKS,
	interconnectAt,
	ROOM_MARKS,
	tablePose,
	type TableShot
} from './interconnect';
import { PAPER } from '../world/state';
import { MAP_SCENES, mapPose } from './travel-poses';
import {
	type Connection,
	connection,
	CONNECTION_S,
	TRAVEL_NAMES,
	TRAVEL_PARTS,
	type TravelPlace,
	travelView
} from './travel-views';

/** CSS pixels kept free for the list at the left, and below on a phone. */
const LEFT = 350;
const RIGHT = 40;

/** The part of the window in which a subject is composed while lists stand beside it. */
export function roomBesideLists(frame: Frame): Room {
	if (frame.portrait) return { left: 0.05, right: 0.95, top: 72 / frame.height, bottom: 0.6 };
	const side = frame.width > 700;
	return {
		left: side ? LEFT / frame.width : 0.05,
		right: side ? 1 - RIGHT / frame.width : 0.95,
		top: frame.short ? 0.08 : 0.1,
		bottom: 1 - Math.min(0.26, 120 / frame.height)
	};
}

/**
 * A picture of the tour on a phone, when the tour is left: it moves up to where the lists below leave
 * room for it, and the paper behind the sentence goes.
 */
export function aboveLists<T extends Partial<Layers> & { pose: Pose }>(shown: T, frame: Frame): T {
	const [from, to] = [roomBeside(frame), roomBesideLists(frame)];
	const up = (from.top + from.bottom - to.top - to.bottom) / 2;
	const { pose, travel, web } = shown;
	return {
		...shown,
		pose: { ...clonePose(pose), shiftY: pose.shiftY + up },
		...(travel && { travel: { ...travel, margin: 0 } }),
		...(web && { web: { ...web, margin: 0 } })
	};
}

const OPEN: Choice = { id: 'open', values: [1, 0], initial: 1 };
const LOGICAL: Choice = { id: 'logical', values: [0, 1], initial: 1, lasting: true, moves: true };
const GROUND: readonly Pack[] = ['town', 'home', 'exchange'];

const BEHIND_WALLS: readonly TravelPlace[] = ['router', 'terminal'];
const door = (to: TravelPlace): Door => ({
	to,
	at: TRAVEL_NAMES[to]!,
	...(BEHIND_WALLS.includes(to) && { inside: true })
});

function place(id: TravelPlace, doors: readonly TravelPlace[] = [], cut = true): View {
	return {
		id,
		packs: GROUND,
		subject: 'quarter',
		doors: doors.map(door),
		...(cut && { choices: [OPEN] }),
		// What is behind a wall or under the road has no name while that is closed.
		names: ({ open }: Choices) => (open === 0 ? [] : (TRAVEL_PARTS[id] ?? [])),
		compose(frame, _, { open }: Choices) {
			const { pose, travel } = travelView(id, frame, roomBesideLists(frame));
			const closed = { ...travel, home: 0, ground: 0, trench: 0, hall: 0 };
			return { pose, world: PAPER, travel: open === 0 ? closed : travel };
		}
	};
}

const way = (id: Connection): View => ({
	id,
	packs: GROUND,
	subject: 'quarter',
	plays: CONNECTION_S,
	names: TRAVEL_PARTS[id]!,
	compose: (frame, time) => ({
		pose: travelView(id, frame, roomBesideLists(frame)).pose,
		world: PAPER,
		travel: connection(id, time)
	})
});

/** A moment of one of the scenes of the maps, without the signal that is passing by. */
function onMap(id: string, scene: 'city' | 'coast', at: number): View {
	return {
		id,
		packs: ['maps'],
		subject: 'quarter',
		names: MAP_SCENES[scene].marks.filter((mark) => at >= mark.from && at < mark.to),
		compose(frame) {
			const { web } = MAP_SCENES[scene].compose(at, frame);
			const still: Web = { ...web, signals: WEB_STILL.signals };
			return { pose: mapPose(scene, frame, roomBesideLists(frame)), world: PAPER, web: still };
		}
	};
}

/** A moment of the diagram of the networks, with the names that belong to it. */
const onTable = (id: string, at: number, shot: TableShot, physical?: Physical): View => {
	const diagram = { ...interconnectAt(at), margin: 0, signals: INTERCONNECT_STILL.signals };
	const names = INTERCONNECT_MARKS.filter((m) => at >= m.from && at < m.to);
	return {
		id,
		packs: ['maps'],
		subject: 'quarter',
		// Without anything physical to show there is no such choice, and the next view starts afresh.
		...(physical && {
			choices: [LOGICAL],
			about: ({ logical }: Choices) => (logical === 0 ? 'physical' : '')
		}),
		names: ({ logical }) => (physical && logical === 0 ? physical.names : names),
		compose: (frame, _, { logical }: Choices) =>
			physical && logical === 0
				? { world: PAPER, ...physical.compose(frame) }
				: { pose: tablePose(shot, frame, roomBesideLists(frame)), world: PAPER, interconnect: diagram }
	};
};
/** What there is of a diagram in the world, and its names. */
interface Physical {
	names: readonly Name[];
	compose(frame: Frame): { pose: Pose } & Partial<Pick<Layers, 'web' | 'interconnect'>>;
}
/** Of the six networks only one was ever seen on the map: the lines of the provider in the city. */
const PROVIDER: Physical = {
	names: [{ id: 'net-you', at: WEB_ROUTES.home.points.at(-1)!.toArray() }],
	compose: (frame) => {
		const { web } = MAP_SCENES.city.compose(MAP_SCENES.city.duration, frame);
		return {
			pose: mapPose('city', frame, roomBesideLists(frame)),
			web: { ...web, signals: WEB_STILL.signals }
		};
	}
};
const EXCHANGE: Physical = {
	names: ROOM_MARKS,
	compose: (frame) => ({
		pose: tablePose('hall', frame, roomBesideLists(frame)),
		interconnect: EXCHANGE_ROOM
	})
};

export const TRAVEL_TOPIC: Topic = {
	id: 'travel',
	info: 'travel',
	groups: [
		{
			id: 'places',
			views: [
				place('neighbourhood', ['interior', 'station', 'underground', 'exchange']),
				place('interior', ['router', 'terminal']),
				place('router', [], false),
				place('terminal', [], false),
				place('underground'),
				place('station', [], false),
				place('exchange')
			]
		},
		{ id: 'ways', views: [way('ethernet'), way('wifi'), way('cellular')] },
		{
			id: 'networks',
			views: [
				onMap('metro', 'city', MAP_SCENES.city.duration),
				onTable('networks', 8.2, 'ring', PROVIDER),
				onTable('peering', 11.6, 'pair'),
				onTable('exchange-point', 21.4, 'ring', EXCHANGE),
				onMap('backbone', 'coast', 4.4)
			]
		}
	]
};
