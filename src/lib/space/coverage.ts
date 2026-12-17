/**
 * How much of the Earth has a satellite in view, and how to paint it without hundreds of cones.
 *
 * The area that sees a satellite is a circle on the sphere: everything within a fixed angle of the
 * point below it (`footprintAngle`). So "in view" is one comparison of a dot product, and the whole
 * cover is the largest of these values over all satellites. There are two ways to paint it:
 *
 * - `CoverageMask`: a small map of the globe, made on the processor whenever the satellites have
 *   moved. It does not hold yes or no but the distance to the edge, so that the edge stays sharp and
 *   in its place when the map is enlarged. For the globe and for any number of satellites.
 * - `circlesGlsl`: the comparison itself in the shader, for up to 64 satellites, exact at any
 *   distance. For close views, with the satellites that matter there (`nearest`).
 *
 * In view is geometry. It is not service: research/part-07/satellite-coverage.md.
 */
import type { Vector3 } from 'three';
import { clamp, DEG } from '../world/math';
import { type Orbit, positionsAt } from './orbit';
import { footprintAngle, LIMIT } from './visibility';
import { EARTH_RADIUS } from '../physics/facts';

/** Share of a sphere within some angle (radians) of a point. */
export const capShare = (angle: number): number => (1 - Math.cos(angle)) / 2;

// ── Shares of the surface ───────────────────────────────────────────────────

export interface Belt {
	/** Degrees of latitude; the whole Earth by default. */
	readonly south?: number;
	readonly north?: number;
	/** How many satellites have to be in view. */
	readonly atLeast?: number;
	readonly limit?: number;
	/** Circles of latitude that are looked at; the error falls faster than their number grows. */
	readonly rows?: number;
}

/** For each satellite: cosine of its angle, sine and cosine of the latitude below it, its longitude. */
let _below = new Float64Array(0);
let _xyz = new Float64Array(0);
let _starts = new Float64Array(0);
let _ends = new Float64Array(0);
const TURN = 2 * Math.PI;

/**
 * Share of the area between two latitudes from which at least `atLeast` of the first `count`
 * satellites are in view at a moment. Along each circle of latitude the result is exact.
 */
export function bandShare(list: readonly Orbit[], count: number, t: number, belt: Belt = {}): number {
	const { south = -90, north = 90, atLeast = 1, limit = LIMIT, rows = 360 } = belt;
	const n = Math.min(count, list.length);
	if (_xyz.length < 3 * n) {
		_xyz = new Float64Array(3 * n);
		_below = new Float64Array(4 * n);
		_starts = new Float64Array(2 * n);
		_ends = new Float64Array(2 * n);
	}
	positionsAt(list, t, _xyz, n);
	let [radius, edge] = [0, 0];
	for (let i = 0; i < n; i++) {
		const r = list[i]!.radius;
		if (r !== radius) [radius, edge] = [r, Math.cos(footprintAngle(r - EARTH_RADIUS, limit))];
		const [x, z] = [_xyz[3 * i]! / r, _xyz[3 * i + 2]! / r];
		_below[4 * i] = edge;
		_below[4 * i + 1] = _xyz[3 * i + 1]! / r;
		_below[4 * i + 2] = Math.hypot(x, z);
		_below[4 * i + 3] = Math.atan2(-z, x) + TURN;
	}
	const [low, high] = [Math.sin(south * DEG), Math.sin(north * DEG)];
	let sum = 0;
	for (let row = 0; row < rows; row++) {
		// Rows of equal area: equal steps of the sine of the latitude.
		const sine = low + ((row + 0.5) / rows) * (high - low);
		sum += along(sine, n, atLeast);
	}
	return sum / (TURN * rows);
}

