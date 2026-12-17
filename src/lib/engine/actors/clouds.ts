/**
 * Broken low cumulus over the sea.
 *
 * Every cloud is a flat picture that faces the camera, taken from a volume that was lit from six
 * sides (scripts/assets/build_clouds.py). The picture is chosen by the height from which the
 * cloud is looked at, and the six lights are mixed for where the sun is, so a cloud has a lit
 * and a shaded side, a flat grey base from below and a bright edge against the sun. They are
 * sorted once per frame and drawn in one call. What is further away than their reach is
 * painted on the sea by `sea.ts`, from a map of the same clouds.
 *
 * In a cloud there is nothing to see: a veil closes over the whole picture.
 */
import {
	BufferAttribute,
	DynamicDrawUsage,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	Mesh,
	type BufferGeometry,
	type Scene,
	ShaderMaterial,
	Vector3
} from 'three';
import type { Surroundings } from '../../remote/surroundings';
import { EARTH_RADIUS } from '../../physics/facts';
import { clamp, DEG, lerp, smoothstep } from '../../world/math';
import { FOV_DEG } from '../../world/pose';
import type { TierSpec } from '../quality';
import { type AirUniforms, EVENLY, HAZE } from '../shaders/haze';
import {
	CLOUD_BASE,
	type CloudField,
	cloudShare,
	coverFactor,
	DRIFT,
	FIELD_SIZE,
	makeNadir,
	nadirOf,
	type NatureMaps
} from '../shaders/cover';
import type { View } from '../view';
import { wholePicture } from './sky';

/** As in the script that makes the pictures: half their width and the height of their middle. */
const HALF = 1.12;
const MIDDLE = 0.34;
const VIEWS = [-58, -22, -5, 7, 24, 50, 90] as const;
const KINDS = 8;
/** How far the clouds reach below and above the middle of their pictures, on average, for every view. */
const BELOW = [0.64, 0.475, 0.342, 0.364, 0.51, 0.65, 0.645] as const;
const ABOVE = [0.46, 0.2, 0.155, 0.17, 0.24, 0.365, 0.585] as const;

/**
 * Most clouds that are drawn one by one, how far away they are in metres, and how many pixels
 * wide one has to be: what is smaller is left out, so that the large ones can be seen from afar.
 */
const REACH = {
	high: { count: 4200, far: 300_000, pixels: 10 },
	medium: { count: 2400, far: 210_000, pixels: 13 },
	low: { count: 1000, far: 130_000, pixels: 20 }
} as const;
/** Share of that reach after which they begin to go over into the map. */
export const FADE_FROM = 0.72;

export const reachOf = (spec: TierSpec) =>
	spec.triangles > 500_000 ? REACH.high : spec.triangles > 200_000 ? REACH.medium : REACH.low;

export interface Picked {
	/** For every cloud, from far to near: east, up and south of the camera in metres, metres in a unit. */
	at: Float32Array;
	/** Column of its picture, and a half if it is mirrored; how much of it is there. */
	look: Float32Array;
	count: number;
	/** How many there were to choose from. */
	found: number;
	/** How deep the camera is inside a cloud: 0 outside, 1 in the middle of it. */
	inside: number;
}

const ROOM = 1 << 14;
const _order = new Uint32Array(ROOM);
const _found = new Float32Array(ROOM * 6);

/** What decides which clouds are in the picture. */
export interface Choice {
	/** Where the camera is: metres east and south of the place and above the sea. */
	x: number;
	z: number;
	height: number;
	time: number;
	far: number;
	/** Smallest width of a cloud as a share of its distance. */
	smallest: number;
	/** Most clouds to choose; those that are furthest away are left out first. */
	limit: number;
	/** Whether a ball around a point, in metres from the camera, can be in the picture. */
	seen(x: number, y: number, z: number, radius: number): boolean;
}

