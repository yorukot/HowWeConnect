/**
 * Scene 04 of Part 08, "The shape of the Internet": its steps. SPEC §11.
 *
 * 1. `shape-google`: from the picture between scenes down to the middle of the United States, where
 *    Google's main network, AS15169, appears as one point; then a drawing of what a network is inside.
 * 2. `shape-neighbours`: one link, to Lumen; then the neighbours by customer cone, 10, 50 and all 318,
 *    as arcs over the globe while the camera rises to see the whole Earth.
 * 3. `shape-wider`: back to the middle of the United States, where Cloudflare, Amazon, Microsoft and
 *    Meta appear two links away along an observed path through Lumen; then everything within two links,
 *    then every network of the graph, each at the anchor of its country of registration.
 * 4. `shape-topology`: the Earth fades into paper and each network moves to its place in the layout of
 *    the whole graph, which knows only links; the links appear.
 * 5. `shape-return`: back to the picture between scenes.
 *
 * Begins and ends at `hub`. Numbers come from `data/divide-shape.json` (scripts/part-08/build_shape.py),
 * the drawing is `actors/divide-graph.ts`, the state `divide/graph.ts`.
 */
import { Vector3 } from 'three';
import shape from '../data/divide-shape.json';
import { ANCHOR_LIFT, type Graph, GRAPH_SCALE, GRAPH_STILL } from '../divide/graph';
import { GOOGLE_GRAPH_MARK, graphPose } from '../divide/graph-explore';
import { NETWORK_MAP } from './network-explore';
import { DIVIDE_STILL } from '../divide/state';
import type { UiKey } from '../i18n/types';
import { over } from '../ocean/globe-views';
import { EARTH_RADIUS } from '../physics/facts';
import { roomBeside } from '../travel/camera';
import { globeFrame } from '../world/layout';
import { DEG, lerp, lookFrom } from '../world/math';
import { FOV_DEG, type Pose } from '../world/pose';
import { hub } from './divide-common';
import type { Figure, Measures } from './figures';
import { type Frame, globeDistance } from './frame';
import { down, ramp, travel, up } from './space-poses';
import type { Mark, Step, Where } from './step';

type Picture = ReturnType<Step['compose']>;

const key = (id: string) => id as UiKey;
const HALF_TAN = Math.tan((FOV_DEG / 2) * DEG);
const RING = shape.figures.ring1.value;
const ALL = shape.figures.networks.value;
const WITHIN_TWO = shape.figures.withinTwo.value;
/** Rows revealed for the first link, then 10, 50 and all neighbours (`reveal` counts AS15169 too). */
const [ONE, TEN, FIFTY] = shape.reveal.map((n) => n + 1) as [number, number, number, number];
const NEIGHBOURS = RING + 1;

const named = Object.fromEntries(shape.named.map((n) => [n.id, n])) as Record<string, (typeof shape.named)[number]>;

// ── Places ──────────────────────────────────────────────────────────────────

/** Where a network's name stands on the globe: at its anchor. */
function onGlobe(id: string): Where {
	const { lat, lon } = named[id]!;
	return { lat: lat!, lon: lon!, up: ANCHOR_LIFT * EARTH_RADIUS };
}

/** The camera straight above a place, so that `km` of ground fill the free part of the window. */
function above(frame: Frame, lat: number, lon: number, km: number): Pose {
	const room = roomBeside(frame);
	const across = Math.min((room.right - room.left) * frame.aspect, room.bottom - room.top);
	const altitude = (km * 1000) / (2 * HALF_TAN * across);
	return { ...over(frame, { lat, lon, size: 1 }), dist: EARTH_RADIUS + altitude };
}

/** The middle of the United States, where the anchors of Google and of the networks named stand. */
const NEAR = { lat: 39.32, lon: -97.5, km: 420, narrow: 250 };
/** On a narrow window the names of the paths need more room between their points. */
const nearView = (frame: Frame) => above(frame, NEAR.lat, NEAR.lon, frame.portrait ? NEAR.narrow : NEAR.km);

/** The whole Earth, from above the North Atlantic: the arcs from the United States to Europe and Africa. */
const EARTH = { lat: 30, lon: -46, size: 0.94 };
const earthView = (frame: Frame) => over(frame, EARTH);

/**
 * The whole graph in the layout, every network of it inside the room beside the text: from round the
 * other side of the Earth, so that the turn shows its depth (`graphPose` of `graph-explore.ts`, which
 * Explore shares, so that the picture stays when the visitor takes it over).
 */
const graphView = (frame: Frame): Pose => graphPose(frame);

