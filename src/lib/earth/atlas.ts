/**
 * The Internet Atlas of the Earth home (Part 08, the specification's section 15): the countries coloured
 * by one measure at a time, a set of colourings of `layers.ts`, and the countries that the visitor
 * picks out to read about them or to compare two.
 *
 * The drawing is the atlas of Scene 02 (`divide/atlas.ts`, pack `divide-atlas`): a colouring writes the
 * state `divide.atlas` and nothing else. Which countries are picked out are two more choices of the
 * set, region numbers of the atlas (`regions.json`, 0 for none), so that the director remembers and
 * blends them with the switches, and a country stays picked out when the visitor comes back.
 *
 * The layers come from `scripts/part-08/build_speed_atlas.py`, `build_addresses.py` and
 * `build_atlas_layers.py`. Prices and affordability per country are not among them: ITU's country
 * files of prices have no licence that lets them be passed on.
 */
import { Vector3 } from 'three';
import {
	ADOPTION_YEARS,
	ATLAS_STILL,
	type AtlasLayer,
	type AtlasLayerId,
	loadLayer,
	loadRegions,
	type Regions,
	regionsUrl
} from '../divide/atlas';
import { DIVIDE_STILL, type Divide } from '../divide/state';
import { roomBesideText } from '../engine/framing';
import type { UiKey } from '../i18n/types';
import { EARTH_RADIUS } from '../physics/facts';
import type { Choice } from '../tour/explore';
import { type Frame, globeDistance, globePose } from '../tour/frame';
import { DEG } from '../world/math';
import { FOV_DEG, type Pose } from '../world/pose';
import type { EarthLayer, LayerSet, Picture } from './layers';

/** Choices of the set: the region number of the country picked out, and of a second one to compare with. */
export const COUNTRY = 'country';
export const VERSUS = 'versus';
/** Choice of Internet use: a year from `ADOPTION_YEARS`, or 0 for the latest published value of each country. */
export const YEAR = 'year';

/** Region numbers fit in a byte; 0 is the sea, and none. */
const REGION_NUMBERS: readonly number[] = Array.from({ length: 255 }, (_, i) => i);
const [FIRST_YEAR, LAST_YEAR] = ADOPTION_YEARS;
const YEARS: readonly number[] = [
	0,
	...Array.from({ length: LAST_YEAR - FIRST_YEAR + 1 }, (_, i) => FIRST_YEAR + i)
];

/** How far the countries that are not picked out step back. */
const FOCUS = 0.62;

export const COUNTRY_SET: LayerSet = {
	id: 'atlas',
	name: 'atlas.set',
	none: 'atlas.set.none',
	choices: [
		{ id: COUNTRY, values: REGION_NUMBERS, initial: 0 },
		{ id: VERSUS, values: REGION_NUMBERS, initial: 0 }
	]
};

/** The layer of the atlas that a year of Internet use stands for. */
export const adoptionOf = (year: number): AtlasLayerId => (year ? `adoption-${year}` : 'adoption');

// ── The regions ─────────────────────────────────────────────────────────────

let regions: Regions | null = null;

/** Which key each region number stands for, fetched once. Countries can be picked out once it is here. */
export async function regionsReady(): Promise<Regions> {
	return (regions ??= await loadRegions());
}
/** The key (ISO 3166-1 alpha-3) of a region number, once the regions are here. */
export const keyOf = (n: number): string | undefined => (n > 0 ? regions?.regions[n - 1]?.key : undefined);
export const numberOf = (key: string): number => (regions?.regions.findIndex((r) => r.key === key) ?? -1) + 1;
/** The ISO 3166-1 alpha-2 code of a region number, where it has one. */
export const iso2Of = (n: number): string | undefined =>
	n > 0 ? (regions?.regions[n - 1]?.iso2 ?? undefined) : undefined;

/** For tests: regions given rather than fetched. */
export const setRegions = (given: Regions | null) => void (regions = given);

/** The layer `divide` of a picture, made from its resting value the first time a layer asks for it. */
const divideOf = (picture: Picture): Divide => (picture.layers.divide ??= structuredClone(DIVIDE_STILL));

// ── The colourings ──────────────────────────────────────────────────────────

