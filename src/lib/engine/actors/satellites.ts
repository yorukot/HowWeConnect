import {
	BoxGeometry,
	BufferAttribute,
	DirectionalLight,
	HemisphereLight,
	type Light,
	type BufferGeometry,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	InstancedMesh,
	Matrix4,
	Mesh,
	MeshLambertMaterial,
	Object3D,
	Quaternion,
	type Scene,
	ShaderMaterial,
	Vector2,
	Vector3
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EARTH_RADIUS, ORBITS } from '../../physics/facts';
import { ORIGIN } from '../../world/layout';
import { DEG, smoothstep } from '../../world/math';
import { color } from '../palette';
import { BEHIND_GLOBE, RIBBON } from '../shaders/line';
import type { View } from '../view';

const GM = 3.986004418e14;
/** Orbits run faster than life; documented in the methodology. */
export const ORBIT_TIME_LAPSE = 60;
const TRAIL_SEGMENTS = 26;

export interface Satellite {
	shell: keyof typeof ORBITS;
	p: Vector3;
	q: Vector3;
	radius: number;
	phase: number;
	/** Radians per second, time-lapse included. */
	rate: number;
	position: Vector3;
}

/** A small, evenly spread sample of the orbits used for Internet service. */
export function makeSatellites(): Satellite[] {
	const list: Satellite[] = [];
	const add = (
		shell: Satellite['shell'],
		inclination: number,
		planes: number,
		perPlane: number,
		offset = 0
	) => {
		const radius = EARTH_RADIUS + ORBITS[shell];
		const rate = Math.sqrt(GM / radius ** 3) * ORBIT_TIME_LAPSE;
		for (let i = 0; i < planes; i++) {
			const node = ((i + offset) / planes) * 2 * Math.PI;
			const p = new Vector3(Math.cos(node), 0, -Math.sin(node));
			const pole = new Vector3(
				Math.sin(inclination * DEG) * Math.sin(node),
				Math.cos(inclination * DEG),
				Math.sin(inclination * DEG) * Math.cos(node)
			);
			const q = new Vector3().crossVectors(pole, p).normalize();
			for (let k = 0; k < perPlane; k++)
				list.push({
					shell,
					p,
					q,
					radius,
					rate,
					phase: ((k + i * 0.37) / perPlane) * 2 * Math.PI,
					position: new Vector3()
				});
		}
	};
	add('starlink', 53, 5, 2);
	add('oneweb', 87.9, 3, 2, 0.3);
	add('o3b', 0, 1, 3);
	add('geo', 0, 1, 4, 0.2);
	return list;
}

function body(): BufferGeometry {
	const part = (w: number, h: number, d: number, x: number, y: number, z: number, tint: string) => {
		const g = new BoxGeometry(w, h, d).translate(x, y, z);
		const c = color('paper').set(tint);
		const colors = new Float32Array(g.getAttribute('position').count * 3);
		for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
		g.setAttribute('color', new BufferAttribute(colors, 3));
		return g;
	};
	// Proportions of a small communications satellite; width across the arrays is 1.
	return mergeGeometries([
		part(0.15, 0.15, 0.2, 0, 0, 0, '#f2efe6'),
		part(0.34, 0.012, 0.15, 0.28, 0, 0, '#3d5584'),
		part(0.34, 0.012, 0.15, -0.28, 0, 0, '#3d5584'),
		part(0.1, 0.02, 0.1, 0, -0.1, 0, '#b9bdbd')
	]);
}

export class Satellites {
	readonly list = makeSatellites();
	readonly #mesh: InstancedMesh;
	readonly #trails: Mesh;
	readonly #material: ShaderMaterial;
	readonly #cam = new Vector3();
	readonly #light = new DirectionalLight('#ffffff', 1.6);
	readonly #lights: Light[];

