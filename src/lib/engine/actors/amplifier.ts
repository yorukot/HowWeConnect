/**
 * An amplifier on the cable, as it lies on the floor of the sea: a housing, a flexible joint at each
 * end of it, and tapered sleeves from which the cable comes out.
 *
 * Simplified, and of our own shape: length, width and order of the parts follow published sizes of
 * such housings (src/lib/ocean/layout/subsea.json), everything else is ours. It is a surface turned
 * round the cable, so there is nothing to load. The housing is stiff; the ends come down to the cable.
 */
import {
	BackSide,
	BufferAttribute,
	BufferGeometry,
	Mesh,
	MeshStandardMaterial,
	Quaternion,
	type Scene,
	Vector3
} from 'three';
import LAYOUT from '../../ocean/layout/subsea.json';
import { lerp, saturate, smoothstep } from '../../world/math';
import { Contact } from '../studio';
import type { View } from '../view';
import { DISSOLVE } from './cutaway';
import type { Place } from './subsea';

const { amplifier: OWN } = LAYOUT;
/** Half of its length, and where the stiff part and the joints end, from the middle. */
const HALF = OWN.length / 2;
const STIFF = OWN.housing.length / 2;
const JOINT = STIFF + OWN.joint.length;
const RADIUS = OWN.housing.diameter / 2;

/** Outline of one half, from the middle outwards: place, radius, and which material: 0 metal, 1 rubber. */
function outline(): (readonly [x: number, r: number, rubber: number])[] {
	const points: [number, number, number][] = [];
	const add = (x: number, r: number, rubber: number) => points.push([x, r, rubber]);
	const edge = 0.012;
	const round = (x: number, r: number, rubber: number) => {
		for (let i = 0; i <= 4; i++) {
			const a = (Math.PI / 2) * (i / 4);
			add(x - edge + edge * Math.sin(a), r - edge + edge * Math.cos(a), rubber);
		}
	};
	add(0, RADIUS, 0);
	// Two shallow grooves, where the lids of the housing begin.
	for (const at of [STIFF - 0.13]) {
		add(at - 0.006, RADIUS, 0);
		add(at - 0.004, RADIUS - 0.005, 0);
		add(at + 0.004, RADIUS - 0.005, 0);
		add(at + 0.006, RADIUS, 0);
	}
	round(STIFF, RADIUS, 0);
	const joint = OWN.joint.diameter / 2;
	add(STIFF, joint * 1.02, 0);
	add(STIFF, joint * 1.02, 1);
	// The joint bends: it is ribbed.
	const ribs = 5;
	for (let i = 0; i < ribs; i++)
		for (const [k, r] of [
			[0.08, 1],
			[0.5, 1],
			[0.62, 0.93],
			[0.96, 0.93]
		] as const)
			add(STIFF + (OWN.joint.length * (i + k)) / ribs, joint * r, 1);
	add(JOINT, joint, 1);
	const [from, to] = [OWN.sleeve.from / 2, OWN.sleeve.to / 2];
	add(JOINT, from + edge * 0.5, 1);
	add(JOINT + 0.03, from, 1);
	for (let i = 1; i <= 8; i++) {
		const k = i / 8;
		add(lerp(JOINT + 0.03, HALF - edge, k), lerp(from, to, k ** 0.85), 1);
	}
	add(HALF, to * 0.8, 1);
	add(HALF, LAYOUT.diameter / 2 - 0.0005, 1);
	return points;
}

export class Amplifier {
	readonly #mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
	readonly #solid = { value: 0 };
	readonly #dust = { value: 0 };
	readonly #top = new Vector3();
	/** The soft dark place under the housing, which lies on the mud. */
	readonly #contact: Contact;
	readonly #lies = new Vector3();
	readonly #turn = new Quaternion();

