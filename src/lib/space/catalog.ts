/**
 * The catalogue of satellites: two files, made by `scripts/part-07/`.
 *
 * `satellites.bin` holds the orbits, purposes and networks of all satellites and is enough to draw
 * them. `details.bin` holds names, numbers, operators, launches and the published elements, and is
 * loaded when somebody looks at a single satellite. Both list the satellites in the same order, and a
 * satellite is known by its place in that order (`index`) everywhere in the site.
 *
 * It is a snapshot. Positions are calculated from the elements of one day; `Sky.epoch` says of when.
 * How populations and classes are defined: research/part-07/satellite-catalog.md.
 */
import { EARTH_RADIUS } from '../physics/facts';
import { DEG } from '../world/math';
import { expand, STRIDE } from './interpolate';
import { GEO_RADIUS } from './orbit';
import { groundTrack, momentOf, type Moment, orbitRing, type Orbit, prepare } from './sgp4';

/** Below `static/`. Give the address to `loadSky` and `loadDetails` through `asset` of `$app/paths`. */
export const SKY_FILE = 'data/space/satellites.bin';
export const DETAILS_FILE = 'data/space/details.bin';

/** A satellite may have several; `broadband` is the part of `communications` that belongs to a network below. */
export const PURPOSES = [
	'navigation',
	'weather',
	'observation',
	'science',
	'communications',
	'broadband'
] as const;
export type PurposeId = (typeof PURPOSES)[number];

/** Networks for Internet access. `geo` is a selection of geostationary satellites and no single network. */
export const NETWORKS = ['starlink', 'oneweb', 'leo', 'qianfan', 'guowang', 'o3b', 'rassvet', 'geo'] as const;
export type NetworkId = (typeof NETWORKS)[number];

/** Groups that can be lit, as one bit each, in the order of `GROUPS` in state.ts. */
export const BITS = [
	...PURPOSES,
	'starlink',
	'oneweb',
	'leo',
	'qianfan',
	'guowang',
	/** Networks for Internet access without a bit of their own. */
	'others'
] as const;
export type BitId = (typeof BITS)[number];

export interface Sky {
	/** Says which snapshot this is; the details must carry the same. */
	readonly snapshot: string;
	/** Milliseconds since 1970 at which the time of the part, `t`, is 0. */
	readonly epoch: number;
	/** When the elements were downloaded. */
	readonly retrieved: string;
	readonly count: number;
	/** Seconds before and after the epoch within which positions are as good as `fit` says. */
	readonly window: number;
	/** Distance from SGP4 within the window, kilometres. */
	readonly fit: { readonly medianKm: number; readonly p99Km: number; readonly maxKm: number };
	/** For the shader and for `placeAt`: see `interpolate.ts`. The bits of a satellite are its eleventh number. */
	readonly elements: Float32Array<ArrayBuffer>;
	/** Bits of `BITS`. */
	readonly groups: Uint16Array<ArrayBuffer>;
	/** Place in `NETWORKS`, or −1. */
	readonly network: Int8Array<ArrayBuffer>;
	/** Place in `PURPOSES` of the first purpose (broadband before communications); −1 another purpose, −2 not known. */
	readonly main: Int8Array<ArrayBuffer>;
}

/** Loads the orbits. `url` is the address of `SKY_FILE`. */
export async function loadSky(url: string, signal?: AbortSignal): Promise<Sky> {
	return readSky(await fetchFile(url, signal));
}

/** Loads the details of the same snapshot. `url` is the address of `DETAILS_FILE`. */
export async function loadDetails(url: string, sky: Sky, signal?: AbortSignal): Promise<Details> {
	return readDetails(await fetchFile(url, signal), sky);
}

async function fetchFile(url: string, signal?: AbortSignal): Promise<ArrayBuffer> {
	const response = await fetch(url, signal ? { signal } : {});
	if (!response.ok) throw new Error(`${url}: ${response.status}`);
	return response.arrayBuffer();
}

// ── The file ────────────────────────────────────────────────────────────────

