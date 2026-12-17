/**
 * "Internet from space" for free exploration: all satellites of the catalogue, the networks they
 * belong to, one of them from close by, and three laboratories in which the visitor changes numbers.
 */
import { Quaternion, Vector3 } from 'three';
import space from '../data/space.json';
import { shareOf } from '../space/capacity';
import { PLACE_AT, STAGES } from '../space/constellation';
import {
	COVER,
	coverAt,
	coverClock,
	DEMAND,
	demandAt,
	demandClock,
	demandView,
	CITY,
	EDGE
} from '../space/cover-views';
import {
	CRAFT,
	craftAt,
	craftClock,
	craftMarks,
	type CraftScene,
	craftPlace,
	type ShotId,
	shotView
} from '../space/craft-views';
import {
	HEIGHT_MARKS,
	heightsAt,
	JOURNEY,
	ORBIT_MARKS,
	ORBITS_LAPSE,
	orbitsAt,
	THREE
} from '../space/height-views';
import { isNear, LASERS, lasersAt, NET_LAPSE, PAIRS, pairView, START, waysOf } from '../space/link-views';
import { raceAt, raceDuration } from '../space/race';
import { PURPOSES } from '../space/catalog';
import type { Space } from '../space/state';
import type { UiKey } from '../i18n/types';
import { DEG } from '../world/math';
import { cameraPosition, FOV_DEG, type Pose } from '../world/pose';
import type { World } from '../world/state';
import type { Choice, Choices, Door, View } from './explore';
import type { Figure, Measures } from './figures';
import type { Frame } from './frame';
import { MOMENT, NOTHING, OWNER_LIST, satellites, SPACE_WORLD } from './space';
import { globeBeside } from './space-poses';
import type { Room } from '../travel/camera';
import { roomBesideLists } from './travel-explore';

/** With `moves`, another value also takes the camera to where that value is seen best. */
export interface SpaceChoice extends Choice {
	readonly moves?: boolean;
}

/** A view of this part. `explore.ts` knows its topic and its packs as soon as it names them. */
export interface SpaceView extends Omit<View, 'packs' | 'compose' | 'choices'> {
	readonly choices?: readonly SpaceChoice[];
	/** Spacecraft from close by, or the machines on the way to the Moon. */
	readonly needs?: 'craft' | 'orbiters';
	compose(frame: Frame, time: number, choices: Choices): { pose: Pose; world: World; space: Space };
}

const key = (id: string) => id as UiKey;
const DARK = { night: 1, fill: 0.5 } as const;
const counted = (label: string, value: number, note?: string): Figure => ({
	label: key(label),
	value,
	unit: 'count',
	...(note && { note: key(note) })
});
const { catalog } = space;

// ── The catalogue ───────────────────────────────────────────────────────────

/** Two hours after the epoch: the Sun stands over the Atlantic, so the side that is seen is lit. */
const OPENS_AT = 7200;

/** 0 all of them, then one purpose after the other. */
const PURPOSE: SpaceChoice = { id: 'purpose', values: [0, 1, 3, 2, 4, 5], initial: 0, moves: true };
const all: SpaceView = {
	id: 'all-satellites',
	subject: 'earth',
	catalog: true,
	choices: [PURPOSE],
	measures(_, { purpose = 0 }) {
		const lit = PURPOSES[purpose - 1];
		const one = lit
			? counted(`choice.purpose.${purpose}`, catalog.purposes[lit], 'figure.in-catalog')
			: counted('figure.satellites', catalog.active, 'figure.in-catalog');
		return { figures: [one] };
	},
	compose(frame, _, { purpose = 0 }) {
		const lit = PURPOSES[purpose - 1];
		return {
			// Wide enough for navigation satellites, which fly four radii out.
			pose: globeBeside(frame, {
				lat: 24,
				lon: -92,
				size: lit === 'navigation' ? 0.24 : 0.62,
				numbers: true
			}),
			world: SPACE_WORLD,
			space: {
				...NOTHING,
				...DARK,
				clock: OPENS_AT,
				sky: satellites({ presence: 1, ...(lit && { [lit]: 1, rest: 0.12, tint: 0 }) })
			}
		};
	}
};

