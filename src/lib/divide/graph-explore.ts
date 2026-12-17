/**
 * The topology explorer of Explore (SPEC §11.8): search a network by number or name, choose it, see
 * its neighbours with the inferred type of each link, a path to it from Google's main network, and the
 * networks of one country. All of it works on the files of `topology.ts` in the browser; nothing is
 * asked of any server, and nothing about the visitor's own network is looked up.
 *
 * Neighbours are those of the links that this page ships (`topology.ts`), which are not CAIDA's whole
 * list: `NetworkInfo` gives CAIDA's counts beside them, and the panel says that the full list is CAIDA's.
 *
 * What draws it is `actors/divide-graph.ts`, driven by the state `divide.graph`: `exploreGraph` makes
 * that state and the camera for a choice; `NetworkPicker` finds the network under the pointer.
 */
import { Quaternion, Vector3 } from 'three';
import shape from '../data/divide-shape.json';
import { over } from '../ocean/globe-views';
import { EARTH_RADIUS } from '../physics/facts';
import type { Frame } from '../tour/frame';
import { globeDistance, makeFrame } from '../tour/frame';
import type { Step, Where } from '../tour/step';
import { type Room, roomBeside } from '../travel/camera';
import { hub } from '../tour/divide-common';
import { DEG, geoToUnit } from '../world/math';
import { FOV_DEG, type Pose } from '../world/pose';
import { ANCHOR_LIFT, type Graph, GRAPH_SCALE, GRAPH_STILL, inLayout, morphOf } from './graph';
import { DIVIDE_STILL } from './state';
import { adjacencyOf, loaded, type Nodes, RELATIONS, type Relation, type TierId, type Topology } from './topology';

export const GOOGLE_ROW = 0;

/** What the panel says about one network. Counts are CAIDA's, over all of its links. */
export interface NetworkInfo {
	row: number;
	asn: number;
	/** The AS name of the registry. */
	name: string;
	/** Only for the networks whose organisation was checked by hand (`divide-shape.json`), else null. */
	organisation: string | null;
	/** Code of the country of registration, as CAIDA's organisation file gives it; '' where there is none. */
	country: string;
	/** Links on the shortest observed path from AS15169. */
	hops: number;
	cone: number;
	providers: number;
	customers: number;
	/** Peers seen in routes and at exchange route servers; of them `exchangeOnly` only at the latter. */
	peers: number;
	exchangeOnly: number;
	/** All observed neighbours in CAIDA's data. */
	neighbours: number;
	/** Of those, the links that this page holds and can list. */
	shown: number;
	/** One of the networks that Google names itself. */
	google: boolean;
	snapshot: string;
}

export interface Neighbour {
	row: number;
	asn: number;
	name: string;
	/** What the neighbour is to the network, as inferred. */
	relation: Relation;
	/** Level of detail of the link (0 to 2), which decides at which quality it is drawn. */
	tier: TierId;
	cone: number;
}

export interface Country {
	/** Index in the list of the files, which `divide.graph.country` takes. */
	index: number;
	code: string;
	count: number;
}

const ORGANISATIONS = new Map(shape.named.map((n) => [n.asn, n.organisation]));
const SEARCHABLE = shape.named.map((n) => ({ asn: n.asn, text: n.organisation.toLowerCase() }));

export class GraphExplorer {
	readonly nodes: Nodes;
	readonly #topology: Topology;
	readonly #names: readonly string[];
	readonly #lower: readonly string[];
	readonly #rows = new Map<number, number>();

