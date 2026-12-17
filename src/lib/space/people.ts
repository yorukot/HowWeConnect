/**
 * The people of the world as points, one for every million: `static/data/space/people.bin`.
 *
 * Made by scripts/data/build_people.py: every country has a point for each of its millions, and they
 * stand at its settlements. How many of them are offline is known for an economy and for a
 * region of the ITU, never for a place: which points of an economy are offline is drawn by lot.
 * Method and limits: research/part-07/people.md.
 */
import { DEG } from '../world/math';

/** Below `static/`. Give the address to `loadPeople` through `asset` of `$app/paths`. */
export const PEOPLE_FILE = 'data/space/people.bin';

export interface PeopleMap {
	readonly count: number;
	/** People that one point stands for. */
	readonly each: number;
	readonly online: number;
	readonly offline: number;
	/** Regions of the ITU; the last one holds the economies that belong to none. */
	readonly regions: readonly string[];
	/** Place in `regions` of every point. */
	readonly region: Uint8Array<ArrayBuffer>;
	/**
	 * Four numbers for every point: the unit vector from the middle of the Earth in the axes of the
	 * engine, and 1 for a point that is offline, 0 for one that is online. The offline ones come last,
	 * so that they are drawn over the others.
	 */
	readonly points: Float32Array<ArrayBuffer>;
}

interface Header {
	count: number;
	each: number;
	online: number;
	offline: number;
	regions: string[];
}

/** Loads the points. `url` is the address of `PEOPLE_FILE`. */
export async function loadPeople(url: string, signal?: AbortSignal): Promise<PeopleMap> {
	const response = await fetch(url, signal ? { signal } : {});
	if (!response.ok) throw new Error(`${url}: ${response.status}`);
	return readPeople(await response.arrayBuffer());
}

/**
 * "HWCP", the length of the header (32 bits, low byte first), the header (JSON), then for all points the
 * high and low bytes of the longitude, those of the latitude, and the traits: bit 0 offline, then the region.
 */
export function readPeople(buffer: ArrayBuffer): PeopleMap {
	const bytes = new Uint8Array(buffer);
	const text = new TextDecoder();
	if (text.decode(bytes.subarray(0, 4)) !== 'HWCP') throw new Error('not a map of people');
	const start = 8 + new DataView(buffer).getUint32(4, true);
	const { count, each, online, offline, regions } = JSON.parse(
		text.decode(bytes.subarray(8, start))
	) as Header;
	if (bytes.length !== start + count * 5) throw new Error('the map of people is not complete');
	const word = (plane: number, i: number) =>
		(bytes[start + plane * count + i]! * 256 + bytes[start + (plane + 1) * count + i]!) / 65536;

	const points = new Float32Array(count * 4);
	const region = new Uint8Array(count);
	const next = [0, online];
	for (let i = 0; i < count; i++) {
		const trait = bytes[start + 4 * count + i]!;
		const k = next[trait & 1]!++;
		const lon = (word(0, i) * 360 - 180) * DEG;
		const lat = (word(2, i) * 180 - 90) * DEG;
		// The axes of `geoToUnit`: y to the north, x to the meridian of Greenwich.
		points[k * 4] = Math.cos(lat) * Math.cos(lon);
		points[k * 4 + 1] = Math.sin(lat);
		points[k * 4 + 2] = -Math.cos(lat) * Math.sin(lon);
		points[k * 4 + 3] = trait & 1;
		region[k] = trait >> 1;
	}
	if (next[0] !== online || next[1] !== count || online + offline !== count)
		throw new Error('the map of people does not add up');
	return { count, each, online, offline, regions, region, points };
}
