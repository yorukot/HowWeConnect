/**
 * What can be shown on the Earth at the home of free exploration, each thing switched on and off by
 * the visitor: a layer.
 *
 * A layer owns a few numbers of the world. While it is on it puts them into the picture of the
 * Earth (`paint`); while it is off they stay at rest. Nothing here draws: the actors read the numbers
 * as they do in the tour. Which layers are on is a set of choices, `Choices`, as in the views of a
 * topic, so that the director remembers and blends it the same way. How to add one:
 * docs/earth-layers.md.
 */
import type { AtlasLayerId } from '../divide/atlas';
import type { Pack } from '../engine/stage';
import type { UiKey } from '../i18n/types';
import type { Choice, Choices } from '../tour/explore';
import { NOTHING, satellites as sky } from '../tour/space';
import type { Space } from '../space/state';
import type { Layers } from '../world/layers';
import type { World } from '../world/state';
import { COUNTRY_LAYERS } from './atlas';

/** The numbers that the layers write: those of the world, and the layers of the later parts that they name. */
export interface Picture {
	world: World;
	layers: Partial<Layers>;
}

/** What a layer may know besides itself while it paints. */
export interface Context {
	/** Whether another layer is on. */
	on(id: string): boolean;
	/** The value of a choice that a layer or its set adds (`EarthLayer.choices`), such as a year. */
	value(id: string): number;
	/** The moment on show, in seconds after the epoch of the satellite catalogue (`EPOCH` in tour/space.ts). */
	clock: number;
}

/** A quantity at one end of a scale, written with `Formats.unit`. */
export interface Amount {
	readonly value: number;
	/** A unit that `Intl.NumberFormat` knows, such as `percent` or `megabit-per-second`. */
	readonly unit: string;
}

/** What the marks of a layer mean. It stands under the switch while the layer is on. */
export interface Legend {
	/** One or two sentences. Placeholders are filled by `legendParams` in src/lib/earth/legend.ts. */
	readonly note?: UiKey;
	/** One short line in place of the note, above the globe of a tall screen while more than two layers are on. */
	readonly brief?: UiKey;
	/** For colourings: the colours from the lowest value to the highest, the values at both ends, and the colour of places without data. */
	readonly ramp?: {
		readonly colours: readonly string[];
		readonly from: Amount;
		readonly to: Amount;
		readonly missing: string;
	};
	/**
	 * For colourings of the countries: the layer of the atlas (src/lib/divide/atlas.ts) that is drawn.
	 * Its classes, the patterns for too few and for no data, its period and its licence are read from
	 * its file and shown as its legend.
	 */
	readonly atlas?: AtlasLayerId;
	/** A slider over the years that have values: the choice that holds the year, 0 for the latest of each place. */
	readonly years?: { readonly choice: string; readonly first: number; readonly last: number };
}

/** Colourings that exclude one another, such as the measures by which the countries can be coloured. */
export interface LayerSet {
	/** Also the name of its choice. */
	readonly id: string;
	/** What the visitor chooses there, and the word for none of them. */
	readonly name: UiKey;
	readonly none: UiKey;
	/** Other numbers that the visitor sets while one of its colourings is on, such as the countries picked out. */
	readonly choices?: readonly Choice[];
}

export interface EarthLayer {
	/** The name of its choice, unique among layers and sets. */
	readonly id: string;
	/**
	 * `overlay`: drawn over everything else and switched on and off by itself.
	 * `colouring`: paints the ground; it belongs to `set`, of which at most one is on.
	 */
	readonly kind: 'overlay' | 'colouring';
	readonly set?: LayerSet;
	/** The name of its switch. */
	readonly name: UiKey;
	/** Of a colouring: the heading under which it is listed in its set. */
	readonly group?: UiKey;
	/** Other numbers that the visitor sets while it is on, such as a year. Remembered as the switches are. */
	readonly choices?: readonly Choice[];
	/** On when the visitor first comes to the Earth. */
	readonly initial: boolean;
	/**
	 * Packs that it needs, names from `PACKS` in stage.ts. They are loaded the first time it is switched
	 * on, never for the first view, and the picture waits for them.
	 */
	readonly packs: readonly Pack[];
	/** Its points are the satellites of the catalogue, which can then be searched, chosen and followed. */
	readonly catalog?: true;
	/** It changes with `Context.clock`: without the catalogue, the picture follows the visitor's clock. */
	readonly live?: true;
	/** What it shows can be searched: the key of the button that opens the list. */
	readonly find?: UiKey;
	/** What its marks mean, which may depend on what else is on. */
	legend?(on: Context['on']): Legend;

