/**
 * Radio, as a textbook draws it: thin circles around the device that sends.
 *
 * The circles grow out of the sender one after another and fade on the way. They lie in the plane
 * that holds the sender and the receiver and is otherwise level, so each of them passes the receiver
 * as it goes. Like the lines of `signal.ts` they are drawn twice: once where they can be seen, and
 * once, much fainter, where something stands in front of them.
 */
import {
	BufferAttribute,
	GreaterDepth,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	LessEqualDepth,
	Mesh,
	type Scene,
	ShaderMaterial,
	Vector2,
	Vector3,
	Vector4
} from 'three';
import { QUARTER } from '../../travel/place';
import { isLink, type LinkId, LINKS, linkLength } from '../../travel/routes';
import type { Travel } from '../../travel/state';
import { smoothstep } from '../../world/math';
import { color } from '../palette';
import { RIBBON } from '../shaders/line';
import { PAPER, paperUniforms, setPaper } from '../shaders/paper';
import type { View } from '../view';

interface Train {
	/** Metres between two circles. */
	readonly gap: number;
	/** Metres from the sender at which a circle has its full strength. */
	readonly start: number;
}
const TRAINS: Record<LinkId, Train> = {
	wifi: { gap: 0.4, start: 0.12 },
	phone: { gap: 0.4, start: 0.12 },
	cellular: { gap: 12, start: 0.06 }
};
/** Circles of one train that can be on the way at once. */
export const FRONTS = 8;
const TRAINS_AT_ONCE = 3;
/** Pieces of a circle: so many that no corner can be seen, however large it is. */
const PIECES = 144;
/** What one train of waves costs at most, seen and hidden. */
export const TRAIN_TRIANGLES = FRONTS * PIECES * 2 * 2;

/**
 * The circles of a train whose first one has come `at` metres, from the largest to the smallest. All
 * of them set out from the device, and stand closer together as long as the first one is near it. One
 * that has passed the receiver is gone, and another one follows, as long as the train goes on.
 */
export function circlesOf(link: LinkId, at: number): { r: number; strength: number }[] {
	const gap = Math.min(TRAINS[link].gap, at / FRONTS);
	const past = Math.max(0, Math.ceil((at - linkLength(link)) / TRAINS[link].gap) - 1);
	return Array.from({ length: FRONTS }, (_, k) => at - (past + k) * gap)
		.filter((r) => r > 1e-3)
		.map((r) => ({ r, strength: strengthAt(link, r) }));
}

/** How strong a circle of `r` metres is: it fades with the distance, and is gone behind the receiver. */
export function strengthAt(link: LinkId, r: number): number {
	const { gap, start } = TRAINS[link];
	const length = linkLength(link);
	if (r <= 0 || r >= length + gap) return 0;
	const way = Math.min(1, r / length);
	return smoothstep(0, start, r) * (1 - 0.62 * way) * (1 - smoothstep(length, length + gap, r));
}

