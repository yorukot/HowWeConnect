/**
 * Circular orbits: from a height, a tilt and a place to positions at any moment.
 *
 * The same model as in Part 06 (`../remote/orbits`, which gives the constants): a circle around the
 * middle of the Earth that keeps its place among the stars while the Earth turns beneath it. At t = 0
 * the axes that keep still and the axes of the Earth are the same; see `frames.ts`.
 *
 * A height (`altitude`) always counts from the surface and a `radius` from the middle of the Earth.
 * Heights count from the sphere of 6,371 km that this site draws, unless a name says otherwise.
 * Flattening, drag and corrections of the orbit are left out: research/part-07/orbital-mechanics.md.
 */
import { Vector3 } from 'three';
import { EARTH_RADIUS } from '../physics/facts';
import { EARTH_SPIN, GM, periodOf, speedOf } from '../remote/orbits';
import { clamp, DEG } from '../world/math';

export { EARTH_SPIN, GM, periodOf, speedOf };

/** A circular orbit in metres and degrees. */
export interface Elements {
	/** Metres above the sphere. */
	readonly altitude: number;
	/** Against the equator; more than 90 is against the turning of the Earth. */
	readonly inclination: number;
	/** Longitude at which the satellite crosses the equator on its way north, at time 0. */
	readonly node: number;
	/** How far it is past that crossing at time 0. */
	readonly phase: number;
}

/** The same, prepared for calculating positions. */
export interface Orbit {
	/** Metres from the middle of the Earth. */
	readonly radius: number;
	/** Radians from the ascending node at time 0, and per second against the stars. */
	readonly phase: number;
	readonly rate: number;
	/** Unit vectors to the ascending node and to the point a quarter of the orbit later, at time 0. */
	readonly p: Vector3;
	readonly q: Vector3;
}

export function orbitOf({ altitude, inclination, node, phase }: Elements): Orbit {
	const radius = EARTH_RADIUS + altitude;
	const [c, s] = [Math.cos(node * DEG), Math.sin(node * DEG)];
	const [ci, si] = [Math.cos(inclination * DEG), Math.sin(inclination * DEG)];
	return {
		radius,
		phase: phase * DEG,
		rate: Math.sqrt(GM / radius ** 3),
		p: new Vector3(c, 0, -s),
		q: new Vector3(-s * ci, si, -c * ci)
	};
}

/**
 * Node and phase of a satellite that stands exactly above a place at time 0.
 * The place must not be farther from the equator than the orbit reaches.
 */
export function elementsOver(
	{ lat, lon }: { readonly lat: number; readonly lon: number },
	altitude: number,
	inclination: number,
	north = true
): Elements {
	const tilt = inclination * DEG;
	const rising = Math.asin(clamp(Math.sin(lat * DEG) / Math.sin(tilt), -1, 1));
	const along = north ? rising : Math.PI - rising;
	const east = Math.atan2(Math.cos(tilt) * Math.sin(along), Math.cos(along));
	return { altitude, inclination, node: lon - east / DEG, phase: along / DEG };
}

/** Metres in axes that keep still among the stars, `t` seconds after time 0. */
export function inertialAt(o: Orbit, t: number, out: Vector3): Vector3 {
	const a = o.phase + o.rate * t;
	const [x, y] = [Math.cos(a) * o.radius, Math.sin(a) * o.radius];
	return out.set(o.p.x * x + o.q.x * y, o.p.y * x + o.q.y * y, o.p.z * x + o.q.z * y);
}

/** Metres per second in those axes. */
export function velocityAt(o: Orbit, t: number, out: Vector3): Vector3 {
	const a = o.phase + o.rate * t;
	const v = o.radius * o.rate;
	const [x, y] = [-Math.sin(a) * v, Math.cos(a) * v];
	return out.set(o.p.x * x + o.q.x * y, o.p.y * x + o.q.y * y, o.p.z * x + o.q.z * y);
}

/** Metres in the axes of the engine, which turn with the Earth. */
export function positionAt(o: Orbit, t: number, out: Vector3): Vector3 {
	inertialAt(o, t, out);
	const [c, s] = [Math.cos(EARTH_SPIN * t), Math.sin(EARTH_SPIN * t)];
	return out.set(out.x * c - out.z * s, out.y, out.z * c + out.x * s);
}

/** Metres per second over the turning Earth, as somebody on the ground would reckon it. */
export function groundVelocityAt(o: Orbit, t: number, out: Vector3): Vector3 {
	const a = o.phase + o.rate * t;
	const [cr, sr] = [Math.cos(a) * o.radius, Math.sin(a) * o.radius];
	const [x, z] = [o.p.x * cr + o.q.x * sr, o.p.z * cr + o.q.z * sr];
	velocityAt(o, t, out);
	// The place below moves east with the Earth: spin × position.
	const [vx, vz] = [out.x - EARTH_SPIN * z, out.z + EARTH_SPIN * x];
	const [c, s] = [Math.cos(EARTH_SPIN * t), Math.sin(EARTH_SPIN * t)];
	return out.set(vx * c - vz * s, out.y, vz * c + vx * s);
}

/**
 * Positions of the first `count` satellites of a list in the axes of the engine: x, y, z in metres,
 * one after the other. Nothing is allocated. With a Float32Array a position is good to half a metre.
 */
export function positionsAt(
	list: readonly Orbit[],
	t: number,
	out: Float32Array | Float64Array,
	count = list.length
): void {
	const [c, s] = [Math.cos(EARTH_SPIN * t), Math.sin(EARTH_SPIN * t)];
	const n = Math.min(count, list.length, Math.floor(out.length / 3));
	for (let i = 0; i < n; i++) {
		const o = list[i]!;
		const a = o.phase + o.rate * t;
		const u = Math.cos(a) * o.radius;
		const v = Math.sin(a) * o.radius;
		const x = o.p.x * u + o.q.x * v;
		const z = o.p.z * u + o.q.z * v;
		out[3 * i] = x * c - z * s;
		out[3 * i + 1] = o.p.y * u + o.q.y * v;
		out[3 * i + 2] = z * c + x * s;
	}
}

// ── The orbit that stands still over the ground ─────────────────────────────

/** Radius of the Earth at the equator (WGS 84), from which the height of that orbit is counted. */
export const EQUATOR_RADIUS = 6_378_137;
/** Metres from the middle of the Earth at which one turn takes exactly one turn of the Earth. */
export const GEO_RADIUS = Math.cbrt(GM / EARTH_SPIN ** 2);
/** Metres above the equator: the published 35,786 km. */
export const GEO_ALTITUDE = GEO_RADIUS - EQUATOR_RADIUS;

/**
 * A satellite with the period of the Earth's turning. It is geostationary only if its orbit is
 * a circle above the equator in the direction of the turning: inclination 0. With any other
 * inclination it is geosynchronous and draws a figure of eight over the ground once a day.
 */
export const synchronous = (lon: number, inclination = 0): Orbit => ({
	...orbitOf({ altitude: GEO_RADIUS - EARTH_RADIUS, inclination, node: lon, phase: 0 }),
	// The rate is that of the Earth itself, so that rounding cannot make the satellite drift.
	rate: EARTH_SPIN
});
