/**
 * "Internet from space": from the few satellites that served the aircraft and the ship to all of them,
 * how high they fly, why there are so many, whose they are, and what they share with the cables.
 *
 * Two looks. In dark space stand the satellites of the catalogue and the machine itself; on warm paper
 * something is explained with a model. The look changes while the camera is on its way.
 *
 * Every step begins with the picture in which the one before ends. Where a step needs another
 * moment of the one clock, it changes while nothing is on show that moves with it and, if the Sun
 * would jump, only on paper: `clock` of each step says where.
 */
import space from '../data/space.json';
import { REGIONS } from '../ocean/regions';
import { CALM, type Globe, type Ocean } from '../ocean/state';
import { type Remote, REMOTE_STILL } from '../remote/state';
import { shareOf } from '../space/capacity';
import {
	COVER,
	coverAt,
	coverClock,
	coverView,
	DEMAND,
	demandAt,
	demandClock,
	demandView,
	CITY,
	EDGE,
	steady,
	usersAt
} from '../space/cover-views';
import {
	CRAFT,
	CRAFT_STILL,
	craftAt,
	craftClock,
	craftMarks,
	type CraftScene,
	craftView
} from '../space/craft-views';
import {
	HEIGHT_MARKS,
	heightsAt,
	heightsView,
	JOURNEY,
	momentAfter,
	ORBIT_MARKS,
	ORBITS_LAPSE,
	orbitsAt,
	orbitsTime,
	orbitsView,
	THREE
} from '../space/height-views';
import {
	arrivals,
	BOTH,
	bothAt,
	bothView,
	clocksAt,
	LASERS,
	lasersAt,
	lasersClock,
	lasersView,
	linkMarks,
	LINKS_STILL,
	type LinkScene,
	MESSAGE,
	messageAt,
	messageView,
	net,
	NET_LAPSE,
	PATHS,
	pathsAt,
	pathsView,
	RACE,
	raceResult,
	raceStateAt,
	raceView,
	WHOLE
} from '../space/link-views';
import { type Catalogue, type GroupId, type Heights, type Space, SPACE_STILL } from '../space/state';
import type { UiKey } from '../i18n/types';
import { lerp, saturate } from '../world/math';
import type { Layers } from '../world/layers';
import type { Pose } from '../world/pose';
import { REST, type World } from '../world/state';
import type { Figure, Measures } from './figures';
import type { Frame } from './frame';
import { REMOTE } from './remote';
import { around, down, overHorizon, pacing, ramp, span, travel, up } from './space-poses';
import type { Mark, Step } from './step';

export const SPACE_STEPS = [
	'dots',
	'heights',
	'orbits',
	'cover',
	'demand',
	'owners',
	'spacecraft',
	'lasers',
	'paths',
	'race',
	'both',
	'message',
	'offline'
] as const;
export type SpaceStepId = (typeof SPACE_STEPS)[number];

/** A step of this part. `sequence.ts` adds its models and the section of the panel: `ABOUT_SPACE`. */
export interface SpaceStep extends Omit<Step, 'topic' | 'packs'> {
	readonly id: SpaceStepId;
	readonly marks: readonly Mark[];
	compose(
		time: number,
		frame: Frame
	): { pose: Pose; world: World; space: Space } & Pick<Partial<Layers>, 'remote' | 'air' | 'ocean'>;
}

/** Neither the network nor the satellites of the first part: here they have their own. */
export const SPACE_WORLD: World = { ...REST, activity: 0, satellites: 0 };
/** Nothing of this part is there. Links and craft have numbers that only their own files know. */
export const NOTHING: Omit<Space, 'links' | 'craft'> & { links: LinkScene; craft: CraftScene } = {
	...SPACE_STILL,
	links: LINKS_STILL,
	craft: CRAFT_STILL
};
const key = (id: string) => id as UiKey;

/** Milliseconds since 1970 at which `Space.clock` is 0: the moment of the catalogue. */
export const EPOCH = Date.parse(`${space.catalog.date}T16:00:00Z`);

// ── What can be lit ─────────────────────────────────────────────────────────

export const satellites = (more: Partial<Catalogue>): Catalogue => ({ ...SPACE_STILL.sky, ...more });
const DARK = { night: 1, fill: 0.5 } as const;
/** Close to a spacecraft there is more of it: its shaded side would be black on black. */
const NEAR_FILL = 1;
/** All submarine cables in one ink, as the part about them has drawn them. */
export const cables = (atlas: number, more: Partial<Globe> = {}): Ocean => ({
	...CALM,
	globe: { ...CALM.globe, atlas, line: 1, emphasis: 0, regions: REGIONS.length, quiet: 0.5, ...more }
});

const counted = (label: string, value: number, note?: string): Figure => ({
	label: key(label),
	value,
	unit: 'count',
	...(note && { note: key(note) })
});
const figures = (...list: readonly (Figure | false)[]): Measures => ({
	figures: list.filter((f): f is Figure => f !== false)
});
const { catalog } = space;

/** The whole Earth, or something to walk around. */
const EARTH = () => 'earth' as const;
const moved = (marks: readonly Mark[], by: number, id = (name: string) => name): Mark[] =>
	marks.map((mark) => ({ ...mark, id: id(mark.id), from: mark.from + by, to: mark.to + by }));
