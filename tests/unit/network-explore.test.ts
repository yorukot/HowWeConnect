/**
 * The map of networks in Explore: its topic and view, the pick of one network, the hand-over from the
 * last picture of "The shape of the Internet", search and selection, and the framing of the whole graph.
 */
import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import shape from '#lib/data/divide-shape.json';
import { focusPose, GraphExplorer, graphFor, graphPose, networkAt } from '#lib/divide/graph-explore.ts';
import { GRAPH_SCALE, inLayout } from '#lib/divide/graph.ts';
import { loaded, readLinks, readNames, readNodes, TOPOLOGY_FILES } from '#lib/divide/topology.ts';
import { Director } from '#lib/engine/director.ts';
import { View as Screen } from '#lib/engine/view.ts';
import { en } from '#lib/i18n/locales/en/index.ts';
import { EARTH_RADIUS } from '#lib/physics/facts.ts';
import { SHAPE, SHAPE_TIMES } from '#lib/tour/divide-shape.ts';
import { choicesFor, firstView, TOPICS, viewOfId } from '#lib/tour/explore.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { NETWORK_MAP, NETWORK_PICK, NETWORKS_TOPIC, pickedNetwork } from '#lib/tour/network-explore.ts';
import { roomBeside } from '#lib/travel/camera.ts';
import { roomBesideLists } from '#lib/tour/travel-explore.ts';
import { cameraPosition } from '#lib/world/pose.ts';

const file = (name: string): ArrayBuffer => {
	const bytes = readFileSync(`static/${name}`);
	return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
};
const FRAMES = [
	[1920, 1080],
	[1440, 900],
	[1280, 800],
	[768, 1024],
	[390, 844],
	[844, 390]
] as const;

let explorer: GraphExplorer;
beforeAll(() => {
	const topology = { nodes: readNodes(file(TOPOLOGY_FILES.nodes)), links: readLinks(file(TOPOLOGY_FILES.links)) };
	const names = readNames(file(TOPOLOGY_FILES.names));
	Object.assign(loaded, { topology, names });
	explorer = new GraphExplorer(topology, names);
});
afterAll(() => Object.assign(loaded, { topology: null, names: null }));

function settle(d: Director): void {
	for (let i = 0; i < 4000 && d.flying; i++) d.advance(1 / 30);
	expect(d.flying).toBe(false);
}
const map = () => viewOfId(NETWORK_MAP)!.view;

describe('the topic of the networks', () => {
	it('is a topic of Explore, with the map of networks first, in a group of its own', () => {
		expect(TOPICS.networks).toBe(NETWORKS_TOPIC);
		expect(firstView('networks').id).toBe(NETWORK_MAP);
		expect(viewOfId(NETWORK_MAP)?.topic.id).toBe('networks');
		for (const { views } of NETWORKS_TOPIC.groups) expect(views).toHaveLength(1);
		expect(map().packs).toContain('divide-graph');
		expect(en.ui).toHaveProperty(['explore.networks']);
		for (const { id } of NETWORKS_TOPIC.groups) expect(en.ui).toHaveProperty([`views.${id}`]);
		expect(en.ui).toHaveProperty(['view.network-map.about.chosen']);
	});
	it('picks one network by its row, and none for anything else', () => {
		const view = map();
		expect(view.pick).toEqual({ id: NETWORK_PICK, count: shape.figures.networks.value });
		expect(choicesFor(view, {})[NETWORK_PICK]).toBe(-1);
		expect(choicesFor(view, { [NETWORK_PICK]: 0 })[NETWORK_PICK]).toBe(0);
		expect(choicesFor(view, { [NETWORK_PICK]: 1234 })[NETWORK_PICK]).toBe(1234);
		for (const wrong of [-5, 0.5, shape.figures.networks.value, Number.NaN])
			expect(choicesFor(view, { [NETWORK_PICK]: wrong })[NETWORK_PICK]).toBe(-1);
		// A pick has no buttons: it is no choice of the list.
		expect(view.choices ?? []).toEqual([]);
	});
	it('draws the whole graph, and the chosen network with its links standing out', () => {
		const frame = makeFrame(1440, 900);
		const none = map().compose(frame, 0, choicesFor(map(), {}));
		expect(none.divide?.graph).toEqual(graphFor({}));
		expect(none.divide?.humanity.presence).toBe(0);
		expect(none.pose.dist).toBeCloseTo(graphPose(frame, roomBesideLists(frame)).dist, 0);
		const lumen = explorer.rowOf(3356);
		const one = map().compose(frame, 0, choicesFor(map(), { [NETWORK_PICK]: lumen }));
		expect(one.divide?.graph.selected).toBe(lumen);
		expect(one.divide?.graph.dim).toBeGreaterThan(0);
		const focus = focusPose(frame, loaded.topology!.nodes, lumen, false, roomBesideLists(frame));
		expect(one.pose.focus.distanceTo(focus.focus)).toBeLessThan(1);
		// The camera never stands inside the sphere of the Earth.
		expect(cameraPosition(one.pose, new Vector3()).length()).toBeGreaterThan(EARTH_RADIUS);
	});
	it('names Google’s network while none is chosen', () => {
		const names = map().names as (c: Record<string, number>) => readonly { id: string }[];
		expect(names({ [NETWORK_PICK]: -1 }).map((n) => n.id)).toEqual(['shape-google-graph']);
		expect(names({ [NETWORK_PICK]: 5 })).toEqual([]);
		expect(en.ui).toHaveProperty(['networks.shape-google-graph']);
	});
});

