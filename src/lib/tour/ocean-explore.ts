/** "Beneath the ocean" for free exploration: the cable and what is in it, light, and all cables together. */
import { CLOSE, type Close, closePose, mix } from '../ocean/cable-views';
import { drivesIn, PAIR_DESIGN } from '../ocean/capacity';
import { EQUATOR_KM, GIVEN } from '../ocean/given';
import { AFRICA, loopsView, over, pacificView } from '../ocean/globe-views';
import { EXAMPLE_KM, milliseconds, playingTime, pulseAt, SLOWER, streak } from '../ocean/propagation';
import { REGIONS } from '../ocean/regions';
import { CALM, type Fiber, type Globe, type Ocean, type Subsea } from '../ocean/state';
import { theWay } from '../ocean/way';
import { laidKm, laidLoops } from '../ocean/winding';
import { LONGEST, worldAtlas } from '../ocean/world';
import type { Pack } from '../engine/stage';
import { easeInOut, saturate } from '../world/math';
import { REST, type World } from '../world/state';
import type { Choice, Choices, Topic, View } from './explore';
import type { Figure, Measures } from './figures';
import type { Frame } from './frame';
import { roomBesideLists } from './travel-explore';

const QUIET: World = { ...REST, activity: 0, satellites: 0 };
const DEEP: readonly Pack[] = ['cables', 'sea', 'deep'];

/** On paper, without the sea. */
const onPaper = (subsea: Partial<Subsea>, fiber: Partial<Fiber> = {}, more: Partial<Ocean> = {}): Ocean => ({
	...CALM,
	...more,
	water: { ...CALM.water, presence: 1, paper: 1 },
	subsea: { ...CALM.subsea, presence: 1, dust: 0, cut: 1, ...subsea },
	fiber: { ...CALM.fiber, ...fiber }
});
const onGlobe = (globe: Partial<Globe>): Ocean => ({
	...CALM,
	globe: { ...CALM.globe, atlas: 1, line: 1, emphasis: 0, regions: REGIONS.length, ...globe }
});

const seen = (shot: Close, frame: Frame) => closePose(theWay().place(), frame, shot, roomBesideLists(frame));

/** Layers of the cable: 0 closed, 1 cut back in steps, 2 drawn apart. */
const LAYERS: Choice = { id: 'layers', values: [0, 1, 2], initial: 2 };
/** One material that stands out, from the outside to the inside. 0 is none. */
const MATERIALS = ['', 'sheath', 'conductor', 'wires', 'tube', 'fibers'] as const;
const MATERIAL: Choice = { id: 'material', values: MATERIALS.map((_, i) => i), initial: 0 };

const cable: View = {
	id: 'cable',
	packs: DEEP,
	subject: 'cable',
	choices: [LAYERS, MATERIAL],
	compose(frame, _, { layers = 2, material = 0 }: Choices) {
		const shot = [CLOSE.face, CLOSE.stepped, CLOSE.apart][layers]!;
		return {
			pose: seen(layers === 0 ? { ...shot, height: 0.07, tall: 0.11 } : shot, frame),
			world: QUIET,
			ocean: onPaper({ lift: 1, opened: layers / 2, layer: MATERIALS[material]!, accent: material ? 0.8 : 0 })
		};
	}
};

const lying: View = {
	id: 'seafloor',
	packs: DEEP,
	subject: 'cable',
	compose: (frame) => ({
		pose: seen(mix(CLOSE.lying, { ...CLOSE.lying, height: 0.7, tall: 0.9 }, 0.5), frame),
		world: QUIET,
		ocean: {
			...CALM,
			shade: 1,
			water: { ...CALM.water, presence: 1, lamp: 1, dust: 0.6 },
			subsea: { ...CALM.subsea, presence: 1, dust: 1 }
		}
	})
};

const shallow: View = {
	id: 'near-shore',
	packs: DEEP,
	subject: 'cable',
	compose: (frame) => ({
		pose: seen(CLOSE.armored, frame),
		world: QUIET,
		ocean: onPaper({ armored: 1, opened: 0.5 })
	})
};

const fiber: View = {
	id: 'fiber',
	packs: DEEP,
	subject: 'cable',
	plays: 12,
	compose: (frame, time) => ({
		pose: seen(CLOSE.fiber, frame),
		world: QUIET,
		ocean: onPaper({ lift: 1, opened: 1 }, { presence: 1, light: 1, beat: time })
	})
};

// ── Light over a distance ────────────────────────────────────────────────────

const DISTANCE: Choice = { id: 'distance', values: [1000, 5000, EXAMPLE_KM], initial: EXAMPLE_KM };
const PACE: Choice = { id: 'pace', values: [1, SLOWER], initial: SLOWER };
/** Seconds before the pulse starts. */
const READY = 0.8;

const run = ({ distance = EXAMPLE_KM, pace = SLOWER }: Choices) => ({
	start: READY,
	km: distance,
	slower: pace
});

