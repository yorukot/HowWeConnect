/**
 * What opens in "Beyond the reach of cables", and where its parts are then: the two antennas that
 * are taken apart, where a steered antenna looks, and how the satellites are turned.
 *
 * Plain functions of the state. The models, the signal and the labels all ask here, so that a
 * cable, the light on it and its name stay together while its part floats away.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Remote } from '../../remote/state';
import aircraft from '../../remote/layout/aircraft.json';
import antennas from '../../remote/layout/antennas.json';
import space from '../../remote/layout/space.json';
import { CONSTELLATION, intoEarthAxes, type Satellite, satelliteAt, servedBy } from '../../remote/orbits';
import { EARTH_RADIUS } from '../../physics/facts';
import { atSpot, HIGH, headingOf, positionOf, type VehicleId } from '../../remote/places';
import { DEG, easeInOut, saturate } from '../../world/math';

// ── Exploded views ──────────────────────────────────────────────────────────

export type ExplodedId = 'steered' | 'flat';

interface Layer {
	readonly part: string;
	readonly order: number;
	readonly direction: readonly number[];
	readonly distance: number;
	readonly key: string;
	/** Point for a leader line at the assembled place. */
	readonly touch: readonly number[];
}

/** The layers of both antennas, as the layout file lists them: from the cover down to the skin. */
export const LAYERS: Record<ExplodedId, readonly Layer[]> = {
	steered: antennas.steered.layers,
	flat: antennas.flat.layers
};
const FIRST = { steered: 7, flat: 8 } as const;

/** Share of the opening after which the next layer sets out, and that each of them needs. */
const WAIT = 0.085;
const WAY = 1 - WAIT * 6;

/**
 * Share of its way that a layer has gone when an antenna is so far open. The cover leaves first
 * and each further layer a little later, so that one sees what was below what.
 */
export function layerAt(kind: ExplodedId, order: number, open: number): number {
	const turn = Math.min(6, FIRST[kind] - order);
	return easeInOut((open - turn * WAIT) / WAY);
}

const SHIFTS = new Map(
	(['steered', 'flat'] as const).flatMap((kind) =>
		LAYERS[kind].map((l) => [`${kind} ${l.part}`, { ...l, kind }] as const)
	)
);

/** Metres by which a layer has left its place, in the axes of the aircraft. */
export function layerShift(kind: ExplodedId, part: string, open: number, out = new Vector3()): Vector3 {
	const layer = SHIFTS.get(`${kind} ${part}`);
	if (!layer) return out.set(0, 0, 0);
	const way = layer.distance * layerAt(kind, layer.order, open);
	const [x, y, z] = layer.direction;
	return out.set(x! * way, y! * way, z! * way);
}

/** Place of the antennas on the crown, in the axes of the aircraft. */
export const CROWN = new Vector3(...(aircraft.radome.at as [number, number, number]));

// ── Where an antenna looks ──────────────────────────────────────────────────

export interface Pointing {
	/** Degrees to starboard of the direction of flight, and above the horizon of the aircraft. */
	azimuth: number;
	elevation: number;
}

const _up = new Vector3();
const _ahead = new Vector3();
const _right = new Vector3();
const _to = new Vector3();

/** Position and attitude of a vehicle, like `attitudeOf`, without making anything new. */
export function poseVehicle(id: VehicleId, t: number, origin: Vector3, quat: Quaternion): void {
	positionOf(id, t, origin);
	_up.copy(origin).normalize();
	headingOf(id, t, _ahead);
	_right.crossVectors(_ahead, _up);
	quat.setFromRotationMatrix(_basis.makeBasis(_ahead, _up, _right));
	if (id !== 'ship') return;
	// A ship this long hardly moves in a moderate sea, but it is never quite still.
	origin.addScaledVector(_up, 0.1 * Math.sin(0.53 * t) + 0.05 * Math.sin(0.83 * t + 1));
	quat.multiply(_turn.setFromAxisAngle(X, (0.14 * Math.sin(0.41 * t) + 0.05 * Math.sin(0.67 * t + 2)) * DEG));
	quat.multiply(_turn.setFromAxisAngle(Z, 0.05 * Math.sin(0.49 * t + 0.6) * DEG));
}
const _basis = new Matrix4();

const _origin = new Vector3();
const _quat = new Quaternion();

