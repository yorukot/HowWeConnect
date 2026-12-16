import {
	Color,
	DynamicDrawUsage,
	InstancedBufferAttribute,
	InstancedMesh,
	Matrix4,
	MeshStandardMaterial,
	Quaternion,
	type Scene,
	Vector3
} from 'three';
import { PERSON } from '../../physics/facts';
import { CROWD, PEOPLE, type Stand, standing } from '../../stats/crowd';
import { FLOOR, fromFloor } from '../../stats/floor';
import { DEG, smoothstep } from '../../world/math';
import type { Model } from '../models';
import { color } from '../palette';
import type { View } from '../view';
import { Pools, shadowOnly } from './pools';

type Detail = 'high' | 'medium' | 'low';
const DETAILS: readonly Detail[] = ['high', 'medium', 'low'];
const BODIES = ['a', 'b', 'c'] as const;

/** Height of a person in device pixels from which each level is worth its triangles. */
const WORTH: Record<Detail, number> = { high: 88, medium: 36, low: 0 };
/** Part of a tier's triangles that people may use. */
const SHARE = 0.4;

/** Colours of cloth, skin and hair, as quiet as the paper they stand on. */
const WARDROBE = {
	top: [
		'#8794a0',
		'#a9b3ba',
		'#b3a996',
		'#cbc3b3',
		'#737f8a',
		'#bcc1c0',
		'#98928a',
		'#dad6cb',
		'#93a3b1',
		'#ad9d92'
	],
	legs: ['#70767c', '#80848a', '#8b857b', '#666c74', '#999995', '#7a7b7d'],
	skin: ['#d8b69d', '#bd957a', '#94705a', '#e6cbb6', '#775a48', '#c9a488'],
	hair: ['#4a433e', '#5c4c43', '#786253', '#403b3a', '#a39d94', '#54473d']
} as const;

interface Level {
	mesh: InstancedMesh;
	triangles: number;
	count: number;
}

/**
 * A hundred people at their true size, drawn as the figures of an architectural model.
 *
 * Three bodies in three levels of detail, all instanced. The model says which garment a
 * vertex belongs to and how much light reaches it; the colours come from here. Those who
 * are not online become pale all over, like figures nobody has painted.
 */
export class Crowd {
	readonly #levels = new Map<string, Level>();
	readonly #casters: { mesh: InstancedMesh; count: number }[] = [];
	readonly #pools: Pools;
	readonly #material: MeshStandardMaterial;
	readonly #limit: number;
	readonly #shadows: boolean;
	readonly #people: { body: number; quat: Quaternion; colours: Color[] }[];
	readonly #stand: Stand = { x: 0, z: 0, there: 0, pale: 0 };
	readonly #matrix = new Matrix4();
	readonly #at = new Vector3();
	readonly #scale = new Vector3();
	#drawn = false;

