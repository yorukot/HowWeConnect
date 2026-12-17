import { Matrix4, Quaternion, Vector3 } from 'three';

export const DEG = Math.PI / 180;

export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
export const saturate = (x: number) => clamp(x, 0, 1);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Interpolates in the logarithm: equal steps in t are equal ratios. */
export const loglerp = (a: number, b: number, t: number) => a * Math.pow(b / a, t);

export function smoothstep(a: number, b: number, x: number): number {
	const t = saturate((x - a) / (b - a));
	return t * t * (3 - 2 * t);
}

export const easeInOut = (t: number) => {
	const x = saturate(t);
	return x * x * x * (x * (x * 6 - 15) + 10);
};
export const easeOut = (t: number) => 1 - Math.pow(1 - saturate(t), 3);

/**
 * Monotone cubic interpolation through (time, value) keys (Fritsch–Carlson).
 * Motion never overshoots a key and its speed is continuous, which is what keeps
 * a long zoom from feeling like a series of separate moves.
 */
export function track(keys: readonly (readonly [number, number])[]): (t: number) => number {
	const n = keys.length;
	const xs = keys.map((k) => k[0]);
	const ys = keys.map((k) => k[1]);
	const slope: number[] = [];
	for (let i = 0; i < n - 1; i++) slope.push((ys[i + 1]! - ys[i]!) / (xs[i + 1]! - xs[i]!));
	const m: number[] = [0];
	for (let i = 1; i < n - 1; i++) {
		const a = slope[i - 1]!;
		const b = slope[i]!;
		if (a * b <= 0) m.push(0);
		else {
			const ha = xs[i]! - xs[i - 1]!;
			const hb = xs[i + 1]! - xs[i]!;
			const wa = 2 * hb + ha;
			const wb = hb + 2 * ha;
			m.push((wa + wb) / (wa / a + wb / b));
		}
	}
	m.push(0);
	return (t) => {
		if (t <= xs[0]!) return ys[0]!;
		if (t >= xs[n - 1]!) return ys[n - 1]!;
		let i = 0;
		while (t > xs[i + 1]!) i++;
		const h = xs[i + 1]! - xs[i]!;
		const s = (t - xs[i]!) / h;
		const s2 = s * s;
		const s3 = s2 * s;
		return (
			(2 * s3 - 3 * s2 + 1) * ys[i]! +
			(s3 - 2 * s2 + s) * h * m[i]! +
			(-2 * s3 + 3 * s2) * ys[i + 1]! +
			(s3 - s2) * h * m[i + 1]!
		);
	};
}

/** Unit vector for a latitude and longitude. +y is north, +x is 0° E, −z is 90° E. */
export function geoToUnit(latDeg: number, lonDeg: number, out = new Vector3()): Vector3 {
	const lat = latDeg * DEG;
	const lon = lonDeg * DEG;
	return out.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon));
}

export interface LocalFrame {
	origin: Vector3;
	east: Vector3;
	north: Vector3;
	up: Vector3;
	/** Rotates local (x = east, y = up, z = south) into world axes. */
	quat: Quaternion;
}

/** East–north–up frame at a point on a sphere centred on the world origin. */
export function surfaceFrame(latDeg: number, lonDeg: number, radius: number): LocalFrame {
	const up = geoToUnit(latDeg, lonDeg);
	const east = new Vector3(0, 1, 0).cross(up).normalize();
	const north = new Vector3().crossVectors(up, east).normalize();
	const south = north.clone().negate();
	const quat = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(east, up, south));
	return { origin: up.clone().multiplyScalar(radius), east, north, up, quat };
}

/**
 * Orientation of a camera that looks at its focus from `azimuth` (degrees, clockwise
 * from north, the compass bearing at which the camera stands) and `elevation`.
 */
export function lookFrom(
	frame: Pick<LocalFrame, 'east' | 'north' | 'up'>,
	azimuthDeg: number,
	elevationDeg: number,
	rollDeg = 0
): Quaternion {
	const az = azimuthDeg * DEG;
	const el = elevationDeg * DEG;
	const back = new Vector3()
		.addScaledVector(frame.north, Math.cos(az) * Math.cos(el))
		.addScaledVector(frame.east, Math.sin(az) * Math.cos(el))
		.addScaledVector(frame.up, Math.sin(el));
	// Directly overhead, up and back are parallel. Use the bearing to keep the rows horizontal.
	const right =
		Math.abs(Math.cos(el)) < 1e-10
			? new Vector3().addScaledVector(frame.north, Math.sin(az)).addScaledVector(frame.east, -Math.cos(az))
			: new Vector3().crossVectors(frame.up, back).normalize();
	const up = new Vector3().crossVectors(back, right);
	const quat = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, up, back));
	if (rollDeg) quat.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), rollDeg * DEG));
	return quat;
}
