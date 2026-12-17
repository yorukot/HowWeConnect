/**
 * Everything that can change in "Internet from space".
 *
 * Plain numbers in groups, one group for each actor, as in "Beneath the ocean" (ocean/state.ts): a
 * step describes them as a function of its own time, and going from step to step blends them.
 * Numbers are blended in a straight line. Where that would show something false, because two states
 * stand for different times or places, the thing fades out and in again instead: see `blendSpace`.
 *
 * `clock` is the one time of this part: simulated seconds after the epoch of the catalogue.
 * Satellites, links, ground tracks, the shadow of the Earth and the turning picture all take it.
 */
import { lerp, smoothstep } from '../world/math';

/** Purposes and networks that can be lit, in the order in which the shader gets them. */
export const GROUPS = [
	'navigation',
	'weather',
	'observation',
	'science',
	'communications',
	'broadband',
	'starlink',
	'oneweb',
	'leo',
	'qianfan',
	'guowang',
	'others'
] as const;
export type GroupId = (typeof GROUPS)[number];

/** The satellites of the catalogue, one point each. Actor: `catalogue.ts`. */
export interface Catalogue extends Record<GroupId, number> {
	/** 0 not there, 1 all of them. */
	presence: number;
	/** Brightness of those that belong to no lit group: 1 as bright as any, 0 gone. */
	rest: number;
	/** How far lit groups have taken the signal colour instead of white. */
	tint: number;
	/** How far the points behind the sentences step back: 0 not at all, 1 none is there. */
	margin: number;
	/** The chosen one, its place in the catalogue, −1 for none; its orbit and its way over the ground. */
	chosen: number;
	path: number;
	track: number;
	/** The one beside which the camera is, or −1, and how far it has come down: 0 above the Earth, 1 beside it. */
	guest: number;
	beside: number;
}

/** Heights at true scale, from an aircraft to the Moon. Actor: `heights.ts`. */
export interface Heights {
	/** The line straight up from the aircraft, and how far it has been drawn: log10 of metres. */
	line: number;
	reach: number;
	/** Orbits that show one height each. */
	station: number;
	low: number;
	medium: number;
	ring: number;
	/** The geostationary satellite and the line down to the place over which it stays. */
	fixed: number;
}

/** The constellation that is built to explain coverage. Actor: `coverage.ts`. */
export interface Coverage {
	presence: number;
	/** Satellites in place; fractions are one that is appearing. */
	count: number;
	/** The area that can see them, on the ground. */
	area: number;
	/** Lines of the orbital planes. */
	planes: number;
	/** The chosen place on the ground and its line to the satellite that serves it. */
	place: number;
	/** People of one large city: 0 not there, 1 there; the share that is using the network. */
	city: number;
	active: number;
	/** Satellites that can serve the city at the same time, besides the first. */
	added: number;
}

/** One spacecraft from close by, and the second one. Actor: `spacecraft.ts`. */
export interface Craft {
	presence: number;
	/** 0 whole, 1 the optical terminal taken apart. */
	opened: number;
	/** Antennas, solar array, terminal: how strongly the spoken-about part stands out. */
	antennas: number;
	terminal: number;
	/** The second spacecraft at the other end of the link. */
	partner: number;
	/** The solar array stands out; the way of the light through the opened terminal. */
	array: number;
	light: number;
	/** Signal colour of the dot that stands for the craft while it is far away. */
	tint: number;
}

/** Light between satellites, and both ways across the Pacific. Actor: `links.ts`. */
export interface Links {
	/** The first link, between the two spacecraft. */
	first: number;
	/** Links around it, how far the net has spread: 0 only the first, 1 all that is shown. */
	spread: number;
	net: number;
	/** The way from Taiwan to Los Angeles over satellites: drawn share, strength. */
	route: number;
	strength: number;
	/** A signal: milliseconds since both started; which of them is visible. */
	elapsed: number;
	space: number;
	glass: number;
	/** How far the first signal has come on its chain, in links: 1 is at the second satellite. */
	hop: number;
	/** The cable from Taipei to Los Angeles: share that is drawn. */
	cable: number;
	/** The mark that measures the height of the orbit above the sea. */
	height: number;
	/** Milliseconds of its way that a signal leaves lit behind it, the same for both. */
	tail: number;
	/** Glass beside empty space: how far the drawing is open, and its own clock in seconds. */
	lanes: number;
	beat: number;
	/** A thousand requests: there or not, the descent of the five, and the way of all over the ground. */
	crowd: number;
	down: number;
	run: number;
	/** The one message: strength of its course, and how far it has come, 0 to 1. */
	message: number;
	sent: number;
	/** Which two places the ways join, for the laboratory: `PAIRS` in link-views.ts. 0 in the tour. */
	pair: number;
}

/** The people of the world, one point for the same number each. Actor: `people.ts`. */
export interface People {
	/** 0 nobody is there, 1 all are. */
	presence: number;
	/** 0 all are alike; 1 those who use the Internet have stepped back, those who do not stand out. */
	divided: number;
}

