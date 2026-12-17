/**
 * The land behind the beach of "Beneath the ocean": hills, a plain with a few houses and roads, and
 * the island offshore.
 *
 * It is a model (`scripts/assets/build_coast.py`) in metres around 24.86° N, 121.83° E, real terrain
 * that has been simplified, and it ends at the beach. The sea is drawn by `actors/water.ts`, and the
 * station of `actors/landing.ts` takes its place in this land (`shaders/ashore.ts`).
 */
import {
	InstancedBufferAttribute,
	InstancedMesh,
	Matrix4,
	Mesh,
	type Scene,
	ShaderMaterial,
	type Vector2,
	Vector3
} from 'three';
import layout from '../../data/travel-coast.json';
import { EARTH_RADIUS } from '../../physics/facts';
import { surfaceFrame } from '../../world/math';
import type { Model } from '../models';
import { color } from '../palette';
import type { Tier, TierSpec } from '../quality';
import { ASHORE, ashoreUniforms, SOUTH } from '../shaders/ashore';
import type { View } from '../view';

export const COAST_FRAME = surfaceFrame(layout.origin[0]!, layout.origin[1]!, EARTH_RADIUS);
/** Towards the sun of this land: east, up, south. */
export const COAST_SUN: readonly [number, number, number] = [-0.64, 0.6, -0.12];

const LEVELS: Record<Tier, { suffix: '' | '-mid' | '-low'; trees: number }> = {
	high: { suffix: '', trees: 751 },
	medium: { suffix: '-mid', trees: 130 },
	low: { suffix: '-low', trees: 70 }
};
const tierOf = (t: TierSpec): Tier =>
	t.triangles <= 100_000 ? 'low' : t.triangles <= 300_000 ? 'medium' : 'high';

/** The ground that comes with the station, `replaces` in `layout/landing.json`: along the cable and to both sides. */
export const RING = { u: [-306, 8], v: 46 } as const;

/** Haze hides half of what is this far away, in metres. */
const CLEAR = 13_000;

