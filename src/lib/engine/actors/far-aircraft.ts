import { BufferAttribute, BufferGeometry, Mesh, type Scene, ShaderMaterial, Vector3 } from 'three';
import aircraft from '../../remote/layout/aircraft.json';
import { attitudeOf } from '../../remote/places';
import { smoothstep } from '../../world/math';
import { color } from '../palette';
import type { View } from '../view';

/**
 * Wing span of the mark in pixels, on wide and on narrow windows. Far larger than life: where the
 * whole ocean is in view the true aircraft would be a few thousandths of a pixel. The mark stands
 * at the true place and points the true way; `timesLife` says how much too large it is.
 */
export const MARK_SPAN_PX = { wide: 16, narrow: 13 } as const;
/** Length of the way behind it that stays marked. Part of its course, at the same scale. */
const TRAIL_PX = 76;
const NARROW = 640;

/**
 * Half of the outline from above, with the span as the unit: forward, and to the side. Fuselage and
 * wings are a little fuller than on the real one (layout/aircraft.json), or they would be lost.
 */
const OUTLINE = [
	[0.51, 0],
	[0.485, 0.034],
	[0.42, 0.055],
	[0.15, 0.058],
	[-0.085, 0.49],
	[-0.16, 0.5],
	[-0.075, 0.2],
	[-0.08, 0.056],
	[-0.34, 0.044],
	[-0.455, 0.19],
	[-0.52, 0.19],
	[-0.485, 0.03],
	[-0.53, 0],
	// Beyond the axis, so that the axis itself is no edge.
	[-0.53, -0.3],
	[0.51, -0.3]
] as const;

/** The aircraft in the middle of the ocean as it is seen from far away: a small flat mark in ink. */
export class FarAircraft {
	readonly #mesh: Mesh<BufferGeometry, ShaderMaterial>;
	readonly #pixel = new Vector3();
	#at = attitudeOf('first', 0);
	#flown = 0;

	constructor(scene: Scene) {
		const [tail, nose, side] = [-0.6 - TRAIL_PX / MARK_SPAN_PX.narrow, 0.6, 0.6];
		const geometry = new BufferGeometry();
		// In the axes of the aircraft: x forward, y up, z to starboard.
		const corners = [tail, 0, -side, tail, 0, side, nose, 0, side, nose, 0, -side];
		geometry.setAttribute('position', new BufferAttribute(new Float32Array(corners), 3));
		geometry.setIndex([0, 1, 2, 0, 2, 3]);
		const material = new ShaderMaterial({
			transparent: true,
			depthTest: false,
			depthWrite: false,
			uniforms: { uInk: { value: color('ink') }, uOpacity: { value: 1 }, uTrail: { value: 5 } },
			vertexShader: /* glsl */ `
				varying vec2 vP;
				void main() {
					vP = position.xz;
					gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
				}`,
			fragmentShader: /* glsl */ `
				varying vec2 vP;
				uniform vec3 uInk;
				uniform float uOpacity, uTrail;
				const int N = ${OUTLINE.length};
				const vec2 OUTLINE[N] = vec2[N](${OUTLINE.map(([x, z]) => `vec2(${x.toFixed(3)}, ${z.toFixed(3)})`).join(', ')});
				/** Distance to the outline, below 0 inside. */
				float outline(vec2 p) {
					float d = dot(p - OUTLINE[0], p - OUTLINE[0]), s = 1.0;
					for (int i = 0, j = N - 1; i < N; j = i, i++) {
						vec2 e = OUTLINE[j] - OUTLINE[i], w = p - OUTLINE[i];
						vec2 b = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0);
						d = min(d, dot(b, b));
						bvec3 c = bvec3(p.y >= OUTLINE[i].y, p.y < OUTLINE[j].y, e.x * w.y > e.y * w.x);
						if (all(c) || all(not(c))) s = -s;
					}
					return s * sqrt(d);
				}
				void main() {
					// Size of one device pixel here, along and across.
					vec2 pixel = max(fwidth(vP), vec2(1e-6));
					float even = max(pixel.x, pixel.y);
					float body = clamp(0.65 - outline(vec2(vP.x, abs(vP.y))) / even, 0.0, 1.0);
					float behind = (-0.45 - vP.x) / uTrail;
					float hair = clamp(1.1 - abs(vP.y) / pixel.y, 0.0, 1.0);
					hair *= step(0.0, behind) * (1.0 - smoothstep(0.0, 1.0, behind)) * 0.6;
					float a = max(body, hair) * uOpacity;
					if (a < 0.004) discard;
					gl_FragColor = vec4(uInk, a);
					#include <colorspace_fragment>
				}`
		});
		this.#mesh = new Mesh(geometry, material);
		this.#mesh.frustumCulled = false;
		// Above all cables and their marks.
		this.#mesh.renderOrder = 3;
		this.#mesh.visible = false;
		scene.add(this.#mesh);
	}

	/** How many times as large as life the mark is drawn. */
	timesLife(view: View): number {
		return (this.#metres(view) * this.#span(view)) / aircraft.span;
	}

	/** @param presence 0 not there, 1 there @param flown seconds since the beginning of its voyage */
	update(view: View, presence: number, flown: number): void {
		if (flown !== this.#flown) this.#at = attitudeOf('first', (this.#flown = flown));
		const { origin, quat } = this.#at;
		const metres = this.#metres(view);
		const span = this.#span(view);
		// From close by the aircraft itself takes over.
		const real = aircraft.span / Math.max(metres * span, 1e-9);
		const opacity = presence * (1 - smoothstep(0.4, 1, real));
		const visible = opacity > 0.004 && metres > 0 && !view.behindEarth(origin);
		this.#mesh.visible = visible;
		if (!visible) return;
		view.place(this.#mesh, origin, quat, view.farUnit, metres * span);
		this.#mesh.material.uniforms.uOpacity!.value = opacity;
		this.#mesh.material.uniforms.uTrail!.value = TRAIL_PX / span;
	}

	#span(view: View): number {
		return view.width < NARROW ? MARK_SPAN_PX.narrow : MARK_SPAN_PX.wide;
	}

	/** Metres per CSS pixel where it flies; negative if that is behind the camera. */
	#metres(view: View): number {
		return view.metresPerPixel(view.project(this.#at.origin, this.#pixel).z);
	}

	dispose(): void {
		this.#mesh.removeFromParent();
		this.#mesh.geometry.dispose();
		this.#mesh.material.dispose();
	}
}