/** Direction from a vehicle to a point in Earth-centred metres, in its own axes. */
export function towards(id: VehicleId, t: number, point: Vector3, out = new Vector3()): Vector3 {
	poseVehicle(id, t, _origin, _quat);
	return out.copy(point).sub(_origin).applyQuaternion(_quat.invert()).normalize();
}

export function pointingOf(direction: Vector3, out: Pointing): Pointing {
	out.azimuth = Math.atan2(direction.z, direction.x) / DEG;
	out.elevation = Math.asin(direction.y) / DEG;
	return out;
}

/** And back: a direction in the axes of the vehicle. */
export function directionOf({ azimuth, elevation }: Pointing, out = new Vector3()): Vector3 {
	const c = Math.cos(elevation * DEG);
	return out.set(Math.cos(azimuth * DEG) * c, Math.sin(elevation * DEG), Math.sin(azimuth * DEG) * c);
}

/** Seconds in which the shown satellite crosses the sky once there and back. */
const SWEEP = 19;

/**
 * Where the antenna on the crown of an aircraft looks. Closed it looks at its satellite. Taken
 * apart, it shows how it follows one: the same slow movement for both kinds, so that one sees
 * what turns in one of them and what stands still in the other.
 * @param open how far it is taken apart
 * @param sweep clock of the movement, in seconds
 */
export function lookOf(id: VehicleId, flown: number, open: number, sweep: number, out: Pointing): Pointing {
	pointingOf(towards(id, flown, atSpot(HIGH, _to), _to), out);
	const show = easeInOut(open);
	if (show <= 0) return out;
	const a = (sweep / SWEEP) * 2 * Math.PI;
	out.azimuth += show * (44 * Math.sin(a) - 8);
	out.elevation += show * (7 - 15 * Math.cos(a) * Math.cos(a) + 6);
	return out;
}

const PIVOT_AZIMUTH = new Vector3(...(antennas.steered.azimuth.pivot as [number, number, number]));
const PIVOT_PANEL = new Vector3(...(antennas.steered.elevation.pivot as [number, number, number]));
/**
 * Where a line to the name of a layer ends, in the axes of the layout. What turns is touched on the
 * axis that it turns about, so that the line stays on it wherever the antenna looks.
 */
export function touchOf({ part, touch }: Layer): readonly number[] {
	if (part === 'antenna-panel') return antennas.steered.elevation.pivot;
	// The upper side of the disc that carries the two arms.
	if (part === 'turning-frame') return [PIVOT_AZIMUTH.x, 0.093, PIVOT_AZIMUTH.z];
	return touch;
}
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const _turn = new Quaternion();
const _tip = new Quaternion();
const _part = new Matrix4();
const ONE = new Vector3(1, 1, 1);

/** Turns a matrix about a point: first `quat`, with `pivot` as its middle, then `shift`. */
export function aboutPivot(pivot: Vector3, quat: Quaternion, shift: Vector3, out: Matrix4): Matrix4 {
	_to.copy(pivot).negate().applyQuaternion(quat).add(pivot).add(shift);
	return out.compose(_to, quat, ONE);
}

/**
 * Place of a part of an antenna in the axes of the aircraft, for a geometry in the axes of the
 * layout (origin on the skin at the crown).
 */
export function antennaPart(
	kind: ExplodedId,
	part: string,
	open: number,
	look: Pointing,
	out: Matrix4
): Matrix4 {
	const shift = layerShift(kind, part, open, _ahead).add(CROWN);
	const turns = kind === 'steered' && (part === 'turning-frame' || part === 'antenna-panel');
	if (!turns) return out.makeTranslation(shift);
	_turn.setFromAxisAngle(Y, -look.azimuth * DEG);
	aboutPivot(PIVOT_AZIMUTH, _turn, shift, out);
	if (part === 'antenna-panel') {
		_tip.setFromAxisAngle(Z, look.elevation * DEG);
		out.multiply(aboutPivot(PIVOT_PANEL, _tip, _right.set(0, 0, 0), _part));
	}
	return out;
}

const _pointing: Pointing = { azimuth: 0, elevation: 0 };
/**
 * What happens to a point of a course, given in the axes of the closed aircraft, that runs through a
 * part of its antenna: it is lifted with its layer, and turns with it where the layer turns.
 */
