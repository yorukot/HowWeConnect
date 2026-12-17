/**
 * One optical fiber and the light in it.
 *
 * The fiber is the first of those in the cable (`Subsea.tip`), with its coating stripped from the
 * end. Its parts keep their true proportions: coating 250, glass 125, core about 12 micrometers.
 * Nothing is enlarged: the camera simply goes nearer.
 *
 * Two pictures are made of it. In the first the glass goes on, in one gentle bend, and one signal
 * runs through its core. In the second (`piece`) a short stretch stands alone: four signals arrive
 * from four directions, enter the same core at the same moment, lie over each other there, and part
 * at the other end as they came. Its partner carries light the other way, and the other pairs of the
 * cable can stand below, small and gray.
 *
 * The light is a soft glow along the axis, as wide as the light in a fiber with a single mode is,
 * which reaches a little beyond the core. It follows the bend and does not bounce from side to side.
 * The pulses, the bend and their pace are drawings (src/lib/ocean/signals.ts). The colors stand for
 * infrared light, which nobody can see.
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
	Mesh,
	type MeshStandardMaterial,
	Quaternion,
	type Scene,
	ShaderMaterial,
	type Side,
	Vector2,
	Vector3,
	Vector4
} from 'three';
import LAYOUT from '../../ocean/layout/subsea.json';
import { axisAt, brightAt, ENDS, MIDDLE, outside, PACES, PATTERNS, SIGNALS } from '../../ocean/signals';
import type { Fiber as FiberState } from '../../ocean/state';
import { DEG, easeInOut, lerp, saturate, smoothstep } from '../../world/math';
import type { Model } from '../models';
import { PALETTE } from '../palette';
import { RIBBON } from '../shaders/line';
import type { View } from '../view';
import { DISSOLVE } from './cutaway';
import { type Place, version } from './subsea';

const { coating: COATING, model: MODEL, pace: PACE, slot: SLOT, piece: PIECE } = LAYOUT.fiber;
const { bend: BEND } = LAYOUT.fiber;

const UM = 1e-6;
/** Glass without coating at the end of the fiber in the cable, in micrometers. */
const BARE = LAYOUT.fiber.bare;
/** Length of the modelled fiber. */
const LENGTH = LAYOUT.fiber.length;
const GLASS = LAYOUT.fiber.cladding / UM / 2;
const CORE = LAYOUT.fiber.core / UM / 2;
/** Radius in micrometers at which the light has faded to a third: half the published width of the
 * light, which is measured where a seventh is left, over the root of two. */
const MODE = LAYOUT.fiber.light / UM / 2 / Math.SQRT2;
/** How far the glass goes on beyond its end while it is bent, so that it leaves the picture. */
const ONWARD = 2200;
/** Where the coating goes, out of the picture, before the piece is cut. */
const ASIDE = 4200;

/** One quiet color for each signal, neighbors as different as they can be. The first is the blue of data. */
export const WAVE_COLORS = [PALETTE.data, PALETTE.accent, PALETTE.violet, '#12908a'] as const;

/** What can be named in the picture. */
export type FiberAnchor =
	| 'core'
	| 'cladding'
	| 'coating'
	| 'signals'
	| 'one'
	| 'below'
	| 'after'
	| 'pair'
	| 'pair-after'
	| 'others'
	| 'end';

/** Pairs below the large one, and how they are drawn: thickness, place and distance in micrometers. */
export const OTHERS = { pairs: 5, size: 0.085, from: -PIECE.partner - 165, step: 36, apart: 17 } as const;
const COUNT = 2 + OTHERS.pairs * 2;
/** The bracket beside the pair. */
const BRACKET = { x: 34, depth: 20, over: 8 } as const;

