/**
 * Fifth part of the tour: beneath the ocean.
 *
 * As in the other parts, a step says when its sentences appear, where the camera is and what
 * state everything is in, all as functions of its own time. The numbers that run beside the
 * picture come from the same functions that move it.
 */
import { between, CLOSE, type CloseId, closePose, risePose, rising } from '../ocean/cable-views';
import { drivesIn, PAIR_DESIGN } from '../ocean/capacity';
import { ASHORE, ashoreAt, geoOf, HALL, MANHOLE } from '../ocean/ashore';
import { descentAt, DOWN, whenAt } from '../ocean/descent';
import { countriesReached } from '../ocean/records';
import { EQUATOR_KM, GIVEN } from '../ocean/given';
import {
	onGround,
	loopsView,
	pacificView,
	shownOnTurn,
	systemView,
	towardsTaiwan,
	turnView
} from '../ocean/globe-views';
import { EXAMPLE_KM, milliseconds, pulseAt, type Showing, SLOWER, streak } from '../ocean/propagation';
import { REGIONS } from '../ocean/regions';
import { CALM, type Fiber, type Globe, type Ocean, type Subsea, type Water } from '../ocean/state';
import { coversMap, shadeAt } from '../ocean/optics';
import { BLOCK, theWay as way } from '../ocean/way';
import { PACIFIC_LINE } from '../ocean/pacific';
import { TOTAL } from '../ocean/lengths';
import { laidKm, laidLoops } from '../ocean/winding';
import { LONGEST, NAMED, systemCalled, worldAtlas } from '../ocean/world';
import { SEAM, seamPose } from '../remote/seam';
import { DEG, easeInOut, saturate, smoothstep } from '../world/math';
import { blendPose, clonePose, type Pose } from '../world/pose';
import { REST, type World } from '../world/state';
import { WEB_STILL, type Web } from '../travel/topology';
import type { Figure, Measures } from './figures';
import { type Frame, makeFrame } from './frame';
import type { StepTiming } from './machine';
import { FIBER_NAMES, SIGNAL_NAMES } from './ocean-names';
import type { Cue, Mark } from './step';

export type OceanStepId = 'crossing' | 'descent' | 'light' | 'capacity' | 'planet' | 'records' | 'above';

export interface OceanStep extends StepTiming {
	id: OceanStepId;
	chapter: 'ocean';
	cues: readonly Cue[];
	stops: readonly number[];
	subject(time: number): 'earth' | 'cable';
	measures?(time: number): Measures;
	marks?: readonly Mark[];
	compose(time: number, frame: Frame): { pose: Pose; world: World; ocean: Ocean; web?: Web };
}

/** The globe without the ordinary traffic on it. */
const QUIET_WORLD: World = { ...REST, activity: 0, satellites: 0 };
const ALL = REGIONS.length;
/** The map of Taiwan with the line from Taipei to the coast, as the part before this one leaves it. */
const TO_THE_COAST: Web = { ...WEB_STILL, presence: 1, backbone: 1 };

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
	grow: [0.5, 4.3],
	turn: [4.4, 7.2],
	/** Down to the opened coast. The map becomes paper, the line of the cable stays, and the block appears on it. */
	fall: [7, 9.4],
	/** A signal runs along the cable while the block stands still. */
	signal: [9.3, 12.7],
	/** The camera leaves for the shore: from here on it goes by the seconds of `ASHORE`. */
	ashore: 12.3,
	end: 12.3 + ASHORE.end
} as const;

function crossingPose(t: number, frame: Frame): Pose {
	const { turn, fall, ashore } = CROSSING;
	if (t <= fall[0]) return towardsTaiwan(frame, ramp(t, ...turn));
	const block = ashoreAt(t - ashore, frame).pose;
	if (t >= fall[1]) return block;
	const above = onGround(towardsTaiwan(frame, 1));
	return blendPose(above, block, easeInOut(ramp(t, ...fall)), clonePose(block));
}

