/**
 * Autonomous systems and their observed links, from Google outwards. Scene 04 and the topology explorer.
 *
 * A state of Part 08: numbers with a resting value at which nothing of it is there. The steps say
 * what it is at each moment; `actors/divide-graph.ts` draws it from the files of `topology.ts`.
 *
 * Where a network stands: on the globe at its representative anchor (a disc around the label point of
 * the country of registration; illustrative, not where its network runs), or in the layout of the whole
 * graph, which knows only links. `morph` goes from one to the other. In the layout the graph is centred
 * on the middle of the Earth and `GRAPH_SCALE` Earth radii make one unit of the layout: a display choice.
 */
import { Vector3 } from 'three';
import { EARTH_RADIUS } from '../physics/facts';
import { geoToUnit } from '../world/math';
import { blendPlain } from './blend';

export interface Graph {
	/** 0 when nothing of it is there. */
	presence: number;
	/** Rows that are shown: 1 is AS15169 alone, 319 with its neighbours, 81,994 all. */
	reveal: number;
	/** 0 each network at its anchor on the globe, 1 at its place in the layout. */
	morph: number;
	/** 0 the Earth as it is, 1 hidden behind paper. */
	veil: number;
	/** AS15169's own links, drawn as arcs over the globe or lines in the layout. */
	spokes: number;
	/** The links of the whole graph, at the level of detail of the quality. */
	web: number;
	/** The paths from AS15169 to networks two links away that the scene names (`divide-shape.json`). */
	paths: number;
	/** A drawing of what one network is inside: routers and lines within one boundary. Illustrative. */
	inside: number;
	/** The ring around AS15169 that keeps it identifiable. */
	google: number;
	/** AS15169's neighbours in the colour of data instead of ink. */
	ring: number;
	/** Everything else steps back behind what is highlighted: 0 not at all, 1 far. */
	dim: number;
	/** The chosen network, its row, or −1; and how strongly it and its neighbours stand out. */
	selected: number;
	focus: number;
	/** Index in the list of countries of the files, or −1; and how strongly its networks stand out. */
	country: number;
	shown: number;
}

export const GRAPH_STILL: Graph = {
	presence: 0,
	reveal: 0,
	morph: 0,
	veil: 0,
	spokes: 0,
	web: 0,
	paths: 0,
	inside: 0,
	google: 0,
	ring: 0,
	dim: 0,
	selected: -1,
	focus: 0,
	country: -1,
	shown: 0
};

/**
 * Numbers are blended; a chosen network or country is not. It changes in the middle, or stays while its
 * highlight fades where the other side has none.
 */
export function blendGraph(a: Graph, b: Graph, t: number, out: Graph): Graph {
	blendPlain(a, b, t, out);
	out.selected = pick(a.selected, b.selected, t);
	out.country = pick(a.country, b.country, t);
	return out;
}

/**
 * One of two chosen things, which cannot be mixed: the one that comes stays while its emphasis grows, the
 * one that goes until the very end, while its emphasis fades; between two, the nearer one.
 */
const pick = (a: number, b: number, t: number) => (a < 0 || t >= 1 ? b : b < 0 ? a : t < 0.5 ? a : b);

// ── Places ──────────────────────────────────────────────────────────────────

/** Earth radii per unit of the layout. The layout's 95th percentile of distance lies at about 0.76 units. */
export const GRAPH_SCALE = 2.4;
/** Anchors stand this far above the ground, in Earth radii, so that the globe never covers them. */
export const ANCHOR_LIFT = 0.004;

/** Earth-centred metres of a place in the layout, given in units of the layout. */
export const inLayout = (x: number, y: number, z: number, out = new Vector3()): Vector3 =>
	out.set(x, y, z).multiplyScalar(GRAPH_SCALE * EARTH_RADIUS);

/** Earth-centred metres of an anchor on the globe. */
export const atAnchor = (lat: number, lon: number, out = new Vector3()): Vector3 =>
	geoToUnit(lat, lon, out).multiplyScalar(EARTH_RADIUS * (1 + ANCHOR_LIFT));

/**
 * Share of its way from the anchor to the layout that a network has gone when the whole graph has gone
 * `morph`: those nearest to AS15169 set out first. The shader of the drawing does the same.
 */
export function morphOf(morph: number, hops: number): number {
	const start = 0.4 * Math.min(hops, 4) / 4;
	const x = Math.min(1, Math.max(0, (morph - start) / 0.6));
	return x * x * (3 - 2 * x);
}
