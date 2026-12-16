/**
 * Radio, as an idea: a few thin wave fronts that leave one antenna and reach another.
 *
 * Each front is a part of a sphere around the sender, turned towards the receiver. It is
 * densest where it is seen edge on, like the skin of a bubble, so from the side it reads as
 * an arc; from behind, a thin arc near its upper rim takes over. There is no beam between the two ends.
 */
import {
	BufferAttribute,
	DoubleSide,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	Mesh,
	type Scene,
	ShaderMaterial,
	Vector3,
	Vector4
} from 'three';
import { QUARTER } from '../../travel/place';
import { isLink, type LinkId, LINKS, linkLength } from '../../travel/routes';
import type { Travel } from '../../travel/state';
import { DEG, saturate, smoothstep } from '../../world/math';
import { color } from '../palette';
import { PAPER, paperUniforms, setPaper } from '../shaders/paper';
import type { View } from '../view';

interface Train {
	/** Metres between fronts. */
	readonly gap: number;
	/** Half the width a front grows to, in metres. */
	readonly reach: number;
	/** Metres after which a front has its full strength. */
	readonly start: number;
	/** Half the angle under which it leaves the sender, in degrees. */
	readonly angle: number;
}
export const TRAINS: Record<LinkId, Train> = {
	wifi: { gap: 0.46, reach: 0.62, start: 0.32, angle: 36 },
	phone: { gap: 0.46, reach: 0.5, start: 0.2, angle: 34 },
	window: { gap: 0.24, reach: 0.44, start: 0.05, angle: 34 },
	cellular: { gap: 9, reach: 4.6, start: 0.6, angle: 30 }
};
/** Fronts of one train that can be on the way at once. */
export const FRONTS = 5;
const TRAINS_AT_ONCE = 3;
const RINGS = 14;
const SPOKES = 40;

/**
 * How strong a front is that has come `r` metres, as number `k` of its train. It fades in as
 * it leaves and out as it arrives; outside the way it is nothing.
 */
export function strengthAt(link: LinkId, r: number, k = 0): number {
	const { gap, start } = TRAINS[link];
	const length = linkLength(link);
	if (r <= 0 || r >= length) return 0;
	return smoothstep(0, start, r) * (1 - smoothstep(length - gap * 0.45, length, r)) * (1 - 0.13 * k);
}

