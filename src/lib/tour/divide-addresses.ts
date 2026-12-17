/**
 * Scene 05, "4,294,967,296": its steps.
 *
 * From the Earth the camera moves aside to a square that stands in space beside it: all 2³² IPv4
 * addresses on a Hilbert curve (`divide/hilbert.ts`), one position for each. The square fills along the
 * curve; then it shows what the addresses are for, how IANA gave them out, who holds them now and how
 * unevenly, what is left, and how homes share one address. Then the square itself becomes one small
 * block of IPv6, and the camera goes back to the Earth, where IPv6 is measured country by country, and
 * comes to rest where the scene began (`hub`).
 *
 * Numbers come from `data/divide-addresses.json` (made by `scripts/part-08/build_addresses.py`), the
 * drawing from `actors/divide-addresses.ts`. The camera never turns: the square faces the way the
 * Earth is seen at `hub`, and every move is a slide and a zoom.
 */
import { Quaternion, Vector3 } from 'three';
import data from '../data/divide-addresses.json';
import { ADDRESSES_STILL, type Addresses, type Area, GATHERED, HOME_NETWORK } from '../divide/addresses';
import { type Atlas, type AtlasLayerId, ATLAS_STILL } from '../divide/atlas';
import { addressNumber, d2xy, parsePrefix, prefixRect, SIDE } from '../divide/hilbert';
import { DIVIDE_STILL } from '../divide/state';
import type { UiKey } from '../i18n/types';
import { EARTH_RADIUS } from '../physics/facts';
import { lerp, smoothstep } from '../world/math';
import { distToFitHeight, type Pose } from '../world/pose';
import { hub } from './divide-common';
import type { Figure, Measures } from './figures';
import { type Frame, makeFrame } from './frame';
import { down, ramp, span, travel, up } from './space-poses';
import type { Mark, Step } from './step';

type Moment = ReturnType<Step['compose']>;

// ── Where the square stands ─────────────────────────────────────────────────

/** Length of a side of the square, and how far beside the middle of the Earth its middle is. */
const SIDE_M = 1.6 * EARTH_RADIUS;
// Far enough that the Earth stays out of the window while the square is on show, even in a wide one.
const ASIDE = 5 * EARTH_RADIUS;

interface Placement {
	centre: Vector3;
	quat: Quaternion;
	right: Vector3;
	up: Vector3;
}
let placed: Placement | null = null;
/**
 * The square faces the camera of `hub` and stands to its right, at the distance of the Earth. Worked out
 * when first needed: `hub` is the end of another part. Its turn does not depend on the shape of the window.
 */
function placement(): Placement {
	if (placed) return placed;
	const quat = hub(makeFrame(1440, 900)).pose.quat.clone();
	const right = new Vector3(1, 0, 0).applyQuaternion(quat);
	const up = new Vector3(0, 1, 0).applyQuaternion(quat);
	return (placed = { centre: right.clone().multiplyScalar(ASIDE), quat, right, up });
}

/** A point of the square: u from its left edge to its right, v from its top down, both from 0 to 1. */
export function onSquare(u: number, v: number, out = new Vector3()): Vector3 {
	const { centre, right, up } = placement();
	return out
		.copy(centre)
		.addScaledVector(right, (u - 0.5) * SIDE_M)
		.addScaledVector(up, (0.5 - v) * SIDE_M);
}

/** The same point as a place for a name: above the Earth at some latitude and longitude. */
function named(u: number, v: number): { lat: number; lon: number; up: number } {
	const p = onSquare(u, v);
	const r = p.length();
	return {
		lat: (Math.asin(p.y / r) * 180) / Math.PI,
		lon: (Math.atan2(-p.z, p.x) * 180) / Math.PI,
		up: r - EARTH_RADIUS
	};
}

/** Middle of an address block on the square, in shares of its side. */
function middleOf(prefix: string): [number, number] {
	const { x, y, width, height } = prefixRect(parsePrefix(prefix));
	return [(x + width / 2) / SIDE, (y + height / 2) / SIDE];
}
/** Middle of a part of the square. */
const middleOfArea = ({ x, y, width, height }: Area): [number, number] => [x + width / 2, y + height / 2];
/** Middle of the block /8 number n. */
const middleOf8 = (n: number) => middleOf(`${n}.0.0.0/8`);
/** Middle of one address. */
function middleOfAddress(dotted: string): [number, number] {
	const [x, y] = d2xy(SIDE, addressNumber(dotted));
	return [(x + 0.5) / SIDE, (y + 0.5) / SIDE];
}