const step = (s: Omit<SpaceStep, 'chapter' | 'marks'> & { marks?: readonly Mark[] }): SpaceStep => ({
	...s,
	chapter: 'space',
	marks: s.marks ?? []
});

// ── 1: every dot ────────────────────────────────────────────────────────────

/** How much faster than life the catalogue moves. An orbit close to the Earth then takes a minute and a half. */
export const LAPSE = 60;

const before = REMOTE.at(-1)!;
/** The picture in which "Beyond the reach of cables" ends. */
const lookingUp = (frame: Frame) => before.compose(before.duration, frame);

const DOTS = {
	/** The few go and all of them come. */
	all: [1, 3.8],
	dark: [3.2, 6.2],
	navigation: 11.2,
	watch: 16.8,
	connect: 22,
	broadband: 24.8,
	end: 27.6
} as const;
const dotsView = around(
	[
		{ t: 0.4, lat: 24, lon: -128, size: 0.82 },
		{ t: 2.4, lat: 24, lon: -129, size: 0.92 },
		{ t: 8.8, lat: 23, lon: -135, size: 0.72 },
		{ t: 12.2, lat: 25, lon: -141, size: 0.235 },
		{ t: 14.6, lat: 26, lon: -143, size: 0.225 },
		{ t: 17.8, lat: 34, lon: -148, size: 0.86 },
		{ t: 22.4, lat: 28, lon: -150, size: 0.9 },
		{ t: DOTS.end, lat: 12, lon: -153, size: 0.96 }
	],
	(frame) => lookingUp(frame).pose
);
/** The Sun then stands to the right of the camera, and the globe is round. */
const DOTS_END = 11_000;
const dotsClock = (t: number) => DOTS_END - LAPSE * (DOTS.end - t);
function dotsSky(t: number): Catalogue {
	const { navigation: nav, watch, connect, broadband } = DOTS;
	const told = up(t, nav - 1.2, nav);
	return satellites({
		presence: up(t, ...DOTS.all),
		// The fewer are lit, the more the others have to step back.
		rest: lerp(1, lerp(0.12, 0.2, up(t, connect, connect + 1)), told),
		// White on the blue Earth. Blue only for those that carry the Internet.
		tint: up(t, broadband - 0.4, broadband + 0.4),
		navigation: span(t, nav - 1, nav + 0.2, watch - 1.8, watch - 0.6),
		observation: span(t, watch - 0.6, watch + 0.6, connect - 1, connect),
		weather: span(t, watch, watch + 1.2, connect - 1, connect),
		communications: span(t, connect - 0.4, connect + 1, broadband, broadband + 1),
		broadband: up(t, broadband - 0.4, broadband + 0.4)
	});
}

const dots = step({
	id: 'dots',
	enter: 0.4,
	duration: DOTS.end,
	hold: 3,
	cues: [
		{ id: 'dots.closer', from: 0.4, to: 3.6 },
		{ id: 'dots.every', from: 5.8, to: 10 },
		{ id: 'dots.navigate', from: DOTS.navigation },
		{ id: 'dots.watch', from: DOTS.watch },
		{ id: 'dots.connect', from: DOTS.connect }
	],
	stops: [3.5, 8.8, 14.6, 20.9, DOTS.end],
	subject: EARTH,
	measures(t) {
		if (t <= 6.4 || t >= 10) return {};
		return figures(counted('figure.satellites', catalog.active, 'figure.in-catalog'));
	},
	compose(t, frame) {
		const { world, remote, air, ocean } = lookingUp(frame);
		const few = down(t, 0.8, 2.8);
		return {
			pose: dotsView(frame, t),
			world,
			remote: { ...remote, swarm: remote.swarm * few, satellites: remote.satellites * few },
			air,
			...(ocean && { ocean }),
			space: {
				...NOTHING,
				night: up(t, ...DOTS.dark),
				fill: DARK.fill,
				clock: dotsClock(t),
				sky: dotsSky(t)
			}
		};
	}
});

// ── 2: how far ──────────────────────────────────────────────────────────────

/** Seconds for the way down from all satellites to the first machine, before `JOURNEY` begins. */
const FALL = 4.6;
export const MOMENT = momentAfter(EPOCH);