/** Where Google's name stands in the layout (`graph-explore.ts`, which Explore shares). */
const graphMark: Where = GOOGLE_GRAPH_MARK;

// ── Pictures ────────────────────────────────────────────────────────────────

/**
 * The picture between scenes, with the graph in it, and the people of the hub stepping back by `quiet`
 * (0 as they are, 1 gone) so that the networks can be seen.
 */
function picture(frame: Frame, pose: Pose, graph: Partial<Graph>, quiet: number): Picture {
	const between = hub(frame);
	const divide = between.divide ?? DIVIDE_STILL;
	const humanity = divide.humanity;
	return {
		...between,
		pose,
		divide: {
			...divide,
			humanity: { ...humanity, presence: humanity.presence * (1 - quiet) },
			graph: { ...GRAPH_STILL, ...graph }
		}
	};
}

/**
 * Paper over the globe where the camera is close: the texture of the globe is too coarse there to be read,
 * and the anchors there are not places. Not enough to let what lies behind the Earth show (`divide-graph`).
 */
const SOFT = 0.5;

/** A count that runs from `a` to `b` between two moments, evenly in its logarithm. */
function grow(t: number, from: number, to: number, a: number, b: number): number {
	const k = up(t, from, to);
	return k <= 0 ? a : k >= 1 ? b : Math.exp(lerp(Math.log(a), Math.log(b), k));
}

const counted = (label: string, value: number, note?: string): Figure => ({
	label: key(label),
	value: Math.floor(value),
	unit: 'count',
	...(note && { note: key(note) })
});
const figures = (...list: readonly Figure[]): Measures => ({ figures: list });

// ── 1: Google ───────────────────────────────────────────────────────────────

const G = { arrive: 4.6, node: [2.2, 3.2], domain: 4.8, ring: [5.4, 6.4], asked: 8, inside: [8.6, 10], end: 12.5 } as const;

// ── 2: Its neighbours ───────────────────────────────────────────────────────

const N = {
	away: [0, 1],
	one: [0.8, 2.4],
	asked: 4.6,
	ten: [5.2, 7.2],
	fifty: [8, 10.2],
	all: [11.2, 14.4],
	camera: [5, 11.5],
	end: 17
} as const;

function neighboursReveal(t: number): number {
	if (t < N.ten[0]) return lerp(1, ONE, up(t, ...N.one));
	if (t < N.fifty[0]) return lerp(ONE, TEN, up(t, ...N.ten));
	if (t < N.all[0]) return lerp(TEN, FIFTY, up(t, ...N.fifty));
	return grow(t, ...N.all, FIFTY, NEIGHBOURS);
}

// ── 3: Two links and more ───────────────────────────────────────────────────

const W = {
	closer: [0, 3.2],
	paths: [2.4, 5],
	asked: 6,
	out: [6.6, 11.2],
	two: [7.6, 12],
	pathsAway: [10.8, 12],
	ringed: 13,
	all: [13.6, 18.4],
	end: 20
} as const;

function widerReveal(t: number): number {
	if (t < W.all[0]) return grow(t, ...W.two, NEIGHBOURS, WITHIN_TWO);
	return grow(t, ...W.all, WITHIN_TWO, ALL);
}

// ── 4: Without geography ────────────────────────────────────────────────────

const T = { veil: [1, 4], morph: [1.8, 9.4], camera: [1.2, 10.4], web: [5, 10], answer: 8.8, settled: 12, google: [13, 14.4], end: 18 } as const;

// ── 5: Back ─────────────────────────────────────────────────────────────────

const R = { web: [0, 2.2], morph: [0.6, 5.2], veil: [2.6, 6], away: [5.2, 7.2], people: [5.6, 7.6], end: 8 } as const;

// ── Marks ───────────────────────────────────────────────────────────────────

const LATE = 60;

const GOOGLE_MARKS: readonly Mark[] = [
	{ id: 'shape-domain', at: onGlobe('google'), from: 1.6, to: G.ring[0] + 0.2, flat: 'tag' },
	{ id: 'shape-google', at: onGlobe('google'), from: G.ring[0], to: LATE, side: 'left' }
];

const NEIGHBOUR_MARKS: readonly Mark[] = [
	{ id: 'shape-google', at: onGlobe('google'), from: 0, to: LATE, side: 'left' },
	{ id: 'shape-lumen', at: onGlobe('lumen'), from: 1.9, to: N.camera[0] + 1.4, side: 'right' },
	{ id: 'shape-arelion', at: onGlobe('arelion'), from: N.ten[1], to: LATE },
	{ id: 'shape-sparkle', at: onGlobe('sparkle'), from: N.ten[1] + 0.4, to: LATE, side: 'right' },
	{ id: 'shape-angola', at: onGlobe('angola'), from: N.fifty[1], to: LATE }
];

