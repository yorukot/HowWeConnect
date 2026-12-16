/**
 * One mesh for a surface that has no end: rings round the foot of the camera, as close together as
 * the picture needs them.
 *
 * The distances of the rings are worked out every frame from the line of the ground in front of the
 * camera, so that each ring is about as high on the screen as the next, from a few centimetres
 * beside the cable to the far end of a slope. Only the sector that is in the picture is covered.
 * There are no tiles, so there are no edges between them. Heights are read with as much detail as
 * the distance between two vertices can carry, which keeps the surface still while the rings move.
 */
import {
	BufferAttribute,
	BufferGeometry,
	DataTexture,
	FloatType,
	NearestFilter,
	RGFormat,
	Vector3,
	Vector4
} from 'three';
import { clamp } from '../../world/math';

const STEPS = 420;

export class PolarGrid {
	readonly geometry = new BufferGeometry();
	/** Distance of every ring from the foot of the camera, and the distance to the next one. */
	readonly rings: DataTexture;
	/** Heading of the middle of the sector, its half width, radians between two spokes. */
	readonly sector = new Vector4();
	readonly #data: Float32Array;
	readonly #count: number;
	readonly #spokes: number;
	readonly #r = new Float64Array(STEPS);
	readonly #sum = new Float64Array(STEPS);

	constructor(rings: number, spokes: number) {
		this.#count = rings;
		this.#spokes = spokes;
		const at = new Float32Array(rings * (spokes + 1) * 3);
		const index = new (rings * (spokes + 1) > 65535 ? Uint32Array : Uint16Array)((rings - 1) * spokes * 6);
		for (let i = 0, k = 0; i < rings; i++)
			for (let j = 0; j <= spokes; j++, k++) at.set([i, (j / spokes) * 2 - 1, 0], k * 3);
		for (let i = 0, k = 0; i < rings - 1; i++)
			for (let j = 0; j < spokes; j++, k += 6) {
				const a = i * (spokes + 1) + j;
				const b = a + spokes + 1;
				// Seen from above, with the diagonals alternating.
				if ((i + j) % 2) index.set([a, a + 1, b, b, a + 1, b + 1], k);
				else index.set([a, a + 1, b + 1, a, b + 1, b], k);
			}
		this.geometry.setAttribute('position', new BufferAttribute(at, 3));
		this.geometry.setIndex(new BufferAttribute(index, 1));
		this.#data = new Float32Array(rings * 2);
		this.rings = new DataTexture(this.#data, rings, 1, RGFormat, FloatType);
		this.rings.minFilter = this.rings.magFilter = NearestFilter;
		this.rings.needsUpdate = true;
	}

	get triangles(): number {
		return (this.#count - 1) * this.#spokes * 2;
	}

	/**
	 * @param rays middle, across and up of the picture, see `setRays`
	 * @param height of the camera above the surface at a distance in front of it
	 * @param reach how far the surface is drawn
	 * @returns false if nothing of it can be in the picture
	 */
	update(
		rays: { middle: Vector3; across: Vector3; up: Vector3 },
		height: (r: number, cos: number, sin: number) => number,
		reach: number
	): boolean {
		const { middle, across, up } = rays;
		const heading =
			Math.hypot(middle.x, middle.z) > 1e-4 ? Math.atan2(middle.z, middle.x) : Math.atan2(up.z, up.x);
		const [cos, sin] = [Math.cos(heading), Math.sin(heading)];
		const foot = Math.max(Math.abs(height(0, cos, sin)), 1e-4);

		// Along the edge of the picture: how far to the side, and how steeply down, it can be seen.
		let wide = 0;
		let steepest = -Infinity;
		const ray = this.#ray;
		for (let i = 0; i < 32; i++) {
			const t = i / 8;
			const side = Math.floor(t);
			const f = (t - side) * 2 - 1;
			const [u, v] = side === 0 ? [f, -1] : side === 1 ? [1, f] : side === 2 ? [-f, 1] : [-1, -f];
			ray
				.copy(middle)
				.addScaledVector(across, u * 1.04)
				.addScaledVector(up, v * 1.04);
			const level = Math.hypot(ray.x, ray.z);
			steepest = Math.max(steepest, -ray.y / Math.max(level, 1e-6));
			const turn = Math.abs(Math.atan2(ray.z * cos - ray.x * sin, ray.x * cos + ray.z * sin));
			if (level > 1e-3) wide = Math.max(wide, turn);
		}
		// The foot of the camera itself is in the picture.
		const down = this.#inside(middle, across, up);
		if (down || wide > 2.2) wide = Math.PI;
		const first = down || steepest > 6 ? 0 : steepest > 0 ? (foot / steepest) * 0.55 : foot * 1.5;

		const { r, sum } = { r: this.#r, sum: this.#sum };
		const growth = Math.pow(reach / Math.max(first, foot * 0.04), 1 / (STEPS - 1));
		let total = 0;
		let before = 0;
		for (let i = 0; i < STEPS; i++) {
			r[i] = i === 0 ? first : Math.max(first, foot * 0.04) * Math.pow(growth, i);
			const h = height(r[i]!, cos, sin);
			const step = i ? r[i]! - r[i - 1]! : 1;
			const fall = i ? (before - h) / step : 0;
			// How fast the ground climbs in the picture here, in radians a metre.
			const seen = Math.max(0, (r[i]! * -fall + h) / (r[i]! * r[i]! + h * h));
			const density = seen + 0.1 / (r[i]! + foot * 0.4);
			if (i) total += density * step;
			sum[i] = total;
			before = h;
		}
		const n = this.#count;
		for (let i = 0, k = 0; i < n; i++) {
			const want = (i / (n - 1)) * total;
			while (k < STEPS - 2 && sum[k + 1]! < want) k++;
			const t = clamp((want - sum[k]!) / Math.max(1e-12, sum[k + 1]! - sum[k]!), 0, 1);
			this.#data[i * 2] = r[k]! + (r[k + 1]! - r[k]!) * t;
		}
		for (let i = 0; i < n; i++) {
			const next = this.#data[Math.min(n - 1, i + 1) * 2]!;
			const last = this.#data[Math.max(0, i - 1) * 2]!;
			this.#data[i * 2 + 1] = (next - last) / (i === 0 || i === n - 1 ? 1 : 2);
		}
		this.rings.needsUpdate = true;
		this.sector.set(heading, wide, (2 * wide) / this.#spokes, 0);
		return true;
	}

	readonly #ray = new Vector3();

	#inside(middle: Vector3, across: Vector3, up: Vector3): boolean {
		// Solve middle + u across + v up ∥ (0, -1, 0).
		const det = across.x * up.z - across.z * up.x;
		if (Math.abs(det) < 1e-6) return false;
		const u = (-middle.x * up.z + middle.z * up.x) / det;
		const v = (-across.x * middle.z + across.z * middle.x) / det;
		return Math.abs(u) < 1.25 && Math.abs(v) < 1.25 && middle.y + u * across.y + v * up.y < 0;
	}

	dispose(): void {
		this.geometry.dispose();
		this.rings.dispose();
	}
}

/** GLSL: where a vertex stands from the foot of the camera, and how far it is to the next ones. */
export const POLAR = /* glsl */ `
uniform sampler2D uRings;
uniform vec4 uSector;
vec2 onRing(vec3 at, out float apart) {
	vec2 ring = texelFetch(uRings, ivec2(int(at.x + 0.5), 0), 0).rg;
	float a = uSector.x + at.y * uSector.y;
	apart = max(ring.g, ring.r * uSector.z);
	return ring.r * vec2(cos(a), sin(a));
}
`;
