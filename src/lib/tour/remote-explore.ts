/** "Beyond the reach of cables" for free exploration: the aircraft, its satellites, and the places far from any cable. */
import { REGIONS } from '../ocean/regions';
import { CALM, type Ocean } from '../ocean/state';
import ice from '../remote/layout/ice.json';
import mountain from '../remote/layout/mountain.json';
import ship from '../remote/layout/ship.json';
import space from '../remote/layout/space.json';
import { LOW_ORBIT, SCENE } from '../remote/orbits';
import { HIGH } from '../remote/places';
import type { RemoteAnchorId } from '../engine/actors/remote-anchors';
import { SEAM } from '../remote/seam';
import { CAPACITY, shareOf, STATES } from '../remote/sharing';
import { type Remote, REMOTE_STILL, remoteSignal } from '../remote/state';
import type { Surroundings } from '../remote/surroundings';
import { type Aim, around, frameShot } from '../travel/camera';
import type { UiKey } from '../i18n/types';
import type { Pose } from '../world/pose';
import { REST, type World } from '../world/state';
import type { Choice, Choices, Door, Name, View } from './explore';
import type { Figure } from './figures';
import type { Frame } from './frame';
import { CALM_PLACE, FACING, PEAKS, POLAR, type RemotePack, WEST, withShip } from './remote';
import {
	allPlaces,
	BEATS,
	CABIN,
	FLAT,
	FLOWN,
	from,
	globeStand,
	HOUSE,
	HULL,
	INDOORS,
	LAYERS,
	LINE,
	SITE,
	type Stand,
	standAt,
	standPose,
	triple,
	type Thing,
	WHOLE,
	wholeWay
} from './remote-poses';
import { roomBesideLists } from './travel-explore';

/** A view of this part. `explore.ts` knows its topic and its models as soon as it names them. */
export interface RemoteView extends Omit<View, 'packs' | 'compose'> {
	readonly models: readonly RemotePack[];
	readonly cables?: boolean;
	compose(
		frame: Frame,
		time: number,
		choices: Choices
	): { pose: Pose; world: World; remote: Remote; air: Surroundings; ocean?: Ocean };
}

const WORLD: World = { ...REST, activity: 0, satellites: 0 };
const key = (id: string) => id as UiKey;

const APART: Choice = { id: 'apart', values: [1, 0], initial: 1 };
const OPEN: Choice = { id: 'cutaway', values: [1, 0], initial: 1 };
const PASSENGERS: Choice = { id: 'passengers', values: STATES, initial: 50 };
const INFRASTRUCTURE: Choice = { id: 'cables', values: [1, 0], initial: 1 };

const door = (to: string, at: string): Door => ({ to, at: `remote:${at}` });
const name = (id: string, at: RemoteAnchorId, side?: Name['side']): Name => ({
	id,
	at: `remote:${at}`,
	...(side && { side })
});
/** Names of parts, as long as these are apart. */
const parts =
	(...names: Name[]): View['names'] =>
	({ apart }) =>
		apart ? names : [];

interface Near {
	id: string;
	models: readonly RemotePack[];
	thing: Thing;
	aim: Aim;
	doors?: readonly Door[];
	names?: View['names'];
	choices?: readonly Choice[];
	air?: Surroundings;
	measures?: RemoteView['measures'];
	/** It stands on the ground or the sea: one turns around the vertical and stays above them. */
	grounded?: true;
	state(choices: Choices, time: number): Partial<Remote>;
}

/** Something to walk around. Nothing in it flies on while it is looked at. */
const near = ({
	id,
	models,
	thing,
	aim,
	doors,
	names,
	choices,
	air = CALM_PLACE,
	measures,
	grounded,
	state
}: Near): RemoteView => ({
	id,
	models,
	subject: grounded ? 'place' : 'craft',
	...(doors && { doors }),
	...(names && { names }),
	...(choices && { choices }),
	...(measures && { measures }),
	compose(frame, time, made) {
		const shot = frameShot(frame, { ...aim, room: roomBesideLists });
		const remote: Remote = { ...REMOTE_STILL, margin: 0, ...state(made, time) };
		const clock = thing === 'second' || thing === 'low' ? remote.orbit : remote.flown;
		const stand = standAt(thing, clock, shot);
		return { pose: standPose(stand), world: WORLD, remote, air };
	}
});

interface Far {
	id: string;
	models: readonly RemotePack[];
	stand(frame: Frame): Stand;
	choices?: readonly Choice[];
	doors?: readonly Door[];
	names?: View['names'];
	measures?: RemoteView['measures'];
	state(choices: Choices, time: number): Partial<Remote>;
}

