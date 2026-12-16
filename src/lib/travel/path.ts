/**
 * The cables of "How data travels", as lines in space.
 *
 * Cables are drawn by the modelling scripts and travelled by the signal, so both read the
 * same control points and round the corners in the same way (`rounded` in
 * scripts/assets/travel.py). Coordinates are metres in the frame of the quarter: x east,
 * y up, z south.
 */
import { Vector3 } from 'three';
import cables from './layout/cables.json';

export type CableId = keyof typeof cables;
export type Triple = readonly [number, number, number];

/** Segments of every rounded corner. */
const CORNER = 8;

/**
 * A polyline whose corners are replaced by parabolas that begin `bend` metres before and end
 * `bend` metres after the corner, or halfway along a side that is too short.
 */
export function rounded(points: readonly Triple[], bend: number): Vector3[] {
	const p = points.map((q) => new Vector3(...q));
	const out = [p[0]!.clone()];
	for (let i = 1; i < p.length - 1; i++) {
		const [a, b, c] = [p[i - 1]!, p[i]!, p[i + 1]!];
		const before = a.clone().sub(b);
		const after = c.clone().sub(b);
		const start = b.clone().addScaledVector(before, Math.min(0.5, bend / before.length()));
		const end = b.clone().addScaledVector(after, Math.min(0.5, bend / after.length()));
		for (let k = 0; k <= CORNER; k++) {
			const t = k / CORNER;
			out.push(
				start
					.clone()
					.multiplyScalar((1 - t) * (1 - t))
					.addScaledVector(b, 2 * t * (1 - t))
					.addScaledVector(end, t * t)
			);
		}
	}
	out.push(p.at(-1)!.clone());
	return out.filter((q, i) => i === 0 || q.distanceToSquared(out[i - 1]!) > 1e-12);
}

/** A line that can be asked for the point and the direction at any distance from its start. */
export class Path {
	readonly points: readonly Vector3[];
	/** Distance from the start to every point. */
	readonly at: Float64Array;

	constructor(points: readonly Vector3[]) {
		this.points = points;
		this.at = new Float64Array(points.length);
		for (let i = 1; i < points.length; i++)
			this.at[i] = this.at[i - 1]! + points[i]!.distanceTo(points[i - 1]!);
	}

	get length(): number {
		return this.at.at(-1)!;
	}

	#segment(s: number): number {
		let low = 0;
		let high = this.at.length - 2;
		while (low < high) {
			const middle = (low + high + 1) >> 1;
			if (this.at[middle]! <= s) low = middle;
			else high = middle - 1;
		}
		return low;
	}

	point(s: number, out = new Vector3()): Vector3 {
		const i = this.#segment(s);
		const span = this.at[i + 1]! - this.at[i]!;
		const t = Math.min(1, Math.max(0, (s - this.at[i]!) / span));
		return out.lerpVectors(this.points[i]!, this.points[i + 1]!, t);
	}

	direction(s: number, out = new Vector3()): Vector3 {
		const i = this.#segment(s);
		return out.subVectors(this.points[i + 1]!, this.points[i]!).normalize();
	}
}

const made = new Map<CableId, Path>();
export function cable(id: CableId): Path {
	let path = made.get(id);
	if (!path) {
		const { points, bend } = cables[id];
		made.set(id, (path = new Path(rounded(points as unknown as Triple[], bend))));
	}
	return path;
}
