/**
 * Everything that can change in "Beneath the ocean".
 *
 * Plain numbers, like `World` and `Travel`: a step of the tour describes them as a function of
 * its own time, and going from one step to another blends them. They are kept in groups, one for
 * each actor, and an actor is given its own group only.
 *
 * Every group is flat: numbers, and words that name something ('' for nothing). To add a field,
 * add it to the interface of the group and to CALM. It is then copied and blended like the rest:
 * numbers in a straight line, words by changing halfway. If it says *where* something is, and that
 * thing must not be seen flying from one place to another, name it in `PLACED` as well.
 */
import { lerp, smoothstep } from '../world/math';

/** All cables on the Earth. Owner: agent N (src/lib/engine/actors/network.ts). */
export interface Globe {
	/** 0 the network as in the other parts, 1 drawn as this part draws it: an atlas in one ink. */
	atlas: number;
	/** Share of the one cable across the Pacific that is drawn, from Taiwan. */
	line: number;
	/** Its emphasis: 0 one cable among the others, 1 the only one in blue. */
	emphasis: number;
	/** The pulse on it: 0 Taiwan, 1 California. See `pulseAt` in propagation.ts. */
	pulse: number;
	/** How bright the pulse is, and the share of the line that it leaves marked behind it. */
	glow: number;
	tail: number;
	/** Groups of cables on show, in the order of `REGIONS`: 2.5 is two, and the third half grown. */
	regions: number;
	/** 0 every cable in its place, 1 all of them laid round the equator. See winding.ts. */
	wound: number;
	/** A system that is drawn over the others, its id; how much of it, and how strongly. */
	system: string;
	grown: number;
	strength: number;
	/** The same system laid round the equator, to compare the two lengths: 0 in its place. */
	unrolled: number;
	/**
	 * Marks of the countries that the system connects: how far along its course they are lit, as a
	 * share like `grown`. The number for the counter is `countriesReached` in records.ts.
	 */
	countries: number;
	/** How far all the others step back. */
	quiet: number;
	/** Line of the equator, for the comparison of lengths: share that is drawn. */
	equator: number;
}

/** The sea: its surface from above and below, daylight, the ground. Owner: agent U. */
export interface Water {
	/** 0 nothing of the sea is there, 1 all of it. */
	presence: number;
	/** 0 only what daylight there is, 1 the lamp of the illustration is on. */
	lamp: number;
	/** 0 the sea is whole, 1 the coast is opened along the cable, like a block in a drawing. */
	cut: number;
	/** 0 under water, 1 the surroundings have become paper and only the cable is left. */
	paper: number;
	/** Drifting particles, which show motion: 0 none. */
	dust: number;
	/** The cable as a line on the opened coast, from the station to the right end: 0 none, 1 all there. */
	line: number;
	/** Where on that line the signal is, 0 the station to 1 the right end, and how bright it is. */
	pulse: number;
	glow: number;
	/** The whole cable as a thin blue line over the paper (thread.ts), between this drawing and the globe. */
	thread: number;
}

/**
 * The station behind the beach, where the cable comes ashore (src/lib/engine/actors/landing.ts and
 * layout/landing.json), with the land around it.
 */
export interface Landing {
	/** 0 only the sea and its floor, 1 the land with the station as far as the water. */
	presence: number;
	/** How far the building is open, and the ground from there to the sand at the water. */
	hall: number;
	ground: number;
	/** The signal on the cable: 0 the rack, 1 the end of the course in the sea; and how bright it is. */
	pulse: number;
	glow: number;
	/** Paper behind the text, over the sea as well: 0 none. */
	margin: number;
}

