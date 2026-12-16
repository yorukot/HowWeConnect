/**
 * The sky, in one pass over the whole picture.
 *
 * Its colour is that of the air on each line of sight (`shaders/haze.ts`): pale above the
 * horizon and blue overhead at the surface, deep blue over a bright edge at cruising height, a thin
 * layer along the curve of the Earth above that. As the camera climbs, it gives way to the
 * paper that the globe of the earlier parts stands on. Below the horizon it draws nothing.
 */
import { BufferAttribute, BufferGeometry, Mesh, type Scene, ShaderMaterial, Vector2 } from 'three';
import type { Surroundings } from '../../remote/surroundings';
import { EARTH_RADIUS } from '../../physics/facts';
import { smoothstep } from '../../world/math';
import { type AirUniforms, EVENLY, HAZE } from '../shaders/haze';
import { makeNadir, nadirOf, type NatureMaps } from '../shaders/cover';
import type { View } from '../view';

/** Metres above the sea at which the thin high cloud lies, above the aircraft. */
const CIRRUS = 11_900;
const DRIFT = { x: 21, z: -6 };
/** Metres after which its two patterns repeat. */
const SIZES = [61_000, 143_000] as const;

/** A triangle that covers the picture. */
export function wholePicture(): BufferGeometry {
	const geometry = new BufferGeometry();
	geometry.setAttribute(
		'position',
		new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)
	);
	return geometry;
}

export class Sky {
	readonly #mesh: Mesh<BufferGeometry, ShaderMaterial>;
	readonly #nadir = makeNadir();
	readonly #uniforms;

	constructor(
		scene: Scene,
		readonly air: AirUniforms,
		maps: NatureMaps
	) {
		this.#uniforms = {
			...air,
			uHorizon: { value: 0 },
			uFoam: { value: maps.sea },
			uCirrus: { value: 0 },
			uThinAt: { value: [new Vector2(), new Vector2()] },
			uEast: { value: this.#nadir.east },
			uSouth: { value: this.#nadir.south }
		};
		this.#mesh = new Mesh(
			wholePicture(),
			new ShaderMaterial({
				transparent: true,
				depthWrite: false,
				uniforms: this.#uniforms,
				vertexShader: /* glsl */ `
					varying vec3 vRay;
					void main() {
						vec2 p = (position.xy + projectionMatrix[2].xy) / vec2(projectionMatrix[0].x, projectionMatrix[1].y);
						vRay = transpose(mat3(viewMatrix)) * vec3(p, -1.0);
						// As far away as anything can be, so that what stands in front is not drawn twice.
						gl_Position = vec4(position.xy, 0.9999999, 1.0);
					}`,
				fragmentShader: /* glsl */ `
					varying vec3 vRay;
					uniform float uHorizon, uCirrus;
					uniform sampler2D uFoam;
					uniform vec2 uThinAt[2];
					uniform vec3 uEast, uSouth;
					${HAZE}
					${EVENLY}
					void main() {
						vec3 ray = normalize(vRay);
						float mu = dot(ray, uAirUp);
						float above = (mu - uHorizon) / max(fwidth(mu), 1e-7);
						// One pixel further down than the sea reaches up, so that no seam is left.
						float alpha = clamp(above + 2.0, 0.0, 1.0) * uAirNatural;
						if (alpha <= 0.0) discard;
						vec3 c = skyColor(ray);
						if (uCirrus > 0.001 && mu > 0.0) {
							float rise = ${CIRRUS.toFixed(1)} - uAirHeight;
							float far = 2.0 * rise / (mu + sqrt(mu * mu + 2.0 * rise / EARTH));
							vec2 p = vec2(dot(ray, uEast), dot(ray, uSouth)) * far;
							vec2 a = texture(uFoam, uThinAt[0] + p / ${SIZES[0].toFixed(1)} * vec2(0.35, 1.0)).gb;
							float b = texture(uFoam, uThinAt[1] + p.yx / ${SIZES[1].toFixed(1)} * vec2(1.0, 0.3)).b;
							// Combed threads in wide, uneven bands.
							float thin = smoothstep(0.48, 1.25, b + 0.45 * (a.x - 0.5) + 0.5 * a.y * b);
							float toSun = max(dot(ray, uAirSun), 0.0);
							vec3 ice = uSunLight * (0.86 + 0.14 * toSun * toSun * toSun) + uSkyLight * 0.3;
							vec3 left, light = airTo(ray * far, left);
							c = mix(c, ice * left + light, thin * uCirrus * 0.55 * smoothstep(0.015, 0.12, mu));
						}
						gl_FragColor = vec4(c, alpha);
						#include <colorspace_fragment>
						gl_FragColor.rgb = evenly(gl_FragColor.rgb);
					}`
			})
		);
		this.#mesh.frustumCulled = false;
		this.#mesh.visible = false;
		this.#mesh.renderOrder = -50;
		scene.add(this.#mesh);
	}

	update(view: View, state: Surroundings, time: number): void {
		const u = this.#uniforms;
		const height = this.air.uAirHeight.value;
		this.#mesh.visible = this.air.uAirNatural.value > 0.002;
		if (!this.#mesh.visible) return;
		const r = EARTH_RADIUS / (EARTH_RADIUS + height);
		u.uHorizon.value = -Math.sqrt(Math.max(0, 1 - r * r));
		// It is seen from below only; on the way up through it, it is gone before it is reached.
		u.uCirrus.value = state.cirrus * smoothstep(CIRRUS - 1600, CIRRUS - 5000, height);
		if (u.uCirrus.value <= 0.001) return;
		const { x, z } = nadirOf(view, state, this.#nadir);
		const [a, b] = u.uThinAt.value as [Vector2, Vector2];
		const part = (v: number) => v - Math.floor(v);
		const [px, pz] = [x - DRIFT.x * time, z - DRIFT.z * time];
		a.set(part((px / SIZES[0]) * 0.35), part(pz / SIZES[0]));
		b.set(part(pz / SIZES[1]), part((px / SIZES[1]) * 0.3));
	}

	dispose(): void {
		this.#mesh.removeFromParent();
		this.#mesh.geometry.dispose();
		this.#mesh.material.dispose();
	}
}
