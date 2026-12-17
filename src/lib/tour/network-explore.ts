/**
 * The map of networks in Explore (SPEC §15.4): the whole graph of the autonomous systems that CAIDA saw
 * in public routing data, as at the end of "The shape of the Internet", to be turned, searched and read
 * network by network. It draws nothing itself: `divide/graph-explore.ts` makes the state of the drawing
 * (`divide.graph`) and the camera, and `ui/NetworkFinder.svelte` is the search and the panel.
 *
 * Which network is chosen is the pick `network` of the view, its row in the files of the graph: there
 * are far too many for buttons. The camera stays where the visitor has it when one is chosen in the
 * picture, and goes to it when it is chosen from the search (`Experience.pickNetwork`).
 */
import shape from '../data/divide-shape.json';
import { exploreGraph, focusPose, GOOGLE_GRAPH_MARK, graphPose } from '../divide/graph-explore';
import { loaded } from '../divide/topology';
import type { Choices, Name, Topic, View } from './explore';
import type { Frame } from './frame';
import { roomBesideLists } from './travel-explore';

/** Id of the view of the whole graph, which `Experience.exploreNetwork` opens. */
export const NETWORK_MAP = 'network-map';

/** The pick of the view: row of the chosen network, or −1. */
export const NETWORK_PICK = 'network';

/** The row of the chosen network in the choices of the view, or −1. */
export const pickedNetwork = (choices: Choices): number => choices[NETWORK_PICK] ?? -1;

/** Google's main network keeps its name in the picture, as at the end of the scene. */
const GOOGLE: Name = { id: 'shape-google-graph', at: GOOGLE_GRAPH_MARK, side: 'left' };

/** The whole graph beside the lists of Explore, or close to the chosen network. */
const map: View = {
	id: NETWORK_MAP,
	packs: ['divide-graph'],
	subject: 'earth',
	pick: { id: NETWORK_PICK, count: shape.figures.networks.value },
	names: (choices) => (pickedNetwork(choices) < 0 ? [GOOGLE] : []),
	about: (choices) => (pickedNetwork(choices) >= 0 ? 'chosen' : ''),
	compose(frame: Frame, _time: number, choices: Choices) {
		const selected = pickedNetwork(choices);
		const nodes = loaded.topology?.nodes;
		const room = roomBesideLists(frame);
		const pose =
			selected >= 0 && nodes ? focusPose(frame, nodes, selected, false, room) : graphPose(frame, room);
		return { ...exploreGraph(frame, { selected }, nodes), pose };
	}
};

/** The topic of Part 09: one group for each view, so that other views of the part can join it. */
export const NETWORKS_TOPIC: Topic = {
	id: 'networks',
	info: 'divide-shape',
	groups: [{ id: 'topology', views: [map] }]
};