	/**
	 * @param along the axis of the cable at a distance from the cut, in the metres of the place
	 * @param ground height of the ground there
	 */
	constructor(
		scene: Scene,
		options: {
			triangles: number;
			along: (s: number, out: Vector3) => Vector3;
			ground: (x: number, z: number) => number;
			dress?: (material: MeshStandardMaterial) => void;
		}
	) {
		const sides = options.triangles > 500_000 ? 64 : options.triangles > 200_000 ? 40 : 24;
		const half = outline();
		const whole = [...half.map(([x, r, m]) => [-x, r, m] as const).reverse(), ...half.slice(1)];
		const rings = whole.length;
		const position = new Float32Array(rings * (sides + 1) * 3);
		const look = new Float32Array(rings * (sides + 1));
		const index: number[] = [];
		const centre = new Vector3();
		const ahead = new Vector3();
		const side = new Vector3();
		const up = new Vector3();
		const behind = new Vector3();
		const ends = [-STIFF, 0, STIFF].map((d) => {
			const p = options.along(OWN.x + d, new Vector3());
			return p.setY(options.ground(p.x, p.z));
		});
		const floor = ends.reduce((sum, p) => sum + p.y, 0) / ends.length;
		/** The axis: level through the housing, then down to the cable. */
		const axis = (x: number, out: Vector3) => {
			options.along(OWN.x + x, out);
			const down = smoothstep(STIFF + 0.02, HALF - 0.1, Math.abs(x));
			// In a straight line as far as the housing goes.
			if (Math.abs(x) < STIFF) out.lerpVectors(ends[0]!, ends[2]!, (x + STIFF) / (2 * STIFF));
			out.y = lerp(floor + RADIUS - OWN.sinks, options.along(OWN.x + x, side).y, down);
			return out;
		};
		axis(0, this.#top).y += RADIUS;
		this.#lies.copy(this.#top).setY(floor + 0.004);
		this.#turn.setFromUnitVectors(X, ahead.subVectors(ends[2]!, ends[0]!).setY(0).normalize());
		this.#contact = new Contact(scene);
		this.#contact.mesh.visible = false;
		whole.forEach(([x, r, m], i) => {
			axis(x, centre);
			ahead
				.copy(axis(x + 0.02, ahead))
				.sub(axis(x - 0.02, behind))
				.normalize();
			side.crossVectors(ahead, UP).normalize();
			up.crossVectors(side, ahead);
			for (let k = 0; k <= sides; k++) {
				const a = (2 * Math.PI * k) / sides;
				const o = (i * (sides + 1) + k) * 3;
				const [c, s] = [Math.cos(a) * r, Math.sin(a) * r];
				position[o] = centre.x + up.x * c + side.x * s;
				position[o + 1] = centre.y + up.y * c + side.y * s;
				position[o + 2] = centre.z + up.z * c + side.z * s;
				look[i * (sides + 1) + k] = m;
				if (i < rings - 1 && k < sides) {
					const n = i * (sides + 1) + k;
					index.push(n, n + 1, n + sides + 1, n + 1, n + sides + 2, n + sides + 1);
				}
			}
		});
		const geometry = new BufferGeometry();
		geometry.setAttribute('position', new BufferAttribute(position, 3));
		geometry.setAttribute('aLook', new BufferAttribute(look, 1));
		geometry.setIndex(index);
		geometry.computeVertexNormals();
		const material = new MeshStandardMaterial({ color: '#a8aca9', metalness: 0.55, roughness: 0.5 });
		material.shadowSide = BackSide;
		material.onBeforeCompile = (shader) => {
			Object.assign(shader.uniforms, { uSolid: this.#solid, uDust: this.#dust });
			shader.vertexShader = shader.vertexShader
				.replace(
					'#include <common>',
					'#include <common>\nattribute float aLook;\nvarying float vLook;\nvarying vec3 vOwn, vOut;'
				)
				.replace(
					'#include <begin_vertex>',
					'#include <begin_vertex>\nvLook = aLook; vOwn = position; vOut = normal;'
				);
			shader.fragmentShader = shader.fragmentShader
				.replace(
					'#include <common>',
					/* glsl */ `#include <common>
					varying float vLook;
					varying vec3 vOwn, vOut;
					uniform float uSolid, uDust;
					${DISSOLVE}
					float rain(vec2 p) {
						vec2 i = floor(p), f = fract(p);
						f = f * f * (3.0 - 2.0 * f);
						vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1, 0), vec2(127.1, 311.7)), dot(i + vec2(0, 1), vec2(127.1, 311.7)), dot(i + 1.0, vec2(127.1, 311.7)))) * 43758.5453);
						return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
					}`
				)
				.replace(
					'#include <clipping_planes_fragment>',
					'#include <clipping_planes_fragment>\nif (dissolved(uSolid)) discard;'
				)
				.replace(
					'#include <metalnessmap_fragment>',
					/* glsl */ `#include <metalnessmap_fragment>
					float rubber = step(0.5, vLook);
					diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055, 0.058, 0.06), rubber);
					metalnessFactor *= 1.0 - rubber;
					roughnessFactor = mix(roughnessFactor, 0.82, rubber);
					// What has rained down lies on the upper side.
					float g = rain(vOwn.xz * 26.0) * 0.55 + rain(vOwn.xz * 190.0) * 0.45;
					float lying = smoothstep(0.35, 0.95, normalize(vOut).y + (g - 0.5) * 0.9) * uDust;
					diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.315, 0.25) * (0.75 + 0.5 * g), lying * 0.8);
					roughnessFactor = mix(roughnessFactor, 0.96, lying);
					metalnessFactor *= 1.0 - lying;`
				);
		};
		material.customProgramCacheKey = () => 'subsea-amplifier';
		options.dress?.(material);
		this.#mesh = new Mesh(geometry, material);
		this.#mesh.castShadow = this.#mesh.receiveShadow = true;
		this.#mesh.visible = false;
		scene.add(this.#mesh);
	}

	get triangles(): number {
		return this.#mesh.visible ? this.#mesh.geometry.getIndex()!.count / 3 : 0;
	}

	update(view: View, { origin, quat }: Place, presence: number, dust: number): void {
		this.#solid.value = saturate(presence);
		this.#dust.value = dust;
		this.#mesh.visible = this.#solid.value > 0.002;
		const contact = this.#contact.mesh;
		contact.visible = this.#mesh.visible;
		if (!this.#mesh.visible) return;
		view.place(this.#mesh, origin, quat, view.nearUnit);
		_at.copy(this.#lies).applyQuaternion(quat).add(origin);
		view.place(contact, _at, _turn.copy(quat).multiply(this.#turn), view.nearUnit);
		this.#contact.set(STIFF + 0.1, RADIUS * 0.8, 0.2, 0.75 * this.#solid.value);
	}

	/** The top of the housing, in the metres of the place. */
	anchor(out: Vector3): Vector3 {
		return out.copy(this.#top);
	}

	dispose(): void {
		this.#contact.dispose();
		this.#mesh.removeFromParent();
		this.#mesh.geometry.dispose();
		this.#mesh.material.dispose();
	}
}
const X = new Vector3(1, 0, 0);
const UP = new Vector3(0, 1, 0);
const _at = new Vector3();
const _turn = new Quaternion();
