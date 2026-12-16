/**
 * Two ways across the same ocean, as chains of segments: through glass under the sea, and through
 * empty space from satellite to satellite. Both begin and end at the same two places.
 *
 * Axes as everywhere in the engine: fixed to the Earth, metres, the Earth a sphere. Every length is
 * a length that the signal travels, and every delay is that length over the speed in its medium.
 * Nothing here is measured, and no route here was observed: the satellites follow a licensed
 * pattern, but who talks to whom is our model. Equipment, queues and the way to a server are left out.
 * Evidence, assumptions and limits: research/part-07/fiber-vs-space.md.
 */
import { Vector3 } from 'three';
import network from '../data/network.json';
import { GIVEN } from '../ocean/given';
import { LOS_ANGELES as EL_SEGUNDO, PACIFIC_LINE, TOUCHENG } from '../ocean/pacific';
import { EARTH_RADIUS } from '../physics/facts';
import { geoToUnit, saturate } from '../world/math';
import { build, type Pattern } from './constellation';
import { positionsAt } from './orbit';
import { CLEAR, LIMIT } from './visibility';

// ── Light ───────────────────────────────────────────────────────────────────

/** Metres per second in empty space, exactly: the metre is defined by it. */
export const LIGHT = 299_792_458;
/**
 * Effective group index of fibers for long submarine cables at 1550 nm, from the data sheets of
 * their maker. The group index, not the refractive index, gives the speed of a signal. Other
 * fibers have up to 1.471; 1.465 is the value that is kindest to the cable.
 */
export const GROUP_INDEX = 1.465;

export type Medium = 'glass' | 'vacuum';
/**
 * Metres per second of a signal. In glass 204,636 km/s. Part 05 rounds that to "about 200,000",
 * which is the same number to one digit; everything here is worked out with the exact one.
 */
export const SPEED: Readonly<Record<Medium, number>> = { glass: LIGHT / GROUP_INDEX, vacuum: LIGHT };

// ── Ways ────────────────────────────────────────────────────────────────────

/**
 * - `land`, `sea`: fiber between a city and the coast, and the cable under the sea
 * - `ideal`: a fiber that is installed nowhere, for the laboratory
 * - `up`, `between`, `down`: free space
 */
export type SegmentKind = 'land' | 'sea' | 'ideal' | 'up' | 'between' | 'down';

/** One piece of a way. */
export interface Segment {
	readonly kind: SegmentKind;
	readonly medium: Medium;
	/** Both ends, Earth-centred metres. */
	readonly from: Vector3;
	readonly to: Vector3;
	/** Metres that the signal travels. For a fiber the stated length, not that of the drawn line. */
	readonly length: number;
	/** Metres and seconds from the beginning of the way to the beginning of this piece. */
	readonly offset: number;
	readonly start: number;
	/** Seconds that the signal needs for this piece. */
	readonly delay: number;
	/** Satellites at the two ends, −1 where there is none. */
	readonly satellites: readonly [number, number];
	/** The place on the drawn line after a share (0 to 1) of the delay of this piece. */
	point(share: number, out?: Vector3): Vector3;
}

/** A whole way from one place to the other. */
export interface Path {
	readonly segments: readonly Segment[];
	/** Sums over the segments: metres and seconds, one way. */
	readonly length: number;
	readonly delay: number;
}

type Piece = Pick<Segment, 'kind' | 'medium' | 'from' | 'to' | 'length' | 'point'> &
	Partial<Pick<Segment, 'satellites'>>;

function chain(pieces: readonly Piece[]): Path {
	let [length, delay] = [0, 0];
	const segments = pieces.map((piece): Segment => {
		const own = piece.length / SPEED[piece.medium];
		const segment = { satellites: [-1, -1] as const, ...piece, offset: length, start: delay, delay: own };
		length += piece.length;
		delay += own;
		return segment;
	});
	return { segments, length, delay };
}

