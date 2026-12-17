/**
 * Lines in space that keep their width on the screen: cables with the signal on them, ways to
 * satellites, orbits.
 *
 * They reach from a plug a few centimetres away to a satellite 36,000 km above it. No single
 * precision number holds both, so all ends are worked out for every frame in double precision,
 * relative to the camera, and handed over as one list of segments. A pulse is a piece of its
 * line of its own, cut where its head and its tail are; the shader never sees a distance that
 * is much longer than the pulse.
 *
 * The list is drawn twice: what can be seen, and, fainter, what a model stands in front of.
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
import { EARTH_RADIUS } from '../../physics/facts';
import { DEG } from '../../world/math';
import { FOV_DEG } from '../../world/pose';
import { color } from '../palette';
import { RIBBON } from '../shaders/line';
import { PAPER, paperUniforms, setPaper } from '../shaders/paper';
import type { View } from '../view';

/** A camera below 3 km is close to the ground, in the units of `uAbove`; metres that count as near to it. */
const LOW = 6000 / EARTH_RADIUS;
const AMONG = 100_000;
/** Where the Earth hides something: for shaders that know the way from the camera in Earth radii. */
export const BEHIND_EARTH = /* glsl */ `
uniform vec3 uCam;
uniform float uAbove;
/** 1 where a point can be seen, 0 behind the Earth; v leads from the camera to it. */
float beforeEarth(vec3 v) {
	float a = dot(v, v), b = dot(uCam, v);
	if (b >= 0.0) return 1.0;
	// From close to the ground, what is near stands among models, which hide it themselves, and
	// single precision would not be enough for it. What is far can still be below the horizon.
	if (uAbove < ${LOW.toExponential(3)} && a < ${(AMONG / EARTH_RADIUS) ** 2}) return 1.0;
	// How far above the ground the line of sight passes, in Earth radii.
	float lowest = uAbove - b * b / a;
	float soft = max(fwidth(lowest), 1e-9);
	float clear = clamp(lowest / soft + 0.5, 0.0, 1.0);
	// The point may still stand in front of the ground that is hit.
	float disc = max(b * b - a * uAbove, 0.0);
	return max(clear, step(a, -b - sqrt(disc)));
}
`;

/**
 * For `uAbove`: how far the camera is out, as |camera|² − 1 in Earth radii. The ground is taken a
 * little lower than it is, so that a line on it can be seen.
 */
export function aboveGround(view: View): number {
	const r = view.position.length() / EARTH_RADIUS;
	return (r - 1) * (r + 1) + (2 * (3 + 0.002 * Math.min(view.altitude, 4e6))) / EARTH_RADIUS;
}

export interface Stroke {
	/** Half of the width in CSS pixels. */
	half: number;
	/** 0 blue, 1 ink. */
	ink: number;
	alpha: number;
	/** Alpha at the other end. */
	toAlpha: number;
	/** Pixels by which the line stands beside its place. */
	aside: number;
	/** Strength where something stands in front of it: 0 hidden. */
	through: number;
	/** Length of the strokes of a broken line in metres, 0 for a whole one. */
	dash: number;
	/** The same in pixels, for straight lines that reach far away from the camera. */
	dots: number;
	/** 1 for a pulse, whose `run` goes from 0 at its head to 1 at the end of its tail. */
	pulse: number;
	/** Radius of the cable that it lies on, in metres. */
	radius: number;
}
export const stroke = (s: Partial<Stroke> = {}): Stroke => {
	const alpha = s.alpha ?? 1;
	return {
		half: 1,
		ink: 0,
		alpha,
		toAlpha: s.toAlpha ?? alpha,
		aside: 0,
		through: 0,
		dash: 0,
		dots: 0,
		pulse: 0,
		radius: 0,
		...s
	};
};