/** Something to see from space. */
const far = ({ id, models, stand, choices, doors, names, measures, state }: Far): RemoteView => ({
	id,
	models,
	cables: true,
	subject: 'earth',
	...(choices && { choices }),
	...(doors && { doors }),
	...(names && { names }),
	...(measures && { measures }),
	compose(frame, time, made) {
		const remote: Remote = { ...REMOTE_STILL, margin: 0, ...state(made, time) };
		const globe = {
			...CALM.globe,
			atlas: remote.cables,
			line: 1,
			regions: REGIONS.length,
			emphasis: 0,
			quiet: SEAM.quiet
		};
		return {
			pose: standPose(stand(frame)),
			world: WORLD,
			remote,
			air: { ...CALM_PLACE, natural: 0 },
			...(remote.cables > 0 && { ocean: { ...CALM, globe } })
		};
	}
});

const steady = (on: 'ship' | 'home' | 'station' | 'first'): Remote['signals'] => [
	remoteSignal(on, 1, 1, 0.7),
	remoteSignal(),
	remoteSignal(),
	remoteSignal()
];

const HEIGHTS: readonly Figure[] = [
	{ label: key('figure.orbit.low'), value: LOW_ORBIT / 1000, unit: 'kilometer' },
	{ label: key('figure.orbit.high'), value: HIGH.up / 1000, unit: 'kilometer' }
];

const box = (at: readonly number[], ...half: [number, number, number]) => around(triple(at), ...half);
const { geostationary: high, low } = space;
const half = (size: readonly number[]): [number, number, number] => [
	size[0]! / 2,
	size[1]! / 2,
	size[2]! / 2
];