// ── Places ──────────────────────────────────────────────────────────────────

export interface Place {
	readonly city: string;
	readonly lat: number;
	readonly lon: number;
}

/** The cities of the globe, as in the earlier parts. Any two of them can be compared in the laboratory. */
export const PLACES: readonly Place[] = network.hubs;

function cityOf(name: string): Place {
	const place = PLACES.find((p) => p.city === name);
	if (!place) throw new Error(`no such city: ${name}`);
	return place;
}
/** Both ways of the story begin and end here. */
export const TAIPEI = cityOf('Taipei');
export const LOS_ANGELES = cityOf('Los Angeles');

/** Earth-centred metres, on the sphere. */
export const onGround = ({ lat, lon }: Pick<Place, 'lat' | 'lon'>): Vector3 =>
	geoToUnit(lat, lon).multiplyScalar(EARTH_RADIUS);

/** Metres of the shortest line over the sphere. */
export const greatCircle = (a: Vector3, b: Vector3): number => a.angleTo(b) * EARTH_RADIUS;

/** A line over the ground between two points of the sphere, at constant speed. */
function arc(from: Vector3, to: Vector3): Segment['point'] {
	const angle = from.angleTo(to);
	return (share, out = new Vector3()) => {
		const k = saturate(share);
		if (angle < 1e-9) return out.copy(from);
		const [a, b] = [Math.sin((1 - k) * angle) / Math.sin(angle), Math.sin(k * angle) / Math.sin(angle)];
		return out.set(a * from.x + b * to.x, a * from.y + b * to.y, a * from.z + b * to.z);
	};
}

// ── Through glass ───────────────────────────────────────────────────────────

/**
 * How long a fiber is planned for a distance over the ground, after ITU-T G.826 (2002): half as
 * long again below 1,000 km, a quarter longer from 1,200 km on, 1,500 km in between.
 */
export const plannedLength = (ground: number): number =>
	ground < 1e6 ? 1.5 * ground : ground < 1.2e6 ? 1.5e6 : 1.25 * ground;

/**
 * Metres of cable between Toucheng and California. The length of this part of the Pacific Light
 * Cable Network is not published. It lies between the shortest line over the Earth and the sum of
 * the published trunk (11,806 km) and branch (693 km). `example` is the round figure of Part 05.
 */
export const SEA = {
	least: 10_916_000,
	example: GIVEN.exampleFiber.value * 1000,
	most: 12_499_000
} as const;

/**
 * Taipei, Toucheng, under the Pacific, El Segundo, Los Angeles. The ways on land are not published
 * either; they are planned lengths (`plannedLength`) for the distance between the towns.
 * The sea is drawn along the generalized line of the cable, which gives the picture and no length.
 */
export function pacificCable(sea: number = SEA.example): Path {
	const [first, last] = [TAIPEI, LOS_ANGELES].map(onGround) as [Vector3, Vector3];
	const { points } = PACIFIC_LINE;
	const beach = points[0]!.clone().multiplyScalar(EARTH_RADIUS);
	const shore = points.at(-1)!.clone().multiplyScalar(EARTH_RADIUS);
	const land = (town: Vector3, city: Vector3) => plannedLength(town.angleTo(city) * EARTH_RADIUS);
	const glass = { medium: 'glass' } as const;
	return chain([
		{
			...glass,
			kind: 'land',
			from: first,
			to: beach,
			length: land(TOUCHENG, first),
			point: arc(first, beach)
		},
		{
			...glass,
			kind: 'sea',
			from: beach,
			to: shore,
			length: sea,
			point: (share, out) => PACIFIC_LINE.point(share, out).multiplyScalar(EARTH_RADIUS)
		},
		{ ...glass, kind: 'land', from: shore, to: last, length: land(EL_SEGUNDO, last), point: arc(shore, last) }
	]);
}

