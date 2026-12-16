/** "How data travels" for free exploration: the neighbourhood, the ways to connect, the networks. */
import type { Room } from '../travel/camera';
import { WEB_STILL, type Web } from '../travel/topology';
import type { Pack } from '../engine/stage';
import type { Choice, Choices, Door, Topic, View } from './explore';
import type { Frame } from './frame';
import { PAPER } from './online';
import { MAP_SCENES, type MapSceneId } from './travel-poses';
import {
	type Connection,
	connection,
	CONNECTION_S,
	connectionPose,
	TRAVEL_NAMES,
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

const OPEN: Choice = { id: 'open', values: [1, 0], initial: 1 };
const LOGICAL: Choice = { id: 'logical', values: [0, 1], initial: 1, lasting: true };
const GROUND: readonly Pack[] = ['maps', 'town', 'home', 'exchange'];

const door = (to: TravelPlace): Door => ({ to, at: TRAVEL_NAMES[to]! });

function place(id: TravelPlace, doors: readonly TravelPlace[] = [], cut = true): View {
	return {
		id,
		packs: GROUND,
		subject: 'quarter',
		doors: doors.map(door),
		...(cut && { choices: [OPEN] }),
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
	compose: (frame, time) => ({
		pose: connectionPose(frame, roomBesideLists(frame)),
		world: PAPER,
		travel: connection(id, time)
	})
});

/** A moment of one of the scenes of the maps, without the signal that is passing by. */
function onMap(id: string, scene: MapSceneId, at: number, choices?: readonly Choice[]): View {
	return {
		id,
		packs: ['maps'],
		subject: 'quarter',
		...(choices && { choices }),
		compose(frame, _, { logical }: Choices) {
			const { pose, web } = MAP_SCENES[scene].compose(at, frame);
			const still: Web = { ...web, signals: WEB_STILL.signals };
			return { pose, world: PAPER, web: logical === 0 ? { ...still, logical: 0, land: 1 } : still };
		}
	};
}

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
				onMap('networks', 'internet', 7.4, [LOGICAL]),
				onMap('peering', 'internet', 11, [LOGICAL]),
				onMap('exchange-point', 'internet', 16.6, [LOGICAL]),
				onMap('backbone', 'coast', 4)
			]
		}
	]
};
