/**
 * Fifth part of the tour: beneath the ocean.
 *
 * As in the other parts, a step says when its sentences appear, where the camera is and what
 * state everything is in, all as functions of its own time. The numbers that run beside the
 * picture come from the same functions that move it.
 */
import { between, CLOSE, type CloseId, closePose } from '../ocean/cable-views';
import { drivesIn, PAIR_DESIGN } from '../ocean/capacity';
import { coastAt, descentAt } from '../ocean/descent';
import { countriesReached } from '../ocean/records';
import { EQUATOR_KM, GIVEN } from '../ocean/given';
import {
	onGround,
	loopsView,
	pacificView,
	regionsView,
	systemView,
	towardsTaiwan
} from '../ocean/globe-views';
import { EXAMPLE_KM, milliseconds, pulseAt, type Showing, SLOWER, streak } from '../ocean/propagation';
import { REGIONS } from '../ocean/regions';
import { CALM, type Fiber, type Globe, type Ocean, type Subsea, type Water } from '../ocean/state';
import { shadeAt } from '../ocean/optics';
import { theWay as way } from '../ocean/way';
import { PACIFIC_LINE } from '../ocean/pacific';
import { laidKm, laidLoops } from '../ocean/winding';
import { LONGEST, systemCalled, worldAtlas } from '../ocean/world';
import { SEAM, seamPose } from '../remote/seam';
import { DEG, easeInOut, lerp, saturate, smoothstep, track } from '../world/math';
import { blendPose, clonePose, type Pose } from '../world/pose';
import { REST, type World } from '../world/state';
import type { Figure, Measures } from './figures';
import { type Frame, makeFrame } from './frame';
import type { StepTiming } from './machine';
import type { Cue, Mark } from './step';

export type OceanStepId = 'crossing' | 'descent' | 'light' | 'planet' | 'records' | 'above';

export interface OceanStep extends StepTiming {
	id: OceanStepId;
	chapter: 'ocean';
	cues: readonly Cue[];
	stills: readonly number[];
	subject(time: number): 'earth' | 'cable';
	measures?(time: number): Measures;
	marks?: readonly Mark[];
	compose(time: number, frame: Frame): { pose: Pose; world: World; ocean: Ocean };
}

/** The globe without the ordinary traffic on it. */
const QUIET_WORLD: World = { ...REST, activity: 0, satellites: 0 };
const ALL = REGIONS.length;

const ramp = (t: number, from: number, to: number) => saturate((t - from) / (to - from));
/** Up between two moments and down again between two others. */
const span = (t: number, a: number, b: number, c: number, d: number) =>
	smoothstep(a, b, t) * (1 - smoothstep(c, d, t));

const onGlobe = (globe: Partial<Globe>, more: Partial<Omit<Ocean, 'globe'>> = {}): Ocean => ({
	...CALM,
	...more,
	globe: { ...CALM.globe, atlas: 1, line: 1, ...globe }
});

// ── Below the sea ────────────────────────────────────────────────────────────

/** The sea, the cable and the fiber, without the globe. */
const below = (
	water: Partial<Water>,
	subsea: Partial<Subsea> = {},
	fiber: Partial<Fiber> = {},
	more: Partial<Ocean> = {}
): Ocean => ({
	...CALM,
	...more,
	globe: { ...CALM.globe, atlas: 1, line: 1 },
	water: { ...CALM.water, presence: 1, ...water },
	subsea: { ...CALM.subsea, ...subsea },
	fiber: { ...CALM.fiber, ...fiber }
});

const close = (id: CloseId, frame: Frame) => closePose(way().place(), frame, CLOSE[id]);

