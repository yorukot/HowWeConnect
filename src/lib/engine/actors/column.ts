import {
	BufferAttribute,
	BufferGeometry,
	type Color,
	Mesh,
	MeshDepthMaterial,
	MeshStandardMaterial,
	type Scene,
	type Texture,
	Vector2,
	Vector3
} from 'three';
import { EARTH_RADIUS } from '../../physics/facts';
import { columnMaterial, type ColumnUniforms } from '../shaders/column';
import type { View } from '../view';

const ROWS = 40;

export interface Placement {
	/** Start of the row in metres. */
	origin: Vector3;
	axis: Vector3;
	sideX: Vector3;
	sideZ: Vector3;
	halfX: number;
	halfZ: number;
	/** Length of one device along the axis. */
	device: number;
}

/** One row of devices of any length. See shaders/column for how it stays precise. */
export class Column {
	readonly mesh: Mesh;
	readonly #material: MeshStandardMaterial;
	readonly #u: ColumnUniforms;
	readonly #rel = new Vector3();

	constructor(scene: Scene, ink: Color, look: { map?: Texture; color?: string; roughness?: number }) {
		this.#u = {
			uFoot: { value: new Vector3() },
			uAxis: { value: new Vector3() },
			uSideX: { value: new Vector3() },
			uSideZ: { value: new Vector3() },
			uHalf: { value: new Vector2() },
			uFrom: { value: 0 },
			uTo: { value: 1 },
			uDevice: { value: 1 },
			uPhase: { value: 0 },
			uMinPx: { value: 1.5 },
			uPerPixel: { value: 0.001 },
			uInk: { value: ink },
			uOpacity: { value: 1 },
			uGlobeCam: { value: new Vector3() },
			uGlobeScale: { value: 1 },
			uGlobe: { value: 0 }
		};
		this.#material = columnMaterial(
			new MeshStandardMaterial({
				map: look.map ?? null,
				color: look.color ?? '#ffffff',
				roughness: look.roughness ?? 0.62,
				metalness: 0,
				transparent: true
			}),
			this.#u
		);
		this.mesh = new Mesh(columnGeometry(), this.#material);
		this.mesh.frustumCulled = false;
		this.mesh.castShadow = this.mesh.receiveShadow = true;
		this.mesh.customDepthMaterial = columnMaterial(new MeshDepthMaterial(), this.#u, true);
		this.mesh.visible = false;
		scene.add(this.mesh);
	}

	/**
	 * @param from first device drawn, @param to end of the last one, both in devices
	 * @param widthPx width on screen below which the row becomes a line
	 */
	update(view: View, place: Placement, from: number, to: number, widthPx: number, opacity: number): void {
		const visible = to > from && opacity > 0.004;
		this.mesh.visible = visible;
		if (!visible) return;
		const u = this.#u;
		const unit = view.nearUnit;
		const rel = this.#rel.copy(view.position).sub(place.origin);
		// Both ends are measured from the point nearest the camera, in double precision.
		const start = from * place.device;
		const end = to * place.device;
		const foot = Math.min(Math.max(rel.dot(place.axis), start), end);
		u.uFoot.value.copy(place.axis).multiplyScalar(foot).sub(rel).divideScalar(unit);
		u.uAxis.value.copy(place.axis);
		u.uSideX.value.copy(place.sideX);
		u.uSideZ.value.copy(place.sideZ);
		u.uHalf.value.x = place.halfX / unit;
		u.uHalf.value.y = place.halfZ / unit;
		u.uFrom.value = (start - foot) / unit;
		u.uTo.value = (end - foot) / unit;
		u.uDevice.value = place.device / unit;
		const joints = foot / place.device;
		u.uPhase.value = joints - Math.floor(joints);
		u.uMinPx.value = widthPx;
		u.uPerPixel.value = view.metresPerPixel(1);
		u.uOpacity.value = opacity;
		u.uGlobeCam.value.copy(view.position).divideScalar(EARTH_RADIUS);
		u.uGlobeScale.value = unit / EARTH_RADIUS;
		u.uGlobe.value = view.altitude > 2e5 ? 1 : 0;
	}

	dispose(): void {
		this.mesh.removeFromParent();
		this.mesh.geometry.dispose();
		this.#material.dispose();
		this.mesh.customDepthMaterial?.dispose();
	}
}

/**
 * Four sides with ROWS rows each. `position.y` runs from −1 to 1 and is warped in the
 * shader; `uv.x` runs once around, matching the order in which the side texture was baked.
 */
function columnGeometry(): BufferGeometry {
	const L = 0.14699;
	const W = 0.1016;
	const around = 2 * (L + W);
	const sides: [number, number, number, number, number, number, number, number][] = [
		// x0, z0, x1, z1, nx, nz, u0, u1
		[-1, 1, 1, 1, 0, 1, 0, L / around],
		[1, 1, 1, -1, 1, 0, L / around, (L + W) / around],
		[1, -1, -1, -1, 0, -1, (L + W) / around, (2 * L + W) / around],
		[-1, -1, -1, 1, -1, 0, (2 * L + W) / around, 1]
	];
	const position: number[] = [];
	const normal: number[] = [];
	const uv: number[] = [];
	const index: number[] = [];
	for (const [x0, z0, x1, z1, nx, nz, u0, u1] of sides) {
		const base = position.length / 3;
		for (let i = 0; i <= ROWS; i++) {
			const y = (i / ROWS) * 2 - 1;
			position.push(x0, y, z0, x1, y, z1);
			normal.push(nx, 0, nz, nx, 0, nz);
			uv.push(u0, 0, u1, 0);
			if (i === ROWS) break;
			const a = base + i * 2;
			index.push(a, a + 1, a + 3, a, a + 3, a + 2);
		}
	}
	// Flat ends, visible on rows too short to carry a modelled device on top.
	for (const y of [-1, 1]) {
		const base = position.length / 3;
		position.push(-1, y, -1, 1, y, -1, 1, y, 1, -1, y, 1);
		for (let k = 0; k < 4; k++) {
			normal.push(0, y, 0);
			uv.push(0.02, 0);
		}
		if (y > 0) index.push(base, base + 2, base + 1, base, base + 3, base + 2);
		else index.push(base, base + 1, base + 2, base, base + 2, base + 3);
	}
	const g = new BufferGeometry();
	g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
	g.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
	g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
	g.setIndex(index);
	return g;
}
