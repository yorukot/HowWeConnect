/**
 * One optical fiber and the light in it.
 *
 * The fiber is the first of those in the cable (`Subsea.tip`), with its coating stripped from the
 * end and a cleaved face. Its parts keep their true proportions: coating 250, glass 125, core about
 * 12 micrometers. `magnified` enlarges all of it by one stated factor; with 0 the camera simply goes
 * nearer.
 *
 * The light is a soft glow along the axis, as wide as the light in a fiber with a single mode is,
 * which reaches a little beyond the core. It does not bounce from side to side. It never goes out
 * either: what it carries is a change of the light, drawn here as a calm rise and fall that moves
 * along the axis. Every wavelength has a pattern of its own, all of them lie in the same core and
 * are equally fast; where two overlap, their colors mix. The colors stand for infrared light, which
 * nobody can see.
 *
 * One real symbol is about 8 millimeters long, ten times as long as the picture is wide, and
 * crosses it in a few trillionths of a second. Length and speed are drawn: `beat` counts, and one
 * beat moves the light by PACE micrometers.
 */
import {
	BackSide,
	BufferAttribute,
	type BufferGeometry,
	Color,
	DoubleSide,
	DynamicDrawUsage,
	FrontSide,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	InstancedMesh,
	Matrix4,
	Mesh,
	type MeshStandardMaterial,
	Quaternion,
	type Scene,
	ShaderMaterial,
	type Side,
	Vector3
} from 'three';
import LAYOUT from '../../ocean/layout/subsea.json';
import type { Fiber as FiberState } from '../../ocean/state';
import { easeInOut, lerp, saturate, smoothstep } from '../../world/math';
import type { Model } from '../models';
import { PALETTE } from '../palette';
import type { View } from '../view';
import { DISSOLVE } from './cutaway';
import { type Place, version } from './subsea';

const { coating: COATING, model: MODEL, factor: FACTOR, pace: PACE, slot: SLOT } = LAYOUT.fiber;
export { FACTOR as FIBER_FACTOR, PACE as FIBER_PACE };

const UM = 1e-6;
/** Glass without coating at the end: alone, and beside other fibers. Micrometers. */
const BARE = LAYOUT.fiber.bare;
const BARE_PAIRS = 2600;
/** Length of the modelled fiber. */
const LENGTH = LAYOUT.fiber.length;
/** Radius in micrometers at which the light has faded to a third: half the published width of the
 * light, which is measured where a seventh is left, over the root of two. */
const MODE = LAYOUT.fiber.light / UM / 2 / Math.SQRT2;
const MAX_PAIRS = 6;
const COUNT = MAX_PAIRS * 2;
const WAVES = 4;

/** One quiet color for each wavelength; the first is the blue of the signal. */
export const WAVE_COLORS = [PALETTE.data, '#12939c', '#9052c4', '#c9782c'] as const;

/** Coatings of the fibers, the same as in the cable. */
const COATS = LAYOUT.fibers.tints;

/** What can be named in the picture. */
export type FiberAnchor = 'core' | 'cladding' | 'coating' | 'partner' | 'end';

interface Slot {
	/** Place beside the first fiber, in diameters of the coating. */
	y: number;
	way: 1 | -1;
	/** Number of pairs from which it is there. */
	from: number;
}
/** The first pair lies in the middle, the others above and below in turn. */
const SLOTS: readonly Slot[] = Array.from({ length: COUNT }, (_, i) => {
	const pair = i >> 1;
	const row = pair === 0 ? 0 : pair % 2 ? (pair + 1) / 2 : -pair / 2;
	return { y: row * 3.2 - (i % 2) * 1.3, way: i % 2 ? -1 : 1, from: pair };
});

