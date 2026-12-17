/**
 * The natural surroundings: air, clouds and sea.
 *
 * Plain numbers, like `World` and `Travel`: a step of the tour describes them as a function of
 * its own time, and going from one step to another blends them. What moves by itself (waves,
 * drifting clouds) takes the clock that is passed to the actors, not these numbers.
 *
 * How much of the surroundings is seen instead of the map on paper follows from the height of
 * the camera, so that no step has to think of it; `natural` only says whether they are there.
 */
import { EARTH_RADIUS } from '../physics/facts';
import { clamp, DEG, lerp, type LocalFrame, smoothstep, surfaceFrame } from '../world/math';
import { Vector3 } from 'three';

/** A ship on the water, for its wake. */
export interface Vessel {
	/** Where its middle is, in metres east and south of the place. */
	x: number;
	z: number;
	/** Compass bearing in degrees. */
	course: number;
	/** Length and width at the waterline in metres. */
	length: number;
	beam: number;
	/** Metres per second through the water. */
	speed: number;
}

export interface Surroundings {
	/** 0 the map on paper from every height, 1 natural surroundings where the camera is low enough. */
	natural: number;
	/** The place the waves and clouds belong to, in degrees. Steps that show the same sea keep it. */
	lat: number;
	lon: number;
	/** Metres by which the surface lies above the sphere. */
	level: number;
	/** Compass bearing of the sun and its height above the horizon, in degrees, at the place. */
	sunBearing: number;
	sunHeight: number;
	/** 0 the clearest air, 1 thick haze. */
	haze: number;
	/** Low clouds: 0 none, 0.5 broken, 1 nearly closed. */
	clouds: number;
	/** Thin high cloud: 0 none, 1 a veil over the whole sky. */
	cirrus: number;
	/** What lies below the air: 0 the sea, 1 plain land for the models of others to stand on. */
	land: number;
	/** The land: 0 dry hills, 1 snow. */
	snow: number;
	/** Height of the camera in metres up to which nothing of the map is seen. */
	natureTo: number;
	/** Significant height of the waves in metres, length of the strongest, bearing towards which they run. */
	waves: number;
	wavesLength: number;
	wavesToward: number;
	/** Strength of the wake of `ship`: 0 none, 1 as it is. */
	wake: number;
	ship: Vessel;
}

/** The open Pacific on a fair afternoon with a moderate wind, seen as a map for as long as nobody asks for more. */
export const CALM_AIR: Surroundings = {
	natural: 0,
	lat: 38,
	lon: -148,
	level: 0,
	sunBearing: 222,
	sunHeight: 40,
	haze: 0.35,
	clouds: 0.5,
	cirrus: 0.25,
	land: 0,
	snow: 0,
	natureTo: 40_000,
	waves: 2,
	wavesLength: 76,
	wavesToward: 80,
	wake: 0,
	ship: { x: 0, z: 0, course: 90, length: 330, beam: 48, speed: 9 }
};

export const cloneSurroundings = (s: Surroundings): Surroundings => ({ ...s, ship: { ...s.ship } });

export function copySurroundings(from: Surroundings, to: Surroundings): Surroundings {
	const { ship } = to;
	Object.assign(to, from, { ship });
	Object.assign(ship, from.ship);
	return to;
}

/** Numbers that go over evenly. */
const EVEN = [
	'natural',
	'level',
	'sunHeight',
	'haze',
	'clouds',
	'cirrus',
	'land',
	'snow',
	'natureTo',
	'waves'
] as const satisfies readonly (keyof Surroundings)[];
/** Numbers that say which pattern it is. They change at once, in the middle of the way. */
const PATTERN = [
	'lat',
	'lon',
	'wavesLength',
	'wavesToward'
] as const satisfies readonly (keyof Surroundings)[];

/** Between two bearings, the short way round. */
export const blendBearing = (a: number, b: number, t: number): number => {
	const turn = ((((b - a) % 360) + 540) % 360) - 180;
	return (((a + turn * t) % 360) + 360) % 360;
};