const heights = step({
	id: 'heights',
	enter: 0.6,
	duration: FALL + JOURNEY.end,
	hold: 3,
	cues: [
		// Until the line is at the first satellites for the Internet: they are the answer.
		{ id: 'heights.far', from: 1.2, to: FALL + lerp(JOURNEY.leave, JOURNEY.navigation, 0.3) },
		{ id: 'heights.closer', from: FALL + JOURNEY.skin - 0.4 }
	],
	stops: [6.7, 14.2, 23.6, 32.6, FALL + JOURNEY.end],
	subject: (t) => (t > FALL - 2 && t < FALL + JOURNEY.leave + 2 ? 'craft' : 'earth'),
	// The name that the Moon has from the first part is not shown in the dark, so it has its own here.
	marks: moved(HEIGHT_MARKS, FALL),
	measures(t) {
		const at = t - FALL;
		if (at < 0.2 || at > JOURNEY.ring - 0.6) return {};
		// What the line has reached, to as many digits as can be read while it runs.
		const km = 10 ** heightsAt(at).reach / 1000;
		const steps = km < 100 ? 1 : km < 1000 ? 5 : km < 10_000 ? 50 : 200;
		return figures({ label: key('figure.height'), value: Math.round(km / steps) * steps, unit: 'kilometer' });
	},
	compose(t, frame) {
		const at = t - FALL;
		const first = heightsView(frame, Math.max(0, at));
		const { pose: last } = dots.compose(DOTS.end, frame);
		return {
			pose: at >= 0 ? first : travel(last, first, t / FALL, [0.1, 0.62]),
			world: SPACE_WORLD,
			space: {
				...NOTHING,
				...DARK,
				// The Sun goes round to the afternoon when no satellite of the catalogue is left to run ahead.
				clock:
					t < 1.8
						? DOTS_END + pacing(t, LAPSE, 0, 1.6)
						: lerp(DOTS_END + 0.8 * LAPSE, MOMENT, up(t, 1.8, FALL)),
				stars: up(at, JOURNEY.go, JOURNEY.ring) * STARS,
				sky: { ...dotsSky(DOTS.end), presence: down(t, 0.4, 1.7) },
				// The machines stand on the line; from where the fall begins nothing of either can be seen.
				heights: { ...heightsAt(at), line: up(t, 0.8, 1.8) }
			}
		};
	}
});
/** Strength of the stars. With more, the brightest of them look like satellites. */
const STARS = 0.45;
/** Beside satellites that are points themselves. */
const FAINT_STARS = 0.1;

// ── 3: three orbits ─────────────────────────────────────────────────────────

const orbitsClock = (t: number) => MOMENT + orbitsTime(t);
const orbits = step({
	id: 'orbits',
	enter: 0.4,
	duration: THREE.end,
	hold: 3,
	cues: [
		{ id: 'orbits.speed', from: THREE.whole, to: THREE.marked - 0.6 },
		{ id: 'orbits.moving', from: THREE.marked },
		{ id: 'orbits.still', from: THREE.still }
	],
	stops: [THREE.marked - 0.7, THREE.still - 0.1, THREE.end],
	subject: EARTH,
	marks: ORBIT_MARKS.map((mark) => ({
		...mark,
		id: `orbit-${mark.id}`,
		to: Math.min(mark.to, THREE.end + 600)
	})),
	measures: (t) =>
		t > THREE.whole && t < THREE.slow
			? figures({
					label: key('figure.orbit-time'),
					value: ORBITS_LAPSE / 60,
					unit: 'minute' as 'count',
					note: key('figure.orbit-time.note')
				})
			: {},
	compose: (t, frame) => ({
		pose: orbitsView(frame, t),
		world: SPACE_WORLD,
		space: {
			...NOTHING,
			...DARK,
			stars: lerp(STARS, FAINT_STARS, up(t, THREE.out, THREE.whole)),
			clock: orbitsClock(t),
			heights: orbitsAt(t)
		}
	})
});

// ── 4: one is not enough ────────────────────────────────────────────────────

/** Seconds from the three orbits in the dark down to one satellite on paper. */
const ONTO_PAPER = 5.4;
const fading = (h: Heights, k: number): Heights => ({
	...h,
	line: h.line * k,
	station: h.station * k,
	low: h.low * k,
	medium: h.medium * k,
	ring: h.ring * k,
	fixed: h.fixed * k
});
const model = (count: number): Figure => counted('figure.model', count, 'figure.model.note');

const cover = step({
	id: 'cover',
	enter: 0.4,
	duration: ONTO_PAPER + COVER.end,
	hold: 2.4,
	cues: [
		{ id: 'cover.small', from: ONTO_PAPER + 1.2, to: ONTO_PAPER + COVER.fill + 0.6 },
		{ id: 'cover.leaves', from: ONTO_PAPER + 6.6, to: ONTO_PAPER + COVER.fill + 0.6 },
		{ id: 'cover.gaps', from: ONTO_PAPER + COVER.fill + 3, to: ONTO_PAPER + COVER.grow + 2.4 },
		{ id: 'cover.together', from: ONTO_PAPER + COVER.closed - 2.4 }
	],
	stops: [11.9, 14.7, 24.4, ONTO_PAPER + COVER.end],
	subject: EARTH,
	// Why the north stays pale, as soon as nothing grows any more.
	marks: [{ ...EDGE, from: ONTO_PAPER + COVER.closed + 0.4, to: ONTO_PAPER + COVER.end + 600 }],
	measures: (t) =>
		t > ONTO_PAPER + 1 ? figures(model(Math.floor(coverAt(t - ONTO_PAPER).count + 1e-6))) : {},
	compose(t, frame) {
		const at = t - ONTO_PAPER;
		const turned = t >= PAPER_AT;
		const [orbit, near] = [orbitsView(frame, THREE.end), coverView(frame, at)];
		const away = down(t, 0.2, 1.6);
		return {
			pose: at >= 0 ? near : steady(orbit, near, travel(orbit, near, t / ONTO_PAPER)),
			world: SPACE_WORLD,
			space: {
				...NOTHING,
				night: down(t, 1, PAPER_AT),
				fill: DARK.fill,
				stars: FAINT_STARS * away,
				clock: turned ? coverClock(at) : orbitsClock(THREE.end),
				heights: fading(orbitsAt(THREE.end), away),
				cover: turned ? { ...coverAt(at), presence: up(t, PAPER_AT, PAPER_AT + 1) } : NOTHING.cover
			}
		};
	}
});
/** The Earth is paper again, the Sun makes no difference, and the clock can change. */
const PAPER_AT = 4;

