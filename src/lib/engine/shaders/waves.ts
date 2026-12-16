/**
 * The waves of the sea, as one function of position and time.
 *
 * Whoever draws the surface from above, the water from below or a thing that floats uses this
 * file, so that all of them mean the same surface. The function exists twice, as `waveAt` in
 * TypeScript and as `waveAt` in GLSL, and a test holds both together.
 *
 * Positions are metres in the local frame of a place: x east, z south, with the still water
 * at height 0. The surface is a height above every point (nothing is moved sideways), the sum
 * of ten waves with directions and lengths of a wind sea, whose crests are a little sharper
 * than their troughs. Every wave runs at the speed that its length has in deep water.
 *
 * For the shader, the phases are worked out on the CPU in double precision at an anchor, any
 * point near the camera, and `p` is counted from there; so it does not matter how far from
 * the origin of its place the camera is.
 *
 *     const u = waveUniforms();
 *     setWaves(u, swell, x0, z0, time);       // every frame
 *     vec3 w = waveAt(p, grain);              // GLSL: p = (x - x0, z - z0)
 *     waveAt(swell, x, z, time, out);         // TypeScript: the same surface
 */
import { Vector3, Vector4 } from 'three';
import { DEG, saturate } from '../../world/math';

export interface Swell {
	/** Significant height in metres: the mean of the highest third, from trough to crest. */
	height: number;
	/** Metres from crest to crest of the strongest waves. */
	length: number;
	/** Compass bearing towards which the waves run, in degrees. */
	toward: number;
}
// Height can change while the sea is in the picture. Another length or direction is another
// pattern of waves, so those two should change only where single waves cannot be seen.

/** A moderate wind of about 8 m/s on the open ocean. */
export const OPEN_SEA: Readonly<Swell> = { height: 2, length: 76, toward: 80 };

const GRAVITY = 9.81;
const TURN = 2 * Math.PI;

/** Length as a share of the strongest, bearing against the mean in degrees, phase in turns. */
const PARTS: readonly (readonly [number, number, number])[] = [
	[1.79, 7, 0.11],
	[1.37, -13, 0.63],
	[1.13, 16, 0.37],
	[0.94, -5, 0.91],
	[0.77, -27, 0.05],
	[0.63, 25, 0.48],
	[0.5, -39, 0.77],
	[0.385, 11, 0.29],
	[0.285, 44, 0.56],
	[0.2, -20, 0.83]
];
export const WAVE_COUNT = PARTS.length;

/** Amplitudes in metres for a significant height of 1 m, from the JONSWAP spectrum. */
const AMPLITUDES: readonly number[] = (() => {
	const frequency = PARTS.map(([length]) => 1 / Math.sqrt(length));
	const energy = frequency.map((f, i) => {
		const lower = i ? (frequency[i - 1]! + f) / 2 : f - (frequency[1]! - f) / 2;
		const upper = i < WAVE_COUNT - 1 ? (frequency[i + 1]! + f) / 2 : f + (f - frequency[i - 1]!) / 2;
		const peak = Math.exp(-((f - 1) ** 2) / (2 * (f > 1 ? 0.09 : 0.07) ** 2));
		return f ** -5 * Math.exp(-1.25 * f ** -4) * 2.2 ** peak * (upper - lower);
	});
	// A sea of significant height H has the variance (H / 4)².
	const scale = 1 / 16 / energy.reduce((a, b) => a + b, 0);
	return energy.map((e) => Math.sqrt(2 * e * scale));
})();

/** x and z: wave number towards which it runs, in radians a metre; y: amplitude; w: phase at x = z = 0. */
function part(swell: Swell, i: number, time: number, out: Vector4): Vector4 {
	const [share, aside, phase] = PARTS[i]!;
	const k = TURN / (share * swell.length);
	const bearing = (swell.toward + aside) * DEG;
	const turns = phase - (Math.sqrt(GRAVITY * k) * time) / TURN;
	return out.set(
		Math.sin(bearing) * k,
		AMPLITUDES[i]! * swell.height,
		-Math.cos(bearing) * k,
		(turns - Math.floor(turns)) * TURN
	);
}

const _part = new Vector4();

/**
 * Height of the surface in metres (x) and its slope towards the east (y) and the south (z),
 * at a place and a time in seconds.
 * @param share what is left of the waves there, see `waveShare`
 */