/** 0 the five together, then each, in the order of their size. */
const NETWORK: Choice = { id: 'network', values: [0, ...OWNER_LIST.map((_, i) => i + 1)], initial: 0 };
const constellations: SpaceView = {
	id: 'constellations',
	subject: 'earth',
	catalog: true,
	choices: [NETWORK],
	measures(_, { network = 0 }): Measures {
		const one = OWNER_LIST[network - 1];
		return {
			figures: [
				one
					? counted(`network.${one.id}`, one.count, `network.${one.id}.note`)
					: counted(
							'figure.five',
							OWNER_LIST.reduce((sum, { count }) => sum + count, 0),
							'figure.in-catalog'
						)
			]
		};
	},
	compose: (frame, _, { network = 0 }) => ({
		pose: globeBeside(frame, { lat: 32, lon: -74, size: 0.84, numbers: true }),
		world: SPACE_WORLD,
		space: {
			...NOTHING,
			...DARK,
			clock: OPENS_AT,
			sky: satellites({
				presence: 1,
				rest: 0.08,
				tint: network > 1 ? 0 : 1,
				...Object.fromEntries(OWNER_LIST.map(({ id }, i) => [id, network === 0 || network === i + 1 ? 1 : 0]))
			})
		}
	})
};

// ── Heights ─────────────────────────────────────────────────────────────────

const PACE: Choice = { id: 'orbit-pace', values: [0, 60, ORBITS_LAPSE], initial: ORBITS_LAPSE };
/** Seconds after which a view in which satellites go round comes to rest, if nobody touches it. */
const ROUNDS = 300;
const orbits: SpaceView = {
	id: 'three-orbits',
	needs: 'orbiters',
	subject: 'earth',
	choices: [PACE],
	names: ORBIT_MARKS.map(({ id, at, side }) => ({ id: `orbit-${id}`, at, side })),
	runs: ({ 'orbit-pace': pace }) => (pace ? ROUNDS : 0),
	compose: (frame, time, choices) => ({
		pose: globeBeside(frame, { lat: 20, lon: 117, size: 0.145 }),
		world: SPACE_WORLD,
		space: {
			...NOTHING,
			...DARK,
			clock: MOMENT + (choices['orbit-pace'] ?? ORBITS_LAPSE) * time,
			heights: orbitsAt(THREE.end)
		}
	})
};
const low = HEIGHT_MARKS.find(({ id }) => id === 'low')!;
const skin: SpaceView = {
	id: 'low-orbits',
	needs: 'orbiters',
	subject: 'earth',
	names: [{ id: low.id, at: low.at }],
	compose: (frame) => ({
		pose: globeBeside(frame, { lat: 20, lon: 117, size: 0.86 }),
		world: SPACE_WORLD,
		space: { ...NOTHING, ...DARK, clock: MOMENT, heights: heightsAt(JOURNEY.end) }
	})
};

// ── One spacecraft ──────────────────────────────────────────────────────────

/** 0 nothing stands out, then antennas, solar array, terminals. */
const PART: SpaceChoice = { id: 'craft-part', values: [0, 1, 2, 3], initial: 0, moves: true };
const CRAFT_AT = craftClock(0);
const besideCraft = (frame: Frame, shot: ShotId): Pose =>
	shotView(frame, shot, craftPlace(CRAFT_AT), roomBesideLists);
/** While it is looked at from close by, it stands still over the same place. */
const near = (craft: Partial<CraftScene>): Space => ({
	...NOTHING,
	...DARK,
	fill: 1,
	clock: CRAFT_AT,
	craft: { ...craftAt(0), ...craft }
});
const opens: readonly Door[] = [{ to: 'laser-terminal', at: 'spacecraft:terminal' }];
const inside = craftMarks.filter(({ from }) => from > CRAFT.opened);