// ── Down to the cable ────────────────────────────────────────────────────────

const DESCENT = {
	down: [0.4, 0.4 + DOWN],
	/** Beside the cable, the pencil, its cut face, the layers in steps and apart. */
	lying: [0.4 + DOWN, 18.3],
	/** The dark sea becomes paper, and the camera goes round to where the cable will be cut. */
	paper: [18.3, 19.7],
	beside: [18.4, 20.3],
	face: [23.2, 24.4],
	stepped: [29, 30.3],
	apart: [30.6, 32.2],
	end: 34.4
} as const;

/** The last picture of the way down from half as far, in the same direction. */
function nearer(frame: Frame): Pose {
	const { pose } = descentAt(way(), 1, frame);
	return { ...pose, dist: pose.dist * 0.5 };
}

const DESCENT_SHOTS: readonly Shot[] = [
	[0, 0, (frame) => descentAt(way(), 1, frame).pose],
	[...DESCENT.lying, nearer],
	[...DESCENT.beside, (frame) => close('beside', frame)],
	[...DESCENT.face, (frame) => close('face', frame)],
	[...DESCENT.stepped, (frame) => close('stepped', frame)],
	[...DESCENT.apart, (frame) => close('apart', frame)]
];

/** Share of the way down at a moment. */
const sunk = (t: number) => ramp(t, ...DESCENT.down);

/** The cable on paper, with its layers apart: the last picture of one step and the first of the next. */
const APART: Partial<Subsea> = { presence: 1, dust: 0, cut: 1, lift: 1, opened: 1 };

/** From the outside to the inside: as they lie on the cut face, and then one behind the other. */
const LAYER_MARKS = ['sheath', 'conductor', 'wires', 'tube', 'fibers'] as const;
/** Lines to their names at the cut face: these begin beside the face, one below the other. */
const FACE_REACH = { sheath: 1, conductor: 1.5, wires: 1.24, tube: 1.56, fibers: 1.54 } as const;
/** When each of them is spoken about while the cut face stands still. The last one stays the longest. */
const spoken = (i: number) =>
	i < LAYER_MARKS.length ? DESCENT.face[1] + 0.2 + i * 0.75 : DESCENT.stepped[0] - 0.2;
/** The layer that is spoken about at a moment, and how far the others step back behind it. */
function accented(t: number): Pick<Subsea, 'layer' | 'accent'> {
	const i = LAYER_MARKS.findLastIndex((_, k) => t >= spoken(k));
	if (i < 0 || t >= spoken(LAYER_MARKS.length)) return { layer: '', accent: 0 };
	const [from, to] = [spoken(i), spoken(i + 1)];
	return { layer: LAYER_MARKS[i]!, accent: 0.75 * span(t, from, from + 0.25, to - 0.2, to) };
}

// ── Light in a fiber: how fast ───────────────────────────────────────────────

const LIGHT = {
	into: [0.2, 2.4],
	/** Out of the fiber and up to the Pacific. The paper becomes the map. */
	out: [7, 10.4],
	real: { start: 10.9, km: EXAMPLE_KM, slower: 1 },
	slow: { start: 12.4, km: EXAMPLE_KM, slower: SLOWER },
	end: 18.8
} as const satisfies Record<string, number | readonly [number, number] | Showing>;

const LIGHT_SHOTS: readonly Shot[] = [
	[0, 0, (frame) => close('apart', frame)],
	[...LIGHT.into, (frame) => close('fiber', frame)]
];

function lightPose(t: number, frame: Frame): Pose {
	const { out } = LIGHT;
	if (t <= out[0]) return along(LIGHT_SHOTS, t, frame);
	return risePose(way().place(), frame, close('fiber', frame), pacificView(frame), rising(ramp(t, ...out)));
}