/** The cable itself. Owner: agent M (src/lib/engine/actors/subsea.ts, layout/subsea.json). */
export interface Subsea {
	presence: number;
	/** What has settled on it: 0 clean, 1 as it lies on the floor of the sea. */
	dust: number;
	/** 0 whole, 1 cut across at the deep place; the half beyond the cut has gone. */
	cut: number;
	/** 0 the cut end lies on the ground, 1 it is raised and turned towards the viewer. */
	lift: number;
	/** 0 closed, 0.5 cut back in steps like the sample of a maker, 1 its layers drawn apart. */
	opened: number;
	/** Pencil and coin beside it. */
	compare: number;
	/** The type with armour for shallow water beside it, cut back in steps. */
	armored: number;
	/** An amplifier on the cable, some metres before the place where it is cut: 0 none. */
	amplifier: number;
	/** A layer that is spoken about, '' for none, and how far the others step back. */
	layer: string;
	accent: number;
}

/** One fiber and the light in it. Owner: agent M (src/lib/engine/actors/fiber.ts). */
export interface Fiber {
	presence: number;
	/** Light: how visible it is, and the seconds for which it has been running. */
	light: number;
	beat: number;
	/** 0 straight, 1 in one gentle bend. */
	bend: number;
	/** 0 the end of the fiber in the cable, 1 a piece of it with four signals that enter and leave. */
	piece: number;
	/** Seconds for which the four signals have been on their way; 0 is the moment they set out. */
	sent: number;
	/** 0 this fiber alone, 1 with its partner for the other direction, 2 with the other pairs, small. */
	pairs: number;
}

/** Hard drives of 1 TB beside the fiber. */
export interface Store {
	presence: number;
	/** Drives filled, all together: 0 to 3. See capacity.ts. */
	filled: number;
	/** How far the lines from the fiber to the drives are drawn. */
	lines: number;
}

export interface Ocean {
	/** How dark the picture is behind the text: 0 paper, 1 the deep sea. */
	shade: number;
	/** The small aircraft in the last picture: 0 not there, 1 there; and how far it has flown. */
	aircraft: number;
	flown: number;
	globe: Globe;
	water: Water;
	landing: Landing;
	subsea: Subsea;
	fiber: Fiber;
	store: Store;
}

/** Nothing of this part is there. */
export const CALM: Ocean = {
	shade: 0,
	aircraft: 0,
	flown: 0,
	globe: {
		atlas: 0,
		line: 0,
		emphasis: 1,
		pulse: 0,
		glow: 0,
		tail: 0.06,
		regions: 0,
		wound: 0,
		system: '',
		grown: 0,
		strength: 0,
		unrolled: 0,
		countries: 0,
		quiet: 0,
		equator: 0
	},
	water: { presence: 0, lamp: 0, cut: 0, paper: 0, dust: 0, line: 0, pulse: 0, glow: 0, thread: 0 },
	landing: { presence: 0, hall: 0, ground: 0, pulse: 0, glow: 0, margin: 0 },
	subsea: {
		presence: 0,
		dust: 1,
		cut: 0,
		lift: 0,
		opened: 0,
		compare: 0,
		armored: 0,
		amplifier: 0,
		layer: '',
		accent: 0
	},
	fiber: { presence: 0, light: 0, beat: 0, bend: 0, piece: 0, sent: 0, pairs: 0 },
	store: { presence: 0, filled: 0, lines: 0 }
};

const GROUPS = ['globe', 'water', 'landing', 'subsea', 'fiber', 'store'] as const;
type Group = (typeof GROUPS)[number];
type Values = Record<string, number | string>;

/**
 * Places that belong to something visible. If two states have them more than `slide` apart, the
 * thing fades out where it is and fades in where it is wanted: `by` is how visible it is.
 */
const PLACED: { [G in Group]?: { at: keyof Ocean[G]; by: keyof Ocean[G]; slide: number }[] } = {
	globe: [
		{ at: 'pulse', by: 'glow', slide: 0.02 },
		{ at: 'system', by: 'strength', slide: 0 }
	],
	water: [{ at: 'pulse', by: 'glow', slide: 0.1 }],
	landing: [{ at: 'pulse', by: 'glow', slide: 0.1 }],
	subsea: [{ at: 'layer', by: 'accent', slide: 0 }],
	fiber: [
		{ at: 'beat', by: 'light', slide: 0.1 },
		{ at: 'sent', by: 'light', slide: 0.1 }
	]
};