/** Radians of a circle of latitude, given by its sine, from which enough satellites are in view. */
function along(sine: number, n: number, atLeast: number): number {
	const cosine = Math.sqrt(1 - sine * sine);
	let k = 0;
	let need = atLeast;
	for (let i = 0; i < 4 * n; i += 4) {
		const gap = _below[i]! - sine * _below[i + 1]!;
		const widest = cosine * _below[i + 2]!;
		if (gap >= widest) continue;
		if (gap <= -widest) {
			need--;
			continue;
		}
		const half = Math.acos(gap / widest);
		const from = (_below[i + 3]! - half) % TURN;
		const to = from + 2 * half;
		_starts[k] = from;
		_ends[k++] = Math.min(to, TURN);
		if (to > TURN) {
			_starts[k] = 0;
			_ends[k++] = to - TURN;
		}
	}
	if (need <= 0) return TURN;
	if (k < need) return 0;
	// Walk around the circle and count how many are in view; `since` is where there were enough.
	const [starts, ends] = [_starts.subarray(0, k).sort(), _ends.subarray(0, k).sort()];
	let [open, i, since, sum] = [0, 0, 0, 0];
	for (let j = 0; j < k; j++) {
		for (; i < k && starts[i]! <= ends[j]!; i++) if (++open === need) since = starts[i]!;
		if (open-- === need) sum += ends[j]! - since;
	}
	return sum;
}

// ── The map ─────────────────────────────────────────────────────────────────

/**
 * A map of the globe, 2:1, from 180° W and 90° S on (the first row is the southernmost, as WebGL
 * wants it). Two bytes for each point: how deep it lies inside the area of the satellite that is
 * best for it, and of the second best. 128 is the edge.
 *
 * With 256 × 128 points an edge is out of place by 4 km as a rule and 8 km at most, and by up to
 * 80 km in the corners where two areas meet. With 512 × 256 it is a quarter of that, 1 and 2 km,
 * and up to 40 km in the corners, for about three times the work.
 */
export class CoverageMask {
	readonly width: number;
	readonly height: number;
	/**
	 * Radians from the edge that the map can tell; beyond them it only says inside or outside.
	 * Two points and a little more, so that reading between the points is right next to the edge.
	 */
	readonly range: number;
	/** For a texture with two 8-bit channels (RGFormat, LinearFilter, wrapS repeat, no mipmaps). */
	readonly data: Uint8Array<ArrayBuffer>;
	/** The same bytes, seen so that writing rounds and clamps. */
	readonly #bytes: Uint8ClampedArray;
	readonly #best: Float32Array;
	readonly #second: Float32Array;
	readonly #cosLon: Float32Array;
	readonly #sinLon: Float32Array;
	readonly #cosLat: Float32Array;
	readonly #sinLat: Float32Array;