/** Pictures that follow one another: each is reached at the second of its two times and left at the first of the next. */
type Shot = readonly [from: number, to: number, at: (frame: Frame) => Pose];
function along(shots: readonly Shot[], t: number, frame: Frame): Pose {
	let i = shots.length - 1;
	while (i > 0 && t <= shots[i]![0]) i--;
	const [from, to, at] = shots[i]!;
	if (i === 0 || t >= to) return at(frame);
	return between(shots[i - 1]![2](frame), at(frame), ramp(t, from, to));
}

// ── From the Pacific to the beach ────────────────────────────────────────────

const CROSSING = {
	grow: [0.6, 5.6],
	turn: [6, 10.4],
	/** Down to the opened coast. The map becomes paper, and the block appears on it. */
	fall: [10.2, 13.6],
	beach: [17.4, 21.4],
	end: 22.4
} as const;

function crossingPose(t: number, frame: Frame): Pose {
	const { turn, fall, beach } = CROSSING;
	if (t <= fall[0]) return towardsTaiwan(frame, ramp(t, ...turn));
	const block = coastAt(way(), ramp(t, ...beach), frame).pose;
	if (t >= fall[1]) return block;
	const above = onGround(towardsTaiwan(frame, 1));
	return blendPose(above, block, easeInOut(ramp(t, ...fall)), clonePose(block));
}

// ── Down to the cable ────────────────────────────────────────────────────────

const DESCENT = {
	down: [0.4, 16.4],
	/** Beside the cable, the pencil, its cut face, the layers in steps and apart. */
	lying: [16.4, 18.6],
	/** The dark sea becomes paper. */
	paper: [20.6, 22.4],
	beside: [20.8, 23],
	face: [27.2, 29.2],
	stepped: [30, 32.2],
	apart: [33.4, 36],
	end: 41
} as const;

const DESCENT_SHOTS: readonly Shot[] = [
	[0, 0, (frame) => descentAt(way(), 1, frame).pose],
	[...DESCENT.lying, (frame) => close('lying', frame)],
	[...DESCENT.beside, (frame) => close('beside', frame)],
	[...DESCENT.face, (frame) => close('face', frame)],
	[...DESCENT.stepped, (frame) => close('stepped', frame)],
	[...DESCENT.apart, (frame) => close('apart', frame)]
];

/** Share of the way down at a moment: it starts and ends gently. */
const sunk = (t: number) => {
	const k = ramp(t, ...DESCENT.down);
	return lerp(k, easeInOut(k), 0.75);
};

/** The cable on paper, with its layers apart: the last picture of one step and the first of the next. */
const APART: Partial<Subsea> = { presence: 1, dust: 0, cut: 1, lift: 1, opened: 1 };

const LAYER_MARKS = ['sheath', 'conductor', 'wires', 'tube', 'fibers'] as const;

// ── Light in a fiber ─────────────────────────────────────────────────────────

const LIGHT = {
	into: [0.2, 3.2],
	/** Out of the fiber and up to the Pacific. The paper becomes the map. */
	out: [11, 14.8],
	real: { start: 18, km: EXAMPLE_KM, slower: 1 },
	slow: { start: 20.6, km: EXAMPLE_KM, slower: SLOWER },
	/** Back into the fiber. */
	back: [28.8, 32.6],
	waves: [33, 37.4],
	pairs: [39, 42.6],
	store: [46.4, 49.4],
	fill: 50.4,
	end: 54
} as const satisfies Record<string, number | readonly [number, number] | Showing>;

const LIGHT_SHOTS: readonly Shot[] = [
	[0, 0, (frame) => close('apart', frame)],
	[...LIGHT.into, (frame) => close('fiber', frame)]
];
const LIGHT_BACK: readonly Shot[] = [
	[0, 0, (frame) => close('fiber', frame)],
	[...LIGHT.pairs, (frame) => close('pairs', frame)],
	[...LIGHT.store, (frame) => close('store', frame)]
];

