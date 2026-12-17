/**
 * The surface of the sea, from a few metres above it to the edge of space.
 *
 * One sheet lies over the true curve of the Earth below the camera. Its rings are spaced by
 * ratios and only cover what the camera can see, so the same number of triangles shows single waves
 * beside a ship and a thousand kilometres of ocean. The waves of `shaders/waves.ts` move it where
 * it is near; smaller ones are slopes from one square texture in several sizes. What is too
 * small for a pixel is not lost but makes the water rougher, so that the light of the sun spreads
 * over the sea at a distance as it does in nature.
 *
 * The same sheet can be plain land or snow for the models of others to stand on. It is drawn
 * after everything solid and does not write depth, so things reach through it.
 *
 * `depth` says how deep the water is. Near a beach the sea becomes lighter, calmer and clear.
 */
import {
	BufferAttribute,
	BufferGeometry,
	ClampToEdgeWrapping,
	DataTexture,
	DataUtils,
	HalfFloatType,
	LinearFilter,
	Mesh,
	RedFormat,
	type Scene,
	ShaderMaterial,
	Vector2,
	Vector3,
	Vector4
} from 'three';
import { EARTH_RADIUS } from '../../physics/facts';
import type { Surroundings } from '../../remote/surroundings';
import { clamp, DEG, smoothstep } from '../../world/math';
import { FOV_DEG } from '../../world/pose';
import type { TierSpec } from '../quality';
import {
	COVER,
	coverUniforms,
	type Nadir,
	makeNadir,
	nadirOf,
	type NatureMaps,
	setCover,
	shadowOffset
} from '../shaders/cover';
import { type AirUniforms, EVENLY, HAZE } from '../shaders/haze';
import { setWaves, WAVES, waveUniforms } from '../shaders/waves';
import type { View } from '../view';
import { FADE_FROM, reachOf } from './clouds';

/** Depth of the still water over an area, in metres east and south of the place; below 0 is land. */
export interface Floor {
	depth(x: number, z: number): number;
	/** West, east, north and south end of the area. Outside, the depth at its edge goes on. */
	area: readonly [number, number, number, number];
}

interface Grid {
	rings: number;
	segments: number;
	along: number;
	across: number;
}
const GRIDS: Record<'high' | 'medium' | 'low', Grid> = {
	high: { rings: 160, segments: 126, along: 104, across: 34 },
	medium: { rings: 110, segments: 92, along: 72, across: 26 },
	low: { rings: 60, segments: 52, along: 40, across: 16 }
};
const tierOf = (spec: TierSpec) =>
	spec.triangles > 500_000 ? 'high' : spec.triangles > 200_000 ? 'medium' : 'low';
export const gridOf = (spec: TierSpec): Grid => GRIDS[tierOf(spec)];

/**
 * Sizes of the square of small waves: metres, bearing against the waves in degrees, speed in
 * metres per second, and the spread of its slopes. No two have a common measure.
 */
type Scale = readonly [number, number, number, number];
const SCALES: Record<'high' | 'medium' | 'low', readonly Scale[]> = {
	high: [
		[4.9, 14, 0.9, 0.06],
		[13.7, -31, 1.5, 0.058],
		[43, 22, 2.6, 0.05],
		[131, -12, 4.5, 0.036],
		[410, 37, 7, 0.02],
		[1270, -24, 9, 0.01]
	],
	medium: [
		[5.6, 14, 1, 0.068],
		[17.3, -31, 1.7, 0.062],
		[61, 22, 3.2, 0.052],
		[211, -12, 5.6, 0.034],
		[790, 37, 8, 0.016]
	],
	low: [
		[7.9, 14, 1.1, 0.085],
		[47, -31, 2.8, 0.066],
		[311, 22, 6, 0.036]
	]
};
/** Slopes in the texture reach this many times their spread, see scripts/assets/build_sea.py. */
const SLOPE_REACH = 3.6;
/** Metres after which the two patterns of stronger and weaker wind repeat. */
const GUSTS = [3700, 23_300] as const;

/** Metres behind the bow at which the mesh of the wake ends. */
const WAKE_LENGTH = 5200;
const WAKE_AHEAD = 110;

const part = (v: number) => v - Math.floor(v);
const f1 = (v: number) => (Number.isInteger(v) ? v.toFixed(1) : String(v));

/** What of the surface can be in the picture. */
export interface Sight {
	/** Nearest and furthest point in metres along the surface from below the camera. */
	from: number;
	to: number;
	/** Middle and half width of the sector in radians, clockwise from north. */
	turn: number;
	spread: number;
}

const _ray = new Vector3();
const _bearings = new Float64Array(64);