export class Ribbons {
	readonly #meshes: readonly Mesh<InstancedBufferGeometry, ShaderMaterial>[];
	readonly #geometry = new InstancedBufferGeometry();
	readonly #a: InstancedBufferAttribute;
	readonly #b: InstancedBufferAttribute;
	readonly #run: InstancedBufferAttribute;
	readonly #tone: InstancedBufferAttribute;
	readonly #uniforms = {
		uViewport: { value: new Vector2(1, 1) },
		uFocal: { value: 1 },
		uUnit: { value: 1 },
		uDpr: { value: 1 },
		uBlue: { value: color('data') },
		uInk: { value: color('steel') },
		...paperUniforms(),
		uCam: { value: new Vector3() },
		uAbove: { value: 1 },
		uRadii: { value: 1 }
	};
	readonly #most: number;
	readonly #eye = new Vector3();
	#unit = 1;
	#count = 0;

	constructor(parent: Object3D, most: number) {
		this.#most = most;
		const list = (size: number) =>
			new InstancedBufferAttribute(new Float32Array(most * size), size).setUsage(
				DynamicDrawUsage
			) as InstancedBufferAttribute;
		this.#a = list(4);
		this.#b = list(4);
		this.#run = list(4);
		this.#tone = list(4);
		const g = this.#geometry;
		g.setAttribute(
			'position',
			new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)
		);
		g.setIndex([0, 1, 2, 0, 2, 3]);
		g.setAttribute('aA', this.#a);
		g.setAttribute('aB', this.#b);
		g.setAttribute('aRun', this.#run);
		g.setAttribute('aTone', this.#tone);
		this.#meshes = [true, false].map((hidden) => {
			const mesh = new Mesh(g, this.#material(hidden));
			mesh.frustumCulled = false;
			mesh.visible = false;
			mesh.renderOrder = hidden ? 60 : 61;
			parent.add(mesh);
			return mesh;
		});
	}

	#material(hidden: boolean): ShaderMaterial {
		return new ShaderMaterial({
			transparent: true,
			depthWrite: false,
			depthFunc: hidden ? GreaterDepth : LessEqualDepth,
			defines: { HIDDEN: hidden ? 1 : 0 },
			uniforms: this.#uniforms,
			vertexShader: /* glsl */ `
				attribute vec4 aA, aB, aRun, aTone;
				uniform float uFocal, uUnit, uDpr, uRadii;
				varying float vEdge, vRun, vHalf, vAlpha;
				varying vec3 vFrom, vPlace;
				flat varying vec4 vKind, vLine;
				${RIBBON}
				void main() {
					vec3 a = (viewMatrix * vec4(aA.xyz, 1.0)).xyz;
					vec3 b = (viewMatrix * vec4(aB.xyz, 1.0)).xyz;
					vec2 run = aRun.xy;
					vec3 fromA = aA.xyz, fromB = aB.xyz;
					// What lies behind the camera is cut off here, so that distances stay right.
					float near = -0.02;
					if (a.z > near && b.z > near) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
					if (a.z > near) {
						float k = (near - a.z) / (b.z - a.z);
						a = mix(a, b, k); fromA = mix(fromA, fromB, k); run.x = mix(run.x, run.y, k);
					} else if (b.z > near) {
						float k = (near - b.z) / (a.z - b.z);
						b = mix(b, a, k); fromB = mix(fromB, fromA, k); run.y = mix(run.y, run.x, k);
					}
					float end = position.x;
					// On the side of the cable that faces the camera, and clear of its facets.
					float radius = aA.w;
					vec3 along = normalize(b - a + 1e-12);
					vec3 lift = -a - along * dot(-a, along);
					lift = normalize(lift + 1e-9) * radius * 1.1;
					vec4 pa = projectionMatrix * vec4(a + lift, 1.0);
					vec4 pb = projectionMatrix * vec4(b + lift, 1.0);
					float depth = max(mix(pa.w, pb.w, end), 1e-5);
					// aTone.z: half width, and a hundred times as much for ink; aTone.w: aside.
					float ink = step(50.0, aTone.z);
					vHalf = max((aTone.z - 100.0 * ink) * uDpr, radius * uFocal / depth * 0.72);
					vRun = mix(run.x, run.y, end);
					vAlpha = mix(aTone.x, aTone.y, end);
					vPlace = vec3(0.0);
					vFrom = mix(fromA, fromB, end) * uRadii;
					// Which kind: a pulse, the strokes, how much is seen through models, ink.
					vKind = vec4(step(0.5, aRun.w), aRun.z, aB.w, ink);
					// Strokes that are as long everywhere on the screen are counted from the first end.
					vec2 first = pa.xy / pa.w * uViewport * 0.5;
					vLine = vec4(first, normalize(pb.xy / pb.w * uViewport * 0.5 - first + 1e-6));
					// Room for the soft edge, without which a line that lies flat falls into pieces.
					float room = vHalf * (vKind.x > 0.5 ? 2.4 : 1.0) + (vKind.x > 0.5 ? 2.5 : 1.0) * uDpr;
					// It counts in half pixels.
					gl_Position = ribbon(pa, pb, end, position.y, 2.0 * room, vEdge);
					vEdge *= 0.5;
					if (aTone.w != 0.0) {
						vec2 dir = normalize(pb.xy / pb.w * uViewport - pa.xy / pa.w * uViewport + 1e-6);
						gl_Position.xy += vec2(-dir.y, dir.x) * aTone.w * 2.0 * uDpr / uViewport * gl_Position.w;
					}
					// A little closer in the depth buffer than the cable, or its facets would cut pieces
					// out of the light on it. What is further than the layer reaches is still drawn.
					float closer = gl_Position.w - min(gl_Position.w * 0.004, 0.25 / uUnit) - radius;
					gl_Position.z = (projectionMatrix[3][2] / max(closer, 1e-5) - projectionMatrix[2][2]) * gl_Position.w;
					gl_Position.z = min(gl_Position.z, 0.999999 * gl_Position.w);
				}`,
			fragmentShader: /* glsl */ `
				varying float vEdge, vRun, vHalf, vAlpha;
				varying vec3 vFrom;
				flat varying vec4 vKind, vLine;
				varying vec3 vPlace;
				uniform vec3 uBlue, uInk;
				uniform vec2 uViewport;
				uniform float uDpr;
				${PAPER}
				${BEHIND_EARTH}
				float strip(float halfWidth) {
					// What is thinner than a pixel gets fainter, not narrower.
					float wide = max(halfWidth, 0.5 * uDpr);
					return clamp((wide - abs(vEdge)) / uDpr + 0.5, 0.0, 1.0) * halfWidth / wide;
				}
				void main() {
					float alpha;
					vec3 c = mix(uBlue, uInk, vKind.w);
					if (vKind.x > 0.5) {
						// 0 at the head, 1 at the end of the tail; a short rise in front of the head.
						float x = vRun;
						float rise = smoothstep(-0.07, 0.0, x);
						float fade = clamp(1.0 - x, 0.0, 1.0);
						float lit = rise * fade * sqrt(fade);
						float core = (x - 0.063) / 0.12;
						core = rise * exp(-core * core);
						// Never thinner than two and a half pixels, and round at the head.
						float wide = max(vHalf * mix(0.4, 1.0, lit), 1.25 * uDpr) + core * 0.5 * uDpr;
						float round_ = x < 0.063 ? sqrt(max(1.0 - pow((0.063 - x) / 0.133, 2.0), 0.0)) : 1.0;
						float body = strip(wide * round_) * smoothstep(0.0, 0.22, lit);
						float beside = abs(vEdge) / (vHalf * 2.4 + 1.5 * uDpr);
						float glow = 0.42 * core * pow(max(1.0 - beside, 0.0), 2.0);
						alpha = max(body, glow);
						// A thin light rim keeps it apart from the dark sea and from the ribs in front of it.
						float rim = strip(wide * round_ + 1.3 * uDpr) * smoothstep(0.1, 0.5, lit) * 0.6;
						c = mix(uPaper, c, alpha / max(max(alpha, rim), 1e-4));
						alpha = max(alpha, rim);
					} else {
						alpha = strip(vHalf);
						if (vKind.y > 0.0) {
							float f = abs(fract(vRun / vKind.y) - 0.5);
							float soft = max(fwidth(vRun / vKind.y), 1e-5);
							alpha *= clamp((0.3 - f) / soft + 0.5, 0.0, 1.0);
						} else if (vKind.y < 0.0) {
							float s = dot(gl_FragCoord.xy - 0.5 * uViewport - vLine.xy, vLine.zw) / (-vKind.y * uDpr);
							float f = abs(fract(s) - 0.5);
							alpha *= clamp((0.31 - f) * -vKind.y + 0.5, 0.0, 1.0);
						}
					}
					alpha *= vAlpha * beforeEarth(vFrom) * (1.0 - behindText());
					#if HIDDEN
						alpha *= vKind.z;
					#endif
					if (alpha < 0.004) discard;
					gl_FragColor = vec4(c, alpha);
					#include <colorspace_fragment>
				}`
		});
	}

	/** @param margin how much they give way to the text */
	begin(view: View, margin = 0): void {
		this.#count = 0;
		setPaper(this.#uniforms, view, 1, margin);
		this.#eye.copy(view.position);
		this.#unit = view.nearUnit;
		const u = this.#uniforms;
		u.uViewport.value.set(view.width * view.dpr, view.height * view.dpr);
		u.uFocal.value = ((view.height * view.dpr) / 2 / Math.tan((FOV_DEG / 2) * DEG)) * view.lens;
		u.uUnit.value = view.nearUnit;
		u.uDpr.value = view.dpr;
		u.uRadii.value = view.nearUnit / EARTH_RADIUS;
		u.uCam.value.copy(view.position).divideScalar(EARTH_RADIUS);
		u.uAbove.value = aboveGround(view);
	}

	/** A straight piece between two points in Earth-centred metres, with metres or shares along it. */
	piece(a: Vector3, b: Vector3, from: number, to: number, s: Stroke): void {
		if (this.#count >= this.#most || (s.alpha < 0.004 && s.toAlpha < 0.004)) return;
		const i = this.#count++;
		const { x, y, z } = this.#eye;
		const k = 1 / this.#unit;
		this.#a.setXYZW(i, (a.x - x) * k, (a.y - y) * k, (a.z - z) * k, s.radius * k);
		this.#b.setXYZW(i, (b.x - x) * k, (b.y - y) * k, (b.z - z) * k, s.through);
		// Long numbers are folded: only where a stroke begins matters.
		const fold = s.dash > 0 && !s.pulse && !s.dots ? Math.floor(from / s.dash) * s.dash : 0;
		this.#run.setXYZW(i, from - fold, to - fold, s.dots ? -s.dots : s.dash, s.pulse);
		this.#tone.setXYZW(i, s.alpha, s.toAlpha, s.half + (s.ink ? 100 : 0), s.aside);
	}

	end(): void {
		const n = this.#count;
		for (const mesh of this.#meshes) mesh.visible = n > 0;
		this.#geometry.instanceCount = n;
		if (!n) return;
		for (const list of [this.#a, this.#b, this.#run, this.#tone]) {
			list.clearUpdateRanges();
			list.addUpdateRange(0, n * 4);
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