const demand = step({
	id: 'demand',
	enter: 0.4,
	duration: DEMAND.end,
	hold: 2.6,
	cues: [
		{ id: 'demand.why', from: 0.6, to: DEMAND.many - 0.8 },
		{ id: 'demand.reaching', from: DEMAND.many },
		{ id: 'demand.serving', from: DEMAND.crowded }
	],
	stops: [DEMAND.many - 0.9, 11.6, 18.4, DEMAND.end],
	subject: EARTH,
	marks: [
		{ ...EDGE, from: 0, to: 0.9 },
		{ ...CITY, from: DEMAND.few - 0.4, to: DEMAND.end + 600 }
	],
	measures(t) {
		const { active, added, count } = demandAt(t);
		if (t < DEMAND.few) return t < 1.6 ? figures(model(Math.round(count))) : {};
		const users = usersAt(active);
		const steps = 10 ** Math.max(0, Math.floor(Math.log10(users)) - 1);
		// Those that have arrived, so that the rate is always that of the number beside it.
		const serving = 1 + Math.floor(added + 1e-6);
		const share = shareOf(users, serving);
		// The first two rows stay as they are when the third comes: the rate is always that of these users.
		return figures(
			counted('figure.users', Math.round(users / steps) * steps),
			{
				label: key('figure.each'),
				value: share,
				unit: 'megabits',
				digits: share < 9.95 ? 1 : 0,
				note: key('figure.example')
			},
			t >= DEMAND.more && counted('figure.serving', serving)
		);
	},
	compose: (t, frame) => ({
		pose: demandView(frame, t),
		world: SPACE_WORLD,
		// The orbits of the step before are still drawn when this one begins.
		space: { ...NOTHING, clock: demandClock(t), cover: { ...demandAt(t), planes: down(t, 0.2, 1.8) } }
	})
});

// ── 6: whose they are ───────────────────────────────────────────────────────

/** Seconds from all satellites to one of them, before `CRAFT` begins. */
const CLOSER = 8;
const OWNERS = {
	/** The model goes, the clock changes, night falls and the catalogue comes. */
	gone: 1.5,
	dark: [1.9, 5],
	here: [3, 5.6],
	who: 6.8,
	/** One network after the other: where each begins, and how long the way to it takes. */
	first: 8.8,
	turns: [5.6, 4.2, 4.2, 4.2, 4.2],
	way: 1.9,
	end: 36.4
} as const;
interface Owner {
	readonly id: GroupId;
	readonly count: number;
	/** From where the shape of its orbits is seen best. */
	readonly lat: number;
	readonly lon: number;
	readonly size: number;
}
/** In the order of their size. Longitudes go west, towards the place of the spacecraft that comes next. */
export const OWNER_LIST: readonly Owner[] = [
	{ id: 'starlink', count: catalog.networks.starlink, lat: 16, lon: 206, size: 0.9 },
	{ id: 'oneweb', count: catalog.networks.oneweb, lat: 70, lon: 200, size: 0.84 },
	{ id: 'leo', count: catalog.networks['amazon-leo'], lat: 4, lon: 194, size: 0.9 },
	{ id: 'qianfan', count: catalog.networks.qianfan, lat: 54, lon: 187, size: 0.84 },
	{ id: 'guowang', count: catalog.networks.guowang, lat: 22, lon: 180, size: 0.88 }
];
const turnOf = (i: number) => OWNERS.turns.slice(0, i).reduce<number>((sum, s) => sum + s, OWNERS.first);
const TOGETHER = turnOf(OWNER_LIST.length);
const ownersView = around([
	{ t: 0.3, lat: 0, lon: 77.2, size: 1 },
	{ t: 6.4, lat: 20, lon: 212, size: 0.82 },
	...OWNER_LIST.flatMap(({ lat, lon, size }, i) => [
		{ t: turnOf(i) + OWNERS.way, lat, lon, size },
		{ t: turnOf(i + 1) - 0.2, lat, lon: lon - 2.5, size }
	]),
	{ t: TOGETHER + 3, lat: 18, lon: 168, size: 0.86 },
	{ t: OWNERS.end, lat: 17, lon: 162, size: 0.87 }
]);
/** The last view of the constellation, its height above the city, as a first stop over the globe. */
const ownersPose = (frame: Frame, t: number): Pose => {
	const rise = 5.6;
	const at = ownersView(frame, Math.max(t, rise));
	return t >= rise ? at : travel(demandView(frame, DEMAND.end), ownersView(frame, rise), t / rise, [0.1, 1]);
};
/** Sixty times faster than life, and at the end as fast as life: then it goes on with one spacecraft. */
const SLOWING = 3;
const ownersClock = (t: number) => {
	const rest = OWNERS.end - SLOWING;
	const lost = pacing(SLOWING, LAPSE, 1, SLOWING);
	return OWNERS_END - lost + (t <= rest ? LAPSE * (t - rest) : pacing(t - rest, LAPSE, 1, SLOWING));
};
/** The Sun then stands behind the camera and a little to the right: the middle of the Pacific has noon. */
const OWNERS_END = 20_900;
function ownersSky(t: number): Catalogue {
	const lit = (i: number) =>
		span(t, turnOf(i) + 0.2, turnOf(i) + 1.4, turnOf(i + 1) - 0.4, turnOf(i + 1) + 0.6);
	const all = up(t, TOGETHER, TOGETHER + 1.6);
	const one = up(t, OWNERS.first, OWNERS.first + 1.2);
	return satellites({
		presence: up(t, ...OWNERS.here),
		rest: lerp(1, 0.07, one),
		// Hundreds of points in the blue of the networks would be lost on the blue of the Earth.
		tint: Math.max(lit(0), all),
		...Object.fromEntries(OWNER_LIST.map(({ id }, i) => [id, Math.max(lit(i), all)]))
	});
}

