/**
 * The atlas: the countries of the Earth coloured by one measure at a time, such as speeds, adoption,
 * prices, IPv6 or coverage. Scene 02 uses it in the tour; Explore can add its own measures.
 *
 * ## What it is made of
 *
 * - **Shapes.** `static/data/divide/atlas/regions-2048.webp` and `regions-4096.webp` (the larger one for
 *   the high tier): which country each point of the Earth belongs to, as an equirectangular raster of
 *   8-bit region numbers, row 0 at 90° N, column 0 at 180° W, 0 for the sea. `regions.json` says which
 *   key each number stands for: ISO 3166-1 alpha-3, or Natural Earth's own code where there is none
 *   (Antarctica `ATA`, Siachen `KAS`, a few uninhabited islands). Made from Natural Earth's 1:50m
 *   countries (public domain) by `scripts/part-08/build_speed_atlas.py`. Shapes that our tables count
 *   together are one region, coloured alike and with no border between them: Somaliland is part of
 *   Somalia, Northern Cyprus of Cyprus, the Indian Ocean territories and Ashmore and Cartier of
 *   Australia. Natural Earth draws French Guiana, Guadeloupe, Martinique, Réunion and Mayotte as part
 *   of France, so they take France's value. Åland (`ALA`) and Norfolk Island (`NFK`) are regions of
 *   their own, because the speed tests count them apart; a layer from tables that count them with
 *   Finland and Australia (such as the UN's population) gives them those values. Gibraltar and the
 *   United States Minor Outlying Islands are too small for these shapes and are not drawn.
 * - **A layer** (`AtlasLayer`): one measure, one JSON file `static/data/divide/atlas/<id>.json`, fetched
 *   on first need (`loadLayer`). It holds a value per key (`null` where there is none), a state per key
 *   (`measured`, `few` = too few observations to colour, `none` = no data), its scale (logarithmic or
 *   linear, the stops between its classes and the colours of the classes on paper and at night), the ui
 *   keys of its legend, and its licence, attribution and sources. Only `measured` keys are ever
 *   coloured by the scale; `few` and `none` are patterns over the bare map, never a colour of the scale,
 *   and the drawing says nothing about why a value is missing.
 * - **The state `divide.atlas`** (`Atlas`, below): which layer is drawn and how much of it, a second
 *   layer that it turns into, the countries picked out, and whether the legend is in the picture.
 *
 * ## Adding a layer (adoption, prices, IPv6, coverage …)
 *
 * 1. Write its JSON with a script, with the fields of `AtlasLayer`. A table derived from data under a
 *    licence carries that licence in `license` (and `attribution` where one is asked for).
 * 2. Add its id to `ATLAS_LAYERS`.
 * 3. Add the ui keys of its legend (`legend.title`, `legend.unit`) to a locale file. `atlas.few` and
 *    `atlas.none` are shared by all layers.
 *
 * The drawing (`engine/actors/divide-atlas.ts`, pack `divide-atlas`) draws any layer; nothing else changes.
 * Explore shows its own legend from the same fields (`legendOf`) and sets `legend` to 0.
 */
import { asset } from '$app/paths';
import { blendPlain } from './blend';

/** The layers that exist, each a file `static/data/divide/atlas/<id>.json`. */
export const ATLAS_LAYERS = [
	'speed-fixed-download',
	'speed-mobile-download',
	'speed-fixed-upload',
	'speed-mobile-upload',
	'speed-fixed-latency',
	'speed-mobile-latency',
	// Scene 05 (`build_addresses.py`), and Explore's country data (`build_atlas_layers.py`).
	'ipv6',
	'adoption',
	'coverage-3g',
	'coverage-4g',
	'ipv4-per-person'
] as const;
/** Internet use in one year, published values only: files `adoption-1990.json` to `adoption-2024.json`. */
export const ADOPTION_YEARS = [1990, 2024] as const;
export type AtlasLayerId = (typeof ATLAS_LAYERS)[number] | `adoption-${number}`;

/** `measured`: coloured by the scale. `few`: there are too few observations. `none`: no data. */
export type AtlasState = 'measured' | 'few' | 'none';

export interface AtlasScale {
	/** How values are placed between the stops: by their logarithm or by themselves. */
	kind: 'log' | 'linear';
	/** Values at which one class ends and the next begins, ascending; there is one class more than stops. */
	stops: readonly number[];
	/** One colour per class, lowest first, for the paper of the tour and for the Earth in dark space. */
	colours: { paper: readonly string[]; night: readonly string[] };
	/** On paper the larger values are darker, in the dark lighter. */
	more: 'darker-on-paper';
}

export interface AtlasLayer {
	id: AtlasLayerId;
	license: string;
	licenseUrl?: string;
	/** Text that the licence of the source asks to be shown with the data, verbatim. */
	attribution?: string;
	/** Ids of the source records (`data/sources/*.json`). */
	derivedFrom: readonly string[];
	period: string;
	periodDates?: readonly string[];
	/** How the value of a country is made from the observations. */
	statistic: string;
	unit: string;
	scale: AtlasScale;
	/** Ui keys. `unit` has the placeholder `{value}`. */
	legend: { title: string; unit: string; few: string; none: string; note?: string };
	/** Least number of observations for `measured`. */
	minimumTests?: number;
	values: Readonly<Record<string, number | null>>;
	states: Readonly<Record<string, AtlasState>>;
}

