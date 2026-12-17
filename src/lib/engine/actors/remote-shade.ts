/**
 * Pale blue areas: the directions that antennas look in, and how far towers reach.
 *
 * A direction is drawn flat and turned to the camera, like a beam in a section: it gets wider and
 * fainter with the distance. A reach is a piece of the round Earth. All of them are one draw call.
 */
import {
	BufferAttribute,
	BufferGeometry,
	DoubleSide,
	DynamicDrawUsage,
	Mesh,
	type Object3D,
	ShaderMaterial,
	Vector3
} from 'three';
import { EARTH_RADIUS } from '../../physics/facts';
import { lerp } from '../../world/math';
import { color } from '../palette';
import type { View } from '../view';

/** Pieces of a beam along it and across it, and of a circle around it. */
const ALONG = 7;
const ACROSS = 6;
const AROUND = 72;

const _side = new Vector3();
const _eye = new Vector3();
const _p = new Vector3();
const _q = new Vector3();
const _x = new Vector3();
const _y = new Vector3();

export class RemoteShade {
	readonly #mesh: Mesh<BufferGeometry, ShaderMaterial>;
	readonly #position: BufferAttribute;
	readonly #alpha: BufferAttribute;
	readonly #most: number;
	readonly #camera = new Vector3();
	#unit = 1;
	#count = 0;

	/** @param most triangles */
	constructor(parent: Object3D, most = 1400) {
		this.#most = most * 3;
		const list = (size: number) =>
			new BufferAttribute(new Float32Array(this.#most * size), size).setUsage(DynamicDrawUsage);
		this.#position = list(3);
		this.#alpha = list(1);
		const geometry = new BufferGeometry();
		geometry.setAttribute('position', this.#position);
		geometry.setAttribute('aAlpha', this.#alpha);
		this.#mesh = new Mesh(
			geometry,
			new ShaderMaterial({
				transparent: true,
				depthWrite: false,
				side: DoubleSide,
				uniforms: { uBlue: { value: color('data') } },
				vertexShader: /* glsl */ `
					attribute float aAlpha;
					varying float vAlpha;
					void main() {
						vAlpha = aAlpha;
						gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
						gl_Position.z = min(gl_Position.z, 0.999999 * gl_Position.w);
					}`,
				fragmentShader: /* glsl */ `
					varying float vAlpha;
					uniform vec3 uBlue;
					void main() {
						if (vAlpha < 0.002) discard;
						gl_FragColor = vec4(uBlue, vAlpha);
						#include <colorspace_fragment>
					}`
			})
		);
		this.#mesh.frustumCulled = false;
		this.#mesh.visible = false;
		this.#mesh.renderOrder = 59;
		parent.add(this.#mesh);
	}

	get triangles(): number {
		return this.#count / 3;
	}

	begin(view: View): void {
		this.#count = 0;
		this.#camera.copy(view.position);
		this.#unit = 1 / view.nearUnit;
	}

	#corner(p: Vector3, alpha: number): void {
		const i = this.#count++;
		const { x, y, z } = this.#camera;
		const k = this.#unit;
		this.#position.setXYZ(i, (p.x - x) * k, (p.y - y) * k, (p.z - z) * k);
		this.#alpha.setX(i, alpha);
	}

	/**
	 * @param from middle of the antenna, in Earth-centred metres
	 * @param axis unit vector of the direction it looks in
	 * @param wide and `tall`: half of the antenna, as vectors from its middle to its edges. The beam begins
	 * as broad as the antenna looks from the camera.
	 * @param spread half of the angle by which it opens, in radians
	 */
	beam(
		from: Vector3,
		axis: Vector3,
		wide: Vector3,
		tall: Vector3,
		spread: number,
		length: number,
		alpha: number
	): void {
		if (alpha < 0.004 || this.#count + ALONG * ACROSS * 6 > this.#most) return;
		_eye.subVectors(this.#camera, from).normalize();
		// Looking along it there is nothing to see of a flat one.
		const across = 1 - Math.abs(_eye.dot(axis)) ** 3;
		_side.crossVectors(axis, _eye).normalize();
		const half = Math.abs(wide.dot(_side)) + Math.abs(tall.dot(_side));
		const widen = Math.tan(spread);
		const at = (i: number, j: number, out: Vector3) => {
			const s = (i / ALONG) ** 1.7 * length;
			const w = (j / ACROSS) * 2 - 1;
			return out
				.copy(from)
				.addScaledVector(axis, s)
				.addScaledVector(_side, w * (half + s * widen));
		};
		const strong = (i: number, j: number) => {
			const w = Math.abs((j / ACROSS) * 2 - 1);
			// It comes up out of the antenna, without an edge of its own.
			const begins = i ? 1 : 0.25;
			return alpha * across * begins * (1 - (i / ALONG) ** 1.7) ** 1.35 * (1 - w ** 2.5);
		};
		for (let i = 0; i < ALONG; i++)
			for (let j = 0; j < ACROSS; j++)
				for (const [a, b] of QUAD) this.#corner(at(i + a, j + b, _p), strong(i + a, j + b));
	}

	/** A circle on the ground: the middle as a unit vector, the radius in metres. */
	circle(up: Vector3, radius: number, alpha: number): void {
		if (alpha < 0.004 || radius < 1 || this.#count + AROUND * 9 > this.#most) return;
		_x.set(0, 1, 0).cross(up).normalize();
		_y.crossVectors(up, _x);
		const at = (i: number, share: number, out: Vector3) =>
			circlePoint(up, _x, _y, i / AROUND, radius * share, out);
		// A little stronger towards its edge, so that it reads as an area with an end.
		const [middle, rim] = [alpha * 0.55, alpha];
		for (let i = 0; i < AROUND; i++) {
			this.#corner(_q.copy(up).multiplyScalar(EARTH_RADIUS), middle);
			this.#corner(at(i, 0.6, _p), middle);
			this.#corner(at(i + 1, 0.6, _p), middle);
			for (const [a, b] of QUAD) this.#corner(at(i + b, lerp(0.6, 1, a), _p), a ? rim : middle);
		}
	}

	end(): void {
		this.#mesh.visible = this.#count > 0;
		this.#mesh.geometry.setDrawRange(0, this.#count);
		if (!this.#count) return;
		for (const list of [this.#position, this.#alpha]) {
			list.clearUpdateRanges();
			list.addUpdateRange(0, this.#count * list.itemSize);
			list.needsUpdate = true;
		}
	}

	dispose(): void {
		this.#mesh.removeFromParent();
		this.#mesh.geometry.dispose();
		this.#mesh.material.dispose();
	}
}
const QUAD = [
	[0, 0],
	[1, 0],
	[1, 1],
	[0, 0],
	[1, 1],
	[0, 1]
] as const;

/** A point of a circle on the ground. @param turn share of the way around it @param radius metres on the ground */
export function circlePoint(
	up: Vector3,
	x: Vector3,
	y: Vector3,
	turn: number,
	radius: number,
	out: Vector3
): Vector3 {
	const [w, a] = [turn * 2 * Math.PI, radius / EARTH_RADIUS];
	return out
		.copy(up)
		.multiplyScalar(Math.cos(a))
		.addScaledVector(x, Math.cos(w) * Math.sin(a))
		.addScaledVector(y, Math.sin(w) * Math.sin(a))
		.multiplyScalar(EARTH_RADIUS);
}