const owners = step({
	id: 'owners',
	enter: 0.4,
	duration: OWNERS.end,
	hold: 2.6,
	cues: [
		{ id: 'owners.thousands', from: 4.4 },
		{ id: 'owners.who', from: OWNERS.who }
	],
	stops: [6.7, ...OWNER_LIST.map((_, i) => turnOf(i + 1) - 0.5), OWNERS.end],
	subject: EARTH,
	measures(t) {
		if (t < OWNERS.here[1]) return {};
		if (t < OWNERS.first) return figures(counted('figure.satellites', catalog.active, 'figure.in-catalog'));
		if (t > TOGETHER + 0.8)
			return figures(
				counted(
					'figure.five',
					OWNER_LIST.reduce((sum, { count }) => sum + count, 0),
					'figure.five.note'
				)
			);
		const turn = OWNER_LIST.findLastIndex((_, i) => t >= turnOf(i));
		const { id, count } = OWNER_LIST[turn]!;
		return t < turnOf(turn) + 0.6 && t < TOGETHER
			? {}
			: figures(counted(`owner.${id}`, count, `owner.${id}.note`));
	},
	compose(t, frame) {
		const changed = t >= OWNERS.gone;
		return {
			pose: ownersPose(frame, t),
			world: SPACE_WORLD,
			space: {
				...NOTHING,
				night: up(t, ...OWNERS.dark),
				fill: DARK.fill,
				clock: changed ? ownersClock(t) : demandClock(DEMAND.end + t),
				sky: ownersSky(t),
				cover: changed ? NOTHING.cover : { ...demandAt(DEMAND.end), presence: down(t, 0.1, OWNERS.gone) }
			}
		};
	}
});

// ── 7 and 8: one of them, and its laser ─────────────────────────────────────

/** Seconds of the dive at which the last satellites have gone, and at which the one can be seen. */
const DIVE = { gone: 2.6, seen: 5.2 } as const;
const spacecraft = step({
	id: 'spacecraft',
	enter: 0.4,
	duration: CLOSER + CRAFT.end,
	hold: 1.6,
	cues: [
		// With the laser terminal, not with the antennas towards the ground.
		{ id: 'spacecraft.always', from: CLOSER + CRAFT.near - 0.5, to: CLOSER + CRAFT.opened },
		// With the second satellite, which comes into the picture here; the next step goes on with it.
		{ id: 'spacecraft.other', from: CLOSER + CRAFT.close + 1.6 }
	],
	stops: [8.1, 14.2, 16.3, 19.1, 26.3, CLOSER + CRAFT.end],
	subject: (t) => (t > CLOSER - 1.5 ? 'craft' : 'earth'),
	marks: moved(craftMarks, CLOSER),
	measures(t) {
		const { opened } = craftAt(t - CLOSER);
		const closed = opened < 0.02;
		if (t < CLOSER + CRAFT.near + 0.4 || (t > CLOSER + CRAFT.close && closed)) return {};
		// As long as the terminal stands open, it says that its inside is our model.
		const lasers = counted('figure.lasers', 3, 'figure.lasers.note');
		return figures(closed ? lasers : { ...lasers, remark: key('space.inside') });
	},
	compose(t, frame) {
		const at = t - CLOSER;
		const here = craftView(frame, at);
		return {
			pose: at >= 0 ? here : travel(ownersPose(frame, OWNERS.end), here, t / CLOSER, [0.04, 0.9]),
			world: SPACE_WORLD,
			space: {
				...NOTHING,
				...DARK,
				fill: lerp(DARK.fill, NEAR_FILL, up(t, 0.6, DIVE.seen)),
				// From the last of the catalogue to the first sight of the craft nothing moves with the clock.
				clock:
					t < DIVE.gone
						? OWNERS_END + t
						: lerp(OWNERS_END + DIVE.gone, craftClock(at), up(t, DIVE.gone, DIVE.seen)),
				sky: { ...ownersSky(OWNERS.end), presence: down(t, 0.6, DIVE.gone) },
				craft: {
					...craftAt(at),
					presence: up(t, DIVE.seen, DIVE.seen + 0.4),
					tint: down(t, DIVE.seen + 0.4, DIVE.seen + 1.6)
				}
			}
		};
	}
});