export const REMOTE_TOPIC: {
	readonly id: 'remote';
	readonly info: string;
	readonly groups: readonly { readonly id: string; readonly views: readonly RemoteView[] }[];
} = {
	id: 'remote',
	info: 'remote',
	groups: [
		{
			id: 'aboard',
			views: [
				near({
					id: 'aircraft',
					models: ['aircraft', 'aircabin', 'antennas'],
					thing: 'first',
					aim: { points: WHOLE, az: 214, el: 14 },
					doors: [door('onboard-network', 'cabin:device'), door('steered-antenna', 'cabin:antenna')],
					state: () => ({ first: 1 })
				}),
				near({
					id: 'onboard-network',
					models: ['aircraft', 'aircabin', 'antennas'],
					thing: 'first',
					aim: {
						points: [
							[-15.5, 2.6, 2.2],
							[-5, 3.3, 0.5],
							[-6, -1.5, 2],
							[-14.5, -0.3, 2.8],
							[-3.4, 4.2, 0]
						],
						...from([-4.6, 6.9, 10.2], [-10.4, 0.25, 0.3])
					},
					doors: [door('steered-antenna', 'cabin:antenna')],
					choices: [OPEN],
					state: ({ cutaway }) => ({
						first: 1,
						shell: cutaway!,
						quiet: 0.4 * cutaway!,
						signals: [remoteSignal('cabin', 1, cutaway!, 0.7), remoteSignal(), remoteSignal(), remoteSignal()]
					})
				}),
				near({
					id: 'shared-connection',
					models: ['aircraft', 'aircabin'],
					thing: 'first',
					aim: CABIN,
					choices: [PASSENGERS],
					measures: (_, { passengers }) => ({
						figures: [
							{ label: key('figure.share.total'), value: CAPACITY, unit: 'megabits' },
							{ label: key('figure.share.active'), value: passengers!, unit: 'count' },
							{
								label: key('figure.share.each'),
								value: shareOf(passengers!),
								unit: 'megabits',
								note: key('figure.share.model')
							}
						]
					}),
					state: ({ passengers }, time) => ({
						first: 1,
						shell: 1,
						quiet: 0.4,
						sharing: 1,
						passengers: passengers!,
						flow: time
					})
				}),
				near({
					id: 'steered-antenna',
					models: ['aircraft', 'antennas'],
					thing: 'first',
					aim: LAYERS,
					names: parts(
						name('radome', 'steered:radome', 'left'),
						name('panel', 'steered:panel', 'right'),
						name('turning-frame', 'steered:turning-frame', 'left'),
						name('bearing', 'steered:azimuth-bearing', 'right'),
						name('adapter-plate', 'steered:adapter-plate', 'right'),
						name('coaxial-cables', 'steered:coaxial-cables', 'left')
					),
					choices: [APART],
					state: ({ apart }, time) => ({
						first: 1,
						radome: apart!,
						beams: apart!,
						sweep: FACING + time,
						quiet: 0.55 * apart!
					})
				}),
				near({
					id: 'flat-antenna',
					models: ['aircraft', 'antennas'],
					thing: 'second',
					aim: FLAT,
					names: parts(
						name('flat-radome', 'flat:flat-radome', 'left'),
						name('elements', 'flat:radiating-elements', 'right'),
						name('flat-board', 'flat:board', 'left'),
						name('cooling-plate', 'flat:cooling-plate', 'right')
					),
					choices: [APART],
					state: ({ apart }, time) => ({
						second: 1,
						flat: apart!,
						beams: apart!,
						sweep: FACING + time,
						quiet: 0.55 * apart!
					})
				})
			]
		},
		{
			id: 'through-space',
			views: [
				near({
					id: 'high-satellite',
					models: ['space'],
					thing: 'high',
					aim: { points: box([0, 0, 0], ...half(high.size)), az: 144, el: -14 },
					state: () => ({ high: 1 })
				}),
				near({
					id: 'low-satellite',
					models: ['space'],
					thing: 'low',
					aim: { points: box([0, 0, 0], ...half(low.size)), az: 156, el: -28 },
					state: () => ({ low: 1, orbit: SCENE.race })
				}),
				far({
					id: 'two-orbits',
					models: ['space'],
					stand: (frame) => wholeWay(frame, roomBesideLists(frame)),
					measures: () => ({ figures: HEIGHTS }),
					state: () => ({ first: 1, second: 1, high: 1, low: 1, orbits: 2, orbit: SCENE.race })
				}),
				near({
					id: 'ground-station',
					models: ['space'],
					thing: 'gateway',
					grounded: true,
					aim: { points: [...SITE, ...around([-1, 6.2, 1.2], 4.6, 4.4, 4.6)], az: 208, el: 20 },
					air: WEST,
					state: () => ({ gateway: 1 })
				})
			]
		},
		{
			id: 'far-away',
			views: [
				near({
					id: 'container-ship',
					models: ['ship'],
					thing: 'ship',
					grounded: true,
					aim: { points: HULL, az: 150, el: 14 },
					air: withShip(0, 1),
					doors: [door('ship-antenna', 'ship:terminal')],
					state: () => ({ ship: 1 })
				}),
				near({
					id: 'ship-antenna',
					models: ['ship'],
					thing: 'ship',
					grounded: true,
					aim: { points: box(ship.antennas.dish.at, 3.6, 2, 3), az: 205, el: 14 },
					air: withShip(0, 1),
					names: [name('ship-terminal', 'ship:terminal', 'right')],
					choices: [APART],
					state: ({ apart }) => ({ ship: 1, radome: apart!, signals: steady('ship') })
				}),
				near({
					id: 'mountain-cabin',
					models: ['mountain'],
					thing: 'home',
					grounded: true,
					aim: {
						points: HOUSE,
						...from(triple(mountain.views.cabin.eye), triple(mountain.views.cabin.target)),
						far: 1.45,
						// From further away a tree stands before the house.
						tall: { far: 1.2 }
					},
					air: PEAKS,
					doors: [door('home-antenna', 'home:terminal'), door('cabin-network', 'home:window')],
					state: () => ({ home: 1 })
				}),
				near({
					id: 'home-antenna',
					models: ['mountain'],
					thing: 'home',
					grounded: true,
					// From below, as in the tour: behind it are only the mountains and the sky that it looks at.
					aim: { points: box(mountain.terminal.at, 0.9, 0.85, 0.5), az: 194, el: -10 },
					air: PEAKS,
					state: () => ({ home: 1, signals: steady('home') })
				}),
				near({
					id: 'cabin-network',
					models: ['mountain'],
					thing: 'home',
					grounded: true,
					aim: INDOORS,
					air: PEAKS,
					state: () => ({
						home: 1,
						house: 1,
						signals: [remoteSignal('house', 1, 1, 0.7), remoteSignal(), remoteSignal(), remoteSignal()]
					})
				}),
				near({
					id: 'polar-station',
					models: ['ice'],
					thing: 'station',
					grounded: true,
					aim: { points: LINE, az: 290, el: 9, far: 1.2 },
					air: POLAR,
					doors: [door('polar-antenna', 'station:flat')],
					state: () => ({ station: 1 })
				}),
				near({
					id: 'polar-antenna',
					models: ['ice'],
					thing: 'station',
					grounded: true,
					aim: { points: box(ice.antennas.flat.at, 2.2, 1.3, 2.6), az: 222, el: 17 },
					air: POLAR,
					state: () => ({ station: 1, signals: steady('station') })
				})
			]
		},
		{
			id: 'one-network',
			views: [
				far({
					id: 'all-connections',
					models: ['space'],
					stand: (frame) => allPlaces(frame, roomBesideLists(frame)),
					names: [
						name('station', 'station'),
						name('home', 'home'),
						name('aircraft', 'first'),
						name('ship', 'ship')
					],
					choices: [INFRASTRUCTURE],
					state: ({ cables }) => ({
						first: 1,
						ship: 1,
						home: 1,
						station: 1,
						marks: 1,
						links: 1,
						satellites: 1,
						gateways: 1,
						fibre: 1,
						cables: cables!,
						flown: FLOWN.together(BEATS.together.end),
						orbit: SCENE.from
					})
				}),
				far({
					id: 'surrounded',
					models: ['space'],
					stand: (frame) => globeStand(frame, { lat: 24, lon: -128 }, 0.82, roomBesideLists(frame)),
					state: (_, time) => ({
						swarm: 1,
						lapse: SCENE.lapse,
						orbit: SCENE.from + SCENE.lapse * time
					})
				})
			]
		}
	]
};