/** The state with the square in its place and nothing else. */
function square(more: Partial<Addresses>): Addresses {
	const { centre, quat } = placement();
	return {
		...ADDRESSES_STILL,
		x: centre.x,
		y: centre.y,
		z: centre.z,
		qx: quat.x,
		qy: quat.y,
		qz: quat.z,
		qw: quat.w,
		side: SIDE_M,
		month: LAST_MONTH,
		...more
	};
}

// ── Cameras ─────────────────────────────────────────────────────────────────

/** Where the square goes in the window: its size as a share of the height, and its middle. */
function box(frame: Frame): { size: number; x: number; y: number } {
	const { width, height } = frame;
	if (frame.portrait) {
		// Below the sentences and the numbers, and above the buttons of the tour, with room under it for a
		// name that hangs from its bottom row. A wider window, such as a tablet's, has shorter paragraphs and
		// its numbers side by side: the square may grow.
		const wide = Math.min(Math.max((width / height - 0.46) / 0.29, 0), 1);
		const size = Math.min(0.86 * width, (0.32 + 0.09 * wide) * height) / height;
		return { size, x: 0.5, y: 1 - (110 + 4 * wide) / height - size / 2 };
	}
	// A phone on its side: between the line at the top and the strip of progress above the buttons.
	if (frame.short) {
		const size = Math.min(0.52 * width, 0.68 * height) / height;
		return { size, x: 0.685, y: 0.465 };
	}
	const size = Math.min(0.52 * width, 0.76 * height) / height;
	return { size, x: 0.685, y: 0.47 };
}

/**
 * The camera on the square, face on: the point (u, v) in the middle of the place for the square, with a
 * part of the square of `span` (1 the whole) as large as the square is there.
 */
export function squarePose(frame: Frame, u = 0.5, v = 0.5, span = 1): Pose {
	const { size, x, y } = box(frame);
	return {
		focus: onSquare(u, v),
		dist: distToFitHeight(span * SIDE_M, size),
		quat: placement().quat.clone(),
		shiftX: x - 0.5,
		shiftY: 0.5 - y
	};
}

/** The scene starts and ends at the picture between scenes, whatever that shows. */
const between = (frame: Frame): Moment => hub(frame);

/** The picture between scenes, with this state of the square. */
function withSquare(frame: Frame, pose: Pose, addresses: Addresses, base = between(frame)): Moment {
	return {
		...base,
		pose,
		divide: { ...(base.divide ?? DIVIDE_STILL), addresses }
	};
}

// ── Numbers ─────────────────────────────────────────────────────────────────

const key = (id: string) => id as UiKey;
const counted = (label: string, value: number, more: Partial<Figure> = {}): Figure => ({
	label: key(`addresses.figure.${label}`),
	value,
	unit: 'count',
	...more
});
const percent = (label: string, value: number, digits: number): Figure => ({
	label: key(`addresses.figure.${label}`),
	value,
	unit: 'percent',
	digits
});
const figures = (...list: readonly Figure[]): Measures => ({ figures: list });

/** Months since January 1980 in which IANA gave out each of the blocks /8 that it gave out. */
const GIVEN = data.history.months;
const givenBy = (month: number) => GIVEN.filter((m) => m <= month + 1e-9).length;
/** The history begins a month before the first of them and ends with the last. */
const FIRST_MONTH = GIVEN[0]! - 1;
const LAST_MONTH = GIVEN.at(-1)!;

const { anchors } = data;

// ── 1: the number ───────────────────────────────────────────────────────────

const ONE = {
	/** The camera has arrived at the square. */
	arrive: 5.2,
	fill: [4.4, 10.6],
	number: 10.8,
	finished: 13.6,
	/** The curve: from order 1 to order 4, then the lines around the blocks /8. */
	curve: [14.4, 18.4],
	grid: [18, 19.6],
	end: 22.8
} as const;
const fillAt = (t: number) => smoothstep(ONE.fill[0], ONE.fill[1], t);