/** A ship may move by this many metres while two steps go over into one another. */
const SAIL = 2000;

/** The state between two others; `out` may be `a` or `b`. */
export function blendSurroundings(
	a: Surroundings,
	b: Surroundings,
	t: number,
	out: Surroundings
): Surroundings {
	if (t >= 1) return copySurroundings(b, out);
	if (t <= 0) return copySurroundings(a, out);
	const nearer = t < 0.5 ? a : b;
	const same = a.lat === b.lat && a.lon === b.lon;
	const { x, z, course, length, beam, speed } = nearer.ship;
	const along = same && Math.hypot(a.ship.x - b.ship.x, a.ship.z - b.ship.z) < SAIL;
	const wake = along
		? lerp(a.wake, b.wake, t)
		: // Another ship: the wake of the old one is gone before the new one has any.
			nearer.wake * Math.abs(1 - 2 * t);
	const ship = along
		? {
				x: lerp(a.ship.x, b.ship.x, t),
				z: lerp(a.ship.z, b.ship.z, t),
				course: blendBearing(a.ship.course, b.ship.course, t),
				length: lerp(a.ship.length, b.ship.length, t),
				beam: lerp(a.ship.beam, b.ship.beam, t),
				speed: lerp(a.ship.speed, b.ship.speed, t)
			}
		: { x, z, course, length, beam, speed };
	const bearing = blendBearing(a.sunBearing, b.sunBearing, t);
	for (const key of PATTERN) out[key] = nearer[key];
	// Between two places there is the map for a moment: the ground of the one never carries the sky of the other.
	const there = same ? 1 : smoothstep(0.15, 0.85, Math.abs(1 - 2 * t));
	for (const key of EVEN) out[key] = same ? lerp(a[key], b[key], t) : nearer[key];
	out.natural *= there;
	out.sunBearing = same ? bearing : nearer.sunBearing;
	out.wake = wake;
	Object.assign(out.ship, ship);
	return out;
}

/** Height in metres from which on there is only the map. */
export const MAP_FROM = 600_000;

/** Share of natural surroundings in the picture from a height above the surface: 0 map, 1 nature. */
export function naturalAt(height: number, natureTo = CALM_AIR.natureTo): number {
	const way = Math.log(MAP_FROM / clamp(height, 1, 1e12)) / Math.log(MAP_FROM / natureTo);
	return smoothstep(0, 1, way);
}

/** The same with the wish of the state. */
export const naturalOf = (s: Surroundings, height: number): number =>
	s.natural * naturalAt(height, s.natureTo);

/** Whether the land is that of the high mountains in the north, and not the ice in the south. */
export const mountainous = (s: Pick<Surroundings, 'lat' | 'snow'>): number => (s.lat > 0 ? s.snow : 0);

/** Whether the map below is hidden altogether, so that it need not be drawn. */
export const hidesMap = (s: Surroundings, height: number): boolean => naturalOf(s, height) > 0.998;

const frames = new Map<string, LocalFrame>();
/** Axes of the place of the surroundings: x east, y up, z south, with the origin at sea level. */
export function placeOf(s: Pick<Surroundings, 'lat' | 'lon'>): LocalFrame {
	const key = `${s.lat},${s.lon}`;
	let frame = frames.get(key);
	if (!frame) {
		if (frames.size > 32) frames.clear();
		frames.set(key, (frame = surfaceFrame(s.lat, s.lon, EARTH_RADIUS)));
	}
	return frame;
}

/** Direction towards the sun as a unit vector in the axes of the Earth. */
export function sunOf(s: Surroundings, out = new Vector3()): Vector3 {
	const { east, north, up } = placeOf(s);
	const [bearing, height] = [s.sunBearing * DEG, s.sunHeight * DEG];
	return out
		.set(0, 0, 0)
		.addScaledVector(east, Math.sin(bearing) * Math.cos(height))
		.addScaledVector(north, Math.cos(bearing) * Math.cos(height))
		.addScaledVector(up, Math.sin(height));
}