/** The same way in the other direction. */
function backwards({ segments }: Path): Path {
	return chain(
		[...segments].reverse().map((s) => ({
			...s,
			from: s.to,
			to: s.from,
			point: (share, out) => s.point(1 - share, out)
		}))
	);
}

/**
 * A fiber that exists nowhere, along the shortest line between two places. `shortest`: exactly as
 * long as that line, so that no real fiber can be faster. `planned`: as long as fibers are planned for
 * that distance. Never to be drawn or named as an installed cable.
 */
export function idealFiber(from: Place, to: Place, as: 'shortest' | 'planned' = 'planned'): Path {
	const [a, b] = [onGround(from), onGround(to)];
	const ground = greatCircle(a, b);
	const length = as === 'planned' ? plannedLength(ground) : ground;
	return chain([{ kind: 'ideal', medium: 'glass', from: a, to: b, length, point: arc(a, b) }]);
}

/**
 * The fiber of the laboratory: between Taipei and Los Angeles the way of the story, so that both give
 * the same result, and an ideal one of planned length between any other two places.
 */
export function fiberBetween(from: Place, to: Place): Path {
	if (from === TAIPEI && to === LOS_ANGELES) return pacificCable();
	if (from === LOS_ANGELES && to === TAIPEI) return backwards(pacificCable());
	return idealFiber(from, to);
}

// ── Through space ───────────────────────────────────────────────────────────

/** Satellites and who may talk to whom. Any model or catalogue that can say this much will do. */
export interface Network {
	readonly count: number;
	/** x, y, z of all of them, `t` seconds after the beginning of the model, Earth-centred metres. */
	positions(t: number, out: Float64Array): void;
	/** For each satellite those towards which it has a terminal. Mutual. */
	readonly neighbours: readonly (readonly number[])[];
}

/**
 * The shell that is licensed in FCC 21-48 (2021): 1,584 satellites at 550 km, 53°, in 72 planes of
 * 22, used down to 25° above the horizon. The order says nothing about how far the planes are ahead of
 * each other; step 65 is the one of 72 that keeps the satellites farthest apart (71 km). A model in
 * the shape of that license, not the satellites that fly today.
 */
export const LICENSED: Pattern = {
	altitude: 550_000,
	inclination: 53,
	planes: 72,
	perPlane: 22,
	step: 65,
	spread: 360,
	node: 0,
	phase: 0,
	limit: LIMIT
};

/**
 * The moment of the story, in seconds of this model. It is no lucky one: of all moments of one orbit,
 * 20 s apart, its delay is the middle one. At others the way takes 40.9 to 46.6 ms.
 */
export const DEPARTURE = 3560;

/**
 * A pattern with four links for each satellite: to the one ahead and the one behind in its plane, and
 * to the nearest one in each of the two planes beside it. These four stay the same for ever.
 * Only for planes that go all the way round the equator (`spread` 360).
 */
export function networkOf(pattern: Pattern): Network {
	const { planes, perPlane, spread } = pattern;
	if (spread !== 360 || planes < 3 || perPlane < 3) throw new RangeError('not a closed pattern');
	const list = build(pattern);
	const turn = 2 * Math.PI;
	/** Slots from a satellite to the one in the next plane that is closest to it along the orbit. */
	const beside = (plane: number): number => {
		const ahead = list[((plane + 1) % planes) * perPlane]!.phase - list[plane * perPlane]!.phase;
		const perSlot = list[1]!.phase - list[0]!.phase;
		return Math.round((ahead - turn * Math.round(ahead / turn)) / -perSlot);
	};
	const at = (plane: number, slot: number) =>
		((plane + planes) % planes) * perPlane + (((slot % perPlane) + perPlane) % perPlane);
	const neighbours = list.map(({ plane, slot }) => [
		at(plane, slot + 1),
		at(plane, slot - 1),
		at(plane + 1, slot + beside(plane)),
		at(plane - 1, slot - beside((plane + planes - 1) % planes))
	]);
	return { count: list.length, positions: (t, out) => positionsAt(list, t, out), neighbours };
}

