/**
 * The air: what colour it has in a direction, and how things fade into it with distance.
 *
 * Two kinds of air lie over a round Earth, both thinner with height: clean air, which scatters
 * blue, and a whitish haze close to the sea. How much of each lies on a line of sight has a
 * closed form (an approximation of Chapman's function), so the sky, the haze in front of a
 * mountain and the edge of the Earth are the same few lines of arithmetic, and the sea meets
 * the sky in the same colour. Nothing is stepped through and no table is needed.
 *
 * Colours are tuned to the paper of this site, not to a photometer: the sky is quieter and
 * lighter than a camera would record it.
 *
 *     const air = airUniforms();                 // one for the whole stage
 *     setAir(air, view, surroundings);           // every frame, before anything is drawn
 *     wearAir(material, air);                    // once for every material of a model
 */
import { Color, Material, Vector3 } from 'three';
import { EARTH_RADIUS } from '../../physics/facts';
import { mountainous, naturalOf, sunOf, type Surroundings } from '../../remote/surroundings';
import { clamp, lerp, loglerp, smoothstep } from '../../world/math';
import type { View } from '../view';

/** Heights in metres at which the two kinds of air have thinned to a third. */
export const CLEAR_SCALE = 8000;
export const MIST_SCALE = 1300;
/** How much less red, green and blue a thin veil of mist sends back than a thick one: far hills are blue. */
const THIN = [0.45, 0.24, 0] as const;
/** Scattering of clean air at sea level for red, green and blue, per metre. */
const CLEAR = [8.8e-6, 16.9e-6, 26e-6] as const;
/** What is left of clean air and of haze where one looks down on land from high up, and how steeply that is. */
const THINNED = [0.24, 0.5] as const;
const STEEP = [0.03, 0.42] as const;

export const airUniforms = () => ({
	/** Straight up at the camera, and towards the sun, in the axes of the scene. */
	uAirUp: { value: new Vector3(0, 1, 0) },
	uAirSun: { value: new Vector3(0, 1, 0) },
	/** Metres of the camera above the sea, and metres in one unit of the scene. */
	uAirHeight: { value: 1 },
	uAirMetre: { value: 1 },
	/** Scattering of the haze at sea level per metre. */
	uAirHaze: { value: 1e-4 },
	/** 0 paper, 1 nature. */
	uAirNatural: { value: 0 },
	/** How much thinner the air is for who looks down on land from high up. */
	uAirThin: { value: 0 },
	/** Light that endless clean air and endless haze would send, and what is behind the air. */
	uAirClear: { value: new Color() },
	uAirMist: { value: new Color() },
	uAirSpace: { value: new Color() },
	/** Light of the sun on white matter at the surface, and of the whole sky. */
	uSunLight: { value: new Color() },
	uSkyLight: { value: new Color() }
});
export type AirUniforms = ReturnType<typeof airUniforms>;

const _tint = new Color();

/** Call once a frame, before the actors are updated. */
export function setAir(u: AirUniforms, view: View, s: Surroundings): void {
	u.uAirUp.value.copy(view.position).normalize();
	sunOf(s, u.uAirSun.value);
	u.uAirHeight.value = Math.max(0.1, view.altitude - s.level);
	u.uAirMetre.value = view.nearUnit;
	u.uAirHaze.value = loglerp(1.6e-5, 4.2e-4, clamp(s.haze, 0, 1));
	u.uAirNatural.value = naturalOf(s, view.altitude - s.level);
	// Dark valleys under all of the blue would look like water.
	u.uAirThin.value = s.land * mountainous(s) * smoothstep(4000, 14_000, view.altitude);
	// A low sun is warmer and weaker; the blue of the sky stays.
	const high = smoothstep(0, 32, s.sunHeight);
	const day = smoothstep(-5, 22, s.sunHeight);
	u.uAirClear.value.setRGB(lerp(0.55, 0.715, day), lerp(0.62, 0.785, day), lerp(0.7, 0.85, day));
	u.uAirMist.value
		.setRGB(0.8, 0.845, 0.865)
		.lerp(_tint.setRGB(0.86, 0.78, 0.69), 0.75 * (1 - high))
		.multiplyScalar(lerp(0.6, 1, day));
	// Half way to the paper a dark sky would be grey; it becomes a lighter blue before it fades.
	const faint = 1 - smoothstep(0.6, 1, u.uAirNatural.value);
	u.uAirSpace.value.setRGB(0.03, 0.064, 0.118).lerp(_tint.setRGB(0.08, 0.17, 0.33), faint);
	u.uSunLight.value
		.setRGB(1, lerp(0.8, 0.965, high), lerp(0.58, 0.9, high))
		.multiplyScalar(lerp(0.4, 1, day));
	u.uSkyLight.value.setRGB(0.3, 0.385, 0.47).multiplyScalar(lerp(0.45, 1, day));
}