export function tieTo(part: string, r: Pick<Remote, 'flown' | 'radome' | 'sweep'>, out: Matrix4): Matrix4 {
	lookOf('first', r.flown, r.radome, r.sweep, _pointing);
	return antennaPart('steered', part, r.radome, _pointing, out).multiply(FROM_CROWN);
}
const FROM_CROWN = new Matrix4().makeTranslation(-CROWN.x, -CROWN.y, -CROWN.z);

// ── Satellites ──────────────────────────────────────────────────────────────

/** Axes of the high satellite: x east, y away from the Earth, z south. */
export const HIGH_POSE = (() => {
	const origin = atSpot(HIGH);
	const up = origin.clone().normalize();
	const east = new Vector3(0, 1, 0).cross(up).normalize();
	const south = new Vector3().crossVectors(east, up);
	return { origin, quat: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(east, up, south)) };
})();

const _next = new Vector3();

/** Position and attitude of a low satellite: x along its wings, y away from the Earth, z against its way. */
export function poseSatellite(s: Satellite, t: number, origin: Vector3, quat: Quaternion): void {
	satelliteAt(s, t, origin);
	_up.copy(origin).normalize();
	// Its way among the stars, seen in axes that turn with the Earth.
	const a = s.phase + s.rate * t;
	_next.copy(s.q).multiplyScalar(Math.cos(a)).addScaledVector(s.p, -Math.sin(a));
	_ahead.copy(intoEarthAxes(_next, t));
	_right.crossVectors(_ahead, _up).normalize();
	_ahead.crossVectors(_up, _right);
	// It flies with its wings across its way and the thruster behind, see `flight` in the layout.
	quat.setFromRotationMatrix(_basis.makeBasis(_right, _up, _ahead.negate()));
}

/** Angle by which the wings of the high satellite turn their cells to the sun, given in its own axes. */
export const highWings = (sun: Vector3): number => Math.atan2(-sun.x, sun.y);
/** The same for a low one. */
export const lowWings = (sun: Vector3): number => Math.atan2(sun.z, sun.y);

export const RELAY = (() => {
	const { relay, beams } = space.geostationary;
	const beam = (name: string) => beams.find((b) => b.name === name)!;
	const v = (p: readonly number[]) => new Vector3(p[0]!, p[1]!, p[2]!);
	const [from, to] = [beam(relay.receive), beam(relay.send)];
	return {
		/** Through the high satellite: from one reflector to the other, in its own axes. */
		high: [v(from.reflector), v(from.feed), ...relay.through.map(v), v(to.feed), v(to.reflector)],
		/** Through a low one: from a flat panel through its body to a small dish. */
		low: [v(space.low.userPanels[0]!), new Vector3(0.2, 0, -0.3), v(space.low.gatewayDishes[0]!)]
	} as const;
})();

/** Where the dish of the ground station looks, and the same for any that stands at a place. */
export function siteLook(direction: Vector3, out: Pointing): Pointing {
	// x east, y up, z south: a bearing counts from north over east.
	out.azimuth = Math.atan2(direction.x, -direction.z) / DEG;
	out.elevation = Math.asin(saturate(direction.y)) / DEG;
	return out;
}

// ── Orbits with their heights ───────────────────────────────────────────────

/** The low satellite that is shown from close by and whose orbit is drawn: it serves the second aircraft. */
export const lowShown = (orbit: number): number => servedBy('second', orbit)[0] ?? -1;

/** Where a satellite stands: the high one, or the low one that is shown. */
export function satellitePlace(which: 'high' | 'low', orbit: number, out = new Vector3()): Vector3 {
	if (which === 'high') return out.copy(HIGH_POSE.origin);
	const i = lowShown(orbit);
	return i < 0 ? out.set(0, 0, 0) : satelliteAt(CONSTELLATION[i]!, orbit, out);
}

/** A point on the line from the ground below a satellite up to it; 0 is the ground. */
export function heightPoint(
	which: 'high' | 'low',
	share: number,
	orbit: number,
	out = new Vector3()
): Vector3 {
	satellitePlace(which, orbit, out);
	const top = out.length();
	return top > 0 ? out.multiplyScalar((EARTH_RADIUS + (top - EARTH_RADIUS) * share) / top) : out;
}