const ipv4: Step = {
	id: 'ipv4',
	chapter: 'networks',
	topic: 'divide-addresses',
	packs: ['space', 'cables', 'divide-humanity', 'divide-addresses'],
	enter: 0.4,
	duration: ONE.end,
	hold: 3,
	stops: [ONE.finished, ONE.end],
	cues: [
		{ id: 'addresses.need', from: 0.8, to: ONE.curve[0] },
		{ id: 'addresses.count', from: ONE.number, to: ONE.curve[0] },
		{ id: 'addresses.exist', from: ONE.number + 0.2, to: ONE.curve[0] },
		{ id: 'addresses.curve', from: ONE.curve[0] + 0.2 }
	],
	marks: [
		{ id: 'addresses-first', at: named(...middleOfAddress('0.0.0.0')), from: ONE.curve[0] + 1, to: ONE.end + 9 },
		{ id: 'addresses-last', at: named(...middleOfAddress('255.255.255.255')), from: ONE.curve[0] + 1, to: ONE.end + 9 }
	],
	subject: (t) => (t < 2.6 ? 'earth' : 'craft'),
	measures(t) {
		if (t < ONE.fill[0] + 0.2 || t > ONE.number) return {};
		return figures(counted('placed', Math.round(fillAt(t) * data.total.value)));
	},
	compose(t, frame) {
		if (t <= 0) return between(frame);
		const pose = travel(between(frame).pose, squarePose(frame), t / ONE.arrive);
		const order = lerp(1, 4, ramp(t, ONE.curve[0] + 0.4, ONE.curve[1]));
		return withSquare(
			frame,
			pose,
			square({
				presence: up(t, 1, 4.2),
				month: FIRST_MONTH,
				fill: fillAt(t),
				curve: up(t, ONE.curve[0], ONE.curve[0] + 0.6) * lerp(1, 0.45, up(t, ...ONE.grid)),
				order,
				grid: up(t, ...ONE.grid)
			})
		);
	}
};

// ── 2: not all of them are for public use ───────────────────────────────────

const KINDS = { colour: [0.4, 3], told: 2.6, end: 8.8 } as const;
const endOfOne = (t = 1) => square({ presence: 1, fill: 1, curve: 0.45 * t, order: 4, grid: 1 });

/** Names of what the addresses are for, each in the middle of its block. */
const kindNames: Mark[] = (
	[
		['addresses-public', '128.0.0.0/4'],
		['addresses-multicast', '224.0.0.0/4'],
		['addresses-future', '240.0.0.0/4'],
		['addresses-private', '10.0.0.0/8'],
		['addresses-loopback', '127.0.0.0/8'],
		['addresses-this', '0.0.0.0/8'],
		['addresses-shared', '100.64.0.0/10']
	] as const
).map(([id, prefix], i) => ({
	id,
	at: named(...middleOf(prefix)),
	from: KINDS.told + 0.2 + 0.15 * i,
	to: KINDS.end + 9,
	...(i < 3 ? { flat: 'plain' as const } : {}),
	...(i >= 5 ? { on: 'wide' as const } : {})
}));

const reserved: Step = {
	id: 'reserved',
	chapter: 'networks',
	topic: 'divide-addresses-kinds',
	packs: ['space', 'cables', 'divide-humanity', 'divide-addresses'],
	enter: 0.4,
	duration: KINDS.end,
	hold: 3,
	stops: [KINDS.end],
	cues: [
		{ id: 'addresses.public', from: 0.4 },
		{ id: 'addresses.reserved', from: KINDS.told }
	],
	marks: kindNames,
	subject: () => 'craft',
	measures(t) {
		if (t < KINDS.told + 0.2) return {};
		return figures(
			counted('not-public', data.notPublic.value),
			percent('not-public-share', (100 * data.notPublic.value) / data.total.value, 1)
		);
	},
	compose: (t, frame) =>
		withSquare(
			frame,
			squarePose(frame),
			square({ ...endOfOne(down(t, 0.2, 1.6)), month: FIRST_MONTH, kinds: up(t, ...KINDS.colour) })
		)
};

// ── 3: who IANA gave them to, and who holds them ───────────────────────────

const HISTORY = { colour: [0.2, 1.4], months: [1.2, 11.4], finished: 12.4, now: [13, 15.6], end: 20 } as const;
const monthAt = (t: number) => lerp(FIRST_MONTH, LAST_MONTH, ramp(t, ...HISTORY.months));

const REGISTRIES = ['arin', 'ripencc', 'apnic', 'lacnic', 'afrinic'] as const;
/**
 * The registries that hold the most and the least, as numbers. All five do not fit beside the square on a
 * phone on its side; the notes list them all.
 */