export interface Space {
	/** 0 the paper globe of the other parts, 1 the Earth in dark space, lit by the Sun. */
	night: number;
	/** Light on the dark side of the Earth, so that its map stays readable: 0 true night, 1 full. */
	fill: number;
	/** The bright stars at their places. Off wherever every point stands for a satellite. */
	stars: number;
	clock: number;
	sky: Catalogue;
	heights: Heights;
	cover: Coverage;
	craft: Craft;
	links: Links;
	people: People;
}

const unlit = Object.fromEntries(GROUPS.map((id) => [id, 0])) as Record<GroupId, number>;

/** Nothing of this part is there. */
export const SPACE_STILL: Space = {
	night: 0,
	fill: 0,
	stars: 0,
	clock: 0,
	sky: {
		...unlit,
		presence: 0,
		rest: 1,
		tint: 0,
		margin: 0,
		chosen: -1,
		path: 0,
		track: 0,
		guest: -1,
		beside: 0
	},
	heights: { line: 0, reach: 4, station: 0, low: 0, medium: 0, ring: 0, fixed: 0 },
	cover: { presence: 0, count: 0, area: 0, planes: 0, place: 0, city: 0, active: 0, added: 0 },
	craft: { presence: 0, opened: 0, antennas: 0, terminal: 0, partner: 0, array: 0, light: 0, tint: 0 },
	links: {
		first: 0,
		spread: 0,
		net: 0,
		route: 0,
		strength: 0,
		elapsed: 0,
		space: 0,
		glass: 0,
		hop: 0,
		cable: 0,
		height: 0,
		tail: 2.4,
		lanes: 0,
		beat: 0,
		crowd: 0,
		down: 0,
		run: 0,
		message: 0,
		sent: 0,
		pair: 0
	},
	people: { presence: 0, divided: 0 }
};

const PARTS = ['sky', 'heights', 'cover', 'craft', 'links', 'people'] as const;
type Numbers = Record<string, number>;

/** Share of a flight between space and the paper world in which day breaks or night falls. */
const DUSK = 0.3;

/** Seconds of simulated time that may pass within one blend and still look like motion. */
const FLOWS = 1800;

/** The state between two others; `out` may be `a` or `b`. */
export function blendSpace(a: Space, b: Space, t: number, out: Space): Space {
	const [here, there] = [isThere(a), isThere(b)];
	// Where nothing can be seen, the time does not matter: it is that of the other state.
	const clock = !here ? b.clock : !there ? a.clock : lerp(a.clock, b.clock, smooth(t));
	const jump = here && there && Math.abs(a.clock - b.clock) > FLOWS;
	const chosen = t < 0.5 ? a.sky.chosen : b.sky.chosen;
	const guest = t < 0.5 ? a.sky.guest : b.sky.guest;
	const changed = a.sky.chosen !== b.sky.chosen;
	const [pair, other] = [t < 0.5 ? a.links.pair : b.links.pair, a.links.pair !== b.links.pair];
	const jumped = t < 0.5 ? a.clock : b.clock;
	// The light changes while the camera is far from the ground: there nothing looks right in half a night.
	const dark =
		a.night > b.night ? smoothstep(0, DUSK, t) : a.night < b.night ? smoothstep(1 - DUSK, 1, t) : t;
	const [night, fill, stars] = [
		lerp(a.night, b.night, dark),
		lerp(a.fill, b.fill, dark),
		lerp(a.stars, b.stars, dark)
	];
	const presence = lerp(a.sky.presence, b.sky.presence, dark);
	for (const part of PARTS) {
		const [p, q, o] = [a[part], b[part], out[part]] as unknown as [Numbers, Numbers, Numbers];
		for (const key of Object.keys(q)) o[key] = lerp(p[key]!, q[key]!, t);
	}
	out.night = night;
	out.fill = fill;
	out.stars = stars;
	out.sky.presence = presence;
	out.clock = jump ? jumped : clock;
	// Two times that are far apart cannot be joined by motion, so the points go and come back.
	if (jump) out.sky.presence *= Math.abs(1 - 2 * t);
	out.sky.chosen = chosen;
	out.sky.guest = guest;
	// Other places have other ways: the old ones go before the new ones come.
	out.links.pair = pair;
	if (other) out.links.strength *= Math.abs(1 - 2 * t);
	if (changed) {
		const dip = Math.abs(1 - 2 * t);
		out.sky.path *= dip;
		out.sky.track *= dip;
	}
	return out;
}

/** Whether anything is on show that moves with the clock. */
const isThere = ({ sky, cover, craft, heights: h, links }: Space) =>
	sky.presence + cover.presence + craft.presence + h.low + h.medium + h.ring + h.fixed + links.net > 0;
const smooth = (t: number) => t * t * (3 - 2 * t);
