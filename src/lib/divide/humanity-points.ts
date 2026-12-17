/**
 * The people of the world as points, one for about 10,000 or about 100,000 people of one economy:
 * `static/data/divide/humanity-10k.bin` and `humanity-100k.bin`.
 *
 * Made by scripts/part-08/build_humanity.py from the points of scripts/part-08/prepare_population.py.
 * Every point belongs to one economy and has two fixed ranks. In a year it exists when its index within
 * its economy is below the number alive then, and it is online when its rank is below the share of its
 * economy. Which point is online is drawn, not observed: it says nothing about a place.
 * Method and limits: research/part-08/population.md.
 */
import { TIERS, type TierSpec } from '../engine/quality';

/** Below `static/`. Give the address to `loadHumanity` through `asset` of `$app/paths`. */
export const HUMANITY_FILES = {
	fine: 'data/divide/humanity-10k.bin',
	coarse: 'data/divide/humanity-100k.bin'
} as const;

/** High quality draws a point for about 10,000 people, the others one for about 100,000. */
export const fileFor = (spec: TierSpec): keyof typeof HUMANITY_FILES =>
	spec.triangles >= TIERS.high.triangles ? 'fine' : 'coarse';

/**
 * Codes of the source of a share in a year: published, interpolated between two published values,
 * calculated (2026, ITU's regional estimates shared out), the latest published value kept, missing, or a
 * national survey that is not ITU's indicator (Taiwan, kept out of every world or regional number).
 */
export type ShareFlag = 'p' | 'i' | 'c' | 'l' | 'm' | 's';

export interface HumanityEconomy {
	readonly iso3: string;
	/** Its points are `start` to `start + count - 1`, in the order in which they come into being. */
	readonly start: number;
	readonly count: number;
	readonly peoplePerPoint: number;
	/** Points that exist at each moment of the timeline. */
	readonly alive: readonly number[];
	/** Percent of the people online at each moment, or null where no value exists. */
	readonly share: readonly (number | null)[];
	/** One `ShareFlag` per moment. */
	readonly flag: string;
	/** Points beyond the reach of mobile broadband in 2026, a model for the drawing. */
	readonly beyond: number;
}

export interface HumanityMap {
	readonly count: number;
	/** People that a point stands for, about. */
	readonly each: number;
	readonly years: readonly number[];
	readonly economies: readonly HumanityEconomy[];
	/** Longitude and latitude of every point, each as a share of the full turn times 65,536. */
	readonly spots: Uint16Array<ArrayBuffer>;
	/** For every point its online rank times 65,536, and its economy plus 256 if it is beyond reach. */
	readonly ranks: Uint16Array<ArrayBuffer>;
	/** Index of every point within its economy. */
	readonly index: Float32Array<ArrayBuffer>;
}

interface Header {
	format: string;
	count: number;
	each: number;
	years: number[];
	economies: HumanityEconomy[];
}

/** Loads and unpacks the points. `url` is the address of one of `HUMANITY_FILES`. */
export async function loadHumanity(url: string, signal?: AbortSignal): Promise<HumanityMap> {
	const response = await fetch(url, signal ? { signal } : {});
	if (!response.ok || !response.body) throw new Error(`${url}: ${response.status}`);
	const plain = response.body.pipeThrough(new DecompressionStream('gzip'));
	return readHumanity(await new Response(plain).arrayBuffer());
}

/** Rank of a point among those of its economy, from 0 to 1, as the drawing compares it with a share. */
export const rankOf = (stored: number): number => (stored + 0.5) / 65536;

/**
 * "HWH1", the length of the header (32 bits, low byte first), the header (JSON), then seven planes:
 * high and low bytes of longitude, latitude and online rank, then 1 for a point beyond reach.
 */
export function readHumanity(buffer: ArrayBuffer): HumanityMap {
	const bytes = new Uint8Array(buffer);
	const text = new TextDecoder();
	if (text.decode(bytes.subarray(0, 4)) !== 'HWH1') throw new Error('not a map of humanity');
	const start = 8 + new DataView(buffer).getUint32(4, true);
	const { count, each, years, economies } = JSON.parse(text.decode(bytes.subarray(8, start))) as Header;
	if (bytes.length !== start + count * 7) throw new Error('the map of humanity is not complete');
	const plane = (k: number) => bytes.subarray(start + k * count, start + (k + 1) * count);
	const [lonHigh, lonLow, latHigh, latLow, rankHigh, rankLow, beyond] = [0, 1, 2, 3, 4, 5, 6].map(plane) as [
		Uint8Array,
		Uint8Array,
		Uint8Array,
		Uint8Array,
		Uint8Array,
		Uint8Array,
		Uint8Array
	];
	const spots = new Uint16Array(count * 2);
	const ranks = new Uint16Array(count * 2);
	const index = new Float32Array(count);
	for (let i = 0; i < count; i++) {
		spots[2 * i] = lonHigh[i]! * 256 + lonLow[i]!;
		spots[2 * i + 1] = latHigh[i]! * 256 + latLow[i]!;
		ranks[2 * i] = rankHigh[i]! * 256 + rankLow[i]!;
	}
	let total = 0;
	for (const [e, economy] of economies.entries()) {
		if (economy.start !== total)
			throw new Error('the economies of the map of humanity do not follow each other');
		for (let j = 0; j < economy.count; j++) {
			const i = economy.start + j;
			index[i] = j;
			ranks[2 * i + 1] = e + 256 * beyond[i]!;
		}
		total += economy.count;
	}
	if (total !== count) throw new Error('the map of humanity does not add up');
	return { count, each, years, economies, spots, ranks, index };
}

/** Share of the people of an economy online at a moment, from 0 to 1, or null if it is not known. */
export const shareAt = (economy: HumanityEconomy, moment: number): number | null => {
	const share = economy.share[moment];
	return share === null || share === undefined ? null : share / 100;
};

/**
 * What the drawing knows of an economy at a moment of the timeline, which may lie between two years:
 * the points that exist, the share online, how far that share is known (0 where it is missing, so that
 * its points are drawn as without data and never as offline), and all its points.
 */
export function rowAt(economy: HumanityEconomy, moment: number): [number, number, number, number] {
	const last = economy.alive.length - 1;
	const a = Math.max(0, Math.min(last, Math.floor(moment)));
	const b = Math.min(last, a + 1);
	const f = Math.max(0, Math.min(1, moment - a));
	const [sa, sb] = [shareAt(economy, a), shareAt(economy, b)];
	const mix = (x: number, y: number) => x + (y - x) * f;
	return [
		mix(economy.alive[a]!, economy.alive[b]!),
		sa === null ? (sb ?? 0) : sb === null ? sa : mix(sa, sb),
		mix(sa === null ? 0 : 1, sb === null ? 0 : 1),
		economy.count
	];
}