/** @returns null when the camera sees nothing but sky */
export function sightOf(view: View, nadir: Nadir, height: number): Sight | null {
	const horizon = Math.acos(EARTH_RADIUS / (EARTH_RADIUS + height)) * EARTH_RADIUS;
	const half = Math.tan((FOV_DEG / 2) * DEG) / view.lens;
	const wide = (half * view.width) / view.height;
	const dip = -Math.sqrt(1 - (EARTH_RADIUS / (EARTH_RADIUS + height)) ** 2);
	let from = horizon;
	let steepest = 1;
	const steps = 16;
	let seen = 0;
	let below = false;
	for (let i = 0; i < steps * 4; i++) {
		const t = ((i % steps) / steps) * 2 - 1;
		const side = Math.floor(i / steps);
		const ndcX = side === 0 ? t : side === 1 ? 1 : side === 2 ? -t : -1;
		const ndcY = side === 0 ? -1 : side === 1 ? t : side === 2 ? 1 : -t;
		_ray
			.copy(view.back)
			.negate()
			.addScaledVector(view.right, (ndcX - 2 * view.shiftX) * wide)
			.addScaledVector(view.up, (ndcY - 2 * view.shiftY) * half)
			.normalize();
		const down = _ray.dot(nadir.up);
		steepest = Math.min(steepest, down);
		// Rays just above the horizon still say in which direction it is seen.
		if (down > dip + 0.06) continue;
		if (down < dip + 0.002) below = true;
		_bearings[seen++] = Math.atan2(_ray.dot(nadir.east), -_ray.dot(nadir.south));
		if (down < dip) from = Math.min(from, (height * Math.sqrt(1 - down * down)) / -down);
	}
	// Straight down in the picture: all the way round.
	const toNadir = -nadir.up.dot(view.back) < 0;
	const nx = -nadir.up.dot(view.right) / Math.max(1e-6, nadir.up.dot(view.back)) + 2 * view.shiftX * wide;
	const ny = -nadir.up.dot(view.up) / Math.max(1e-6, nadir.up.dot(view.back)) + 2 * view.shiftY * half;
	if (toNadir && Math.abs(nx) < wide * 1.05 && Math.abs(ny) < half * 1.05)
		return { from: Math.max(0.3, height * 0.02), to: horizon, turn: 0, spread: Math.PI };
	if (!below || !seen) return null;
	// The smallest sector that holds them all: the rest is the widest gap between two neighbours.
	const sorted = _bearings.subarray(0, seen).sort();
	let gap = 0;
	let after = 0;
	for (let i = 0; i < seen; i++) {
		const next = i + 1 < seen ? sorted[i + 1]! : sorted[0]! + 2 * Math.PI;
		if (next - sorted[i]! > gap) {
			gap = next - sorted[i]!;
			after = next;
		}
	}
	const spread = Math.min(Math.PI, (2 * Math.PI - gap) / 2 + 0.03);
	return { from: Math.max(0.3, from * 0.82), to: horizon, turn: after + (2 * Math.PI - gap) / 2, spread };
}

/** Rings from far to near, so that a wave in front is drawn over the one behind it. */
export function sheetGeometry({ rings, segments }: Pick<Grid, 'rings' | 'segments'>): BufferGeometry {
	const at = new Float32Array((rings + 1) * (segments + 1) * 3);
	let n = 0;
	for (let i = 0; i <= rings; i++)
		for (let j = 0; j <= segments; j++) {
			at[n++] = i ? (i - 1) / (rings - 1) : -1;
			at[n++] = (j / segments) * 2 - 1;
			n++;
		}
	const index: number[] = [];
	for (let i = rings - 1; i >= 0; i--)
		for (let j = 0; j < segments; j++) {
			const a = i * (segments + 1) + j;
			const c = a + segments + 1;
			index.push(a, c + 1, c, a, a + 1, c + 1);
		}
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(at, 3));
	geometry.setIndex(index);
	return geometry;
}

const SURFACE_VERTEX = /* glsl */ `
	uniform vec3 uEast, uUp, uSouth;
	varying vec2 vP;
	varying vec3 vRel;
	/** A point of the surface, metres (east, south) from below the camera and raised, in metres from the camera. */
	vec3 onSphere(vec2 p, float raised) {
		float arc = length(p), a = arc / EARTH;
		float h = sin(a * 0.5);
		vec2 way = arc > 0.0 ? p / arc : vec2(0.0);
		float s = sin(a) * EARTH;
		return vec3(way.x * s, raised - uAirHeight - 2.0 * EARTH * h * h, way.y * s);
	}
	vec4 intoPicture(vec3 rel) {
		vec4 p = projectionMatrix * viewMatrix * vec4((uEast * rel.x + uUp * rel.y + uSouth * rel.z) / uAirMetre, 1.0);
		// Nothing of the sea is cut off by the depth range of the layer it shares with the subject.
		p.z = clamp(p.z, -p.w * 0.99999, p.w * 0.999999);
		return p;
	}
`;