const light: View = {
	id: 'light-path',
	packs: ['cables'],
	subject: 'earth',
	plays: READY + playingTime({ km: EXAMPLE_KM, slower: SLOWER }) + 0.4,
	choices: [DISTANCE, PACE],
	measures(time, choices): Measures {
		const showing = run(choices);
		const { seconds } = pulseAt(time, showing);
		return {
			figures: [
				{ label: 'figure.fiber', value: showing.km, unit: 'kilometer' },
				{
					label: 'figure.transit',
					value: Math.round(milliseconds(seconds)),
					unit: 'millisecond',
					note: showing.slower === 1 ? 'figure.transit.real' : 'figure.transit.slow'
				}
			]
		};
	},
	compose(frame, time, choices) {
		const showing = run(choices);
		const pulse = pulseAt(time, showing);
		const share = showing.km / EXAMPLE_KM;
		return {
			pose: pacificView(frame),
			world: QUIET,
			ocean: onGlobe({
				regions: 0,
				emphasis: 1,
				pulse: pulse.at * share,
				glow: pulse.started && (!pulse.arrived || showing.slower === 1) ? 1 : pulse.arrived ? 0.8 : 0,
				tail: (showing.slower === 1 ? streak(showing) : 0.06) * share
			})
		};
	}
};

// ── What one pair of fibers carries ──────────────────────────────────────────

const capacity: View = {
	id: 'capacity',
	packs: [...DEEP, 'site'],
	subject: 'cable',
	plays: READY + 1.4,
	measures(time): Measures {
		const filled = Math.min(3, drivesIn(PAIR_DESIGN, time - READY));
		return {
			figures: [
				{
					label: 'figure.capacity',
					value: PAIR_DESIGN.tbps,
					unit: 'terabits',
					note: 'figure.capacity.design'
				},
				{ label: 'figure.filled', value: Math.floor(filled + 1e-9), unit: 'count' }
			]
		};
	},
	compose: (frame, time) => ({
		pose: seen(CLOSE.store, frame),
		world: QUIET,
		ocean: onPaper(
			{ lift: 1, opened: 1 },
			{ presence: 1, light: 1, beat: time, wavelengths: 4, pairs: 1 },
			{ store: { presence: 1, filled: Math.min(3, drivesIn(PAIR_DESIGN, time - READY)) } }
		)
	})
};

// ── All cables ───────────────────────────────────────────────────────────────

/** 0 every cable in its place, 1 all of them laid round the equator. */
const LAID: Choice = { id: 'laid', values: [0, 1], initial: 1 };
const WIND_S = 9;

const length: View = {
	id: 'length',
	packs: ['cables'],
	subject: 'earth',
	plays: WIND_S + 1,
	choices: [LAID],
	measures(time, { laid = 1 }): Measures {
		if (!laid) return {};
		const w = saturate((time - 0.6) / WIND_S);
		return {
			figures: [
				{ label: 'figure.laid', value: Math.round(laidKm(w)), unit: 'kilometer', atLeast: w >= 1 },
				{ label: 'figure.trips', value: Math.floor(laidLoops(w) + 1e-9), unit: 'count', atLeast: w >= 1 }
			]
		};
	},
	compose(frame, time, { laid = 1 }) {
		const w = laid ? saturate((time - 0.6) / WIND_S) : 0;
		return { pose: loopsView(frame, w, worldAtlas().start), world: QUIET, ocean: onGlobe({ wound: w }) };
	}
};

const EQUATOR: Choice = { id: 'equator', values: [0, 1], initial: 0 };
const longestFigures: readonly Figure[] = [
	{
		label: 'figure.system',
		value: GIVEN.longestSystem.value,
		unit: 'kilometer',
		note: 'figure.system.note'
	},
	{ label: 'figure.equator', value: Math.round(EQUATOR_KM), unit: 'kilometer' }
];

const longest: View = {
	id: 'longest',
	packs: ['cables'],
	subject: 'earth',
	plays: 3,
	choices: [EQUATOR],
	measures: (_, { equator = 0 }) => ({ figures: equator ? longestFigures : longestFigures.slice(0, 1) }),
	compose(frame, time, { equator = 0 }) {
		const k = equator ? easeInOut(saturate((time - 0.4) / 2.2)) : 0;
		return {
			pose: over(frame, AFRICA),
			world: QUIET,
			ocean: onGlobe({
				quiet: 1,
				system: LONGEST,
				strength: 1,
				grown: 1,
				countries: 1 - k,
				unrolled: k,
				equator: k
			})
		};
	}
};

export const OCEAN_TOPIC: Topic = {
	id: 'ocean',
	info: 'ocean',
	groups: [
		{ id: 'cable', views: [cable, lying, shallow, fiber] },
		{ id: 'light', views: [light, capacity] },
		{ id: 'cables', views: [length, longest] }
	]
};