/** Metres of air as dense as at the sea that lie on the way out of the atmosphere. */
export function airColumn(scale: number, height: number, mu: number): number {
	const x = (EARTH_RADIUS + height) / scale;
	const c = Math.sqrt(1.5708 * x);
	const out = (c / (c * Math.abs(mu) + 1)) * Math.exp(-height / scale);
	if (mu >= 0) return scale * out;
	const ground = EARTH_RADIUS / scale;
	const lowest = Math.max(0, Math.sqrt(Math.max(0, 1 - mu * mu)) * x - ground);
	return scale * (2 * Math.sqrt(1.5708 * (lowest + ground)) * Math.exp(-lowest) - out);
}

function scattered(
	u: AirUniforms,
	direction: Vector3,
	clear: number,
	mist: number,
	behind: Color,
	out: Color
): Color {
	const toSun = direction.dot(u.uAirSun.value);
	const [a, b] = [u.uAirClear.value, u.uAirMist.value];
	const glow = 0.94 + 0.16 * Math.max(0, toSun) ** 4;
	const side = 0.92 + 0.12 * toSun * toSun;
	const haze = u.uAirHaze.value * mist;
	const thin = Math.exp(-1.5 * haze);
	const one = (blue: number, ca: number, cb: number, back: number, less: number) => {
		const t = blue * clear;
		const all = Math.max(t + haze, 1e-9);
		const left = Math.exp(-all);
		return ((ca * side * t + cb * (1 - less * thin) * glow * haze) / all) * (1 - left) + back * left;
	};
	return out.setRGB(
		one(CLEAR[0], a.r, b.r, behind.r, THIN[0]),
		one(CLEAR[1], a.g, b.g, behind.g, THIN[1]),
		one(CLEAR[2], a.b, b.b, behind.b, THIN[2])
	);
}

/** Colour of the air in a direction, as the sky shows it; linear, before it is mixed with paper. */
export function skyColor(u: AirUniforms, direction: Vector3, out = new Color()): Color {
	const mu = direction.dot(u.uAirUp.value);
	const h = u.uAirHeight.value;
	return scattered(
		u,
		direction,
		airColumn(CLEAR_SCALE, h, mu),
		airColumn(MIST_SCALE, h, mu),
		u.uAirSpace.value,
		out
	);
}

