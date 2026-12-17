/**
 * The sea as a medium: one set of numbers and one set of functions for everything that is under
 * water, the ground, the cable and the water itself. `src/lib/ocean/optics.ts` holds the same
 * formulas for the CPU and says what is measured in them and what is chosen.
 *
 * Nothing is stepped through: the light that the water sends towards the eye has a closed form,
 * because daylight fades with depth, and sight with distance, as exponentials.
 *
 *     const sea = waterUniforms();            // one for everything under water
 *     setWater(sea, view, state);             // every frame, before the actors
 *     submerge(material, sea);                // once for each material of a model
 */
import { Color, Material, Matrix3, Matrix4, Vector2, Vector3, Vector4 } from 'three';
import {
	clarityAt,
	DARKEST,
	FROM_ABOVE,
	GREEN_LEFT,
	type Rgb,
	RED_LEFT,
	SHOWN_LOSS,
	SIGHT_LOSS,
	VEIL_LEFT,
	WATER_COLOR
} from '../../ocean/optics';
import { BLOCK, blockFor, fromEarth, SHORE, WAY } from '../../ocean/way';
import { DEG, lerp, saturate, smoothstep } from '../../world/math';
import { FOV_DEG } from '../../world/pose';
import { color } from '../palette';
import type { View } from '../view';

/** What the sea can be told. Plain numbers; the group `water` of the state of the ocean. */
export interface Sea {
	/** 0 nothing of the sea is there, 1 all of it. */
	presence: number;
	/** 0 only what daylight there is, 1 the lamp of the illustration is on. */
	lamp: number;
	/** 0 the sea is whole, 1 the coast is opened along the cable, like a block in a drawing. */
	cut: number;
	/** 0 under water, 1 the surroundings have become paper and only the cable is left. */
	paper: number;
	/** Drifting particles, which show motion: 0 none. */
	dust: number;
	/** The cable as a line on the opened coast, and the signal on it: its place, 0 to 1, and how bright. */
	line: number;
	pulse: number;
	glow: number;
}

/** The opened side of the sea is this far away when it is closed, in metres to the right. */
const CLOSED = 9000;

/** Metres to the right of the cable at which the sea is cut. Moves evenly for the eye. */
export const cutAt = (cut: number): number =>
	cut <= 0.001 ? 1e6 : BLOCK.front + CLOSED * (1 - saturate(cut)) ** 3;

/** Lengths in metres, directions in degrees and slopes of the ripples whose light plays on shallow ground. */
const CHOP = [
	[2.63, 171, 0.06],
	[1.71, 204, 0.055],
	[1.27, 147, 0.055],
	[0.83, 187, 0.05],
	[0.59, 128, 0.045],
	[0.41, 211, 0.045]
] as const;

/** The low waves on the beach: seconds from one to the next, and metres that they run up on average. */
const SWASH = { beat: 12.5, reach: 3.1 } as const;

/** How many times less far one sees near the beach than in the open sea: in the water, and from the air. */
const TURBID = [3.4, 10] as const;
/** Share of that which is sand, and has no color of its own. */
const SANDY = 0.6;

/** Height and reach of the lamp against the distance of the camera from its subject. */
const LAMP_AT = new Vector3(-0.3, 0.62, -0.5);
const LAMP_REACH = 0.46;

export const waterUniforms = () => ({
	/** Camera in the frame of the way; metres. */
	uEye: { value: new Vector3() },
	/** Turns axes of the scene into axes of the way, and the metres in one unit of the scene. */
	uToWay: { value: new Matrix3() },
	uMetre: { value: 1 },
	/** Loss per metre along the line of sight, as drawn; the second for looking up. */
	uSight: { value: new Vector3() },
	uSightUp: { value: new Vector3() },
	/** Where the sea is cut, and how much of it is there. */
	uCut: { value: 1e6 },
	/** The opened block from the camera: both ends, 1 if there is a block, how far it reaches back. */
	uBlock: { value: new Vector4() },
	/** The air over the sea: metres after which half of the colour is paper, and how much of the haze is there. */
	uHaze: { value: new Vector2(1e6, 0) },
	/** Waves that have run up the beach since the start of the clock. */
	uSurf: { value: 0 },
	/** Loss of daylight per metre of depth as shown. Less in the opened block, which is a drawing. */
	uShown: { value: new Vector3() },
	uPresence: { value: 1 },
	/** The lamp, from the camera: place and strength; where it points and how wide its light is there. */
	uLamp: { value: new Vector4(0, 1, 0, 0) },
	uLampTo: { value: new Vector4(0, 0, -1, 1) },
	/** The middle of the picture from the camera, its distance, and how far all has become paper. */
	uMiddle: { value: new Vector4(0, 0, -1, 1) },
	uPaperShare: { value: 0 },
	uPaper: { value: color('paper') },
	uSky: { value: new Color(0.8, 0.88, 0.93) },
	uSkyLow: { value: new Color(0.86, 0.89, 0.9) },
	/** Radians that one pixel covers. */
	uPixel: { value: 0.001 },
	/** Ripples on the surface, too small for the waves: wave number along and across, slope, phase at the camera. */
	uChop: { value: CHOP.map(() => new Vector4()) }
});
export type WaterUniforms = ReturnType<typeof waterUniforms>;

