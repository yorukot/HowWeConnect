/**
 * Rooms that a camera looks into, and what stands around them once their front is taken away: no
 * wall may get between the camera and what it looks at in there. Numbers come from the layouts of
 * the models, in metres of the place where the house stands.
 */
import { Vector3 } from 'three';
import mountain from '../remote/layout/mountain.json';
import { frameOf, toFrame } from '../remote/places';
import exchange from '../travel/layout/exchange.json';
import home from '../travel/layout/home.json';
import { QUARTER } from '../travel/place';

type Range = readonly [number, number];
type Box = readonly [x: Range, y: Range, z: Range];

interface House {
	readonly origin: Vector3;
	local(p: Vector3, out: Vector3): Vector3;
	readonly room: Box;
	readonly solid: readonly Box[];
	/** Lowest and highest angle in degrees from which what is in there can be seen. */
	readonly tilt?: Range;
}

const range = ([a, b]: readonly number[]): Range => [a!, b!];
const GROUND = -5;

const CABIN = ((): House => {
	const { cabin, room, parts } = mountain;
	const corner = parts.cuts['cut-south'];
	const [x, z, roof] = [range(room.x), range(room.z), range(cabin.eaves)];
	const [west, east] = range(cabin.x);
	const [north, south] = range(cabin.z);
	const y: Range = [GROUND, room.ceiling];
	return {
		origin: frameOf('home').origin,
		local: (p, out) => toFrame('home', p, out),
		room: [x, [room.floor, room.ceiling], z],
		solid: [
			[[west, x[0]], y, [north, south]],
			[[x[1], east], y, [north, south]],
			[[west, east], y, [north, z[0]]],
			// The ends of the logs and the eaves would be large before a camera that stands close to them.
			[[west, corner.x[0]! + 0.45], y, [z[1], south]],
			[[x[1] - 0.35, corner.x[1]!], y, [z[1] - 0.2, south]],
			[range(cabin.verge), [corner.y[1]! - 0.5, cabin.ridge], [z[1] - 0.2, roof[1]]],
			[
				[west, east],
				[GROUND, room.floor],
				[north, south]
			],
			[range(cabin.verge), [corner.y[1]!, cabin.ridge], roof]
		],
		// From any lower the table hides what stands on it.
		tilt: [4, 88]
	};
})();

/** From Earth-centred metres into those of the neighbourhood. */
function intoQuarter(p: Vector3, out: Vector3): Vector3 {
	const { x, y, z } = out.copy(p).sub(QUARTER.origin);
	const along = ({ x: a, y: b, z: c }: Vector3) => x * a + y * b + z * c;
	return out.set(along(QUARTER.east), along(QUARTER.up), -along(QUARTER.north));
}

const HOME = ((): House => {
	const { building, flat, walls, room } = home;
	const [x, z] = [range(flat.x), range(flat.z)];
	const y: Range = [GROUND, walls.cut];
	return {
		origin: QUARTER.origin,
		local: intoQuarter,
		room: [x, [flat.floor, walls.cut], z],
		solid: [
			// Seen over this wall, or past its end, the table close behind it is hidden sooner than the middle.
			[
				[x[0], x[0] + walls.outer],
				[GROUND, walls.cut + 0.6],
				[z[0], z[1] + 1.2]
			],
			[x, y, [z[0], z[0] + walls.outer]],
			[x, y, [room.z[0]! - walls.inner, room.z[0]!]],
			// The other half of the house keeps its roof.
			[[x[1], building.x[1]!], [GROUND, building.roof], z]
		]
	};
})();

/** Trees in front of the provider's building: place, half of the width of the crown, and height. */
export const YARD_TREES = [
	[-198, -3, 3.5, 8.8],
	[-204, -3, 2.9, 7.2],
	[-178, -3, 2, 5.6]
] as const;

const PROVIDER = ((): House => {
	const { building, hall, riser, vault } = exchange;
	const [x, z] = [range(building.x), range(building.z)];
	const front: Range = [riser.z[1]!, z[1]];
	const below: Range = [GROUND, hall.floor];
	return {
		origin: QUARTER.origin,
		local: intoQuarter,
		room: [x, [vault.floor, hall.ceiling], z],
		solid: [
			[x, [hall.ceiling, building.roof], z],
			[[x[0], riser.x[0]!], below, front],
			[[riser.x[1]!, x[1]], below, front],
			[[x[0], hall.x[0]!], [GROUND, building.roof], z],
			[[hall.x[1]!, x[1]], [GROUND, building.roof], z],
			[x, [GROUND, building.roof], [z[0], hall.z[0]!]],
			...YARD_TREES.map(([tx, tz, wide, high]): Box => [
				[tx - wide, tx + wide],
				[GROUND, high + 1],
				[tz - wide, tz + wide]
			])
		],
		// Lower, the trees of the yard stand before it; higher, the upper floors hide the equipment.
		tilt: [15, 34]
	};
})();

const HOUSES = [CABIN, HOME, PROVIDER];
/** Metres from the origin of its place within which a house stands. */
const NEAR = 300;
/** Metres that the line of sight keeps from a wall. */
const BESIDE = 0.12;

const _from = new Vector3();
const _to = new Vector3();
const AXES = ['x', 'y', 'z'] as const;

const houseOf = (p: Vector3): House | undefined =>
	HOUSES.find(
		({ origin, local, room }) =>
			p.distanceTo(origin) < NEAR &&
			local(p, _from) &&
			AXES.every((k, i) => _from[k] > room[i]![0] && _from[k] < room[i]![1])
	);

/** Whether the line from `a` to `b` goes through a box. */
function meets(box: Box, a: Vector3, b: Vector3): boolean {
	let [enter, leave] = [0, 1];
	for (const [i, k] of AXES.entries()) {
		const [low, high] = [box[i]![0] - BESIDE, box[i]![1] + BESIDE];
		const way = b[k] - a[k];
		if (Math.abs(way) < 1e-9) {
			if (a[k] < low || a[k] > high) return false;
			continue;
		}
		const [p, q] = [(low - a[k]) / way, (high - a[k]) / way];
		enter = Math.max(enter, Math.min(p, q));
		leave = Math.min(leave, Math.max(p, q));
	}
	return enter <= leave;
}

/** The angles from which something in a room can be seen. */
export const tiltInside = (focus: Vector3): Range | undefined => houseOf(focus)?.tilt;

export const isIndoors = (focus: Vector3): boolean => houseOf(focus) !== undefined;

/** Something that stands in the room of the mountain cabin. */
export const inCabin = (focus: Vector3): boolean => houseOf(focus) === CABIN;

/** Whether no wall stands between a camera and what it looks at in a room; elsewhere there is none. */
export function inSight(focus: Vector3, camera: Vector3): boolean {
	const house = houseOf(focus);
	if (!house) return true;
	house.local(focus, _from);
	house.local(camera, _to);
	return !house.solid.some((box) => meets(box, _from, _to));
}
