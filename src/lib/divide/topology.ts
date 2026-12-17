/**
 * The graph of autonomous systems of Scene 04 and of the topology explorer: its files and how they are
 * read. Made by `scripts/part-08/build_shape.py` from CAIDA's data of December 2026; method and limits in
 * research/part-08/as-topology.md.
 *
 * Four files, each fetched once and shared by the drawing and the explorer:
 * - `open`: AS15169, its 318 neighbours and the links among them that are drawn. Comes with the scene.
 * - `nodes`: every AS of the graph, its place in the layout and on the globe, and CAIDA's counts.
 * - `links`: the links that a picture draws (not CAIDA's whole list), by level of detail.
 * - `names`: AS names, for search and selection only.
 *
 * A network is known everywhere by its row: row 0 is AS15169, then its neighbours by customer cone, then
 * breadth-first. Revealing the first k rows is revealing the graph from Google outwards.
 */

/** Below `static/`. Give the address to the loaders through `asset` of `$app/paths`. */
export const TOPOLOGY_FILES = {
	open: 'data/divide/topology/as-open.bin',
	nodes: 'data/divide/topology/as-nodes.bin',
	links: 'data/divide/topology/as-links.bin',
	names: 'data/divide/topology/as-names.bin'
} as const;

/** Levels of detail of the links: 0 each AS to its largest provider, 1 other provider links, 2 peers. */
export const TIERS = [0, 1, 2] as const;
export type TierId = (typeof TIERS)[number];

/** How a neighbour stands to a network, as CAIDA infers it. */
export type Relation = 'provider' | 'customer' | 'peer';

export interface Opening {
	readonly snapshot: string;
	readonly count: number;
	readonly asn: Uint32Array<ArrayBuffer>;
	/** x, y, z in units of the layout, three per row. */
	readonly layout: Float32Array<ArrayBuffer>;
	/** Degrees of the representative anchor; NaN where there is none. */
	readonly lat: Float32Array<ArrayBuffer>;
	readonly lon: Float32Array<ArrayBuffer>;
	readonly cone: Uint32Array<ArrayBuffer>;
	readonly country: Uint8Array<ArrayBuffer>;
	readonly countries: readonly string[];
	/** Bit 0: one of the networks that Google names itself. */
	readonly flags: Uint8Array<ArrayBuffer>;
	/** The drawn links among these rows: earlier row, later row, tier, kind (see `Links`). */
	readonly from: Uint32Array<ArrayBuffer>;
	readonly to: Uint32Array<ArrayBuffer>;
	readonly tier: Uint8Array<ArrayBuffer>;
	readonly kind: Uint8Array<ArrayBuffer>;
	readonly names: readonly string[];
}

export interface Nodes {
	readonly snapshot: string;
	readonly citation: string;
	readonly count: number;
	readonly asn: Uint32Array<ArrayBuffer>;
	readonly layout: Float32Array<ArrayBuffer>;
	readonly lat: Float32Array<ArrayBuffer>;
	readonly lon: Float32Array<ArrayBuffer>;
	/** Links from AS15169 on the shortest observed path. */
	readonly hops: Uint8Array<ArrayBuffer>;
	/** Customer cone: networks that can be reached through customer links, the AS itself included. */
	readonly cone: Uint32Array<ArrayBuffer>;
	/** CAIDA's counts of the links of each inferred type; peers include `lg`, those seen only at exchanges. */
	readonly providers: Uint16Array<ArrayBuffer>;
	readonly customers: Uint16Array<ArrayBuffer>;
	readonly peers: Uint16Array<ArrayBuffer>;
	readonly lg: Uint16Array<ArrayBuffer>;
	readonly country: Uint8Array<ArrayBuffer>;
	readonly countries: readonly string[];
	readonly flags: Uint8Array<ArrayBuffer>;
}

/** The links of one tier, ordered by their later row. */
export interface TierLinks {
	readonly count: number;
	/** Earlier and later row of each link. */
	readonly lo: Uint32Array<ArrayBuffer>;
	readonly hi: Uint32Array<ArrayBuffer>;
	/** 0 peers, 1 the earlier row is the inferred provider of the later, 2 its inferred customer. */
	readonly kind: Uint8Array<ArrayBuffer>;
	/** Links whose later row is below `row`: `upTo[row]`. Revealing k rows draws the first `upTo[k]`. */
	readonly upTo: Uint32Array<ArrayBuffer>;
}

export interface Links {
	readonly tiers: readonly [TierLinks, TierLinks, TierLinks];
	readonly rule: string;
}

/** Nodes and links together: what the whole graph needs. */
export interface Topology {
	readonly nodes: Nodes;
	readonly links: Links;
}

// ── The container ───────────────────────────────────────────────────────────

interface Column {
	readonly at: number;
	readonly bytes?: number;
	readonly scale?: number;
	readonly offset?: number;
	readonly missing?: number;
	readonly length?: number;
}