const EXTREMES = [...REGISTRIES]
	.sort((a, b) => data.registries[b].value - data.registries[a].value)
	.filter((_, i, all) => i === 0 || i === all.length - 1);
/** A block /8 that IANA gave to a single organisation, among others like it. */
const LEGACY_BLOCK = 156;
const registryNames: Mark[] = [
	...REGISTRIES.map((id, i) => ({
		id: `addresses-${id}`,
		at: named(...middleOf8(anchors[id])),
		from: HISTORY.months[1] - 0.6 + 0.15 * i,
		to: HISTORY.end + 9
	})),
	{
		id: 'addresses-legacy',
		at: named(...middleOf8(LEGACY_BLOCK)),
		flat: 'plain' as const,
		from: HISTORY.months[1] - 0.2,
		to: HISTORY.now[0] + 0.4
	}
];

const registries: Step = {
	id: 'registries',
	chapter: 'networks',
	topic: 'divide-addresses-history',
	packs: ['space', 'cables', 'divide-humanity', 'divide-addresses'],
	enter: 0.4,
	duration: HISTORY.end,
	hold: 3,
	stops: [HISTORY.finished, HISTORY.end],
	cues: [
		{ id: 'addresses.history', from: 0.6, to: HISTORY.now[0] },
		{ id: 'addresses.registries', from: HISTORY.now[0] + 0.6 }
	],
	marks: registryNames,
	subject: () => 'craft',
	measures(t) {
		if (t < HISTORY.months[0]) return {};
		if (t < HISTORY.now[0] + 0.6) return figures(counted('given', givenBy(monthAt(t))));
		return figures(...EXTREMES.map((id) => counted(`registry-${id}`, data.registries[id].value)));
	},
	compose(t, frame) {
		const now = up(t, ...HISTORY.now);
		return withSquare(
			frame,
			squarePose(frame),
			square({
				...endOfOne(0),
				kinds: down(t, ...HISTORY.colour),
				past: up(t, ...HISTORY.colour) * (1 - now),
				month: monthAt(t),
				registries: now
			})
		);
	}
};

// ── 4: an uneven distribution ───────────────────────────────────────────────

const UNEVEN = { us: [0.4, 2.4], usFinished: 8.4, dod: [9, 11], end: 16.8 } as const;
const fromRegistries = (t: number) => down(t, 0.2, 1.4);

const uneven: Step = {
	id: 'uneven',
	chapter: 'networks',
	topic: 'divide-addresses-uneven',
	packs: ['space', 'cables', 'divide-humanity', 'divide-addresses'],
	enter: 0.4,
	duration: UNEVEN.end,
	hold: 3,
	stops: [UNEVEN.usFinished, UNEVEN.end],
	cues: [
		{ id: 'addresses.uneven', from: 0.4 },
		{ id: 'addresses.us', from: 1.8, to: UNEVEN.dod[0] + 0.4 },
		{ id: 'addresses.dod', from: UNEVEN.dod[0] + 0.4 }
	],
	marks: [
		// The United States begin at the top edge, where the sentences may leave no room: its name hangs.
		{
			id: 'addresses-us',
			at: named(...middleOf8(anchors.us)),
			side: 'below' as const,
			from: 2,
			to: UNEVEN.end + 9
		},
		{ id: 'addresses-dod', at: named(...middleOf8(anchors.dod)), from: UNEVEN.dod[0] + 1, to: UNEVEN.end + 9 }
	],
	subject: () => 'craft',
	measures(t) {
		if (t < 1.8) return {};
		const us = counted('us', data.us.registered);
		if (t > UNEVEN.dod[0] + 0.6) return figures(us, counted('dod', data.dod.registered));
		return figures(us, percent('us-share', 100 * data.usShare.value, 1));
	},
	compose(t, frame) {
		const k = up(t, ...UNEVEN.us);
		return withSquare(
			frame,
			squarePose(frame),
			square({
				...endOfOne(0),
				registries: fromRegistries(t),
				dim: k,
				us: k,
				dod: up(t, ...UNEVEN.dod)
			})
		);
	}
};

// ── 5: one company and whole countries ──────────────────────────────────────