/** Seconds from the craft back to where the first link can be seen from end to end. */
const BACK = 4.6;
const lasers = step({
	id: 'lasers',
	enter: 0.4,
	duration: BACK + LASERS.end,
	hold: 2,
	cues: [
		// Until both satellites can be seen; the line between them brings the answer, which stays for the net.
		{ id: 'spacecraft.other', from: 0, to: BACK },
		{ id: 'lasers.using', from: BACK + LASERS.line[0] }
	],
	stops: [6.2, BACK + LASERS.end],
	subject: EARTH,
	measures(t) {
		const { spread } = lasersAt(t - BACK);
		if (t < BACK + 9.4) return {};
		const { links, levels } = net();
		const shown = links.filter(({ level }) => level <= spread * levels).length;
		return figures(counted('figure.links', shown, 'figure.links.note'));
	},
	compose(t, frame) {
		const at = t - BACK;
		return {
			pose:
				at >= 0
					? lasersView(frame, at)
					: travel(craftView(frame, CRAFT.end), lasersView(frame, 0), t / BACK, [0.1, 0.9]),
			world: SPACE_WORLD,
			space: {
				...NOTHING,
				...DARK,
				fill: lerp(NEAR_FILL, DARK.fill, up(t, 0.6, BACK)),
				clock: lasersClock(at),
				craft: { ...craftAt(CRAFT.end), presence: down(t, BACK, BACK + 0.6) },
				links: { ...lasersAt(at), net: up(t, 1.1, 2.4) }
			}
		};
	}
});

// ── 9 and 10: two ways across the same ocean ────────────────────────────────

/** Where the clock stands when the net has gone: nothing of the race depends on it. */
const pathsClock = (t: number) => lasersClock(LASERS.end) + pacing(t, NET_LAPSE, 0, 2.6);
const paths = step({
	id: 'paths',
	enter: 0.4,
	duration: PATHS.end,
	hold: 2.4,
	cues: [{ id: 'paths.two', from: PATHS.route[0] + 2 }],
	stops: [7.2, PATHS.end],
	subject: EARTH,
	marks: linkMarks().paths,
	compose: (t, frame) => ({
		pose: pathsView(frame, t),
		world: SPACE_WORLD,
		space: { ...NOTHING, night: down(t, 0.4, 3.8), fill: DARK.fill, clock: pathsClock(t), links: pathsAt(t) }
	})
});

/** When the slowed light arrives, and when the question gets its answer. */
const home = arrivals();
const ANSWER = Math.max(home.space, home.glass) + 0.8;
const race = step({
	id: 'race',
	enter: 0.4,
	duration: RACE.end,
	hold: 3,
	cues: [
		{ id: 'race.which', from: 0.2, to: 3.4 },
		{ id: 'race.glass', from: 4, to: RACE.close[0] },
		{ id: 'race.longer', from: RACE.close[1], to: ANSWER },
		{ id: 'race.real', from: RACE.real - 0.9, to: RACE.slow + 1.1 },
		// Only true because light over the satellites is first here. A test looks after that.
		{ id: 'race.answer', from: ANSWER },
		{ id: 'race.physics', from: ANSWER + 2.2 },
		{ id: 'race.more', from: ANSWER + 4.2 }
	],
	// Both lengths, before the light sets out; then the first arrival, and the answer.
	stops: [3.3, RACE.close[0] - 0.1, RACE.slow + 1, ANSWER - 0.1, ANSWER + 2.1, RACE.end],
	subject: EARTH,
	marks: linkMarks().race,
	measures(t) {
		const clocks = clocksAt(t);
		// At its real speed the result would be there before anybody saw a race: the slow one has the first numbers.
		if (!clocks || clocks.slower === 1) return {};
		if (t >= ANSWER) {
			const lead = raceResult().difference * 1000;
			return figures({
				label: key('figure.lead'),
				value: lead,
				unit: 'millisecond',
				note: key('figure.lead.note')
			});
		}
		return figures(
			{ label: key('figure.by-space'), value: clocks.space, unit: 'millisecond', digits: 1 },
			{
				label: key('figure.by-glass'),
				value: clocks.glass,
				unit: 'millisecond',
				digits: 1,
				note: key('figure.transit.200')
			}
		);
	},
	compose: (t, frame) => ({
		pose: raceView(frame, t),
		world: SPACE_WORLD,
		space: { ...NOTHING, clock: pathsClock(PATHS.end), links: raceStateAt(t) }
	})
});

// ── 11: why both ────────────────────────────────────────────────────────────

/** Before the thousand requests: both together, the places without a cable, the cables of a region. */
const WHY = {
	reach: [7.2, 10.2],
	carry: [14.6, 17.4],
	share: 19.5,
	count: 24.1,
	requests: 30
} as const;
/** Seconds of this step at which `BOTH` begins. Its crowd comes when the rest has gone. */
const REQUESTS = WHY.requests - BOTH.crowd[0];
const bothEarth = around([
	{ t: 0.2, lat: 0, lon: 0, size: 1 },
	{ t: 4.6, lat: 14, lon: 186, size: 0.9 },
	{ t: WHY.reach[0], lat: 13, lon: 188, size: 0.9 }
]);
/**
 * Two of the places of the part before, with the low satellites that serve them. The others have theirs
 * where the picture does not reach: high above the equator.
 */