/** The same for every shader: the axis in its bend, and where a signal is bright. */
const COMMON = /* glsl */ `
uniform vec2 uEnds;
uniform float uBend;
uniform int uPattern[${SIGNALS}];
uniform float uSlots[${SIGNALS}];
/** Along the fiber: close together where it bends. */
float alongAt(float t) {
	float knee = max(uEnds.x, ${(-BARE - 60).toFixed(1)});
	return t < 0.04 ? mix(uEnds.x, knee, t / 0.04) : mix(knee, uEnds.y, (t - 0.04) / 0.96);
}
vec3 axisAt(float s, out vec3 ahead) {
	float curve = uBend / ${(BEND.to - BEND.from).toFixed(1)};
	float inside = clamp(s, ${BEND.from.toFixed(1)}, ${BEND.to.toFixed(1)}) - (${BEND.from.toFixed(1)});
	float turn = curve * inside;
	vec2 p = curve < 1e-9 ? vec2(inside, 0.0) : vec2(sin(turn), 1.0 - cos(turn)) / curve;
	ahead = vec3(cos(turn), sin(turn), 0.0);
	return vec3(${BEND.from.toFixed(1)} + p.x, p.y, 0.0) + ahead * (s - (${BEND.from.toFixed(1)}) - inside);
}
float slotOf(int k, float n) {
	return n < 0.0 ? 0.0 : float((uPattern[k] >> int(mod(n, 16.0))) & 1);
}
/** A signal at a distance behind the front of its light: a clear front, and a short tail. */
float brightAt(int k, float behind) {
	float n = floor(behind / uSlots[k]), into = behind - n * uSlots[k];
	float a = slotOf(k, n);
	a *= max(smoothstep(0.0, 3.0, into), slotOf(k, n - 1.0));
	return a * max(1.0 - smoothstep(uSlots[k] - 14.0, uSlots[k], into), slotOf(k, n + 1.0));
}`;

export class FiberLight {
	/** Where the fiber comes out of the cable: end of its coating, x along it. Set by the stage. */
	readonly at: Place = { origin: new Vector3(), quat: new Quaternion() };
	readonly #coat: Mesh<BufferGeometry, MeshStandardMaterial>;
	readonly #solid = { value: 1 };
	readonly #glass: Mesh<InstancedBufferGeometry, ShaderMaterial>[] = [];
	readonly #light: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #rays: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #guides: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #lamps: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	/** For every fiber: place across in micrometers, its number with the sign of its direction, how
	 * much of it is there. */
	readonly #fibers = new InstancedBufferAttribute(new Float32Array(COUNT * 4), 4).setUsage(DynamicDrawUsage);
	readonly #sizes = new InstancedBufferAttribute(new Float32Array(COUNT), 1);
	readonly #viewport = new Vector2(1, 1);
	readonly #shared = {
		uEye: { value: new Vector3() },
		uPixel: { value: 1 },
		uDpr: { value: 1 },
		uViewport: { value: this.#viewport },
		/** Light of the single signal, and of the four. */
		uOne: { value: 0 },
		uFour: { value: 0 },
		uRun: { value: 0 },
		/** How far the four have come since they set out, and how much there is of the ways beside the piece. */
		uFront: { value: 0 },
		uWays: { value: 0 },
		uPresence: { value: 1 },
		uEnds: { value: new Vector2(-LENGTH, 0) },
		uBend: { value: 0 },
		uPattern: { value: PATTERNS },
		uSlots: { value: PACES.map((p) => p * SLOT) },
		uColors: { value: WAVE_COLORS.map((c) => new Color(c)) },
		uInk: { value: new Color(PALETTE.ink) },
		/** The mark in the middle, the bracket of the pair with its arrows, the one of the others. */
		uGuides: { value: new Vector3() },
		uLit: { value: new Vector4() }
	};
	readonly #owned: BufferGeometry[] = [];
	readonly #origin = new Vector3();
	#bend = 0;
	#bare = BARE;
	#pairs = 0;
	#perPixel = 1;
	#triangles = 0;
	#taken = 0;