export class FiberLight {
	/** Where the fiber comes out of the cable: end of its coating, x along it. Set by the stage. */
	readonly at: Place = { origin: new Vector3(), quat: new Quaternion() };
	readonly #coats: InstancedMesh<BufferGeometry, MeshStandardMaterial>;
	readonly #glass: Mesh<InstancedBufferGeometry, ShaderMaterial>[] = [];
	readonly #light: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	/** For every fiber: place across in micrometers, its number with the sign of its direction, how
	 * much of it is there. */
	readonly #fibers = new InstancedBufferAttribute(new Float32Array(COUNT * 4), 4).setUsage(DynamicDrawUsage);
	readonly #solid: InstancedBufferAttribute;
	readonly #shared = {
		uEye: { value: new Vector3() },
		uPixel: { value: 1 },
		uLight: { value: 0 },
		uRun: { value: 0 },
		uWaves: { value: 1 },
		uPresence: { value: 1 },
		uColors: { value: WAVE_COLORS.map((c) => new Color(c)) }
	};
	readonly #owned: BufferGeometry[] = [];
	readonly #matrix = new Matrix4();
	readonly #origin = new Vector3();
	#scale = 1;
	#bare = BARE;
	#triangles = 0;
	#taken = 0;

	constructor(scene: Scene, model: Model, options: { triangles: number }) {
		const level = options.triangles > 500_000 ? '' : options.triangles > 200_000 ? '-mid' : '-low';
		const part = (name: string) => version(model, name, level);
		const coat = part('magnified-coating');
		const geometry = coat.geometry.clone();
		this.#owned.push(geometry);
		this.#solid = new InstancedBufferAttribute(new Float32Array(COUNT), 1).setUsage(DynamicDrawUsage);
		geometry.setAttribute('aSolid', this.#solid);
		const material = (coat.material as MeshStandardMaterial).clone();
		material.vertexColors = true;
		material.onBeforeCompile = (shader) => {
			shader.vertexShader = shader.vertexShader
				.replace('#include <common>', '#include <common>\nattribute float aSolid;\nvarying float vSolid;')
				.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSolid = aSolid;');
			shader.fragmentShader = shader.fragmentShader
				.replace('#include <common>', `#include <common>\nvarying float vSolid;\n${DISSOLVE}`)
				.replace(
					'#include <clipping_planes_fragment>',
					'#include <clipping_planes_fragment>\nif (dissolved(vSolid)) discard;'
				);
		};
		material.customProgramCacheKey = () => 'fiber-coat';
		this.#coats = new InstancedMesh(geometry, material, COUNT);
		COATS.forEach((c, i) => this.#coats.setColorAt(i, new Color(c)));
		this.#coats.frustumCulled = false;
		this.#coats.castShadow = this.#coats.receiveShadow = false;
		scene.add(this.#coats);

		const glass = (name: string, side: Side, order: number, core: boolean) => {
			const g = this.#instanced(part(name).geometry);
			const mesh = new Mesh(g, this.#glassMaterial(side, core));
			mesh.renderOrder = order;
			mesh.frustumCulled = false;
			scene.add(mesh);
			this.#glass.push(mesh);
		};
		glass('magnified-cladding', BackSide, 3, false);
		glass('magnified-core', FrontSide, 4, true);
		this.#light = new Mesh(this.#ribbons(), this.#lightMaterial());
		this.#light.renderOrder = 5;
		this.#light.frustumCulled = false;
		scene.add(this.#light);
		glass('magnified-cladding', FrontSide, 6, false);
		this.#triangles = (geometry.getIndex()?.count ?? 0) / 3;
		for (const m of this.#glass) this.#triangles += (m.geometry.getIndex()?.count ?? 0) / 3;
		this.#hide();
	}

	#instanced(source: BufferGeometry): InstancedBufferGeometry {
		const g = new InstancedBufferGeometry();
		g.setAttribute('position', source.getAttribute('position'));
		g.setAttribute('normal', source.getAttribute('normal'));
		g.setIndex(source.getIndex());
		g.setAttribute('aFiber', this.#fibers);
		this.#owned.push(g);
		return g;
	}

	/** A strip along every axis that turns towards the eye, and a spot on its end. */
	#ribbons(): InstancedBufferGeometry {
		const g = new InstancedBufferGeometry();
		const p: number[] = [];
		const index: number[] = [];
		const quad = (kind: number) => {
			const n = p.length / 3;
			p.push(0, -1, kind, 1, -1, kind, 1, 1, kind, 0, 1, kind);
			index.push(n, n + 1, n + 2, n, n + 2, n + 3);
		};
		quad(0);
		quad(1);
		g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
		g.setIndex(index);
		g.setAttribute('aFiber', this.#fibers);
		this.#owned.push(g);
		return g;
	}

	#glassMaterial(side: Side, core: boolean): ShaderMaterial {
		return new ShaderMaterial({
			transparent: true,
			depthWrite: false,
			side,
			defines: { CORE: core ? 1 : 0, BACK: side === BackSide ? 1 : 0 },
			uniforms: this.#shared,
			vertexShader: /* glsl */ `
				attribute vec4 aFiber;
				varying vec3 vNormal, vEye;
				varying float vThere, vX;
				uniform vec3 uEye;
				void main() {
					vec3 p = position * ${(1e6 / MODEL).toFixed(1)};
					vX = p.x;
					p.yz += aFiber.xy;
					vNormal = normal;
					vEye = uEye - p;
					vThere = aFiber.w;
					gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
				}`,
			fragmentShader: /* glsl */ `
				varying vec3 vNormal, vEye;
				varying float vThere, vX;
				uniform float uPresence;
				void main() {
					vec3 n = normalize(vNormal), e = normalize(vEye);
					float facing = abs(dot(n, e));
					// The share of a round rod that is seen edge on.
					vec3 side = normalize(vec3(0.0, e.yz) + 1e-5);
					float across = abs(dot(n, side));
					float flatEnd = smoothstep(0.7, 0.95, n.x);
					float rim = pow(1.0 - across, 2.4);
					#if CORE
						float a = mix(0.07 + 0.2 * rim, 0.3, flatEnd);
						vec3 c = vec3(0.30, 0.38, 0.43);
					#elif BACK
						float a = 0.05 + 0.24 * rim;
						vec3 c = vec3(0.42, 0.50, 0.53);
					#else
						// Towards its edges a rod of glass shows what is beside it: darker, with one light line.
						float a = 0.03 + 0.62 * pow(1.0 - across, 3.0);
						vec3 c = mix(vec3(0.60, 0.68, 0.70), vec3(0.25, 0.32, 0.36), pow(1.0 - across, 1.6));
						float angle = dot(n, normalize(vec3(0.0, 0.86, 0.5)));
						float window = smoothstep(0.972, 0.988, angle) * (1.0 - smoothstep(0.9955, 0.999, angle) * 0.35);
						float second = smoothstep(0.985, 0.995, dot(n, normalize(vec3(0.0, -0.62, 0.78)))) * 0.35;
						float shine = (window * 0.85 + second) * (1.0 - flatEnd);
						c = mix(c, vec3(1.0), shine);
						a = max(a, shine * 0.8);
						a = mix(a, 0.2, flatEnd);
						c = mix(c, vec3(0.74, 0.81, 0.83), flatEnd);
					#endif
					gl_FragColor = vec4(c, a * vThere * uPresence);
					#include <colorspace_fragment>
				}`
		});
	}

	#lightMaterial(): ShaderMaterial {
		return new ShaderMaterial({
			transparent: true,
			depthWrite: false,
			side: DoubleSide,
			uniforms: this.#shared,
			defines: { WAVES },
			vertexShader: /* glsl */ `
				attribute vec4 aFiber;
				uniform vec3 uEye;
				uniform float uPixel;
				varying float vX, vAcross, vWide;
				varying vec2 vSpot;
				flat varying vec4 vFiber;
				flat varying float vEnd, vFace;
				void main() {
					vFiber = aFiber;
					vEnd = position.z;
					float reach = max(${(MODE * 7).toFixed(1)}, uPixel * 5.0);
					vWide = max(${MODE.toFixed(1)}, uPixel * 1.05);
					vec3 p = vec3(mix(${(-LENGTH).toFixed(1)}, 0.0, position.x), aFiber.xy);
					vec3 e = uEye - p;
					vFace = clamp(e.x / length(e), 0.0, 1.0);
					if (vEnd < 0.5) {
						vec3 side = normalize(cross(vec3(1.0, 0.0, 0.0), e));
						p += side * position.y * reach;
					} else {
						vSpot = vec2(position.x * 2.0 - 1.0, position.y) * reach;
						p = vec3(0.4, aFiber.xy + vSpot);
					}
					vX = p.x;
					vAcross = position.y * reach;
					gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
				}`,
			fragmentShader: /* glsl */ `
				varying float vX, vAcross, vWide;
				varying vec2 vSpot;
				flat varying vec4 vFiber;
				flat varying float vEnd, vFace;
				uniform float uLight, uRun, uWaves, uPresence, uPixel;
				uniform vec3 uColors[WAVES];
				float level(float n, float k) {
					return fract(sin(n * 12.9898 + k * 78.233 + abs(vFiber.z) * 4.71) * 43758.5453);
				}
				/** One wavelength: light that never goes out, and rises and falls in a pattern of its own. */
				float signal(float x, float k) {
					float u = x / (${SLOT.toFixed(1)} * (1.0 + 0.13 * k)) + k * 0.37;
					float n = floor(u), t = u - n;
					t = t * t * (3.0 - 2.0 * t);
					return 0.3 + 0.7 * smoothstep(0.2, 0.8, mix(level(n, k), level(n + 1.0, k), t));
				}
				void main() {
					float way = sign(vFiber.z);
					float run = (vEnd < 0.5 ? vX : 0.0) * way - uRun;
					float off = vEnd < 0.5 ? abs(vAcross) : length(vSpot);
					vec3 sum = vec3(0.0);
					float weight = 0.0, clear = 1.0;
					for (int i = 0; i < WAVES; i++) {
						float there = clamp(uWaves - float(i), 0.0, 1.0);
						if (there <= 0.0) break;
						float s = signal(run, float(i)) * there;
						// Where they overlap, the strongest at that place gives the color.
						float own = pow(s, 6.0);
						sum += uColors[i] * own;
						weight += own;
						clear *= 1.0 - 0.94 * s;
					}
					float r = off / vWide;
					float beam = exp(-r * r);
					// What the glass around it scatters of the light; hardly anything.
					float haze = 0.26 * exp(-off / (${(MODE * 2).toFixed(2)} + uPixel));
					float strong = 1.0 - clear;
					float a = strong * (beam + haze);
					vec3 c = sum / max(weight, 1e-4);
					// A little lighter in the middle, where it is strongest.
					c = mix(c, vec3(1.0), 0.16 * strong * exp(-r * r * 4.0));
					a *= vEnd < 0.5 ? 1.0 : vFace;
					a *= uLight * vFiber.w * uPresence;
					if (a < 0.003) discard;
					gl_FragColor = vec4(c, min(a, 1.0));
					#include <colorspace_fragment>
				}`
		});
	}

	#hide(): void {
		this.#taken = 0;
		this.#coats.visible = this.#light.visible = false;
		for (const m of this.#glass) m.visible = false;
	}

	get visible(): boolean {
		return this.#coats.visible;
	}

	get triangles(): number {
		return this.visible ? this.#triangles * this.#coats.count : 0;
	}

	/** For `Subsea.without`: this fiber is drawn here, and the others make way once it grows or is joined. */
	get taken(): number {
		return this.#taken;
	}

	update(view: View, state: FiberState): void {
		const presence = saturate(state.presence);
		// True size is a hair: from further away than a hand there is nothing to see.
		this.#scale = FACTOR ** saturate(state.magnified);
		const px = (COATING * this.#scale) / view.metresPerPixel();
		if (presence < 0.002 || px < 0.4) return this.#hide();
		const pairs = Math.min(MAX_PAIRS, Math.max(0, state.pairs));
		this.#bare = lerp(BARE, BARE_PAIRS, easeInOut(saturate((pairs - 0.4) / 1.2)));
		const alone = Math.max(smoothstep(0, 0.35, pairs), smoothstep(0, 0.3, state.magnified));
		this.#taken = presence > 0.5 ? 1 + alone : 0;
		let count = 1;
		SLOTS.forEach(({ y, way, from }, i) => {
			const there =
				i === 0 ? 1 : i === 1 ? smoothstep(0.1, 1, pairs) : smoothstep(from + 0.05, from + 0.95, pairs);
			if (there > 0.002) count = i + 1;
			const come = easeInOut(there);
			// They come from behind to lie beside the first.
			const across = y * (COATING / UM);
			const behind = -(1 - come) * (COATING / UM) * 1.6;
			this.#fibers.setXYZW(i, across * lerp(0.7, 1, come), behind, way * (i + 1), there);
			this.#solid.setX(i, there * presence);
			this.#matrix.makeTranslation(
				(BARE - this.#bare) * UM * MODEL,
				across * lerp(0.7, 1, come) * UM * MODEL,
				behind * UM * MODEL
			);
			this.#coats.setMatrixAt(i, this.#matrix);
		});
		this.#fibers.needsUpdate = this.#solid.needsUpdate = true;
		this.#coats.instanceMatrix.needsUpdate = true;
		this.#coats.count = count;

		// The end of the coating stays where the fiber in the cable ends.
		this.#origin
			.set(BARE * UM * this.#scale, 0, 0)
			.applyQuaternion(this.at.quat)
			.add(this.at.origin);
		view.place(this.#coats, this.#origin, this.at.quat, view.nearUnit, this.#scale / MODEL);
		const u = this.#shared;
		for (const mesh of [...this.#glass, this.#light]) {
			view.place(mesh, this.#origin, this.at.quat, view.nearUnit, this.#scale * UM);
			mesh.geometry.instanceCount = count;
			mesh.visible = true;
		}
		this.#coats.visible = true;
		this.#light.visible = state.light > 0.002;
		u.uEye.value
			.copy(view.position)
			.sub(this.#origin)
			.applyQuaternion(_q.copy(this.at.quat).invert())
			.divideScalar(this.#scale * UM);
		u.uPixel.value = view.metresPerPixel() / view.dpr / (this.#scale * UM);
		u.uLight.value = saturate(state.light);
		u.uRun.value = state.beat * PACE;
		u.uWaves.value = Math.min(WAVES, Math.max(0, state.wavelengths));
		u.uPresence.value = presence;
	}

	/** A point to attach a name to, in metres of the planet, as of the last update. */
	anchor(id: FiberAnchor, out: Vector3): Vector3 {
		const coat = COATING / UM / 2;
		const glass = LAYOUT.fiber.cladding / UM / 2;
		if (id === 'core') out.set(-BARE * 0.4, 0, 0);
		else if (id === 'cladding') out.set(-BARE * 0.62, glass * 0.9, 0);
		else if (id === 'coating') out.set(-this.#bare - 160, coat, 0);
		else if (id === 'partner') out.set(-BARE * 0.5, SLOTS[1]!.y * coat * 2, 0);
		else out.set(0, 0, 0);
		return out
			.multiplyScalar(this.#scale * UM)
			.applyQuaternion(this.at.quat)
			.add(this.#origin);
	}

	dispose(): void {
		this.#coats.removeFromParent();
		this.#coats.material.dispose();
		this.#coats.dispose();
		for (const mesh of [...this.#glass, this.#light]) {
			mesh.removeFromParent();
			mesh.material.dispose();
		}
		for (const g of this.#owned) g.dispose();
	}
}
const _q = new Quaternion();
