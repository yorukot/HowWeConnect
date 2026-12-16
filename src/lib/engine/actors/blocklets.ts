import {
	BufferAttribute,
	BufferGeometry,
	Color,
	DynamicDrawUsage,
	InstancedBufferAttribute,
	InstancedMesh,
	Matrix4,
	MeshStandardMaterial,
	type Scene,
	ShaderChunk,
	type Texture,
	Vector3,
	Vector4
} from 'three';
import { BLOCK, BLOCKS, division, piece, type Piece } from '../../stats/blocks';
import { DYES } from '../../stats/dyes';
import { CAPACITY, copyField, DYE, type Field, makeField, UNIT } from '../../stats/field';
import { fromFloor } from '../../stats/floor';
import { SIZE } from '../../stats/plate';
import { DRIVE_AXES } from '../../world/layout';
import { smoothstep } from '../../world/math';
import type { Model } from '../models';
import { color } from '../palette';
import type { View } from '../view';
import { Pools, shadowOnly } from './pools';
import { softbox } from './units';

const COUNT = SIZE * BLOCKS;
/** How far the blocks that are meant rise above the others, in metres. */
const RISE = 0.016;
/** How far the other blocks fade into the paper meanwhile. */
const ASIDE = 0.2;
/** Width of a block in device pixels from which its vertical edges are broken as well. */
const FINE_PX = 22;

/**
 * Drives divided into ten blocks each, a thousand in all.
 *
 * Two instanced shapes draw everything. While a drive is being divided, every block wears
 * its own tenth of the drive's cover and side; then the print fades and bare metal is left.
 */
export class Blocklets {
	readonly #meshes: readonly InstancedMesh[];
	readonly #caster: InstancedMesh;
	readonly #pools = new Pools(COUNT, BLOCK.depth / 2, BLOCK.width / 2);
	readonly #material: MeshStandardMaterial;
	readonly #fine: boolean;
	readonly #shadows: boolean;
	readonly #whole = makeField();
	readonly #piece: Piece = { x: 0, z: 0, plain: 0 };
	readonly #matrix = new Matrix4();
	readonly #at = new Vector3();
	readonly #scale = new Vector3();
	readonly #dye = new Color();
	readonly #spot = new Color(DYES.amber[0]);

	/**
	 * @param hdd the detailed drive, whose cover the blocks are cut from
	 * @param side the strip around one layer of drives (textures/stack-side)
	 * @param lit blocks that can light up, as drive × ten + block
	 */
	constructor(
		readonly scene: Scene,
		hdd: Model,
		unit: Model,
		side: Texture,
		readonly lit: readonly number[],
		spec: { triangles: number; shadows: boolean }
	) {
		this.#shadows = spec.shadows;
		this.#fine = spec.triangles > 200_000;
		const cover = hdd.get('hdd-cover')![0]!.material as MeshStandardMaterial;
		this.#material = cutMetal(cover, side, printOf(unit.get('unit-high-cover')![0]!.geometry));
		this.#material.envMap = scene.environment;
		this.#material.envMapIntensity = 0.7;
		this.#meshes = [block(true), block(false)].map((geometry) => {
			for (const [name, size] of ATTRIBUTES)
				geometry.setAttribute(
					name,
					new InstancedBufferAttribute(new Float32Array(COUNT * size), size).setUsage(DynamicDrawUsage)
				);
			const mesh = new InstancedMesh(geometry, this.#material, COUNT);
			mesh.instanceMatrix.setUsage(DynamicDrawUsage);
			mesh.receiveShadow = true;
			mesh.frustumCulled = false;
			mesh.visible = false;
			scene.add(mesh);
			return mesh;
		});
		this.#caster = shadowOnly(new InstancedMesh(shade(), this.#material, COUNT));
		scene.add(this.#caster, this.#pools.mesh);
	}

	get visible(): boolean {
		return this.#pools.mesh.visible;
	}