	constructor(scene: Scene, model: Model, options: { triangles: number }) {
		const tier = options.triangles > 500_000 ? 0 : options.triangles > 200_000 ? 1 : 2;
		const coat = version(model, 'magnified-coating', ['', '-mid', '-low'][tier]!);
		const material = (coat.material as MeshStandardMaterial).clone();
		material.vertexColors = true;
		material.color.multiply(new Color(LAYOUT.fibers.tints[0]!));
		material.onBeforeCompile = (shader) => {
			shader.uniforms.uSolid = this.#solid;
			shader.fragmentShader = shader.fragmentShader
				.replace('#include <common>', `#include <common>\nuniform float uSolid;\n${DISSOLVE}`)
				.replace(
					'#include <clipping_planes_fragment>',
					'#include <clipping_planes_fragment>\nif (dissolved(uSolid)) discard;'
				);
		};
		material.customProgramCacheKey = () => 'fiber-coat';
		this.#coat = new Mesh(coat.geometry, material);
		this.#coat.frustumCulled = false;
		scene.add(this.#coat);

		const [rings, sides] = (
			[
				[72, 40],
				[48, 28],
				[36, 18]
			] as const
		)[tier]!;
		const tube = this.#tube(rings, sides);
		const inner = this.#tube(rings, 12);
		const add = (g: InstancedBufferGeometry, m: ShaderMaterial, order: number) => {
			const mesh = new Mesh(g, m);
			mesh.renderOrder = order;
			mesh.frustumCulled = false;
			scene.add(mesh);
			return mesh;
		};
		this.#glass.push(add(tube, this.#glassMaterial(BackSide, GLASS, false), 3));
		this.#glass.push(add(inner, this.#glassMaterial(FrontSide, CORE, true), 4));
		this.#light = add(this.#ribbon(rings), this.#lightMaterial(), 5);
		this.#rays = add(this.#ways(), this.#rayMaterial(), 5);
		this.#glass.push(add(tube, this.#glassMaterial(FrontSide, GLASS, false), 6));
		this.#guides = add(this.#lines(), this.#lineMaterial(), 7);
		this.#lamps = add(this.#dots(), this.#dotMaterial(), 8);
		this.#triangles = (2 * rings + 2) * (2 * sides + 12);
		this.#hide();
	}

	#geometry(position: number[], index: number[], own: Record<string, [number[], number]> = {}) {
		const g = new InstancedBufferGeometry();
		g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
		g.setIndex(index);
		for (const [name, [values, size]] of Object.entries(own)) {
			g.setAttribute(name, new InstancedBufferAttribute(new Float32Array(values), size));
			g.instanceCount = values.length / size;
		}
		this.#owned.push(g);
		return g;
	}

