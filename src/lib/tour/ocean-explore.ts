/** "Beneath the ocean" for free exploration: the cable and what is in it, light, and all cables together. */
import { CLOSE, type Close, closePose, mix } from '../ocean/cable-views';
import { drivesIn, PAIR_DESIGN } from '../ocean/capacity';
import { EQUATOR_KM, GIVEN } from '../ocean/given';
import { AFRICA, fitted, loopsView, over, type Over, PACIFIC } from '../ocean/globe-views';
import { EXAMPLE_KM, milliseconds, playingTime, pulseAt, SLOWER, streak } from '../ocean/propagation';
import { REGIONS } from '../ocean/regions';
import { CALM, type Fiber, type Globe, type Ocean, type Subsea } from '../ocean/state';
import { theWay } from '../ocean/way';
import { laidKm, laidLoops } from '../ocean/winding';
import { LONGEST, NAMED, worldAtlas } from '../ocean/world';
import type { Pack } from '../engine/stage';
import { easeInOut, saturate } from '../world/math';
import { REST, type World } from '../world/state';
import type { Choice, Choices, Topic, View } from './explore';
import type { Figure, Measures } from './figures';
import type { Frame } from './frame';
import { type Room, roomBeside } from '../travel/camera';
import { FIBER_NAMES, SIGNAL_NAMES } from './ocean-names';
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

/** Where the globe stands. On tall windows the numbers are above it, and the list of views below. */
function roomForGlobe(frame: Frame): Room {
	if (!frame.portrait) return roomBeside(frame);
	return { left: 0.05, right: 0.95, top: 164 / frame.height, bottom: 0.61 };
}
const globeView = (frame: Frame, { size, ...at }: Over) =>
	over(frame, { ...at, size: fitted(frame, size) }, roomForGlobe(frame));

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
	about: ({ material = 0 }) => (material ? `material.${MATERIALS[material]}` : ''),
	compose(frame, _, { layers = 2, material = 0 }: Choices) {
		const shot: Close = [CLOSE.face, CLOSE.stepped, CLOSE.apart][layers]!;
		return {
			pose: seen(layers === 0 ? { ...shot, height: 0.07, tall: 0.11, aside: [0, 0] } : shot, frame),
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

const amplifier: View = {
	id: 'amplifier',
	packs: DEEP,
	subject: 'cable',
	compose: (frame) => ({
		pose: seen(CLOSE.amplifier, frame),
		world: QUIET,
		ocean: {
			...CALM,
			shade: 1,
			water: { ...CALM.water, presence: 1, lamp: 1, dust: 0.6 },
			subsea: { ...CALM.subsea, presence: 1, dust: 1, amplifier: 1 }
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

/** As in the tour. On tall windows the end of the coating stays clear of the title. */
const ONE_FIBER: Close = {
	...CLOSE.fiber,
	tall: 0.0013,
	upright: { ...CLOSE.fiber.upright, aside: [0, -0.09] }
};

const fiber: View = {
	id: 'fiber',
	packs: DEEP,
	subject: 'cable',
	names: FIBER_NAMES,
	plays: 12,
	compose: (frame, time) => ({
		pose: seen(ONE_FIBER, frame),
		world: QUIET,
		ocean: onPaper({ lift: 1, opened: 1 }, { presence: 1, light: 1, beat: time, bend: 1 })
	})
};

/** Seconds that four signals need to get through the piece of fiber and out of the picture. */
const THROUGH = 5;
const signals: View = {
	id: 'signals',
	packs: DEEP,
	subject: 'cable',
	names: SIGNAL_NAMES,
	plays: THROUGH + 4,
	compose: (frame, time) => ({
		pose: seen(CLOSE.signals, frame),
		world: QUIET,
		ocean: onPaper(
			{ lift: 1, opened: 1 },
			{ presence: 1, light: 1, beat: time, piece: 1, sent: Math.max(0, time - 0.4) }
		)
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
			pose: globeView(frame, PACIFIC),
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
			{ presence: 1, light: 1, beat: time },
			{ store: { presence: 1, filled: Math.min(3, drivesIn(PAIR_DESIGN, time - READY)), lines: 1 } }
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
	about: ({ laid }) => (laid === 0 ? 'laid.0' : ''),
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
		// The camera is there when half of them are laid.
		const pose = loopsView(frame, saturate(2 * w), worldAtlas().start, roomForGlobe(frame));
		return { pose, world: QUIET, ocean: onGlobe({ wound: w }) };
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
	about: ({ equator }) => (equator ? 'equator.1' : ''),
	names: ['beyond', ...NAMED].map((name) =>
		typeof name === 'string' ? { id: name, at: `system:${name}` } : { id: name[0], at: `system:${name[1]}` }
	),
	measures: (_, { equator = 0 }) => ({ figures: equator ? longestFigures : longestFigures.slice(0, 1) }),
	compose(frame, time, { equator = 0 }) {
		const k = equator ? easeInOut(saturate((time - 0.4) / 2.2)) : 0;
		return {
			pose: globeView(frame, AFRICA),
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
		{ id: 'cable', views: [cable, lying, amplifier, shallow, fiber] },
		{ id: 'light', views: [light, signals, capacity] },
		{ id: 'cables', views: [length, longest] }
	]
};