/** The measures by which the countries can be coloured, in the order of their list, under three headings. */
const MEASURES: readonly (readonly [AtlasLayerId, UiKey, UiKey])[] = [
	['adoption', 'atlas.layer.adoption', 'atlas.group.people'],
	['coverage-3g', 'atlas.layer.coverage-3g', 'atlas.group.people'],
	['coverage-4g', 'atlas.layer.coverage-4g', 'atlas.group.people'],
	['speed-fixed-download', 'atlas.layer.fixed-download', 'atlas.group.speed'],
	['speed-mobile-download', 'atlas.layer.mobile-download', 'atlas.group.speed'],
	['speed-fixed-upload', 'atlas.layer.fixed-upload', 'atlas.group.speed'],
	['speed-mobile-upload', 'atlas.layer.mobile-upload', 'atlas.group.speed'],
	['speed-fixed-latency', 'atlas.layer.fixed-latency', 'atlas.group.speed'],
	['speed-mobile-latency', 'atlas.layer.mobile-latency', 'atlas.group.speed'],
	['ipv6', 'atlas.layer.ipv6', 'atlas.group.addresses'],
	['ipv4-per-person', 'atlas.layer.ipv4', 'atlas.group.addresses']
];

function colouring([id, name, group]: (typeof MEASURES)[number]): EarthLayer {
	const yearly = id === 'adoption';
	const years: Choice = { id: YEAR, values: YEARS, initial: 0 };
	return {
		id,
		kind: 'colouring',
		set: COUNTRY_SET,
		name,
		group,
		initial: false,
		packs: ['divide-atlas'],
		find: 'atlas.find',
		...(yearly && { choices: [years] }),
		legend: () => ({
			atlas: id,
			...(yearly && { years: { choice: YEAR, first: FIRST_YEAR, last: LAST_YEAR } })
		}),
		paint(picture, { value }) {
			const picked = [value(COUNTRY), value(VERSUS)].map(keyOf).filter((key): key is string => !!key);
			divideOf(picture).atlas = {
				...ATLAS_STILL,
				presence: 1,
				layer: yearly ? adoptionOf(value(YEAR)) : id,
				focus: picked.length ? FOCUS : 0,
				// The countries are outlined as soon as they are picked out.
				...(picked.length && { highlight: picked })
			};
		},
		seen({ layers }) {
			const atlas = layers.divide?.atlas;
			if (!atlas?.layer || atlas.presence <= 0.1) return false;
			return atlas.layer === id || (yearly && atlas.layer.startsWith('adoption-'));
		}
	};
}

export const COUNTRY_LAYERS: readonly EarthLayer[] = MEASURES.map(colouring);

// ── Where the visitor points ────────────────────────────────────────────────

const HALF_TAN = Math.tan((FOV_DEG / 2) * DEG);
const _ray = new Vector3();
const _hit = new Vector3();

/** What `groundAt` needs of a view (`engine/view.ts`). */
export interface Eye {
	readonly position: Vector3;
	readonly right: Vector3;
	readonly up: Vector3;
	readonly back: Vector3;
	readonly width: number;
	readonly height: number;
	readonly shiftX: number;
	readonly shiftY: number;
	readonly lens: number;
}

/** Latitude and longitude, in degrees, of the ground under a point of the window; null beside the Earth. */
export function groundAt(eye: Eye, x: number, y: number): { lat: number; lon: number } | null {
	const f = (eye.height / 2 / HALF_TAN) * eye.lens;
	const sx = (x - eye.width * (0.5 + eye.shiftX)) / f;
	const sy = -(y - eye.height * (0.5 - eye.shiftY)) / f;
	const ray = _ray
		.copy(eye.back)
		.negate()
		.addScaledVector(eye.right, sx)
		.addScaledVector(eye.up, sy)
		.normalize();
	const from = eye.position;
	const b = from.dot(ray);
	const disc = b * b - from.lengthSq() + EARTH_RADIUS * EARTH_RADIUS;
	if (disc <= 0) return null;
	const t = -b - Math.sqrt(disc);
	if (t <= 0) return null;
	const n = _hit.copy(from).addScaledVector(ray, t).divideScalar(EARTH_RADIUS);
	return { lat: Math.asin(Math.max(-1, Math.min(1, n.y))) / DEG, lon: Math.atan2(-n.z, n.x) / DEG };
}

/** The region numbers of the atlas, one byte per cell: row 0 at 90° N, column 0 at 180° W. */
export interface Raster {
	readonly width: number;
	readonly height: number;
	readonly ids: Uint8Array;
}

/**
 * The region under a point, or the nearest one within `reach` cells (a small island under a finger);
 * 0 for the sea. The cells are those of the drawing, so that what is coloured is what is picked.
 */
export function regionAt(raster: Raster, lat: number, lon: number, reach = 2): number {
	const { width, height, ids } = raster;
	const cx = Math.floor((lon / 360 + 0.5) * width);
	const cy = Math.floor((0.5 - lat / 180) * height);
	const at = (x: number, y: number) =>
		ids[Math.max(0, Math.min(height - 1, y)) * width + (((x % width) + width) % width)]!;
	const here = at(cx, cy);
	if (here || reach <= 0) return here;
	let best = 0;
	let nearest = Infinity;
	for (let dy = -reach; dy <= reach; dy++)
		for (let dx = -reach; dx <= reach; dx++) {
			const d = dx * dx + dy * dy;
			const id = d <= reach * reach && d < nearest ? at(cx + dx, cy + dy) : 0;
			if (id) [best, nearest] = [id, d];
		}
	return best;
}