const _m4 = new Matrix4();
const _v = new Vector3();
const _w = new Vector3();

/** Call once a frame, before the actors that use these numbers. */
export function setWater(u: WaterUniforms, view: View, sea: Sea, time = 0): void {
	const eye = fromEarth(view.position, u.uEye.value);
	u.uToWay.value.setFromMatrix4(_m4.makeRotationFromQuaternion(WAY.quat)).transpose();
	u.uMetre.value = view.nearUnit;
	// The water of the beach is stirred: one does not see far in it, and least from the air.
	const stirred =
		eye.y > 0
			? lerp(TURBID[0], TURBID[1], smoothstep(0, 1.2, eye.y))
			: lerp(1, TURBID[0], smoothstep(-40, -5, eye.y));
	const clear = clarityAt(view.dist * view.lens) / lerp(stirred, 1, sea.cut);
	// Sand in the water takes all colors, not the red first.
	const gray = SANDY * smoothstep(-45, -3, eye.y) * (1 - sea.cut);
	const loss = _v.fromArray(SIGHT_LOSS as unknown as number[]);
	loss.lerp(_w.setScalar((loss.x + loss.y + loss.z) / 3), gray);
	u.uSight.value.copy(loss).divideScalar(clear);
	u.uSightUp.value.copy(loss).divideScalar(Math.min(clear, clarityAt(8)));
	u.uCut.value = cutAt(sea.cut);
	if (sea.cut > 0.001) {
		// While it closes, its ends move out of the picture.
		const grow = 1 / sea.cut ** 4;
		const { from, to, back } = blockFor(view.width < 0.95 * view.height);
		const [middle, half] = [(from + to) / 2, ((to - from) / 2) * grow];
		u.uBlock.value.set(middle - half - eye.x, middle + half - eye.x, 1, back * grow);
	} else u.uBlock.value.set(0, 0, 0, 0);
	// From higher up one sees farther. The opened block is a drawing without air.
	u.uHaze.value.set(Math.max(9, 50 * eye.y), 1 - smoothstep(0.8, 1, sea.cut));
	u.uSurf.value = time / SWASH.beat;
	u.uShown.value.fromArray(SHOWN_LOSS as unknown as number[]).multiplyScalar(lerp(1, 0.2, sea.cut));
	u.uPresence.value = sea.presence;
	u.uPaperShare.value = sea.paper;
	u.uPixel.value = view.metresPerPixel(1) / view.dpr;

	CHOP.forEach(([length, degrees, slope], i) => {
		const k = (2 * Math.PI) / length;
		const [x, z] = [Math.cos(degrees * DEG) * k, Math.sin(degrees * DEG) * k];
		const phase = x * eye.x + z * eye.z - Math.sqrt(9.81 * k) * time;
		u.uChop.value[i]!.set(x, z, slope, phase % (2 * Math.PI));
	});

	const toward = _v.copy(view.back).applyMatrix3(u.uToWay.value);
	const d = view.dist * view.lens;
	const m = u.uMiddle.value.set(-toward.x * d, -toward.y * d, -toward.z * d, d);
	u.uLampTo.value.set(m.x, m.y, m.z, d * LAMP_REACH);
	u.uLamp.value.set(
		m.x + LAMP_AT.x * d,
		// Never above the sea.
		Math.min(m.y + LAMP_AT.y * d, Math.max(m.y + 0.1 * d, -eye.y - 0.5)),
		m.z + LAMP_AT.z * d,
		sea.lamp
	);
}