/**
 * "HWAS", the length of the header (32 bits, low byte first), the header (JSON), the columns. A column of
 * numbers holds whole numbers of 1 to 4 bytes, the highest byte of all rows first, as in Part 07's
 * catalogue. Value = offset + scale × number; `missing` marks a row without a value (NaN).
 */
class Pack<H extends { columns: Record<string, Column> }> {
	readonly header: H;
	readonly #bytes: Uint8Array;
	readonly #start: number;

	constructor(buffer: ArrayBuffer) {
		this.#bytes = new Uint8Array(buffer);
		const text = new TextDecoder();
		if (text.decode(this.#bytes.subarray(0, 4)) !== 'HWAS') throw new Error('not a file of the AS graph');
		this.#start = 8 + new DataView(buffer).getUint32(4, true);
		this.header = JSON.parse(text.decode(this.#bytes.subarray(8, this.#start))) as H;
	}

	#column(name: string): Column {
		const column = this.header.columns[name];
		if (!column) throw new Error(`the file has no column ${name}`);
		return column;
	}

	/** Whole numbers as they are stored, before scale and offset. */
	raw(name: string, count: number): Float64Array {
		const { at, bytes = 1 } = this.#column(name);
		const out = new Float64Array(count);
		const data = this.#bytes;
		for (let b = 0; b < bytes; b++) {
			const plane = this.#start + at + b * count;
			for (let i = 0; i < count; i++) out[i] = out[i]! * 256 + data[plane + i]!;
		}
		return out;
	}

	numbers(name: string, count: number): Float64Array {
		const { scale = 1, offset = 0, missing } = this.#column(name);
		const out = this.raw(name, count);
		for (let i = 0; i < count; i++) out[i] = out[i] === missing ? NaN : offset + scale * out[i]!;
		return out;
	}

	texts(name: string): string[] {
		const { at, length = 0 } = this.#column(name);
		const start = this.#start + at;
		return new TextDecoder().decode(this.#bytes.subarray(start, start + length)).split('\n');
	}
}

interface Header {
	snapshot: string;
	citation: string;
	count: number;
	countries?: string[];
	links?: number;
	tiers?: Record<string, number>;
	rule?: string;
	columns: Record<string, Column>;
}

const u32 = (v: Float64Array) => Uint32Array.from(v);
const u16 = (v: Float64Array) => Uint16Array.from(v);
const u8 = (v: Float64Array) => Uint8Array.from(v);
const f32 = (v: Float64Array) => Float32Array.from(v);

function positions(pack: Pack<Header>, count: number): Float32Array<ArrayBuffer> {
	const [x, y, z] = (['x', 'y', 'z'] as const).map((axis) => pack.numbers(axis, count));
	const out = new Float32Array(count * 3);
	for (let i = 0; i < count; i++) {
		out[3 * i] = x![i]!;
		out[3 * i + 1] = y![i]!;
		out[3 * i + 2] = z![i]!;
	}
	return out;
}

export function readOpening(buffer: ArrayBuffer): Opening {
	const pack = new Pack<Header>(buffer);
	const { count, links = 0, countries = [], snapshot } = pack.header;
	return {
		snapshot,
		count,
		asn: u32(pack.numbers('asn', count)),
		layout: positions(pack, count),
		lat: f32(pack.numbers('lat', count)),
		lon: f32(pack.numbers('lon', count)),
		cone: u32(pack.numbers('cone', count)),
		country: u8(pack.numbers('country', count)),
		countries,
		flags: u8(pack.numbers('flags', count)),
		from: u32(pack.numbers('from', links)),
		to: u32(pack.numbers('to', links)),
		tier: u8(pack.numbers('tier', links)),
		kind: u8(pack.numbers('kind', links)),
		names: pack.texts('name')
	};
}

export function readNodes(buffer: ArrayBuffer): Nodes {
	const pack = new Pack<Header>(buffer);
	const { count, countries = [], snapshot, citation } = pack.header;
	return {
		snapshot,
		citation,
		count,
		asn: u32(pack.numbers('asn', count)),
		layout: positions(pack, count),
		lat: f32(pack.numbers('lat', count)),
		lon: f32(pack.numbers('lon', count)),
		hops: u8(pack.numbers('hops', count)),
		cone: u32(pack.numbers('cone', count)),
		providers: u16(pack.numbers('providers', count)),
		customers: u16(pack.numbers('customers', count)),
		peers: u16(pack.numbers('peers', count)),
		lg: u16(pack.numbers('lg', count)),
		country: u8(pack.numbers('country', count)),
		countries,
		flags: u8(pack.numbers('flags', count))
	};
}

export function readLinks(buffer: ArrayBuffer): Links {
	const pack = new Pack<Header>(buffer);
	const { count: rows, tiers = {}, rule = '' } = pack.header;
	const read = (tier: TierId): TierLinks => {
		const count = tiers[tier] ?? 0;
		const perRow = pack.raw(`count${tier}`, rows);
		const back = pack.raw(`back${tier}`, count);
		const kind = tier < 2 ? u8(pack.raw(`kind${tier}`, count)) : new Uint8Array(count);
		const lo = new Uint32Array(count);
		const hi = new Uint32Array(count);
		const upTo = new Uint32Array(rows + 1);
		let k = 0;
		for (let row = 0; row < rows; row++) {
			upTo[row] = k;
			for (let n = perRow[row]!; n > 0; n--, k++) {
				hi[k] = row;
				lo[k] = row - back[k]!;
			}
		}
		upTo[rows] = k;
		if (k !== count) throw new Error(`tier ${tier}: ${k} links instead of ${count}`);
		return { count, lo, hi, kind, upTo };
	};
	return { tiers: [read(0), read(1), read(2)], rule };
}

export const readNames = (buffer: ArrayBuffer): readonly string[] => new Pack<Header>(buffer).texts('name');

// ── Loading, once for all who need it ───────────────────────────────────────

async function fetchFile(url: string, signal?: AbortSignal): Promise<ArrayBuffer> {
	const response = await fetch(url, signal ? { signal } : {});
	if (!response.ok) throw new Error(`${url}: ${response.status}`);
	return response.arrayBuffer();
}

const pending = new Map<string, Promise<unknown>>();

/** One request per file however many ask; a failed one may be asked again. */
function once<T>(url: string, read: (buffer: ArrayBuffer) => T): Promise<T> {
	let promise = pending.get(url) as Promise<T> | undefined;
	if (!promise) {
		promise = fetchFile(url).then(read);
		promise.catch(() => pending.delete(url));
		pending.set(url, promise);
	}
	return promise;
}

/** What has arrived, for those who must answer at once (the pointer, the explorer). */
export const loaded: { opening: Opening | null; topology: Topology | null; names: readonly string[] | null } = {
	opening: null,
	topology: null,
	names: null
};

/** @param url the address of `TOPOLOGY_FILES.open` */
export const loadOpening = (url: string): Promise<Opening> =>
	once(url, readOpening).then((opening) => (loaded.opening = opening));

/** @param urls the addresses of `TOPOLOGY_FILES.nodes` and `.links` */
export const loadTopology = (nodes: string, links: string): Promise<Topology> =>
	Promise.all([once(nodes, readNodes), once(links, readLinks)]).then(([n, l]) => {
		if (l.tiers[0].upTo.length !== n.count + 1) throw new Error('the files of the graph do not match');
		return (loaded.topology ??= { nodes: n, links: l });
	});

/** @param url the address of `TOPOLOGY_FILES.names` */
export const loadNames = (url: string): Promise<readonly string[]> =>
	once(url, readNames).then((names) => (loaded.names = names));

// ── Who is linked to whom ───────────────────────────────────────────────────

/** Every drawn link from the side of each network: rows of the neighbours, relation, tier. */
export interface Adjacency {
	/** Neighbours of row r are `other[start[r]]` to `other[start[r + 1] − 1]`. */
	readonly start: Uint32Array<ArrayBuffer>;
	readonly other: Uint32Array<ArrayBuffer>;
	/** 0 peer, 1 provider, 2 customer: what the neighbour is to the network. */
	readonly relation: Uint8Array<ArrayBuffer>;
	readonly tier: Uint8Array<ArrayBuffer>;
}

export const RELATIONS: readonly Relation[] = ['peer', 'provider', 'customer'];

/** Built in one pass over the links when the explorer first needs it. */
export function adjacency({ nodes, links }: Topology): Adjacency {
	const rows = nodes.count;
	const start = new Uint32Array(rows + 1);
	for (const t of links.tiers)
		for (let k = 0; k < t.count; k++) {
			start[t.lo[k]! + 1]!++;
			start[t.hi[k]! + 1]!++;
		}
	for (let r = 0; r < rows; r++) start[r + 1]! += start[r]!;
	const total = start[rows]!;
	const fill = start.slice(0, rows);
	const other = new Uint32Array(total);
	const relation = new Uint8Array(total);
	const tier = new Uint8Array(total);
	links.tiers.forEach((t, level) => {
		for (let k = 0; k < t.count; k++) {
			const [lo, hi, kind] = [t.lo[k]!, t.hi[k]!, t.kind[k]!];
			// kind 1: lo provides for hi. Seen from lo, hi is a customer; seen from hi, lo is a provider.
			const a = fill[lo]!++;
			other[a] = hi;
			relation[a] = kind === 1 ? 2 : kind === 2 ? 1 : 0;
			tier[a] = level;
			const b = fill[hi]!++;
			other[b] = lo;
			relation[b] = kind === 1 ? 1 : kind === 2 ? 2 : 0;
			tier[b] = level;
		}
	});
	return { start, other, relation, tier };
}

const adjacencies = new WeakMap<Topology, Adjacency>();

/** The same `Adjacency` for everyone who asks about one topology. */
export function adjacencyOf(topology: Topology): Adjacency {
	let made = adjacencies.get(topology);
	if (!made) adjacencies.set(topology, (made = adjacency(topology)));
	return made;
}