	/** Writes its numbers into the picture of the Earth. */
	paint(picture: Picture, context: Context): void;
	/**
	 * Whether a picture shows it already. When the visitor leaves the tour at a picture of the Earth, the
	 * switches start from what is there.
	 */
	seen(picture: Picture): boolean;
}

/** The layer `space` of a picture, made from its resting value the first time a layer asks for it. */
export const spaceOf = (picture: Picture): Space => (picture.layers.space ??= structuredClone(NOTHING));

/** Light on the night side, so that its map can still be read: 0 true night, 1 as much as the day. */
const NIGHT_FILL = 0.32;

const cables: EarthLayer = {
	id: 'cables',
	kind: 'overlay',
	name: 'layer.cables',
	initial: true,
	packs: [],
	find: 'cable.all',
	legend: () => ({ note: 'explore.earth.about', brief: 'layer.cables.brief' }),
	paint: ({ world }) => void (world.activity = 0.5),
	seen: ({ world }) => world.activity > 0.05
};

const satellites: EarthLayer = {
	id: 'satellites',
	kind: 'overlay',
	name: 'layer.satellites',
	initial: false,
	packs: ['space'],
	catalog: true,
	find: 'satellite.find',
	legend: () => ({ note: 'view.all-satellites.about', brief: 'layer.satellites.brief' }),
	paint: (picture) => void (spaceOf(picture).sky = sky({ presence: 1 })),
	// Faint satellites are still satellites on show: the end of the tour has a pale cloud of them.
	seen: ({ layers }) => (layers.space?.sky.presence ?? 0) > 0.1
};

const people: EarthLayer = {
	id: 'people',
	kind: 'overlay',
	name: 'layer.people',
	initial: false,
	packs: ['space'],
	legend: () => ({ note: 'layer.people.about', brief: 'layer.people.brief' }),
	paint: (picture) => void (spaceOf(picture).people = { presence: 1, divided: 1 }),
	seen: ({ layers }) => (layers.space?.people.presence ?? 0) > 0.1
};

/**
 * The Earth in dark space, lit by the Sun where it stands at the moment on show. Its place comes from
 * `sunDirection` (shaders/space.ts): the formula of the Astronomical Almanac for low precision, 0.01°
 * from 1950 to 2050, which tests/unit/space-sky.test.ts compares with JPL Horizons.
 */
const daylight: EarthLayer = {
	id: 'daylight',
	kind: 'overlay',
	name: 'layer.daylight',
	initial: false,
	packs: ['space'],
	live: true,
	// With the satellites, the moment is theirs; without them it is now.
	legend: (on) =>
		on('satellites')
			? { note: 'layer.daylight.about.catalog', brief: 'layer.daylight.brief.catalog' }
			: { note: 'layer.daylight.about', brief: 'layer.daylight.brief' },
	paint(picture, { on, clock }) {
		// Stars would be taken for satellites.
		Object.assign(spaceOf(picture), { night: 1, fill: NIGHT_FILL, stars: on('satellites') ? 0 : 1, clock });
	},
	seen: ({ layers }) => (layers.space?.night ?? 0) > 0.5
};

/** Everything that can be shown on the Earth home, in the order of its switches. */
export const EARTH_LAYERS: readonly EarthLayer[] = [cables, satellites, people, daylight, ...COUNTRY_LAYERS];

// ── Which are on ────────────────────────────────────────────────────────────

/** Value of a colouring in the choice of its set: its place among the colourings of the set, from 1. */
const valueOf = (layer: EarthLayer, all: readonly EarthLayer[]): number =>
	all.filter(({ set }) => set && set.id === layer.set?.id).indexOf(layer) + 1;

const setsOf = (all: readonly EarthLayer[]): LayerSet[] => [
	...new Map(all.flatMap(({ set }) => (set ? [[set.id, set] as const] : []))).values()
];