const HOLDERS = {
	apple: [0.8, 2.2],
	vn: [2, 3.6],
	appleFinished: 9,
	four: [9.6, 11.2],
	fourFinished: 15.4,
	amazon: [16, 17.6],
	gb: [17, 18.6],
	end: 22.2
} as const;

const holders: Step = {
	id: 'holders',
	chapter: 'networks',
	topic: 'divide-addresses-holders',
	packs: ['space', 'cables', 'divide-humanity', 'divide-addresses'],
	enter: 0.4,
	duration: HOLDERS.end,
	hold: 3,
	stops: [HOLDERS.appleFinished, HOLDERS.fourFinished, HOLDERS.end],
	cues: [
		{ id: 'addresses.question', from: 0.4, to: HOLDERS.amazon[0] },
		{ id: 'addresses.apple', from: 2.4, to: HOLDERS.four[0] },
		{ id: 'addresses.four', from: HOLDERS.four[0] + 0.6, to: HOLDERS.amazon[0] },
		{ id: 'addresses.amazon', from: HOLDERS.amazon[0] + 0.8 }
	],
	marks: [
		{
			id: 'addresses-apple',
			at: named(...middleOf(data.apple.block)),
			from: HOLDERS.apple[0] + 0.6,
			to: HOLDERS.amazon[0]
		},
		{ id: 'addresses-vn', at: named(...middleOfArea(GATHERED.vn)), from: HOLDERS.vn[0] + 0.6, to: HOLDERS.four[0] },
		{
			id: 'addresses-four',
			at: named(...middleOfArea(GATHERED.four)),
			from: HOLDERS.four[0] + 0.6,
			to: HOLDERS.amazon[0]
		},
		{
			id: 'addresses-amazon',
			at: named(...middleOf8(anchors.amazon)),
			from: HOLDERS.amazon[0] + 0.8,
			to: HOLDERS.end + 9
		},
		{ id: 'addresses-gb', at: named(...middleOf8(anchors.gb)), from: HOLDERS.gb[0] + 0.8, to: HOLDERS.end + 9 }
	],
	subject: () => 'craft',
	measures(t) {
		const apple = counted('apple', data.apple.registered);
		if (t < HOLDERS.apple[1]) return {};
		if (t < HOLDERS.four[0] + 0.4) return figures(apple, counted('vn', data.vietnam.registered));
		if (t < HOLDERS.amazon[0] + 0.4) return figures(apple, counted('four', data.four.registered));
		return figures(
			counted('amazon', data.amazon.registered, { atLeast: data.amazon.atLeast }),
			counted('gb', data.uk.registered)
		);
	},
	compose(t, frame) {
		const before = down(t, 0.2, 1.4);
		const leave = down(t, HOLDERS.amazon[0] - 0.4, HOLDERS.amazon[0] + 0.8);
		return withSquare(
			frame,
			squarePose(frame),
			square({
				...endOfOne(0),
				dim: 1,
				us: before,
				dod: before,
				apple: up(t, ...HOLDERS.apple) * leave,
				vn: span(t, ...HOLDERS.vn, HOLDERS.four[0] - 0.2, HOLDERS.four[0] + 0.8),
				four: up(t, ...HOLDERS.four) * leave,
				amazon: up(t, ...HOLDERS.amazon),
				gb: up(t, ...HOLDERS.gb)
			})
		);
	}
};

// ── 6: running out, and sharing ─────────────────────────────────────────────

const OUT = {
	free: [0.8, 2.4],
	freeFinished: 9.4,
	private: [9.8, 11],
	zoom: [11.2, 16],
	detail: [13.2, 15.2],
	home: [15.4, 16.4],
	end: 23.4
} as const;
const HOME_SPAN = 16 / SIDE / 0.62;
/** The remark on the home network stands over the middle of its top edge, on the paper, not on its addresses. */
function aboveHome(): [number, number] {
	const [u, v] = middleOf(HOME_NETWORK.prefix);
	return [u, v - (8 + 2.4) / SIDE];
}
const homePose = (frame: Frame) => squarePose(frame, ...middleOf(HOME_NETWORK.prefix), HOME_SPAN);

