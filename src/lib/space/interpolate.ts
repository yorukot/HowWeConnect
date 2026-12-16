/**
 * Where all satellites of the catalogue are, for the picture: one formula with eleven numbers for each.
 *
 * SGP4 for thousands of satellites in every frame is too much work, and samples in between would have
 * to be computed, sent and stored all the time. But over some hours an orbit is simple: an ellipse that
 * turns slowly because the Earth is flattened (J2), with the small ripples that the same flattening
 * causes twice in every turn. `scripts/part-07/prepare_orbits.py` fits that form to SGP4 for every
 * satellite, over `window` seconds around the epoch of the catalogue. The graphics card evaluates it in
 * the vertex shader, so the main thread does nothing but set one time. The formula gives the same place
 * for the same time, forwards and backwards.
 *
 * How far it is from SGP4 is measured by the same script and stands in the header of the file (`fit`).
 * Outside the window it goes on working, but the error grows.
 *
 * Elements of one satellite, `STRIDE` numbers, as three `vec4`:
 *
 *     a  axis (m)          eccentricity        inclination         node at t = 0, from 0° E
 *     b  perigee at t = 0  anomaly at t = 0    turning of perigee  mean motion
 *     c  turning of node   growth of motion    groups (bits)       index in the catalogue
 *
 * Angles in radians, rates in radians per second. The turning of the Earth is part of "turning of
 * node": positions come out in the world of the engine (metres, y north, x to 0° E, z to 90° W).
 */
import { Vector3 } from 'three';

export const STRIDE = 12;

/** WGS 72, as in SGP4, in metres and seconds. */
const RE = 6_378_135;
const MU = 3.986008e14;
const J2 = 0.001082616;
/** Turning of the Earth against the mean equinox, radians per second. */
export const EARTH_TURN = 7.292115855e-5;

/** What is stored of one orbit; the rest follows from it. Radians, seconds. */
export interface Fitted {
	readonly motion: number;
	readonly eccentricity: number;
	readonly inclination: number;
	/** Longitude of the ascending node at t = 0. */
	readonly node: number;
	readonly perigee: number;
	readonly anomaly: number;
	/** Half the growth of the motion through drag, radians per second squared. */
	readonly drag: number;
}

/** Writes the elements of satellite `index` as the shader wants them. */
export function expand(f: Fitted, groups: number, index: number, out: Float32Array): void {
	const { motion: n, eccentricity: e } = f;
	const axis = Math.cbrt(MU / (n * n));
	const c = Math.cos(f.inclination);
	const beta2 = 1 - e * e;
	const g = 1.5 * J2 * (RE / (axis * beta2)) ** 2 * n;
	out.set(
		[
			axis,
			e,
			f.inclination,
			f.node,
			f.perigee,
			f.anomaly,
			0.5 * g * (5 * c * c - 1),
			n + 0.5 * g * Math.sqrt(beta2) * (3 * c * c - 1),
			-g * c - EARTH_TURN,
			f.drag,
			groups,
			index
		],
		index * STRIDE
	);
}

const TAU = 2 * Math.PI;

/** Position of satellite `i` at `t` seconds after the epoch of the catalogue, in metres. The same formula as the shader. */
export function placeAt(elements: Float32Array, i: number, t: number, out: Vector3): Vector3 {
	const { sin, cos, sqrt } = Math;
	const k = i * STRIDE;
	const e = elements[k + 1]!;
	const inc = elements[k + 2]!;
	const motion = elements[k + 7]!;
	const drag = elements[k + 9]!;
	const axis = elements[k]! * (1 - ((4 / 3) * drag * t) / motion);

	// Kepler's equation.
	let m = elements[k + 5]! + (motion + drag * t) * t;
	m -= TAU * Math.round(m / TAU);
	let ea = m + (e * sin(m)) / sqrt(1 - 2 * e * cos(m) + e * e);
	for (let n = 0; n < 4; n++) ea -= (ea - e * sin(ea) - m) / (1 - e * cos(ea));

	// Direction and distance in the plane of the orbit, from the ascending node.
	const beta = sqrt(1 - e * e);
	const r = 1 - e * cos(ea);
	const [cv, sv] = [(cos(ea) - e) / r, (beta * sin(ea)) / r];
	const w = elements[k + 4]! + elements[k + 6]! * t;
	const [cw, sw] = [cos(w), sin(w)];
	const [cu, su] = [cv * cw - sv * sw, sv * cw + cv * sw];

	// Ripples from the flattening of the Earth.
	const [c, s] = [cos(inc), sin(inc)];
	const [c2, s2] = [cu * cu - su * su, 2 * su * cu];
	const p = axis * beta * beta;
	const j1 = (0.5 * J2 * RE * RE) / p;
	const j2 = j1 / p;
	const dist = axis * r * (1 - 1.5 * j2 * beta * (3 * c * c - 1)) + 0.5 * j1 * s * s * c2;
	const du = -0.25 * j2 * (7 * c * c - 1) * s2;
	const di = 1.5 * j2 * c * s * c2;
	const node = elements[k + 3]! + elements[k + 8]! * t + 1.5 * j2 * c * s2;

	const [x, y] = [cu - su * du, su + cu * du];
	const [ci, si] = [c - s * di, s + c * di];
	const [cn, sn] = [cos(node), sin(node)];
	return out.set(dist * (x * cn - y * ci * sn), dist * y * si, -dist * (x * sn + y * ci * cn));
}