	constructor(width = 256) {
		const height = width / 2;
		[this.width, this.height] = [width, height];
		this.range = (2.2 * TURN) / width;
		this.data = new Uint8Array(2 * width * height);
		this.#bytes = new Uint8ClampedArray(this.data.buffer);
		this.#best = new Float32Array(width * height);
		this.#second = new Float32Array(width * height);
		// Columns go around twice, so that a satellite at the edge of the map needs no special case.
		this.#cosLon = Float32Array.from(
			{ length: 2 * width },
			(_, i) => -Math.cos(((i + 0.5) / width) * 2 * Math.PI)
		);
		this.#sinLon = Float32Array.from(
			{ length: 2 * width },
			(_, i) => -Math.sin(((i + 0.5) / width) * 2 * Math.PI)
		);
		this.#cosLat = Float32Array.from({ length: height }, (_, j) => Math.sin(((j + 0.5) / height) * Math.PI));
		this.#sinLat = Float32Array.from({ length: height }, (_, j) => -Math.cos(((j + 0.5) / height) * Math.PI));
	}

	/**
	 * Paints the map.
	 * @param xyz positions in the axes of the engine, as from `positionsAt`
	 * @param angle half the width of the area of a satellite in radians
	 * @param grown for each satellite how much of its area is there, 0 to 1; all of it if left out
	 */
	update(xyz: ArrayLike<number>, count: number, angle: number, grown?: ArrayLike<number>): void {
		const { width, height, range } = this;
		const [best, second, bytes] = [this.#best, this.#second, this.#bytes];
		const [cosLons, sinLons] = [this.#cosLon, this.#sinLon];
		best.fill(-range);
		second.fill(-range);
		for (let i = 0; i < count; i++) {
			const size = angle * (grown ? clamp(grown[i]!, 0, 1) : 1);
			if (size <= 0) continue;
			const r = Math.hypot(xyz[3 * i]!, xyz[3 * i + 1]!, xyz[3 * i + 2]!);
			const x = xyz[3 * i]! / r;
			const y = xyz[3 * i + 1]! / r;
			const z = xyz[3 * i + 2]! / r;
			const edge = Math.cos(size);
			const slope = 1 / Math.sin(size);
			// Everything that the map can tell about this satellite lies within this angle.
			const reach = Math.min(size + range, Math.PI);
			const least = Math.cos(reach);
			const lat = Math.asin(clamp(y, -1, 1));
			const flat = Math.hypot(x, z);
			const middle = (Math.atan2(-z, x) / TURN + 0.5) * width - 0.5;
			const from = Math.max(0, Math.ceil(((lat - reach) / Math.PI + 0.5) * height - 0.5));
			const to = Math.min(height - 1, Math.floor(((lat + reach) / Math.PI + 0.5) * height - 0.5));
			for (let j = from; j <= to; j++) {
				const cosLat = this.#cosLat[j]!;
				const sinLat = this.#sinLat[j]!;
				const wide = (least - sinLat * y) / (cosLat * flat);
				if (wide >= 1) continue;
				const half = wide <= -1 ? width / 2 : (Math.acos(wide) / TURN) * width;
				const first = Math.ceil(middle - half);
				const last = Math.min(first + width - 1, Math.floor(middle + half));
				const shift = first < 0 ? width : 0;
				// The dot product along a row is a constant plus a share of cosine and sine.
				const base = (sinLat * y - edge) * slope;
				const p = cosLat * x * slope;
				const q = -cosLat * z * slope;
				const row = j * width;
				for (let k = first + shift; k <= last + shift; k++) {
					const inside = base + p * cosLons[k]! + q * sinLons[k]!;
					const at = row + (k < width ? k : k - width);
					const until = best[at]!;
					if (inside > until) {
						second[at] = until;
						best[at] = inside;
					} else if (inside > second[at]!) second[at] = inside;
				}
			}
		}
		const scale = 127 / range;
		for (let k = 0; k < best.length; k++) {
			bytes[2 * k] = 128 + best[k]! * scale;
			bytes[2 * k + 1] = 128 + second[k]! * scale;
		}
	}

	/** Radians by which a direction lies inside the best (or second best) area, read as the shader reads it. */
	depth(n: Vector3, which: 0 | 1 = 0): number {
		const { width, height } = this;
		const u = (Math.atan2(-n.z, n.x) / TURN + 0.5) * width - 0.5;
		const v = clamp((Math.asin(clamp(n.y, -1, 1)) / Math.PI + 0.5) * height - 0.5, 0, height - 1);
		const [i, j] = [Math.floor(u), Math.min(Math.floor(v), height - 2)];
		const [s, t] = [u - i, v - j];
		const at = (a: number, b: number) => this.data[2 * (b * width + ((a + width) % width)) + which]!;
		const value =
			(1 - t) * ((1 - s) * at(i, j) + s * at(i + 1, j)) + t * ((1 - s) * at(i, j + 1) + s * at(i + 1, j + 1));
		return ((value - 128) / 127) * this.range;
	}
}

/**
 * `vec2 coverDepth(vec3 n)`: radians by which the direction `n` (unit, axes of the engine) lies
 * inside the area of the best and of the second best satellite, from the map `uCoverMask` with its `range` in `uCoverRange`.
 * `float coverEdge(float depth)`: 1 inside, 0 outside, with an edge of about one pixel.
 */
export const MASK_GLSL = /* glsl */ `
uniform sampler2D uCoverMask;
uniform float uCoverRange;
vec2 coverDepth(vec3 n) {
	vec2 at = vec2(atan(-n.z, n.x) * ${(0.5 / Math.PI).toFixed(9)}, asin(clamp(n.y, -1.0, 1.0)) * ${(1 / Math.PI).toFixed(9)}) + 0.5;
	return (textureLod(uCoverMask, at, 0.0).rg * ${(255 / 127).toFixed(9)} - ${(128 / 127).toFixed(9)}) * uCoverRange;
}
float coverEdge(float depth) {
	float w = max(fwidth(depth), 1e-7);
	return smoothstep(-0.75 * w, 0.75 * w, depth);
}
`;

// ── Exact circles ───────────────────────────────────────────────────────────

/** The most circles that one shader should compare with. */
export const MOST_CIRCLES = 64;

/**
 * `vec2 circlesDepth(vec3 n)`, the same values as `coverDepth`, from the satellites themselves.
 * `uCircles[i]` is the direction to a satellite and 1 − cos(angle); see `writeCircle`. The distance
 * between two directions is used instead of their dot product, which is too coarse near the camera:
 * this way the edge is right to about a metre with 32-bit numbers. `n` has to come from the vertices
 * or from the position of the pixel; sine and cosine of a graphics card are off by hundreds of metres.
 */
export const circlesGlsl = (most = MOST_CIRCLES): string => /* glsl */ `
uniform vec4 uCircles[${most}];
uniform int uCircleCount;
vec2 circlesDepth(vec3 n) {
	vec2 depth = vec2(-1.0);
	for (int i = 0; i < ${most}; i++) {
		if (i >= uCircleCount) break;
		vec4 c = uCircles[i];
		vec3 d = n - c.xyz;
		float inside = (c.w - 0.5 * dot(d, d)) / sqrt(c.w * (2.0 - c.w));
		if (inside > depth.x) depth = vec2(inside, depth.x);
		else depth.y = max(depth.y, inside);
	}
	return depth;
}
`;

/** Writes one entry of `uCircles` into an array of four numbers for each. */
export function writeCircle(
	xyz: ArrayLike<number>,
	satellite: number,
	angle: number,
	out: Float32Array,
	slot: number
): void {
	const [x, y, z] = [xyz[3 * satellite]!, xyz[3 * satellite + 1]!, xyz[3 * satellite + 2]!];
	const r = Math.hypot(x, y, z);
	out[4 * slot] = x / r;
	out[4 * slot + 1] = y / r;
	out[4 * slot + 2] = z / r;
	out[4 * slot + 3] = 2 * Math.sin(angle / 2) ** 2;
}

const _near = new Float64Array(MOST_CIRCLES);
/**
 * The satellites whose points on the ground are nearest to a direction, the nearest first: those
 * for `uCircles` in a close view. Returns how many were written into `out`.
 */
export function nearest(
	xyz: ArrayLike<number>,
	count: number,
	direction: Vector3,
	out: Int32Array,
	most = Math.min(out.length, MOST_CIRCLES)
): number {
	let n = 0;
	for (let i = 0; i < count; i++) {
		const [x, y, z] = [xyz[3 * i]!, xyz[3 * i + 1]!, xyz[3 * i + 2]!];
		const near = (x * direction.x + y * direction.y + z * direction.z) / Math.hypot(x, y, z);
		if (n === most && near <= _near[n - 1]!) continue;
		let k = n < most ? n++ : n - 1;
		for (; k > 0 && _near[k - 1]! < near; k--) {
			_near[k] = _near[k - 1]!;
			out[k] = out[k - 1]!;
		}
		_near[k] = near;
		out[k] = i;
	}
	return n;
}