let raster: Promise<Raster> | null = null;

/** The smaller raster of the atlas, read into memory once. */
export function loadRaster(): Promise<Raster> {
	raster ??= (async () => {
		const url = regionsUrl('regions-2048.webp');
		const response = await fetch(url);
		if (!response.ok) throw new Error(`${url}: ${response.status}`);
		const bitmap = await createImageBitmap(await response.blob(), {
			colorSpaceConversion: 'none',
			premultiplyAlpha: 'none'
		});
		const { width, height } = bitmap;
		const canvas = new OffscreenCanvas(width, height);
		const context = canvas.getContext('2d', { willReadFrequently: true })!;
		context.drawImage(bitmap, 0, 0);
		bitmap.close();
		const rgba = context.getImageData(0, 0, width, height).data;
		const ids = new Uint8Array(width * height);
		for (let i = 0; i < ids.length; i++) ids[i] = rgba[i * 4]!;
		return { width, height, ids };
	})();
	raster.catch(() => (raster = null));
	return raster;
}

// ── Turning to a country ────────────────────────────────────────────────────

/**
 * The globe turned so that a point faces the camera: beside the column of a country on a wide window,
 * as close as the camera is now; above the column on a tall one, small enough to fit there.
 */
export function facePose(frame: Frame, now: Pick<Pose, 'dist'>, lat: number, lon: number): Pose {
	const room = roomBesideText(frame);
	const pose = globePose(frame, Math.max(-70, Math.min(70, lat)), lon, 0.76);
	if (frame.portrait) {
		pose.dist = globeDistance(Math.min((room.bottom - room.top) * 0.94, (0.88 * frame.width) / frame.height));
		pose.shiftY = 0.5 - (room.top + room.bottom) / 2;
	} else {
		pose.dist = now.dist;
		pose.shiftX = (room.left + room.right) / 2 - 0.5;
	}
	return pose;
}

/** The middle of two points on the sphere, in degrees. */
export function between(a: readonly [number, number], b: readonly [number, number]): [number, number] {
	const [p, q] = [a, b].map(([lat, lon]) => [
		Math.cos(lat * DEG) * Math.cos(lon * DEG),
		Math.sin(lat * DEG),
		Math.cos(lat * DEG) * Math.sin(lon * DEG)
	]) as [number[], number[]];
	const [x, y, z] = [p[0]! + q[0]!, p[1]! + q[1]!, p[2]! + q[2]!];
	const length = Math.hypot(x, y, z);
	if (length < 1e-6) return [a[0], a[1]];
	return [Math.asin(y / length) / DEG, Math.atan2(z, x) / DEG];
}

// ── What is known about a country ───────────────────────────────────────────

/** `profile.json` of `build_atlas_layers.py`. */
export interface Profile {
	population: { year: number; kind: string; source: string; values: Readonly<Record<string, number>> };
	workingTime: {
		sources: readonly string[];
		values: Readonly<Record<string, { minutes: number; gigabytes: number; prices: string; wages: number }>>;
	};
	centres: Readonly<Record<string, readonly [number, number]>>;
}

/** Fields that the layers of `build_atlas_layers.py` add to those of every layer of the atlas. */
export type CountryLayer = AtlasLayer & {
	/** The year of each value, where the values are of different years. */
	years?: Readonly<Record<string, number>>;
	/** Values from another kind of source: the ui key that says which. */
	marks?: Readonly<Record<string, string>>;
	/** The registered addresses behind a value per person. */
	counts?: Readonly<Record<string, number>>;
	/** Keys whose state has a reason of its own: the ui key that says it. */
	notes?: Readonly<Record<string, string>>;
};

export const loadCountryLayer = (id: AtlasLayerId) => loadLayer(id) as Promise<CountryLayer>;

let profile: Promise<Profile> | null = null;
export function loadProfile(): Promise<Profile> {
	profile ??= fetch(regionsUrl('profile.json')).then((response) => {
		if (!response.ok) throw new Error(`profile: ${response.status}`);
		return response.json() as Promise<Profile>;
	});
	profile.catch(() => (profile = null));
	return profile;
}