function lightPose(t: number, frame: Frame): Pose {
	const { out, back } = LIGHT;
	if (t <= out[0]) return along(LIGHT_SHOTS, t, frame);
	if (t >= back[1]) return along(LIGHT_BACK, t, frame);
	const space = pacificView(frame);
	if (t >= out[1] && t <= back[0]) return space;
	const inside = close('fiber', frame);
	const away = t < out[1] ? leap(ramp(t, ...out)) : 1 - leap(ramp(t, ...back), true);
	return blendPose(inside, space, away, clonePose(inside), smoothstep(0.35, 0.8, away));
}

/**
 * Share of the way between the fiber and the globe, against time. Between 27 and 76 percent of it
 * there is nothing to see, the cable has become a point and the map has not begun: that goes fast.
 */
const LEAP: readonly (readonly [number, number])[] = [
	[0, 0],
	[0.12, 0.03],
	[0.4, 0.27],
	[0.54, 0.76],
	[0.84, 0.98],
	[1, 1]
];
const leaping = track(LEAP);
const landing = track([...LEAP].reverse().map(([x, y]) => [1 - x, 1 - y] as const));
const leap = (k: number, home = false) => (home ? landing(k) : leaping(k));

/** How much of the sea, here only paper, covers the map: the camera is far enough away before it goes. */
const covered = (pose: Pose) => 1 - smoothstep(Math.log(5e4), Math.log(2e5), Math.log(pose.dist));

/** The showing that runs at a moment. */
const showing = (t: number): Showing => (t < LIGHT.slow.start - 0.6 ? LIGHT.real : LIGHT.slow);

/** 1 TB drives that one pair of fibers has filled since the light was switched on for them. */
const filledAt = (t: number) => Math.min(3, drivesIn(PAIR_DESIGN, t - LIGHT.fill));

// ── The planet ───────────────────────────────────────────────────────────────

const PLANET = {
	/** The cables of one region after another. */
	reveal: [3.2, 17.2],
	/** They rise, and are laid round the equator. */
	wind: [23.2, 33.8],
	/** And return. */
	back: [37.2, 42],
	end: 43
} as const;

const wound = (t: number) =>
	t < PLANET.back[0] ? ramp(t, ...PLANET.wind) : 1 - easeInOut(ramp(t, ...PLANET.back));

function planetPose(t: number, frame: Frame): Pose {
	if (t <= PLANET.wind[0] - 0.8) return regionsView(frame, shownAt(t));
	const there = ramp(t, PLANET.wind[0] - 0.8, PLANET.wind[0] + 3.6);
	const gone = ramp(t, PLANET.back[0], PLANET.back[1] + 0.6);
	return loopsView(frame, there * (1 - easeInOut(gone)), worldAtlas().start);
}
const shownAt = (t: number) => ALL * ramp(t, ...PLANET.reveal);

const systems: Figure = {
	label: 'figure.systems',
	value: 500,
	unit: 'count',
	atLeast: true
};
const laid = (w: number): readonly Figure[] => [
	{ label: 'figure.laid', value: Math.round(laidKm(w)), unit: 'kilometer', atLeast: w >= 1 },
	{ label: 'figure.trips', value: Math.floor(laidLoops(w) + 1e-9), unit: 'count', atLeast: w >= 1 }
];

// ── The longest system ───────────────────────────────────────────────────────

const RECORDS = {
	grow: [1.2, 9.6],
	/** Its length beside that of the equator, and back. */
	compare: [10.4, 12.6, 15.2, 17],
	countries: [17.6, 23.4],
	end: 24.4
} as const;

const longest: Figure = {
	label: 'figure.system',
	value: GIVEN.longestSystem.value,
	unit: 'kilometer',
	note: 'figure.system.note'
};
const equator: Figure = { label: 'figure.equator', value: Math.round(EQUATOR_KM), unit: 'kilometer' };

// ── The last picture ─────────────────────────────────────────────────────────

/** Seconds of its flight that the aircraft passes while the picture comes to rest; far faster than life. */
const GLIDE = 11_000;