export class Waves {
	readonly #mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #uniforms = {
		...paperUniforms(),
		uFrom: { value: Array.from({ length: TRAINS_AT_ONCE }, () => new Vector3()) },
		uAim: { value: Array.from({ length: TRAINS_AT_ONCE }, () => new Vector3(1, 0, 0)) },
		/** Distance, strength and half angle of every front. */
		uFront: { value: Array.from({ length: TRAINS_AT_ONCE * FRONTS }, () => new Vector4()) },
		uBlue: { value: color('data') }
	};

	constructor(scene: Scene) {
		const geometry = new InstancedBufferGeometry();
		const points: number[] = [];
		const index: number[] = [];
		for (let i = 0; i <= RINGS; i++)
			for (let k = 0; k < SPOKES; k++) points.push(i / RINGS, (k / SPOKES) * 2 * Math.PI, 0);
		for (let i = 0; i < RINGS; i++)
			for (let k = 0; k < SPOKES; k++) {
				const [p, q] = [i * SPOKES + k, i * SPOKES + ((k + 1) % SPOKES)];
				index.push(p, p + SPOKES, q + SPOKES, p, q + SPOKES, q);
			}
		geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
		geometry.setIndex(index);
		const count = TRAINS_AT_ONCE * FRONTS;
		geometry.setAttribute(
			'aFront',
			new InstancedBufferAttribute(
				Float32Array.from({ length: count }, (_, i) => i),
				1
			)
		);
		geometry.instanceCount = count;
		const material = new ShaderMaterial({
			transparent: true,
			depthWrite: false,
			side: DoubleSide,
			uniforms: this.#uniforms,
			vertexShader: /* glsl */ `
				attribute float aFront;
				uniform vec3 uFrom[${TRAINS_AT_ONCE}], uAim[${TRAINS_AT_ONCE}];
				uniform vec4 uFront[${count}];
				varying vec3 vNormal, vView, vPlace;
				varying float vOut, vStrength, vTop;
				void main() {
					int i = int(aFront + 0.5);
					vec4 front = uFront[i];
					vec3 aim = uAim[i / ${FRONTS}];
					vec3 side = normalize(cross(aim, vec3(0.0, 1.0, 0.0)));
					vec3 up = cross(side, aim);
					float polar = position.x * front.z;
					vec3 n = aim * cos(polar) + (side * cos(position.y) + up * sin(position.y)) * sin(polar);
					vPlace = uFrom[i / ${FRONTS}] + n * front.x;
					vec4 p = modelViewMatrix * vec4(vPlace, 1.0);
					vNormal = normalMatrix * n;
					vView = p.xyz;
					vOut = position.x;
					vStrength = front.y;
					vTop = sin(position.y);
					gl_Position = front.y > 0.004 ? projectionMatrix * p : vec4(0.0, 0.0, 2.0, 1.0);
				}`,
			fragmentShader: /* glsl */ `
				varying vec3 vNormal, vView, vPlace;
				varying float vOut, vStrength, vTop;
				uniform vec3 uBlue;
				${PAPER}
				void main() {
					float facing = abs(dot(normalize(vNormal), normalize(vView)));
					float edge = pow(1.0 - facing, 3.0);
					float soft = 1.0 - smoothstep(0.35, 1.0, vOut);
					// Seen from behind there is no edge: an arc near the upper rim stands for it.
					float width = max(fwidth(vOut) * 1.1, 0.012);
					float d = (vOut - 0.8) / width;
					float arc = exp(-d * d) * smoothstep(0.0, 0.75, vTop) * smoothstep(0.1, 0.5, facing);
					float a = vStrength * (soft * (0.016 + 0.64 * edge) + 0.56 * arc);
					a *= 1.0 - behindText();
					if (a < 0.004) discard;
					gl_FragColor = vec4(uBlue, a);
					#include <colorspace_fragment>
				}`
		});
		this.#mesh = new Mesh(geometry, material);
		this.#mesh.frustumCulled = false;
		this.#mesh.visible = false;
		this.#mesh.renderOrder = 4;
		scene.add(this.#mesh);
	}

	update(view: View, travel: Travel): void {
		const u = this.#uniforms;
		let any = false;
		for (let i = 0; i < TRAINS_AT_ONCE; i++) {
			const { on, at, glow } = travel.signals[i]!;
			const link = on && isLink(on) && glow > 0.004 ? on : null;
			for (let k = 0; k < FRONTS; k++) {
				const front = u.uFront.value[i * FRONTS + k]!;
				const r = link ? at - k * TRAINS[link].gap : 0;
				const strength = link ? strengthAt(link, r, k) : 0;
				if (!link || strength < 0.004) {
					front.set(0, 0, 0, 0);
					continue;
				}
				any = true;
				const { reach, angle } = TRAINS[link];
				front.set(r, strength * glow, Math.min(angle * DEG, Math.asin(saturate(reach / r))), 0);
			}
			if (!link) continue;
			const { from, to } = LINKS[link];
			u.uFrom.value[i]!.copy(from);
			u.uAim.value[i]!.subVectors(to, from).normalize();
		}
		this.#mesh.visible = any && travel.presence > 0.002 && view.dist < 6000;
		if (!this.#mesh.visible) return;
		view.place(this.#mesh, QUARTER.origin, QUARTER.quat, view.nearUnit);
		setPaper(u, view, travel.presence, travel.margin);
	}

	dispose(): void {
		this.#mesh.removeFromParent();
		this.#mesh.geometry.dispose();
		this.#mesh.material.dispose();
	}
}