const PATH_IDS = ['cloudflare', 'amazon', 'microsoft', 'meta'] as const;
const PATH_SIDES: Record<(typeof PATH_IDS)[number], Mark['side']> = {
	cloudflare: 'right',
	amazon: 'below',
	microsoft: 'left',
	meta: 'right'
};

/**
 * Over the whole globe Google's name hangs below its point: on a phone the numbers above the globe
 * reach down to the height of the point, and longer in some languages.
 */
const GOOGLE_BELOW = W.all[0] + 0.4;
const WIDER_MARKS: readonly Mark[] = [
	{ id: 'shape-google', at: onGlobe('google'), from: 0, to: GOOGLE_BELOW, side: 'left' },
	{ id: 'shape-google-below', at: onGlobe('google'), from: GOOGLE_BELOW, to: LATE, side: 'below' },
	{ id: 'shape-lumen', at: onGlobe('lumen'), from: W.paths[0], to: W.out[0] + 1.2, side: 'below' },
	...PATH_IDS.map((id, i) => ({
		id: `shape-${id}`,
		at: onGlobe(id),
		from: W.paths[0] + 1.2 + 0.25 * i,
		to: W.out[0] + 1.2,
		side: PATH_SIDES[id]
	}))
];

const TOPOLOGY_MARKS: readonly Mark[] = [
	{ id: 'shape-google-below', at: onGlobe('google'), from: 0, to: T.veil[0] + 0.6, side: 'below' },
	{ id: 'shape-google-graph', at: graphMark, from: T.google[0], to: LATE, side: 'left' }
];

// ── The steps ───────────────────────────────────────────────────────────────

const PACKS: Step['packs'] = ['space', 'cables', 'divide-humanity', 'divide-graph'];
const EARTH_SUBJECT = () => 'earth' as const;