interface Column {
	readonly at: number;
	readonly bytes?: number;
	readonly scale?: number;
	readonly offset?: number;
	readonly length?: number;
}

/**
 * "HWCS", the length of the header (32 bits, low byte first), the header (JSON), and the columns.
 * A column of numbers holds whole numbers of 1 to 6 bytes: the highest byte of all satellites, then the
 * next one. That lies better with the compression of web servers. Value = offset + scale × number.
 */
class Reader<H extends { columns: Record<string, Column> }> {
	readonly header: H;
	readonly #bytes: Uint8Array;
	readonly #start: number;

	constructor(buffer: ArrayBuffer) {
		this.#bytes = new Uint8Array(buffer);
		const text = new TextDecoder();
		if (text.decode(this.#bytes.subarray(0, 4)) !== 'HWCS') throw new Error('not a catalogue of satellites');
		this.#start = 8 + new DataView(buffer).getUint32(4, true);
		this.header = JSON.parse(text.decode(this.#bytes.subarray(8, this.#start))) as H;
	}

	#column(name: string): Column {
		const column = this.header.columns[name];
		if (!column) throw new Error(`the catalogue has no column ${name}`);
		return column;
	}

	numbers(name: string, count: number): Float64Array {
		const { at, bytes = 1, scale = 1, offset = 0 } = this.#column(name);
		const out = new Float64Array(count);
		for (let b = 0; b < bytes; b++) {
			const plane = this.#start + at + b * count;
			for (let i = 0; i < count; i++) out[i] = out[i]! * 256 + this.#bytes[plane + i]!;
		}
		for (let i = 0; i < count; i++) out[i] = offset + scale * out[i]!;
		return out;
	}

	texts(name: string): string[] {
		const { at, length = 0 } = this.#column(name);
		const start = this.#start + at;
		return new TextDecoder().decode(this.#bytes.subarray(start, start + length)).split('\n');
	}
}

interface SkyHeader {
	snapshot: string;
	epoch: string;
	retrieved: string;
	count: number;
	window: number;
	fit: Sky['fit'];
	networks: string[];
	purposes: string[];
	mains: string[];
	columns: Record<string, Column>;
}

export function readSky(buffer: ArrayBuffer): Sky {
	const file = new Reader<SkyHeader>(buffer);
	const { header } = file;
	const n = header.count;
	const column = (name: string) => file.numbers(name, n);
	const [motion, eccentricity, inclination] = [
		column('motion'),
		column('eccentricity'),
		column('inclination')
	];
	const [node, perigee, anomaly, drag] = [
		column('node'),
		column('perigee'),
		column('anomaly'),
		column('drag')
	];
	const [networks, purposes, mains] = [column('network'), column('purposes'), column('main')];

	// Names in the file, so that a file and a site of different age do not mix things up silently.
	const own = header.networks.map((id) => (id ? NETWORKS.indexOf(id as NetworkId) : -1));
	const bits = header.purposes.map((id) => 1 << BITS.indexOf(id as BitId));
	const first = header.mains.map((id) => (id === 'unknown' ? -2 : PURPOSES.indexOf(id as PurposeId)));
	const networkBit = own.map((k) => {
		if (k < 0) return 0;
		const bit = BITS.indexOf(NETWORKS[k] as BitId);
		return 1 << (bit < 0 ? BITS.indexOf('others') : bit);
	});

	const elements = new Float32Array(n * STRIDE);
	const groups = new Uint16Array(n);
	const network = new Int8Array(n);
	const main = new Int8Array(n);
	for (let i = 0; i < n; i++) {
		const k = networks[i]!;
		let mask = networkBit[k]!;
		for (let b = 0; b < bits.length; b++) if ((purposes[i]! >> b) & 1) mask |= bits[b]!;
		groups[i] = mask;
		network[i] = own[k]!;
		main[i] = first[mains[i]!]!;
		expand(
			{
				motion: motion[i]!,
				eccentricity: eccentricity[i]!,
				inclination: inclination[i]!,
				node: node[i]!,
				perigee: perigee[i]!,
				anomaly: anomaly[i]!,
				drag: drag[i]!
			},
			mask,
			i,
			elements
		);
	}
	return {
		snapshot: header.snapshot,
		epoch: Date.parse(header.epoch),
		retrieved: header.retrieved,
		count: n,
		window: header.window,
		fit: header.fit,
		elements,
		groups,
		network,
		main
	};
}

/** How many satellites belong to a group. Say it with the population, `sky.count`, and the date. */
export function countOf(sky: Sky, id: BitId): number {
	const bit = 1 << BITS.indexOf(id);
	let n = 0;
	for (const mask of sky.groups) if (mask & bit) n++;
	return n;
}

// ── Single satellites ───────────────────────────────────────────────────────

/** Models that may stand for a satellite: `low` the flat one, 35 m across; `high` the one with reflectors, 40 m. */
export type ModelKind = 'low' | 'high';

/** O3b is left out: its satellites fly at 8,000 km, and their form is another one. */
const FLAT: readonly NetworkId[] = ['starlink', 'oneweb', 'leo', 'qianfan', 'guowang', 'rassvet'];
const LOW_ORBIT = EARTH_RADIUS + 2e6;
const COMMUNICATIONS = 1 << BITS.indexOf('communications');
/** How far an orbit may be from the geostationary one: metres, eccentricity, and the tilt that old ones drift to. */
const STATIONARY = { within: 4e5, eccentricity: 0.02, tilt: 16 * DEG } as const;

/**
 * The model that may stand for a satellite from close by, or null if it stays a point.
 *
 * No catalogue says what a satellite looks like, so a model stands for a kind and never for the one: the
 * flat one of "A satellite from close by" for networks for Internet access in low orbit, the invented one
 * of "Beyond the reach of cables" for communication satellites in the geostationary orbit. The column of
 * the satellite says that it is a general model. Stations, cameras and all others have none.
 */
export function modelFor(sky: Pick<Sky, 'elements' | 'groups' | 'network'>, index: number): ModelKind | null {
	const k = index * STRIDE;
	const [axis, eccentricity, tilt] = [sky.elements[k]!, sky.elements[k + 1]!, sky.elements[k + 2]!];
	const network = NETWORKS[sky.network[index]!];
	if (network && FLAT.includes(network) && axis < LOW_ORBIT) return 'low';
	return sky.groups[index]! & COMMUNICATIONS &&
		Math.abs(axis - GEO_RADIUS) < STATIONARY.within &&
		eccentricity < STATIONARY.eccentricity &&
		tilt < STATIONARY.tilt
		? 'high'
		: null;
}

/** What the catalogues say about one satellite. `null` is "not given" and must be shown as that or not at all. */
export interface Facts {
	readonly index: number;
	readonly name: string;
	/** Number in the catalogue of the US Space Force, often called NORAD number. May have six digits. */
	readonly id: number;
	/** International designator: year and number of the launch, piece. */
	readonly designator: string;
	/** Who operates or owns it, as GCAT names them. */
	readonly operator: string | null;
	readonly network: NetworkId | null;
	readonly purposes: readonly PurposeId[];
	/** Category in GCAT, such as "IMG" or "COM/TECH". */
	readonly category: string | null;
	/** Year, month and day, UTC: "2024-08-06". */
	readonly launched: string | null;
	/** When its orbit was measured: milliseconds since 1970. */
	readonly epoch: number;
	/** Minutes for one turn. */
	readonly period: number;
	/** Degrees against the equator. */
	readonly inclination: number;
	readonly eccentricity: number;
	/** The general model that stands for it from close by; null if it stays a point. */
	readonly model: ModelKind | null;
}

export interface Details {
	readonly count: number;
	facts(index: number): Facts;
	/** Its orbit, ready for the functions of `sgp4.ts`. */
	orbit(index: number): Orbit;
	/** Place, height and speed `t` seconds after the epoch of the catalogue; null when it has come down. */
	at(index: number, t: number): Moment | null;
	/** Latitude and longitude in pairs, from `from` to `to` seconds after the epoch. */
	track(index: number, from: number, to: number, points?: number): Float32Array<ArrayBuffer>;
	/** One turn as it stands in space at `t`, x y z in metres. */
	ring(index: number, t: number, points?: number): Float32Array<ArrayBuffer>;
	/** Satellites whose name, number or designator contains the text; exact and early matches first. */
	search(text: string, limit?: number): number[];
}

interface DetailsHeader {
	snapshot: string;
	owner: string[];
	category: string[];
	launchFrom: string;
	columns: Record<string, Column>;
}

const DAY = 86_400_000;

export function readDetails(buffer: ArrayBuffer, sky: Sky): Details {
	const file = new Reader<DetailsHeader>(buffer);
	const { header } = file;
	if (header.snapshot !== sky.snapshot) throw new Error('details of another snapshot');
	const n = sky.count;
	const column = (name: string) => file.numbers(name, n);
	const [ids, epochs, motions, eccentricities] = [
		column('id'),
		column('epoch'),
		column('meanMotion'),
		column('eccentricity')
	];
	const [inclinations, nodes, perigees, anomalies, drags] = [
		column('inclination'),
		column('raan'),
		column('perigee'),
		column('anomaly'),
		column('bstar')
	];
	const [launches, owners, categories] = [column('launch'), column('owner'), column('category')];
	const names = file.texts('name');
	const designators = file.texts('designator');
	if (names.length !== n || designators.length !== n) throw new Error('the list of names is incomplete');
	const launchFrom = Date.parse(header.launchFrom);

	const orbits = new Map<number, Orbit>();
	const orbit = (i: number): Orbit => {
		if (!(i >= 0 && i < n)) throw new Error(`no satellite ${i}`);
		let o = orbits.get(i);
		if (!o) {
			o = prepare({
				epoch: epochs[i]!,
				meanMotion: motions[i]!,
				eccentricity: eccentricities[i]!,
				inclination: inclinations[i]!,
				node: nodes[i]!,
				perigee: perigees[i]!,
				anomaly: anomalies[i]!,
				bstar: drags[i]!
			});
			if (orbits.size > 50) orbits.clear();
			orbits.set(i, o);
		}
		return o;
	};

	return {
		count: n,
		orbit,
		facts: (i) => {
			const o = orbit(i);
			const days = launches[i]!;
			const network = sky.network[i]!;
			return {
				index: i,
				name: names[i]!,
				id: ids[i]!,
				designator: designators[i]!,
				operator: header.owner[owners[i]!] || null,
				network: NETWORKS[network] ?? null,
				purposes: PURPOSES.filter((_, b) => (sky.groups[i]! >> b) & 1),
				category: header.category[categories[i]!] || null,
				launched: days ? new Date(launchFrom + days * DAY).toISOString().slice(0, 10) : null,
				epoch: epochs[i]!,
				period: o.period,
				inclination: inclinations[i]!,
				eccentricity: eccentricities[i]!,
				model: modelFor(sky, i)
			};
		},
		at: (i, t) => momentOf(orbit(i), sky.epoch + t * 1000),
		track: (i, from, to, points = 361) =>
			groundTrack(orbit(i), sky.epoch + from * 1000, sky.epoch + to * 1000, points),
		ring: (i, t, points = 361) => orbitRing(orbit(i), sky.epoch + t * 1000, points),
		search: (text, limit = 20) => {
			const wanted = text.trim().toUpperCase();
			if (!wanted) return [];
			const found: [rank: number, index: number][] = [];
			for (let i = 0; i < n; i++) {
				const number = String(ids[i]);
				const name = names[i]!.toUpperCase();
				const designator = designators[i]!;
				if (number === wanted || name === wanted || designator === wanted) found.push([0, i]);
				else if (name.startsWith(wanted)) found.push([1, i]);
				else if (name.includes(wanted) || designator.startsWith(wanted)) found.push([2, i]);
			}
			return found
				.sort((a, b) => a[0] - b[0] || names[a[1]]!.length - names[b[1]]!.length || ids[a[1]]! - ids[b[1]]!)
				.slice(0, limit)
				.map(([, i]) => i);
		}
	};
}