	constructor(topology: Topology, names: readonly string[]) {
		this.#topology = topology;
		this.nodes = topology.nodes;
		this.#names = names;
		this.#lower = names.map((n) => n.toLowerCase());
		this.nodes.asn.forEach((asn, row) => this.#rows.set(asn, row));
	}

	/** The row of an AS number, or −1 where it is not in the graph. */
	rowOf(asn: number): number {
		return this.#rows.get(asn) ?? -1;
	}

	name(row: number): string {
		return this.#names[row] ?? '';
	}

	/**
	 * Rows that answer a query, best first: an AS number ("15169", "AS15169") exactly, then numbers that
	 * begin with it; or names that are, begin with, have a word beginning with, or contain the words of
	 * the query. Equal answers go by customer cone. Organisations are searched only where they were checked.
	 */
	search(query: string, limit = 8): number[] {
		const q = query.trim().toLowerCase();
		if (!q) return [];
		const cone = this.nodes.cone;
		const byCone = (a: number, b: number) => cone[b]! - cone[a]! || a - b;
		const number = /^(?:as\s*)?(\d{1,10})$/.exec(q);
		if (number) {
			const digits = number[1]!;
			const exact = this.rowOf(Number(digits));
			const begins: number[] = [];
			this.nodes.asn.forEach((asn, row) => {
				if (row !== exact && String(asn).startsWith(digits)) begins.push(row);
			});
			begins.sort(byCone);
			return [...(exact >= 0 ? [exact] : []), ...begins].slice(0, limit);
		}
		const words = q.split(/\s+/);
		const scored: [number, number][] = [];
		const rank = (text: string): number => {
			if (!words.every((w) => text.includes(w))) return -1;
			if (text === q) return 0;
			if (text.startsWith(q)) return 1;
			if (words.every((w) => new RegExp(`(^|[^a-z0-9])${escape(w)}`).test(text))) return 2;
			return 3;
		};
		this.#lower.forEach((text, row) => {
			const r = rank(text);
			if (r >= 0) scored.push([row, r]);
		});
		for (const { asn, text } of SEARCHABLE) {
			const row = this.rowOf(asn);
			const r = rank(text);
			if (row < 0 || r < 0) continue;
			const known = scored.find(([s]) => s === row);
			if (known) known[1] = Math.min(known[1], r);
			else scored.push([row, r]);
		}
		scored.sort(([a, ra], [b, rb]) => ra - rb || byCone(a, b));
		return scored.slice(0, limit).map(([row]) => row);
	}

	info(row: number): NetworkInfo {
		const n = this.nodes;
		const asn = n.asn[row]!;
		const { start } = adjacencyOf(this.#topology);
		return {
			row,
			asn,
			name: this.name(row),
			organisation: ORGANISATIONS.get(asn) ?? null,
			country: n.countries[n.country[row]!] ?? '',
			hops: n.hops[row]!,
			cone: n.cone[row]!,
			providers: n.providers[row]!,
			customers: n.customers[row]!,
			peers: n.peers[row]!,
			exchangeOnly: n.lg[row]!,
			neighbours: n.providers[row]! + n.customers[row]! + n.peers[row]!,
			shown: start[row + 1]! - start[row]!,
			google: (n.flags[row]! & 1) === 1,
			snapshot: n.snapshot
		};
	}

	/** The neighbours that this page can list: providers, then customers, then peers, each by cone. */
	neighbours(row: number, only?: Relation): Neighbour[] {
		const { start, other, relation, tier } = adjacencyOf(this.#topology);
		const out: Neighbour[] = [];
		for (let k = start[row]!; k < start[row + 1]!; k++) {
			const r = RELATIONS[relation[k]!]!;
			if (only && r !== only) continue;
			const o = other[k]!;
			out.push({
				row: o,
				asn: this.nodes.asn[o]!,
				name: this.name(o),
				relation: r,
				tier: tier[k] as TierId,
				cone: this.nodes.cone[o]!
			});
		}
		const order: Record<Relation, number> = { provider: 0, customer: 1, peer: 2 };
		return out.sort((a, b) => order[a.relation] - order[b.relation] || b.cone - a.cone || a.row - b.row);
	}

	/**
	 * A shortest observed path from AS15169 to a network over the links that this page holds: rows from
	 * row 0 to `row`. Where those links hold no path as short as CAIDA's whole list, the shortest one
	 * they do hold; `shortest` says which. No rows where the network has no drawn path to AS15169 at all.
	 */
	pathFromGoogle(row: number): { rows: number[]; shortest: boolean } {
		const { start, other } = adjacencyOf(this.#topology);
		const hops = this.nodes.hops;
		// Down the rings: each step to the earliest revealed neighbour one link nearer.
		const rows = [row];
		for (let at = row; at !== GOOGLE_ROW; ) {
			let next = -1;
			for (let k = start[at]!; k < start[at + 1]!; k++) {
				const o = other[k]!;
				if (hops[o] === hops[at]! - 1 && (next < 0 || o < next)) next = o;
			}
			if (next < 0) return { rows: this.#search(row), shortest: false };
			rows.push((at = next));
		}
		return { rows: rows.reverse(), shortest: true };
	}

	/** Breadth-first from AS15169 over the links of this page. */
	#search(target: number): number[] {
		const { start, other } = adjacencyOf(this.#topology);
		const before = new Int32Array(this.nodes.count).fill(-1);
		before[GOOGLE_ROW] = GOOGLE_ROW;
		const queue = new Uint32Array(this.nodes.count);
		let [head, tail] = [0, 0];
		queue[tail++] = GOOGLE_ROW;
		while (head < tail && before[target] === -1) {
			const at = queue[head++]!;
			for (let k = start[at]!; k < start[at + 1]!; k++) {
				const o = other[k]!;
				if (before[o] === -1) {
					before[o] = at;
					queue[tail++] = o;
				}
			}
		}
		if (before[target] === -1) return [];
		const path = [target];
		while (path.at(-1) !== GOOGLE_ROW) path.push(before[path.at(-1)!]!);
		return path.reverse();
	}

	/** Countries of registration with the number of networks of each, most first. */
	countries(): Country[] {
		const counts = new Uint32Array(this.nodes.countries.length);
		for (const c of this.nodes.country) counts[c]!++;
		return this.nodes.countries
			.map((code, index) => ({ index, code, count: counts[index]! }))
			.filter((c) => c.code !== '' && c.count > 0)
			.sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));
	}

	/** Rows of the networks registered in a country, by the index of `countries()`. */
	inCountry(index: number): number[] {
		const rows: number[] = [];
		this.nodes.country.forEach((c, row) => {
			if (c === index) rows.push(row);
		});
		return rows;
	}
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ── Places ──────────────────────────────────────────────────────────────────

/** Earth-centred metres of a network when the graph has gone `morph` of its way into the layout. */
export function positionOf(nodes: Nodes, row: number, morph: number, out = new Vector3()): Vector3 {
	const [x, y, z] = [nodes.layout[3 * row]!, nodes.layout[3 * row + 1]!, nodes.layout[3 * row + 2]!];
	const layout = _layout.set(x, y, z).multiplyScalar(GRAPH_SCALE * EARTH_RADIUS);
	const lat = nodes.lat[row]!;
	if (Number.isNaN(lat)) return out.copy(layout);
	const anchor = geoToUnit(lat, nodes.lon[row]!, out).multiplyScalar(EARTH_RADIUS * (1 + ANCHOR_LIFT));
	return anchor.lerp(layout, morphOf(morph, nodes.hops[row]!));
}
const _layout = new Vector3();

/** What a picker needs of the camera: `View` of the engine. */
export interface Viewer {
	readonly width: number;
	readonly height: number;
	readonly position: Vector3;
	readonly quat: Quaternion;
	project(world: Vector3, out: Vector3): Vector3;
	behindEarth(world: Vector3): boolean;
}

/** How the graph is drawn at the moment: from `divide.graph`. */
export interface Drawn {
	morph: number;
	reveal: number;
	/** The solid Earth hides what lies behind it: 1 − veil. */
	earth: number;
}

/**
 * The network under the pointer. Every shown network is projected once for a camera into a grid of
 * cells of the window, so that a question looks only at the cells around the pointer; the grid is made
 * again when the camera or the drawing changes.
 */
export class NetworkPicker {
	static readonly CELL = 24;
	readonly #nodes: Nodes;
	#key = '';
	#x = new Float32Array(0);
	#y = new Float32Array(0);
	#start = new Uint32Array(0);
	#rows = new Uint32Array(0);
	#cols = 0;
	#lines = 0;

	constructor(nodes: Nodes) {
		this.#nodes = nodes;
	}

	/** The row nearest to the pointer within `reach` CSS pixels, or −1. */
	pick(view: Viewer, x: number, y: number, drawn: Drawn, reach = 10): number {
		this.#index(view, drawn);
		const C = NetworkPicker.CELL;
		const [c0, c1] = [Math.floor((x - reach) / C), Math.floor((x + reach) / C)];
		const [r0, r1] = [Math.floor((y - reach) / C), Math.floor((y + reach) / C)];
		let [best, bestD] = [-1, reach * reach];
		for (let r = Math.max(0, r0); r <= Math.min(this.#lines - 1, r1); r++)
			for (let c = Math.max(0, c0); c <= Math.min(this.#cols - 1, c1); c++) {
				const cell = r * this.#cols + c;
				for (let k = this.#start[cell]!; k < this.#start[cell + 1]!; k++) {
					const row = this.#rows[k]!;
					const d = (this.#x[row]! - x) ** 2 + (this.#y[row]! - y) ** 2;
					if (d < bestD || (d === bestD && best >= 0 && this.#nodes.cone[row]! > this.#nodes.cone[best]!)) {
						[best, bestD] = [row, d];
					}
				}
			}
		return best;
	}

	#index(view: Viewer, drawn: Drawn): void {
		const p = view.position;
		const q = view.quat;
		const key = [p.x, p.y, p.z, q.x, q.y, q.z, q.w, view.width, view.height, drawn.morph, drawn.reveal, drawn.earth > 0.5].join();
		if (key === this.#key) return;
		this.#key = key;
		const nodes = this.#nodes;
		const count = Math.min(nodes.count, Math.ceil(drawn.reveal));
		const C = NetworkPicker.CELL;
		this.#cols = Math.ceil(view.width / C);
		this.#lines = Math.ceil(view.height / C);
		const cells = this.#cols * this.#lines;
		if (this.#x.length < nodes.count) {
			this.#x = new Float32Array(nodes.count);
			this.#y = new Float32Array(nodes.count);
		}
		const cellOf = new Int32Array(count).fill(-1);
		const counts = new Uint32Array(cells + 1);
		for (let row = 0; row < count; row++) {
			const at = positionOf(nodes, row, drawn.morph, _at);
			// Without an anchor a network is drawn only on its way into the layout.
			if (Number.isNaN(nodes.lat[row]!) && morphOf(drawn.morph, nodes.hops[row]!) < 0.5) continue;
			if (drawn.earth > 0.5 && view.behindEarth(at)) continue;
			view.project(at, _p);
			if (_p.z <= 0 || _p.x < 0 || _p.y < 0 || _p.x >= view.width || _p.y >= view.height) continue;
			this.#x[row] = _p.x;
			this.#y[row] = _p.y;
			const cell = Math.floor(_p.y / C) * this.#cols + Math.floor(_p.x / C);
			cellOf[row] = cell;
			counts[cell + 1]!++;
		}
		for (let c = 0; c < cells; c++) counts[c + 1]! += counts[c]!;
		const fill = counts.slice(0, cells);
		const rows = new Uint32Array(counts[cells]!);
		for (let row = 0; row < count; row++) if (cellOf[row]! >= 0) rows[fill[cellOf[row]!]!++] = row;
		this.#start = counts;
		this.#rows = rows;
	}
}
const _at = new Vector3();
const _p = new Vector3();

let picker: NetworkPicker | null = null;
let picked: Nodes | null = null;

/**
 * The row of the network under a point of the window within `reach` pixels, or −1: for the camera of
 * the engine and the graph as it is drawn. Nothing can be picked before the files of the graph are there.
 */
export function networkAt(view: Viewer, graph: Graph, x: number, y: number, reach: number): number {
	const nodes = loaded.topology?.nodes;
	if (!nodes || graph.presence < 0.5) return -1;
	if (picked !== nodes) [picker, picked] = [new NetworkPicker(nodes), nodes];
	return picker!.pick(view, x, y, { morph: graph.morph, reveal: graph.reveal, earth: 1 - graph.veil }, reach);
}

// ── Pictures ────────────────────────────────────────────────────────────────

type Picture = ReturnType<Step['compose']>;

/**
 * Where the camera looks at the whole graph from. Of all directions around the layout, in this one the
 * few networks far out lie across the window and not along one thin arm, so that the whole graph fits
 * beside the text at nearly the largest size, on wide and on tall windows alike; Google's network lies
 * on the near side of the dense middle. A display choice, worked out on the layout.
 */
export const GRAPH_FROM = { lat: -40, lon: -155 };
/** The same for a tall window, where the width of the window is what limits the picture. */
const GRAPH_FROM_TALL = { lat: -50, lon: -140 };
/** Further away than this, in metres, the Earth and the Moon get their names, which do not belong here. */
const FARTHEST = 1.3e8;

/** The networks farthest out in many directions (`build_shape.py`): who holds these holds the whole graph. */
const HULL = shape.layout.hull.map(([x, y, z]) => inLayout(x!, y!, z!));
const HALF_TAN = Math.tan((FOV_DEG / 2) * DEG);

/**
 * The nearest camera from `GRAPH_FROM` that has every network of the layout in the room beside the
 * text, with a margin of `margin` of that room on each side. A tall window leaves the narrow room no
 * margin, and on a phone the outermost few networks may still touch its edges: the camera stays near
 * enough for the Earth and the Moon to keep their names to themselves.
 */
export function graphPose(frame: Frame, room: Room = roomBeside(frame), margin = frame.portrait ? 0 : 0.03): Pose {
	const { quat } = over(frame, { ...(frame.portrait ? GRAPH_FROM_TALL : GRAPH_FROM), size: 1 }, room);
	const right = new Vector3(1, 0, 0).applyQuaternion(quat);
	const up = new Vector3(0, 1, 0).applyQuaternion(quat);
	const back = new Vector3(0, 0, 1).applyQuaternion(quat);
	const axes = HULL.map((p) => [p.dot(right), p.dot(up), p.dot(back)] as const);
	const middle = [0, 1, 2].map((k) => {
		const v = axes.map((a) => a[k]!);
		return (Math.min(...v) + Math.max(...v)) / 2;
	});
	const corners = axes.map(([x, y, z]) => [x - middle[0]!, y - middle[1]!, z - middle[2]!] as const);
	const reach = (dist: number) => {
		let [l, r, b, t] = [Infinity, -Infinity, Infinity, -Infinity];
		for (const [x, y, z] of corners) {
			const depth = Math.max(dist - z, 1);
			const u = x / depth / (2 * HALF_TAN * frame.aspect);
			const v = y / depth / (2 * HALF_TAN);
			[l, r, b, t] = [Math.min(l, u), Math.max(r, u), Math.min(b, v), Math.max(t, v)];
		}
		return { l, r, b, t };
	};
	const wide = (room.right - room.left) * (1 - 2 * margin);
	const high = (room.bottom - room.top) * (1 - 2 * margin);
	// The farthest network is closer than this to the middle; the camera stands beyond it.
	const outer = Math.max(...corners.map(([x, y, z]) => Math.hypot(x, y, z)));
	let [near, far] = [outer * 1.01, outer * 1e3];
	for (let i = 0; i < 48; i++) {
		const dist = Math.sqrt(near * far);
		const s = reach(dist);
		if (s.r - s.l <= wide && s.t - s.b <= high) far = dist;
		else near = dist;
	}
	const dist = Math.min(far, FARTHEST);
	const s = reach(dist);
	return {
		focus: right
			.clone()
			.multiplyScalar(middle[0]!)
			.addScaledVector(up, middle[1]!)
			.addScaledVector(back, middle[2]!),
		dist,
		quat,
		shiftX: (room.left + room.right) / 2 - 0.5 - (s.l + s.r) / 2,
		shiftY: 0.5 - (room.top + room.bottom) / 2 - (s.b + s.t) / 2
	};
}

/** The shift of the camera that puts what it looks at in the middle of a room. */
const middleOf = (room: Room) => ({
	shiftX: (room.left + room.right) / 2 - 0.5,
	shiftY: 0.5 - (room.top + room.bottom) / 2
});

/**
 * Where Google's name stands in the layout, seen from `GRAPH_FROM`. Its place there lies within the
 * sphere of the Earth, which hides names behind it even when it is not drawn; so the name stands a
 * little towards the camera, on the line of sight, where it covers nearly the same point of the picture.
 */
export const GOOGLE_GRAPH_MARK: Where = (() => {
	const google = shape.named.find(({ id }) => id === 'google')!;
	const [x, y, z] = google.layout as [number, number, number];
	const back = new Vector3(0, 0, 1).applyQuaternion(over(makeFrame(1440, 900), { ...GRAPH_FROM, size: 1 }).quat);
	const at = inLayout(x, y, z).addScaledVector(back, 1.6 * EARTH_RADIUS);
	const u = at.clone().normalize();
	const [lat, lon] = [Math.asin(u.y) / DEG, Math.atan2(-u.z, u.x) / DEG];
	return { lat, lon, up: at.length() - EARTH_RADIUS };
})();

/** The whole graph, or with `geography` the whole Earth with every network at its anchor. */
export function overviewPose(frame: Frame, geography = false): Pose {
	if (!geography) return graphPose(frame);
	const room = roomBeside(frame);
	const fraction = Math.min((room.right - room.left) * frame.aspect * 1.04, (room.bottom - room.top) * 1.06);
	return { ...over(frame, { ...GRAPH_FROM, size: 1 }), dist: globeDistance(fraction, EARTH_RADIUS * 1.08) };
}

/**
 * Close to a chosen network, from the side of the overview: near enough to tell its neighbours apart,
 * never inside the sphere of the Earth.
 */
export function focusPose(
	frame: Frame,
	nodes: Nodes,
	row: number,
	geography = false,
	room: Room = roomBeside(frame)
): Pose {
	const whole = { ...overviewPose(frame, geography), ...middleOf(room) };
	const focus = positionOf(nodes, row, geography ? 0 : 1);
	const back = new Vector3(0, 0, 1).applyQuaternion(whole.quat);
	const along = focus.dot(back);
	const clear = 1.15 * EARTH_RADIUS;
	const disc = along * along - focus.lengthSq() + clear * clear;
	const outside = disc > 0 ? -along + Math.sqrt(disc) : 0;
	const near = geography ? 0.35 * EARTH_RADIUS : 0.9 * EARTH_RADIUS;
	return { ...whole, focus, dist: Math.max(near, outside) };
}

export interface Choice {
	/** Row of the chosen network, or −1. */
	selected?: number;
	/** Index of a country of the files whose networks stand out, or −1. */
	country?: number;
	/** The networks at their anchors on the globe instead of in the layout. */
	geography?: boolean;
	/** Look at the chosen network from close by. */
	close?: boolean;
}

/** The state of the drawing for a choice: what `View.compose` of Explore gives as `divide.graph`. */
export function graphFor({ selected = -1, country = -1, geography = false }: Choice): Graph {
	const chosen = selected >= 0;
	return {
		...GRAPH_STILL,
		presence: 1,
		reveal: shape.figures.networks.value,
		morph: geography ? 0 : 1,
		veil: geography ? 0 : 1,
		web: geography ? 0 : 1,
		google: 1,
		selected,
		focus: chosen ? 1 : 0,
		country,
		shown: country >= 0 ? 1 : 0,
		dim: chosen || country >= 0 ? 0.7 : 0
	};
}

/**
 * A whole picture for Explore: the picture between scenes, its people gone, and the graph as chosen.
 * `nodes` is needed only to stand close to a chosen network (`loaded.topology?.nodes` of `topology.ts`).
 */
export function exploreGraph(frame: Frame, choice: Choice = {}, nodes?: Nodes): Picture {
	const between = hub(frame);
	const divide = between.divide ?? DIVIDE_STILL;
	const { selected = -1, geography = false, close = false } = choice;
	const pose =
		close && nodes && selected >= 0 && selected < nodes.count
			? focusPose(frame, nodes, selected, geography)
			: overviewPose(frame, geography);
	return {
		...between,
		pose,
		divide: { ...divide, humanity: { ...divide.humanity, presence: 0 }, graph: graphFor(choice) }
	};
}
