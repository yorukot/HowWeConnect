/**
 * The IPv4 space on a Hilbert curve of order 16: address number d, the address read as an unsigned 32-bit
 * integer, sits at `d2xy(65536, d)` of a 65,536 × 65,536 square. The classic iterative form (Warren,
 * "Hacker's Delight"; the article "Hilbert curve" of Wikipedia), as `scripts/part-08/prepare_ipv4.py`
 * defines it: 0.0.0.0 at (0, 0), 255.255.255.255 at (65535, 0), x to the right and y downwards.
 *
 * So no address has to be stored: every address and every prefix has its place by arithmetic. A /8 is a
 * square of 4,096 × 4,096, a /16 one of 256 × 256, a prefix of odd length a rectangle of 2 : 1.
 */

/** Number of positions along each side of the square. */
export const SIDE = 65536;

/** Place of position `d` on a curve that fills a square of `side` × `side` (a power of two). */
export function d2xy(side: number, d: number): [number, number] {
	let x = 0;
	let y = 0;
	let t = d;
	for (let s = 1; s < side; s *= 2) {
		const rx = 1 & (t / 2);
		const ry = 1 & (t ^ rx);
		if (ry === 0) {
			if (rx === 1) [x, y] = [s - 1 - x, s - 1 - y];
			[x, y] = [y, x];
		}
		x += s * rx;
		y += s * ry;
		t = Math.floor(t / 4);
	}
	return [x, y];
}

/** Position along the curve of the cell (x, y); the inverse of `d2xy`. */
export function xy2d(side: number, x: number, y: number): number {
	let d = 0;
	for (let s = side / 2; s >= 1; s /= 2) {
		const rx = (x & s) > 0 ? 1 : 0;
		const ry = (y & s) > 0 ? 1 : 0;
		d += s * s * ((3 * rx) ^ ry);
		if (ry === 0) {
			if (rx === 1) [x, y] = [side - 1 - x, side - 1 - y];
			[x, y] = [y, x];
		}
	}
	return d;
}

/** An address in dots as the unsigned integer that is its place on the curve. */
export function addressNumber(dotted: string): number {
	const parts = dotted.split('.').map(Number);
	if (parts.length !== 4 || parts.some((p) => !Number.isInteger(p) || p < 0 || p > 255))
		throw new Error(`not an IPv4 address: ${dotted}`);
	return parts.reduce((n, p) => n * 256 + p, 0);
}

export interface Prefix {
	/** First address, as a number. */
	start: number;
	/** Bits that are fixed. */
	length: number;
	/** Addresses in it. */
	size: number;
}

export function parsePrefix(text: string): Prefix {
	const [address = '', bits = ''] = text.split('/');
	const length = Number(bits);
	if (!Number.isInteger(length) || length < 0 || length > 32) throw new Error(`not a prefix: ${text}`);
	const start = addressNumber(address);
	const size = 2 ** (32 - length);
	if (start % size !== 0) throw new Error(`not aligned: ${text}`);
	return { start, length, size };
}

/** A rectangle of positions on the square, its corner and its size. */
export interface Rect {
	x: number;
	y: number;
	width: number;
	height: number;
}

/** Where a prefix lies on the square: a square for an even length, two of them side by side for an odd one. */
export function prefixRect({ start, length }: Prefix): Rect {
	if (length % 2 === 0) {
		const side = 2 ** ((32 - length) / 2);
		const [x, y] = d2xy(SIDE, start);
		return { x: x - (x % side), y: y - (y % side), width: side, height: side };
	}
	const half = 2 ** (31 - length);
	const a = prefixRect({ start, length: length + 1, size: half });
	const b = prefixRect({ start: start + half, length: length + 1, size: half });
	const x = Math.min(a.x, b.x);
	const y = Math.min(a.y, b.y);
	return {
		x,
		y,
		width: Math.max(a.x + a.width, b.x + b.width) - x,
		height: Math.max(a.y + a.height, b.y + b.height) - y
	};
}
