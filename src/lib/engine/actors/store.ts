/**
 * Three hard drives of 1 TB beside the cut cable, at their true size, and how full they are.
 *
 * A drive looks the same empty or full, so what is written on it is shown as in a drawing: the
 * blue of the data runs along the drive, away from the cable.
 */
import {
	InstancedBufferAttribute,
	InstancedMesh,
	Matrix4,
	type MeshStandardMaterial,
	Quaternion,
	type Scene,
	Vector3
} from 'three';
import { HDD } from '../../physics/facts';
import { levels } from '../../ocean/capacity';
import type { Store as State } from '../../ocean/state';
import type { Model } from '../models';
import { color } from '../palette';
import { Contact } from '../studio';
import type { View } from '../view';

const COUNT = 3;
/** Metres in the frame in which the cable stands: middle of the first drive, and from one to the next. */
export const ROW = { x: -0.17, z: -0.17, step: 0.118 } as const;

export class Store {
	readonly #scene: Scene;
	readonly #meshes: InstancedMesh[] = [];
	readonly #contacts: Contact[] = [];
	readonly #filled = new InstancedBufferAttribute(new Float32Array(COUNT), 1);
	readonly #presence = { value: 0 };
	readonly #place: { origin: Vector3; quat: Quaternion };
	/** The long side of a drive lies across the cable. */
	readonly #turn = new Quaternion();
	readonly #matrix = new Matrix4();
	readonly #foot = new Vector3();
	readonly #at = new Vector3();
	readonly #scale = new Vector3();

	constructor(scene: Scene, model: Model, place: { origin: Vector3; quat: Quaternion }) {
		this.#scene = scene;
		this.#place = { origin: place.origin.clone(), quat: place.quat.clone() };
		this.#turn
			.copy(place.quat)
			.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2));
		for (const name of ['hdd-mid-cover', 'hdd-mid-base', 'hdd-mid-parts'])
			for (const part of model.get(name) ?? []) {
				const geometry = part.geometry.clone();
				geometry.setAttribute('aFilled', this.#filled);
				const mesh = new InstancedMesh(
					geometry,
					this.#material(part.material as MeshStandardMaterial),
					COUNT
				);
				mesh.castShadow = mesh.receiveShadow = true;
				mesh.frustumCulled = false;
				mesh.visible = false;
				this.#meshes.push(mesh);
				scene.add(mesh);
			}
		for (let i = 0; i < COUNT; i++) this.#contacts.push(new Contact(scene));
		for (const c of this.#contacts) c.mesh.visible = false;
	}

	#material(source: MeshStandardMaterial): MeshStandardMaterial {
		const m = source.clone();
		m.transparent = true;
		m.onBeforeCompile = (shader) => {
			shader.uniforms.uData = { value: color('data') };
			shader.uniforms.uThere = this.#presence;
			shader.vertexShader = shader.vertexShader
				.replace('#include <common>', '#include <common>\nattribute float aFilled;\nvarying vec2 vRun;')
				.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRun = vec2(position.x, aFilled);');
			shader.fragmentShader = shader.fragmentShader
				.replace(
					'#include <common>',
					'#include <common>\nuniform vec3 uData;\nuniform float uThere;\nvarying vec2 vRun;'
				)
				.replace(
					'#include <color_fragment>',
					`#include <color_fragment>
					{
						// 0 at the end towards the cable, 1 at the other.
						float along = 0.5 - vRun.x / LENGTH;
						float soft = fwidth(along) * 1.2 + 1e-4;
						float full = smoothstep(along - soft, along + soft, vRun.y * 1.004 - 0.002);
						float tone = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
						diffuseColor.rgb = mix(diffuseColor.rgb, uData * (0.5 + 0.75 * tone), full * 0.78);
						diffuseColor.a *= uThere;
					}`.replace('LENGTH', HDD.depth.toFixed(5))
				);
		};
		m.customProgramCacheKey = () => 'store-drive';
		return m;
	}

	/** Middle of the underside of drive `i`, in the frame of the cable. */
	static at(i: number): readonly [x: number, y: number, z: number] {
		return [ROW.x + ROW.step * i, 0, ROW.z];
	}

	/** Above the middle drive, in metres of the planet. */
	anchor(out: Vector3): Vector3 {
		const [x, , z] = Store.at(1);
		return out.set(x, HDD.height, z).applyQuaternion(this.#place.quat).add(this.#place.origin);
	}

	update(view: View, { presence, filled }: State): void {
		const on = presence > 0.002;
		for (const m of this.#meshes) m.visible = on;
		for (const c of this.#contacts) c.mesh.visible = on;
		if (!on) return;
		this.#presence.value = presence;
		const { origin, quat } = this.#place;
		const full = levels(filled, COUNT, 'in turn');
		this.#scale.setScalar(1 / view.nearUnit);
		for (let i = 0; i < COUNT; i++) {
			this.#foot
				.set(...Store.at(i))
				.applyQuaternion(quat)
				.add(origin);
			this.#at.copy(this.#foot).sub(view.position).divideScalar(view.nearUnit);
			this.#matrix.compose(this.#at, this.#turn, this.#scale);
			for (const m of this.#meshes) m.setMatrixAt(i, this.#matrix);
			this.#filled.setX(i, full[i]!);
			const contact = this.#contacts[i]!;
			view.place(contact.mesh, this.#foot, this.#turn, view.nearUnit);
			contact.set(HDD.depth / 2, HDD.width / 2, 0.035, 0.42 * presence);
		}
		this.#filled.needsUpdate = true;
		for (const m of this.#meshes) m.instanceMatrix.needsUpdate = true;
	}

	dispose(): void {
		for (const m of this.#meshes) {
			this.#scene.remove(m);
			m.geometry.dispose();
			(m.material as MeshStandardMaterial).dispose();
			m.dispose();
		}
		for (const c of this.#contacts) c.dispose();
	}
}