/** Axes of the rays through the picture, in the frame of the way: middle, across, up. */
export function setRays(view: View, toWay: Matrix3, middle: Vector3, across: Vector3, up: Vector3): void {
	const tan = Math.tan((FOV_DEG / 2) * DEG) / view.lens;
	const wide = tan * (view.width / view.height);
	across.copy(view.right).applyMatrix3(toWay).multiplyScalar(wide);
	up.copy(view.up).applyMatrix3(toWay).multiplyScalar(tan);
	middle
		.copy(view.back)
		.applyMatrix3(toWay)
		.negate()
		.addScaledVector(across, -2 * view.shiftX)
		.addScaledVector(up, -2 * view.shiftY);
}

/**
 * `float seaShift(float x, float z)`: what `fromShore` in way.ts adds to x, because the line of the
 * beach does not lie square to the way. Places in metres of the way.
 */
export const SEA_SHIFT = /* glsl */ `
#ifndef SEA_SHIFT
#define SEA_SHIFT
float seaShift(float x, float z) {
	float shift = ${SHORE.turn.toFixed(3)} * z * (1.0 - smoothstep(${SHORE.from.toFixed(1)}, ${SHORE.to.toFixed(1)}, x));
	return shift < 0.0 ? max(shift, min(x, ${SHORE.plain.toFixed(1)}) - x) : shift;
}
#endif
`;

const v3 = (c: Rgb) => `vec3(${c.map((x) => x.toFixed(6)).join(', ')})`;

/**
 * GLSL. Positions `p` are metres from the camera along the axes of the way (x along, y up, z right).
 *
 * - `vec3 daylightAt(float depth)`: daylight as shown, 1 at the surface.
 * - `vec3 lampAt(vec3 p, vec3 n)`: light of the lamp on a surface.
 * - `vec3 throughWater(vec3 lit, vec3 p)`: a lit colour as seen from the camera.
 * - `vec3 waterBeyond(vec3 ray, float from, float to)`: the water alone between two distances.
 * - `vec3 submerged(vec3 shaded, vec3 p, vec3 n)`: all of it for a material that was shaded in
 *   white light. Above the water it changes nothing.
 * - `float dapple(vec2 d, float depth, float grain)`: the moving net of light on shallow ground, 1 on average.
 * - `float gone(vec3 p)`: how far a place has become paper.
 * - `vec3 toScreen(vec3 linear)`: from light to the values of the screen.
 */