/** Chooses the clouds that can be in the picture and sorts them from far to near. */
export function pickClouds(field: CloudField, state: Surroundings, choice: Choice, out: Picked): void {
	const { height, far, smallest, seen } = choice;
	const wrap = (v: number) => v - Math.floor(v / FIELD_SIZE) * FIELD_SIZE;
	// The corner of the square the camera is over, as seen from the camera.
	const x0 = -wrap(choice.x - DRIFT.x * choice.time);
	const z0 = -wrap(choice.z - DRIFT.z * choice.time);
	const copies = Math.ceil(far / FIELD_SIZE);
	const middle = FIELD_SIZE / 2;
	const reach = far * far;
	const least = smallest * smallest;
	let found = 0;
	let inside = 0;
	for (let m = -copies; m <= copies && state.clouds > 0; m++)
		for (let n = -copies; n <= copies; n++) {
			const west = x0 + m * FIELD_SIZE;
			const north = z0 + n * FIELD_SIZE;
			// A square that is out of the picture or out of reach as a whole.
			const dx = Math.max(0, Math.abs(west + middle) - middle);
			const dz = Math.max(0, Math.abs(north + middle) - middle);
			const nearest = Math.hypot(dx, dz, Math.max(0, height - 2200));
			if (nearest > far) continue;
			const drop = ((west + middle) ** 2 + (north + middle) ** 2) / (2 * EARTH_RADIUS);
			if (!seen(west + middle, 1200 - height - drop, north + middle, FIELD_SIZE * 0.72)) continue;
			for (let i = 0; i < field.count; i++) {
				const scale = field.scale[i]!;
				// They are in the order of their size.
				if (1.8 * scale < smallest * nearest) break;
				// The cheap questions first; most clouds are out of the picture or too small.
				const x = west + field.x[i]!;
				const z = north + field.z[i]!;
				const flat = x * x + z * z;
				if (flat > reach) continue;
				const y = CLOUD_BASE + MIDDLE * scale - height - flat / (2 * EARTH_RADIUS);
				const away = flat + y * y;
				const width = 1.8 * scale;
				if (width * width <= least * away || away > reach) continue;
				if (!seen(x, y, z, scale * HALF)) continue;
				const cover = state.clouds * coverFactor(choice.x + x, choice.z + z);
				const there = cloudShare(field.strength[i]!, cover);
				const distance = Math.sqrt(away);
				const share = there * smoothstep(smallest, smallest * 1.35, width / distance);
				if (share <= 0.01) continue;
				// Deep inside by the shape of a low dome.
				const up = (y - 0.02 * scale) / (0.36 * scale);
				const depth = 1 - Math.sqrt(flat / (0.5 * scale * scale) + up * up);
				if (depth > 0) inside = Math.max(inside, smoothstep(0, 0.45, depth) * there);
				if (found >= ROOM) continue;
				// One that is only partly there is a smaller one, not a ghost.
				const size = lerp(0.3, 1, share);
				const at = found * 6;
				_found[at] = x;
				_found[at + 1] = y - MIDDLE * scale * (1 - size);
				_found[at + 2] = z;
				_found[at + 3] = scale * size;
				// Every second one is mirrored, so that the same shape is not met twice as often.
				_found[at + 4] = field.kind[i]! + (i % 2) * 0.5;
				_found[at + 5] = smoothstep(0, 0.12, share);
				// Sorted as one number: 18 bits of distance in steps of 2 m, 14 bits of place in the list.
				_order[found] = (Math.min(0x3ffff, Math.round(distance / 2)) << 14) | found;
				found++;
			}
		}
	const order = _order.subarray(0, found).sort();
	const count = Math.min(found, choice.limit, out.look.length / 2);
	for (let i = 0; i < count; i++) {
		const j = (order[count - 1 - i]! & (ROOM - 1)) * 6;
		for (let k = 0; k < 4; k++) out.at[i * 4 + k] = _found[j + k]!;
		out.look[i * 2] = _found[j + 4]!;
		out.look[i * 2 + 1] = _found[j + 5]!;
	}
	out.count = count;
	out.found = found;
	out.inside = inside;
}

export class Clouds {
	readonly #mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #veil: Mesh<BufferGeometry, ShaderMaterial>;
	readonly #uniforms;
	readonly #nadir = makeNadir();
	readonly #picked: Picked;
	readonly #at: InstancedBufferAttribute;
	readonly #look: InstancedBufferAttribute;
	#spec: TierSpec;

