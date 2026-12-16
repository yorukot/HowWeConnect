/**
 * Many parts drawn at once.
 *
 * All parts of a model that share a material go into one batch, which costs one draw call
 * however many parts are on show. Each can still be moved, dissolved, left out or swapped
 * for a simpler version by itself. Parts are called `<thing>`, `<thing>-mid` and
 * `<thing>-low` in the model; here they are the levels of one thing.
 */
import {
	BatchedMesh,
	BufferAttribute,
	type BufferGeometry,
	Matrix4,
	type MeshDepthMaterial,
	type MeshStandardMaterial,
	type Object3D,
	Sphere,
	Vector3,
	Vector4
} from 'three';
import type { Model } from '../models';

const LEVELS = ['', '-mid', '-low'] as const;

/** One of several equal things, for a model that is a kit. */
export interface Copy {
	/** Name of the thing in the model. */
	thing: string;
	matrix: Matrix4;
	/** Multiplies the colour; 1 leaves it alone. */
	tint?: readonly [number, number, number];
}

interface Piece {
	batch: number;
	instance: number;
	/** Shape of each of the three levels, or −1 where the thing has nothing of this material. */
	shapes: number[];
}

export interface Thing {
	readonly name: string;
	/** Position and radius in the metres of the neighbourhood. */
	readonly sphere: Sphere;
	/** Triangles of the three levels; a level that was not modelled is the next finer one. */
	readonly triangles: readonly number[];
	readonly matrix: Matrix4;
	readonly pieces: readonly Piece[];
	readonly tint: readonly [number, number, number];
	level: number;
	solid: number;
	readonly moved: Vector3;
}

const PLAIN = [1, 1, 1] as const;
const base = (name: string) => name.replace(/-(mid|low)$/, '');

export class Assembly {
	readonly meshes: BatchedMesh[] = [];
	readonly things: Thing[] = [];
	readonly #matrix = new Matrix4();
	readonly #state = new Vector4();