export interface Limits {
	/** Degrees above the horizon from which on a satellite can be used from the ground. */
	readonly elevation: number;
	/** Metres above the surface that a line between two satellites keeps at least. */
	readonly clear: number;
}
export const LIMITS: Limits = { elevation: LIMIT, clear: CLEAR };

export interface SpacePath extends Path {
	/** The satellites in the order in which the signal reaches them. */
	readonly satellites: readonly number[];
}
/** Why there is no way: no satellite high enough above one end, or no chain of links between them. */
export type Missing = 'start' | 'end' | 'between';
export type Search =
	{ readonly path: SpacePath; readonly missing: null } | { readonly path: null; readonly missing: Missing };

/** Nodes by delay, the smallest first. */
class Queue {
	readonly #heap: [number, number][] = [];

	push(key: number, node: number): void {
		const heap = this.#heap;
		let i = heap.length;
		heap.push([key, node]);
		while (i > 0) {
			const up = (i - 1) >> 1;
			if (heap[up]![0] <= key) break;
			heap[i] = heap[up]!;
			i = up;
		}
		heap[i] = [key, node];
	}

	pop(): [number, number] | undefined {
		const heap = this.#heap;
		const top = heap[0];
		const last = heap.pop();
		if (!top || !last || !heap.length) return top;
		let i = 0;
		for (;;) {
			let down = 2 * i + 1;
			if (down >= heap.length) break;
			if (down + 1 < heap.length && heap[down + 1]![0] < heap[down]![0]) down++;
			if (heap[down]![0] >= last[0]) break;
			heap[i] = heap[down]!;
			i = down;
		}
		heap[i] = last;
		return top;
	}
}

/**
 * The quickest way between two places over the satellites as they stand at a moment (Dijkstra).
 * Each end is a terminal on the ground in the city itself. Links that do not see each other well
 * above the air do not count. The satellites are taken to stand still while the signal is on its
 * way: in 50 ms they move 380 m, which changes the result by about a microsecond.
 */
export function throughSpace(
	satellites: Network,
	from: Place,
	to: Place,
	t: number,
	{ elevation, clear }: Limits = LIMITS
): Search {
	const n = satellites.count;
	const p = new Float64Array(3 * n);
	satellites.positions(t, p);
	const [a, b] = [onGround(from), onGround(to)];
	const least = Math.sin((elevation * Math.PI) / 180);

	/** Metres to each satellite that stands high enough above a place, Infinity to the others. */
	const reachFrom = (g: Vector3): Float64Array => {
		const out = new Float64Array(n).fill(Infinity);
		for (let i = 0; i < n; i++) {
			const [x, y, z] = [p[3 * i]! - g.x, p[3 * i + 1]! - g.y, p[3 * i + 2]! - g.z];
			const far = Math.hypot(x, y, z);
			if (x * g.x + y * g.y + z * g.z >= least * far * EARTH_RADIUS) out[i] = far;
		}
		return out;
	};
	const up = reachFrom(a);
	const down = reachFrom(b);
	if (!up.some(Number.isFinite)) return { path: null, missing: 'start' };
	if (!down.some(Number.isFinite)) return { path: null, missing: 'end' };

	/** Metres between two satellites, Infinity if the line comes too close to the Earth. */
	const link = (i: number, j: number): number => {
		const [x, y, z] = [p[3 * i]!, p[3 * i + 1]!, p[3 * i + 2]!];
		const [dx, dy, dz] = [p[3 * j]! - x, p[3 * j + 1]! - y, p[3 * j + 2]! - z];
		const square = dx * dx + dy * dy + dz * dz;
		const k = saturate(-(x * dx + y * dy + z * dz) / square);
		const low = Math.hypot(x + k * dx, y + k * dy, z + k * dz) - EARTH_RADIUS;
		return low >= clear ? Math.sqrt(square) : Infinity;
	};

	// All of it is empty space, so the shortest way is the quickest.
	const far = up.slice();
	const via = new Int32Array(n).fill(-1);
	const done = new Uint8Array(n);
	const queue = new Queue();
	far.forEach((d, i) => Number.isFinite(d) && queue.push(d, i));
	let [best, last] = [Infinity, -1];
	for (let next = queue.pop(); next && next[0] < best; next = queue.pop()) {
		const i = next[1];
		if (done[i]) continue;
		done[i] = 1;
		if (far[i]! + down[i]! < best) [best, last] = [far[i]! + down[i]!, i];
		for (const j of satellites.neighbours[i]!) {
			const d = far[i]! + link(i, j);
			if (d < far[j]!) {
				far[j] = d;
				via[j] = i;
				queue.push(d, j);
			}
		}
	}
	if (last < 0) return { path: null, missing: 'between' };

	const order: number[] = [];
	for (let i = last; i >= 0; i = via[i]!) order.unshift(i);
	const stops = [a, ...order.map((i) => new Vector3().fromArray(p, 3 * i)), b];
	const path = chain(
		stops.slice(1).map((end, k): Piece => {
			const begin = stops[k]!;
			return {
				kind: k === 0 ? 'up' : k === order.length ? 'down' : 'between',
				medium: 'vacuum',
				from: begin,
				to: end,
				length: begin.distanceTo(end),
				satellites: [order[k - 1] ?? -1, order[k] ?? -1],
				point: (share, out = new Vector3()) => out.lerpVectors(begin, end, saturate(share))
			};
		})
	);
	return { path: { ...path, satellites: order }, missing: null };
}

