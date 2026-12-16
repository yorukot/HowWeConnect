/**
 * Where everything of "Beyond the reach of cables" is.
 *
 * Every position of this part stands here and nowhere else, so that a place can be moved by
 * changing one line; distances, elevations and delays are worked out from it. All of them are
 * chosen for the story. No aircraft, ship, house, station or ground station that exists stands
 * at these coordinates or is meant by them.
 *
 * The Earth is a sphere here, as everywhere in the engine, and everything is measured in axes
 * that turn with it. What the sphere costs is in research/part-06/calculations.md.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { EARTH_RADIUS, ORBITS } from '../physics/facts';
import { DEG, geoToUnit, type LocalFrame, surfaceFrame } from '../world/math';

export interface Geo {
	readonly lat: number;
	readonly lon: number;
}
/** A place with its height above the sphere in metres. */
export interface Spot extends Geo {
	readonly up: number;
}

/** A straight way: along a great circle at constant height and constant speed. */
export interface Voyage {
	/** Where it is at time 0, and the place it heads for. */
	readonly from: Geo;
	readonly to: Geo;
	/** Metres above the sea. */
	readonly up: number;
	/** Metres per second over the ground. */
	readonly speed: number;
}

/** 35,000 ft. */
const CRUISE = 10_668;
const AIRCRAFT_SPEED = 250;
const SHIP_SPEED = 9;

/**
 * - `first` the aircraft of the first steps, in the middle of the ocean
 * - `second` the one with a low satellite, about 1,000 km off the coast
 * - `overland` the one that talks to towers and flies out to sea
 */
export type VehicleId = 'first' | 'second' | 'overland' | 'ship';

export const VOYAGES: Record<VehicleId, Voyage> = {
	// On the way from Taipei to Los Angeles, far south of the shortest line.
	first: {
		from: { lat: 38.05, lon: -148.42 },
		to: { lat: 33.94, lon: -118.41 },
		up: CRUISE,
		speed: AIRCRAFT_SPEED
	},
	second: {
		from: { lat: 38, lon: -135.5 },
		to: { lat: 37.62, lon: -122.38 },
		up: CRUISE,
		speed: AIRCRAFT_SPEED
	},
	overland: {
		from: { lat: 38.9, lon: -119.6 },
		to: { lat: 21.32, lon: -157.92 },
		up: CRUISE,
		speed: AIRCRAFT_SPEED
	},
	ship: { from: { lat: 38, lon: -148 }, to: { lat: 33.75, lon: -118.2 }, up: 0, speed: SHIP_SPEED }
};

/** Ground stations: for the high satellite, and for the low ones near each of the places. */
export type GatewayId = 'gateway' | 'gateway-low' | 'gateway-north' | 'gateway-south';
export type SiteId = 'home' | 'station' | 'server' | GatewayId;

export const SITES: Record<SiteId, Spot> = {
	/** An invented cabin in the northern Selkirk Mountains, Canada (data/raw/remote/homes.json). */
	home: { lat: 51.5978, lon: -117.9525, up: 2073 },
	/** An invented research station on the ice of Marie Byrd Land, near the coast (data/raw/remote/antarctica.json). */
	station: { lat: -77.6, lon: -155, up: 270 },
	/** The other end of the connection, in the city where the submarine cables of Part 04 arrive. */
	server: { lat: 34.05, lon: -118.24, up: 0 },
	gateway: { lat: 39, lon: -119, up: 0 },
	// Near the coast, so that one low satellite is high above it and above the second aircraft.
	'gateway-low': { lat: 39, lon: -123.2, up: 0 },
	'gateway-north': { lat: 47, lon: -117.5, up: 0 },
	'gateway-south': { lat: -46, lon: 169.5, up: 0 }
};

/** The satellite that stays above one place of the equator. */
export const HIGH: Spot = { lat: 0, lon: -150, up: ORBITS.geo };

export type PlaceId = VehicleId | SiteId;
export const VEHICLE_IDS = Object.keys(VOYAGES) as VehicleId[];
export const SITE_IDS = Object.keys(SITES) as SiteId[];
/** Ground stations that talk to low satellites. */
export const LOW_GATEWAYS: readonly GatewayId[] = ['gateway-low', 'gateway-north', 'gateway-south'];
export const isVehicle = (id: PlaceId): id is VehicleId => id in VOYAGES;

/** Earth-centred metres of a place on the globe. */
export const atSpot = ({ lat, lon, up }: Spot, out = new Vector3()): Vector3 =>
	geoToUnit(lat, lon, out).multiplyScalar(EARTH_RADIUS + up);

export function spotOf(p: Vector3): Spot {
	const r = p.length();
	return { lat: Math.asin(p.y / r) / DEG, lon: Math.atan2(-p.z, p.x) / DEG, up: r - EARTH_RADIUS };
}