	/**
	 * @param copies where the things stand
	 * @param dress makes the material of a batch from the one of the model
	 * @param depth material for the shadow map, shared by all
	 */
	constructor(
		parent: Object3D,
		model: Model,
		copies: readonly Copy[],
		dress: (material: MeshStandardMaterial) => MeshStandardMaterial,
		depth: MeshDepthMaterial
	) {
		const wanted = copies;
		const used = new Set(wanted.map((c) => c.thing));
		const parts = [...model].filter(([name]) => used.has(base(name)));
		const materials = [...new Set(parts.flatMap(([, list]) => list.map((p) => p.material)))];
		// shape[material][part of the model] = id of the geometry in the batch of the material
		const shapes = materials.map(() => new Map<string, number>());
		const size = new Map<string, number>();
		materials.forEach((material, m) => {
			const own = parts.flatMap(([name, list]) =>
				list.filter((p) => p.material === material).map((p) => ({ name, geometry: complete(p.geometry) }))
			);
			const count = (f: (g: BufferGeometry) => number) => own.reduce((n, p) => n + f(p.geometry), 0);
			const mesh = new BatchedMesh(
				wanted.length,
				count((g) => g.getAttribute('position').count),
				count((g) => g.getIndex()!.count),
				dress(material as MeshStandardMaterial)
			);
			mesh.frustumCulled = false;
			mesh.castShadow = mesh.receiveShadow = true;
			mesh.customDepthMaterial = depth;
			for (const { name, geometry } of own) {
				shapes[m]!.set(name, mesh.addGeometry(geometry));
				size.set(name, (size.get(name) ?? 0) + geometry.getIndex()!.count / 3);
			}
			this.meshes.push(mesh);
			parent.add(mesh);
		});
		for (const { thing, matrix, tint = PLAIN } of wanted) {
			const own = LEVELS.map((l) => thing + l).filter((n) => model.has(n));
			if (!own.length) continue;
			const versions = LEVELS.map(
				(_, i) =>
					LEVELS.slice(0, i + 1)
						.reverse()
						.map((l) => thing + l)
						.find((n) => model.has(n)) ?? own[0]!
			);
			const sphere = new Sphere();
			for (const { geometry } of model.get(versions[0]!)!) {
				if (!geometry.boundingSphere) geometry.computeBoundingSphere();
				if (sphere.isEmpty()) sphere.copy(geometry.boundingSphere!);
				else sphere.union(geometry.boundingSphere!);
			}
			const pieces: Piece[] = [];
			this.meshes.forEach((mesh, batch) => {
				const ids = versions.map((n) => shapes[batch]!.get(n) ?? -1);
				const first = ids.find((id) => id >= 0);
				if (first === undefined) return;
				const instance = mesh.addInstance(first);
				mesh.setMatrixAt(instance, matrix);
				mesh.setColorAt(instance, this.#state.set(...tint, 1));
				mesh.setVisibleAt(instance, false);
				pieces.push({ batch, instance, shapes: ids });
			});
			this.things.push({
				name: thing,
				sphere: sphere.applyMatrix4(matrix),
				triangles: versions.map((n) => size.get(n) ?? 0),
				matrix,
				pieces,
				tint,
				level: -1,
				solid: 1,
				moved: new Vector3()
			});
		}
	}

	/**
	 * Says how a thing is drawn from now on; costs nothing if that is how it is drawn already.
	 * @param level 0 finest, −1 not at all
	 * @param solid share of it that has not dissolved
	 * @param moved metres by which it is away from its place
	 */
	show(thing: Thing, level: number, solid = 1, moved: Vector3 | null = null): void {
		if (solid < 0.002) level = -1;
		const last = Math.min(level, 2);
		if (last !== thing.level) {
			for (const { batch, instance, shapes } of thing.pieces) {
				const mesh = this.meshes[batch]!;
				const shape = last < 0 ? -1 : shapes[last]!;
				mesh.setVisibleAt(instance, shape >= 0);
				if (shape >= 0) mesh.setGeometryIdAt(instance, shape);
			}
			thing.level = last;
		}
		if (last < 0) return;
		if (solid !== thing.solid) {
			thing.solid = solid;
			this.#state.set(...thing.tint, solid);
			for (const { batch, instance } of thing.pieces) this.meshes[batch]!.setColorAt(instance, this.#state);
		}
		const x = moved?.x ?? 0;
		const y = moved?.y ?? 0;
		const z = moved?.z ?? 0;
		if (x !== thing.moved.x || y !== thing.moved.y || z !== thing.moved.z) {
			thing.moved.set(x, y, z);
			this.#matrix.makeTranslation(x, y, z).multiply(thing.matrix);
			for (const { batch, instance } of thing.pieces) this.meshes[batch]!.setMatrixAt(instance, this.#matrix);
		}
	}

	set visible(on: boolean) {
		for (const mesh of this.meshes) mesh.visible = on;
	}

	/** Triangles of everything on show, whether inside the picture or not. */
	get triangles(): number {
		return this.things.reduce((n, t) => n + (t.level < 0 ? 0 : t.triangles[t.level]!), 0);
	}

	dispose(): void {
		for (const mesh of this.meshes) {
			mesh.removeFromParent();
			(mesh.material as MeshStandardMaterial).dispose();
			mesh.dispose();
		}
	}
}

/** A batch needs the same attributes everywhere. */
function complete(geometry: BufferGeometry): BufferGeometry {
	const { count } = geometry.getAttribute('position');
	if (!geometry.getAttribute('uv'))
		geometry.setAttribute('uv', new BufferAttribute(new Float32Array(count * 2), 2));
	if (!geometry.getAttribute('color'))
		geometry.setAttribute('color', new BufferAttribute(new Uint8Array(count * 3).fill(255), 3, true));
	if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();
	if (!geometry.getIndex())
		geometry.setIndex(
			new BufferAttribute(
				Uint32Array.from({ length: count }, (_, i) => i),
				1
			)
		);
	return geometry;
}