export const WATER = /* glsl */ `
${SEA_SHIFT}
uniform vec3 uEye, uSight, uSightUp, uPaper, uShown;
uniform float uCut, uPresence, uPaperShare, uPixel;
uniform vec4 uLamp, uLampTo, uMiddle, uBlock;
const vec3 WATER_COLOR = ${v3(WATER_COLOR)};
const float FOOT = ${BLOCK.foot.toFixed(1)};
const vec3 DARKEST = ${v3(DARKEST)};
const float FROM_ABOVE = ${FROM_ABOVE.toFixed(3)};
const vec3 LEFT = vec3(${RED_LEFT.toFixed(3)}, ${GREEN_LEFT.toFixed(3)}, 0.0);
const vec3 VEIL_LEFT = ${v3(VEIL_LEFT)};

vec3 daylightAt(float depth) {
	vec3 d = exp(-uShown * max(depth, 0.0));
	return mix(d, d.bbb, LEFT);
}
vec3 lampAt(vec3 p, vec3 n) {
	if (uLamp.w <= 0.0) return vec3(0.0);
	vec3 v = p - uLamp.xyz, axis = uLampTo.xyz - uLamp.xyz;
	float d = length(v), d0 = length(axis);
	vec3 ray = v / d;
	float c = max(dot(ray, axis / d0), 0.0);
	float aside = sqrt(max(1.0 - c * c, 0.0)) / max(c, 0.05) * d0 / uLampTo.w;
	float pool = exp(-aside * aside) + 0.1 * exp(-0.16 * aside * aside);
	float facing = max(-dot(ray, n), 0.0) * 0.86 + 0.14;
	return vec3(0.96, 0.98, 1.0) * (uLamp.w * 1.85 * pool * min(d0 / d, 1.12) * facing) * exp(-uSight * (max(d - d0, 0.0) * 0.6 + d0 * 0.3));
}
/** What the water on the way to a place scatters back of the light of the lamp. */
vec3 lampHaze(vec3 p, vec3 lost) {
	float s = length(p);
	vec3 ray = p / s;
	// Where the line of sight comes closest to the pool of light; so the empty water behind a ridge glows alike.
	vec3 v = ray * clamp(dot(uLampTo.xyz, ray), 0.0, s) - uLampTo.xyz;
	float away = dot(v, v) / (uLampTo.w * uLampTo.w);
	return WATER_COLOR * (1.0 - lost) * uLamp.w * (0.14 * exp(-away / 2.2) + 0.016 * exp(-away / 12.0));
}
vec3 gathered(vec3 x, float s) {
	vec3 u = x * s;
	vec3 thin = 1.0 - step(1e-3, abs(u));
	return mix((1.0 - exp(-clamp(u, -40.0, 60.0))) / (x + thin), s * (1.0 - 0.5 * u), thin);
}
vec3 waterLight(float depth, float down, float s, vec3 sight) {
	depth = max(depth, 0.0);
	vec3 light = exp(-uShown * depth) * gathered(sight + uShown * down, s);
	vec3 blue = exp(-uShown.b * depth) * gathered(sight + uShown.b * down, s);
	// More light comes from above than from the side, and least from below.
	return DARKEST * (1.0 - exp(-sight * s)) + WATER_COLOR * sight * mix(light, blue, VEIL_LEFT) * exp(-FROM_ABOVE * down);
}
vec3 sightOn(float up) { return mix(uSight, uSightUp, smoothstep(0.0, 0.25, up)); }
/** Distances between which a line of sight of length s is under water. */
vec2 wetPart(vec3 ray, float s) {
	vec2 w = vec2(0.0, s);
	if (uEye.y > 0.0) w.x = ray.y < 0.0 ? uEye.y / -ray.y : 1e9;
	else if (ray.y > 0.0) w.y = min(s, -uEye.y / ray.y);
	float aside = uEye.z - uCut;
	if (aside > 0.0) w.x = max(w.x, ray.z < 0.0 ? aside / -ray.z : 1e9);
	else if (ray.z > 0.0) w.y = min(w.y, -aside / ray.z);
	return w;
}
vec3 waterBeyond(vec3 ray, float from, float to) {
	return waterLight(-(uEye.y + ray.y * from), -ray.y, to - from, sightOn(ray.y));
}
vec3 throughWater(vec3 lit, vec3 p) {
	float s = max(length(p), 1e-5);
	vec3 ray = p / s;
	vec2 w = wetPart(ray, s);
	if (w.y <= w.x) return lit;
	vec3 left = exp(-sightOn(ray.y) * (w.y - w.x));
	return lit * left + waterBeyond(ray, w.x, w.y) + (uLamp.w > 0.0 ? lampHaze(p, left) : vec3(0.0));
}
vec3 submerged(vec3 shaded, vec3 p, vec3 n) {
	float depth = -(uEye.y + p.y);
	vec3 light = daylightAt(depth) * mix(1.0, 0.62 + 0.38 * n.y, smoothstep(0.0, 2.0, depth)) + lampAt(p, n);
	return throughWater(shaded * mix(vec3(1.0), light, smoothstep(-0.05, 0.05, depth)), p);
}
uniform vec4 uChop[${CHOP.length}];
float dapple(vec2 d, float depth, float grain) {
	float bend = 0.254 * min(depth * 1.7, 11.0);
	float a = 0.0, b = 0.0, c = 0.0;
	for (int i = 0; i < ${CHOP.length}; i++) {
		vec4 w = uChop[i];
		float k = length(w.xy);
		// Every ripple is a lens; deeper down only the long ones still draw a picture.
		float h = w.z / k * cos(dot(w.xy, d) + w.w) * exp(-0.028 * k * depth) * (1.0 - smoothstep(0.35, 1.3, grain * k));
		a -= h * w.x * w.x;
		b -= h * w.y * w.y;
		c -= h * w.x * w.y;
	}
	float area = (1.0 + bend * a) * (1.0 + bend * b) - bend * bend * c * c;
	float light = 1.0 / max(abs(area), 0.32);
	return 1.0 + (min(light, 2.3) - 1.1) * 0.72 * exp(-depth / 17.0) * smoothstep(0.1, 0.9, depth);
}
/** Outside the opened block, 0 to 1. Its edges are as sharp as one pixel. */
float beyondBlock(vec3 p) {
	if (uBlock.z <= 0.0) return 0.0;
	float s = length(p), pixel = uPixel * s;
	float ends = max(uBlock.x - p.x, p.x - uBlock.y) / (pixel * 1.4);
	float back = (uCut - uEye.z - p.z - uBlock.w) * max(abs(p.y) / s, 0.03) / pixel;
	// Nothing shows under the foot, also where its edge covers a part of a pixel.
	float foot = (FOOT - uEye.y - p.y) / pixel + 2.0;
	return clamp(max(max(ends, back), foot) + 0.5, 0.0, 1.0);
}
/** What the air leaves of a place over the sea: 0 all of its colour, towards 1 only paper. */
uniform vec2 uHaze;
float hazeAt(float s) { return uHaze.y * 0.95 * (1.0 - exp(-0.693 * pow(s / uHaze.x, 1.25))); }
float paperAt(vec3 p) {
	float away = clamp(length(p - uMiddle.xyz) / (1.5 * uMiddle.w), 0.0, 1.0);
	return smoothstep(0.0, 1.0, clamp(uPaperShare * 1.9 - 0.9 * (1.0 - away), 0.0, 1.0));
}
float gone(vec3 p) {
	if (uBlock.z <= 0.0) return paperAt(p);
	// What lies in the water of the block ends where one looks into it, not where it is itself.
	float s = length(p);
	vec2 w = wetPart(p / s, s);
	if (w.y > w.x) p *= w.x / s;
	return max(paperAt(p), beyondBlock(p));
}
vec3 toScreen(vec3 linear) {
	vec3 c = clamp(linear, 0.0, 1.0);
	return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
`;

