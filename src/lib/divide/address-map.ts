/**
 * The IPv4 space one /16 at a time: `static/data/divide/addresses/ipv4-map.bin`, made by
 * `scripts/part-08/build_addresses.py`. Sums only: for each of the 65,536 cells the category, registry and
 * country with most addresses in it, its registered addresses, and the shares of a few highlighted sets.
 * Where inside a cell those addresses lie is not in the file.
 */
import { d2xy } from './hilbert';

/** Below `static/`. Give the address to `loadAddressMap` through `asset` of `$app/paths`. */
export const ADDRESS_MAP_FILE = 'data/divide/addresses/ipv4-map.bin';

export const CELLS = 65536;
/** Cells along each side of the square: a /16 is one cell. */
export const CELL_SIDE = 256;

export type PlaneId =
	| 'category'
	| 'registry'
	| 'country'
	| 'registered'
	| 'free'
	| 'vn'
	| 'four'
	| 'us'
	| 'gb'
	| 'amazon'
	| 'dod';

export interface AddressMapHeader {
	format: 'HWA4';
	cells: number;
	date: string;
	categories: string[];
	groups: string[];
	registries: string[];
	countries: string[];
	planes: { id: PlaneId; type: 'u8' | 'u32'; meaning: string }[];
	/** The 256 /8s of IANA's table: who received each (reserved, legacy or a registry), and the month. */
	slash8: { kind: string[]; month: number[]; monthZero: string };
	sums: { categories: Record<string, number>; registered: number };
	sources: string[];
}

export interface AddressMap {
	header: AddressMapHeader;
	planes: Record<PlaneId, Uint8Array | Uint32Array>;
}

async function unpacked(response: Response): Promise<ArrayBuffer> {
	const bytes = new Uint8Array(await response.arrayBuffer());
	// A server may already have undone the gzip of the file.
	if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes.buffer;
	const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
	return new Response(stream).arrayBuffer();
}

export async function loadAddressMap(url: string, signal?: AbortSignal): Promise<AddressMap> {
	const response = await fetch(url, signal ? { signal } : {});
	if (!response.ok) throw new Error(`${url}: ${response.status}`);
	return readAddressMap(await unpacked(response));
}

/** Reads the file once its gzip is undone. */
export function readAddressMap(buffer: ArrayBuffer): AddressMap {
	const bytes = new Uint8Array(buffer);
	const text = new TextDecoder();
	if (text.decode(bytes.subarray(0, 4)) !== 'HWA4') throw new Error('not a map of addresses');
	const length = new DataView(buffer).getUint32(4, true);
	const header = JSON.parse(text.decode(bytes.subarray(8, 8 + length))) as AddressMapHeader;
	let at = 8 + length;
	const planes = {} as Record<PlaneId, Uint8Array | Uint32Array>;
	for (const { id, type } of header.planes) {
		const size = type === 'u32' ? 4 : 1;
		const slice = buffer.slice(at, at + header.cells * size);
		planes[id] = type === 'u32' ? new Uint32Array(slice) : new Uint8Array(slice);
		at += header.cells * size;
	}
	if (at !== bytes.length) throw new Error('the map of addresses is not complete');
	return { header, planes };
}

/** For each cell in address order, its place in a 256 × 256 picture, as `y * 256 + x`. */
export function cellPlaces(): Uint32Array {
	const places = new Uint32Array(CELLS);
	for (let i = 0; i < CELLS; i++) {
		const [x, y] = d2xy(CELL_SIDE, i);
		places[i] = y * CELL_SIDE + x;
	}
	return places;
}
