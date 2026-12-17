import { Vector3 } from 'three';
import { EARTH_RADIUS } from '../physics/facts';
import { DEG } from '../world/math';
import { FOV_DEG } from '../world/pose';
import { HUBS } from './actors/network';
import { BLOCK, CABLES, FINE, FINE_BLOCKS } from './cables';
import type { Satellite } from './actors/satellites';
import type { View } from './view';

export type Pick =
	| { kind: 'hub'; city: string }
	| { kind: 'cable'; index: number; name: string; year: number | null }
	| { kind: 'satellite'; shell: Satellite['shell'] };

const _p = new Vector3();
const _a = new Vector3();
const _s = new Vector3();

/**
 * What is meant by a point of the window: a cable if one passes within reach, for only a cable can be
 * opened, and cities lie exactly where most of them meet. Then a city, then a satellite.
 */
export function pick(
	view: View,
	satellites: readonly Satellite[],
	x: number,
	y: number,
	reach: number
): Pick | null {
	const cable = cableAt(view, x, y, reach * 0.8);
	if (cable) return cable;
	const seen = (dir: Vector3, out: Vector3) => {
		_p.copy(dir).multiplyScalar(EARTH_RADIUS * 1.0005);
		if (_a.copy(view.position).sub(_p).dot(dir) < 0) return false;
		view.project(_p, out);
		return true;
	};
	let best = reach;
	let found: Pick | null = null;
	for (const hub of HUBS) {
		if (!seen(hub.dir, _s)) continue;
		const d = Math.hypot(_s.x - x, _s.y - y);
		if (d < best) [best, found] = [d, { kind: 'hub', city: hub.city }];
	}
	if (found) return found;
	for (const s of satellites) {
		if (view.behindEarth(s.position)) continue;
		view.project(s.position, _s);
		const d = Math.hypot(_s.x - x, _s.y - y);
		if (d < best) [best, found] = [d, { kind: 'satellite', shell: s.shell }];
	}
	return found;
}

/** The cable whose line passes closest to a point of the window, if one does within `reach` pixels. */
export function cableAt(view: View, x: number, y: number, reach: number): Pick | null {
	const { a, b, cable, count } = FINE;
	const { position, right, up, back } = view;
	const f = view.height / 2 / Math.tan((FOV_DEG / 2) * DEG);
	const cx = view.width * (0.5 + view.shiftX);
	const cy = view.height * (0.5 - view.shiftY);
	const [px, py, pz] = position.toArray().map((v) => v / (EARTH_RADIUS * 1.0005)) as [number, number, number];
	// Position in the window and distance along the view of a point, in units of the Earth's radius.
	let sx = 0;
	let sy = 0;
	let sz = 0;
	const project = (from: Float32Array, i: number) => {
		const u = from[i]! - px;
		const v = from[i + 1]! - py;
		const w = from[i + 2]! - pz;
		sz = -(u * back.x + v * back.y + w * back.z);
		const s = f / Math.max(sz, 1e-9);
		sx = cx + (u * right.x + v * right.y + w * right.z) * s;
		sy = cy - (u * up.x + v * up.y + w * up.z) * s;
		// Whether it is on the near side of the globe.
		return from[i]! * px + from[i + 1]! * py + from[i + 2]! * pz > 1;
	};
	let best = reach;
	let found = -1;
	for (let k = 0, i = 0; i < count; k += 4, i += BLOCK) {
		const radius = FINE_BLOCKS[k + 3]!;
		project(FINE_BLOCKS, k);
		if (sz + radius <= 0) continue;
		// No point of the ball appears farther than this from where its centre does.
		const spread = (radius * (f + Math.hypot(sx - cx, sy - cy))) / (sz - radius);
		if (sz > radius && Math.hypot(sx - x, sy - y) > spread + best) continue;
		const end = Math.min(i + BLOCK, count);
		for (let j = i; j < end; j++) {
			if (!project(a, j * 3)) continue;
			const ax = sx;
			const ay = sy;
			if (!project(b, j * 3)) continue;
			const dx = sx - ax;
			const dy = sy - ay;
			const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
			const d = Math.hypot(ax + dx * t - x, ay + dy * t - y);
			if (d < best) [best, found] = [d, cable[j]!];
		}
	}
	if (found < 0) return null;
	const { index, name, year } = CABLES[found]!;
	return { kind: 'cable', index, name, year };
}