const _ray = new Vector3();
/** A colour as it looks from the camera when it is `offset` metres away from it. */
export function throughAir(u: AirUniforms, tint: Color, offset: Vector3, out = new Color()): Color {
	const d = Math.max(offset.length(), 1e-3);
	const ray = _ray.copy(offset).divideScalar(d);
	const h = u.uAirHeight.value;
	const mu = ray.dot(u.uAirUp.value);
	const beyond = h * (2 * EARTH_RADIUS + h) + 2 * (EARTH_RADIUS + h) * mu * d + d * d;
	const r = Math.sqrt(EARTH_RADIUS * EARTH_RADIUS + beyond);
	const there = Math.max(0, beyond / (EARTH_RADIUS + r));
	const muThere = ((EARTH_RADIUS + h) * mu + d) / r;
	// Counted from the lower end upwards, where both columns are short.
	const between = (scale: number) =>
		Math.max(
			0,
			there < h
				? airColumn(scale, there, -muThere) - airColumn(scale, h, -mu)
				: airColumn(scale, h, mu) - airColumn(scale, there, muThere)
		);
	const thin = u.uAirThin.value * smoothstep(...STEEP, -mu);
	const [clear, mist] = [lerp(1, THINNED[0], thin), lerp(1, THINNED[1], thin)];
	const faded = scattered(u, ray, clear * between(CLEAR_SCALE), mist * between(MIST_SCALE), tint, out);
	const k = u.uAirNatural.value;
	return out.setRGB(lerp(tint.r, faded.r, k), lerp(tint.g, faded.g, k), lerp(tint.b, faded.b, k));
}

const f = (x: number) => (Number.isInteger(x) ? x.toFixed(1) : String(x));

/**
 * GLSL for vertex or fragment shaders.
 *
 * - `vec3 skyColor(vec3 direction)`: the sky, not yet mixed with paper.
 * - `vec3 skyFrom(float height, vec3 direction)`: the same from another height, as water mirrors it.
 * - `vec3 throughAir(vec3 color, vec3 offset)`: a colour as seen from the camera when the thing is
 *   `offset` metres away (axes of the scene). In the near layer, where the camera is at 0, that is
 *   `(modelMatrix * vec4(position, 1.0)).xyz * uAirMetre`.
 * - `vec3 airTo(vec3 offset, out vec3 left)`: the air alone, also where nature is not complete, for
 *   materials that fade as a whole.
 * - `vec3 airBetween(vec3 offset, out vec3 left)`: throughAir taken apart, for a vertex shader. It returns
 *   the light of the air; what is left of the thing is in `left`, so that color * left + light.
 */
