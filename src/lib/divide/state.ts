/**
 * What Part 08, "The digital divide", adds to the world. One part per scene, each in its own file
 * with its resting value and its blend; a scene that needs another number adds it there.
 */
import { blendHumanity, HUMANITY_STILL, type Humanity } from './humanity';
import { blendAtlas, ATLAS_STILL, type Atlas } from './atlas';
import { blendDownloads, DOWNLOADS_STILL, type Downloads } from './downloads';
import { blendMoney, MONEY_STILL, type Money } from './money';
import { blendGraph, GRAPH_STILL, type Graph } from './graph';
import { blendAddresses, ADDRESSES_STILL, type Addresses } from './addresses';
import { blendEnding, ENDING_STILL, type Ending } from './ending';

export interface Divide {
	humanity: Humanity;
	atlas: Atlas;
	downloads: Downloads;
	money: Money;
	graph: Graph;
	addresses: Addresses;
	ending: Ending;
}

export type DividePart = keyof Divide;

export const DIVIDE_STILL: Divide = {
	humanity: HUMANITY_STILL,
	atlas: ATLAS_STILL,
	downloads: DOWNLOADS_STILL,
	money: MONEY_STILL,
	graph: GRAPH_STILL,
	addresses: ADDRESSES_STILL,
	ending: ENDING_STILL
};

export function blendDivide(a: Divide, b: Divide, t: number, out: Divide): Divide {
	return Object.assign(out, {
		humanity: blendHumanity(a.humanity, b.humanity, t, out.humanity),
		atlas: blendAtlas(a.atlas, b.atlas, t, out.atlas),
		downloads: blendDownloads(a.downloads, b.downloads, t, out.downloads),
		money: blendMoney(a.money, b.money, t, out.money),
		graph: blendGraph(a.graph, b.graph, t, out.graph),
		addresses: blendAddresses(a.addresses, b.addresses, t, out.addresses),
		ending: blendEnding(a.ending, b.ending, t, out.ending)
	});
}
