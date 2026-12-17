import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import shape from '#lib/data/divide-shape.json';
import { GraphExplorer, NetworkPicker, positionOf, exploreGraph, graphFor } from '#lib/divide/graph-explore.ts';
import { ANCHOR_LIFT, blendGraph, GRAPH_SCALE, GRAPH_STILL } from '#lib/divide/graph.ts';
import {
	adjacencyOf,
	readLinks,
	readNames,
	readNodes,
	readOpening,
	TOPOLOGY_FILES,
	type Topology
} from '#lib/divide/topology.ts';
import { View } from '#lib/engine/view.ts';
import { EARTH_RADIUS } from '#lib/physics/facts.ts';
import { makeFrame } from '#lib/tour/frame.ts';

const file = (name: string): ArrayBuffer => {
	const bytes = readFileSync(`static/${name}`);
	return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
};
const summary = JSON.parse(readFileSync('data/processed/part-08/topology/summary.json', 'utf8'));
const fig = shape.figures;
const GOOGLE = 15169;
/** Recognisable networks that are not direct neighbours of AS15169 in the data. */
const TWO_AWAY = [13335, 16509, 8075, 32934];

let topology: Topology;
let names: readonly string[];
let explorer: GraphExplorer;
let row: (asn: number) => number;

beforeAll(() => {
	topology = { nodes: readNodes(file(TOPOLOGY_FILES.nodes)), links: readLinks(file(TOPOLOGY_FILES.links)) };
	names = readNames(file(TOPOLOGY_FILES.names));
	explorer = new GraphExplorer(topology, names);
	row = (asn) => explorer.rowOf(asn);
});