	/** A round rod with both of its ends: place along it from 0 to 1, cosine and sine around it; for the
	 * ends, 2 and 3 are added to the place, and the middle has neither cosine nor sine. */
	#tube(rings: number, sides: number): InstancedBufferGeometry {
		const p: number[] = [];
		const index: number[] = [];
		for (let i = 0; i <= rings; i++)
			for (let k = 0; k <= sides; k++) {
				const a = (2 * Math.PI * k) / sides;
				p.push(i / rings, Math.cos(a), Math.sin(a));
				if (i < rings && k < sides) {
					const n = i * (sides + 1) + k;
					index.push(n, n + 1, n + sides + 1, n + 1, n + sides + 2, n + sides + 1);
				}
			}
		for (const end of [2, 3]) {
			const middle = p.length / 3;
			p.push(end, 0, 0);
			for (let k = 0; k <= sides; k++) {
				const a = (2 * Math.PI * k) / sides;
				p.push(end, Math.cos(a), Math.sin(a));
				if (k < sides)
					index.push(
						...(end === 3
							? [middle, middle + k + 1, middle + k + 2]
							: [middle, middle + k + 2, middle + k + 1])
					);
			}
		}
		const g = this.#geometry(p, index);
		g.setAttribute('aFiber', this.#fibers);
		g.setAttribute('aSize', this.#sizes);
		return g;
	}

	/** A strip along every axis that turns towards the eye, and a spot on its end. */
	#ribbon(rings: number): InstancedBufferGeometry {
		const p: number[] = [];
		const index: number[] = [];
		for (let i = 0; i <= rings; i++) {
			p.push(i / rings, -1, 0, i / rings, 1, 0);
			if (i < rings) index.push(2 * i, 2 * i + 2, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 1);
		}
		const n = p.length / 3;
		p.push(-1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1);
		index.push(n, n + 1, n + 2, n, n + 2, n + 3);
		const g = this.#geometry(p, index);
		g.setAttribute('aFiber', this.#fibers);
		g.setAttribute('aSize', this.#sizes);
		return g;
	}

	/** The ways of the signals into the piece and out of it. */
	#ways(): InstancedBufferGeometry {
		const way: number[] = [];
		const which: number[] = [];
		for (let k = 0; k < SIGNALS; k++) {
			const { x, y } = outside(k);
			way.push(x, y, ENDS[0], 0, ENDS[1], 0, ENDS[0] + ENDS[1] - x, y);
			which.push(k, 0, k, 1);
		}
		return this.#geometry([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], [0, 1, 2, 0, 2, 3], {
			aWay: [way, 4],
			aWhich: [which, 2]
		});
	}

	/** Thin lines of the drawing: the mark in the middle of the piece, brackets and arrows. */
	#lines(): InstancedBufferGeometry {
		const ends: number[] = [];
		const group: number[] = [];
		const path = (g: number, ...points: (readonly [number, number])[]) => {
			for (let i = 1; i < points.length; i++) {
				ends.push(...points[i - 1]!, ...points[i]!);
				group.push(g);
			}
		};
		path(0, [MIDDLE, -GLASS - 26], [MIDDLE, GLASS + 30]);
		const bracket = (g: number, top: number, bottom: number) => {
			const { x, depth } = BRACKET;
			path(g, [x, top], [x + depth, top], [x + depth, bottom], [x, bottom]);
		};
		bracket(1, GLASS + BRACKET.over, -PIECE.partner - GLASS - BRACKET.over);
		const arrow = (y: number, from: number, to: number) => {
			const head = 13 * Math.sign(to - from);
			path(1, [from, y], [to, y]);
			path(1, [to - head, y + 8], [to, y], [to - head, y - 8]);
		};
		arrow(GLASS + 34, MIDDLE - 80, MIDDLE + 80);
		arrow(-PIECE.partner - GLASS - 34, MIDDLE + 80, MIDDLE - 80);
		bracket(2, OTHERS.from + 10, OTHERS.from - (OTHERS.pairs - 1) * OTHERS.step - OTHERS.apart - 10);
		return this.#geometry([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], [0, 1, 2, 0, 2, 3], {
			aLine: [ends, 4],
			aGroup: [group, 1]
		});
	}

	/** Four small lamps on the mark, one for each signal that passes it. */
	#dots(): InstancedBufferGeometry {
		const at = Array.from({ length: SIGNALS }, (_, k) => [MIDDLE + (k - 1.5) * 24, GLASS + 46, k]).flat();
		return this.#geometry([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], [0, 1, 2, 0, 2, 3], { aDot: [at, 3] });
	}

	#shader(vertexShader: string, fragmentShader: string, more: Partial<ShaderMaterial> = {}): ShaderMaterial {
		return new ShaderMaterial({
			transparent: true,
			depthWrite: false,
			side: DoubleSide,
			...more,
			uniforms: this.#shared,
			vertexShader: COMMON + vertexShader,
			fragmentShader: COMMON + fragmentShader
		});
	}

	#glassMaterial(side: Side, radius: number, core: boolean): ShaderMaterial {
		return this.#shader(
			/* glsl */ `
				attribute vec4 aFiber;
				attribute float aSize;
				varying vec3 vAround, vEye;
				varying float vThere, vFlat, vSmall;
				uniform vec3 uEye;
				void main() {
					bool end = position.x > 1.5;
					float s = end ? (position.x > 2.5 ? uEnds.y : uEnds.x) : alongAt(position.x);
					vec3 ahead, p = axisAt(s, ahead);
					vec3 up = vec3(-ahead.y, ahead.x, 0.0);
					p += (up * position.y + vec3(0.0, 0.0, position.z)) * ${radius.toFixed(2)} * aSize;
					p.yz += aFiber.xy;
					vec3 e = uEye - p;
					// Along the fiber, up and to the side of it.
					vEye = vec3(dot(e, ahead), dot(e, up), e.z);
					vAround = vec3(0.0, position.yz);
					vFlat = end ? 1.0 : 0.0;
					vThere = aFiber.w;
					vSmall = step(aSize, 0.5);
					gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
				}`,
			/* glsl */ `
				varying vec3 vAround, vEye;
				varying float vThere, vFlat, vSmall;
				uniform float uPresence;
				void main() {
					vec3 n = normalize(vAround + 1e-5);
					// The share of a round rod that is seen edge on.
					float across = abs(dot(n, normalize(vec3(0.0, vEye.yz) + 1e-5)));
					float rim = pow(1.0 - across, 2.4);
					float flatEnd = step(0.5, vFlat), edge = smoothstep(0.86, 1.0, length(vAround));
					#if CORE
						float a = mix(0.07 + 0.2 * rim, 0.3, flatEnd);
						vec3 c = vec3(0.30, 0.38, 0.43);
					#elif BACK
						float a = mix(0.05 + 0.24 * rim, 0.06 + 0.4 * edge, flatEnd);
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
						a = mix(a, 0.16 + 0.5 * edge, flatEnd);
						c = mix(c, mix(vec3(0.74, 0.81, 0.83), vec3(0.35, 0.42, 0.46), edge), flatEnd);
					#endif
					a = mix(a, 0.2 + 0.2 * rim, vSmall);
					gl_FragColor = vec4(c, a * vThere * uPresence);
					#include <colorspace_fragment>
				}`,
			{ side, defines: { CORE: core ? 1 : 0, BACK: side === BackSide ? 1 : 0 } }
		);
	}

	#lightMaterial(): ShaderMaterial {
		return this.#shader(
			/* glsl */ `
				attribute vec4 aFiber;
				attribute float aSize;
				uniform vec3 uEye;
				uniform float uPixel;
				varying float vS, vWide, vSmall;
				varying vec2 vOff;
				flat varying vec4 vFiber;
				flat varying float vEnd, vFace;
				void main() {
					vFiber = aFiber;
					vEnd = position.z;
					vSmall = step(aSize, 0.5);
					vWide = mix(max(${MODE.toFixed(2)}, uPixel * 1.05), uPixel * 0.9, vSmall);
					float reach = max(vWide * 4.5, uPixel * 5.0);
					vS = vEnd < 0.5 ? alongAt(position.x) : uEnds.y;
					vec3 ahead, p = axisAt(vS, ahead);
					p.yz += aFiber.xy;
					vec3 e = uEye - p;
					vFace = clamp(dot(e, ahead) / length(e), 0.0, 1.0);
					if (vEnd < 0.5) {
						vOff = vec2(position.y * reach, 0.0);
						p += normalize(cross(ahead, e)) * vOff.x;
					} else {
						vOff = position.xy * reach;
						p += vec3(-ahead.y, ahead.x, 0.0) * vOff.x + vec3(0.0, 0.0, vOff.y) + ahead * 0.4;
					}
					gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
				}`,
			/* glsl */ `
				varying float vS, vWide, vSmall;
				varying vec2 vOff;
				flat varying vec4 vFiber;
				flat varying float vEnd, vFace;
				uniform float uOne, uFour, uRun, uFront, uPresence, uPixel;
				uniform vec3 uColors[${SIGNALS}];
				void main() {
					// How strong the light is here, and its color.
					float strong = 0.0;
					vec3 c = uColors[0];
					if (uOne > 0.0) strong = brightAt(0, uRun + 64000.0 - vS) * uOne;
					if (uFour > 0.0) {
						// Alone it comes in from its ways; the others have been running for long.
						float behind = vFiber.z > 1.5 || vFiber.z < 0.0
							? uFront + 64000.0 + 90.0 * vFiber.z - (vFiber.z > 0.0 ? vS - uEnds.x : uEnds.y - vS)
							: uFront - ${PIECE.way.toFixed(1)} - (vS - uEnds.x);
						vec3 sum = vec3(0.0);
						float count = 0.0;
						for (int k = 0; k < ${SIGNALS}; k++) {
							float b = brightAt(k, behind);
							sum += uColors[k] * b;
							count += b;
						}
						vec3 mixed = sum / max(count, 1e-4);
						// Over each other they make one pale line.
						mixed = mix(mixed, vec3(1.0), 0.2 * clamp(count - 1.0, 0.0, 3.0));
						float four = clamp(count, 0.0, 1.0) * uFour;
						c = mix(c, mixed, step(strong, four));
						strong = max(strong, four);
					}
					c = mix(c, vec3(0.45, 0.48, 0.50), vSmall);
					float r = length(vOff) / vWide;
					float beam = exp(-r * r);
					// What the glass around it scatters of the light; hardly anything.
					float haze = 0.09 * exp(-length(vOff) / (vWide * 2.0 + uPixel)) * (1.0 - vSmall);
					float a = strong * (beam + haze) * mix(1.0, 0.75, vSmall);
					// A little lighter in the middle, where it is strongest.
					c = mix(c, vec3(1.0), 0.14 * strong * exp(-r * r * 4.0));
					a *= vEnd < 0.5 ? 1.0 : vFace;
					a *= vFiber.w * uPresence;
					if (a < 0.003) discard;
					gl_FragColor = vec4(c, min(a, 1.0));
					#include <colorspace_fragment>
				}`
		);
	}

	#rayMaterial(): ShaderMaterial {
		return this.#shader(
			/* glsl */ `
				attribute vec4 aWay;
				attribute vec2 aWhich;
				uniform vec3 uEye;
				uniform float uPixel;
				varying float vAlong, vOff, vWide;
				flat varying vec2 vWhich;
				void main() {
					vWhich = aWhich;
					vWide = max(${(MODE * 0.8).toFixed(2)}, uPixel * 1.05);
					vec3 p = vec3(mix(aWay.xy, aWay.zw, position.x), 0.0);
					vec3 ahead = normalize(vec3(aWay.zw - aWay.xy, 0.0));
					vOff = position.y * max(vWide * 4.0, uPixel * 5.0);
					p += normalize(cross(ahead, uEye - p)) * vOff;
					vAlong = position.x * ${PIECE.way.toFixed(1)};
					gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
				}`,
			/* glsl */ `
				varying float vAlong, vOff, vWide;
				flat varying vec2 vWhich;
				uniform float uFour, uFront, uWays, uPresence, uPixel;
				uniform vec3 uColors[${SIGNALS}];
				void main() {
					float behind = uFront - vAlong - vWhich.y * ${(PIECE.way + PIECE.length).toFixed(1)};
					int k = int(vWhich.x + 0.5);
					float r = vOff / vWide;
					float a = brightAt(k, behind) * uFour * (exp(-r * r) + 0.16 * exp(-abs(vOff) / (vWide * 2.0 + uPixel)));
					// The way itself, so that it can be seen where each of them comes from.
					a = max(a, 0.3 * (1.0 - smoothstep(0.4, 1.3, abs(vOff) / uPixel)));
					// They come out of the paper and go into it.
					float outer = vWhich.y < 0.5 ? vAlong : ${PIECE.way.toFixed(1)} - vAlong;
					a *= smoothstep(0.0, 46.0, outer) * uWays * uPresence;
					if (a < 0.003) discard;
					gl_FragColor = vec4(uColors[k], min(a, 1.0));
					#include <colorspace_fragment>
				}`
		);
	}

	#lineMaterial(): ShaderMaterial {
		return this.#shader(
			/* glsl */ `
				attribute vec4 aLine;
				attribute float aGroup;
				uniform vec3 uGuides;
				uniform float uDpr;
				varying float vEdge, vThere;
				${RIBBON}
				void main() {
					vec4 a = projectionMatrix * modelViewMatrix * vec4(aLine.xy, 0.0, 1.0);
					vec4 b = projectionMatrix * modelViewMatrix * vec4(aLine.zw, 0.0, 1.0);
					vThere = aGroup < 0.5 ? uGuides.x : aGroup < 1.5 ? uGuides.y : uGuides.z;
					gl_Position = ribbon(a, b, position.x, position.y, 1.2 * uDpr, vEdge);
				}`,
			/* glsl */ `
				uniform vec3 uInk;
				uniform float uPresence, uDpr;
				varying float vEdge, vThere;
				${RIBBON.slice(RIBBON.indexOf('float coverage'))}
				void main() {
					gl_FragColor = vec4(uInk, coverage(vEdge, 1.2 * uDpr) * vThere * uPresence * 0.7);
					#include <colorspace_fragment>
				}`,
			{ depthTest: false }
		);
	}

	#dotMaterial(): ShaderMaterial {
		return this.#shader(
			/* glsl */ `
				attribute vec3 aDot;
				uniform float uDpr;
				uniform vec2 uViewport;
				varying vec2 vAt;
				flat varying int vK;
				void main() {
					vAt = position.xy * 6.0;
					vK = int(aDot.z + 0.5);
					gl_Position = projectionMatrix * modelViewMatrix * vec4(aDot.xy, 0.0, 1.0);
					gl_Position.xy += vAt * 2.0 * uDpr / uViewport * gl_Position.w;
				}`,
			/* glsl */ `
				varying vec2 vAt;
				flat varying int vK;
				uniform vec3 uGuides, uInk, uColors[${SIGNALS}];
				uniform vec4 uLit;
				uniform float uPresence;
				void main() {
					float r = length(vAt), lit = uLit[vK];
					float disc = 1.0 - smoothstep(4.0, 5.0, r);
					float ring = disc * smoothstep(2.8, 3.8, r);
					float a = max(disc * lit, ring * 0.45);
					if (a < 0.003) discard;
					gl_FragColor = vec4(mix(uInk, uColors[vK], lit), a * uGuides.x * uPresence);
					#include <colorspace_fragment>
				}`,
			{ depthTest: false }
		);
	}

	get #parts(): Mesh<InstancedBufferGeometry, ShaderMaterial>[] {
		return [...this.#glass, this.#light, this.#rays, this.#guides, this.#lamps];
	}

	#hide(): void {
		this.#taken = 0;
		this.#coat.visible = false;
		for (const m of this.#parts) m.visible = false;
	}

	get visible(): boolean {
		return this.#light.visible || this.#glass[0]!.visible;
	}

	get triangles(): number {
		return this.visible ? this.#triangles * this.#glass[0]!.geometry.instanceCount : 0;
	}

	/** For `Subsea.without`: this fiber is drawn here. */
	get taken(): number {
		return this.#taken;
	}

	update(view: View, state: FiberState): void {
		const presence = saturate(state.presence);
		// True size is a hair: from further away than a hand there is nothing to see.
		const px = COATING / view.metresPerPixel();
		if (presence < 0.002 || px < 0.4) return this.#hide();
		this.#taken = presence > 0.5 ? 1 : 0;
		this.#bend = saturate(state.bend);
		this.#pairs = Math.min(2, Math.max(0, state.pairs));
		const piece = saturate(state.piece);
		// First the coating goes out of the picture along the glass, then the glass comes in with its end.
		this.#bare = lerp(BARE, ASIDE, easeInOut(saturate(piece / 0.55)));
		const cut = easeInOut(saturate((piece - 0.45) / 0.45));
		const there = smoothstep(0.85, 1, piece);

		const partner = easeInOut(saturate(this.#pairs));
		this.#fibers.setXYZW(0, 0, 0, 1, 1);
		this.#sizes.setX(0, 1);
		// It comes from behind to lie beside the first.
		this.#fibers.setXYZW(1, -PIECE.partner * lerp(0.6, 1, partner), -160 * (1 - partner), -1, partner);
		this.#sizes.setX(1, 1);
		for (let i = 0; i < OTHERS.pairs * 2; i++) {
			const pair = i >> 1;
			const come = smoothstep(1 + pair * 0.12, 1.4 + pair * 0.12, this.#pairs);
			const y = OTHERS.from - pair * OTHERS.step - (i % 2) * OTHERS.apart;
			this.#fibers.setXYZW(i + 2, y, 0, (i % 2 ? -1 : 1) * (i + 3), come);
			this.#sizes.setX(i + 2, OTHERS.size);
		}
		this.#fibers.needsUpdate = this.#sizes.needsUpdate = true;
		const count = this.#pairs > 1.002 ? COUNT : this.#pairs > 0.002 ? 2 : 1;

		// The end of the coating stays where the fiber in the cable ends.
		this.#origin
			.set(BARE * UM, 0, 0)
			.applyQuaternion(this.at.quat)
			.add(this.at.origin);
		_p.set((BARE - this.#bare) * UM, 0, 0)
			.applyQuaternion(this.at.quat)
			.add(this.#origin);
		view.place(this.#coat, _p, this.at.quat, view.nearUnit, 1 / MODEL);
		this.#solid.value = presence * (1 - smoothstep(0.5, 0.6, piece));
		this.#coat.visible = this.#solid.value > 0.002;
		for (const mesh of this.#parts) {
			view.place(mesh, this.#origin, this.at.quat, view.nearUnit, UM);
			mesh.visible = true;
		}
		for (const mesh of [...this.#glass, this.#light]) mesh.geometry.instanceCount = count;

		const u = this.#shared;
		u.uEye.value
			.copy(view.position)
			.sub(this.#origin)
			.applyQuaternion(_q.copy(this.at.quat).invert())
			.divideScalar(UM);
		this.#perPixel = view.metresPerPixel() / UM;
		u.uPixel.value = this.#perPixel / view.dpr;
		u.uDpr.value = view.dpr;
		this.#viewport.set(view.width * view.dpr, view.height * view.dpr);
		u.uEnds.value.set(cut > 0 ? -lerp(ASIDE, PIECE.length, cut) : -LENGTH, ONWARD * this.#bend);
		u.uBend.value = BEND.turn * DEG * this.#bend;
		u.uRun.value = state.beat * PACE;
		u.uFront.value = state.sent * PACE;
		const light = saturate(state.light);
		u.uOne.value = light * (1 - smoothstep(0.05, 0.45, piece));
		u.uFour.value = light * there;
		u.uPresence.value = presence;
		u.uWays.value = there * (1 - smoothstep(0, 0.5, this.#pairs));
		u.uGuides.value.set(u.uWays.value, smoothstep(0.75, 1, this.#pairs), smoothstep(1.6, 2, this.#pairs));
		this.#light.visible = light > 0.002;
		this.#rays.visible = this.#lamps.visible = u.uWays.value > 0.002;
		this.#guides.visible = u.uWays.value + u.uGuides.value.y > 0.002;
		const passed = u.uFront.value - PIECE.way - PIECE.length / 2;
		const lit = [0, 1, 2, 3].map((k) => [-6, -2, 2, 6].filter((d) => brightAt(k, passed + d)).length / 4);
		u.uLit.value.fromArray(lit).multiplyScalar(light);
	}

	/** A point to attach a name to, in metres of the planet, as of the last update. */
	anchor(id: FiberAnchor, out: Vector3): Vector3 {
		const on = (s: number, off: number) => {
			const { x, y, turn } = axisAt(s, this.#bend);
			return out.set(x - Math.sin(turn) * off, y + Math.cos(turn) * off, 0);
		};
		const side = BRACKET.x + BRACKET.depth;
		if (id === 'core') on(-340, 0);
		else if (id === 'cladding') on(-520, GLASS);
		// On the upper rim, a little before the end of the coating, however large it is in the picture.
		else if (id === 'coating') on(-this.#bare - Math.min(220, 34 * this.#perPixel), COATING / UM / 2);
		else if (id === 'signals') on(0, 0).set(outside(0).x + 60, outside(0).y * 0.7, 0);
		else if (id === 'one') out.set(ENDS[0] * 0.2, GLASS, 0);
		else if (id === 'below') out.set(MIDDLE, -GLASS - 125, 0);
		else if (id === 'after') out.set(ENDS[1] + PIECE.way + 24, 0, 0);
		// On tall windows the light runs down the page, and names stand below.
		else if (id === 'pair-after') out.set(side + 44, -PIECE.partner / 2, 0);
		else if (id === 'pair') out.set(side, -PIECE.partner / 2, 0);
		else if (id === 'others')
			out.set(side, OTHERS.from - ((OTHERS.pairs - 1) * OTHERS.step + OTHERS.apart) / 2, 0);
		else out.set(0, 0, 0);
		return out.multiplyScalar(UM).applyQuaternion(this.at.quat).add(this.#origin);
	}

	dispose(): void {
		this.#coat.removeFromParent();
		this.#coat.material.dispose();
		for (const mesh of this.#parts) {
			mesh.removeFromParent();
			mesh.material.dispose();
		}
		for (const g of this.#owned) g.dispose();
	}
}
const _p = new Vector3();
const _q = new Quaternion();