	/** @param model the figures (models/crowd) */
	constructor(
		readonly scene: Scene,
		model: Model,
		spec: { triangles: number; shadows: boolean }
	) {
		this.#limit = spec.triangles * SHARE;
		this.#shadows = spec.shadows;
		this.#material = cloth();
		const pick = (key: keyof typeof WARDROBE, t: number) =>
			new Color(WARDROBE[key][Math.floor(t * WARDROBE[key].length)]!);
		this.#people = CROWD.map(({ body, turn, top, legs, skin, hair }) => ({
			body: Math.round(body * BODIES.length),
			quat: FLOOR.quat.clone().multiply(new Quaternion().setFromAxisAngle(UP, turn * DEG)),
			colours: [pick('top', top), pick('legs', legs), pick('skin', skin), pick('hair', hair)]
		}));
		for (const body of BODIES) {
			for (const detail of DETAILS) {
				const geometry = model.get(`person-${body}-${detail}`)![0]!.geometry.clone();
				for (const [name, size] of ATTRIBUTES)
					geometry.setAttribute(
						name,
						new InstancedBufferAttribute(new Float32Array(PEOPLE * size), size).setUsage(DynamicDrawUsage)
					);
				const mesh = new InstancedMesh(geometry, this.#material, PEOPLE);
				mesh.instanceMatrix.setUsage(DynamicDrawUsage);
				mesh.receiveShadow = true;
				mesh.frustumCulled = false;
				mesh.visible = false;
				scene.add(mesh);
				this.#levels.set(body + detail, { mesh, triangles: geometry.getIndex()!.count / 3, count: 0 });
			}
			const caster = shadowOnly(
				new InstancedMesh(model.get(`person-${body}-caster`)![0]!.geometry, this.#material, PEOPLE)
			);
			scene.add(caster);
			this.#casters.push({ mesh: caster, count: 0 });
		}
		this.#pools = new Pools(PEOPLE, 0.17, 0.11);
		scene.add(this.#pools.mesh);
	}

	/** True while anybody is on show. */
	get visible(): boolean {
		return this.#drawn;
	}

	/**
	 * @param crowd 0 nobody is there, 1 all hundred are
	 * @param offline how far those who are not online have turned pale and stepped back
	 * @param online how many of the hundred are online
	 */
	update(view: View, crowd: number, offline: number, online: number): void {
		const near = crowd > 0.001 && view.dist < 2000;
		if (!near && !this.#drawn) return;
		for (const level of this.#levels.values()) level.count = 0;
		for (const caster of this.#casters) caster.count = 0;
		const n = near ? this.#fill(view, crowd, offline, online) : 0;
		this.#drawn = n > 0;
		this.#pools.show(n);
		for (const { mesh, count } of [...this.#levels.values(), ...this.#casters]) {
			mesh.count = count;
			mesh.visible = count > 0;
			if (count) mesh.instanceMatrix.needsUpdate = true;
		}
		for (const { mesh, count } of this.#levels.values())
			if (count) for (const [name] of ATTRIBUTES) mesh.geometry.getAttribute(name).needsUpdate = true;
	}

	#fill(view: View, crowd: number, offline: number, online: number): number {
		const unit = view.nearUnit;
		const cost = (d: Detail) => this.#levels.get('a' + d)!.triangles;
		const caster = this.#shadows ? this.#casters[0]!.mesh.geometry.getIndex()!.count / 3 : 0;
		// Everybody gets the level that all can have; what is left goes to the first rows.
		const common = DETAILS.findIndex((d) => d === 'low' || PEOPLE * (cost(d) + caster) <= this.#limit);
		const better = DETAILS[common - 1];
		let spare = this.#limit - PEOPLE * (cost(DETAILS[common]!) + caster);
		let n = 0;
		for (let i = 0; i < PEOPLE; i++) {
			const { x, z, there, pale } = standing(i, crowd, offline, online, this.#stand);
			if (there < 0.01) continue;
			const { body, quat, colours } = this.#people[i]!;
			const size = CROWD[i]!.size;
			fromFloor(x, 0, z, this.#at).sub(view.position);
			const px = ((PERSON * size) / view.metresPerPixel(this.#at.length())) * view.dpr;
			this.#at.divideScalar(unit);
			this.#matrix.compose(this.#at, quat, this.#scale.setScalar(size / unit));
			let detail = DETAILS.find((d, k) => k >= common && px >= WORTH[d]) ?? 'low';
			if (better && px >= WORTH[better] && spare > cost(better)) {
				detail = better;
				spare -= cost(better) - cost(DETAILS[common]!);
			}
			const level = this.#levels.get(BODIES[body]! + detail)!;
			const { geometry } = level.mesh;
			level.mesh.setMatrixAt(level.count, this.#matrix);
			colours.forEach(({ r, g, b }, k) =>
				(geometry.getAttribute(ATTRIBUTES[k]![0]) as InstancedBufferAttribute).setXYZ(level.count, r, g, b)
			);
			(geometry.getAttribute('aState') as InstancedBufferAttribute).setXY(level.count, 1 - there, pale);
			level.count++;

			// Shadows are there once the figure is no longer half paper.
			const solid = smoothstep(0.25, 0.85, there);
			this.#matrix.compose(this.#at, quat, this.#scale.setScalar(size / unit));
			this.#pools.set(n++, this.#matrix, 0.11, (this.#shadows ? 0.3 : 0.42) * solid);
			if (!this.#shadows || solid < 0.02) continue;
			const body3 = this.#casters[body]!;
			this.#matrix.compose(this.#at, quat, this.#scale.setScalar((size * solid) / unit));
			body3.mesh.setMatrixAt(body3.count++, this.#matrix);
		}
		return n;
	}

	dispose(): void {
		for (const { mesh } of this.#levels.values()) {
			mesh.removeFromParent();
			mesh.geometry.dispose();
			mesh.dispose();
		}
		for (const { mesh } of this.#casters) {
			mesh.removeFromParent();
			mesh.dispose();
		}
		this.#pools.dispose();
		this.#material.dispose();
	}
}

const UP = new Vector3(0, 1, 0);
const ATTRIBUTES = [
	['aTop', 3],
	['aLegs', 3],
	['aSkin', 3],
	['aHair', 3],
	['aState', 2]
] as const;

/** Matt cloth whose colour depends on the garment; see build_crowd.py for what uv holds. */
function cloth(): MeshStandardMaterial {
	const material = new MeshStandardMaterial({ roughness: 0.86 });
	material.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, {
			uPaper: { value: color('paper') },
			uPale: { value: new Color('#d3d1ca') },
			uShoe: { value: new Color('#55575b') }
		});
		shader.vertexShader = shader.vertexShader
			.replace(
				'#include <common>',
				/* glsl */ `#include <common>
				attribute vec3 aTop, aLegs, aSkin, aHair;
				attribute vec2 aState;
				uniform vec3 uShoe;
				varying vec3 vCloth;
				varying vec3 vState;`
			)
			.replace(
				'#include <begin_vertex>',
				/* glsl */ `#include <begin_vertex>
				float garment = uv.x * 5.0;
				vCloth = garment < 1.0 ? aTop : garment < 2.0 ? aLegs : garment < 3.0 ? aSkin : garment < 4.0 ? aHair : uShoe;
				vState = vec3(aState, uv.y);`
			);
		shader.fragmentShader = shader.fragmentShader
			.replace(
				'#include <common>',
				/* glsl */ `#include <common>
				uniform vec3 uPaper, uPale;
				varying vec3 vCloth;
				varying vec3 vState;`
			)
			.replace(
				'#include <color_fragment>',
				/* glsl */ `#include <color_fragment>
				diffuseColor.rgb = mix(vCloth, uPale, vState.y) * mix(0.5, 1.0, vState.z);`
			)
			.replace(
				'#include <dithering_fragment>',
				/* glsl */ `#include <dithering_fragment>
				gl_FragColor.rgb = mix(gl_FragColor.rgb, sRGBTransferOETF(vec4(uPaper, 1.0)).rgb, vState.x);`
			);
	};
	return material;
}
