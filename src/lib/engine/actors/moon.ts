import {
	Color,
	Mesh,
	Quaternion,
	type Scene,
	ShaderMaterial,
	SphereGeometry,
	type Texture,
	Vector3
} from 'three';
import { MOON_RADIUS } from '../../physics/facts';
import { MOON_POSITION, MOONWARD } from '../../world/layout';
import { smoothstep } from '../../world/math';
import { color } from '../palette';
import { type Daylight, PAPER_LIGHT } from '../shaders/space';
import { flatGray, loadMap } from '../textures';
import type { View } from '../view';

/** The Moon at its mean distance, its near side turned to the Earth. */
export class Moon {
	readonly #mesh: Mesh;
	readonly #material: ShaderMaterial;
	#texture: Texture = flatGray(150);
	#loading: Promise<void> | null = null;
	#disposed = false;

	constructor(
		scene: Scene,
		readonly maxTexture: number,
		readonly onLoad: () => void
	) {
		this.#material = new ShaderMaterial({
			uniforms: {
				uMap: { value: this.#texture },
				uLight: { value: new Vector3() },
				uDark: { value: color('steel') },
				uPale: { value: color('paper') },
				uShown: { value: 1 },
				uNight: { value: 0 },
				uFill: { value: 0 },
				uSun: { value: new Vector3(1, 0, 0) },
				uMare: { value: new Color('#3d3f40') },
				uRegolith: { value: new Color('#b5b3ab') }
			},
			vertexShader: /* glsl */ `
				varying vec3 vN, vW;
				void main() {
					vN = position;
					vW = normalize(mat3(modelMatrix) * position);
					gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
				}`,
			fragmentShader: /* glsl */ `
				varying vec3 vN, vW;
				uniform sampler2D uMap;
				uniform vec3 uLight, uDark, uPale, uSun, uMare, uRegolith;
				uniform float uNight, uFill, uShown;
				void main() {
					vec3 n = normalize(vN);
					vec2 uv = vec2(atan(-n.z, n.x) / 6.283185307 + 0.5, asin(clamp(n.y, -1.0, 1.0)) / 3.141592654 + 0.5);
					vec2 dx = dFdx(uv), dy = dFdy(uv);
					dx.x -= round(dx.x);
					dy.x -= round(dy.x);
					float t = textureGrad(uMap, uv, dx, dy).r;
					float light = smoothstep(-0.5, 1.0, dot(normalize(vW), uLight));
					vec3 c = mix(uDark, uPale, smoothstep(0.05, 0.95, t) * 0.8 + 0.08);
					gl_FragColor = vec4(mix(uPale, c * mix(0.42, 1.0, light), uShown), 1.0);
					if (uNight > 0.0) {
						// No air, so no soft end of the day. Dust sends light back evenly up to the edge of the disc.
						float day = smoothstep(-0.02, 0.55, dot(normalize(vW), uSun));
						vec3 night = mix(uMare, uRegolith, smoothstep(0.05, 0.95, t));
						night *= 0.012 + day + 0.35 * uFill * light;
						// No darker than the sky behind it, or the dark side would look like a hole.
						night += vec3(0.0024, 0.0033, 0.0052) * (1.0 - smoothstep(0.0, 0.3, day));
						vec3 k = mix(pow(gl_FragColor.rgb, vec3(1.0 / 3.0)), pow(night, vec3(1.0 / 3.0)), uNight);
						gl_FragColor.rgb = k * k * k;
					}
					#include <colorspace_fragment>
				}`
		});
		this.#mesh = new Mesh(new SphereGeometry(1, 64, 48), this.#material);
		this.#mesh.frustumCulled = false;
		// Longitude 0 faces the Earth.
		const toEarth = MOONWARD.along.clone().negate();
		this.#mesh.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(1, 0, 0), toEarth));
		scene.add(this.#mesh);
	}

	load(): Promise<void> {
		this.#loading ??= loadMap('moon', this.maxTexture, { wrap: true }).then((t) => {
			if (this.#disposed) return t.dispose();
			this.#texture.dispose();
			this.#texture = t;
			this.#material.uniforms.uMap!.value = t;
			this.onLoad();
		});
		this.#loading.catch(() => (this.#loading = null));
		return this.#loading;
	}

	/**
	 * `light` takes the Moon into dark space, lit by the Sun; without it it is as printed on paper.
	 * It is `away` where something else is measured: its distance would look shorter from the side.
	 */
	update(view: View, light: Daylight = PAPER_LIGHT, away = false): void {
		const distance = view.position.distanceTo(MOON_POSITION);
		const pixels = (2 * MOON_RADIUS) / view.metresPerPixel(distance);
		// Beside a globe that fills the window it would be a stray grey ball, so on paper it takes shape
		// only as the view widens. In dark space it is where it is.
		const shown = Math.max(light.night, smoothstep(6e7, 1e8, view.altitude));
		this.#mesh.visible = !away && shown > 0.002 && view.altitude > 2e6 && pixels > 0.5;
		if (!this.#mesh.visible) return;
		if (view.altitude > 4e7) void this.load();
		view.place(this.#mesh, MOON_POSITION, null, view.farUnit, MOON_RADIUS);
		this.#material.uniforms.uShown!.value = shown;
		this.#material.uniforms.uNight!.value = light.night;
		this.#material.uniforms.uFill!.value = light.fill;
		this.#material.uniforms.uSun!.value.copy(light.sun);
		this.#material.uniforms
			.uLight!.value.copy(view.right)
			.multiplyScalar(-0.5)
			.addScaledVector(view.up, 0.55)
			.addScaledVector(view.back, 0.67)
			.normalize();
	}

	dispose(): void {
		this.#disposed = true;
		this.#mesh.removeFromParent();
		this.#mesh.geometry.dispose();
		this.#material.dispose();
		this.#texture.dispose();
	}
}