export const HAZE = /* glsl */ `
uniform vec3 uAirUp, uAirSun, uAirClear, uAirMist, uAirSpace, uSunLight, uSkyLight;
uniform float uAirHeight, uAirMetre, uAirHaze, uAirNatural, uAirThin;
const float EARTH = ${f(EARTH_RADIUS)};
const vec3 AIR_BLUE = vec3(${CLEAR.map(f).join(', ')});
float airColumn(float scale, float h, float mu) {
	float x = (EARTH + h) / scale;
	float c = sqrt(1.5708 * x);
	float outward = c / (c * abs(mu) + 1.0) * exp(-h / scale);
	if (mu >= 0.0) return scale * outward;
	float ground = EARTH / scale;
	float lowest = max(sqrt(max(1.0 - mu * mu, 0.0)) * x - ground, 0.0);
	return scale * (2.0 * sqrt(1.5708 * (lowest + ground)) * exp(-lowest) - outward);
}
vec3 airLight(vec3 direction, float clear, float mist, out vec3 left) {
	float toSun = dot(direction, uAirSun);
	float forward = max(toSun, 0.0);
	forward *= forward;
	vec3 blue = AIR_BLUE * clear;
	float haze = uAirHaze * mist;
	vec3 all = max(blue + haze, 1e-9);
	left = exp(-all);
	vec3 mistLight = uAirMist * (1.0 - vec3(${THIN.map(f).join(', ')}) * exp(-1.5 * haze));
	return (uAirClear * (0.92 + 0.12 * toSun * toSun) * blue + mistLight * (0.94 + 0.16 * forward * forward) * haze)
		/ all * (1.0 - left);
}
vec3 skyFrom(float height, vec3 direction) {
	float mu = dot(direction, uAirUp);
	vec3 left;
	vec3 light = airLight(direction, airColumn(${f(CLEAR_SCALE)}, height, mu), airColumn(${f(MIST_SCALE)}, height, mu), left);
	return light + uAirSpace * left;
}
vec3 skyColor(vec3 direction) {
	return skyFrom(uAirHeight, direction);
}
vec3 airTo(vec3 offset, out vec3 left) {
	float d = max(length(offset), 1e-3);
	vec3 ray = offset / d;
	float h = uAirHeight;
	float mu = dot(ray, uAirUp);
	float beyond = h * (2.0 * EARTH + h) + 2.0 * (EARTH + h) * mu * d + d * d;
	float r = sqrt(EARTH * EARTH + beyond);
	float there = max(beyond / (EARTH + r), 0.0);
	float muThere = ((EARTH + h) * mu + d) / r;
	vec2 between = there < h
		? vec2(airColumn(${f(CLEAR_SCALE)}, there, -muThere) - airColumn(${f(CLEAR_SCALE)}, h, -mu),
			airColumn(${f(MIST_SCALE)}, there, -muThere) - airColumn(${f(MIST_SCALE)}, h, -mu))
		: vec2(airColumn(${f(CLEAR_SCALE)}, h, mu) - airColumn(${f(CLEAR_SCALE)}, there, muThere),
			airColumn(${f(MIST_SCALE)}, h, mu) - airColumn(${f(MIST_SCALE)}, there, muThere));
	between = max(between, 0.0);
	between *= mix(vec2(1.0), vec2(${THINNED.map(f).join(', ')}), uAirThin * smoothstep(${STEEP.map(f).join(', ')}, -mu));
	return airLight(ray, between.x, between.y, left);
}
vec3 throughAir(vec3 color, vec3 offset) {
	vec3 left;
	vec3 light = airTo(offset, left);
	return mix(color, color * left + light, uAirNatural);
}
vec3 airBetween(vec3 offset, out vec3 left) {
	vec3 light = airTo(offset, left);
	left = mix(vec3(1.0), left, uAirNatural);
	return light * uAirNatural;
}
`;

/** For fragment shaders: `vec3 evenly(vec3 srgb)` takes the steps out of soft gradients. After `colorspace_fragment`. */
export const EVENLY = /* glsl */ `
vec3 evenly(vec3 srgb) {
	return srgb + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
}
`;

/**
 * Lets a material of three.js fade into the air with distance. Works for single, instanced and
 * batched meshes in the near layer, and keeps whatever `onBeforeCompile` did before.
 */
export function wearAir<M extends Material>(material: M, air: AirUniforms): M {
	const before = material.onBeforeCompile;
	const named = material.customProgramCacheKey !== Material.prototype.customProgramCacheKey;
	const key = `${named ? material.customProgramCacheKey() : before.toString()}|air`;
	material.onBeforeCompile = function (shader, renderer) {
		before.call(this, shader, renderer);
		Object.assign(shader.uniforms, air);
		shader.vertexShader = shader.vertexShader
			.replace('#include <common>', `#include <common>\nvarying vec3 vAirLight, vAirLeft;\n${HAZE}`)
			.replace(
				'#include <project_vertex>',
				/* glsl */ `#include <project_vertex>
				vec4 airAt = vec4(transformed, 1.0);
				#ifdef USE_BATCHING
					airAt = batchingMatrix * airAt;
				#endif
				#ifdef USE_INSTANCING
					airAt = instanceMatrix * airAt;
				#endif
				vAirLight = airBetween((modelMatrix * airAt).xyz * uAirMetre, vAirLeft);`
			);
		shader.fragmentShader = shader.fragmentShader
			.replace('#include <common>', '#include <common>\nvarying vec3 vAirLight, vAirLeft;')
			.replace(
				'#include <colorspace_fragment>',
				'gl_FragColor.rgb = gl_FragColor.rgb * vAirLeft + vAirLight;\n#include <colorspace_fragment>'
			);
	};
	material.customProgramCacheKey = () => key;
	material.needsUpdate = true;
	return material;
}