/**
 * The edge of the sea on the beach, the same for the ground and for the water over it.
 *
 * `vec4 surfAt(vec2 d, vec2 grain)`: at a place given from the camera along and across the way, for
 * the metres that a pixel covers in both directions: foam, the film of water that a wave has left,
 * how wet the sand is, all 0 to 1; and how far the last wave has run up there, in metres.
 *
 * Two low waves follow each other. Each comes in as a thin line of foam, runs up the sand and
 * drains back, and the farthest place that it has reached stays marked for a while.
 */
export const SURF = /* glsl */ `
uniform float uSurf;
float chanceOf(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float softly(float x, float y) {
	vec2 p = vec2(x, y), i = floor(p), f = p - i;
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(chanceOf(i), chanceOf(i + vec2(1.0, 0.0)), f.x), mix(chanceOf(i + vec2(0.0, 1.0)), chanceOf(i + 1.0), f.x), f.y);
}
/** A net with round holes, as foam has it: 1 on the threads. */
float threads(vec2 p) {
	vec2 i = floor(p), f = p - i;
	float one = 8.0, two = 8.0;
	for (int x = -1; x <= 1; x++)
		for (int y = -1; y <= 1; y++) {
			vec2 c = vec2(float(x), float(y));
			vec2 v = c + vec2(chanceOf(i + c + 17.0), chanceOf(i + c + 59.0)) - f;
			float q = dot(v, v);
			if (q < one) { two = one; one = q; } else if (q < two) two = q;
		}
	return 1.0 - smoothstep(0.02, 0.34, sqrt(two) - sqrt(one));
}
vec4 surfAt(vec2 d, vec2 grain) {
	float x = uEye.x + d.x, z = uEye.z + d.y;
	x += seaShift(x, z);
	if (x > 26.0 || x < -14.0) return vec4(0.0, 0.0, x < 0.0 ? 0.0 : 1.0, 9.0);
	float foam = 0.0, film = 0.0, run = 9.0;
	float uneven = softly(z / 2.3, 3.0) - 0.5, small = softly(z / 0.52, 9.0) - 0.5;
	float soft = max(grain.x * 0.75, 0.006);
	for (int i = 0; i < 2; i++) {
		float turn = uSurf + float(i) * 0.5 + 0.16 * softly(z / 13.0, 5.0 + float(i));
		float n = floor(turn), t = turn - n, own = chanceOf(vec2(n, float(i) * 7.0 + 3.0));
		float reach = ${SWASH.reach.toFixed(2)} * (0.72 + 0.5 * own) + 2.2 * (softly(z / 7.1 + own * 40.0, n * 3.0) - 0.5) + 0.8 * uneven + 0.16 * small;
		// It comes in, runs up and drains back.
		float front = t < 0.45 ? mix(17.0, 0.4, sqrt(t / 0.45)) + 1.6 * uneven + 0.3 * small
			: mix(0.4 + (1.6 * uneven + 0.3 * small) * (1.0 - smoothstep(0.45, 0.6, t)), -reach, sin(1.5708 * min((t - 0.45) / 0.21, 1.0)) * (1.0 - smoothstep(0.68, 0.99, t)));
		float there = smoothstep(0.1, 0.4, t) * (1.0 - smoothstep(0.66, 0.9, t));
		float wide = mix(0.16, 0.75, smoothstep(0.3, 0.62, t)) * (0.6 + 0.8 * softly(z / 1.1, n + 2.0));
		float behind = x - front;
		float edge = smoothstep(-soft, soft, behind);
		float body = edge * (1.0 - smoothstep(0.1 * wide, wide + soft, behind)) * min(1.0, wide / (soft * 1.2));
		foam = max(foam, body * there * (0.5 + 0.5 * softly(z / 3.7, n * 5.0 + 1.0)));
		if (t > 0.45) {
			film = max(film, edge * (1.0 - smoothstep(0.9, 1.0, t)));
			run = min(run, abs(behind));
			float left = exp(-pow((x + reach) / max(0.035, soft), 2.0)) * smoothstep(0.64, 0.7, t) * (1.0 - smoothstep(0.75, 1.0, t));
			foam = max(foam, left * 0.5 * min(1.0, 0.05 / soft) * smoothstep(0.25, 0.6, softly(z / 0.4, n)));
		}
	}
	if (foam > 0.01) {
		// From near it is a net of bubbles, from afar only a paler line.
		float net = max(threads(vec2(x, z) / 0.17), 0.7 * threads(vec2(x, z) / 0.06 + 5.0));
		float seen = 1.0 - smoothstep(0.02, 0.09, max(grain.x * 0.4, grain.y));
		foam *= mix(0.62, smoothstep(0.75 - 0.9 * foam, 1.15 - 0.9 * foam, net), seen);
	}
	float wet = smoothstep(-5.9, -4.3, x + 1.5 * (softly(z / 5.3, 21.0) - 0.5) + 0.6 * uneven);
	return vec4(foam, film, wet, run);
}
`;

