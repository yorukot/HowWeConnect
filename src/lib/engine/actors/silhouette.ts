import { BufferGeometry, Color, MeshBasicMaterial, Shape, ShapeGeometry, Vector2 } from 'three';
import { PERSON } from '../../physics/facts';
import { color } from '../palette';

type Point = readonly [x: number, y: number, corner?: 1];

/**
 * Right half of the outline of a standing adult, from the crown down to the space between the
 * legs; metres from the middle and above the ground, for a height of 1.75 m. It is a measure and
 * not a portrait, so it has no face, no clothes and no other detail.
 */
const HALF: readonly Point[] = [
	[0, 1.75],
	[0.03, 1.744],
	[0.055, 1.724],
	[0.071, 1.692],
	[0.076, 1.653],
	[0.072, 1.612],
	[0.061, 1.574],
	[0.052, 1.546],
	[0.05, 1.52],
	[0.052, 1.492],
	[0.068, 1.468],
	[0.11, 1.45],
	[0.158, 1.434],
	[0.192, 1.41],
	[0.212, 1.368],
	[0.22, 1.305],
	[0.226, 1.2],
	[0.233, 1.1],
	[0.241, 1],
	[0.247, 0.9],
	[0.253, 0.85],
	[0.252, 0.795],
	[0.243, 0.762],
	[0.231, 0.762],
	[0.222, 0.795],
	[0.216, 0.86],
	[0.206, 0.93],
	[0.195, 1.03],
	[0.186, 1.11],
	[0.177, 1.2],
	[0.167, 1.29, 1],
	[0.16, 1.2],
	[0.154, 1.11],
	[0.152, 1.03],
	[0.156, 0.95],
	[0.159, 0.87],
	[0.157, 0.77],
	[0.149, 0.64],
	[0.14, 0.5],
	[0.134, 0.36],
	[0.127, 0.22],
	[0.12, 0.1],
	[0.117, 0.06],
	[0.124, 0.032],
	[0.129, 0.012],
	[0.124, 0, 1],
	[0.056, 0, 1],
	[0.046, 0.008],
	[0.047, 0.04],
	[0.05, 0.09],
	[0.048, 0.2],
	[0.043, 0.34],
	[0.038, 0.48],
	[0.031, 0.62],
	[0.02, 0.74],
	[0.007, 0.812],
	[0, 0.825, 1]
];
const DRAWN = 1.75;
/** Points between two of the outline. */
const SMOOTH = 5;

/** The outline as a closed curve, symmetrical, its highest point exactly at `height`. */
export function outline(height = PERSON): Vector2[] {
	const k = height / DRAWN;
	// The curve goes on past the crown as it came, mirrored.
	const points: Point[] = [[-HALF[1]![0], HALF[1]![1]], ...HALF];
	const half: Vector2[] = [];
	for (let i = 1; i < points.length - 1; i++) {
		const b = points[i]!;
		const c = points[i + 1]!;
		// A corner ends the curve: what lies beyond it does not bend it.
		const a = b[2] ? b : points[i - 1]!;
		const d = c[2] ? c : (points[i + 2] ?? c);
		for (let j = 0; j < SMOOTH; j++) {
			const t = j / SMOOTH;
			const at = (n: 0 | 1) =>
				0.5 *
				(2 * b[n] +
					(c[n] - a[n]) * t +
					(2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t +
					(3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3);
			half.push(new Vector2(at(0) * k, at(1) * k));
		}
	}
	half.push(new Vector2(0, HALF.at(-1)![1] * k));
	const other = half
		.slice(1, -1)
		.reverse()
		.map(({ x, y }) => new Vector2(-x, y));
	return [...half, ...other];
}

/** A flat figure in one grey that stands on the ground and faces the viewer. */
export class Silhouette {
	readonly geometry: BufferGeometry = new ShapeGeometry(new Shape(outline()));
	readonly material = new MeshBasicMaterial({ toneMapped: false });
	readonly #grey = new Color('#8b9094');

	/** @param presence 0 not there, 1 there; in between it is as pale as the paper lets it be */
	show(presence: number): void {
		this.material.color.copy(color('paper')).lerp(this.#grey, presence);
	}

	dispose(): void {
		this.geometry.dispose();
		this.material.dispose();
	}
}
