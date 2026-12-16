import { Quaternion, Vector3 } from 'three';
import { DEG, lerp } from './math';

/**
 * A camera pose in physical space: metres, Earth-centred, double precision.
 * The camera sits `dist` metres from `focus`; `shift` slides the focus away from the
 * middle of the frame without changing perspective, to leave room for text.
 */
export interface Pose {
	focus: Vector3;
	dist: number;
	quat: Quaternion;
	/** Position of the focus as a fraction of the viewport, measured from its centre. */
	shiftX: number;
	shiftY: number;
	/**
	 * A longer lens for small things: the camera stands this many times farther away and sees an
	 * angle that much smaller, so that what lies in the plane of the focus keeps its size, and the
	 * rest is drawn with less perspective. Without it, 1.
	 */
	lens?: number;
}

export const FOV_DEG = 28;
const HALF_TAN = Math.tan((FOV_DEG / 2) * DEG);

/** Camera distance at which `metres` spans `fraction` of the frame height. */
export const distToFitHeight = (metres: number, fraction: number) => metres / (2 * HALF_TAN * fraction);

/** Camera distance at which `metres` spans `fraction` of the frame width. */
export const distToFitWidth = (metres: number, fraction: number, aspect: number) =>
	metres / (2 * HALF_TAN * fraction * aspect);

/** Metres covered by one CSS pixel in the plane of the focus. */
export const metresPerPixel = (dist: number, viewportHeight: number) =>
	(2 * HALF_TAN * dist) / viewportHeight;

export function clonePose(p: Pose): Pose {
	return { ...p, focus: p.focus.clone(), quat: p.quat.clone() };
}

export function copyPose(from: Pose, to: Pose): Pose {
	to.focus.copy(from.focus);
	to.quat.copy(from.quat);
	to.dist = from.dist;
	to.shiftX = from.shiftX;
	to.shiftY = from.shiftY;
	if (from.lens === undefined) delete to.lens;
	else to.lens = from.lens;
	return to;
}

const _z = new Vector3();
export function cameraPosition(p: Pose, out: Vector3): Vector3 {
	return out.copy(p.focus).add(
		_z
			.set(0, 0, 1)
			.applyQuaternion(p.quat)
			.multiplyScalar(p.dist * (p.lens ?? 1))
	);
}

/**
 * Optimal zoom-and-pan path (van Wijk & Nuij, 2003) between two framings a distance
 * `separation` apart. Where two close-ups are far from each other, the path rises
 * until both fit, crosses, and descends, at constant perceived speed.
 *
 * Returns the remaining separation and framing distance at progress t ∈ [0, 1].
 * Written with sinh/cosh ratios instead of differences so that it stays exact
 * across the nine orders of magnitude between a planet and a hard drive.
 */
export function zoomPath(
	separation: number,
	d0: number,
	d1: number,
	t: number,
	rho = 1.35
): { remaining: number; dist: number; length: number } {
	const ratio = Math.log(d1 / d0);
	if (separation < 1e-9 * Math.max(d0, d1)) {
		return {
			remaining: separation * (1 - t),
			dist: d0 * Math.exp(ratio * t),
			length: Math.abs(ratio) / rho
		};
	}
	const r2 = rho * rho;
	const common = r2 * r2 * separation * separation;
	const b0 = ((d1 - d0) * (d1 + d0) + common) / (2 * d0 * r2 * separation);
	const b1 = ((d1 - d0) * (d1 + d0) - common) / (2 * d1 * r2 * separation);
	const start = -Math.asinh(b0);
	const end = -Math.asinh(b1);
	const length = (end - start) / rho;
	if (t <= 0) return { remaining: separation, dist: d0, length };
	if (t >= 1) return { remaining: 0, dist: d1, length };
	const r = lerp(start, end, t);
	const coshRatio = Math.exp(logCosh(end) - logCosh(r));
	// Travel measured back from the destination, so precision is best on arrival.
	const remaining = (d1 / r2) * Math.sinh(end - r) * Math.exp(-logCosh(r));
	return { remaining, dist: d1 * coshRatio, length };
}

function logCosh(x: number): number {
	const a = Math.abs(x);
	return a + Math.log1p(Math.exp(-2 * a)) - Math.LN2;
}

const _delta = new Vector3();

/**
 * Blends two poses along the optimal zoom path. `t` should already be eased; `turn` is the
 * progress of the rotation, if it should run ahead of or behind the rest.
 */
export function blendPose(a: Pose, b: Pose, t: number, out: Pose, turn = t): Pose {
	if (t >= 1) return copyPose(b, out);
	_delta.copy(a.focus).sub(b.focus);
	const separation = _delta.length();
	const path = zoomPath(separation, a.dist, b.dist, t);
	out.dist = path.dist;
	const scale = separation > 0 ? path.remaining / separation : 0;
	out.focus.copy(b.focus).addScaledVector(_delta, scale);
	out.quat.copy(a.quat).slerp(b.quat, turn);
	out.shiftX = lerp(a.shiftX, b.shiftX, t);
	out.shiftY = lerp(a.shiftY, b.shiftY, t);
	if (a.lens === undefined && b.lens === undefined) delete out.lens;
	else out.lens = Math.exp(lerp(Math.log(a.lens ?? 1), Math.log(b.lens ?? 1), t));
	return out;
}
