/**
 * Small signs that face the camera and keep their size on the screen: places, ground stations,
 * satellites, units of data. All of one set are one draw call.
 */
import {
	BufferAttribute,
	DynamicDrawUsage,
	GreaterDepth,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	LessEqualDepth,
	Mesh,
	type Object3D,
	ShaderMaterial,
	Vector2,
	Vector3
} from 'three';
import { color } from '../palette';
import type { View } from '../view';

export const SIGN = {
	dot: 0,
	place: 1,
	station: 2,
	tower: 3,
	satellite: 4,
	glow: 5,
	unit: 6,
	aircraft: 7,
	server: 8,
	node: 9
} as const;
export type Sign = keyof typeof SIGN;

export class Sprites {
	readonly #meshes: Mesh<InstancedBufferGeometry, ShaderMaterial>[];
	readonly #geometry = new InstancedBufferGeometry();
	readonly #at: InstancedBufferAttribute;
	readonly #look: InstancedBufferAttribute;
	readonly #ahead: InstancedBufferAttribute;
	readonly #uniforms = {
		uViewport: { value: new Vector2(1, 1) },
		uDpr: { value: 1 },
		uBlue: { value: color('data') },
		uInk: { value: color('ink') },
		uPaper: { value: color('paper') }
	};
	readonly #most: number;
	readonly #eye = new Vector3();
	#unit = 1;
	#count = 0;

	/** @param through strength of what a model stands in front of; 0 leaves it out */
	constructor(parent: Object3D, most: number, through = 0) {
		this.#most = most;
		const list = (size: number) => {
			const a = new InstancedBufferAttribute(new Float32Array(most * size), size);
			a.setUsage(DynamicDrawUsage);
			return a;
		};
		this.#at = list(4);
		this.#look = list(4);
		this.#ahead = list(3);
		const g = this.#geometry;
		g.setAttribute(
			'position',
			new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)
		);
		g.setIndex([0, 1, 2, 0, 2, 3]);
		g.setAttribute('aAt', this.#at);
		g.setAttribute('aLook', this.#look);
		g.setAttribute('aAhead', this.#ahead);
		this.#meshes = (through > 0 ? [through, 0] : [0]).map((hidden) => {
			const mesh = new Mesh(g, this.#material(hidden));
			mesh.frustumCulled = false;
			mesh.visible = false;
			mesh.renderOrder = hidden ? 62 : 63;
			parent.add(mesh);
			return mesh;
		});
	}

	#material(hidden: number): ShaderMaterial {
		return new ShaderMaterial({
			transparent: true,
			depthWrite: false,
			depthFunc: hidden ? GreaterDepth : LessEqualDepth,
			uniforms: { ...this.#uniforms, uThrough: { value: hidden || 1 } },
			vertexShader: /* glsl */ `
				attribute vec4 aAt, aLook;
				attribute vec3 aAhead;
				uniform vec2 uViewport;
				uniform float uDpr;
				varying vec2 vP;
				flat varying vec4 vLook;
				flat varying float vSign;
				void main() {
					vLook = aLook;
					vSign = aAt.w;
					vec4 p = projectionMatrix * viewMatrix * vec4(aAt.xyz, 1.0);
					if (p.w <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
					// Room for the soft edge and the casing.
					float room = aLook.x + 2.5;
					vP = position.xy * room;
					vec2 along = vec2(1.0, 0.0);
					if (dot(aAhead, aAhead) > 0.5) {
						vec4 q = projectionMatrix * viewMatrix * vec4(aAt.xyz + aAhead * p.w * 0.02, 1.0);
						vec2 d = (q.xy / q.w - p.xy / p.w) * uViewport;
						if (length(d) > 1e-6) along = normalize(d);
					}
					vec2 turned = along * vP.x + vec2(-along.y, along.x) * vP.y;
					p.xy += turned * 2.0 * uDpr / uViewport * p.w;
					p.z = min(p.z, 0.999999 * p.w);
					gl_Position = p;
				}`,
			fragmentShader: /* glsl */ `
				varying vec2 vP;
				flat varying vec4 vLook;
				flat varying float vSign;
				uniform vec3 uBlue, uInk, uPaper;
				uniform float uDpr, uThrough;
				float edge(float d) { return clamp(0.5 - d * uDpr, 0.0, 1.0); }
				float box(vec2 p, vec2 half_) {
					vec2 q = abs(p) - half_;
					return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
				}
				/** From above, flying towards +x, with the span as the unit: like the mark of FarAircraft. */
				float aircraft(vec2 p) {
					p.y = abs(p.y);
					float body = box(p + vec2(0.01, 0.0), vec2(0.46, 0.015)) - 0.04;
					// Between a front edge and a back edge that are both swept back.
					float wing = max(max(0.92 * (p.x - 0.17 + 0.53 * p.y), -0.97 * (p.x + 0.06 + 0.2 * p.y)), p.y - 0.5);
					float tail = max(max(0.86 * (p.x + 0.32 + 0.7 * p.y), -0.98 * (p.x + 0.47 + 0.18 * p.y)), p.y - 0.19);
					return min(body, min(wing, tail));
				}
				void main() {
					float r = vLook.x;
					vec3 c = mix(uBlue, uInk, vLook.z);
					float a = 0.0, casing = 0.0;
					if (vSign < 0.5) { a = edge(length(vP) - r); casing = edge(length(vP) - r - 1.2); }
					else if (vSign < 1.5) {
						float d = length(vP);
						a = max(edge(abs(d - r + 0.6) - 0.6), edge(d - r * 0.36));
						casing = edge(d - r - 1.2) * 0.9;
					} else if (vSign < 2.5) { a = edge(box(vP, vec2(r * 0.8))); casing = edge(box(vP, vec2(r * 0.8 + 1.2))); }
					else if (vSign < 3.5) {
						vec2 p = vec2(abs(vP.x), vP.y + r * 0.35);
						float d = max(dot(p, vec2(0.894, 0.447)) - r * 0.6, -p.y - r * 0.3);
						a = edge(d); casing = edge(d - 1.2);
					} else if (vSign < 4.5) {
						// Seen from the side: a small body between two wings.
						float wings = box(vP, vec2(r, max(0.5, r * 0.13)));
						float body = box(vP, vec2(max(0.8, r * 0.2), max(0.8, r * 0.27)));
						float d = min(wings, body);
						a = edge(d); casing = r > 4.0 ? edge(d - 1.0) * 0.85 : 0.0;
					} else if (vSign < 5.5) {
						float d = length(vP) / r;
						a = exp(-3.5 * d * d) * (1.0 - smoothstep(0.8, 1.0, d));
					} else if (vSign < 6.5) {
						a = edge(length(vP) - r);
					} else if (vSign < 7.5) {
						a = edge(aircraft(vP / (2.0 * r)) * 2.0 * r);
					} else if (vSign < 8.5) {
						// A cabinet with three drawers: the data centre.
						float d = box(vP, vec2(r * 0.72, r));
						float y = abs(vP.y) < r * 0.36 ? vP.y : abs(vP.y) - r * 0.66;
						float slit = box(vec2(vP.x, y), vec2(r * 0.42, max(0.5, r * 0.09)));
						a = edge(d) * (1.0 - edge(slit));
						casing = edge(d - 1.4);
					} else {
						// Where fibres meet: a ring on the line, as in the networks of Part 04.
						float d = length(vP);
						a = edge(abs(d - r + 0.8) - 0.8);
						casing = edge(d - r);
					}
					float all = max(a, casing);
					if (all * vLook.y < 0.004) discard;
					gl_FragColor = vec4(mix(uPaper, c, a / all), all * vLook.y * uThrough);
					#include <colorspace_fragment>
				}`
		});
	}

	begin(view: View): void {
		this.#count = 0;
		this.#eye.copy(view.position);
		this.#unit = view.nearUnit;
		this.#uniforms.uViewport.value.set(view.width * view.dpr, view.height * view.dpr);
		this.#uniforms.uDpr.value = view.dpr;
	}

	/**
	 * @param at Earth-centred metres
	 * @param radius pixels from the middle to the edge
	 * @param ink 0 blue, 1 ink
	 * @param ahead direction that the sign points in
	 */
	add(sign: Sign, at: Vector3, radius: number, alpha: number, ink = 1, ahead: Vector3 | null = null): void {
		if (this.#count >= this.#most || alpha < 0.004) return;
		const i = this.#count++;
		const { x, y, z } = this.#eye;
		const k = 1 / this.#unit;
		this.#at.setXYZW(i, (at.x - x) * k, (at.y - y) * k, (at.z - z) * k, SIGN[sign]);
		this.#look.setXYZW(i, radius, Math.min(1, alpha), ink, 0);
		if (ahead) this.#ahead.setXYZ(i, ahead.x, ahead.y, ahead.z);
		else this.#ahead.setXYZ(i, 0, 0, 0);
	}

	end(): void {
		const n = this.#count;
		for (const mesh of this.#meshes) mesh.visible = n > 0;
		this.#geometry.instanceCount = n;
		if (!n) return;
		for (const list of [this.#at, this.#look, this.#ahead]) {
			list.clearUpdateRanges();
			list.addUpdateRange(0, n * list.itemSize);
			list.needsUpdate = true;
		}
	}

	get count(): number {
		return this.#count;
	}

	dispose(): void {
		for (const mesh of this.#meshes) {
			mesh.removeFromParent();
			mesh.material.dispose();
		}
		this.#geometry.dispose();
	}
}