const PARTS: readonly ShotId[] = ['whole', 'antennas', 'array', 'terminal'];
const oneSatellite: SpaceView = {
	id: 'one-satellite',
	needs: 'craft',
	subject: 'craft',
	choices: [PART],
	doors: opens,
	// The terminal has its name already: it leads to the next view.
	names: ({ 'craft-part': part = 0 }) => craftMarks.filter(({ id }) => part < 3 && id === PARTS[part]),
	compose: (frame, _, choices) => {
		const part = choices['craft-part'] ?? 0;
		return {
			pose: besideCraft(frame, PARTS[part] ?? 'whole'),
			world: SPACE_WORLD,
			space: near({ antennas: +(part === 1), array: +(part === 2), terminal: +(part === 3) })
		};
	}
};
const terminal: SpaceView = {
	id: 'laser-terminal',
	needs: 'craft',
	subject: 'craft',
	names: inside.map(({ id, at }) => ({ id, at })),
	compose: (frame) => ({
		pose: besideCraft(frame, 'opened'),
		world: SPACE_WORLD,
		// The light comes as soon as the parts stand in their row.
		space: near({ terminal: 1, opened: 1, light: 1 })
	})
};
const laserNet: SpaceView = {
	id: 'laser-net',
	subject: 'earth',
	runs: () => ROUNDS,
	compose: (frame, time) => ({
		pose: globeBeside(frame, { lat: 20, lon: 168, size: 0.86 }),
		world: SPACE_WORLD,
		space: {
			...NOTHING,
			...DARK,
			clock: START + (NET_LAPSE / 2) * time,
			links: { ...lasersAt(LASERS.end), space: 0 }
		}
	})
};

// ── Laboratories ────────────────────────────────────────────────────────────

/** The stages of the model: one, one orbit, seven orbits, all of them. */
const BUILT = STAGES.filter(({ id }) => id !== 'double');
const COUNT: Choice = { id: 'lab-satellites', values: BUILT.map(({ count }) => count), initial: 28 };
/** When the single satellite comes up in the south-west; it passes over the place in the middle. */
const RISES = coverClock(COVER.pass) - 380;
const coverage: SpaceView = {
	id: 'coverage-lab',
	subject: 'earth',
	choices: [COUNT],
	// With fewer there are gaps everywhere, and this is not the reason.
	names: (choices) => (choices[COUNT.id] === BUILT.at(-1)!.count ? [EDGE] : []),
	measures(_, choices): Measures {
		const stage = BUILT.find(({ count }) => count === choices['lab-satellites']) ?? BUILT[1]!;
		return {
			figures: [
				{
					label: key('figure.covered'),
					value: stage.globe * 100,
					unit: 'percent' as 'count',
					digits: stage.globe < 0.01 ? 1 : 0,
					note: key('figure.covered.note')
				}
			]
		};
	},
	compose: (frame, time, choices) => ({
		pose: globeBeside(frame, { lat: 24, lon: EDGE.at.lon, size: 0.88, numbers: true }),
		world: SPACE_WORLD,
		space: {
			...NOTHING,
			clock: RISES + 50 * time,
			cover: { ...coverAt(COVER.end), count: choices['lab-satellites'] ?? 28, place: 0.6 }
		}
	})
};

const USERS: Choice = { id: 'lab-users', values: [60, 600, 6000], initial: 600 };
const SERVING: Choice = { id: 'lab-serving', values: [1, 2, 3, 4], initial: 1 };
/**
 * The picture of the tour, smaller, since the paper ends softly above and below it here. In a tall window the
 * choices take the lower part, so it is higher up as well.
 */
const overLists = (frame: Frame, pose: Pose): Pose =>
	frame.portrait
		? { ...pose, dist: pose.dist * 1.24, shiftY: pose.shiftY + 0.21 }
		: { ...pose, dist: pose.dist * 1.12 };
/**
 * The same camera at the same spot, but it turns and comes nearer around the city: else the first steps
 * towards the middle of the picture leave the city behind.
 */
function aroundCity(frame: Frame, pose: Pose): Pose {
	const camera = cameraPosition(pose, new Vector3());
	const city = PLACE_AT.clone().sub(camera).applyQuaternion(pose.quat.clone().invert());
	const back = camera.clone().sub(PLACE_AT);
	const dist = back.length();
	const ahead = new Vector3(0, 0, 1).applyQuaternion(pose.quat);
	const tall = -city.z * 2 * Math.tan((FOV_DEG / 2) * DEG);
	return {
		focus: PLACE_AT.clone(),
		dist,
		quat: new Quaternion().setFromUnitVectors(ahead, back.divideScalar(dist)).multiply(pose.quat),
		shiftX: pose.shiftX + (city.x / tall) * (frame.height / frame.width),
		shiftY: pose.shiftY + city.y / tall
	};
}
/**
 * From the moment in which the last of them begins to serve, slower and slower, so that they never come
 * to where one of them stands in the beam of another.
 */