export class Waves {
	readonly #seen: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #hidden: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #uniforms = {
		...paperUniforms(),
		uViewport: { value: new Vector2(1, 1) },
		uDpr: { value: 1 },
		uFrom: { value: Array.from({ length: TRAINS_AT_ONCE }, () => new Vector3()) },
		uAim: { value: Array.from({ length: TRAINS_AT_ONCE }, () => new Vector3(1, 0, 0)) },
		/** Radius, strength and train of every circle. */
		uFront: { value: Array.from({ length: TRAINS_AT_ONCE * FRONTS }, () => new Vector4()) },
		uBlue: { value: color('data') }
	};

	constructor(scene: Scene) {
		const geometry = circles();
		const mesh = (hidden: boolean) => {
			const m = new Mesh(geometry, this.#material(hidden));
			m.frustumCulled = false;
			m.visible = false;
			m.renderOrder = 4;
			scene.add(m);
			return m;
		};
		this.#hidden = mesh(true);
		this.#seen = mesh(false);
	}

	#material(hidden: boolean): ShaderMaterial {
		return new ShaderMaterial({
			transparent: true,
			depthWrite: false,
			depthFunc: hidden ? GreaterDepth : LessEqualDepth,
			uniforms: this.#uniforms,
			vertexShader: /* glsl */ `
				attribute float aFront;
				uniform vec3 uFrom[${TRAINS_AT_ONCE}], uAim[${TRAINS_AT_ONCE}];
				uniform vec4 uFront[${TRAINS_AT_ONCE * FRONTS}];
				uniform float uDpr;
				varying vec3 vPlace;
				varying float vEdge, vStrength;
				${RIBBON}
				void main() {
					vec4 front = uFront[int(aFront + 0.5)];
					int train = int(front.z + 0.5);
					vec3 aim = uAim[train];
					vec3 side = normalize(cross(aim, vec3(0.0, 1.0, 0.0)));
					vec2 a = front.x * vec2(cos(position.x), sin(position.x));
					vec2 b = front.x * vec2(cos(position.x + ${((2 * Math.PI) / PIECES).toFixed(7)}), sin(position.x + ${((2 * Math.PI) / PIECES).toFixed(7)}));
					vec3 pa = uFrom[train] + aim * a.x + side * a.y;
					vec3 pb = uFrom[train] + aim * b.x + side * b.y;
					vPlace = mix(pa, pb, position.y);
					vStrength = front.y;
					gl_Position = ribbon(
						projectionMatrix * modelViewMatrix * vec4(pa, 1.0),
						projectionMatrix * modelViewMatrix * vec4(pb, 1.0),
						position.y, position.z, 0.9 * uDpr, vEdge);
				}`,
			fragmentShader: /* glsl */ `
				varying vec3 vPlace;
				varying float vEdge, vStrength;
				uniform vec3 uBlue;
				uniform float uDpr;
				${PAPER}
				void main() {
					float line = clamp(0.85 * uDpr + 0.5 - abs(vEdge), 0.0, 1.0);
					float a = line * vStrength * (1.0 - behindText()) * (1.0 - beyondRim()) * ${hidden ? '0.2' : '1.0'};
					if (a < 0.004) discard;
					gl_FragColor = vec4(uBlue, a);
					#include <colorspace_fragment>
				}`
		});
	}

	update(view: View, travel: Travel): void {
		const u = this.#uniforms;
		let count = 0;
		for (let i = 0; i < TRAINS_AT_ONCE; i++) {
			const { on, at, glow } = travel.signals[i]!;
			if (!on || !isLink(on) || glow <= 0.004) continue;
			for (const { r, strength } of circlesOf(on, at))
				if (strength * glow > 0.004) u.uFront.value[count++]!.set(r, strength * glow, i, 0);
			const { from, to } = LINKS[on];
			u.uFrom.value[i]!.copy(from);
			u.uAim.value[i]!.subVectors(to, from).normalize();
		}
		this.#seen.geometry.instanceCount = count;
		const on = count > 0 && travel.presence > 0.002 && view.dist < 6000;
		this.#seen.visible = this.#hidden.visible = on;
		if (!on) return;
		for (const mesh of [this.#seen, this.#hidden])
			view.place(mesh, QUARTER.origin, QUARTER.quat, view.nearUnit);
		u.uViewport.value.set(view.width * view.dpr, view.height * view.dpr);
		u.uDpr.value = view.dpr;
		setPaper(u, view, travel.presence, travel.margin);
	}

	dispose(): void {
		for (const mesh of [this.#seen, this.#hidden]) {
			mesh.removeFromParent();
			mesh.material.dispose();
		}
		this.#seen.geometry.dispose();
	}
}

/** A circle of quads: the angle at which a piece begins, its end (0 or 1), and the side of the line. */
function circles(): InstancedBufferGeometry {
	const position: number[] = [];
	const index: number[] = [];
	for (let i = 0; i < PIECES; i++) {
		const angle = (i / PIECES) * 2 * Math.PI;
		for (const [end, side] of [
			[0, -1],
			[1, -1],
			[1, 1],
			[0, 1]
		])
			position.push(angle, end!, side!);
		const k = i * 4;
		index.push(k, k + 1, k + 2, k, k + 2, k + 3);
	}
	const geometry = new InstancedBufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
	geometry.setIndex(index);
	const fronts = Float32Array.from({ length: TRAINS_AT_ONCE * FRONTS }, (_, i) => i);
	geometry.setAttribute('aFront', new InstancedBufferAttribute(fronts, 1));
	return geometry;
}
