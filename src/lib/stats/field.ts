import { clamp } from '../world/math';

/** Outer size of one unit, a 3.5-inch drive lying flat: right, up and towards the viewer. */
export const UNIT = { width: 0.1016, height: 0.01999, depth: 0.14699 } as const;
/** Space left between neighbours, the same on both sides. */
export const SPACING = 0.012;
export const PITCH = { x: UNIT.width + SPACING, z: UNIT.depth + SPACING } as const;
/** Two full plates. */
export const CAPACITY = 200;

/** Numbers per unit in `dye`: colour in linear light, strength, and haze. */
export const DYE = 5;

/**
 * Everything the renderer needs to know about the units, as plain numbers.
 *
 * Positions are metres on the floor the plates stand on: x to the right, y up, z towards the
 * viewer, measured to the middle of a unit's underside. A unit keeps its index for good.
 */
export interface Field {
	/** x, y, z per unit. */
	readonly at: Float32Array;
	/** Red, green, blue, strength of the dye, haze (0 plain … 1 lost in the paper). */
	readonly dye: Float32Array;
	/** 1 for units that exist, 0 for those waiting for their entrance. */
	readonly present: Float32Array;
}

export const makeField = (count = CAPACITY): Field => ({
	at: new Float32Array(count * 3),
	dye: new Float32Array(count * DYE),
	present: new Float32Array(count)
});

export function copyField(from: Field, to: Field): Field {
	to.at.set(from.at);
	to.dye.set(from.dye);
	to.present.set(from.present);
	return to;
}

export interface Bounds {
	min: [number, number, number];
	max: [number, number, number];
}

/** The box around all units that are present, or around a selection of them. */
export function boundsOf(field: Field, units?: readonly number[]): Bounds {
	const min: Bounds['min'] = [Infinity, Infinity, Infinity];
	const max: Bounds['max'] = [-Infinity, -Infinity, -Infinity];
	const include = (i: number) => {
		if (field.present[i]! < 0.5) return;
		const half = [UNIT.width / 2, 0, UNIT.depth / 2];
		for (let k = 0; k < 3; k++) {
			const p = field.at[i * 3 + k]!;
			min[k] = Math.min(min[k]!, p - half[k]!);
			max[k] = Math.max(max[k]!, p + (k === 1 ? UNIT.height : half[k]!));
		}
	};
	if (units) units.forEach(include);
	else for (let i = 0; i < field.present.length; i++) include(i);
	return { min, max };
}

/** Pairs of units whose boxes overlap by more than `tolerance` metres in every direction. */
export function clashes(field: Field, tolerance = 0.001): [number, number][] {
	const { at, present } = field;
	const found: [number, number][] = [];
	const [w, h, d] = [UNIT.width - tolerance, UNIT.height - tolerance, UNIT.depth - tolerance];
	for (let i = 0; i < present.length; i++) {
		if (present[i]! < 0.5) continue;
		for (let j = i + 1; j < present.length; j++)
			if (
				Math.abs(at[i * 3]! - at[j * 3]!) < w &&
				Math.abs(at[i * 3 + 2]! - at[j * 3 + 2]!) < d &&
				Math.abs(at[i * 3 + 1]! - at[j * 3 + 1]!) < h &&
				present[j]! >= 0.5
			)
				found.push([i, j]);
	}
	return found;
}

export interface Hit {
	unit: number;
	distance: number;
}

/** First unit met by a ray given in metres on the floor of the plates. */
export function pickUnit(
	field: Field,
	origin: readonly [number, number, number],
	direction: readonly [number, number, number],
	margin = SPACING / 2
): Hit | null {
	const half = [UNIT.width / 2 + margin, UNIT.height / 2 + margin, UNIT.depth / 2 + margin];
	let best: Hit | null = null;
	for (let i = 0; i < field.present.length; i++) {
		if (field.present[i]! < 0.5) continue;
		let near = 0;
		let far = Infinity;
		for (let k = 0; k < 3 && near <= far; k++) {
			const centre = field.at[i * 3 + k]! + (k === 1 ? UNIT.height / 2 : 0);
			const d = Math.abs(direction[k]!) < 1e-12 ? 1e-12 : direction[k]!;
			const a = (centre - half[k]! - origin[k]!) / d;
			const b = (centre + half[k]! - origin[k]!) / d;
			near = Math.max(near, Math.min(a, b));
			far = Math.min(far, Math.max(a, b));
		}
		if (near <= far && (!best || near < best.distance)) best = { unit: i, distance: near };
	}
	return best;
}

/** Largest distance any unit would have to travel between two fields. */
export function farthest(a: Field, b: Field): number {
	let most = 0;
	for (let i = 0; i < a.present.length; i++) {
		if (a.present[i]! < 0.5 && b.present[i]! < 0.5) continue;
		if (a.present[i]! < 0.5 !== b.present[i]! < 0.5) return Infinity;
		const j = i * 3;
		most = Math.max(
			most,
			Math.hypot(a.at[j]! - b.at[j]!, a.at[j + 1]! - b.at[j + 1]!, a.at[j + 2]! - b.at[j + 2]!)
		);
	}
	return clamp(most, 0, 1e9);
}