const places = (k: number, passed: number): Remote => ({
	...REMOTE_STILL,
	orbit: lerp(...PASS, saturate(passed)),
	second: k,
	marks: k,
	few: 1,
	links: k,
	satellites: k
});
/** Seconds on the clock of Part 06 between which each of both places keeps its satellite, nearly above it. */
const PASS = [1436, 1487] as const;
/** Both off and on the west coast of North America, seen from over the equator. */
const farPlaces = (frame: Frame): Pose =>
	overHorizon(frame, { lat: 2, lon: -128, size: 2.6 }, frame.portrait ? 0.36 : 0.24);
const farName = (id: 'aircraft' | 'home' | 'satellite', at: Mark['at'], side?: Mark['side']): Mark => ({
	id: `far-${id}`,
	at,
	...(side && { side }),
	from: WHY.reach[1] + 0.2,
	to: WHY.carry[0]
});
const bothClock = (t: number) => 2000 + LAPSE * t;

/** The places of the thousand requests are invented. That stands in the picture as long as they do. */
const INVENTED = { id: 'illustrative', at: { lat: -24, lon: 84, up: 0 }, flat: 'plain' } as const;
const both = step({
	id: 'both',
	enter: 0.4,
	duration: REQUESTS + BOTH.end,
	hold: 3,
	cues: [
		{ id: 'both.question', from: 2.2, to: WHY.reach[0] },
		{ id: 'both.reach', from: WHY.reach[1] - 1, to: WHY.carry[0] },
		{ id: 'both.carry', from: WHY.carry[1] - 1.2, to: WHY.share + 1.4 },
		{ id: 'both.share', from: WHY.share + 2, to: WHY.count + 1 },
		{ id: 'both.count', from: WHY.count + 1.6, to: WHY.requests + 0.6 },
		{ id: 'both.requests', from: REQUESTS + BOTH.down[0] - 0.6 }
	],
	stops: [6.6, WHY.reach[1] + 4, 19.6, 24.1, 30, REQUESTS + BOTH.end],
	subject: EARTH,
	marks: [
		farName('aircraft', 'remote:second', 'left'),
		farName('home', 'remote:home', 'left'),
		farName('satellite', 'remote:satellite:home'),
		{ ...INVENTED, from: REQUESTS + BOTH.crowd[0] + 0.3, to: REQUESTS + BOTH.end + 9 },
		...linkMarks().both.map((mark) => ({ ...mark, from: REQUESTS + mark.from, to: REQUESTS + mark.to }))
	],
	measures(t) {
		if (t > WHY.count + 1.8 && t < WHY.requests)
			return figures(counted('figure.satellites', catalog.active, 'figure.in-catalog'));
		if (t > REQUESTS + BOTH.down[1])
			return figures(counted('figure.by-starlink', space.requests.count, 'figure.by-starlink.note'));
		return {};
	},
	compose(t, frame) {
		const { reach, carry, share, count, requests } = WHY;
		const first = raceStateAt(RACE.end);
		const ways = down(t, 0.3, 2);
		const near = span(t, reach[0] + 1.6, reach[1] - 0.4, carry[0], carry[0] + 1.4);
		const rest = requests - 0.8;
		const all = Math.max(
			span(t, 1.6, 4, reach[0] - 0.6, reach[0] + 1.2),
			span(t, share + 0.4, share + 2.4, rest - 1.6, rest)
		);
		const lines = Math.max(
			up(t, 1, 3) *
				lerp(1, 0.4, span(t, reach[0], reach[1], carry[0], carry[1])) *
				lerp(1, 0.3, up(t, count, count + 1.4)) *
				down(t, rest - 1.6, rest),
			0
		);
		const shown: Pose =
			t < reach[0]
				? travel(raceView(frame, RACE.end), bothEarth(frame, Math.max(t, 4.6)), t / 4.6)
				: t < carry[0]
					? travel(bothEarth(frame, reach[0]), farPlaces(frame), ramp(t, ...reach))
					: travel(farPlaces(frame), bothView(frame, BOTH.out[1]), ramp(t, ...carry));
		return {
			pose: shown,
			world: SPACE_WORLD,
			remote: places(near, ramp(t, reach[0] + 1.6, carry[0] + 1.4)),
			ocean: cables(lines, { quiet: lerp(0.5, 0, span(t, carry[0] + 1, carry[1], share, share + 2)) }),
			space: {
				...NOTHING,
				clock: bothClock(t),
				sky: satellites({ presence: all, margin: 1 }),
				links:
					t < requests - 0.6
						? { ...first, strength: first.strength * ways }
						: { ...bothAt(t - REQUESTS), strength: 0 }
			}
		};
	}
});

// ── 12 and 13 ───────────────────────────────────────────────────────────────