const aboveCity = (time: number) => demandClock(DEMAND.better) + 14 * (1 - Math.exp(-time / 56));
const capacity: SpaceView = {
	id: 'capacity-lab',
	subject: 'earth',
	choices: [USERS, SERVING],
	names: [CITY],
	measures(_, choices): Measures {
		const share = shareOf(choices['lab-users'] ?? 600, choices['lab-serving'] ?? 1);
		return {
			figures: [
				{
					label: key('figure.each'),
					value: share,
					unit: 'megabits',
					digits: share < 9.95 ? 1 : 0,
					note: key('figure.example')
				}
			]
		};
	},
	compose(frame, time, choices) {
		const state = demandAt(DEMAND.end);
		return {
			pose: aroundCity(frame, overLists(frame, demandView(frame, DEMAND.end))),
			world: SPACE_WORLD,
			space: {
				...NOTHING,
				clock: aboveCity(time),
				cover: {
					...state,
					active: (choices['lab-users'] ?? 600) / 6000,
					added: (choices['lab-serving'] ?? 1) - 1
				}
			}
		};
	}
};

/** The first is the one of the tour. Glass wins between the second two, which are close to each other. */
const PAIR: SpaceChoice = { id: 'lab-pair', values: PAIRS.map((_, i) => i), initial: 0, moves: true };
/** 2 both ways at once, 1 only the glass, 0 only the satellites. */
const WAY: Choice = { id: 'lab-way', values: [2, 1, 0], initial: 2 };
/** Seconds before both set out. */
const READY = 0.9;
const LONGEST = Math.max(...PAIRS.map((_, pair) => raceDuration(waysOf(pair))));
/** In a tall window the race runs between the numbers, which stand in one row there, and the lists. */
const roomOfRace = (frame: Frame): Room => {
	const beside = roomBesideLists(frame);
	return frame.portrait ? { ...beside, top: 196 / frame.height, bottom: 0.57 } : beside;
};
const route: SpaceView = {
	id: 'route-lab',
	subject: 'earth',
	turns: (choices) => (isNear(choices['lab-pair'] ?? 0) ? 'place' : 'earth'),
	plays: READY + LONGEST + 0.4,
	lasts: (choices) => READY + raceDuration(waysOf(choices['lab-pair'] ?? 0)) + 0.4,
	choices: [PAIR, WAY],
	about: ({ 'lab-pair': pair }) => (pair ? 'ideal' : ''),
	names: [
		{ id: 'lab-space', at: 'links:space' },
		{ id: 'lab-glass', at: 'links:glass' }
	],
	measures(time, choices): Measures {
		const [pair, way] = [choices['lab-pair'] ?? 0, choices['lab-way'] ?? 2];
		const ways = waysOf(pair);
		const race = raceAt(ways, time - READY);
		// Both notes are alike and short, so that the two numbers stand side by side on a phone too.
		const by = (id: 'space' | 'glass'): Figure => ({
			label: key(`figure.by-${id}`),
			value: race[id].seconds * 1000,
			unit: 'millisecond',
			digits: 1,
			note: key('figure.transit.200')
		});
		return { figures: [...(way !== 1 ? [by('space')] : []), ...(way !== 0 ? [by('glass')] : [])] };
	},
	compose(frame, time, choices) {
		const [pair, way] = [choices['lab-pair'] ?? 0, choices['lab-way'] ?? 2];
		return {
			pose: pairView(frame, pair, roomOfRace),
			world: SPACE_WORLD,
			space: {
				...NOTHING,
				links: {
					...NOTHING.links,
					pair,
					strength: 1,
					elapsed: raceAt(waysOf(pair), time - READY).elapsed * 1000,
					cable: +(way !== 0),
					glass: +(way !== 0),
					route: +(way !== 1),
					space: +(way !== 1)
				}
			}
		};
	}
};

export const SPACE_TOPIC: {
	readonly id: 'space';
	readonly info: string;
	readonly groups: readonly { readonly id: string; readonly views: readonly SpaceView[] }[];
} = {
	id: 'space',
	info: 'space',
	groups: [
		{ id: 'satellites', views: [all, constellations] },
		{ id: 'orbits', views: [skin, orbits] },
		{ id: 'machine', views: [oneSatellite, terminal, laserNet] },
		{ id: 'laboratories', views: [coverage, capacity, route] }
	]
};