describe('exploring the map of networks', () => {
	it('opens from anywhere, and keeps the camera where it is when a network is chosen in the picture', () => {
		const d = new Director(1440, 900);
		d.open(NETWORK_MAP);
		settle(d);
		expect(d.topic).toBe('networks');
		expect(pickedNetwork(d.choices)).toBe(-1);
		const before = d.pose.focus.clone();
		const dist = d.pose.dist;
		const row = explorer.rowOf(1299);
		d.choose(NETWORK_PICK, row);
		settle(d);
		expect(pickedNetwork(d.choices)).toBe(row);
		expect(d.layers.divide.graph.selected).toBe(row);
		expect(d.pose.focus.distanceTo(before)).toBeLessThan(1);
		expect(d.pose.dist).toBeCloseTo(dist, 0);
		// Let go: the graph is whole again, and the camera still stays.
		d.choose(NETWORK_PICK, -1);
		settle(d);
		expect(d.layers.divide.graph.selected).toBe(-1);
		expect(d.layers.divide.graph.dim).toBe(0);
		expect(d.pose.dist).toBeCloseTo(dist, 0);
	});
	it('takes the camera to a network chosen from the search', () => {
		const d = new Director(1440, 900);
		d.open(NETWORK_MAP);
		settle(d);
		const row = explorer.search('15169')[0]!;
		expect(row).toBe(0);
		d.choose(NETWORK_PICK, explorer.rowOf(13335), true);
		settle(d);
		const at = focusPose(d.frame, loaded.topology!.nodes, explorer.rowOf(13335), false, roomBesideLists(d.frame));
		expect(d.pose.focus.distanceTo(at.focus)).toBeLessThan(1);
	});
	it('takes over the last picture of the scene, camera and all', () => {
		const step = SHAPE.find((s) => s.id === 'shape-topology')!;
		expect(step.view?.(0)).toBeUndefined();
		for (const time of [SHAPE_TIMES.T.settled, step.duration]) {
			expect(step.view?.(time)).toBe(NETWORK_MAP);
			const d = new Director(1440, 900);
			const index = d.machine.steps.findIndex((s) => s.id === step.id);
			d.machine.go(index, step.stops.indexOf(time));
			for (let i = 0; i < 600 && d.machine.blend < 1; i++) d.advance(1 / 30);
			const [pose, graph] = [structuredClone(d.pose), structuredClone(d.layers.divide.graph)];
			d.release();
			for (let i = 0; i < 60; i++) d.advance(1 / 30);
			expect(d.view?.id).toBe(NETWORK_MAP);
			expect(d.topic).toBe('networks');
			expect(d.pose.dist).toBeCloseTo(pose.dist, 0);
			expect(d.pose.focus.distanceTo(pose.focus)).toBeLessThan(1);
			expect(d.layers.divide.graph).toEqual(graph);
		}
	});
	it('finds the network under the pointer, and nothing before the graph is there', () => {
		const frame = makeFrame(1440, 900);
		const picture = map().compose(frame, 0, choicesFor(map(), {}));
		const screen = Object.assign(new Screen(), { width: 1440, height: 900 });
		screen.update(picture.pose);
		const graph = picture.divide!.graph;
		const google = inLayout(...(shape.named[0]!.layout as [number, number, number]));
		const p = screen.project(google, new Vector3());
		const row = networkAt(screen, graph, p.x, p.y, 4);
		expect(row).toBeGreaterThanOrEqual(0);
		expect(networkAt(screen, { ...graph, presence: 0 }, p.x, p.y, 4)).toBe(-1);
	});
});