/** The showing that runs at a moment. */
const showing = (t: number): Showing => (t < LIGHT.slow.start - 0.5 ? LIGHT.real : LIGHT.slow);

/** Paper where the sea was. Over the map it goes by itself, and the line of the cable stays on it. */
const PAPER: Partial<Water> = { presence: 1, paper: 1, thread: 1 };

// ── Light in a fiber: how much ───────────────────────────────────────────────

const CAPACITY = {
	/** Down to the fiber again. */
	back: [0.3, 3.5],
	/** Its coating goes out of the picture, and both ends of the glass come into it. */
	piece: [3.1, 4.2],
	/** Four signals set out at the same moment. They need three and a half seconds to get through. */
	sent: 4.2,
	/** A second fiber for the other direction, and the other pairs of the cable. */
	pair: [8.8, 10.4],
	others: [10.5, 11.4],
	/** Back to the cable. The drives come when the camera stands still, then the lines to them. */
	store: [13.6, 16],
	drives: [16, 16.6],
	lines: [16.4, 17.2],
	fill: 17.2,
	end: 19.2
} as const;

const CAPACITY_SHOTS: readonly Shot[] = [
	[0, 0, (frame) => close('signals', frame)],
	[...CAPACITY.pair, (frame) => close('pair', frame)],
	[...CAPACITY.store, (frame) => close('store', frame)]
];

function capacityPose(t: number, frame: Frame): Pose {
	const { back } = CAPACITY;
	if (t >= back[1]) return along(CAPACITY_SHOTS, t, frame);
	const k = rising(1 - ramp(t, ...back));
	return risePose(way().place(), frame, close('signals', frame), pacificView(frame), k);
}

/** 1 TB drives that one pair of fibers has filled since the light was switched on for them. */
const filledAt = (t: number) => Math.min(3, drivesIn(PAIR_DESIGN, t - CAPACITY.fill));

// ── The planet ───────────────────────────────────────────────────────────────

const PLANET = {
	/** One turn from the Pacific to the Atlantic. The cables appear as the camera passes them. */
	turn: [1.6, 12.8],
	/** The Earth stands still, for the number of cables and for their length. */
	length: 13.2,
	/** They rise, and are laid round the equator. */
	wind: [17.4, 25.6],
	/** And return. */
	back: [27.6, 30.4],
	end: 30.8
} as const;

const wound = (t: number) =>
	t < PLANET.back[0] ? ramp(t, ...PLANET.wind) : 1 - easeInOut(ramp(t, ...PLANET.back));

function planetPose(t: number, frame: Frame): Pose {
	const { turn, wind, back } = PLANET;
	if (t <= wind[0]) return turnView(frame, ramp(t, ...turn));
	return loopsView(frame, ramp(t, wind[0], wind[0] + 4) - ramp(t, ...back), worldAtlas().start);
}

const systems: Figure = {
	label: 'figure.systems',
	value: 500,
	unit: 'count',
	atLeast: true
};
const total: Figure = { label: 'figure.total', value: TOTAL.km, unit: 'kilometer', atLeast: true };
const laid = (w: number): readonly Figure[] => [
	{ label: 'figure.laid', value: Math.round(laidKm(w)), unit: 'kilometer', atLeast: w >= 1 },
	{ label: 'figure.trips', value: Math.floor(laidLoops(w) + 1e-9), unit: 'count', atLeast: w >= 1 }
];

// ── The longest system ───────────────────────────────────────────────────────

const RECORDS = {
	grow: [0.8, 6.6],
	/** Its length beside that of the equator, and back. */
	compare: [7, 8.8, 11.8, 13.2],
	countries: [13.4, 17.4],
	end: 18
} as const;

const longest: Figure = {
	label: 'figure.system',
	value: GIVEN.longestSystem.value,
	unit: 'kilometer',
	note: 'figure.system.note'
};
const equator: Figure = { label: 'figure.equator', value: Math.round(EQUATOR_KM), unit: 'kilometer' };