/** A place on the cable between both coasts, for its name. */
const MIDWAY = (() => {
	const { x, y, z } = PACIFIC_LINE.point(0.56);
	return { lat: Math.asin(y) / DEG, lon: Math.atan2(-z, x) / DEG };
})();

/** Depth does not depend on the window, except for a little on tall ones. */
const STANDARD = makeFrame(1440, 900);

export const OCEAN: readonly OceanStep[] = [
	{
		id: 'crossing',
		chapter: 'ocean',
		enter: 1.6,
		duration: CROSSING.end,
		hold: 1.5,
		cues: [
			{ id: 'crossing.beneath', from: 0.5, to: 6.2 },
			{ id: 'crossing.toucheng', from: 7, to: 17 }
		],
		stills: [CROSSING.grow[1], CROSSING.turn[1], CROSSING.fall[1] + 1, CROSSING.end],
		marks: [
			{ id: 'taipei', at: { lat: 25.04, lon: 121.55 }, from: 0.4, to: 6 },
			{ id: 'los-angeles', at: { lat: 33.86, lon: -118.39 }, from: CROSSING.grow[1] - 0.4, to: 8 },
			{ id: 'toucheng', at: { lat: 24.86, lon: 121.83 }, from: 8.4, to: 12 }
		],
		subject: () => 'earth',
		compose(t, frame) {
			const { grow, fall, beach } = CROSSING;
			const coast = coastAt(way(), ramp(t, ...beach), frame);
			// First the map dissolves into paper, then the drawn coast emerges from it.
			const pose = crossingPose(t, frame);
			const presence = t <= fall[0] ? 0 : 1 - smoothstep(Math.log(2e4), Math.log(9e4), Math.log(pose.dist));
			const paper = 1 - smoothstep(fall[0] + 2, fall[1] + 0.2, t);
			return {
				pose,
				world: QUIET_WORLD,
				ocean: {
					...below({ presence, paper, cut: coast.cut, lamp: coast.lamp, dust: coast.dust }),
					globe: { ...CALM.globe, atlas: smoothstep(0, 1.2, t), line: easeInOut(ramp(t, ...grow)) }
				}
			};
		}
	},
	{
		id: 'descent',
		chapter: 'ocean',
		enter: 1.2,
		duration: DESCENT.end,
		hold: 3,
		cues: [
			{ id: 'descent.deep', from: 8, to: 15.6 },
			{ id: 'descent.expect', from: 16.8, to: 21.4 },
			{ id: 'descent.thin', from: 22.6, to: 27.4 },
			{ id: 'descent.layers', from: 34.4 }
		],
		stills: [4, 9, 16.4, 20, DESCENT.beside[1] + 2, DESCENT.face[1], DESCENT.end],
		marks: [
			...(['pencil', 'thickness'] as const).map((id) => ({
				id,
				at: id === 'pencil' ? 'cable:pencil' : 'cable:far',
				from: DESCENT.beside[1] - 0.2,
				to: DESCENT.face[0]
			})),
			...LAYER_MARKS.map((id, i) => ({
				id,
				at: `cable:${id}`,
				from: DESCENT.apart[1] - 0.6 + i * 0.35,
				to: DESCENT.end + 60
			}))
		],
		subject: (t) => (t < DESCENT.lying[0] ? 'earth' : 'cable'),
		measures: (t) => (t < DESCENT.paper[0] ? { depth: descentAt(way(), sunk(t), STANDARD).depth } : {}),
		compose(t, frame) {
			const { lying, paper, beside, face, stepped, apart } = DESCENT;
			const at = descentAt(way(), sunk(t), frame);
			const white = smoothstep(...paper, t);
			return {
				pose: t <= lying[0] ? at.pose : along(DESCENT_SHOTS, t, frame),
				world: QUIET_WORLD,
				ocean: below(
					{ lamp: at.lamp, dust: at.dust * (1 - white), paper: white },
					{
						presence: smoothstep(13, 14, t),
						dust: 1 - white,
						cut: smoothstep(paper[0], beside[1], t),
						compare: span(t, beside[0] + 0.6, beside[1], face[0] - 0.4, face[0] + 0.8),
						lift: smoothstep(face[0] - 0.2, face[1], t),
						opened: 0.5 * ramp(t, ...stepped) + 0.5 * ramp(t, ...apart)
					},
					{},
					{ shade: shadeAt(at.depth, white) }
				)
			};
		}
	},
	{
		id: 'light',
		chapter: 'ocean',
		enter: 1.2,
		duration: LIGHT.end,
		hold: 3,
		cues: [
			{ id: 'light.inside', from: 1, to: 5.6 },
			{ id: 'light.speed', from: 6, to: 11.4 },
			{ id: 'light.example', from: 13.6, to: 27.4 },
			{ id: 'light.question', from: 28.2, to: 32.6 },
			{ id: 'light.multiple', from: 33.4, to: 39.4 },
			{ id: 'light.pair', from: 40.4, to: 47 },
			{ id: 'light.drives', from: 47.6 }
		],
		stills: [LIGHT.into[1] + 1, 9, 17, 24, LIGHT.waves[1] + 0.6, LIGHT.pairs[1] + 0.6, LIGHT.end],
		marks: [
			...(['core', 'cladding', 'coating'] as const).map((id) => ({
				id,
				at: `fiber:${id}`,
				from: LIGHT.into[1] - 0.2,
				to: LIGHT.out[0] - 0.2
			})),
			{ id: 'plcn', at: MIDWAY, from: LIGHT.out[1], to: LIGHT.back[0] }
		],
		subject: (t) => (t > LIGHT.out[0] + 1.6 && t < LIGHT.back[1] - 1.6 ? 'earth' : 'cable'),
		measures(t) {
			const { real, slow, back, pairs, store } = LIGHT;
			if (t >= real.start - 1 && t < back[0]) {
				const run = showing(t);
				const { seconds } = pulseAt(t, run);
				return {
					figures: [
						{
							label: 'figure.transit',
							value: Math.round(milliseconds(seconds)),
							unit: 'millisecond',
							note: run === slow ? 'figure.transit.slow' : 'figure.transit.real'
						}
					]
				};
			}
			const capacity: Figure = {
				label: 'figure.capacity',
				value: PAIR_DESIGN.tbps,
				unit: 'terabits',
				note: 'figure.capacity.design'
			};
			if (t >= store[1] - 0.6) {
				const filled: Figure = {
					label: 'figure.filled',
					value: Math.floor(filledAt(t) + 1e-9),
					unit: 'count'
				};
				return { figures: [capacity, filled] };
			}
			return t >= pairs[1] - 1 ? { figures: [capacity] } : {};
		},
		compose(t, frame) {
			const { into, out, slow, back, waves, pairs, store } = LIGHT;
			const run = showing(t);
			const pulse = pulseAt(t, run);
			const lit = pulse.started && !pulse.arrived ? 1 : 0;
			// What has arrived fades away at the far end.
			const fading = pulse.arrived ? 1 - smoothstep(0, 0.5, t - run.start - pulse.seconds * run.slower) : 0;
			const pose = lightPose(t, frame);
			const paper = covered(pose);
			const second = t > (out[1] + back[0]) / 2;
			const ocean = below(
				{ presence: paper, paper: 1 },
				{ ...APART },
				{
					presence: 1 - smoothstep(store[0], store[0] + 1, t),
					light: smoothstep(into[1] - 1.4, into[1], t),
					beat: t,
					wavelengths: second ? 1 + 3 * ramp(t, ...waves) : 1,
					pairs: second ? 6 * ramp(t, ...pairs) : 0
				},
				{
					store: {
						presence: smoothstep(store[0] + 0.8, store[1] - 0.4, t),
						filled: filledAt(t)
					}
				}
			);
			return {
				pose,
				world: QUIET_WORLD,
				ocean: {
					...ocean,
					globe: {
						...CALM.globe,
						atlas: 1,
						line: 1,
						pulse: pulse.at,
						glow: Math.max(lit, fading) * (1 - paper),
						tail: run === slow ? 0.06 : streak(run)
					}
				}
			};
		}
	},
	{
		id: 'planet',
		chapter: 'ocean',
		enter: 1.6,
		duration: PLANET.end,
		hold: 3,
		cues: [
			{ id: 'planet.one', from: 0.5, to: 4.4 },
			{ id: 'planet.hundreds', from: 10.4, to: 17.6 },
			{ id: 'planet.length', from: 18.2, to: 23 },
			{ id: 'planet.circle', from: 23.6, to: PLANET.back[0] }
		],
		stills: [1.5, 8, 17.4, 21, PLANET.wind[1] + 1, PLANET.end],
		subject: () => 'earth',
		measures(t) {
			if (t >= 14.2 && t < 23) return { figures: [systems] };
			if (t >= PLANET.wind[0] + 0.6 && t < PLANET.back[0]) return { figures: laid(wound(t)) };
			return {};
		},
		compose: (t, frame) => ({
			pose: planetPose(t, frame),
			world: QUIET_WORLD,
			ocean: onGlobe({
				regions: shownAt(t),
				// The one cable leads at first and is then one among the others.
				emphasis: lerp(1, 0, smoothstep(9, 16, t)),
				wound: wound(t)
			})
		})
	},
	{
		id: 'records',
		chapter: 'ocean',
		enter: 2.4,
		duration: RECORDS.end,
		hold: 3,
		cues: [
			{ id: 'records.longest', from: 0.5, to: RECORDS.compare[3] },
			{ id: 'records.countries', from: RECORDS.countries[0] }
		],
		stills: [5, RECORDS.grow[1], RECORDS.compare[1] + 0.4, RECORDS.end],
		subject: () => 'earth',
		measures(t) {
			if (t >= RECORDS.countries[0]) {
				const { marks = [] } = systemCalled(LONGEST) ?? {};
				const value = countriesReached(marks, ramp(t, ...RECORDS.countries));
				return { figures: [{ label: 'figure.countries', value, unit: 'count' }] };
			}
			if (t >= RECORDS.compare[0]) return { figures: [longest, equator] };
			return t >= 5 ? { figures: [longest] } : {};
		},
		compose(t, frame) {
			const grown = easeInOut(ramp(t, ...RECORDS.grow));
			return {
				pose: systemView(frame, grown, systemCalled(LONGEST)?.line ?? null),
				world: QUIET_WORLD,
				ocean: onGlobe({
					regions: ALL,
					emphasis: 0,
					quiet: 1,
					system: LONGEST,
					strength: 1,
					grown,
					unrolled: span(t, ...RECORDS.compare),
					equator:
						smoothstep(RECORDS.compare[0] - 0.8, RECORDS.compare[0] + 0.6, t) * (1 - smoothstep(15.6, 17, t)),
					countries: ramp(t, ...RECORDS.countries)
				})
			};
		}
	},
	{
		id: 'above',
		chapter: 'ocean',
		enter: 3,
		duration: 9,
		hold: 4,
		cues: [{ id: 'above.question', from: 4 }],
		stills: [9],
		subject: () => 'earth',
		compose: (t, frame) => ({
			pose: seamPose(frame),
			world: QUIET_WORLD,
			ocean: onGlobe(
				{ regions: ALL, emphasis: 0, quiet: SEAM.quiet },
				{
					aircraft: smoothstep(1.2, 2.8, t),
					flown: SEAM.flown - GLIDE * (1 - easeInOut(ramp(t, 1.2, 9)))
				}
			)
		})
	}
];