const exhaustion: Step = {
	id: 'exhaustion',
	chapter: 'networks',
	topic: 'divide-addresses-exhaustion',
	packs: ['space', 'cables', 'divide-humanity', 'divide-addresses'],
	enter: 0.4,
	duration: OUT.end,
	hold: 3,
	stops: [OUT.freeFinished, OUT.end],
	cues: [
		{ id: 'addresses.out', from: 0.4, to: OUT.private[0] },
		{ id: 'addresses.pools', from: 2, to: OUT.private[0] },
		{ id: 'addresses.sharing', from: OUT.private[0] + 0.2 },
		{ id: 'addresses.nat', from: OUT.home[0] }
	],
	marks: [
		...REGISTRIES.flatMap((id): Mark[] => {
			const mark: Mark = {
				id: `addresses-out-${id}`,
				at: named(...middleOf8(data.lastSlash8[id])),
				from: OUT.free[1],
				to: OUT.private[0]
			};
			// The blocks of AFRINIC and APNIC lie one above the other, so one name stands and the other does
			// not: in a tall window it hangs below the square, in a wide one it is beside its block.
			return id === 'afrinic'
				? [
						{ ...mark, on: 'tall', side: 'below' },
						{ ...mark, on: 'wide', side: 'right' }
					]
				: [mark];
		}),
		{
			id: 'illustrative-addresses-home',
			at: named(...aboveHome()),
			flat: 'plain' as const,
			from: OUT.home[0],
			to: OUT.end + 9
		},
		...HOME_NETWORK.devices.map((address, i) => ({
			id: `addresses-device-${i}`,
			at: named(...middleOfAddress(address)),
			// The last device lies under the one before it: its name goes to the side, or a phone has no room for it.
			...(i === HOME_NETWORK.devices.length - 1 ? { side: 'left' as const } : {}),
			from: OUT.home[0] + 0.3 + 0.15 * i,
			to: OUT.end + 2
		}))
	],
	subject: () => 'craft',
	measures(t) {
		if (t < OUT.free[1]) return {};
		if (t < OUT.private[0]) return figures(counted('free', data.free.value));
		if (t < OUT.home[0]) return {};
		return figures(counted('private', data.categories.private.value));
	},
	compose(t, frame) {
		const pose = travel(squarePose(frame), homePose(frame), ramp(t, ...OUT.zoom));
		const leave = down(t, 0.2, 1.4);
		return withSquare(
			frame,
			pose,
			square({
				...endOfOne(0),
				dim: 1,
				amazon: leave,
				gb: leave,
				free: span(t, ...OUT.free, OUT.private[0] - 0.4, OUT.private[1]),
				last: span(t, ...OUT.free, OUT.private[0] - 0.4, OUT.private[1]),
				private: up(t, ...OUT.private),
				detail: up(t, ...OUT.detail),
				home: up(t, ...OUT.home)
			})
		);
	}
};

// ── 7: IPv6 ─────────────────────────────────────────────────────────────────

const V6 = {
	back: [0, 4.4],
	finished: 10,
	to80: [10.6, 14.8],
	at80: 17,
	to64: [17.6, 21.8],
	at64: 27,
	toAll: [27.2, 33.6],
	end: 38.4
} as const;
/** Bits beyond those of IPv4 along each side: 8 on each side make 16 bits, a /96 becomes a /80. */
function widerAt(t: number): number {
	if (t < V6.to80[1]) return 8 * smoothstep(...V6.to80, t);
	if (t < V6.to64[1]) return 8 + 8 * smoothstep(...V6.to64, t);
	return 16 + 32 * smoothstep(...V6.toAll, t);
}

const ipv6: Step = {
	id: 'ipv6',
	chapter: 'networks',
	topic: 'divide-addresses-ipv6',
	packs: ['space', 'cables', 'divide-humanity', 'divide-addresses'],
	enter: 0.4,
	duration: V6.end,
	hold: 4,
	stops: [V6.finished, V6.at80, V6.at64, V6.end],
	cues: [
		{ id: 'addresses.v6', from: V6.back[1] - 0.4, to: V6.toAll[0] },
		{ id: 'addresses.v6-96', from: V6.back[1], to: V6.to80[0] + 0.6 },
		{ id: 'addresses.v6-80', from: V6.to80[1] + 0.2, to: V6.to64[0] + 0.6 },
		{ id: 'addresses.v6-64', from: V6.to64[1] + 0.2, to: V6.toAll[0] + 0.6 },
		{ id: 'addresses.v6-all', from: V6.toAll[1] + 0.2 },
		{ id: 'addresses.v6-handed', from: V6.toAll[1] + 0.6 },
		{ id: 'addresses.v6-imagine', from: V6.toAll[1] + 1 }
	],
	marks: [{ id: 'addresses-v4', at: named(0, 0), from: V6.to80[0] + 0.8, to: V6.end + 4 }],
	subject: () => 'craft',
	measures(t) {
		const wider = widerAt(t);
		// Exact as long as it is a whole power of two that a number of JavaScript holds exactly.
		if (t < V6.to80[0] || wider > 24.01) return {};
		return figures(counted('spaces', Math.round(2 ** (2 * wider))));
	},
	compose(t, frame) {
		const pose = travel(homePose(frame), squarePose(frame), ramp(t, ...V6.back));
		const leave = down(t, 0.4, 2.8);
		return withSquare(
			frame,
			pose,
			square({
				...endOfOne(0),
				dim: leave,
				private: leave,
				detail: leave,
				home: down(t, 0.2, 1.2),
				kinds: up(t, 1.4, 3.6),
				wider: widerAt(t)
			})
		);
	}
};

