/**
 * How much room a camera has above the ground of the places that one can walk around in this part.
 *
 * The heights come from the layouts of the models: for the mountains the highest ground of every
 * cell of a grid, for the ice the lowest place of a camera by its distance. Elsewhere it is the sea,
 * or land as level as it.
 */
import { Vector3 } from 'three';
import { EARTH_RADIUS } from '../physics/facts';
import { clamp, lerp } from '../world/math';
import { tiltInside } from '../world/rooms';
import ice from './layout/ice.json';
import mountain from './layout/mountain.json';
import ship from './layout/ship.json';
import { aboard, frameOf, inFrame, toFrame } from './places';

interface Grid {
	readonly half: number;
	readonly step: number;
	readonly rows: readonly (readonly number[])[];
}
/** Height between the points of a grid. Never below the ground, because each has the highest of its cell. */
function heightOf({ half, step, rows }: Grid, x: number, z: number): number {
	const last = rows.length - 1;
	const [u, v] = [x, z].map((s) => clamp((s + half) / step, 0, last)) as [number, number];
	const [i, j] = [Math.min(Math.floor(u), last - 1), Math.min(Math.floor(v), last - 1)];
	const along = (row: readonly number[]) => lerp(row[i]!, row[i + 1]!, u - i);
	return lerp(along(rows[j]!), along(rows[j + 1]!), v - j);
}

const { near, far, margin } = mountain.ground;
/** Metres over which the lowest height goes over into that of the next ring, before this begins. */
const SOFT = 0.3;
/** Above the sea and level ground: a little more than the waves of a calm day. */
const LEVEL = 2.5;
/** West of the line of modules the wind has built drifts. */
const DRIFTS = { from: -65, to: -5, y: 3 } as const;
/** Further away than this from the middle of a model nothing of it is left. */
const WITHIN = 40_000;
/** Metres around a place on high ground in which what one looks at belongs to it. */
const NEARBY = 5000;

/**
 * Things on a roof or a deck. From lower than `tilt` degrees the camera would be inside what carries
 * them; beside the cabin there is room to look up.
 */
const RAISED = (
	[
		[aboard, 'ship', ship.antennas.dish.at, 2],
		[inFrame, 'station', ice.antennas.flat.at, 2],
		[inFrame, 'home', mountain.terminal.at, -10]
	] as const
).map(([place, id, at, tilt]) => {
	const [x, y, z] = at as [number, number, number];
	return { at: place(id as never, x, y, z), tilt };
});

const _p = new Vector3();

/** Whether something stands on the ground or the sea, however high this lies, and not in the air. */
export const isGrounded = (focus: Vector3): boolean =>
	focus.length() < EARTH_RADIUS + 300 ||
	(['home', 'station'] as const).some((id) => focus.distanceTo(frameOf(id).origin) < NEARBY);

/** The lowest angle in degrees from which what is in focus may be looked at; the ground comes on top. */
export function lowestTilt(focus: Vector3): number {
	for (const { at, tilt } of RAISED) if (focus.distanceTo(at) < 3) return tilt;
	return tiltInside(focus)?.[0] ?? -60;
}

function lowestOnIce(x: number, z: number): number {
	const away = Math.hypot(x, z);
	const rings = ice.camera.lowest;
	let y = rings[0]!.y;
	for (let i = 0; i + 1 < rings.length; i++) {
		const { within } = rings[i]!;
		y = lerp(y, rings[i + 1]!.y, clamp((away - within * (1 - SOFT)) / (within * SOFT), 0, 1));
	}
	return x > DRIFTS.from && x < DRIFTS.to && Math.abs(z) < 128 ? Math.max(y, DRIFTS.y) : y;
}

/**
 * Metres between a camera and the lowest place where it may stand there; below 0 it is too low.
 * @param p Earth-centred metres
 * @param dist metres from the camera to what it looks at: from close by it may come closer to the ground
 */
export function roomAbove(p: Vector3, dist = Infinity): number {
	const close = 0.4 + 0.1 * dist;
	if (p.distanceTo(frameOf('home').origin) < WITHIN) {
		const { x, y, z } = toFrame('home', p, _p);
		const grid = Math.max(Math.abs(x), Math.abs(z)) < near.half ? near : far;
		return y - heightOf(grid, x, z) - Math.min(margin, close);
	}
	if (p.distanceTo(frameOf('station').origin) < WITHIN) {
		const { x, y, z } = toFrame('station', p, _p);
		return y - lowestOnIce(x, z);
	}
	return p.length() - EARTH_RADIUS - Math.min(LEVEL, close);
}