/** `vec3 evened(vec3 srgb)`: takes the steps out of dark gradients. The last thing of a fragment shader. */
export const EVENED = /* glsl */ `
vec3 evened(vec3 srgb) {
	vec2 at = gl_FragCoord.xy;
	float a = fract(52.9829189 * fract(dot(at, vec2(0.06711056, 0.00583715))));
	float b = fract(52.9829189 * fract(dot(at + 47.0, vec2(0.00583715, 0.06711056))));
	return srgb + (a + b - 1.0) / 255.0;
}
`;

/**
 * Puts a material of three.js under water: it loses light with depth and colour with distance, and
 * is lit by the lamp. Works for single, instanced and batched meshes in the near layer, keeps what
 * `onBeforeCompile` did before, and leaves the material as it is above the water and on paper.
 */
export function submerge<M extends Material>(material: M, sea: WaterUniforms): M {
	const before = material.onBeforeCompile;
	const named = material.customProgramCacheKey !== Material.prototype.customProgramCacheKey;
	const key = `${named ? material.customProgramCacheKey() : before.toString()}|sea`;
	material.onBeforeCompile = function (shader, renderer) {
		before.call(this, shader, renderer);
		Object.assign(shader.uniforms, sea);
		shader.vertexShader = shader.vertexShader
			.replace(
				'#include <common>',
				'#include <common>\nvarying vec3 vInSea;\nuniform mat3 uToWay;\nuniform float uMetre;'
			)
			.replace(
				'#include <project_vertex>',
				/* glsl */ `#include <project_vertex>
				vec4 inSea = vec4(transformed, 1.0);
				#ifdef USE_BATCHING
					inSea = batchingMatrix * inSea;
				#endif
				#ifdef USE_INSTANCING
					inSea = instanceMatrix * inSea;
				#endif
				vInSea = uToWay * (modelMatrix * inSea).xyz * uMetre;`
			);
		const lit = /#include <normal_fragment_begin>/.test(shader.fragmentShader);
		shader.fragmentShader = shader.fragmentShader
			.replace('#include <common>', `#include <common>\nvarying vec3 vInSea;\nuniform mat3 uToWay;\n${WATER}`)
			.replace(
				'#include <colorspace_fragment>',
				/* glsl */ `
				vec3 seaNormal = ${lit ? 'uToWay * inverseTransformDirection(normal, viewMatrix)' : 'vec3(0.0, 1.0, 0.0)'};
				gl_FragColor.rgb = mix(gl_FragColor.rgb, submerged(gl_FragColor.rgb, vInSea, seaNormal),
					uPresence * (1.0 - uPaperShare));
				#include <colorspace_fragment>`
			);
	};
	material.customProgramCacheKey = () => key;
	material.needsUpdate = true;
	return material;
}