// ── 8: IPv6 on the Earth, and back ──────────────────────────────────────────

const EARTH = { travel: [0.4, 5.8], square: [2.4, 4.6], layer: [3.6, 6], finished: 9, back: [9.6, 13], end: 16.6 } as const;
const ALL_V6 = 48;

/**
 * Countries in the colours of IPv6 capability, drawn by the atlas of Part 08 (`divide/atlas.ts`) from
 * `static/data/divide/atlas/ipv6.json`.
 */
const IPV6_LAYER: AtlasLayerId = 'ipv6';
const atlasFor = (k: number): Atlas =>
	k > 0 ? { ...ATLAS_STILL, presence: k, layer: IPV6_LAYER, legend: k } : ATLAS_STILL;

/** Economies named on the globe, at a point inside each: latitude and longitude in degrees. */
const COUNTRIES = [
	['fr', 46.6, 2.4],
	['in', 22.5, 78.5],
	['tw', 23.7, 121],
	['ng', 9.6, 8.1],
	['et', 8.6, 39.6],
	['ru', 62, 96]
] as const;

const adoption: Step = {
	id: 'ipv6-adoption',
	chapter: 'networks',
	topic: 'divide-addresses-adoption',
	packs: ['space', 'cables', 'divide-humanity', 'divide-addresses', 'divide-atlas'],
	enter: 0.4,
	duration: EARTH.end,
	hold: 4,
	stops: [EARTH.finished, EARTH.end],
	cues: [
		{ id: 'addresses.transition', from: EARTH.layer[0], to: EARTH.back[0] + 0.6 },
		{ id: 'addresses.capable', from: EARTH.layer[0] + 0.6, to: EARTH.back[0] + 0.6 },
		{ id: 'addresses.nobody', from: EARTH.back[1] - 0.6 }
	],
	marks: COUNTRIES.map(([id, lat, lon], i) => ({
		id: `addresses-v6-${id}`,
		at: { lat, lon, up: 0 },
		flat: 'tag' as const,
		from: EARTH.layer[1] - 0.4 + 0.12 * i,
		to: EARTH.back[0] + 0.4
	})),
	// No figure: the sentence says the share of the world, and on a phone a figure would cover countries.
	subject: (t) => (t < EARTH.travel[1] - 1 ? 'craft' : 'earth'),
	compose(t, frame) {
		const base = between(frame);
		if (t >= EARTH.end) return base;
		const pose = travel(squarePose(frame), base.pose, ramp(t, ...EARTH.travel));
		const layer = span(t, ...EARTH.layer, ...EARTH.back);
		const moment = withSquare(
			frame,
			pose,
			square({ ...endOfOne(0), kinds: 1, wider: ALL_V6, presence: down(t, ...EARTH.square) })
		);
		const divide = moment.divide!;
		// The people of the picture between scenes step back while the countries are coloured.
		const humanity = {
			...divide.humanity,
			presence: divide.humanity.presence * (1 - 0.85 * layer),
			back: Math.max(divide.humanity.back, layer)
		};
		return { ...moment, divide: { ...divide, humanity, atlas: atlasFor(layer) } };
	}
};

export const ADDRESSES: readonly Step[] = [ipv4, reserved, registries, uneven, holders, exhaustion, ipv6, adoption];

/** For the tests: where things are on the square. */
export const ADDRESS_PLACES = { SIDE_M, ASIDE, LEGACY_BLOCK, middleOf, middleOfAddress } as const;
