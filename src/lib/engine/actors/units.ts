import {
	DynamicDrawUsage,
	InstancedBufferAttribute,
	InstancedMesh,
	type Material,
	Matrix4,
	MeshStandardMaterial,
	Quaternion,
	type Scene,
	type Texture,
	Vector2,
	Vector3
} from 'three';
import { CAPACITY, DYE, type Field, type Hit, pickUnit, UNIT } from '../../stats/field';
import { FLOOR, fromFloor, inStack, toFloor, touching } from '../../stats/floor';
import type { Side, UnitGroup } from '../../stats/show';
import { DRIVE_AXES } from '../../world/layout';
import { DEG, smoothstep } from '../../world/math';
import { FOV_DEG } from '../../world/pose';
import type { Model, Part } from '../models';
import { color } from '../palette';
import type { View } from '../view';
import { Pools, shadowOnly } from './pools';
import { Stacked } from './stacked';

type Detail = 'near' | 'high' | 'medium' | 'low';

interface Level {
	meshes: InstancedMesh[];
	triangles: number;
	count: number;
}

/** Places for a label, in metres; `away` is a unit vector along the floor. */
export interface Anchor {
	centre: Vector3;
	edge: Vector3;
	away: Vector3;
	/** Metres from `edge` along `away` until the line has left the plate; 0 for groups on the rim. */
	reach: number;
}

export const makeAnchor = (): Anchor => ({
	centre: new Vector3(),
	edge: new Vector3(),
	away: new Vector3(),
	reach: 0
});

/** Directions out of a plate: right and towards the viewer. */
const OUTWARD: Record<Side, readonly [number, number]> = {
	left: [-1, 0],
	right: [1, 0],
	far: [0, -1],
	near: [0, 1]
};

/** Width of a drive in device pixels from which each level is worth its triangles. */
const WORTH: Record<Detail, number> = { near: 170, high: 34, medium: 15, low: 0 };
/** Part of a tier's triangles that the units may use; the ground and the shadows need the rest. */
const SHARE = 0.72;

/** Bearing of the soft box from the camera's, in degrees; nearer to 180 it bleaches the covers. */
const SOFTBOX = 158;

/**
 * Turns the reflections of a metal so that the large soft box of the studio goes around with
 * the camera and stays behind the plate, a little to one side: its reflection runs across
 * the covers and shows that they are metal, but never falls straight into the lens.
 */
export function softbox(view: View, material: MeshStandardMaterial): void {
	const turn = Math.atan2(-view.right.dot(FLOOR.toward), view.right.dot(FLOOR.right));
	_turn.setFromAxisAngle(_up, turn + SOFTBOX * DEG).premultiply(FLOOR.quat);
	material.envMapRotation.setFromQuaternion(_turn);
}
const _turn = new Quaternion();
const _up = new Vector3(0, 1, 0);

/**
 * Up to two hundred hard drives that stand for the hundredths of a whole.
 *
 * All of them are drawn with a few instanced calls. The shapes are reduced versions of the
 * detailed model and wear its own cover texture; the side is the strip that also covers the
 * blocks the drives are taken from. In the shadow map every drive is a plain closed block.
 */
export class Units {
	readonly #levels = new Map<Detail, Level>();
	readonly #caster: InstancedMesh;
	readonly #pools: Pools;
	readonly #stacked: Stacked;
	readonly #dyes: InstancedBufferAttribute[] = [];
	readonly #materials: Material[] = [];
	readonly #lit: MeshStandardMaterial[] = [];
	readonly #limit: number;
	readonly #shadows: boolean;
	readonly #matrix = new Matrix4();
	readonly #at = new Vector3();
	readonly #rel = new Vector3();
	readonly #scale = new Vector3();
	#drawn = false;