export interface Atlas {
	/** 0 when nothing of it is there. */
	presence: number;
	/** The layer drawn. Left out while nothing is drawn. */
	layer?: AtlasLayerId;
	/** A layer that `layer` turns into, as `change` goes from 0 to 1. */
	next?: AtlasLayerId;
	change: number;
	/** Keys (ISO 3166-1 alpha-3) of the countries picked out: they keep their colour and are outlined. */
	highlight?: readonly string[];
	/** 0 to 1: how far the countries that are not picked out step back. */
	focus: number;
	/** 0 to 1: the legend in the lower corner of the picture, for the tour. */
	legend: number;
}

export const ATLAS_STILL: Atlas = { presence: 0, change: 0, focus: 0, legend: 0 };

/** Numbers are blended; the layers and the countries picked out are those of the end (`blendPlain`). */
export const blendAtlas = (a: Atlas, b: Atlas, t: number, out: Atlas): Atlas => blendPlain(a, b, t, out);

/** A state that draws one layer fully, with its legend. */
export const atlasOf = (layer: AtlasLayerId, more: Partial<Atlas> = {}): Atlas => ({
	...ATLAS_STILL,
	presence: 1,
	legend: 1,
	layer,
	...more
});

// ── Values ──────────────────────────────────────────────────────────────────

/** Class of a value: 0 below the first stop, `stops.length` at or above the last one. */
export function classOf(scale: Pick<AtlasScale, 'stops'>, value: number): number {
	let k = 0;
	while (k < scale.stops.length && value >= scale.stops[k]!) k++;
	return k;
}

/**
 * Place of a value along the scale, 0 at the first stop and 1 at the last; outside them it goes on
 * at the same rate. For logarithmic scales equal ratios are equal distances.
 */
export function placeOf(scale: Pick<AtlasScale, 'stops' | 'kind'>, value: number): number {
	const { stops, kind } = scale;
	const f = kind === 'log' ? Math.log : (x: number) => x;
	const [low, high] = [f(stops[0]!), f(stops.at(-1)!)];
	return (f(Math.max(value, kind === 'log' ? 1e-9 : -Infinity)) - low) / (high - low);
}

/** What a layer says about one key. A key that it does not know has no data. */
export function readingOf(
	layer: AtlasLayer,
	key: string
): { state: AtlasState; value: number | null; colour: number | null } {
	const state = layer.states[key] ?? 'none';
	const value = layer.values[key] ?? null;
	const colour = state === 'measured' && value !== null ? classOf(layer.scale, value) : null;
	return { state, value: state === 'none' ? null : value, colour };
}

/** The colours of a layer, lowest class first, for paper (`night` 0) or the dark (`night` 1). */
export const coloursOf = (layer: AtlasLayer, dark: boolean): readonly string[] =>
	dark ? layer.scale.colours.night : layer.scale.colours.paper;

/** What a legend needs: classes with their colour and lower bound, and the texts. */
export function legendOf(layer: AtlasLayer, dark = false) {
	const colours = coloursOf(layer, dark);
	return {
		title: layer.legend.title,
		unit: layer.legend.unit,
		few: layer.legend.few,
		none: layer.legend.none,
		classes: colours.map((colour, k) => ({ colour, from: k ? layer.scale.stops[k - 1]! : null })),
		stops: layer.scale.stops
	};
}

// ── Files ───────────────────────────────────────────────────────────────────

const FOLDER = 'data/divide/atlas';
type AssetPath = Parameters<typeof asset>[0];
export const layerUrl = (id: AtlasLayerId) => asset(`${FOLDER}/${id}.json` as AssetPath);
export const regionsUrl = (file: string) => asset(`${FOLDER}/${file}` as AssetPath);

export interface Regions {
	sizes: readonly (readonly [number, number])[];
	/** Entry i is region number i + 1. */
	regions: readonly { key: string; iso2: string | null; name: string }[];
}

const cache = new Map<string, Promise<unknown>>();
function once<T>(key: string, load: () => Promise<T>): Promise<T> {
	let entry = cache.get(key) as Promise<T> | undefined;
	if (!entry) {
		entry = load();
		cache.set(key, entry);
		entry.catch(() => cache.delete(key));
	}
	return entry;
}

async function json<T>(url: string): Promise<T> {
	const response = await fetch(url);
	if (!response.ok) throw new Error(`${url}: ${response.status}`);
	return (await response.json()) as T;
}

/** A layer, fetched once. */
export const loadLayer = (id: AtlasLayerId): Promise<AtlasLayer> =>
	once(id, () => json<AtlasLayer>(layerUrl(id)));

/** Which key each region number stands for. */
export const loadRegions = (): Promise<Regions> =>
	once('regions', () => json<Regions>(regionsUrl('regions.json')));