/** What a profile says, in the order in which it says it. The first ones are shown, the others on demand. */
export const METRICS = [
	{ id: 'population', name: 'atlas.metric.population', first: true },
	{ id: 'adoption', name: 'atlas.metric.adoption', first: true },
	{ id: 'speed-fixed-download', name: 'atlas.metric.fixed-download', first: true },
	{ id: 'speed-mobile-download', name: 'atlas.metric.mobile-download', first: true },
	{ id: 'ipv6', name: 'atlas.metric.ipv6', first: true },
	{ id: 'speed-fixed-upload', name: 'atlas.metric.fixed-upload' },
	{ id: 'speed-mobile-upload', name: 'atlas.metric.mobile-upload' },
	{ id: 'speed-fixed-latency', name: 'atlas.metric.fixed-latency' },
	{ id: 'speed-mobile-latency', name: 'atlas.metric.mobile-latency' },
	{ id: 'coverage-3g', name: 'atlas.metric.coverage-3g' },
	{ id: 'coverage-4g', name: 'atlas.metric.coverage-4g' },
	{ id: 'ipv4-count', name: 'atlas.metric.ipv4-count' },
	{ id: 'ipv4-per-person', name: 'atlas.metric.ipv4' },
	{ id: 'working-time', name: 'atlas.metric.working-time' }
] as const satisfies readonly { id: string; name: UiKey; first?: true }[];
export type MetricId = (typeof METRICS)[number]['id'];

/** The layers of the atlas that a profile reads. */
export const PROFILE_LAYERS: readonly AtlasLayerId[] = [
	'adoption',
	'speed-fixed-download',
	'speed-mobile-download',
	'speed-fixed-upload',
	'speed-mobile-upload',
	'speed-fixed-latency',
	'speed-mobile-latency',
	'ipv6',
	'coverage-3g',
	'coverage-4g',
	'ipv4-per-person'
];

/**
 * One line of a profile. `value` is null where there is none: `missing` then says why, as a ui key
 * (no data, too few tests …). `when` is the year or the period of the value; `mark` a ui key that says
 * the value is of another kind than the others (Taiwan's survey).
 */
export interface Reading {
	metric: MetricId;
	value: number | null;
	/** A ui key with `{value}`, or one of the forms that `Formats` knows, chosen by the interface. */
	unit: 'people' | 'percent' | 'megabits' | 'milliseconds' | 'addresses' | 'per-person' | 'minutes';
	when: string | number | null;
	missing?: string;
	mark?: string;
	/** More about a working time: the gigabytes of the basket, and the years of prices and of wages. */
	detail?: { gigabytes: number; prices: string; wages: number };
}

const UNITS: Record<string, Reading['unit']> = {
	adoption: 'percent',
	'coverage-3g': 'percent',
	'coverage-4g': 'percent',
	ipv6: 'percent',
	'ipv4-per-person': 'per-person'
};
const unitOf = (id: string): Reading['unit'] =>
	UNITS[id.startsWith('adoption') ? 'adoption' : id] ??
	(id.endsWith('latency') ? 'milliseconds' : 'megabits');

/** What the layers and the profile say about one country, metric by metric. */
export function readCountry(
	key: string,
	layers: ReadonlyMap<AtlasLayerId, CountryLayer>,
	extra: Profile | null
): Reading[] {
	return METRICS.map(({ id }): Reading => {
		if (id === 'population') {
			const value = extra?.population.values[key] ?? null;
			return {
				metric: id,
				value,
				unit: 'people',
				when: extra?.population.year ?? null,
				...(value === null && { missing: 'atlas.none' })
			};
		}
		if (id === 'working-time') {
			const row = extra?.workingTime.values[key];
			return row
				? {
						metric: id,
						value: row.minutes,
						unit: 'minutes',
						when: row.prices,
						detail: { gigabytes: row.gigabytes, prices: row.prices, wages: row.wages }
					}
				: { metric: id, value: null, unit: 'minutes', when: null, missing: 'atlas.working.none' };
		}
		const layerId: AtlasLayerId = id === 'ipv4-count' ? 'ipv4-per-person' : id;
		const layer = layers.get(layerId);
		if (!layer) return { metric: id, value: null, unit: unitOf(id), when: null, missing: 'atlas.loading' };
		if (id === 'ipv4-count') {
			const value = layer.counts?.[key] ?? null;
			return {
				metric: id,
				value,
				unit: 'addresses',
				when: layer.period,
				...(value === null && { missing: 'atlas.none' })
			};
		}
		return readLayer(id, layer, key);
	});
}

/** What one layer of the atlas says about one country. A key that it does not know has no data. */
export function readLayer(metric: MetricId, layer: CountryLayer, key: string): Reading {
	const state = layer.states[key] ?? 'none';
	const value = state === 'measured' ? (layer.values[key] ?? null) : null;
	const mark = layer.marks?.[key];
	return {
		metric,
		value,
		unit: unitOf(metric),
		when: value === null ? null : (layer.years?.[key] ?? layer.period),
		...(value === null && {
			missing: layer.notes?.[key] ?? (state === 'few' ? layer.legend.few : layer.legend.none)
		}),
		...(mark && value !== null && { mark })
	};
}