describe('the files of the AS graph', () => {
	it('read back as the counts of the data say', () => {
		const n = topology.nodes;
		expect(n.count).toBe(summary.ases);
		expect(names).toHaveLength(summary.ases);
		expect(n.snapshot).toBe('2026-12-01');
		// Every link counted from both ends: CAIDA's whole list, though only a part of it is shipped.
		let ends = 0;
		let leaves = 0;
		for (let r = 0; r < n.count; r++) {
			const degree = n.providers[r]! + n.customers[r]! + n.peers[r]!;
			ends += degree;
			if (degree === 1) leaves++;
		}
		expect(ends).toBe(2 * summary.links);
		expect(leaves).toBe(summary.ases_with_degree_1);
		expect(Math.max(...n.cone)).toBe(fig.largestCone.value);
		const hops = new Map<number, number>();
		for (const h of n.hops) hops.set(h, (hops.get(h) ?? 0) + 1);
		for (const [h, count] of Object.entries(summary.hops_from_as15169)) expect(hops.get(Number(h)), h).toBe(count);
		expect(shape.rings).toEqual([1, 318, 33_745, 42_678, 4_863, 356, 32, 1]);
		let anchorless = 0;
		for (const lat of n.lat) if (Number.isNaN(lat)) anchorless++;
		expect(anchorless).toBe(summary.ases_without_anchor);
	});
	it('hold only the links that the pictures draw, by level of detail', () => {
		const { tiers } = topology.links;
		expect(tiers.map((t) => t.count)).toEqual([fig.drawnTier0.value, fig.drawnTier1.value, fig.drawnTier2.value]);
		expect(fig.drawnTier0.value + fig.drawnTier1.value + fig.drawnTier2.value).toBe(fig.drawnLinks.value);
		expect(fig.drawnLinks.value).toBeLessThan(summary.links / 2);
		for (const t of tiers) {
			for (let k = 0; k < t.count; k++) {
				if (!(t.lo[k]! < t.hi[k]!)) throw new Error(`link ${k}: ${t.lo[k]} ${t.hi[k]}`);
				if (k && t.hi[k]! < t.hi[k - 1]!) throw new Error('not in reveal order');
			}
			// Revealing k rows draws a prefix of the links.
			expect(t.upTo[0]).toBe(0);
			expect(t.upTo[topology.nodes.count]).toBe(t.count);
		}
		// Peers carry no kind; provider links say which end provides.
		expect(new Set(tiers[2].kind)).toEqual(new Set([0]));
		expect([...new Set(tiers[0].kind)].sort()).toEqual([1, 2]);
	});
	it('ship AS names and no organisations', () => {
		for (const name of Object.values(TOPOLOGY_FILES)) {
			const text = readFileSync(`static/${name}`).toString('latin1');
			expect(text, name).not.toMatch(/org_name|org_id|organisation"/);
		}
		const csv = gunzipSync(readFileSync('data/processed/part-08/topology/nodes.csv.gz')).toString('utf8');
		expect(csv.split('\n', 1)[0]).not.toMatch(/org/);
		expect(names[0]).toBe('GOOGLE');
		// The organisations that are named were each checked: companies, not people.
		expect(shape.named.find((n) => n.asn === GOOGLE)!.organisation).toBe('Google LLC');
		expect(shape.named.every((n) => n.organisation.length > 0)).toBe(true);
	});
	it('open with AS15169 and its neighbours, in order of their customer cone', () => {
		const open = readOpening(file(TOPOLOGY_FILES.open));
		expect(open.count).toBe(fig.ring1.value + 1);
		expect(open.asn[0]).toBe(GOOGLE);
		expect(open.names[0]).toBe('GOOGLE');
		const n = topology.nodes;
		for (let r = 0; r < open.count; r++) {
			expect(open.asn[r]).toBe(n.asn[r]);
			expect(n.hops[r]).toBe(r === 0 ? 0 : 1);
			if (r > 1) expect(open.cone[r - 1]!).toBeGreaterThanOrEqual(open.cone[r]!);
		}
		expect(n.hops[open.count]).toBe(2);
		expect(Array.from(open.asn.slice(1, 11))).toEqual([3356, 3257, 1299, 6453, 2914, 6939, 6461, 6762, 3491, 9002]);
		// The links among them are those of the whole file, in the same order.
		const all = topology.links.tiers.flatMap((t, tier) =>
			Array.from({ length: t.upTo[open.count]! }, (_, k) => `${t.lo[k]}-${t.hi[k]}-${tier}-${t.kind[k]}`)
		);
		const opened = Array.from(open.from, (f, k) => `${f}-${open.to[k]}-${open.tier[k]}-${open.kind[k]}`);
		expect(opened).toEqual(all);
		expect(shape.reveal).toEqual([1, 10, 50, 318]);
	});
});

describe('AS15169 in the graph', () => {
	it('has its 318 observed links, all shipped, with their inferred types', () => {
		const list = explorer.neighbours(0);
		expect(list).toHaveLength(fig.googleLinks.value);
		const by = (r: string) => list.filter((n) => n.relation === r).length;
		expect([by('peer'), by('customer'), by('provider')]).toEqual([292, 19, 7]);
		expect(list.filter((n) => n.relation === 'provider').map((n) => n.asn).sort((a, b) => a - b)).toEqual([
			3356, 6453, 6762, 12956, 52468, 203291, 214292
		]);
		expect(list.every((n) => n.row >= 1 && n.row <= 318)).toBe(true);
		const info = explorer.info(0);
		expect(info).toMatchObject({ asn: GOOGLE, name: 'GOOGLE', organisation: 'Google LLC', country: 'US', cone: 20 });
		expect(info.neighbours).toBe(318);
		expect(info.shown).toBe(318);
		expect(info.google).toBe(true);
	});
	it('is not linked to Cloudflare, Amazon, Microsoft or Meta, which are two links away', () => {
		const { start, other } = adjacencyOf(topology);
		const direct = new Set(Array.from(other.subarray(start[0], start[1])));
		for (const asn of TWO_AWAY) {
			expect(direct.has(row(asn)), String(asn)).toBe(false);
			expect(topology.nodes.hops[row(asn)], String(asn)).toBe(2);
			const path = explorer.pathFromGoogle(row(asn));
			expect(path.shortest).toBe(true);
			expect(path.rows).toHaveLength(3);
		}
		// The paths that the scene shows are observed: each of their links is in the files.
		for (const path of shape.paths) {
			expect(path.rows[0]).toBe(0);
			for (let k = 1; k < path.rows.length; k++) {
				const [a, b] = [path.rows[k - 1]!, path.rows[k]!];
				expect(Array.from(other.subarray(start[a], start[a + 1])), path.id).toContain(b);
			}
			expect(path.twoLinkPaths).toBeGreaterThan(200);
		}
	});
	it('is marked as Google only with the networks that Google names itself', () => {
		const marked = topology.nodes.asn.filter((_, r) => (topology.nodes.flags[r]! & 1) === 1);
		expect([...marked].every((asn) => shape.googleOwn.includes(asn))).toBe(true);
		expect(marked).toContain(GOOGLE);
		for (const asn of [151231, 16591, 64269]) if (row(asn) >= 0) expect(explorer.info(row(asn)).google).toBe(false);
	});
});

describe('the topology explorer', () => {
	it('finds networks by number and by name', () => {
		expect(explorer.search('15169')[0]).toBe(0);
		expect(explorer.search('AS15169')[0]).toBe(0);
		expect(explorer.search(' as 3356 ')[0]).toBe(row(3356));
		expect(explorer.search('google')[0]).toBe(0);
		expect(explorer.search('cloudflare')).toContain(row(13335));
		expect(explorer.search('hurricane')).toContain(row(6939));
		// By the organisations that were checked, where the AS name says something else.
		expect(explorer.search('level 3 parent')).toContain(row(3356));
		expect(explorer.search('1516', 20)).toContain(0);
		expect(explorer.search('')).toEqual([]);
		expect(explorer.search('no network has this name at all')).toEqual([]);
		expect(explorer.search('google', 3)).toHaveLength(3);
	});
	it('answers within a few milliseconds over all networks', () => {
		const started = performance.now();
		for (const q of ['tele', 'net', 'AS7', 'cable']) explorer.search(q);
		expect((performance.now() - started) / 4).toBeLessThan(150);
	});
	it('tells CAIDA’s counts and lists the shipped neighbours', () => {
		const lumen = row(3356);
		const info = explorer.info(lumen);
		expect(info.organisation).toBe('Level 3 Parent, LLC');
		expect(info.neighbours).toBe(info.providers + info.customers + info.peers);
		expect(info.shown).toBeLessThanOrEqual(info.neighbours);
		expect(explorer.neighbours(lumen)).toHaveLength(info.shown);
		expect(explorer.neighbours(lumen, 'customer').every((n) => n.relation === 'customer')).toBe(true);
		// Unchecked organisations are not shown.
		expect(explorer.info(row(24482)).organisation).toBeNull();
	});
	it('finds a path from Google to every network', () => {
		const n = topology.nodes;
		const { start, other } = adjacencyOf(topology);
		let shortest = 0;
		let none = 0;
		for (let r = 0; r < n.count; r += 97) {
			const { rows, shortest: same } = explorer.pathFromGoogle(r);
			// A few networks have no drawn link at all (`drawnNone`): no path, rather than a wrong one.
			if (!rows.length) {
				none++;
				expect(same).toBe(false);
				continue;
			}
			expect(rows[0]).toBe(0);
			expect(rows.at(-1)).toBe(r);
			for (let k = 1; k < rows.length; k++)
				expect(Array.from(other.subarray(start[rows[k - 1]!], start[rows[k - 1]! + 1]))).toContain(rows[k]);
			if (same) {
				expect(rows.length - 1).toBe(n.hops[r]);
				shortest++;
			}
		}
		expect(shortest).toBeGreaterThan(0.9 * Math.ceil(n.count / 97));
		expect(none).toBeLessThan(0.01 * Math.ceil(n.count / 97));
		expect(explorer.pathFromGoogle(0)).toEqual({ rows: [0], shortest: true });
	});
	it('lists countries and their networks', () => {
		const countries = explorer.countries();
		const us = countries.find((c) => c.code === 'US')!;
		expect(us.count).toBe(fig.usNetworks.value);
		expect(countries[0]!.code).toBe('US');
		expect(explorer.inCountry(us.index)).toHaveLength(us.count);
	});
	it('picks the network under the pointer', () => {
		const frame = makeFrame(1440, 900);
		const view = new View();
		view.width = 1440;
		view.height = 900;
		const picture = exploreGraph(frame, {});
		view.update(picture.pose);
		const picker = new NetworkPicker(topology.nodes);
		const drawn = { morph: 1, reveal: topology.nodes.count, earth: 0 };
		const at = view.project(positionOf(topology.nodes, row(3356), 1), new Vector3());
		const picked = picker.pick(view, at.x, at.y, drawn, 3);
		expect(picked).toBeGreaterThanOrEqual(0);
		const there = view.project(positionOf(topology.nodes, picked, 1), new Vector3());
		expect(Math.hypot(there.x - at.x, there.y - at.y)).toBeLessThanOrEqual(3);
		expect(picker.pick(view, -50, -50, drawn)).toBe(-1);
		// Only what is revealed can be picked.
		expect(picker.pick(view, at.x, at.y, { ...drawn, reveal: 1 }, 2)).toBe(-1);
	});
	it('places networks at their anchors and in the layout', () => {
		const n = topology.nodes;
		expect(positionOf(n, 0, 0).length() / EARTH_RADIUS).toBeCloseTo(1 + ANCHOR_LIFT, 9);
		const [x, y, z] = shape.named[0]!.layout;
		expect(positionOf(n, 0, 1).distanceTo(new Vector3(x, y, z).multiplyScalar(GRAPH_SCALE * EARTH_RADIUS))).toBeLessThan(
			1e-3 * EARTH_RADIUS
		);
	});
	it('makes the state of the drawing for a choice, and keeps choices when blending', () => {
		expect(graphFor({ selected: 5 })).toMatchObject({ selected: 5, focus: 1, morph: 1, veil: 1 });
		expect(graphFor({ geography: true })).toMatchObject({ morph: 0, veil: 0, web: 0 });
		const out = { ...GRAPH_STILL };
		blendGraph(GRAPH_STILL, graphFor({ selected: 7, country: 3 }), 0.2, out);
		expect(out).toMatchObject({ selected: 7, country: 3 });
		blendGraph(graphFor({ selected: 7 }), graphFor({ selected: 9 }), 0.4, out);
		expect(out.selected).toBe(7);
		blendGraph(graphFor({ selected: 7 }), graphFor({ selected: 9 }), 0.6, out);
		expect(out.selected).toBe(9);
	});
});