const DEPTH = /* glsl */ `
	uniform float uDepth;
	#if FLOOR
		uniform sampler2D uFloor;
		uniform vec4 uFloorArea;
		float depthAt(vec2 p) {
			return min(uDepth, texture(uFloor, (uPlaceAt + p - uFloorArea.xy) / uFloorArea.zw).r);
		}
	#else
		float depthAt(vec2 p) { return uDepth; }
	#endif
`;

/**
 * Waves behind a ship that keeps its course, after Kelvin: at every point two systems of waves
 * stand still against the ship. `q` is metres behind the bow and to the side.
 */
const KELVIN = /* glsl */ `
	uniform float uShipWave;                         // wave number of waves as fast as the ship
	vec3 system(vec2 q, float T, float a, float grain) {
		float sec = sqrt(1.0 + T * T);
		vec2 k = uShipWave * sec * vec2(-1.0, T);
		float phase = dot(k, q);
		// Not where a pixel is as wide as a wave, and never steeper than water can be.
		a *= 1.0 - smoothstep(0.5, 1.5, grain * length(k));
		a = min(a, 0.085 / length(k));
		return vec3(a * cos(phase), -a * sin(phase) * k);
	}
	vec3 kelvin(vec2 q, float grain) {
		float x = max(q.x, 1.0), y = abs(q.y), t = clamp(y / x, 1e-3, 1.0);
		float root = sqrt(max(1.0 - 8.0 * t * t, 0.0));
		float within = smoothstep(0.385, 0.345, t) * smoothstep(0.0, 60.0, q.x);
		float far = sqrt(1.0 + x / 160.0);
		float T = (1.0 + root) / (4.0 * t);
		vec3 w = system(vec2(x, y), 2.0 * t / (1.0 + root), 0.2 / far, grain)
			+ system(vec2(x, y), T, 0.85 * smoothstep(0.16, 0.335, t) / pow(far, 0.75), grain);
		w.z *= q.y < 0.0 ? -1.0 : 1.0;
		return w * within;
	}
`;

const VERTEX = /* glsl */ `
	uniform float uFrom, uTo, uTurn, uSpread, uRatio, uStep;
	${HAZE}
	${WAVES}
	uniform vec2 uPlaceAt;
	${DEPTH}
	${SURFACE_VERTEX}
	void main() {
		float arc = position.x < 0.0 ? 0.0 : uFrom * pow(uTo / uFrom, position.x);
		float bearing = uTurn + position.y * uSpread;
		vP = arc * vec2(sin(bearing), -cos(bearing));
		float raised = 0.0;
		float grain = arc * max(uRatio, uStep);
		if (grain < 60.0 && uWaveHeight > 0.0) raised = waveAt(vP, grain).x * waveShare(depthAt(vP));
		vRel = onSphere(vP, raised);
		gl_Position = intoPicture(vRel);
	}
`;

const WAKE_VERTEX = /* glsl */ `
	uniform vec4 uShip;                              // bow (east, south of below the camera), direction aft
	uniform vec4 uHull;                              // length, beam, height, strength
	varying vec2 vQ;
	varying float vEdge;
	${HAZE}
	${WAVES}
	${KELVIN}
	${SURFACE_VERTEX}
	void main() {
		float x = -${f1(WAKE_AHEAD)} + ${f1(WAKE_LENGTH + WAKE_AHEAD)} * pow(position.x, 1.75);
		float wide = uHull.y * 0.5 + 70.0 + max(x, 0.0) * 0.42;
		// Closer together near the ship's track.
		float side = position.y * (0.35 + 0.65 * abs(position.y));
		vQ = vec2(x, side * wide);
		vEdge = min(1.0 - abs(position.y), min(position.x, 1.0 - position.x) * 4.0);
		vP = uShip.xy + uShip.zw * vQ.x + vec2(-uShip.w, uShip.z) * vQ.y;
		float grain = max(x, 60.0) * 0.035;
		float raised = grain < 40.0 ? waveAt(vP, grain).x + kelvin(vQ, grain).x * uHull.w : 0.0;
		vRel = onSphere(vP, raised);
		gl_Position = intoPicture(vRel);
	}
`;

