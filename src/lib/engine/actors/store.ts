/**
 * Three hard drives of 1 TB before the open end of the cable, at their true size, and how full they are.
 *
 * A drive looks the same empty or full, so what is written on it is shown as in a drawing: a line
 * comes from the fiber to each drive, and a clear blue runs on from there over the drive.
 */
import {
	BufferAttribute,
	CubicBezierCurve3,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	InstancedMesh,
	Matrix4,
	Mesh,
	type MeshStandardMaterial,
	Quaternion,
	type Scene,
	ShaderMaterial,
	Vector2,
	Vector3
} from 'three';
import { HDD } from '../../physics/facts';
import { levels } from '../../ocean/capacity';
import SUBSEA from '../../ocean/layout/subsea.json';
import type { Store as State } from '../../ocean/state';
import type { Model } from '../models';
import { color } from '../palette';
import { RIBBON } from '../shaders/line';
import { Contact } from '../studio';
import type { View } from '../view';

const COUNT = 3;
/** End of the fiber, in the frame in which the cable stands. */
const TIP = [SUBSEA.layers.fibers.front.apart, SUBSEA.exhibit.height, 0] as const;
/** In the same frame: middle of the first drive, and from one to the next. The second lies before the fiber. */
const STEP = 0.118;
export const ROW = { x: TIP[0] + 0.03 - STEP, z: -0.085 - HDD.depth / 2, step: STEP } as const;
/** Pieces of which each line to a drive consists. */
const PIECES = 48;

export class Store {
	readonly #scene: Scene;
	readonly #meshes: InstancedMesh[] = [];
	readonly #contacts: Contact[] = [];
	readonly #filled = new InstancedBufferAttribute(new Float32Array(COUNT), 1);
	readonly #presence = { value: 0 };
	readonly #place: { origin: Vector3; quat: Quaternion };
	readonly #lines: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #drawn = { value: 0 };
	readonly #viewport = { value: new Vector2(1, 1) };
	readonly #dpr = { value: 1 };
	/** The long side of a drive lies across the cable, with its label towards the reader. */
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
			.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2));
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
		this.#lines = this.#wires();
		scene.add(this.#lines);
	}

	/** One line from the fiber to the near side of each drive, of the same width at every distance. */
	#wires(): Mesh<InstancedBufferGeometry, ShaderMaterial> {
		const ends: number[] = [];
		const along: number[] = [];
		const from = new Vector3(...TIP);
		for (let i = 0; i < COUNT; i++) {
			const [x, , z] = Store.at(i);
			const to = new Vector3(x, HDD.height * 0.5, z + HDD.depth / 2);
			const curve = new CubicBezierCurve3(
				from,
				from.clone().add(new Vector3(0.05, 0.004, 0)),
				to.clone().add(new Vector3(0, 0.01, 0.055)),
				to
			);
			const points = curve.getSpacedPoints(PIECES);
			for (let k = 0; k < PIECES; k++) {
				ends.push(...points[k]!.toArray(), ...points[k + 1]!.toArray());
				along.push(k / PIECES, (k + 1) / PIECES);
			}
		}
		const g = new InstancedBufferGeometry();
		g.setAttribute(
			'position',
			new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)
		);
		g.setIndex([0, 1, 2, 0, 2, 3]);
		const [a, b] = [0, 1].map((k) => ends.filter((_, i) => Math.floor(i / 3) % 2 === k));
		g.setAttribute('aA', new InstancedBufferAttribute(new Float32Array(a!), 3));
		g.setAttribute('aB', new InstancedBufferAttribute(new Float32Array(b!), 3));
		g.setAttribute('aAlong', new InstancedBufferAttribute(new Float32Array(along), 2));
		g.instanceCount = COUNT * PIECES;
		const material = new ShaderMaterial({
			transparent: true,
			depthWrite: false,
			uniforms: {
				uViewport: this.#viewport,
				uDpr: this.#dpr,
				uDrawn: this.#drawn,
				uThere: this.#presence,
				uColor: { value: color('data') }
			},
			vertexShader: /* glsl */ `
				attribute vec3 aA, aB;
				attribute vec2 aAlong;
				uniform float uDpr;
				varying float vEdge, vAlong;
				${RIBBON}
				void main() {
					vec4 a = projectionMatrix * modelViewMatrix * vec4(aA, 1.0);
					vec4 b = projectionMatrix * modelViewMatrix * vec4(aB, 1.0);
					vAlong = mix(aAlong.x, aAlong.y, position.x);
					gl_Position = ribbon(a, b, position.x, position.y, 2.4 * uDpr, vEdge);
				}`,
			fragmentShader: /* glsl */ `
				uniform vec3 uColor;
				uniform float uDpr, uDrawn, uThere;
				varying float vEdge, vAlong;
				${RIBBON.slice(RIBBON.indexOf('float coverage'))}
				void main() {
					float a = coverage(vEdge, 2.4 * uDpr) * step(vAlong, uDrawn) * uThere;
					if (a < 0.004) discard;
					gl_FragColor = vec4(uColor, a);
					#include <colorspace_fragment>
				}`
		});
		const mesh = new Mesh(g, material);
		mesh.frustumCulled = false;
		mesh.renderOrder = 9;
		mesh.visible = false;
		return mesh;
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
						float along = 0.5 + vRun.x / LENGTH;
						float soft = fwidth(along) * 1.2 + 1e-4;
						float full = smoothstep(along - soft, along + soft, vRun.y * 1.004 - 0.002);
						float tone = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
						// Clear, so that the drive and its label stay to be seen, and darker where it has got to.
						float front = full * exp(-(vRun.y * 1.004 - along) * 26.0) * step(vRun.y, 0.995);
						diffuseColor.rgb = mix(diffuseColor.rgb, uData * (0.42 + 0.95 * tone), full * 0.5 + 0.3 * front);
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

	update(view: View, { presence, filled, lines }: State): void {
		const on = presence > 0.002;
		for (const m of this.#meshes) m.visible = on;
		for (const c of this.#contacts) c.mesh.visible = on;
		this.#lines.visible = on && lines > 0.002;
		if (!on) return;
		this.#presence.value = presence;
		const { origin, quat } = this.#place;
		this.#drawn.value = lines;
		this.#viewport.value.set(view.width * view.dpr, view.height * view.dpr);
		this.#dpr.value = view.dpr;
		view.place(this.#lines, origin, quat, view.nearUnit);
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
		this.#lines.removeFromParent();
		this.#lines.geometry.dispose();
		this.#lines.material.dispose();
	}
}