export class Coast {
	readonly #scene: Scene;
	readonly #tier: Tier;
	readonly #meshes: Mesh[] = [];
	readonly #uniforms = {
		uPaper: { value: color('paper') },
		uEye: { value: new Vector3() },
		uSun: { value: new Vector3(...COAST_SUN).normalize() },
		...ashoreUniforms()
	};
	readonly #at = new Vector3();
	#trees: InstancedMesh | null = null;
	#ready = false;

	constructor(scene: Scene, tier: TierSpec) {
		this.#scene = scene;
		this.#tier = tierOf(tier);
	}

	#put(mesh: Mesh, order: number): void {
		mesh.frustumCulled = false;
		mesh.renderOrder = order;
		mesh.visible = false;
		this.#scene.add(mesh);
		this.#meshes.push(mesh);
	}

	/** Takes over the package `coast-1k`. */
	setModel(model: Model): void {
		if (this.#ready) return;
		const part = (name: string) => model.get(name)?.[0]?.geometry;
		const { suffix, trees } = LEVELS[this.#tier];
		const ground = this.#ground('land');
		// From the front to the back, so that while the land fades in nothing is seen through
		// anything else: whatever is drawn first keeps its place.
		const add = (name: string, order: number, material: ShaderMaterial): void => {
			const geometry = part(name);
			if (!geometry) return;
			geometry.computeVertexNormals();
			this.#put(new Mesh(geometry, material), order);
		};
		const crown = part('tree');
		if (crown) {
			crown.computeVertexNormals();
			const mesh = (this.#trees = new InstancedMesh(crown, this.#ground('trees'), trees));
			crown.setAttribute('aTaken', new InstancedBufferAttribute(new Uint8Array(layout.trees.length / 4), 1));
			const m = new Matrix4();
			for (let i = 0; i < trees; i++) {
				const [x, y, z, tall] = layout.trees.slice(i * 4, i * 4 + 4) as [number, number, number, number];
				const size = tall / 10;
				m.makeRotationY(i * 2.4).scale(this.#at.set(size * 0.9, size, size * 0.9));
				mesh.setMatrixAt(i, m.setPosition(x, y / 10, z));
			}
			this.#put(mesh, 1);
		}
		add(`houses${suffix}`, 2, ground);
		const road = ground.clone();
		road.uniforms = ground.uniforms;
		road.polygonOffset = true;
		road.polygonOffsetFactor = road.polygonOffsetUnits = -6;
		add(`road${suffix}`, 3, road);
		add(`beach${suffix}`, 4, this.#ground('beach'));
		add(`land${suffix}`, 5, this.#ground('hills'));
		add('turtle', 6, ground);
		this.#ready = true;
	}

	/**
	 * Says which trees somebody else draws.
	 * @param taken 1 for each of them, in the order of `travel-coast.json`
	 */
	leaveTrees(taken: Uint8Array): void {
		const own = this.#trees?.geometry.getAttribute('aTaken') as InstancedBufferAttribute | undefined;
		if (!own) return;
		(own.array as Uint8Array).set(taken);
		own.needsUpdate = true;
	}

	#ground(part: 'land' | 'hills' | 'beach' | 'trees'): ShaderMaterial {
		return new ShaderMaterial({
			transparent: true,
			defines: {
				TREES: part === 'trees' ? 1 : 0,
				BEACH: part === 'beach' ? 1 : 0,
				HILLS: part === 'hills' ? 1 : 0
			},
			uniforms: this.#uniforms,
			vertexShader: /* glsl */ `
				attribute vec3 color;
				#if TREES
					attribute float aTaken;
				#endif
				varying vec3 vPlace, vTint, vNormal;
				void main() {
					vec4 at = vec4(position, 1.0);
					vNormal = normal;
					vTint = color;
					#ifdef USE_INSTANCING
						at = instanceMatrix * at;
						vNormal = mat3(instanceMatrix) * vNormal;
						vTint = vec3(0.71, 0.748, 0.65) * color * (0.94 + 0.1 * fract(instanceMatrix[3].x * 0.37));
					#endif
					vPlace = at.xyz;
					gl_Position = projectionMatrix * modelViewMatrix * at;
					#if TREES
						if (aTaken > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
					#endif
				}`,
			fragmentShader: /* glsl */ `
				varying vec3 vPlace, vTint, vNormal;
				uniform vec3 uPaper, uEye, uSun;
				${ASHORE}
				float hazeAt(vec3 p) {
					float s = distance(p, uEye);
					return max(1.0 - exp(-pow(s / ${CLEAR.toFixed(1)}, 1.6) * 0.693), airAt(s));
				}
				float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
				float noise(vec2 p) {
					vec2 i = floor(p), f = fract(p);
					f = f * f * (3.0 - 2.0 * f);
					return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
				}
				/** Fades a pattern out before it becomes finer than the pixels. */
				float seen(vec2 p) { vec2 w = fwidth(p); return 1.0 - smoothstep(0.25, 0.8, max(w.x, w.y)); }
				void main() {
					if (notLand(vPlace.xz)) discard;
					#if BEACH
						// The station brings the ground around it.
						vec2 a = onAxis(vPlace.xz);
						if (a.x > ${RING.u[0].toFixed(1)} && a.x < ${RING.u[1].toFixed(1)} && abs(a.y) < ${RING.v.toFixed(1)}) discard;
					#endif
					vec3 n = normalize(vNormal);
					vec3 tint = vTint;
					#if TREES
						// Leaves break the outline of the crown and its light.
						vec2 q = vec2(dot(vPlace.xz, vec2(0.8, 0.6)), vPlace.y * 1.1) * 1.5;
						float leaves = mix(0.5, noise(q) * 0.6 + noise(q * 2.7) * 0.4, seen(q));
						if (abs(dot(n, normalize(uEye - vPlace))) < 0.2 + 0.42 * leaves) discard;
						n = normalize(n + (vec3(leaves, noise(q + 9.0), noise(q + 31.0)) - 0.5) * 0.9 * seen(q));
						tint *= 0.86 + 0.3 * leaves;
					#else
						// What grows on the land, as a texture that stays in the background.
						float green = clamp((tint.g - tint.r) * 26.0 + 0.25, 0.0, 1.0);
						vec2 p = vPlace.xz;
						float grain = (noise(p / 9.0) - 0.5) * seen(p / 9.0) * 0.6 + (noise(p / 31.0) - 0.5) * seen(p / 31.0) * 0.55
							+ (noise(p / 120.0) - 0.5) * seen(p / 120.0) * 0.4 + (noise(p / 2.2) - 0.5) * seen(p / 2.2) * 0.4;
						tint *= 1.0 + grain * mix(0.025, 0.1, green);
					#endif
					// Beside the sea as it is, the land is darker than on paper.
					tint *= TREES == 1 ? 0.95 : 0.86;
					vec3 c = pow(tint, vec3(2.2)) * mix(vec3(0.66, 0.72, 0.80), vec3(1.05, 1.035, 1.0), smoothstep(-0.25, 0.85, dot(n, uSun)));
					c = mix(c, uPaper, hazeAt(vPlace) * 0.96);
					float alpha = 1.0 - smoothstep(6600.0, 7900.0, length(vPlace.xz) * step(vPlace.x, 9000.0));
					#if HILLS
						// South of the station this model has holes. There the ground of the sea floor goes on.
						alpha *= 1.0 - smoothstep(${SOUTH[0].toFixed(1)}, ${SOUTH[1].toFixed(1)}, onAxis(vPlace.xz).y);
					#endif
					if (alpha < 0.004) discard;
					gl_FragColor = vec4(c, alpha);
					#include <colorspace_fragment>
				}`
		});
	}

	/**
	 * @param land how much there is of the land
	 * @param air metres after which half of a color over the sea is paper, and how much haze there is
	 */
	update(view: View, land: number, air: Vector2): void {
		const on = this.#ready && land > 0.002;
		for (const mesh of this.#meshes) {
			mesh.visible = on;
			if (on) view.place(mesh, COAST_FRAME.origin, COAST_FRAME.quat, view.nearUnit);
		}
		if (!on) return;
		const u = this.#uniforms;
		u.uAshore.value.set(land, air.x, air.y, 0);
		const d = this.#at.copy(view.position).sub(COAST_FRAME.origin);
		u.uEye.value.set(d.dot(COAST_FRAME.east), d.dot(COAST_FRAME.up), -d.dot(COAST_FRAME.north));
	}

	dispose(): void {
		// The geometry of the land belongs to the model, which whoever loaded it disposes of.
		for (const mesh of this.#meshes) {
			mesh.removeFromParent();
			(mesh.material as ShaderMaterial).dispose();
			if (mesh instanceof InstancedMesh) mesh.dispose();
		}
	}
}