/** Light on and in the water; with WAKE also what a ship does to it. */
const fragment = (scales: readonly Scale[]) => /* glsl */ `
	varying vec2 vP;
	varying vec3 vRel;
	uniform vec3 uEast, uUp, uSouth;
	uniform sampler2D uSmall;
	uniform vec4 uSmallWay[${scales.length}];        // where the square is at the camera, its first axis
	uniform vec2 uGustAt[2];
	uniform vec2 uShadow;                            // of a cloud, for a metre of its height
	uniform float uCloudReach, uLand, uSnow;
	${HAZE}
	${EVENLY}
	${WAVES}
	${COVER}
	${DEPTH}
	const float SIZE[${scales.length}] = float[](${scales.map((s) => f1(s[0])).join(', ')});
	const float STEEP[${scales.length}] = float[](${scales.map((s) => f1(s[3])).join(', ')});
	#if WAKE
		uniform vec4 uShip, uHull;
		varying vec2 vQ;
		varying float vEdge;
		${KELVIN}
		/** Whether a ray from the water meets the hull, a box with a pointed bow; the way is aft, up, side. */
		float meetsHull(vec2 q, vec3 way) {
			vec2 d = vec2(way.x, way.z);
			d = mix(vec2(1e-4), d, step(1e-4, abs(d)));
			vec2 a = (vec2(0.0, -0.5 * uHull.y) - q) / d, b = (vec2(uHull.x, 0.5 * uHull.y) - q) / d;
			vec2 lo = min(a, b), hi = max(a, b);
			float enter = max(max(lo.x, lo.y), 0.0), leave = min(hi.x, hi.y);
			float high = enter * way.y;
			return step(enter, leave) * (1.0 - smoothstep(uHull.z * 0.85, uHull.z, high));
		}
	#endif

	void main() {
		float d = length(vRel);
		vec3 toEye = -vRel / d;
		vec2 px = dFdx(vP), py = dFdy(vP);
		float grain = max(length(px), length(py));
		vec3 world = uEast * vRel.x + uUp * vRel.y + uSouth * vRel.z;
		vec3 sun = vec3(dot(uAirSun, uEast), dot(uAirSun, uUp), dot(uAirSun, uSouth));
		float depth = depthAt(vP);

		// Stronger and weaker wind, in patches and streaks over kilometres.
		float gust = texture(uSmall, uGustAt[0] + vP / ${f1(GUSTS[0])}, 2.0).r + texture(uSmall, uGustAt[1] + vP.yx / ${f1(GUSTS[1])}, 1.5).g - 1.0;
		gust *= 2.6;

		float lost;
		vec3 wave = waveAt(vP, grain * 0.7, lost);
		float share = waveShare(depth);
		wave *= share;
		lost *= share * share;
		vec2 slope = wave.yz;
		float calm = mix(0.45, 1.0, share) * clamp(0.5 + 0.25 * uWaveHeight, 0.55, 1.25);
		#if WAKE
			vec3 ship = kelvin(vQ, grain * 0.7) * uHull.w;
			vec2 aft = uShip.zw, side = vec2(-uShip.w, uShip.z);
			slope += aft * ship.y + side * ship.z;
			float behind = vQ.x - uHull.x * 0.97;
			float track = uHull.y * (0.4 + 0.22 * (1.0 - exp(-max(behind, 0.0) / 260.0))) + 0.012 * max(behind, 0.0);
			// The stirred water does not end in a line.
			track *= 0.82 + 0.5 * texture(uSmall, vec2(vQ.x / 1900.0, 0.37 + sign(vQ.y) * 0.2) + uGustAt[0], 3.0).b;
			float stirred = (1.0 - smoothstep(0.35, 1.2, abs(vQ.y) / track)) * smoothstep(-4.0, 6.0, behind) * uHull.w;
			calm *= 1.0 - 0.6 * stirred * exp(-max(behind, 0.0) / 3200.0);
		#endif

		float foam[2] = float[](0.5, 0.5);
		float blurred[2] = float[](0.0, 0.0);
		for (int i = 0; i < ${scales.length}; i++) {
			vec4 way = uSmallWay[i];
			vec2 a = way.zw, b = vec2(-way.w, way.z);
			vec3 s = texture(uSmall, way.xy + vec2(dot(vP, a), dot(vP, b)) / SIZE[i]).rgb;
			float steep = STEEP[i] * calm * (1.0 + 0.32 * gust);
			vec2 m = (s.rg * 2.0 - 1.0) * ${f1(SLOPE_REACH)} * steep;
			slope += a * m.x - b * m.y;
			// The share of its waves that is smaller than a pixel.
			float gone = clamp(log2(max(grain / SIZE[i] * 512.0, 1.0)) / 5.6, 0.0, 1.0);
			lost += 2.0 * steep * steep * gone;
			if (i == 0) { foam[0] = s.b; blurred[0] = gone; }
			if (i == ${scales.length > 3 ? 2 : 1}) { foam[1] = s.b; blurred[1] = gone; }
		}
		float rough = lost + 0.0016;
		float sigma = sqrt(rough);
		vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));

		// Light of the sun that reaches the water between the clouds.
		float lit = 1.0 - 0.86 * cloudsAbove(vP - uShadow * 1050.0, 0.5);

		float facing = max(dot(n, toEye), 0.015);
		// Of rough water one sees the sides that face the camera.
		float mirror = 0.02 + 0.98 * pow(1.0 - facing, 5.0 * exp(-2.69 * sigma)) / (1.0 + 22.7 * rough / sqrt(sigma));
		vec3 back = reflect(-toEye, n);
		back.y = abs(back.y) + 0.55 * sigma * (1.0 - facing);
		back = normalize(back);
		vec3 sky = skyFrom(0.0, uEast * back.x + uUp * back.y + uSouth * back.z);
		// The undersides and flanks of the clouds are in that mirror too.
		sky = mix(sky, uSunLight * 0.4 + uSkyLight * 0.42, 0.42 * uClouds * smoothstep(0.02, 0.3, back.y));
		sky *= 1.0 + 0.05 * gust;

		vec3 light = uSunLight * (0.2 + 0.8 * lit) * max(sun.y, 0.0) + uSkyLight;
		vec3 body = vec3(0.0055, 0.0315, 0.064) * light;
		// The sun shines through the thin upper parts of the waves.
		body += vec3(0.004, 0.02, 0.019) * smoothstep(0.0, 1.0, wave.x / max(uWaveHeight, 0.1) + 0.2) * smoothstep(0.55, 0.1, toEye.y) * light;
		float clear = 0.0;
		if (depth < 60.0) {
			float seen = max(depth, 0.0) / max(facing, 0.35);
			vec3 through = exp(-vec3(0.36, 0.085, 0.075) * seen);
			body = mix(vec3(0.055, 0.165, 0.175) * light, body, 1.0 - exp(-max(depth, 0.0) * 0.09));
			clear = (1.0 - mirror) * dot(through, vec3(0.3, 0.45, 0.25)) * smoothstep(40.0, 12.0, depth);
		}

		float white = 0.0;
		#if WAKE
			vec3 in_ = vec3(dot(vec2(back.x, back.z), aft), back.y, dot(vec2(back.x, back.z), side));
			sky = mix(sky, vec3(0.045, 0.052, 0.06), 0.85 * meetsHull(vQ, in_) * uHull.w);
			vec3 up = vec3(dot(vec2(sun.x, sun.z), aft), sun.y, dot(vec2(sun.x, sun.z), side));
			float shaded = meetsHull(vQ, up) * uHull.w;
			lit *= 1.0 - 0.9 * shaded;
			float net = foam[0] * 0.55 + foam[1] * 0.45;
			float soft = 0.16 + 0.5 * max(blurred[0], blurred[1]);
			float churned = stirred * (0.9 * exp(-max(behind, 0.0) / 130.0) + 0.2 * exp(-max(behind, 0.0) / 620.0));
			// Along both edges of the track the foam stays longest.
			churned += 0.14 * uHull.w * exp(-pow((abs(vQ.y) - track * 0.92) / (3.0 + 0.1 * track), 2.0)) * step(0.0, behind) * exp(-max(behind, 0.0) / 900.0);
			float hull = 0.5 * uHull.y * (1.0 - pow(clamp(1.0 - vQ.x / (0.2 * uHull.x), 0.0, 1.0), 2.0));
			float off = abs(vQ.y) - hull;
			float wash = smoothstep(-6.0, 2.0, vQ.x) * exp(-max(off - 0.035 * vQ.x, 0.0) / (1.6 + 0.02 * max(vQ.x, 0.0))) * smoothstep(-3.0, 0.5, off);
			churned += uHull.w * wash * (0.85 * exp(-max(vQ.x, 0.0) / 110.0) + 0.2) * (1.0 - smoothstep(0.7, 1.04, vQ.x / uHull.x));
			churned = clamp(churned, 0.0, 0.96);
			white = mix(smoothstep(1.0 - churned - 0.08, 1.0 - churned + soft + 0.2, net), churned * 0.8, soft);
			body += vec3(0.02, 0.085, 0.095) * stirred * exp(-max(behind, 0.0) / 600.0) * light;
		#endif

		// White caps: few, on the crests, more of them where the wind is stronger.
		float wind = clamp(uWaveHeight * 0.5, 0.0, 2.0);
		float caps = 0.02 * wind * wind * (1.0 + 0.9 * gust) * smoothstep(-0.1, 0.5, wave.x / max(uWaveHeight, 0.1) + 0.12) * share;
		caps = max(caps, 0.0);
		// Torn by the finer texture, so that none is a patch with an edge.
		float torn = mix(foam[0], 0.5, blurred[0]);
		float cap = smoothstep(1.0 - caps * 2.4, 1.0 - caps * 0.2, foam[1] + (torn - 0.5) * 0.03) * smoothstep(0.38, 1.0, torn + 0.22 * blurred[0]);
		white = max(white, mix(cap * mix(0.45, 0.85, smoothstep(0.01, 0.08, grain)), caps * 0.35, blurred[1]));
		#if FLOOR
			// The last water that runs up the beach, and before it the waves that break.
			float tall = uWaveHeight + 0.1;
			float swash = exp(-max(depth, 0.0) / (0.1 + 0.16 * uWaveHeight));
			float breaks = smoothstep(2.4, 1.1, depth / tall) * smoothstep(-0.05, 0.3, wave.x / tall);
			float lace = smoothstep(0.2, 0.8, mix(foam[0] * 0.5 + foam[1] * 0.5, 0.5, blurred[0]));
			white = max(white, max(swash * (0.35 + 0.65 * lace), breaks * lace * 0.8));
		#endif

		vec3 c = mix(body, sky, mirror);

		// Glitter: the share of small faces that happen to mirror the sun into the camera.
		vec3 half_ = normalize(toEye + sun);
		vec2 miss = -half_.xz / max(half_.y, 0.05) - slope;
		float spread = rough + 0.004;
		float faces = exp(-dot(miss, miss) / spread) / (3.1416 * spread);
		float bounce = 0.02 + 0.98 * pow(1.0 - clamp(dot(half_, toEye), 0.0, 1.0), 5.0);
		float glint = 3.4 * bounce * faces / (4.0 * pow(max(half_.y, 0.2), 4.0) * max(toEye.y, 0.06)) * step(0.0, sun.y);
		c += uSunLight * lit * 0.62 * glint / (1.0 + 0.75 * glint);

		vec3 spray = uSunLight * lit * 0.5 * max(sun.y, 0.2) + uSkyLight * 0.62;
		c = mix(c, spray, clamp(white, 0.0, 1.0) * 0.88);
		float alpha = 1.0 - clear * (1.0 - white);

		#if !WAKE
			if (uLand > 0.001) {
				float tone = 0.5 + 0.5 * clamp(gust * 0.8 + (foam[1] - 0.5) * 0.5 * (1.0 - blurred[1]), -1.0, 1.0);
				vec3 hills = mix(vec3(0.155, 0.165, 0.105), vec3(0.33, 0.295, 0.215), tone);
				vec3 ground = mix(hills, vec3(0.83, 0.85, 0.87) * (0.94 + 0.06 * tone), uSnow);
				vec3 tilted = normalize(vec3(-slope.x * 0.35, 1.0, -slope.y * 0.35));
				vec3 plain = ground * (uSunLight * lit * max(dot(tilted, sun), 0.0) + uSkyLight * 0.75);
				c = mix(c, plain, uLand);
				alpha = mix(alpha, 1.0, uLand);
			}
		#endif

		c *= 0.74 + 0.26 * lit;
		vec3 remains, air = airTo(world, remains);
		c = c * remains + air;

		#if !WAKE
			// Clouds that are too far away to be drawn one by one.
			float above = uAirHeight;
			if (d > uCloudReach * ${f1(FADE_FROM)} && above > 2400.0) {
				// Where the line of sight passes the middle of them.
				float drop = above - 1100.0;
				float bend = dot(vP, vP) / (2.0 * EARTH);
				float t = min(2.0 * drop / (-vRel.y + sqrt(max(vRel.y * vRel.y - 4.0 * bend * drop, 0.0))), 1.0);
				float here = cloudsAbove(vP * t, 0.0);
				// Seen from the side they hide more than from above.
				here = 1.0 - pow(1.0 - here, 1.0 + 0.55 * min(length(vP) / max(-vRel.y, 1.0), 7.0));
				here *= smoothstep(${f1(FADE_FROM)} * uCloudReach, uCloudReach, d * t) * 0.94;
				if (here > 0.001) {
					vec3 left, light = airTo(world * t, left);
					c = mix(c, (uSunLight * 0.58 + uSkyLight * 0.42) * left + light, here);
					alpha = max(alpha, here);
				}
			}
			#if FLOOR
				// Where the ground is higher than any wave there is no water.
				alpha *= smoothstep(-2.0 - uWaveHeight, -0.5 - uWaveHeight, depth);
			#endif
			alpha *= uAirNatural;
		#else
			alpha *= uAirNatural * smoothstep(0.0, 0.16, vEdge) * smoothstep(0.0, 0.05, uHull.w);
		#endif

		gl_FragColor = vec4(c, alpha);
		#include <colorspace_fragment>
		gl_FragColor.rgb = evenly(gl_FragColor.rgb);
	}
`;

