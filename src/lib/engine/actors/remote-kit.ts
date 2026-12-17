/**
 * A package of models in the near layer: one draw call for every material, and for every thing in
 * it a version that suits its size on the screen.
 *
 * Two versions take turns pixel by pixel over a short stretch, so that nothing jumps when the
 * camera comes closer. Which one is drawn follows from the view alone. Every thing therefore has
 * two entries in the batches; the second one is in use only while two versions are seen.
 */
import {
	Matrix4,
	type MeshDepthMaterial,
	type MeshStandardMaterial,
	type Object3D,
	Quaternion,
	Vector3,
	Vector4
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { smoothstep } from '../../world/math';
import type { Model } from '../models';
import type { AirUniforms } from '../shaders/haze';
import {
	type Dress,
	dressRemote,
	IN_TURN,
	type LookUniforms,
	packLook,
	remoteDepth
} from '../shaders/remote';
import type { View } from '../view';
import { Assembly, type Copy, type Thing } from './assembly';

export interface Item {
	readonly name: string;
	/** Its place if nothing moves it. */
	readonly base: Matrix4;
	/** Middle and radius of the model around its own origin. */
	readonly centre: Vector3;
	readonly radius: number;
	/** The second one takes turns with the first; kits of many small things do without. */
	readonly shown: readonly Shown[];
	stamp: number;
}
interface Shown {
	readonly thing: Thing;
	readonly matrix: Matrix4;
	haze: number;
}

/** Metres per pixel up to which the full and the middle version are drawn. */
export type Detail = readonly [number, number];
/** Half of the stretch over which two versions take turns, as a share of the threshold. */
const BAND = 0.09;

/**
 * The same model with one mesh for every material of a part. A batch knows a part by its name, so
 * that of two meshes with the same name and material only the last one would be drawn.
 */
export function joined(model: Model): Model {
	const out: Model = new Map();
	for (const [name, list] of model) {
		const same = new Map<(typeof list)[number]['material'], (typeof list)[number][]>();
		for (const part of list) same.set(part.material, [...(same.get(part.material) ?? []), part]);
		out.set(
			name,
			[...same.values()].map((parts) => {
				if (parts.length < 2) return parts[0]!;
				const geometry = mergeGeometries(parts.map((p) => p.geometry));
				if (!geometry) throw new Error(`cannot join the meshes of ${name}`);
				return { ...parts[0]!, geometry };
			})
		);
	}
	return out;
}

const _at = new Vector3();
const _turn = new Quaternion();
const _look = new Vector4();

export class Kit {
	readonly items: Item[] = [];
	readonly #assembly: Assembly;
	readonly #named = new Map<string, Item[]>();
	readonly #eye = new Vector3();
	#detail: Detail = [0, 0];
	#finest = 0;
	#smallest = 1;
	#perMetre = 1;
	#stamp = 0;
	#leaves: MeshDepthMaterial | null = null;
	#own: MeshDepthMaterial | null = null;

	constructor(
		parent: Object3D,
		model: Model,
		copies: readonly Copy[],
		look: LookUniforms,
		air: AirUniforms,
		depth: MeshDepthMaterial,
		dress: Dress = {},
		/** Things that jump from one version to the next, because there are thousands of them. */
		many: RegExp | null = null
	) {
		const twice = copies.flatMap((c) => (many?.test(c.thing) ? [c] : [c, c]));
		if (dress.roof) depth = this.#own = remoteDepth(null, 0, dress.roof, look);
		this.#assembly = new Assembly(
			parent,
			joined(model),
			twice,
			(m) => dressRemote(m, look, air, dress),
			depth
		);
		const { things, meshes } = this.#assembly;
		for (const mesh of meshes) {
			const { map, alphaTest } = mesh.material as MeshStandardMaterial;
			if (map && alphaTest > 0) mesh.customDepthMaterial = this.#leaves = remoteDepth(map, alphaTest);
		}
		for (let i = 0; i < things.length; i++) {
			const a = things[i]!;
			const shown = [a];
			if (!many?.test(a.name)) shown.push(things[++i]!);
			// The sphere of an assembly is already at the place of the thing.
			const own = a.matrix.clone().invert();
			const scale = a.matrix.getMaxScaleOnAxis();
			const item: Item = {
				name: a.name,
				base: a.matrix,
				centre: a.sphere.center.clone().applyMatrix4(own),
				radius: a.sphere.radius / scale,
				shown: shown.map((thing) => ({ thing, matrix: thing.matrix.clone(), haze: 0 })),
				stamp: -1
			};
			this.items.push(item);
			const list = this.#named.get(a.name);
			if (list) list.push(item);
			else this.#named.set(a.name, [item]);
		}
		this.visible = false;
	}

	/** All copies of a thing. */
	all(name: string): readonly Item[] {
		return this.#named.get(name) ?? NONE;
	}
	has(name: string): boolean {
		return this.#named.has(name);
	}

	/**
	 * Begins a frame. Whatever is not drawn until `end` is not there.
	 * @param finest the best version that may be drawn, 0 to 2
	 * @param smallest things of fewer pixels are left out
	 */
	begin(view: View, origin: Vector3, quat: Quaternion, detail: Detail, finest = 0, smallest = 1.2): void {
		for (const mesh of this.#assembly.meshes) view.place(mesh, origin, quat, view.nearUnit);
		this.#eye.copy(view.position).sub(origin).applyQuaternion(_turn.copy(quat).invert());
		this.#perMetre = view.metresPerPixel(1);
		this.#detail = detail;
		this.#finest = finest;
		this.#smallest = smallest;
		this.#stamp++;
		this.inTurn = false;
		this.visible = true;
	}

	/** For things that change their version at other distances than the rest, until it is set again. */
	set detail(detail: Detail) {
		this.#detail = detail;
	}

	/** Whether another, simpler model is drawn where this one is left out. */
	inTurn = false;

	/** Camera in the axes of the package. */
	get eye(): Vector3 {
		return this.#eye;
	}

	/**
	 * @param solid share that has not dissolved
	 * @param haze how far it has faded into the paper
	 * @param matrix where it is, if not at its own place
	 */
	draw(item: Item, solid = 1, haze = 0, matrix: Matrix4 = item.base, finest = this.#finest): void {
		if (Math.abs(solid) < 0.004) return;
		const scale = matrix.getMaxScaleOnAxis();
		const radius = item.radius * scale;
		const far = _at.copy(item.centre).applyMatrix4(matrix).distanceTo(this.#eye);
		const pixel = (this.#perMetre * Math.max(far - 0.7 * radius, 0.06 * far, 0.02)) / scale;
		const size = (2 * item.radius) / pixel;
		if (size < this.#smallest) return;
		item.stamp = this.#stamp;
		const [now, next] = item.shown as [Shown, Shown?];
		const { triangles } = now.thing;
		const [fine, middle] = this.#detail;
		let level = pixel < fine ? 0 : pixel < middle ? 1 : 2;
		let other = -1;
		let share = 0;
		if (solid === 1 && next)
			for (let i = finest; i < 2; i++) {
				const edge = i ? middle : fine;
				if (triangles[i] === triangles[i + 1] || Math.abs(pixel / edge - 1) >= BAND) continue;
				level = i;
				other = i + 1;
				share = smoothstep(1 - BAND, 1 + BAND, pixel / edge);
			}
		level = Math.max(level, finest);
		this.#put(now, level, other < 0 ? solid : IN_TURN + 1 - share, haze, matrix);
		if (next) this.#put(next, other, -share, haze, matrix);
	}

	/** Draws a thing where it stands in one given version, as pieces need that meet at their edges. */
	drawAs(item: Item, level: number, solid = 1, haze = 0): void {
		if (Math.abs(solid) < 0.004) return;
		item.stamp = this.#stamp;
		const [now, next] = item.shown as [Shown, Shown?];
		this.#put(now, level, solid, haze, item.base);
		if (next) this.#put(next, -1, 0, haze, item.base);
	}

	/** Draws all copies of a thing where they stand. */
	drawAll(name: string, solid = 1, haze = 0, finest = this.#finest): void {
		for (const item of this.all(name)) this.draw(item, solid, haze, item.base, finest);
	}

	end(): void {
		for (const { stamp, shown } of this.items)
			if (stamp !== this.#stamp) for (const s of shown) this.#put(s, -1, 1, 0, s.matrix);
	}

	#put(shown: Shown, level: number, solid: number, haze: number, matrix: Matrix4): void {
		const { thing } = shown;
		const { meshes } = this.#assembly;
		if (Math.abs(solid) < 0.004) level = -1;
		if (this.inTurn && solid > 0 && solid < 1) solid += IN_TURN;
		if (level !== thing.level) {
			for (const { batch, instance, shapes } of thing.pieces) {
				const shape = level < 0 ? -1 : shapes[level]!;
				meshes[batch]!.setVisibleAt(instance, shape >= 0);
				if (shape >= 0) meshes[batch]!.setGeometryIdAt(instance, shape);
			}
			thing.level = level;
		}
		if (level < 0) return;
		if (solid !== thing.solid || haze !== shown.haze) {
			thing.solid = solid;
			shown.haze = haze;
			packLook(thing.tint, solid, haze, _look);
			for (const { batch, instance } of thing.pieces) meshes[batch]!.setColorAt(instance, _look);
		}
		if (!shown.matrix.equals(matrix)) {
			shown.matrix.copy(matrix);
			for (const { batch, instance } of thing.pieces) meshes[batch]!.setMatrixAt(instance, matrix);
		}
	}

	set visible(on: boolean) {
		this.#assembly.visible = on;
	}
	get visible(): boolean {
		return this.#assembly.meshes[0]?.visible ?? false;
	}
	set castShadow(on: boolean) {
		for (const mesh of this.#assembly.meshes) mesh.castShadow = on;
	}

	/** Leaves out the shadows of one kind of material until `castShadow` is set again. */
	shadowless(material: RegExp): void {
		for (const mesh of this.#assembly.meshes)
			if (material.test((mesh.material as MeshStandardMaterial).name)) mesh.castShadow = false;
	}

	dispose(): void {
		this.#leaves?.dispose();
		this.#own?.dispose();
		this.#assembly.dispose();
	}
}
const NONE: readonly Item[] = [];