export const SHAPE: readonly Step[] = [
	{
		id: 'shape-google',
		chapter: 'networks',
		topic: 'divide-shape-as',
		enter: 0.4,
		duration: G.end,
		hold: 2,
		packs: PACKS,
		stops: [G.domain, G.asked, G.end],
		cues: [
			{ id: 'shape.website', from: 0.3, to: G.asked + 0.5 },
			{ id: 'shape.network', from: G.ring[0], to: G.asked + 0.5 },
			{ id: 'shape.as', from: G.inside[0] - 0.2 },
			{ id: 'shape.many', from: G.inside[1] }
		],
		marks: GOOGLE_MARKS,
		subject: EARTH_SUBJECT,
		compose(t, frame) {
			if (t <= 0) return hub(frame);
			const pose = travel(hub(frame).pose, nearView(frame), ramp(t, 0, G.arrive), [0.2, 0.9]);
			return picture(
				frame,
				pose,
				{
					presence: up(t, ...G.node),
					reveal: 1,
					google: up(t, ...G.ring),
					inside: up(t, ...G.inside),
					spokes: 1,
					veil: SOFT * up(t, 1.2, G.arrive)
				},
				up(t, 0.6, 2.6)
			);
		}
	},
	{
		id: 'shape-neighbours',
		chapter: 'networks',
		topic: 'divide-shape-graph',
		enter: 0.4,
		duration: N.end,
		hold: 3,
		packs: PACKS,
		stops: [N.asked, N.end],
		cues: [
			{ id: 'shape.link', from: N.one[0], to: N.asked + 0.5 },
			{ id: 'shape.anchor', from: N.one[1] - 0.2, to: N.asked + 0.5 },
			{ id: 'shape.neighbors', from: N.ten[0] },
			{ id: 'shape.not-cable', from: N.all[0] + 0.6 }
		],
		marks: NEIGHBOUR_MARKS,
		subject: EARTH_SUBJECT,
		measures(t) {
			if (t < N.ten[0] - 0.3) return {};
			return figures(counted('shape.figure.neighbors', neighboursReveal(t) - 1, 'shape.figure.neighbors.note'));
		},
		compose(t, frame) {
			const pose = travel(nearView(frame), earthView(frame), ramp(t, ...N.camera), [0.1, 0.8]);
			return picture(
				frame,
				pose,
				{
					presence: 1,
					reveal: neighboursReveal(t),
					google: 1,
					inside: down(t, ...N.away),
					spokes: 1,
					ring: up(t, N.ten[0], N.ten[0] + 1),
					veil: SOFT * down(t, N.camera[0], N.camera[0] + 3)
				},
				1
			);
		}
	},
	{
		id: 'shape-wider',
		chapter: 'networks',
		topic: 'divide-shape-google',
		enter: 0.4,
		duration: W.end,
		hold: 3,
		packs: PACKS,
		stops: [W.asked, W.ringed, W.end],
		cues: [
			{ id: 'shape.two', from: W.paths[0] + 0.6, to: W.asked + 0.5 },
			{ id: 'shape.unseen', from: W.paths[1] - 0.4, to: W.asked + 0.5 },
			{ id: 'shape.ring', from: W.two[0] - 0.2, to: W.ringed + 0.5 },
			{ id: 'shape.all', from: W.all[0] - 0.2 },
			{ id: 'shape.registered', from: W.all[0] + 1.2 }
		],
		marks: WIDER_MARKS,
		subject: EARTH_SUBJECT,
		measures(t) {
			if (t < W.two[0] - 0.3) return {};
			return figures(counted('shape.figure.networks', widerReveal(t), 'shape.figure.networks.note'));
		},
		compose(t, frame) {
			const pose =
				t < W.out[0]
					? travel(earthView(frame), nearView(frame), ramp(t, ...W.closer), [0.1, 0.9])
					: travel(nearView(frame), earthView(frame), ramp(t, ...W.out), [0.1, 0.8]);
			const paths = up(t, ...W.paths) * down(t, ...W.pathsAway);
			const close = t < W.out[0] ? up(t, W.closer[0] + 0.8, W.closer[1]) : down(t, W.out[0], W.out[0] + 3);
			return picture(
				frame,
				pose,
				{
					presence: 1,
					reveal: widerReveal(t),
					google: 1,
					spokes: lerp(1, 0.4, up(t, ...W.closer)) * down(t, W.two[0], W.two[1]),
					paths,
					ring: lerp(1, 0.35, up(t, ...W.paths)) * down(t, W.all[0], W.all[1]),
					dim: 0.75 * paths,
					veil: SOFT * close
				},
				1
			);
		}
	},
	{
		id: 'shape-topology',
		chapter: 'networks',
		topic: 'divide-shape-layout',
		enter: 0.4,
		duration: T.end,
		hold: 5,
		packs: PACKS,
		stops: [T.settled, T.end],
		// Once the globe has gone, the graph on show is the map of networks of Explore, which takes it over.
		view: (time) => (time >= T.veil[1] ? NETWORK_MAP : undefined),
		cues: [
			{ id: 'shape.question', from: 0.3, to: T.settled + 0.5 },
			{ id: 'shape.answer', from: T.answer, to: T.settled + 0.5 },
			{ id: 'shape.layout', from: T.settled + 0.3 },
			{ id: 'shape.google', from: T.google[0] }
		],
		marks: TOPOLOGY_MARKS,
		subject: EARTH_SUBJECT,
		compose(t, frame) {
			const pose = travel(earthView(frame), graphView(frame), ramp(t, ...T.camera), [0.05, 0.95]);
			const focus = up(t, ...T.google);
			return picture(
				frame,
				pose,
				{
					presence: 1,
					reveal: ALL,
					google: 1,
					veil: up(t, ...T.veil),
					morph: up(t, ...T.morph),
					web: up(t, ...T.web),
					ring: 0.6 * focus,
					spokes: 0.6 * focus,
					dim: 0.45 * focus
				},
				1
			);
		}
	},
	{
		id: 'shape-return',
		chapter: 'networks',
		topic: 'divide-shape',
		enter: 0.4,
		duration: R.end,
		hold: 0,
		flows: true,
		packs: PACKS,
		stops: [R.end],
		cues: [],
		subject: EARTH_SUBJECT,
		compose(t, frame) {
			if (t >= R.end) return hub(frame);
			const pose = travel(graphView(frame), hub(frame).pose, ramp(t, 0, R.end - 0.3), [0.1, 0.9]);
			return picture(
				frame,
				pose,
				{
					presence: down(t, ...R.away),
					reveal: ALL,
					google: down(t, ...R.away),
					veil: down(t, ...R.veil),
					morph: down(t, ...R.morph),
					web: down(t, ...R.web),
					ring: 0.6 * down(t, ...R.web),
					spokes: 0.6 * down(t, ...R.web),
					dim: 0.45 * down(t, ...R.web)
				},
				down(t, ...R.people)
			);
		}
	}
];

/** For the tests: the moments that the text and the drawing depend on. */
export const SHAPE_TIMES = { G, N, W, T, R, neighboursReveal, widerReveal } as const;