export class Sea {
	readonly #sheet: Mesh<BufferGeometry, ShaderMaterial>;
	readonly #wake: Mesh<BufferGeometry, ShaderMaterial>;
	readonly #uniforms;
	readonly #nadir = makeNadir();
	readonly #scales: readonly Scale[];
	readonly #grid: Grid;
	#floor: DataTexture | null = null;
	#spec: TierSpec;

	constructor(
		scene: Scene,
		spec: TierSpec,
		readonly air: AirUniforms,
		maps: NatureMaps
	) {
		this.#spec = spec;
		const tier = tierOf(spec);
		const grid = (this.#grid = GRIDS[tier]);
		const scales = (this.#scales = SCALES[tier]);
		this.#uniforms = {
			...air,
			...waveUniforms(),
			...coverUniforms(),
			uEast: { value: this.#nadir.east },
			uUp: { value: this.#nadir.up },
			uSouth: { value: this.#nadir.south },
			uSmall: { value: maps.sea },
			uSmallWay: { value: scales.map(() => new Vector4()) },
			uGustAt: { value: [new Vector2(), new Vector2()] },
			uShadow: { value: new Vector2() },
			uCloudReach: { value: reachOf(spec).far },
			uLand: { value: 0 },
			uSnow: { value: 0 },
			uDepth: { value: 4000 },
			uFloor: { value: null as DataTexture | null },
			uFloorArea: { value: new Vector4(0, 0, 1, 1) },
			uFrom: { value: 1 },
			uTo: { value: 1 },
			uTurn: { value: 0 },
			uSpread: { value: Math.PI },
			/** Distance between two rings, and between two neighbours on a ring, as shares of the distance. */
			uRatio: { value: 0.05 },
			uStep: { value: 0.05 },
			uShip: { value: new Vector4() },
			uHull: { value: new Vector4(330, 48, 34, 0) },
			uShipWave: { value: 0.12 }
		};
		this.#uniforms.uCover.value = maps.cover;
		const material = (wake: boolean) =>
			new ShaderMaterial({
				transparent: true,
				depthWrite: false,
				defines: { WAKE: wake ? 1 : 0, FLOOR: 0 },
				uniforms: this.#uniforms,
				vertexShader: wake ? WAKE_VERTEX : VERTEX,
				fragmentShader: fragment(scales)
			});
		const mesh = (geometry: BufferGeometry, wake: boolean) => {
			const m = new Mesh(geometry, material(wake));
			m.frustumCulled = false;
			m.visible = false;
			m.renderOrder = wake ? -29 : -30;
			scene.add(m);
			return m;
		};
		this.#sheet = mesh(sheetGeometry(grid), false);
		this.#wake = mesh(wakeGeometry(grid), true);
	}

	/** The grids are made for the tier the actor was created with; this changes the reach of the clouds. */
	set spec(spec: TierSpec) {
		this.#spec = spec;
	}

	/**
	 * How deep the water is: a number of metres, or a function over an area near a beach, which is
	 * read once, at 256 × 256 points.
	 */
	set depth(depth: number | Floor) {
		this.#floor?.dispose();
		this.#floor = null;
		const u = this.#uniforms;
		const plain = typeof depth === 'number';
		u.uDepth.value = plain ? depth : 4000;
		if (!plain) {
			const [west, east, north, south] = depth.area;
			const n = 256;
			const data = new Uint16Array(n * n);
			for (let j = 0; j < n; j++)
				for (let i = 0; i < n; i++) {
					const x = west + ((i + 0.5) / n) * (east - west);
					const z = north + ((j + 0.5) / n) * (south - north);
					data[j * n + i] = DataUtils.toHalfFloat(clamp(depth.depth(x, z), -1000, 4000));
				}
			const t = new DataTexture(data, n, n, RedFormat, HalfFloatType);
			t.wrapS = t.wrapT = ClampToEdgeWrapping;
			t.minFilter = t.magFilter = LinearFilter;
			t.needsUpdate = true;
			this.#floor = u.uFloor.value = t;
			u.uFloorArea.value.set(west, north, east - west, south - north);
		}
		for (const { material } of [this.#sheet, this.#wake]) {
			if (material.defines.FLOOR === (plain ? 0 : 1)) continue;
			material.defines.FLOOR = plain ? 0 : 1;
			material.needsUpdate = true;
		}
	}

	update(view: View, state: Surroundings, time: number): void {
		const height = this.air.uAirHeight.value;
		const nadir = nadirOf(view, state, this.#nadir);
		const sight = this.air.uAirNatural.value > 0.002 ? sightOf(view, nadir, height) : null;
		this.#sheet.visible = sight !== null && state.land < 0.999;
		this.#wake.visible = false;
		if (!sight) return;
		const u = this.#uniforms;
		u.uFrom.value = Math.min(sight.from, sight.to * 0.9);
		// A little past the horizon, so that the last ring is never in front of it.
		u.uTo.value = sight.to * 1.002;
		u.uTurn.value = sight.turn;
		u.uSpread.value = sight.spread;
		u.uRatio.value = (u.uTo.value / u.uFrom.value) ** (1 / (this.#grid.rings - 1)) - 1;
		u.uStep.value = (2 * sight.spread) / this.#grid.segments;

		setCover(u, nadir, state, time);
		shadowOffset(state, u.uShadow.value);
		u.uCloudReach.value = reachOf(this.#spec).far;
		u.uLand.value = state.land;
		u.uSnow.value = state.snow;
		const swell = { height: state.waves, length: state.wavesLength, toward: state.wavesToward };
		setWaves(u, swell, nadir.x, nadir.z, time);
		this.#scales.forEach(([size, aside, speed], i) => {
			const bearing = (state.wavesToward + aside) * DEG;
			const [ax, az] = [Math.sin(bearing), -Math.cos(bearing)];
			const along = nadir.x * ax + nadir.z * az - speed * time;
			const across = -nadir.x * az + nadir.z * ax;
			u.uSmallWay.value[i]!.set(part(along / size), part(across / size), ax, az);
		});
		// Gusts move with the wind, slower than it blows.
		const [gx, gz] = [nadir.x - 5 * time, nadir.z + time];
		u.uGustAt.value[0]!.set(part(gx / GUSTS[0]), part(gz / GUSTS[0]));
		u.uGustAt.value[1]!.set(part(gz / GUSTS[1]), part(gx / GUSTS[1]));
		this.#updateWake(state, nadir, height);
	}

	#updateWake(state: Surroundings, nadir: Nadir, height: number): void {
		const { ship } = state;
		const strength = state.wake * smoothstep(30_000, 16_000, height) * (1 - state.land);
		if (strength <= 0.002) return;
		const [x, z] = [ship.x - nadir.x, ship.z - nadir.z];
		if (Math.hypot(x, z) > WAKE_LENGTH + 60_000) return;
		const bearing = ship.course * DEG;
		const [ax, az] = [-Math.sin(bearing), Math.cos(bearing)];
		const u = this.#uniforms;
		u.uShip.value.set(x - ax * ship.length * 0.5, z - az * ship.length * 0.5, ax, az);
		u.uHull.value.set(ship.length, ship.beam, HULL_HEIGHT, strength);
		u.uShipWave.value = 9.81 / Math.max(1, ship.speed * ship.speed);
		this.#wake.visible = true;
	}

	dispose(): void {
		for (const mesh of [this.#sheet, this.#wake]) {
			mesh.removeFromParent();
			mesh.geometry.dispose();
			mesh.material.dispose();
		}
		this.#floor?.dispose();
	}
}

/** Metres above the water up to which a ship shades it and is mirrored in it. */
const HULL_HEIGHT = 34;

/** A sheet that begins ahead of the bow and widens aft, from the end to the bow. */
export function wakeGeometry({ along, across }: Pick<Grid, 'along' | 'across'>): BufferGeometry {
	const at = new Float32Array((along + 1) * (across + 1) * 3);
	let n = 0;
	for (let i = 0; i <= along; i++)
		for (let j = 0; j <= across; j++) {
			at[n++] = i / along;
			at[n++] = (j / across) * 2 - 1;
			n++;
		}
	const index: number[] = [];
	for (let i = along - 1; i >= 0; i--)
		for (let j = 0; j < across; j++) {
			const a = i * (across + 1) + j;
			const c = a + across + 1;
			index.push(a, c + 1, c, a, a + 1, c + 1);
		}
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(at, 3));
	geometry.setIndex(index);
	return geometry;
}