	/**
	 * @param split how far the plate has been divided: 0 nothing, `LEAD` the first drive, 1 all
	 * @param lit how far the chosen blocks have risen and taken their colour
	 * @param opacity fades everything into the paper at once
	 * @returns the drives that are still whole, for `Units` to draw; the same field if all are
	 */
	update(view: View, field: Field, split: number, lit: number, opacity = 1): Field {
		const active = split > 0.0005 && opacity > 0.01;
		if (!active && !this.visible) return field;
		const n = active ? this.#fill(view, field, split, lit, opacity) : 0;
		const px = (BLOCK.width / view.metresPerPixel()) * view.dpr;
		const shown = this.#fine && px > FINE_PX ? 0 : 1;
		this.#meshes.forEach((mesh, i) => {
			mesh.count = i === shown ? n : 0;
			mesh.visible = mesh.count > 0;
			if (!mesh.visible) return;
			mesh.instanceMatrix.needsUpdate = true;
			for (const [name] of ATTRIBUTES) mesh.geometry.getAttribute(name).needsUpdate = true;
		});
		this.#caster.count = n;
		this.#caster.visible = n > 0 && this.#shadows;
		this.#caster.instanceMatrix.needsUpdate = true;
		this.#pools.show(n);
		if (!n) return field;
		softbox(view, this.#material);
		return this.#whole;
	}

	#fill(view: View, field: Field, split: number, lit: number, opacity: number): number {
		const { at, dye, present } = field;
		const scale = 1 / view.nearUnit;
		copyField(field, this.#whole);
		let n = 0;
		for (let i = 0; i < CAPACITY; i++) {
			const divided = present[i]! < 0.5 ? 0 : division(i, split);
			if (divided <= 0) continue;
			this.#whole.present[i] = 0;
			const haze = 1 - (1 - dye[i * DYE + 4]!) * opacity;
			if (haze > 0.985 || n + BLOCKS > COUNT) continue;
			const solid = 1 - smoothstep(0.66, 0.98, haze);
			for (let k = 0; k < BLOCKS; k++, n++) {
				const { x, z, plain } = piece(k, divided, this.#piece);
				const on = i < SIZE && this.lit.includes(i * BLOCKS + k) ? lit * divided : 0;
				const y = at[i * 3 + 1]! + RISE * on;
				fromFloor(at[i * 3]! + x, y, at[i * 3 + 2]! + z, this.#at)
					.sub(view.position)
					.multiplyScalar(scale);
				this.#matrix.compose(this.#at, DRIVE_AXES.quat, this.#scale.setScalar(scale));
				this.#dye.setRGB(dye[i * DYE]!, dye[i * DYE + 1]!, dye[i * DYE + 2]!).lerp(this.#spot, on);
				const strength = dye[i * DYE + 3]! * (1 - on) + on * 0.94;
				const veil = 1 - (1 - haze) * (1 - ASIDE * Math.max(0, lit * divided - on));
				for (const { geometry, instanceMatrix } of this.#meshes) {
					this.#matrix.toArray(instanceMatrix.array, n * 16);
					(geometry.getAttribute('aDye') as InstancedBufferAttribute).setXYZW(
						n,
						this.#dye.r,
						this.#dye.g,
						this.#dye.b,
						strength
					);
					(geometry.getAttribute('aState') as InstancedBufferAttribute).setXYZW(n, k, plain, veil, on);
				}
				this.#matrix.compose(this.#at, DRIVE_AXES.quat, this.#scale.setScalar(Math.max(solid, 1e-4) * scale));
				this.#caster.setMatrixAt(n, this.#matrix);
				fromFloor(at[i * 3]! + x, 0.0004, at[i * 3 + 2]! + z, this.#at)
					.sub(view.position)
					.multiplyScalar(scale);
				this.#matrix.compose(this.#at, DRIVE_AXES.quat, this.#scale.setScalar(scale));
				this.#pools.set(n, this.#matrix, 0.009 + y * 0.4, (this.#shadows ? 0.3 : 0.42) * solid);
			}
		}
		return n;
	}

	dispose(): void {
		for (const mesh of this.#meshes) {
			mesh.removeFromParent();
			mesh.geometry.dispose();
			mesh.dispose();
		}
		this.#caster.removeFromParent();
		this.#caster.geometry.dispose();
		this.#caster.dispose();
		this.#pools.dispose();
		this.#material.dispose();
	}
}

const ATTRIBUTES = [
	['aDye', 4],
	['aState', 4]
] as const;

/** The broken edge of a block, in metres. */
const EDGE = 0.0012;

/**
 * A block standing on its origin, its length along the drive's width. The side walls are
 * dark castings, the top and its broken edge bright metal, as on the drive.
 */
function block(fine: boolean): BufferGeometry {
	const ring = (inset: number): [number, number][] => {
		const [x, z] = [BLOCK.depth / 2 - inset, BLOCK.width / 2 - inset];
		const c = fine ? EDGE * 0.9 : 0;
		const corners: [number, number, number, number][] = [
			[x, z, 1, 1],
			[x, -z, 1, -1],
			[-x, -z, -1, -1],
			[-x, z, -1, 1]
		];
		return corners.flatMap(([cx, cz, sx, sz], i): [number, number][] =>
			!c
				? [[cx, cz]]
				: i % 2
					? [
							[cx, cz - sz * c],
							[cx - sx * c, cz]
						]
					: [
							[cx - sx * c, cz],
							[cx, cz - sz * c]
						]
		);
	};
	const [outer, inner] = [ring(0), ring(EDGE)];
	const position: number[] = [];
	const normal: number[] = [];
	const top: number[] = [];
	const index: number[] = [];
	const face = (points: Vector3[], metal: number) => {
		const n = points[1]!.clone().sub(points[0]!).cross(points[2]!.clone().sub(points[0]!)).normalize();
		const base = position.length / 3;
		for (const p of points) {
			position.push(...p.toArray());
			normal.push(...n.toArray());
			top.push(metal);
		}
		for (let i = 2; i < points.length; i++) index.push(base, base + i - 1, base + i);
	};
	const at = ([x, z]: [number, number], y: number) => new Vector3(x, y, z);
	const shoulder = BLOCK.height - EDGE;
	outer.forEach((a, i) => {
		const j = (i + 1) % outer.length;
		face([at(a, 0), at(outer[j]!, 0), at(outer[j]!, shoulder), at(a, shoulder)], 0);
		face(
			[at(a, shoulder), at(outer[j]!, shoulder), at(inner[j]!, BLOCK.height), at(inner[i]!, BLOCK.height)],
			1
		);
	});
	face(
		inner.map((p) => at(p, BLOCK.height)),
		1
	);
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
	geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
	geometry.setAttribute('uv', new BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
	geometry.setAttribute('aTop', new BufferAttribute(new Float32Array(top), 1));
	geometry.setIndex(index);
	return geometry;
}

/** What the light sees: a little smaller, so that a block never shades its own top. */
function shade(): BufferGeometry {
	return block(false).scale(0.96, 0.94, 0.96);
}

/** How the cover's texture lies on the drive: u and v along z and x, as offset and slope. */
function printOf(cover: BufferGeometry): Vector4 {
	const p = cover.getAttribute('position');
	const uv = cover.getAttribute('uv');
	const line = (along: 'getX' | 'getZ', read: 'getX' | 'getY') => {
		let [lo, hi] = [0, 0];
		for (let i = 1; i < p.count; i++) {
			if (p[along](i) < p[along](lo)) lo = i;
			if (p[along](i) > p[along](hi)) hi = i;
		}
		const slope = (uv[read](hi) - uv[read](lo)) / (p[along](hi) - p[along](lo));
		return [uv[read](lo) - slope * p[along](lo), slope] as const;
	};
	return new Vector4(...line('getZ', 'getX'), ...line('getX', 'getY'));
}

function cutMetal(cover: MeshStandardMaterial, side: Texture, print: Vector4): MeshStandardMaterial {
	const material = cover.clone();
	const [L, W, H] = [UNIT.depth, UNIT.width, UNIT.height].map((v) => v.toFixed(5));
	material.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, {
			uPaper: { value: color('paper') },
			uSide: { value: side },
			uPrint: { value: print }
		});
		shader.vertexShader = shader.vertexShader
			.replace(
				'#include <common>',
				/* glsl */ `#include <common>
				attribute float aTop;
				attribute vec4 aDye, aState;
				uniform vec4 uPrint;
				varying vec4 vDye;
				varying vec4 vState;
				varying vec3 vSide;
				varying vec3 vPlace;`
			)
			.replace(
				'#include <uv_vertex>',
				/* glsl */ `
				// Where this point was on the drive before it was cut.
				vec2 cell = vec2(2.0 - floor(aState.x * 0.5), 0.5 - mod(aState.x, 2.0))
					* vec2(${BLOCK.depth.toFixed(5)}, ${BLOCK.width.toFixed(5)});
				vec2 on = position.xz + cell;
				vec2 print = vec2(uPrint.x + uPrint.y * on.y, uPrint.z + uPrint.w * on.x);
				#ifdef USE_MAP
					vMapUv = print;
				#endif
				#ifdef USE_NORMALMAP
					vNormalMapUv = print;
				#endif
				#ifdef USE_ROUGHNESSMAP
					vRoughnessMapUv = print;
				#endif
				#ifdef USE_METALNESSMAP
					vMetalnessMapUv = print;
				#endif
				#ifdef USE_AOMAP
					vAoMapUv = print;
				#endif
				// The strip runs around the drive from its rear corner; cut faces have no strip.
				float far = abs(normal.x) > abs(normal.z) ? abs(on.x) / ${L} : abs(on.y) / ${W};
				float x = on.x + ${L} * 0.5, y = ${W} * 0.5 - on.y;
				float around = abs(normal.z) >= abs(normal.x)
					? (normal.z > 0.0 ? x : ${L} * 2.0 + ${W} - x)
					: (normal.x > 0.0 ? ${L} + y : 2.0 * ${L} + 2.0 * ${W} - y);
				vPlace = vec3(on.x, position.y, on.y);
				vSide = vec3(around / (2.0 * (${L} + ${W})), min(position.y / ${H}, 0.838), far > 0.48 ? 1.0 : 0.0);`
			)
			.replace(
				'#include <begin_vertex>',
				'#include <begin_vertex>\nvDye = aDye; vState = vec4(aTop, aState.yzw);'
			);
		shader.fragmentShader = shader.fragmentShader
			.replace(
				'#include <common>',
				/* glsl */ `#include <common>
				uniform vec3 uPaper;
				uniform sampler2D uSide;
				varying vec4 vDye;
				varying vec4 vState;
				varying vec3 vSide;
				varying vec3 vPlace;
				float streak(float x) {
					float i = floor(x), f = x - i;
					vec2 h = fract(sin(vec2(i, i + 1.0) * 12.9898) * 43758.5453);
					return mix(h.x, h.y, f * f * (3.0 - 2.0 * f));
				}`
			)
			.replace(
				'#include <map_fragment>',
				/* glsl */ `
				// Brushed along the drive's length; the lines fade before they get finer than a pixel.
				float line = vPlace.z * 1250.0 + vPlace.y * 900.0;
				float brushed = (streak(line) * 0.6 + streak(line * 0.31 + 7.0) * 0.4 - 0.5)
					* (1.0 - smoothstep(0.25, 0.8, fwidth(line)));
				vec3 bare = vec3(0.74, 0.745, 0.75) * (1.0 + 0.22 * brushed);
				vec3 lid = mix(texture2D(map, vMapUv).rgb, bare, vState.y);
				vec3 strip = texture2D(uSide, vSide.xy).rgb;
				vec3 wall = mix(mix(vec3(0.045, 0.046, 0.049), strip, vSide.z), bare * 0.62, vState.y);
				diffuseColor.rgb = mix(wall, lid, vState.x);`
			)
			.replace(
				'#include <roughnessmap_fragment>',
				/* glsl */ `#include <roughnessmap_fragment>
				roughnessFactor = mix(mix(0.5, 0.42, vState.y), mix(roughnessFactor, 0.33 + 0.24 * brushed, vState.y), vState.x);`
			)
			.replace(
				'#include <metalnessmap_fragment>',
				/* glsl */ `#include <metalnessmap_fragment>
				metalnessFactor = mix(vState.y * 0.85, mix(metalnessFactor, 1.0, vState.y), vState.x);
				float takes = mix(0.5 + 0.5 * vState.y, mix(0.1, 1.0, metalnessFactor), vState.x) * vDye.a;
				diffuseColor.rgb *= mix(vec3(1.0), vDye.rgb * mix(2.6, 1.9, vState.y), takes);`
			)
			.replace(
				'#include <normal_fragment_maps>',
				ShaderChunk.normal_fragment_maps.replace(
					'mapN.xy *= normalScale;',
					'mapN.xy *= normalScale * vState.x * (1.0 - vState.y);'
				)
			)
			.replace(
				'#include <dithering_fragment>',
				/* glsl */ `#include <dithering_fragment>
				gl_FragColor.rgb = mix(gl_FragColor.rgb, sRGBTransferOETF(vec4(uPaper, 1.0)).rgb, vState.z);`
			);
	};
	material.customProgramCacheKey = () => 'cut-metal';
	return material;
}