// ── The last picture ─────────────────────────────────────────────────────────

/** It comes into the picture and glides to its place. */
const ABOVE = { arrive: [1, 2.6], end: 8 } as const;
/** Seconds of its flight that the aircraft passes while the picture comes to rest; far faster than life. */
const GLIDE = 11_000;

/** A place on the cable south of Japan, for its name. */
const OFF_JAPAN = (() => {
	const { x, y, z } = PACIFIC_LINE.point(0.2);
	return { lat: Math.asin(y) / DEG, lon: Math.atan2(-z, x) / DEG };
})();

/** Names on the opened coast, on the edge at which it is cut, and how steep its slope is drawn. */
const BLOCK_MARKS: readonly Mark[] = (() => {
	const bed = (u: number) => way().bed(u);
	const on = (u: number) => geoOf(u, Math.max(0, bed(u)), BLOCK.front);
	const [from, to] = [CROSSING.fall[1], CROSSING.ashore + 0.1];
	return [
		{ id: 'land', at: on(-560), from, to },
		{ id: 'beach', at: on(-10), from: from + 0.15, to },
		{ id: 'floor', at: geoOf(1500, bed(1500), BLOCK.front), from: from + 0.3, to },
		// On tall windows in the middle of the front, where there is room for it.
		...(['wide', 'tall'] as const).map((window) => ({
			id: 'steep',
			at: geoOf(window === 'tall' ? 560 : 1150, BLOCK.foot * 0.8, BLOCK.front),
			flat: 'plain' as const,
			on: window,
			from: from + 0.45,
			to
		}))
	];
})();

