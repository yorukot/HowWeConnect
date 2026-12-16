/**
 * The lines that a signal can follow.
 *
 * A route is made of cables one after the other and of the short ways through the devices
 * between them, so that a signal never has to leap from a plug to the next. Distances are
 * metres from its start. In the air there is no line: a link only has two ends.
 */
import { Vector3 } from 'three';
import cables from './layout/cables.json';
import cell from './layout/cell.json';
import home from './layout/home.json';
import { cable, type CableId, Path, rounded, type Triple } from './path';

export type RouteId = 'home' | 'mobile';
export type LinkId = 'wifi' | 'phone' | 'window' | 'cellular';

/** A piece of a route: a cable, or the way through a device between two plugs. */
export interface Leg {
	readonly id: CableId | DeviceId;
	readonly from: number;
	readonly to: number;
	/** Half the diameter of the cable; 0 inside a device. */
	readonly radius: number;
}
type DeviceId = 'in-router' | 'in-terminal' | 'in-access' | 'in-core' | 'in-cabinet';

export interface Route {
	readonly path: Path;
	readonly legs: readonly Leg[];
	readonly length: number;
}

/** Devices are passed at this depth behind their sockets. */
const DEPTH = 0.06;
type Part = CableId | { through: DeviceId; into: Triple };

const PARTS: Record<RouteId, readonly Part[]> = {
	home: [
		'ethernet',
		{ through: 'in-router', into: [0, 0, -1] },
		'patch',
		{ through: 'in-terminal', into: [0, 0, -1] },
		'fiber-flat',
		'fiber-riser',
		'fiber-entry',
		'fiber-main',
		'fiber-exchange',
		'patch-access',
		{ through: 'in-access', into: [0, 0, -1] },
		'patch-router',
		{ through: 'in-core', into: [0, 0, -1] },
		// What leaves the building goes over the distribution frame once more.
		'patch-frame',
		'fiber-out'
	],
	mobile: ['cell-jumper', { through: 'in-cabinet', into: [0, 0, -1] }, 'cell-fiber']
};

function build(parts: readonly Part[]): Route {
	const points: Vector3[] = [];
	const legs: { id: CableId | DeviceId; points: readonly Vector3[]; radius: number }[] = [];
	parts.forEach((part, i) => {
		if (typeof part === 'string')
			return void legs.push({ id: part, points: cable(part).points, radius: cables[part].diameter / 2 });
		const before = cable(parts[i - 1] as CableId).points.at(-1)!;
		const after = cable(parts[i + 1] as CableId).points[0]!;
		const into = new Vector3(...part.into).multiplyScalar(DEPTH);
		const corners = [before, before.clone().add(into), after.clone().add(into), after];
		legs.push({
			id: part.through,
			points: rounded(
				corners.map((c) => c.toArray() as Triple),
				DEPTH / 2
			),
			radius: 0
		});
	});
	const ends: number[] = [];
	for (const leg of legs) {
		const last = points.at(-1);
		for (const p of leg.points) if (p !== leg.points[0] || !last || last.distanceTo(p) > 1e-9) points.push(p);
		ends.push(points.length - 1);
	}
	const path = new Path(points);
	let from = 0;
	return {
		path,
		legs: legs.map(({ id, radius }, i) => {
			const to = path.at[ends[i]!]!;
			const leg = { id, from, to, radius };
			from = to;
			return leg;
		}),
		length: path.length
	};
}

const made = new Map<RouteId, Route>();
export function route(id: RouteId): Route {
	let r = made.get(id);
	if (!r) made.set(id, (r = build(PARTS[id])));
	return r;
}

/** Where a cable or a device begins and ends along its route, in metres. */
export function leg(id: RouteId, part: Leg['id']): Leg {
	return route(id).legs.find((l) => l.id === part)!;
}

const at = (p: readonly number[], up = 0) => new Vector3(p[0], p[1]! + up, p[2]);

/** The two ends of every link through the air. */
export const LINKS: Record<LinkId, { readonly from: Vector3; readonly to: Vector3 }> = {
	// The antennas of a laptop are in its lid, those of a router in its case.
	wifi: { from: at(home.devices.laptop.at, 0.14), to: at(home.devices.router.at, 0.12) },
	phone: { from: at(home.devices.phone.at, 0.01), to: at(home.devices.router.at, 0.12) },
	// The first metres of the way to the antenna, as far as the west window.
	window: (() => {
		const from = at(home.devices.phone.at, 0.01);
		const to = at(cell.antenna);
		return { from, to: from.clone().lerp(to, (from.x - home.room.x[0]!) / (from.x - to.x)) };
	})(),
	cellular: { from: at(home.devices.phone.at, 0.01), to: at(cell.antenna) }
};

export const linkLength = (id: LinkId) => LINKS[id].from.distanceTo(LINKS[id].to);
export const isLink = (id: string): id is LinkId => id in LINKS;