describe('search and selection', () => {
	it('finds a network by its number and by its AS name, Google first for both', () => {
		expect(explorer.search('15169')[0]).toBe(0);
		expect(explorer.search('AS15169')[0]).toBe(0);
		expect(explorer.search(explorer.name(0))[0]).toBe(0);
		expect(explorer.search('3356').map((r) => loaded.topology!.nodes.asn[r])).toContain(3356);
	});
	it('lists as linked exactly the links that the chosen network has in the files', () => {
		for (const asn of [15169, 3356, 37468]) {
			const r = explorer.rowOf(asn);
			const info = explorer.info(r);
			expect(explorer.neighbours(r)).toHaveLength(info.shown);
			expect(info.shown).toBeLessThanOrEqual(info.neighbours);
		}
	});
	it('shows a path from Google only over links that the files hold', () => {
		const r = explorer.rowOf(13335);
		const { rows } = explorer.pathFromGoogle(r);
		expect(rows[0]).toBe(0);
		expect(rows.at(-1)).toBe(r);
		const linked = (a: number, b: number) => explorer.neighbours(a).some((n) => n.row === b);
		for (let i = 1; i < rows.length; i++) expect(linked(rows[i - 1]!, rows[i]!)).toBe(true);
	});
});

describe('the framing of the whole graph', () => {
	const hull = shape.layout.hull.map(([x, y, z]) => inLayout(x!, y!, z!));
	it('has every network inside the room beside the text on wide windows, and stays clear of the Moon', () => {
		for (const [width, height] of FRAMES) {
			const frame = makeFrame(width, height);
			for (const [room, pose] of [
				[roomBeside(frame), graphPose(frame)],
				[roomBesideLists(frame), graphPose(frame, roomBesideLists(frame))]
			] as const) {
				expect(pose.dist, `${width} × ${height}`).toBeLessThanOrEqual(1.3e8);
				if (frame.portrait) continue;
				const screen = Object.assign(new Screen(), { width, height });
				screen.update(pose);
				for (const p of hull) {
					const s = screen.project(p, new Vector3());
					expect(s.x / width, `${width} × ${height}`).toBeGreaterThan(room.left - 0.005);
					expect(s.x / width).toBeLessThan(room.right + 0.005);
					expect(s.y / height).toBeGreaterThan(room.top - 0.005);
					expect(s.y / height).toBeLessThan(room.bottom + 0.005);
				}
			}
		}
	});
	it('holds the networks farthest out, whom every other network lies within', () => {
		const nodes = loaded.topology!.nodes;
		let outer = 0;
		for (let r = 0; r < nodes.count; r++)
			outer = Math.max(outer, Math.hypot(nodes.layout[3 * r]!, nodes.layout[3 * r + 1]!, nodes.layout[3 * r + 2]!));
		const farthest = Math.max(...hull.map((p) => p.length())) / (GRAPH_SCALE * EARTH_RADIUS);
		expect(farthest).toBeCloseTo(outer, 3);
	});
});