	constructor(
		scene: Scene,
		spec: TierSpec,
		readonly air: AirUniforms,
		readonly maps: NatureMaps
	) {
		this.#spec = spec;
		const max = REACH.high.count;
		this.#picked = {
			at: new Float32Array(max * 4),
			look: new Float32Array(max * 2),
			count: 0,
			found: 0,
			inside: 0
		};
		const geometry = new InstancedBufferGeometry();
		geometry.setAttribute(
			'position',
			new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)
		);
		geometry.setIndex([0, 1, 2, 0, 2, 3]);
		this.#at = new InstancedBufferAttribute(this.#picked.at, 4).setUsage(DynamicDrawUsage);
		this.#look = new InstancedBufferAttribute(this.#picked.look, 2).setUsage(DynamicDrawUsage);
		geometry.setAttribute('aAt', this.#at);
		geometry.setAttribute('aLook', this.#look);
		geometry.instanceCount = 0;
		this.#uniforms = {
			...air,
			uLights: { value: maps.lights },
			uShades: { value: maps.shades },
			uSea: { value: maps.sea },
			uEast: { value: this.#nadir.east },
			uUp: { value: this.#nadir.up },
			uSouth: { value: this.#nadir.south },
			uFar: { value: 1 },
			uInside: { value: 0 },
			/** Pixels that one unit of a picture covers at a distance of one unit. */
			uFocal: { value: 1 }
		};
		this.#mesh = new Mesh(
			geometry,
			new ShaderMaterial({
				transparent: true,
				depthWrite: false,
				defines: { SIX: maps.shades ? 1 : 0 },
				uniforms: this.#uniforms,
				vertexShader: /* glsl */ `
					attribute vec4 aAt;
					attribute vec2 aLook;
					uniform vec3 uEast, uUp, uSouth;
					uniform float uFar, uFocal;
					varying vec2 vTile;
					varying vec3 vAt;
					flat varying float vAway;
					flat varying vec4 vFit;
					flat varying vec3 vCell;
					flat varying vec3 vPlus, vMinus;
					flat varying vec3 vAirLight, vAirLeft;
					flat varying vec4 vHow;
					varying float vRaised;
					${HAZE}
					const float VIEW[${VIEWS.length}] = float[](${VIEWS.map((v) => v.toFixed(1)).join(', ')});
					const float BELOW[${VIEWS.length}] = float[](${BELOW.join(', ')});
					const float ABOVE[${VIEWS.length}] = float[](${ABOVE.join(', ')});
					void main() {
						vec3 toward = -normalize(aAt.xyz);
						float e = degrees(asin(clamp(toward.y, -1.0, 1.0)));
						int row = 0;
						for (int i = 1; i < ${VIEWS.length - 1}; i++) if (e > VIEW[i]) row = i;
						float blend = smoothstep(0.15, 0.85, (e - VIEW[row]) / (VIEW[row + 1] - VIEW[row]));
						// Upright, until it is seen from above, when north is up as in the map.
						vec3 upright = vec3(0.0, 1.0, 0.0) - toward * toward.y;
						vec3 flat_ = vec3(0.0, 0.0, -sign(toward.y));
						flat_ -= toward * dot(flat_, toward);
						vec3 up = normalize(mix(upright, flat_, smoothstep(60.0, 82.0, abs(e))));
						vec3 right = cross(up, toward);
						// No larger than the cloud is in this view, with a margin for the tallest and deepest.
						float below = mix(BELOW[row], BELOW[row + 1], blend), above = mix(ABOVE[row], ABOVE[row + 1], blend);
						vec2 corner = vec2(position.x, position.y < 0.0 ? -min(below + 0.22, 1.0) : min(above + 0.32, 1.0));
						vec3 p = aAt.xyz + (right * corner.x + up * corner.y) * ${HALF} * aAt.w;

						vRaised = (right.y * corner.x + up.y * corner.y) * ${HALF} + ${MIDDLE};
						vec3 sun = vec3(dot(uAirSun, uEast), dot(uAirSun, uUp), dot(uAirSun, uSouth));
						vec3 s = vec3(dot(sun, right), dot(sun, up), dot(sun, toward));
						float flip = fract(aLook.x) > 0.25 ? -1.0 : 1.0;
						s.x *= flip;
						vPlus = max(s, 0.0) * max(s, 0.0);
						vMinus = min(s, 0.0) * min(s, 0.0);

						vTile = vec2(corner.x * flip, -corner.y);
						vCell = vec3(floor(aLook.x), float(row), float(row + 1));
						// Both pictures are stretched so that the foot and the top of the cloud meet.
						vFit = vec4(BELOW[row] / below, BELOW[row + 1] / below, ABOVE[row] / above, ABOVE[row + 1] / above);

						float d = length(aAt.xyz);
						vec3 world = uEast * aAt.x + uUp * aAt.y + uSouth * aAt.z;
						vAirLight = airTo(world, vAirLeft);
						// A cloud that the camera is about to enter is gone before it is a flat picture.
						float alpha = aLook.y * smoothstep(0.3, 0.85, d / aAt.w) * (1.0 - smoothstep(${FADE_FROM} * uFar, uFar, d));
						// Texels are enlarged by this much; from there on finer shreds are added.
						float enlarged = uFocal * ${HALF} * aAt.w / d / 128.0;
						vHow = vec4(blend, alpha, smoothstep(1.2, 5.0, enlarged), aAt.w);
						vAt = p / d;
						vAway = d;
						vec3 at = uEast * p.x + uUp * p.y + uSouth * p.z;
						gl_Position = projectionMatrix * viewMatrix * vec4(at / uAirMetre, 1.0);
						gl_Position.z = clamp(gl_Position.z, -gl_Position.w * 0.99999, gl_Position.w * 0.999999);
					}`,
				fragmentShader: /* glsl */ `
					varying vec2 vTile;
					varying vec3 vAt;
					flat varying float vAway;
					flat varying vec4 vFit;
					flat varying vec3 vCell;
					flat varying vec3 vPlus, vMinus;
					flat varying vec3 vAirLight, vAirLeft;
					flat varying vec4 vHow;
					varying float vRaised;
					uniform sampler2D uLights, uShades, uSea;
					${HAZE}
					void main() {
						// What is below the horizon and further away than the water there is behind the Earth.
						float dive = -vAt.y / length(vAt);
						float root = dive * dive - 2.0 * uAirHeight / ${EARTH_RADIUS.toFixed(1)};
						if (dive > 0.0 && root > 0.0 && (dive - sqrt(root)) * ${EARTH_RADIUS.toFixed(1)} < vAway) discard;
						vec2 p = vTile;
						float fine = 0.5;
						if (vHow.z > 0.0) {
							vec2 at = vTile * vHow.w / 4600.0 + vCell.x * 0.37;
							fine = texture(uSea, at, 1.4).b;
							float other = texture(uSea, at.yx + 0.43, 1.4).b;
							p += (vec2(fine, other) - 0.5) * vHow.z * 0.045;
						}
						vec2 size = vec2(${(1 / KINDS).toFixed(6)}, ${(1 / VIEWS.length).toFixed(6)});
						vec2 fit = p.y > 0.0 ? vFit.xy : vFit.zw;
						vec2 uv = (vec2(p.x, clamp(p.y * fit.x, -0.99, 0.99)) * 0.5 + 0.5 + vCell.xy) * size;
						vec2 uv2 = (vec2(p.x, clamp(p.y * fit.y, -0.99, 0.99)) * 0.5 + 0.5 + vCell.xz) * size;
						vec4 a = mix(texture(uLights, uv), texture(uLights, uv2), vHow.x);
						float cover = smoothstep(mix(0.03, 0.3, vHow.z), 0.97, a.a + (fine - 0.5) * vHow.z * 0.6 * a.a * (1.0 - a.a) * 4.0) * vHow.y;
						if (cover < 0.004) discard;
						vec3 first = a.rgb * a.rgb;                  // right, left, above
						#if SIX
							vec3 b = mix(texture(uShades, uv).rgb, texture(uShades, uv2).rgb, vHow.x);
							vec3 second = b * b;                     // front, behind, below
						#else
							vec3 second = vec3(0.72, 0.36, 0.5) * mix(1.0, dot(first, vec3(0.7)), 0.6);
						#endif
						// The bright rim against the sun, without drawing an outline round every cloud.
						second.y = mix(second.y, 0.34, 0.45);
						float sun = dot(first, vec3(vPlus.x, vMinus.x, vPlus.y)) + dot(second, vec3(vPlus.z, vMinus.z, vMinus.y));
						// The sky lights it from above and all around, the sea a little from below.
						float sky = first.z * 0.5 + dot(first.xy + second.xy, vec2(0.16)) + second.z * 0.1;
						// Low down, the clouds around and the cloud itself take most of the light.
						float low = smoothstep(0.42, -0.04, vRaised);
						vec3 c = uSunLight * sun * 0.94 * (1.0 - 0.34 * low) + uSkyLight * sky * 0.66 * (1.0 - 0.22 * low);
						c = min(c, 0.93);
						gl_FragColor = vec4(c * vAirLeft + vAirLight, cover * uAirNatural);
						#include <colorspace_fragment>
					}`
			})
		);
		this.#mesh.frustumCulled = false;
		this.#mesh.visible = false;
		this.#mesh.renderOrder = -10;
		scene.add(this.#mesh);

		this.#veil = new Mesh(
			wholePicture(),
			new ShaderMaterial({
				transparent: true,
				depthWrite: false,
				depthTest: false,
				uniforms: this.#uniforms,
				vertexShader: /* glsl */ `
					varying vec3 vRay;
					void main() {
						vec2 p = (position.xy + projectionMatrix[2].xy) / vec2(projectionMatrix[0].x, projectionMatrix[1].y);
						vRay = transpose(mat3(viewMatrix)) * vec3(p, -1.0);
						gl_Position = vec4(position.xy, 0.0, 1.0);
					}`,
				fragmentShader: /* glsl */ `
					varying vec3 vRay;
					uniform float uInside;
					${HAZE}
					${EVENLY}
					void main() {
						vec3 ray = normalize(vRay);
						float up = dot(ray, uAirUp) * 0.5 + 0.5;
						float toSun = max(dot(ray, uAirSun), 0.0);
						vec3 c = uSunLight * (0.36 + 0.24 * up + 0.1 * toSun * toSun) + uSkyLight * 0.55;
						gl_FragColor = vec4(min(c, 0.9), uInside * uAirNatural);
						#include <colorspace_fragment>
						gl_FragColor.rgb = evenly(gl_FragColor.rgb);
					}`
			})
		);
		this.#veil.frustumCulled = false;
		this.#veil.visible = false;
		this.#veil.renderOrder = 50;
		scene.add(this.#veil);
	}

	set spec(spec: TierSpec) {
		this.#spec = spec;
	}

	/** Clouds drawn one by one in the last frame. */
	get count(): number {
		return this.#mesh.visible ? this.#picked.count : 0;
	}
	/** How many there would have been without the limit. */
	get found(): number {
		return this.#mesh.visible ? this.#picked.found : 0;
	}

	readonly #axes = { right: new Vector3(), up: new Vector3(), ahead: new Vector3() };

	update(view: View, state: Surroundings, time: number): void {
		const height = this.air.uAirHeight.value;
		const { count: limit, far, pixels } = reachOf(this.#spec);
		const on = this.air.uAirNatural.value > 0.002 && state.clouds > 0.001 && height < far;
		this.#mesh.visible = on;
		this.#veil.visible = false;
		if (!on) return;
		const nadir = nadirOf(view, state, this.#nadir);
		// The four sides of the picture, in the axes of the place.
		const half = Math.tan((FOV_DEG / 2) * DEG) / view.lens;
		const wide = (half * view.width) / view.height;
		const { right, up, ahead } = this.#axes;
		const local = (v: Vector3, out: Vector3) =>
			out.set(v.dot(nadir.east), v.dot(nadir.up), v.dot(nadir.south));
		local(view.right, right);
		local(view.up, up);
		local(view.back, ahead).negate();
		const middleX = -2 * view.shiftX * wide;
		const middleY = -2 * view.shiftY * half;
		const edgeX = Math.hypot(1, wide + Math.abs(middleX));
		const edgeY = Math.hypot(1, half + Math.abs(middleY));
		const seen = (x: number, y: number, z: number, radius: number) => {
			const depth = x * ahead.x + y * ahead.y + z * ahead.z;
			if (depth < -radius) return false;
			const across = x * right.x + y * right.y + z * right.z - middleX * depth;
			const over = x * up.x + y * up.y + z * up.z - middleY * depth;
			return (
				Math.abs(across) < wide * Math.max(depth, 0) + radius * edgeX &&
				Math.abs(over) < half * Math.max(depth, 0) + radius * edgeY
			);
		};
		const picked = this.#picked;
		const smallest = (pixels * 2 * half) / view.height;
		const { x, z } = nadir;
		pickClouds(this.maps.field, state, { x, z, height, time, far, smallest, limit, seen }, picked);
		this.#mesh.geometry.instanceCount = picked.count;
		this.#at.clearUpdateRanges();
		this.#at.addUpdateRange(0, picked.count * 4);
		this.#at.needsUpdate = true;
		this.#look.clearUpdateRanges();
		this.#look.addUpdateRange(0, picked.count * 2);
		this.#look.needsUpdate = true;
		const u = this.#uniforms;
		u.uFar.value = far;
		u.uFocal.value = (view.height * view.dpr) / 2 / half;
		u.uInside.value = clamp(lerp(0, 1.04, picked.inside), 0, 1);
		this.#veil.visible = picked.inside > 0.004;
		// In the middle of a cloud nothing else can be seen.
		if (u.uInside.value * u.uAirNatural.value > 0.999) this.#mesh.visible = false;
	}

	dispose(): void {
		for (const mesh of [this.#mesh, this.#veil]) {
			mesh.removeFromParent();
			mesh.geometry.dispose();
			mesh.material.dispose();
		}
	}
}
