/**
 * A lattice tower for mobile networks, 30 m high, built here: three legs that lean together,
 * braces between them, a platform and three sector antennas. No model file is needed for a thing
 * that is only straight bars, and no tower that exists is meant.
 */
import { BufferAttribute, BufferGeometry, Color, MeshStandardMaterial, Vector3 } from 'three';
import { TOWER_HEIGHT } from '../../remote/towers';
import { lerp } from '../../world/math';
import type { Model } from '../models';

/** Distance of the legs from the middle at the foot and at the top, in metres. */
const FOOT = 2.3;
const TOP = 0.55;
const STEEL = new Color('#a3a8a8');
const DARK = new Color('#62676a');
const PANEL = new Color('#d9dad6');
const BASE = new Color('#b4b0a6');

class Bars {
	readonly position: number[] = [];
	readonly normal: number[] = [];
	readonly color: number[] = [];

	#quad(a: Vector3, b: Vector3, c: Vector3, d: Vector3, paint: Color): void {
		const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize();
		for (const p of [a, b, c, a, c, d]) {
			this.position.push(p.x, p.y, p.z);
			this.normal.push(n.x, n.y, n.z);
			this.color.push(paint.r, paint.g, paint.b);
		}
	}

	/** A bar with a square section. */
	bar(a: Vector3, b: Vector3, width: number, paint = STEEL, deep = width): void {
		const along = b.clone().sub(a).normalize();
		const side = new Vector3(0, 1, 0).cross(along);
		if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
		side.normalize().multiplyScalar(width / 2);
		const other = along
			.clone()
			.cross(side)
			.setLength(deep / 2);
		const ring = (p: Vector3) =>
			[
				[1, 1],
				[-1, 1],
				[-1, -1],
				[1, -1]
			].map(([u, v]) => p.clone().addScaledVector(side, u!).addScaledVector(other, v!));
		const [p, q] = [ring(a), ring(b)];
		for (let i = 0; i < 4; i++) {
			const j = (i + 1) % 4;
			this.#quad(p[i]!, p[j]!, q[j]!, q[i]!, paint);
		}
		this.#quad(q[0]!, q[1]!, q[2]!, q[3]!, paint);
		this.#quad(p[3]!, p[2]!, p[1]!, p[0]!, paint);
	}

	get geometry(): BufferGeometry {
		const g = new BufferGeometry();
		const f = (list: number[]) => new BufferAttribute(new Float32Array(list), 3);
		g.setAttribute('position', f(this.position));
		g.setAttribute('normal', f(this.normal));
		g.setAttribute('color', f(this.color));
		g.setAttribute('uv', new BufferAttribute(new Float32Array((this.position.length / 3) * 2), 2));
		g.setIndex(Array.from({ length: this.position.length / 3 }, (_, i) => i));
		return g;
	}
}

const corner = (y: number, i: number) => {
	const r = lerp(FOOT, TOP, y / TOWER_HEIGHT);
	const w = ((i * 120 + 30) * Math.PI) / 180;
	return new Vector3(Math.cos(w) * r, y, Math.sin(w) * r);
};

function tower(level: 0 | 1 | 2): BufferGeometry {
	const b = new Bars();
	const fields = [12, 8, 4][level]!;
	const thick = [0.15, 0.17, 0.24][level]!;
	// The fields get lower towards the top, as the legs come closer.
	const heights = Array.from({ length: fields + 1 }, (_, i) => TOWER_HEIGHT * (1 - (1 - i / fields) ** 1.25));
	for (let i = 0; i < 3; i++) {
		b.bar(corner(0, i), corner(TOWER_HEIGHT, i), thick);
		if (level < 2) b.bar(corner(-0.25, i), corner(0.35, i), 0.9, BASE);
		for (let k = 0; k < fields; k++) {
			const [low, high] = [heights[k]!, heights[k + 1]!];
			const j = (i + 1) % 3;
			const flip = k % 2 === 1;
			b.bar(corner(low, flip ? j : i), corner(high, flip ? i : j), thick * 0.5);
			if (level === 0) b.bar(corner(low, flip ? i : j), corner(high, flip ? j : i), thick * 0.5);
			if (level < 2) b.bar(corner(high, i), corner(high, j), thick * 0.5);
		}
	}
	const up = (x: number, y: number, z: number) => new Vector3(x, y, z);
	// The ladder with its cables, the mast on top, and the antennas for three directions.
	if (level < 2) b.bar(up(0, 0.3, 0), up(0, TOWER_HEIGHT, 0), 0.24, DARK, 0.08);
	b.bar(up(0, TOWER_HEIGHT, 0), up(0, TOWER_HEIGHT + 2.6, 0), 0.08);
	for (let i = 0; i < 3; i++) {
		const w = ((i * 120 + 90) * Math.PI) / 180;
		const out = up(Math.cos(w), 0, Math.sin(w));
		const aside = up(-Math.sin(w), 0, Math.cos(w));
		const ends = [-0.95, 0.95].map((s) => out.clone().multiplyScalar(1.5).addScaledVector(aside, s));
		for (const y of [TOWER_HEIGHT - 2.2, TOWER_HEIGHT - 0.6]) {
			const at = (p: Vector3) => p.clone().setY(y);
			if (level < 2) b.bar(at(ends[0]!), at(ends[1]!), 0.07);
			if (level < 2) b.bar(at(out.clone().multiplyScalar(0.4)), at(out.clone().multiplyScalar(1.5)), 0.08);
		}
		for (const end of ends) {
			const foot = end.clone().addScaledVector(out, 0.12);
			b.bar(foot.clone().setY(TOWER_HEIGHT - 2.5), foot.clone().setY(TOWER_HEIGHT - 0.3), 0.32, PANEL, 0.14);
			if (level === 0)
				b.bar(end.clone().setY(TOWER_HEIGHT - 3.1), end.clone().setY(TOWER_HEIGHT - 2.6), 0.28, DARK, 0.2);
		}
	}
	// The cabinet at the foot.
	if (level < 2) b.bar(up(2.2, -0.1, 3.2), up(2.2, 2.1, 3.2), 1.1, PANEL, 2.4);
	return b.geometry;
}

export function towerModel(): Model {
	const material = new MeshStandardMaterial({ roughness: 0.62, metalness: 0.15 });
	return new Map(
		(['tower', 'tower-mid', 'tower-low'] as const).map((name, i) => [
			name,
			[{ geometry: tower(i as 0 | 1 | 2), material }]
		])
	);
}