const _p = new Vector3();

/** Positions of all satellites at one time, x y z in metres. For tests, picking and pictures without a graphics card. */
export function placeAll(elements: Float32Array, t: number, out: Float32Array): void {
	const count = elements.length / STRIDE;
	for (let i = 0; i < count; i++) placeAt(elements, i, t, _p).toArray(out, i * 3);
}

/**
 * The same for the vertex shader: `vec3 satellite(vec4 a, vec4 b, vec4 c, float t)`, in metres.
 * The result is larger than what a camera may be handed: subtract the position of the camera and divide
 * by the unit of the layer, as `View.place` does. Needs `highp`.
 *
 * Sine and cosine are written out, because the standard allows the built-in ones errors that are
 * kilometres at this distance on some phones.
 */
export const SATELLITE_GLSL = /* glsl */ `
vec2 orbitTurn(float x) {
	float q = floor(x * 0.63661977 + 0.5);
	float y = (x - q * 1.5703125) - q * 4.83826794897e-4;
	float z = y * y;
	float s = y + y * z * (-1.6666654611e-1 + z * (8.3321608736e-3 - z * 1.9515295891e-4));
	float c = 1.0 - 0.5 * z + z * z * (4.166664568298827e-2 + z * (-1.388731625493765e-3 + z * 2.443315711809948e-5));
	float k = q - 4.0 * floor(q * 0.25);
	vec2 r = (k == 1.0 || k == 3.0) ? vec2(-s, c) : vec2(c, s);
	return k > 1.5 ? -r : r;
}

vec3 satellite(vec4 a, vec4 b, vec4 c, float t) {
	const float RE = 6378135.0;
	const float J2 = 0.001082616;
	float e = a.y;
	float axis = a.x * (1.0 - 1.3333333 * c.y * t / b.w);

	float m = b.y + (b.w + c.y * t) * t;
	m -= 6.2831853072 * floor(m * 0.15915494309 + 0.5);
	vec2 q = orbitTurn(m);
	float ea = m + e * q.y / sqrt(1.0 - 2.0 * e * q.x + e * e);
	for (int n = 0; n < 4; n++) {
		q = orbitTurn(ea);
		ea -= (ea - e * q.y - m) / (1.0 - e * q.x);
	}
	q = orbitTurn(ea);

	float beta2 = 1.0 - e * e;
	float beta = sqrt(beta2);
	float r = 1.0 - e * q.x;
	vec2 v = vec2(q.x - e, beta * q.y) / r;
	vec2 w = orbitTurn(b.x + b.z * t);
	vec2 u = vec2(v.x * w.x - v.y * w.y, v.y * w.x + v.x * w.y);

	vec2 i = orbitTurn(a.z);
	float c2 = u.x * u.x - u.y * u.y;
	float s2 = 2.0 * u.x * u.y;
	float p = axis * beta2;
	float j1 = 0.5 * J2 * RE * (RE / p);
	float j2 = j1 / p;
	float dist = axis * r * (1.0 - 1.5 * j2 * beta * (3.0 * i.x * i.x - 1.0)) + 0.5 * j1 * i.y * i.y * c2;
	float du = -0.25 * j2 * (7.0 * i.x * i.x - 1.0) * s2;
	float di = 1.5 * j2 * i.x * i.y * c2;
	vec2 n = orbitTurn(a.w + c.x * t + 1.5 * j2 * i.x * s2);

	vec2 o = u + vec2(-u.y, u.x) * du;
	i += vec2(-i.y, i.x) * di;
	return dist * vec3(o.x * n.x - o.y * i.x * n.y, o.y * i.y, -(o.x * n.y + o.y * i.x * n.x));
}
`;
