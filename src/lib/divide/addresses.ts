/**
 * The IPv4 address space on a Hilbert curve, and the scale of IPv6. Scene 05.
 *
 * A state of Part 08: numbers with a resting value at which nothing of it is there. The steps say
 * what it is at each moment; `actors/divide-addresses.ts` draws it.
 *
 * The square of all 2³² addresses stands in space beside the Earth. Where it stands is part of the
 * state, so that the drawing needs to know nothing of the tour. Everything else is a weight between 0
 * and 1 of one way of colouring it, or a number of the picture (the month of IANA's table, the order of
 * the curve, the bits of IPv6).
 */
import data from '../data/divide-addresses.json';
import { blendPlain } from './blend';
import { parsePrefix, prefixRect, SIDE } from './hilbert';

export interface Addresses {
	/** 0 when nothing of it is there. */
	presence: number;
	/** The middle of the square, in metres from the middle of the Earth. */
	x: number;
	y: number;
	z: number;
	/** Its turn, as a quaternion: its first axis runs along the top edge, its third out of its face. */
	qx: number;
	qy: number;
	qz: number;
	qw: number;
	/** Length of its side in metres. */
	side: number;
	/** Share of all addresses laid along the curve, from 0.0.0.0 on. */
	fill: number;
	/** The curve itself, and its order: 1 has 4 cells, 4 has the 256 blocks /8. Between two orders it blends. */
	curve: number;
	order: number;
	/** Lines around the 256 blocks /8. */
	grid: number;
	/** Colours of what the addresses are for: public, private, multicast, reserved. */
	kinds: number;
	/** The blocks /8 in the colour of whoever IANA gave them to, up to `month` (months since January 1980). */
	past: number;
	month: number;
	/** Colours of the five registries, as they hold the space today. */
	registries: number;
	/** How far what is not picked out steps back. */
	dim: number;
	/** Picked out: the United States, its Department of Defense, Apple's block, Viet Nam, four populous economies, Amazon, the United Kingdom. */
	us: number;
	dod: number;
	apple: number;
	vn: number;
	four: number;
	amazon: number;
	gb: number;
	/** What the registries still have free, and the last five blocks /8 that IANA gave out. */
	free: number;
	last: number;
	/** The private ranges and the shared one of carrier-grade NAT. */
	private: number;
	/** Lines around smaller blocks, down to single addresses, where the camera comes close. */
	detail: number;
	/** The devices of one home network, made up for the picture. */
	home: number;
	/** IPv6: bits beyond the 32 of IPv4 along each side of the square. 0: the square is a /96; 8: a /80; 16: a /64; 48: all. */
	wider: number;
}

export const ADDRESSES_STILL: Addresses = {
	presence: 0,
	x: 0,
	y: 0,
	z: 0,
	qx: 0,
	qy: 0,
	qz: 0,
	qw: 1,
	side: 1,
	fill: 0,
	curve: 0,
	order: 1,
	grid: 0,
	kinds: 0,
	past: 0,
	month: 0,
	registries: 0,
	dim: 0,
	us: 0,
	dod: 0,
	apple: 0,
	vn: 0,
	four: 0,
	amazon: 0,
	gb: 0,
	free: 0,
	last: 0,
	private: 0,
	detail: 0,
	home: 0,
	wider: 0
};

/**
 * One home network, made up for the picture: the block that many home routers use, and the router and
 * three devices in it.
 */
export const HOME_NETWORK = {
	prefix: '192.168.1.0/24',
	devices: ['192.168.1.1', '192.168.1.20', '192.168.1.21', '192.168.1.22']
} as const;

/** A part of the square, in shares of its side from its top left corner. */
export interface Area {
	x: number;
	y: number;
	width: number;
	height: number;
}

/** Apple's block 17.0.0.0/8 on the square. */
export const APPLE_AREA: Area = (() => {
	const { x, y, width, height } = prefixRect(parsePrefix(data.apple.block));
	return { x: x / SIDE, y: y / SIDE, width: width / SIDE, height: height / SIDE };
})();

/**
 * The scattered blocks of Viet Nam, or of the four economies, gathered into one square of as many
 * addresses, beside Apple's block with their top edges level. Where it stands means nothing; its size does.
 */
export function gathered(addresses: number): Area {
	const side = Math.sqrt(addresses) / SIDE;
	return { x: APPLE_AREA.x + APPLE_AREA.width * 1.25, y: APPLE_AREA.y, width: side, height: side };
}
export const GATHERED = { vn: gathered(data.vietnam.registered), four: gathered(data.four.registered) } as const;

/** Where the square stands is not blended: it stands where it is, in whichever of both states it is there. */
const PLACE = ['x', 'y', 'z', 'qx', 'qy', 'qz', 'qw', 'side'] as const;

export function blendAddresses(a: Addresses, b: Addresses, t: number, out: Addresses): Addresses {
	blendPlain(a, b, t, out);
	const there = b.presence > 0 || a.presence <= 0 ? b : a;
	for (const key of PLACE) out[key] = there[key];
	return out;
}