/** Start and first direction of every voyage as unit vectors; everything else is a turn between them. */
const COURSES = Object.fromEntries(
	VEHICLE_IDS.map((id) => {
		const { from, to } = VOYAGES[id];
		const start = geoToUnit(from.lat, from.lon);
		const goal = geoToUnit(to.lat, to.lon);
		return [id, { start, ahead: goal.addScaledVector(start, -goal.dot(start)).normalize() }];
	})
) as Record<VehicleId, { start: Vector3; ahead: Vector3 }>;

const turnOf = (id: VehicleId, t: number) => (VOYAGES[id].speed * t) / EARTH_RADIUS;

/** Earth-centred position of a place after `t` seconds of its voyage; the others stay where they are. */
export function positionOf(id: PlaceId, t = 0, out = new Vector3()): Vector3 {
	if (!isVehicle(id)) return atSpot(SITES[id], out);
	const { start, ahead } = COURSES[id];
	const a = turnOf(id, t);
	return out
		.copy(start)
		.multiplyScalar(Math.cos(a))
		.addScaledVector(ahead, Math.sin(a))
		.multiplyScalar(EARTH_RADIUS + VOYAGES[id].up);
}

/** Direction in which a vehicle moves over the ground. */
export function headingOf(id: VehicleId, t = 0, out = new Vector3()): Vector3 {
	const { start, ahead } = COURSES[id];
	const a = turnOf(id, t);
	return out.copy(ahead).multiplyScalar(Math.cos(a)).addScaledVector(start, -Math.sin(a));
}

/** Compass bearing of a vehicle in degrees. */
export function bearingOf(id: VehicleId, t = 0): number {
	const { lat, lon } = spotOf(positionOf(id, t));
	const { east, north } = surfaceFrame(lat, lon, 1);
	const ahead = headingOf(id, t);
	return (Math.atan2(ahead.dot(east), ahead.dot(north)) / DEG + 360) % 360;
}

const frames = new Map<PlaceId, LocalFrame>();
/**
 * Axes of the surroundings of a place: x east, y up, z south, with the origin on the surface.
 * For a vehicle it is the point below its position at time 0: surroundings do not travel.
 */
export function frameOf(id: PlaceId): LocalFrame {
	let frame = frames.get(id);
	if (!frame) {
		const { lat, lon } = isVehicle(id) ? VOYAGES[id].from : SITES[id];
		const up = isVehicle(id) ? 0 : SITES[id].up;
		frames.set(id, (frame = surfaceFrame(lat, lon, EARTH_RADIUS + up)));
	}
	return frame;
}

/** A point of the surroundings of a place in Earth-centred metres. */
export function inFrame(id: PlaceId, x: number, y: number, z: number, out = new Vector3()): Vector3 {
	const { origin, east, up, north } = frameOf(id);
	return out.copy(origin).addScaledVector(east, x).addScaledVector(up, y).addScaledVector(north, -z);
}

/** And back: Earth-centred metres in the axes of the surroundings. */
export function toFrame(id: PlaceId, p: Vector3, out = new Vector3()): Vector3 {
	const { origin, east, up, north } = frameOf(id);
	const [x, y, z] = [p.x - origin.x, p.y - origin.y, p.z - origin.z];
	return out.set(
		x * east.x + y * east.y + z * east.z,
		x * up.x + y * up.y + z * up.z,
		-(x * north.x + y * north.y + z * north.z)
	);
}

export interface Attitude {
	/** Origin of the vehicle's own axes in Earth-centred metres. */
	readonly origin: Vector3;
	/** Turns its axes (x forward, y up, z to starboard) into those of the world. */
	readonly quat: Quaternion;
}

/** Position and attitude of a vehicle: level, and straight along its way. */
export function attitudeOf(id: VehicleId, t = 0): Attitude {
	const origin = positionOf(id, t);
	const up = origin.clone().normalize();
	const ahead = headingOf(id, t);
	const right = new Vector3().crossVectors(ahead, up);
	return { origin, quat: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(ahead, up, right)) };
}

/** A point given in the axes of a vehicle, in Earth-centred metres. */
export function aboard(id: VehicleId, x: number, y: number, z: number, t = 0, out = new Vector3()): Vector3 {
	const { origin, quat } = attitudeOf(id, t);
	return out.set(x, y, z).applyQuaternion(quat).add(origin);
}

/** Metres over the ground between two places, along the sphere. */
export function groundDistance(a: Geo, b: Geo): number {
	const [p, q] = [geoToUnit(a.lat, a.lon), geoToUnit(b.lat, b.lon)];
	return EARTH_RADIUS * Math.atan2(new Vector3().crossVectors(p, q).length(), p.dot(q));
}