// ── Not one lucky moment ────────────────────────────────────────────────────

export interface Spread {
	/** Seconds of delay: the least, the middle one and the greatest of the moments that were looked at. */
	readonly least: number;
	readonly median: number;
	readonly most: number;
	/** Share of these moments at which there is a way at all. */
	readonly reach: number;
	/** The moment whose delay is closest to the median. */
	readonly typical: number;
}

/** How the delay changes while the satellites move on; null if there never is a way. */
export function overTime(
	satellites: Network,
	from: Place,
	to: Place,
	{ begin = 0, duration, step }: { begin?: number; duration: number; step: number },
	limits: Limits = LIMITS
): Spread | null {
	const found: { t: number; delay: number }[] = [];
	const looks = Math.max(1, Math.floor(duration / step));
	for (let k = 0; k < looks; k++) {
		const t = begin + k * step;
		const { path } = throughSpace(satellites, from, to, t, limits);
		if (path) found.push({ t, delay: path.delay });
	}
	if (!found.length) return null;
	const sorted = [...found].sort((x, y) => x.delay - y.delay || x.t - y.t);
	const middle = sorted[(sorted.length - 1) >> 1]!;
	return {
		least: sorted[0]!.delay,
		median: middle.delay,
		most: sorted.at(-1)!.delay,
		reach: found.length / looks,
		typical: middle.t
	};
}

/**
 * The distance over the ground below which no satellite at this height can win, however many there
 * are: one that stands exactly half way would then bring the signal no sooner than a fiber `detour`
 * times as long as the shortest line. Metres. Above it the result depends on the satellites.
 */
export function breakEven(altitude: number, detour = 1): number {
	const r = EARTH_RADIUS + altitude;
	const gain = (ground: number) =>
		GROUP_INDEX * detour * ground -
		2 * Math.sqrt(EARTH_RADIUS ** 2 + r * r - 2 * EARTH_RADIUS * r * Math.cos(ground / 2 / EARTH_RADIUS));
	let [low, high] = [0, Math.PI * EARTH_RADIUS];
	for (let i = 0; i < 60; i++) {
		const middle = (low + high) / 2;
		if (gain(middle) < 0) low = middle;
		else high = middle;
	}
	return high;
}