	/**
	 * @param hdd the detailed model, for its materials and for drives seen close up
	 * @param unit the reduced shapes (models/hdd-unit)
	 * @param side the strip around one layer of drives (textures/stack-side)
	 * @param top the covers of a stack as seen from afar (textures/stack-top)
	 */
	constructor(
		readonly scene: Scene,
		hdd: Model,
		unit: Model,
		side: Texture,
		spec: { triangles: number; shadows: boolean },
		top: Texture | null = null
	) {
		this.#limit = spec.triangles * SHARE;
		this.#shadows = spec.shadows;
		const of = (material: Material, paper: number, dark: number) => {
			const own = dyed(material.clone() as MeshStandardMaterial, paper, dark);
			own.envMap = scene.environment;
			own.envMapIntensity = 0.7;
			this.#lit.push(own);
			this.#materials.push(own);
			return own;
		};
		const cover = of(hdd.get('hdd-cover')![0]!.material, 0.1, 1);
		const wall = of(new MeshStandardMaterial({ map: side, roughness: 0.55 }), 0.5, 2);
		const small = of(unit.get('unit-high-parts')![0]!.material, 1, 2.6);
		for (const detail of ['high', 'medium', 'low'] as const)
			this.#level(detail, [
				[unit.get(`unit-${detail}-cover`)!, cover],
				[unit.get(`unit-${detail}-side`)!, wall],
				[unit.get(`unit-${detail}-parts`)!, small]
			]);
		if (spec.triangles > 500_000)
			this.#level('near', [
				[hdd.get('hdd-mid-cover')!, cover],
				[hdd.get('hdd-mid-parts')!, of(hdd.get('hdd-mid-parts')![0]!.material, 1, 2.6)]
			]);

		this.#caster = shadowOnly(new InstancedMesh(unit.get('unit-caster')![0]!.geometry, small, CAPACITY));
		this.#pools = new Pools(CAPACITY, UNIT.depth / 2, UNIT.width / 2);
		this.#stacked = new Stacked(scene, CAPACITY, side, top);
		scene.add(this.#caster, this.#pools.mesh);
	}

	#level(detail: Detail, parts: [Part[], Material][]): void {
		const dye = new InstancedBufferAttribute(new Float32Array(CAPACITY * 4), 4).setUsage(DynamicDrawUsage);
		const haze = new InstancedBufferAttribute(new Float32Array(CAPACITY), 1).setUsage(DynamicDrawUsage);
		this.#dyes.push(dye, haze);
		const level: Level = { meshes: [], triangles: 0, count: 0 };
		for (const [shapes, material] of parts)
			for (const { geometry } of shapes) {
				// The shape is shared with the model; only the dyes are this level's own.
				const own = geometry.clone();
				own.setAttribute('aDye', dye);
				own.setAttribute('aHaze', haze);
				const mesh = new InstancedMesh(own, material, CAPACITY);
				mesh.instanceMatrix.setUsage(DynamicDrawUsage);
				mesh.receiveShadow = true;
				mesh.frustumCulled = false;
				mesh.visible = false;
				level.meshes.push(mesh);
				level.triangles += own.getIndex()!.count / 3;
				this.scene.add(mesh);
			}
		this.#levels.set(detail, level);
	}

	/** True while anything is on show, for the stage to know whether the layer has to be drawn. */
	get visible(): boolean {
		return this.#drawn;
	}

	/** @param opacity fades everything into the paper at once */
	update(view: View, field: Field | null, opacity = 1): void {
		for (const level of this.#levels.values()) level.count = 0;
		this.#stacked.begin();
		let shown = 0;
		if (field && opacity > 0.01 && view.dist < 400) shown = this.#fill(view, field, opacity);
		this.#drawn = shown > 0;
		this.#stacked.end();
		for (const { meshes, count } of this.#levels.values())
			for (const mesh of meshes) {
				mesh.visible = count > 0;
				mesh.count = count;
				if (count) mesh.instanceMatrix.needsUpdate = true;
			}
		this.#caster.visible = shown > 0 && this.#shadows;
		this.#caster.count = shown;
		this.#caster.instanceMatrix.needsUpdate = true;
		this.#pools.show(shown);
		if (!shown) return;
		for (const a of this.#dyes) a.needsUpdate = true;
		for (const material of this.#lit) softbox(view, material);
	}

	#fill(view: View, field: Field, opacity: number): number {
		const { at, dye, present } = field;
		const centre = this.#at;
		const unit = view.nearUnit;
		let total = 0;
		for (let i = 0; i < present.length; i++) total += present[i]! > 0.5 ? 1 : 0;
		const caster = this.#shadows ? this.#caster.geometry.getIndex()!.count / 3 : 0;
		// Every drive first gets the level all of them can have; what is left goes to the nearest.
		const affordable = (d: Detail) =>
			this.#levels.has(d) && total * (this.#levels.get(d)!.triangles + caster) <= this.#limit;
		const common = (['high', 'medium', 'low'] as const).filter((d) => d === 'low' || affordable(d));
		let spare = this.#limit - total * ((this.#levels.get(common[0]!)?.triangles ?? 0) + caster);
		const near = this.#levels.get('near');

		let n = 0;
		for (let i = 0; i < present.length; i++) {
			const haze = 1 - (1 - dye[i * DYE + 4]!) * opacity;
			if (present[i]! < 0.5 || haze > 0.985) continue;
			const height = at[i * 3 + 1]!;
			fromFloor(at[i * 3]!, height, at[i * 3 + 2]!, centre).sub(view.position);
			const px = (UNIT.width / view.metresPerPixel(centre.length())) * view.dpr;
			centre.divideScalar(unit);
			this.#matrix.compose(centre, DRIVE_AXES.quat, this.#scale.setScalar(1 / unit));

			if (inStack(field, i)) this.#stacked.add(this.#matrix, haze, !touching(field, i, 1));
			else {
				let detail: Detail = common.find((d) => px >= WORTH[d]) ?? 'low';
				if (near && px > WORTH.near && spare > near.triangles) {
					detail = 'near';
					spare -= near.triangles;
				}
				const level = this.#levels.get(detail)!;
				for (const mesh of level.meshes) mesh.setMatrixAt(level.count, this.#matrix);
				const geometry = level.meshes[0]!.geometry;
				const dyes = geometry.getAttribute('aDye') as InstancedBufferAttribute;
				dyes.setXYZW(level.count, dye[i * DYE]!, dye[i * DYE + 1]!, dye[i * DYE + 2]!, dye[i * DYE + 3]!);
				(geometry.getAttribute('aHaze') as InstancedBufferAttribute).setX(level.count, haze);
				level.count++;
			}

			// Drives that fade away take their shadow with them.
			const solid = 1 - smoothstep(0.66, 0.98, haze);
			this.#matrix.compose(centre, DRIVE_AXES.quat, this.#scale.setScalar(Math.max(solid, 1e-4) / unit));
			this.#caster.setMatrixAt(n, this.#matrix);
			this.#poolAt(n, view, field, i, solid);
			n++;
		}
		return n;
	}

	/** The soft dark patch under a drive; it widens and fades as the drive is lifted. */
	#poolAt(n: number, view: View, field: Field, i: number, solid: number): void {
		const height = Math.max(0, field.at[i * 3 + 1]!);
		const reach = 0.016 + Math.min(height, 0.4) * 0.42;
		const strength = (this.#shadows ? 0.3 : 0.42) * solid * Math.exp(-height * 9);
		fromFloor(field.at[i * 3]!, 0.0004, field.at[i * 3 + 2]!, this.#rel)
			.sub(view.position)
			.divideScalar(view.nearUnit);
		this.#matrix.compose(this.#rel, DRIVE_AXES.quat, this.#scale.setScalar(1 / view.nearUnit));
		this.#pools.set(n, this.#matrix, reach, strength);
	}

	/**
	 * Where the name of a group belongs, in metres: the middle of the group, the middle of its
	 * stretch of the plate's rim, and the direction that leads away from the plate there.
	 */
	anchor(field: Field, group: UnitGroup, out: Anchor): Anchor {
		const mean = (units: readonly number[], k: number) =>
			units.reduce((sum, i) => sum + field.at[i * 3 + k]!, 0) / Math.max(1, units.length);
		const { units, edge } = group;
		fromFloor(mean(units, 0), mean(units, 1) + UNIT.height, mean(units, 2), out.centre);
		const [x, z] = OUTWARD[edge.side];
		fromFloor(
			mean(edge.units, 0) + (x * UNIT.width) / 2,
			mean(edge.units, 1) + UNIT.height * 0.8,
			mean(edge.units, 2) + (z * UNIT.depth) / 2,
			out.edge
		);
		out.reach = 0;
		if (!edge.open) {
			const first = group.network === 'fixed' ? CAPACITY / 2 : 0;
			const k = x ? 0 : 2;
			const sign = x || z;
			for (let i = first; i < first + CAPACITY / 2; i++)
				if (field.present[i]! > 0.5)
					out.reach = Math.max(out.reach, (field.at[i * 3 + k]! - mean(edge.units, k)) * sign);
		}
		out.away.set(0, 0, 0).addScaledVector(FLOOR.right, x).addScaledVector(FLOOR.toward, z);
		return out;
	}

	/** The drive under a point of the window, in CSS pixels. */
	pick(view: View, field: Field, x: number, y: number): Hit | null {
		const f = view.height / 2 / Math.tan((FOV_DEG / 2) * DEG);
		// The projection is linear, so the direction follows from where the view axis lands.
		const axis = view.project(_axis.copy(view.position).sub(view.back), _screen);
		const dir = _dir
			.copy(view.back)
			.negate()
			.addScaledVector(view.right, (x - axis.x) / f)
			.addScaledVector(view.up, (axis.y - y) / f)
			.normalize();
		const o = toFloor(view.position);
		return pickUnit(field, o, [dir.dot(FLOOR.right), dir.dot(FLOOR.up), dir.dot(FLOOR.toward)]);
	}

	dispose(): void {
		for (const { meshes } of this.#levels.values())
			for (const mesh of meshes) {
				mesh.removeFromParent();
				mesh.geometry.dispose();
				mesh.dispose();
			}
		this.#caster.removeFromParent();
		this.#caster.dispose();
		this.#pools.dispose();
		this.#stacked.dispose();
		for (const material of this.#materials) material.dispose();
	}
}

const _axis = new Vector3();
const _screen = new Vector3();
const _dir = new Vector3();

/**
 * Dyes a material per instance the way aluminium is anodised: the colour filters what the
 * metal reflects and the surface stays what it was.
 *
 * @param paper how much of the dye non-metallic parts of the cover take
 * @param dark lightening of dark parts, without which a filter would not show on them
 */
function dyed(material: MeshStandardMaterial, paper: number, dark: number): MeshStandardMaterial {
	material.onBeforeCompile = (shader) => {
		shader.uniforms.uPaper = { value: color('paper') };
		shader.uniforms.uTake = { value: new Vector2(paper, dark) };
		shader.vertexShader = shader.vertexShader
			.replace(
				'#include <common>',
				/* glsl */ `#include <common>
				attribute vec4 aDye;
				attribute float aHaze;
				varying vec4 vDye;
				varying float vHaze;`
			)
			.replace('#include <begin_vertex>', '#include <begin_vertex>\nvDye = aDye; vHaze = aHaze;');
		shader.fragmentShader = shader.fragmentShader
			.replace(
				'#include <common>',
				/* glsl */ `#include <common>
				uniform vec3 uPaper;
				uniform vec2 uTake;
				varying vec4 vDye;
				varying float vHaze;`
			)
			.replace(
				'#include <metalnessmap_fragment>',
				/* glsl */ `#include <metalnessmap_fragment>
				float takes = mix(uTake.x, 1.0, metalnessFactor) * vDye.a;
				diffuseColor.rgb *= mix(vec3(1.0), vDye.rgb * mix(uTake.y, 2.7, metalnessFactor), takes);`
			)
			.replace(
				'#include <dithering_fragment>',
				/* glsl */ `#include <dithering_fragment>
				gl_FragColor.rgb = mix(gl_FragColor.rgb, sRGBTransferOETF(vec4(uPaper, 1.0)).rgb, vHaze);`
			);
	};
	material.customProgramCacheKey = () => 'dyed';
	return material;
}