/** The second of `descent` at which the camera is this deep. */
const whenDeep = (depth: number): number => DESCENT.down[0] + DOWN * whenAt(way(), depth, STANDARD);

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
			{ id: 'crossing.beneath', from: 0.5, to: 4.9 },
			{ id: 'crossing.toucheng', from: 5.4, to: CROSSING.ashore + 0.1 },
			{ id: 'crossing.station', from: CROSSING.ashore + 1.8, to: CROSSING.ashore + ASHORE.margin[2] + 1.2 },
			{ id: 'crossing.chamber', from: CROSSING.ashore + ASHORE.manhole - 0.7 }
		],
		stops: [4.4, 6.6, CROSSING.ashore - 0.1, 19.2, 23.2, CROSSING.end],
		marks: [
			// The last picture of the part before this one has a line from Taipei; this one lands in Toucheng.
			{ id: 'taipei', at: { lat: 25.04, lon: 121.55 }, from: 0.4, to: CROSSING.grow[0] + 0.3 },
			{ id: 'toucheng', at: { lat: 24.86, lon: 121.83 }, from: CROSSING.grow[0] + 0.5, to: 8.3 },
			{ id: 'los-angeles', at: { lat: 33.86, lon: -118.39 }, from: CROSSING.grow[1] - 0.4, to: 5.8 },
			...BLOCK_MARKS,
			{
				id: 'landing',
				at: geoOf(HALL.u[0], HALL.y[1], HALL.v[0]),
				from: CROSSING.ashore + ASHORE.station - 0.3,
				to: CROSSING.ashore + ASHORE.hall[0] + 1
			},
			{
				id: 'manhole',
				at: geoOf((MANHOLE.u[0] + MANHOLE.u[1]) / 2, MANHOLE.y[1], MANHOLE.v[0]),
				from: CROSSING.ashore + ASHORE.manhole - 0.4,
				to: CROSSING.ashore + ASHORE.manhole + 1.3
			}
		],
		subject: () => 'earth',
		compose(t, frame) {
			const { grow, turn, fall, ashore, signal } = CROSSING;
			const { water, landing } = ashoreAt(t - ashore, frame);
			// First the map dissolves into paper, then the drawn coast emerges from it.
			const pose = crossingPose(t, frame);
			const presence = t <= fall[0] ? 0 : coversMap(pose.dist);
			const far = (from: number, to: number) => smoothstep(Math.log(from), Math.log(to), Math.log(pose.dist));
			const paper = t <= fall[0] ? 1 : far(3.5e4, 1e5);
			return {
				pose,
				world: QUIET_WORLD,
				// Under the drawn coast there is no map any more.
				web: t < fall[1] ? TO_THE_COAST : WEB_STILL,
				ocean: {
					...below({
						presence,
						paper,
						...water,
						// The line of the globe goes on over the paper until the block has its own.
						thread: t < ashore ? (t > turn[0] ? 1 : 0) * far(1.3e4, 3e4) : water.thread,
						pulse: ramp(t, ...signal),
						glow: water.line * smoothstep(signal[0], signal[0] + 0.5, t)
					}),
					landing,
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
			{ id: 'descent.deep', from: whenDeep(2000), to: 15.2 },
			{ id: 'descent.expect', from: 15.9, to: 19.4 },
			{ id: 'descent.thin', from: DESCENT.beside[1] - 0.1, to: DESCENT.face[0] + 0.2 },
			{ id: 'descent.layers', from: DESCENT.face[1] + 0.1 }
		],
		stops: [14.6, 18.2, 22.8, 28.9, DESCENT.end],
		marks: [
			{ id: 'amplifier', at: 'cable:amplifier', on: 'wide', side: 'left', reach: 0.6, from: 12.6, to: 15.4 },
			// The gauge needs the right side of a tall window.
			{ id: 'amplifier', at: 'cable:amplifier', on: 'tall', side: 'left', from: 12.6, to: 15.2 },
			...(['pencil', 'thickness', 'coin'] as const).map((id) => ({
				id,
				at: id === 'thickness' ? 'cable:far' : `cable:${id}`,
				...(id === 'coin' && { side: 'right' as const, reach: 0.4 }),
				from: DESCENT.beside[1] - 0.2,
				to: DESCENT.face[0]
			})),
			// First on the cut face, with the names to its right.
			...LAYER_MARKS.map((id, i) => ({
				id,
				at: `cable:face-${id}`,
				from: spoken(i),
				to: DESCENT.stepped[0] + 0.1,
				side: 'right' as const,
				reach: FACE_REACH[id]
			})),
			...(['wide', 'tall'] as const).flatMap((on) =>
				LAYER_MARKS.map((id, i) => ({
					id,
					at: `cable:${id}`,
					from: DESCENT.apart[1] - 0.6 + i * 0.25,
					to: DESCENT.end + 60,
					on,
					...(on === 'tall' && { side: 'right' as const })
				}))
			)
		],
		subject: (t) => (t < DESCENT.lying[0] ? 'earth' : 'cable'),
		// A second after the camera has arrived the gauge has done its work and leaves the picture to the cable.
		measures: (t) => (t < DESCENT.lying[0] + 1 ? { depth: descentAt(way(), sunk(t), STANDARD).depth } : {}),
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
						presence: smoothstep(11.4, 12, t),
						amplifier: t < beside[1] ? 1 : 0,
						dust: 1 - white,
						cut: smoothstep(paper[0], beside[1], t),
						compare: span(t, beside[0] + 0.6, beside[1], face[0] - 0.4, face[0] + 0.8),
						lift: smoothstep(face[0] - 0.2, face[1], t),
						opened: 0.5 * ramp(t, ...stepped) + 0.5 * ramp(t, ...apart),
						...accented(t)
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
		hold: 2,
		cues: [
			{ id: 'light.inside', from: 0.6, to: 3.7 },
			{ id: 'light.speed', from: 4.1, to: 7.9 },
			{ id: 'light.example', from: 9.7 }
		],
		// In the third the light has just arrived: the number is the time that it took.
		stops: [3.5, 6.9, LIGHT.end],
		marks: [
			...FIBER_NAMES.map((name) => ({
				...name,
				from: LIGHT.into[1] - 0.2,
				to: LIGHT.out[0]
			})),
			{ id: 'plcn', at: OFF_JAPAN, from: LIGHT.out[1] - 0.2, to: LIGHT.end + 60 }
		],
		subject: (t) => (t > LIGHT.out[0] + 1.6 ? 'earth' : 'cable'),
		measures(t) {
			const { real, slow } = LIGHT;
			if (t < real.start - 0.8) return {};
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
		},
		compose(t, frame) {
			const { into, out, slow } = LIGHT;
			const run = showing(t);
			const pulse = pulseAt(t, run);
			const lit = pulse.started && !pulse.arrived ? 1 : 0;
			// What has arrived fades away at the far end.
			const fading = pulse.arrived ? 1 - smoothstep(0, 0.5, t - run.start - pulse.seconds * run.slower) : 0;
			const ocean = below(PAPER, APART, {
				presence: 1,
				light: smoothstep(into[1] - 1, into[1], t),
				beat: t,
				bend: span(t, into[0] + 0.9, into[1], out[0] + 0.3, out[0] + 0.9)
			});
			return {
				pose: lightPose(t, frame),
				world: QUIET_WORLD,
				ocean: {
					...ocean,
					globe: {
						...ocean.globe,
						pulse: pulse.at,
						glow: Math.max(lit, fading),
						tail: run === slow ? 0.06 : streak(run)
					}
				}
			};
		}
	},
	{
		id: 'capacity',
		chapter: 'ocean',
		enter: 1.2,
		duration: CAPACITY.end,
		hold: 3,
		cues: [
			{ id: 'capacity.question', from: 0.4, to: 3.9 },
			{ id: 'capacity.multiple', from: 4.2, to: 8.7 },
			{ id: 'capacity.pair', from: 9.2, to: 13.8 },
			{ id: 'capacity.drives', from: 14.2 }
		],
		stops: [3.7, 8.6, 13.5, CAPACITY.end],
		marks: [
			...SIGNAL_NAMES.map((name, i) => ({
				...name,
				from: CAPACITY.piece[1] + [0.3, 0.9, 2.4][i >> 1]!,
				to: CAPACITY.pair[0]
			})),
			{
				id: 'pair',
				at: 'fiber:pair',
				from: CAPACITY.pair[1],
				to: CAPACITY.store[0],
				on: 'wide',
				side: 'right',
				reach: 0.22
			},
			{
				id: 'pair-of',
				at: 'fiber:pair-after',
				from: CAPACITY.pair[1],
				to: CAPACITY.store[0],
				on: 'tall',
				flat: 'tag'
			},
			{
				id: 'others',
				at: 'fiber:others',
				from: CAPACITY.others[1],
				to: CAPACITY.store[0],
				on: 'wide',
				side: 'right',
				reach: 0.22
			}
		],
		subject: (t) => (t < CAPACITY.back[1] - 1.6 ? 'earth' : 'cable'),
		measures(t) {
			if (t < CAPACITY.store[1] - 0.4) return {};
			return {
				figures: [
					{
						label: 'figure.capacity',
						value: PAIR_DESIGN.tbps,
						unit: 'terabits',
						note: 'figure.capacity.design'
					},
					{ label: 'figure.filled', value: Math.floor(filledAt(t) + 1e-9), unit: 'count' }
				]
			};
		},
		compose(t, frame) {
			const { piece, sent, pair, others, store, drives, lines } = CAPACITY;
			const home = store[0] + 0.1;
			const more = frame.portrait ? 0 : ramp(t, ...others);
			return {
				pose: capacityPose(t, frame),
				world: QUIET_WORLD,
				ocean: below(
					PAPER,
					APART,
					{
						presence: 1,
						light: 1,
						beat: t,
						piece: ramp(t, ...piece) * (1 - ramp(t, home, home + 0.55)),
						sent: Math.max(0, t - sent),
						pairs: (ramp(t, ...pair) + more) * (1 - smoothstep(home, home + 0.4, t))
					},
					{
						store: {
							presence: smoothstep(...drives, t),
							filled: filledAt(t),
							lines: easeInOut(ramp(t, ...lines))
						}
					}
				)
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
			{ id: 'planet.one', from: 0.4, to: 4 },
			{ id: 'planet.hundreds', from: 8.2, to: PLANET.length - 0.3 },
			{ id: 'planet.length', from: PLANET.length, to: PLANET.wind[0] + 0.3 },
			{ id: 'planet.circle', from: PLANET.wind[0] + 0.6 }
		],
		// Two for each sentence that is too long for one.
		stops: [1.7, PLANET.length - 0.4, PLANET.wind[0] + 0.2, 27.8, PLANET.end],
		subject: () => 'earth',
		measures(t) {
			const { length, wind, back } = PLANET;
			// Once everything has been laid the numbers stay, also while the cables go back.
			if (t >= wind[0] + 0.4) return { figures: laid(t < back[0] ? wound(t) : 1) };
			if (t >= length) return { figures: [total] };
			return t >= 9.4 ? { figures: [systems] } : {};
		},
		compose: (t, frame) => ({
			pose: planetPose(t, frame),
			world: QUIET_WORLD,
			ocean: onGlobe({
				regions: shownOnTurn(ramp(t, ...PLANET.turn)),
				// The one cable leads at first and is then one among the others.
				emphasis: 1 - smoothstep(3.4, 7, t),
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
			{ id: 'records.longest', from: 0.4, to: RECORDS.compare[3] - 0.2 },
			{ id: 'records.countries', from: RECORDS.compare[3] }
		],
		stops: [RECORDS.compare[2] - 0.1, RECORDS.end],
		marks: [
			{ id: 'beyond', at: 'system:beyond', from: RECORDS.compare[0], to: RECORDS.compare[2] },
			// Each comes when the light reaches it, see `Network.anchor`.
			...NAMED.map(([id, name]) => ({
				id,
				at: `system:${name}`,
				from: RECORDS.countries[0],
				to: RECORDS.end + 60
			}))
		],
		subject: () => 'earth',
		measures(t) {
			if (t >= RECORDS.countries[0]) {
				const { marks = [] } = systemCalled(LONGEST) ?? {};
				const value = countriesReached(marks, ramp(t, ...RECORDS.countries));
				const countries = {
					label: 'figure.countries',
					value,
					unit: 'count',
					note: 'figure.countries.note'
				} as const;
				return { figures: [longest, countries] };
			}
			if (t >= RECORDS.compare[0]) return { figures: [longest, equator] };
			return t >= 3 ? { figures: [longest] } : {};
		},
		compose(t, frame) {
			const grown = easeInOut(ramp(t, ...RECORDS.grow));
			const [start, , end, over] = RECORDS.compare;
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
					equator: span(t, start - 0.8, start + 0.6, end + 0.2, over),
					countries: ramp(t, ...RECORDS.countries)
				})
			};
		}
	},
	{
		id: 'above',
		chapter: 'ocean',
		enter: 3,
		duration: ABOVE.end,
		hold: 4,
		cues: [{ id: 'above.question', from: 3.2 }],
		stops: [ABOVE.end],
		subject: () => 'earth',
		compose: (t, frame) => ({
			pose: seamPose(frame),
			world: QUIET_WORLD,
			ocean: onGlobe(
				{ regions: ALL, emphasis: 0, quiet: SEAM.quiet },
				{
					aircraft: smoothstep(...ABOVE.arrive, t),
					flown: SEAM.flown - GLIDE * (1 - easeInOut(ramp(t, ABOVE.arrive[0], ABOVE.end)))
				}
			)
		})
	}
];
