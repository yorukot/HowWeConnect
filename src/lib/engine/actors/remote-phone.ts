/**
 * The screen of the phone at the seat: light, with a message that was sent, dots while it waits, and
 * the answer. Lines stand for words; there is no text and no product in it.
 *
 * It is drawn per pixel, so that it is sharp from any distance, and takes the place of the dark
 * screen of the model in the cabin.
 */
import { Matrix4, Mesh, type Object3D, PlaneGeometry, Quaternion, ShaderMaterial, Vector3 } from 'three';
import aircabin from '../../remote/layout/aircabin.json';
import { DEG, saturate, smoothstep } from '../../world/math';
import { color } from '../palette';
import type { View } from '../view';

/** Width and height of the screen in metres, as modelled, and its height above the tray. */
const SIZE = [0.0654, 0.1412] as const;
const ABOVE = 0.0101;

const { at, turn } = aircabin.device.phone;
const MIDDLE = new Vector3(at[0], at[1]! + ABOVE, at[2]);
/** x to the right on the screen, y to its upper end, z out of it. */
const AXES = (() => {
	const [c, s] = [Math.cos(turn * DEG), Math.sin(turn * DEG)];
	const right = new Vector3(c, 0, -s);
	const up = new Vector3(-s, 0, -c);
	return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, up, right.clone().cross(up)));
})();

const _quat = new Quaternion();
const _at = new Vector3();

export class PhoneScreen {
	readonly #mesh: Mesh<PlaneGeometry, ShaderMaterial>;
	readonly #uniforms = {
		uMessage: { value: 0 },
		uTime: { value: 0 },
		uSolid: { value: 1 },
		uPaper: { value: color('paper') },
		uBlue: { value: color('data') },
		uInk: { value: color('ink') }
	};

	constructor(parent: Object3D) {
		this.#mesh = new Mesh(
			new PlaneGeometry(...SIZE),
			new ShaderMaterial({
				uniforms: this.#uniforms,
				vertexShader: /* glsl */ `
					varying vec2 vAt;
					void main() {
						vAt = position.xy * 100.0;
						gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
					}`,
				fragmentShader: /* glsl */ `
					varying vec2 vAt;
					uniform float uMessage, uTime, uSolid;
					uniform vec3 uPaper, uBlue, uInk;
					// Centimetres from the middle of the screen.
					const vec2 HALF = vec2(${(SIZE[0] * 50).toFixed(3)}, ${(SIZE[1] * 50).toFixed(3)});
					float box(vec2 p, vec2 middle, vec2 half_, float round_) {
						vec2 q = abs(p - middle) - half_ + round_;
						return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - round_;
					}
					float pixel;
					float in_(float d) { return clamp(0.5 - d / pixel, 0.0, 1.0); }
					/** A bubble that grows out of one of its lower corners, with lines for words. */
					void bubble(inout vec3 c, vec2 p, vec2 corner, vec2 size, float side, float grown, vec3 fill, vec3 words) {
						if (grown < 0.01) return;
						vec2 q = (p - corner) / mix(0.6, 1.0, grown);
						vec2 middle = vec2(side * size.x * 0.5, size.y * 0.5);
						float d = min(box(q, middle, size * 0.5, 0.62), box(q, vec2(side * 0.36, 0.36), vec2(0.36), 0.1));
						c = mix(c, fill, in_(d) * smoothstep(0.0, 0.5, grown));
						float left = min(side * size.x, 0.0) + 0.55;
						float lines = size.y > 1.6 ? 2.0 : 1.0;
						for (float i = 0.0; i < lines; i++) {
							float wide = (size.x - 1.1) * (i < lines - 1.0 ? 1.0 : 0.62);
							vec2 at = vec2(left + wide * 0.5, size.y - 0.68 - i * 0.72);
							c = mix(c, words, in_(box(q, at, vec2(wide * 0.5, 0.135), 0.135)) * smoothstep(0.35, 0.9, grown) * 0.9);
						}
					}
					void main() {
						float n = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
						if (uSolid < 0.999 && n >= uSolid) discard;
						vec2 p = vAt;
						pixel = max(length(vec2(length(dFdx(p)), length(dFdy(p)))) * 0.7071, 1e-5);
						vec3 c = uPaper;
						vec3 grey = mix(uPaper, uInk, 0.13), quiet = mix(uPaper, uInk, 0.42);
						// Who it goes to, and where one would write.
						c = mix(c, mix(uPaper, uInk, 0.05), step(HALF.y - 1.75, p.y));
						c = mix(c, quiet, in_(length(p - vec2(-2.35, HALF.y - 0.95)) - 0.46));
						c = mix(c, quiet, in_(box(p, vec2(-0.35, HALF.y - 0.95), vec2(1.15, 0.15), 0.15)));
						c = mix(c, grey, in_(abs(box(p, vec2(0.0, 0.85 - HALF.y), vec2(2.75, 0.42), 0.42)) - 0.025));

						float sent = smoothstep(0.0, 1.0, uMessage);
						bubble(c, p, vec2(2.85, 0.55), vec2(4.3, 2.0), -1.0, sent, uBlue, vec3(1.0));
						float answer = smoothstep(2.0, 2.8, uMessage);
						float waits = smoothstep(1.0, 1.25, uMessage) * (1.0 - smoothstep(2.0, 2.2, uMessage));
						if (waits > 0.0) {
							c = mix(c, grey, in_(box(p, vec2(-1.85, -1.1), vec2(1.0, 0.55), 0.55)) * waits);
							for (int i = 0; i < 3; i++) {
								float beat = 0.5 + 0.5 * sin(uTime * 5.2 - float(i) * 1.05);
								vec2 at = vec2(-2.4 + 0.55 * float(i), -1.1 + 0.07 * beat);
								c = mix(c, uInk, in_(length(p - at) - 0.15) * waits * mix(0.3, 0.75, beat));
							}
						}
						bubble(c, p, vec2(-2.85, -2.75), vec2(4.7, 2.0), 1.0, answer, grey, quiet);
						// The corners of the glass are round.
						c = mix(uInk * 0.6, c, in_(box(p, vec2(0.0), HALF, 0.55)));
						gl_FragColor = vec4(c, 1.0);
						#include <colorspace_fragment>
					}`
			})
		);
		this.#mesh.frustumCulled = false;
		this.#mesh.visible = false;
		parent.add(this.#mesh);
	}

	hide(): void {
		this.#mesh.visible = false;
	}

	/** @param origin and `quat`: pose of the aircraft @param solid share of the cabin that is there */
	update(view: View, origin: Vector3, quat: Quaternion, message: number, solid: number, time: number): void {
		_at.copy(MIDDLE).applyQuaternion(quat).add(origin);
		// Smaller than a few pixels it would only flicker between the seats.
		const there = solid * (1 - smoothstep(14, 22, _at.distanceTo(view.position)));
		this.#mesh.visible = there > 0.004;
		if (!this.#mesh.visible) return;
		view.place(this.#mesh, _at, _quat.copy(quat).multiply(AXES), view.nearUnit);
		this.#uniforms.uMessage.value = message;
		this.#uniforms.uTime.value = time;
		this.#uniforms.uSolid.value = saturate(there);
	}

	dispose(): void {
		this.#mesh.removeFromParent();
		this.#mesh.geometry.dispose();
		this.#mesh.material.dispose();
	}
}
