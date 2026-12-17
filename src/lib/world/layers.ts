/**
 * What the later parts of the story add to the world, besides its first set of numbers.
 *
 * Each layer is a number or a set of them with a resting value, in which nothing of it is there,
 * and a function that blends two of them. A step names only the layers it uses. Another part
 * of the story is another line in `Layers` and in `KINDS`.
 */
import { blendDivide, type Divide, DIVIDE_STILL } from '../divide/state';
import { blendOcean, CALM, type Ocean } from '../ocean/state';
import { blendInterconnect, type Interconnect, INTERCONNECT_STILL } from '../travel/interconnect';
import { blendWeb, WEB_STILL, type Web } from '../travel/topology';
import { blendRemote, REMOTE_STILL, type Remote } from '../remote/state';
import { blendSurroundings, CALM_AIR, type Surroundings } from '../remote/surroundings';
import { blendSpace, type Space, SPACE_STILL } from '../space/state';
import { blendTravel, STILL, type Travel } from '../travel/state';

export interface Layers {
	/** The neighbourhood, its devices and the signal in it. */
	travel: Travel;
	/** The maps and networks behind the neighbourhood. */
	web: Web;
	/** Networks and the exchange point between them, as a diagram above the map. */
	interconnect: Interconnect;
	/** The sea, the cable in it, and the cables of the world. */
	ocean: Ocean;
	/** Aircraft, ships and houses far from any cable, their satellites and signals. */
	remote: Remote;
	/** Air, clouds and the surface of the sea. */
	air: Surroundings;
	/** Satellites, their orbits and links, and the Earth in dark space. */
	space: Space;
	/** People, countries, networks and addresses of the last part, and the way home. */
	divide: Divide;
}

type LayerId = keyof Layers;

interface Kind<T> {
	readonly still: T;
	/** The state between two others, written to `out`, which shares nothing with them afterwards. */
	blend(a: T, b: T, t: number, out: T): T;
}

const KINDS: { readonly [K in LayerId]: Kind<Layers[K]> } = {
	travel: { still: STILL, blend: blendTravel },
	web: { still: WEB_STILL, blend: blendWeb },
	interconnect: { still: INTERCONNECT_STILL, blend: blendInterconnect },
	ocean: { still: CALM, blend: blendOcean },
	remote: { still: REMOTE_STILL, blend: blendRemote },
	air: { still: CALM_AIR, blend: blendSurroundings },
	space: { still: SPACE_STILL, blend: blendSpace },
	divide: { still: DIVIDE_STILL, blend: blendDivide }
};

const IDS = Object.keys(KINDS) as LayerId[];

/** All layers at rest. */
export const restingLayers = (): Layers =>
	Object.fromEntries(IDS.map((id) => [id, structuredClone(KINDS[id].still)])) as unknown as Layers;

function blendOne<K extends LayerId>(
	id: K,
	a: Partial<Layers>,
	b: Partial<Layers>,
	t: number,
	out: Layers
): void {
	const { still, blend } = KINDS[id];
	out[id] = blend(a[id] ?? still, b[id] ?? still, t, out[id]);
}

/** Layers that are not named are at rest. */
export function blendLayers(a: Partial<Layers>, b: Partial<Layers>, t: number, out: Layers): Layers {
	for (const id of IDS) blendOne(id, a, b, t, out);
	return out;
}

export const copyLayers = (from: Partial<Layers>, to: Layers): Layers => blendLayers(from, from, 1, to);