	constructor(scene: Scene) {
		this.#mesh = new InstancedMesh(body(), new MeshLambertMaterial({ vertexColors: true }), this.list.length);
		this.#mesh.frustumCulled = false;
		this.#mesh.renderOrder = 4;
		const sky = new HemisphereLight('#ffffff', '#8d9297', 2.6);
		scene.add(this.#mesh, sky, this.#light);
		this.#lights = [sky, this.#light];

		const count = this.list.length * TRAIL_SEGMENTS;
		const p = new Float32Array(count * 3);
		const q = new Float32Array(count * 3);
		const orbit = new Float32Array(count * 4);
		const part = new Float32Array(count * 2);
		this.list.forEach((s, i) => {
			const length = s.shell === 'geo' ? 0.5 : s.shell === 'o3b' ? 0.8 : 1.15;
			for (let k = 0; k < TRAIL_SEGMENTS; k++) {
				const n = i * TRAIL_SEGMENTS + k;
				s.p.toArray(p, n * 3);
				s.q.toArray(q, n * 3);
				orbit.set([s.radius / EARTH_RADIUS, s.phase, s.rate, length], n * 4);
				part.set([k / TRAIL_SEGMENTS, (k + 1) / TRAIL_SEGMENTS], n * 2);
			}
		});
		const geometry = new InstancedBufferGeometry();
		geometry.setAttribute(
			'position',
			new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)
		);
		geometry.setIndex([0, 1, 2, 0, 2, 3]);
		geometry.setAttribute('aP', new InstancedBufferAttribute(p, 3));
		geometry.setAttribute('aQ', new InstancedBufferAttribute(q, 3));
		geometry.setAttribute('aOrbit', new InstancedBufferAttribute(orbit, 4));
		geometry.setAttribute('aPart', new InstancedBufferAttribute(part, 2));
		geometry.instanceCount = count;
		this.#material = new ShaderMaterial({
			transparent: true,
			depthTest: false,
			depthWrite: false,
			uniforms: {
				uCam: { value: this.#cam },
				uViewport: { value: new Vector2(1, 1) },
				uTime: { value: 0 },
				uWidth: { value: 1 },
				uOpacity: { value: 1 },
				uColor: { value: color('steel') }
			},
			vertexShader: /* glsl */ `
				attribute vec3 aP, aQ;
				attribute vec4 aOrbit;
				attribute vec2 aPart;
				uniform float uTime, uWidth;
				varying vec3 vP;
				varying float vEdge, vFade;
				${RIBBON}
				vec3 at(float part) {
					float angle = aOrbit.y + uTime * aOrbit.z - part * aOrbit.w;
					return (aP * cos(angle) + aQ * sin(angle)) * aOrbit.x;
				}
				void main() {
					vec3 pa = at(aPart.x), pb = at(aPart.y);
					vP = mix(pa, pb, position.x);
					vFade = 1.0 - mix(aPart.x, aPart.y, position.x);
					vec4 a = projectionMatrix * modelViewMatrix * vec4(pa, 1.0);
					vec4 b = projectionMatrix * modelViewMatrix * vec4(pb, 1.0);
					gl_Position = ribbon(a, b, position.x, position.y, uWidth, vEdge);
				}`,
			fragmentShader: /* glsl */ `
				varying vec3 vP;
				varying float vEdge, vFade;
				uniform vec3 uCam, uColor;
				uniform float uOpacity, uWidth;
				${BEHIND_GLOBE}
				${RIBBON.slice(RIBBON.indexOf('float coverage'))}
				void main() {
					if (behindGlobe(vP, uCam) > 0.5) discard;
					gl_FragColor = vec4(uColor, vFade * vFade * 0.6 * coverage(vEdge, uWidth) * uOpacity);
					#include <colorspace_fragment>
				}`
		});
		this.#trails = new Mesh(geometry, this.#material);
		this.#trails.frustumCulled = false;
		this.#trails.renderOrder = 2;
		scene.add(this.#trails);
	}

	#dummy = new Object3D();
	#matrix = new Matrix4();
	#radial = new Vector3();
	#across = new Vector3();
	#ahead = new Vector3();
	#quat = new Quaternion();

	update(view: View, presence: number, time: number): void {
		const opacity =
			presence * smoothstep(1.2e6, 5e6, view.altitude) * (1 - smoothstep(1.2e8, 2.6e8, view.altitude));
		const visible = opacity > 0.01;
		this.#mesh.visible = visible;
		this.#trails.visible = visible;
		if (!visible) return;
		this.#cam.copy(view.position).divideScalar(EARTH_RADIUS);
		view.place(this.#trails, ORIGIN, null, view.farUnit, EARTH_RADIUS);
		const u = this.#material.uniforms;
		u.uViewport!.value.set(view.width * view.dpr, view.height * view.dpr);
		u.uTime!.value = time;
		u.uWidth!.value = 0.75 * view.dpr;
		u.uOpacity!.value = opacity;

		this.#light.position.copy(view.up).sub(view.right).add(view.back);
		const px = view.width < 700 ? 15 : 20;
		for (let i = 0; i < this.list.length; i++) {
			const s = this.list[i]!;
			const angle = s.phase + time * s.rate;
			s.position.copy(s.p).multiplyScalar(Math.cos(angle)).addScaledVector(s.q, Math.sin(angle));
			this.#radial.copy(s.position);
			this.#ahead.copy(s.q).multiplyScalar(Math.cos(angle)).addScaledVector(s.p, -Math.sin(angle));
			this.#across.crossVectors(this.#ahead, this.#radial);
			s.position.multiplyScalar(s.radius);
			const distance = s.position.distanceTo(view.position);
			const size = view.behindEarth(s.position) ? 0 : px * opacity * view.metresPerPixel(distance);
			this.#matrix.makeBasis(this.#across, this.#radial, this.#ahead);
			this.#quat.setFromRotationMatrix(this.#matrix);
			view.place(this.#dummy, s.position, this.#quat, view.farUnit, size);
			this.#dummy.updateMatrix();
			this.#mesh.setMatrixAt(i, this.#dummy.matrix);
		}
		this.#mesh.instanceMatrix.needsUpdate = true;
	}

	dispose(): void {
		this.#mesh.removeFromParent();
		this.#mesh.geometry.dispose();
		(this.#mesh.material as MeshLambertMaterial).dispose();
		this.#mesh.dispose();
		for (const light of this.#lights) light.removeFromParent();
		this.#trails.removeFromParent();
		this.#trails.geometry.dispose();
		this.#material.dispose();
	}
}