/**
 * A thing that is not there has no look: while it comes or goes, it keeps the one that it has where it is
 * seen. Only these numbers mean something without their thing.
 */
const ALONE: { [G in Group]?: readonly (keyof Ocean[G])[] } = { landing: ['margin'] };

/**
 * The sea comes out of paper and goes into paper, so a picture without the sea counts as paper too. It
 * is there on the half of the way that is nearer to it: nothing is ever half sea and half paper while
 * the camera flies from one to the other, and the dark of the deep is gone before it leaves.
 */
const paperOf = ({ water }: Ocean) => (water.presence > 0 ? water.paper : 1);
function papered(a: Ocean, b: Ocean, t: number): { paper: number; shade: number } {
	const [p, q] = [paperOf(a), paperOf(b)];
	const share = p > q ? 1 - smoothstep(0.05, 0.5, 1 - t) : smoothstep(0.05, 0.5, t);
	const k = Math.abs(p - q) > 0.01 ? share : t;
	return { paper: lerp(p, q, k), shade: lerp(a.shade, b.shade, k) };
}

export const cloneOcean = (o: Ocean): Ocean => ({
	...o,
	globe: { ...o.globe },
	water: { ...o.water },
	landing: { ...o.landing },
	subsea: { ...o.subsea },
	fiber: { ...o.fiber },
	store: { ...o.store }
});

export function copyOcean(from: Ocean, to: Ocean): Ocean {
	const { shade, aircraft, flown } = from;
	for (const group of GROUPS) Object.assign(to[group], from[group]);
	return Object.assign(to, { shade, aircraft, flown });
}

/** One group of fields between two others; `out` may be `a` or `b`. */
function blendGroup(a: Values, b: Values, t: number, out: Values, group: Group): void {
	const placed = (PLACED[group] ?? []) as { at: string; by: string; slide: number }[];
	// Settled first, because `out` may be `a`.
	const moved = placed.map(({ at, by, slide }) => {
		const [p, q, u, v] = [a[at]!, b[at]!, a[by] as number, b[by] as number];
		const near = typeof p === 'number' && typeof q === 'number' ? Math.abs(p - q) <= slide : p === q;
		if (near) return null;
		// What cannot be seen has no place, so it waits where it will appear, or stays where it was.
		if (u <= 0 || v <= 0) return { at, by, place: u <= 0 ? q : p, level: lerp(u, v, t) };
		return { at, by, place: t < 0.5 ? p : q, level: (t < 0.5 ? u : v) * Math.abs(1 - 2 * t) };
	});
	const gone = (g: Values) => g.presence === 0;
	const alone: readonly string[] = ['presence', ...(ALONE[group] ?? [])];
	for (const key of Object.keys(b)) {
		const kept = gone(a) !== gone(b) && !alone.includes(key);
		const [p, q] = [(kept && gone(a) ? b : a)[key]!, (kept && gone(b) ? a : b)[key]!];
		out[key] = typeof p === 'number' && typeof q === 'number' ? lerp(p, q, t) : t < 0.5 ? p : q;
	}
	for (const m of moved) if (m) Object.assign(out, { [m.at]: m.place, [m.by]: m.level });
}

/** The state between two others; `out` may be `a` or `b`. */
export function blendOcean(a: Ocean, b: Ocean, t: number, out: Ocean): Ocean {
	if (t >= 1) return copyOcean(b, out);
	if (t <= 0) return copyOcean(a, out);
	const { paper, shade } = papered(a, b, t);
	// An aircraft keeps its place while it fades.
	const still = a.aircraft <= 0 || b.aircraft <= 0;
	out.flown = still ? (a.aircraft <= 0 ? b.flown : a.flown) : lerp(a.flown, b.flown, t);
	out.aircraft = lerp(a.aircraft, b.aircraft, t);
	for (const group of GROUPS)
		blendGroup(
			a[group] as unknown as Values,
			b[group] as unknown as Values,
			t,
			out[group] as unknown as Values,
			group
		);
	out.shade = shade;
	out.water.paper = paper;
	return out;
}