/** The choices that layers and sets add besides their switches, each once. */
const moreOf = (all: readonly EarthLayer[]): Choice[] => [
	...new Map(
		[...setsOf(all).flatMap((set) => set.choices ?? []), ...all.flatMap((layer) => layer.choices ?? [])].map(
			(choice) => [choice.id, choice] as const
		)
	).values()
];

/**
 * The choices of the Earth home: one for each overlay, 0 or 1, one for each set, 0 for none, then those
 * that layers and sets add.
 */
export function layerChoices(all: readonly EarthLayer[] = EARTH_LAYERS): Choice[] {
	const overlays = all
		.filter(({ kind }) => kind === 'overlay')
		.map(({ id, initial }): Choice => ({ id, values: [0, 1], initial: +initial }));
	const sets = setsOf(all).map(({ id }): Choice => {
		const members = all.filter(({ set }) => set?.id === id);
		const first = members.find(({ initial }) => initial);
		return { id, values: [0, ...members.map((_, i) => i + 1)], initial: first ? valueOf(first, all) : 0 };
	});
	return [...overlays, ...sets, ...moreOf(all)];
}

/** What is on before the visitor has changed anything. */
export const initialLayers = (all: readonly EarthLayer[] = EARTH_LAYERS): Choices =>
	Object.fromEntries(layerChoices(all).map(({ id, initial }) => [id, initial]));

export function isOn(state: Choices, layer: EarthLayer, all: readonly EarthLayer[] = EARTH_LAYERS): boolean {
	if (layer.kind === 'overlay' || !layer.set) return state[layer.id] === 1;
	return state[layer.set.id] === valueOf(layer, all);
}

/** The choice that switches a layer on or off: its name and value. Another colouring of its set goes off. */
export function switching(
	layer: EarthLayer,
	on: boolean,
	all: readonly EarthLayer[] = EARTH_LAYERS
): readonly [id: string, value: number] {
	if (layer.kind === 'overlay' || !layer.set) return [layer.id, +on];
	return [layer.set.id, on ? valueOf(layer, all) : 0];
}

export const layersOn = (state: Choices, all: readonly EarthLayer[] = EARTH_LAYERS): EarthLayer[] =>
	all.filter((layer) => isOn(state, layer, all));

/** Packs of all layers that are on, each once. */
export const packsOf = (state: Choices, all: readonly EarthLayer[] = EARTH_LAYERS): Pack[] => [
	...new Set(layersOn(state, all).flatMap(({ packs }) => packs))
];

/** The satellites of the catalogue are on show. */
export const catalogOf = (state: Choices, all: readonly EarthLayer[] = EARTH_LAYERS): boolean =>
	layersOn(state, all).some(({ catalog }) => catalog);

/** The switches that agree with a picture. Of a set, the first colouring that it shows. The other choices start anew. */
export function layersSeen(picture: Picture, all: readonly EarthLayer[] = EARTH_LAYERS): Choices {
	const more = new Set(moreOf(all).map(({ id }) => id));
	const state: Record<string, number> = Object.fromEntries(
		layerChoices(all).map(({ id, initial }) => [id, more.has(id) ? initial : 0])
	);
	for (const layer of all) {
		if (!layer.seen(picture)) continue;
		const [id, value] = switching(layer, true, all);
		if (layer.kind === 'overlay' || !state[id]) state[id] = value;
	}
	return state;
}

/** Choices as `Status.choices` writes them: "id:value id:value". */
export const readChoices = (text: string): Choices =>
	Object.fromEntries(
		text
			.split(' ')
			.filter(Boolean)
			.map((pair) => {
				const [id = '', value] = pair.split(':');
				return [id, Number(value)];
			})
	);

/** Asks of a layer by its id whether it is on. */
export const onIn =
	(state: Choices, all: readonly EarthLayer[] = EARTH_LAYERS): Context['on'] =>
	(id) =>
		all.some((layer) => layer.id === id && isOn(state, layer, all));

/** Paints the layers that are on into a picture, in the order of `all`. */
export function paintLayers(
	picture: Picture,
	state: Choices,
	clock: number,
	all: readonly EarthLayer[] = EARTH_LAYERS
): Picture {
	const on = onIn(state, all);
	const value = (id: string) => state[id] ?? 0;
	for (const layer of layersOn(state, all)) layer.paint(picture, { on, value, clock });
	return picture;
}