export function waveAt(
	swell: Swell,
	x: number,
	z: number,
	time: number,
	out = new Vector3(),
	share = 1
): Vector3 {
	out.set(0, 0, 0);
	for (let i = 0; i < WAVE_COUNT; i++) {
		const p = part(swell, i, time, _part);
		const phase = p.x * x + p.z * z + p.w;
		const sharp = 0.5 * Math.hypot(p.x, p.z) * p.y;
		const slope = -p.y * (Math.sin(phase) + 2 * sharp * Math.sin(2 * phase));
		out.x += p.y * (Math.cos(phase) + sharp * Math.cos(2 * phase));
		out.y += p.x * slope;
		out.z += p.z * slope;
	}
	return out.multiplyScalar(share);
}

/** Normal of the surface in the local frame, from what `waveAt` returns. */
export const waveNormal = (w: Vector3, out = new Vector3()): Vector3 => out.set(-w.y, 1, -w.z).normalize();

/**
 * What the sea floor leaves of the waves: 1 in deep water, 0 where the land begins. Multiply
 * height and slopes by it.
 * @param depth of the still water in metres
 */
export const waveShare = (swell: Swell, depth: number): number => {
	const t = saturate(depth / Math.max(0.01, 2.5 * swell.height));
	return t * (2 - t);
};

export const waveUniforms = () => ({
	uWave: { value: Array.from({ length: WAVE_COUNT }, () => new Vector4()) },
	uWaveHeight: { value: 0 }
});
export type WaveUniforms = ReturnType<typeof waveUniforms>;

/** @param x0 @param z0 the anchor from which the shader counts, in metres of the local frame */
export function setWaves(u: WaveUniforms, swell: Swell, x0: number, z0: number, time: number): void {
	u.uWaveHeight.value = swell.height;
	u.uWave.value.forEach((w, i) => {
		part(swell, i, time, w);
		w.w = (w.w + w.x * x0 + w.z * z0) % TURN;
	});
}

/**
 * GLSL for vertex and fragment shaders, WebGL 2.
 *
 * - `vec3 waveAt(vec2 p, float grain)`: height, slope east, slope south, at `p` metres (east,
 *   south) from the anchor. `grain` is the size in metres of what can be told apart there (the
 *   distance between vertices, the width of a pixel); shorter waves are left out. 0 for all.
 * - `vec3 waveAt(vec2 p, float grain, out float lost)`: also the mean square of the slopes that
 *   were left out, which belong to the roughness of the water.
 * - `vec3 waveNormal(vec3 w)`: normal in the local frame (x east, y up, z south).
 * - `float waveShare(float depth)`: what the sea floor leaves of height and slopes.
 */
export const WAVES = /* glsl */ `
uniform vec4 uWave[${WAVE_COUNT}];
uniform float uWaveHeight;
vec3 waveAt(vec2 p, float grain, out float lost) {
	vec3 sum = vec3(0.0);
	lost = 0.0;
	for (int i = 0; i < ${WAVE_COUNT}; i++) {
		vec4 w = uWave[i];
		float k = length(w.xz);
		float steep = k * w.y;
		// Gone before there are fewer than two samples to a wave.
		float here = 1.0 - smoothstep(0.9, 2.6, grain * k);
		lost += 0.5 * steep * steep * (1.0 - here * here);
		if (here <= 0.0) continue;
		float phase = dot(w.xz, p) + w.w;
		float s = sin(phase), c = cos(phase);
		float a = w.y * here;
		// The second term makes crests sharper and troughs flatter: cos 2φ = 2c² − 1, sin 2φ = 2sc.
		sum.x += a * (c + 0.5 * steep * (2.0 * c * c - 1.0));
		sum.yz -= w.xz * (a * s * (1.0 + 2.0 * steep * c));
	}
	return sum;
}
vec3 waveAt(vec2 p, float grain) {
	float lost;
	return waveAt(p, grain, lost);
}
vec3 waveNormal(vec3 w) { return normalize(vec3(-w.y, 1.0, -w.z)); }
float waveShare(float depth) {
	float t = clamp(depth / max(0.01, 2.5 * uWaveHeight), 0.0, 1.0);
	return t * (2.0 - t);
}
`;