/** Seconds at which the camera has arrived at the ship. */
const SHIP = 4.4;
const message = step({
	id: 'message',
	enter: 0.4,
	duration: MESSAGE.end,
	hold: 3,
	cues: [{ id: 'message.both', from: 2 }],
	stops: [5, 9.9, 15.2, 20, MESSAGE.end],
	subject: EARTH,
	marks: [
		// They are still there when the camera sets out; the name goes just before its place leaves the window.
		{ ...INVENTED, from: 0, to: 0.7 },
		...linkMarks().message.map((mark) => ({ ...mark, id: `message.${mark.id.replace('links.', '')}` }))
	],
	compose: (t, frame) => ({
		// Straight down first and then up to the satellites, so that the way there is not all horizon.
		pose:
			t < SHIP
				? travel(bothView(frame, BOTH.out[1]), messageView(frame, SHIP), t / SHIP, [0.42, 1])
				: messageView(frame, t),
		world: SPACE_WORLD,
		space: { ...NOTHING, clock: bothClock(REQUESTS + BOTH.end), links: messageAt(t) }
	})
});

const LAST = {
	continents: 1.2,
	oceans: 5.6,
	sky: 10,
	/** Cables, places and satellites step back while the Earth turns to where most of the two billion are. */
	back: [15.4, 19],
	/** First all people are there, then those who are offline stand out. */
	people: [17.4, 20.6],
	divided: [22, 24.6],
	question: 24.2,
	end: 31
} as const;
const offlineEarth = around(
	[
		{ t: 0.2, ...WHOLE },
		{ t: 4.6, lat: 6, lon: 192, size: 0.94 },
		{ t: 8.4, lat: 3, lon: 230, size: 2.2, top: [0.2, 0.38] },
		{ t: 10, lat: 3, lon: 231, size: 2.2, top: [0.2, 0.38] },
		{ t: 13, lat: 8, lon: 236, size: 0.76 },
		{ t: 15, lat: 8, lon: 239, size: 0.76 },
		{ t: 21.4, lat: 13, lon: 415, size: 0.96 },
		{ t: LAST.end, lat: 13, lon: 421, size: 0.97 }
	],
	(frame) => messageView(frame, MESSAGE.end)
);
const offline = step({
	id: 'offline',
	enter: 0.4,
	duration: LAST.end,
	hold: 6,
	cues: [
		{ id: 'offline.continents', from: LAST.continents + 0.8, to: LAST.back[0] + 0.6 },
		{ id: 'offline.oceans', from: LAST.oceans + 1.6, to: LAST.back[0] + 0.6 },
		{ id: 'offline.sky', from: LAST.sky + 1.2, to: LAST.back[0] + 0.6 },
		{ id: 'offline.question', from: LAST.question }
	],
	stops: [4.6, 9.9, 14.7, LAST.end],
	subject: EARTH,
	measures(t) {
		const [from] = LAST.people;
		const [told] = LAST.divided;
		if (t < from + 1.4) return {};
		return figures(counted('figure.people', 1e6, t > told + 0.8 ? 'figure.people.note' : undefined));
	},
	compose(t, frame) {
		const { continents, oceans, sky, back } = LAST;
		const told = messageAt(MESSAGE.end);
		const stay = down(t, back[0], back[1] - 1);
		return {
			pose: offlineEarth(frame, t),
			world: SPACE_WORLD,
			remote: places(
				up(t, oceans, oceans + 2) * down(t, back[0], back[0] + 1.6),
				ramp(t, oceans, back[0] + 1.6)
			),
			ocean: cables(up(t, continents - 0.4, continents + 2) * lerp(0.2, 1, stay)),
			space: {
				...NOTHING,
				clock: bothClock(REQUESTS + BOTH.end + t),
				sky: satellites({ presence: up(t, sky, sky + 2) * stay, margin: 1 }),
				links: { ...told, message: told.message * down(t, 0.2, 1.6) },
				people: { presence: up(t, ...LAST.people), divided: up(t, ...LAST.divided) }
			}
		};
	}
});

export const SPACE: readonly SpaceStep[] = [
	dots,
	heights,
	orbits,
	cover,
	demand,
	owners,
	spacecraft,
	lasers,
	paths,
	race,
	both,
	message,
	offline
];

/** Section of the panel and packs of every step, for `sequence.ts`. `remote` are packages of Part 06. */
export const ABOUT_SPACE: Record<
	SpaceStepId,
	{ topic: string; craft?: true; orbiters?: true; cables?: true; remote?: true }
> = {
	dots: { topic: 'space-dots', remote: true, cables: true },
	heights: { topic: 'space-heights', orbiters: true },
	orbits: { topic: 'space-orbits', orbiters: true },
	cover: { topic: 'space-cover', orbiters: true },
	demand: { topic: 'space-demand' },
	owners: { topic: 'space-owners' },
	spacecraft: { topic: 'space-spacecraft', craft: true },
	lasers: { topic: 'space-lasers', craft: true },
	paths: { topic: 'space-paths' },
	race: { topic: 'space-race' },
	both: { topic: 'space-both', remote: true, cables: true },
	message: { topic: 'space-message', cables: true },
	offline: { topic: 'space-offline', remote: true, cables: true }
};
