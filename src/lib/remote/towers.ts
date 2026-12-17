/**
 * The aircraft that talks to towers on the ground, until the last one is out of reach.
 *
 * Three invented towers stand near its way to the coast. It uses the nearest one, and changes
 * only when another is clearly nearer. How far a tower reaches differs from network to network.
 * Height, spacing and reach follow the planning assumptions of ECC Report 233 for Europe, as kept
 * in data/raw/remote/aircraft.json: they are no general values and describe no network here.
 */
import { Vector3 } from 'three';
import { EARTH_RADIUS } from '../physics/facts';
import { DEG, type LocalFrame, smoothstep, surfaceFrame } from '../world/math';
import { type Rule, type Service, serviceOver } from './orbits';
import { atSpot, type Geo, positionOf, VOYAGES } from './places';

/** Metres from the aircraft to a tower that still carries the connection: the typical value of 70 to 150 km. */
export const REACH = 90_000;
/** Another tower has to be nearer by this many metres before it takes over. Assumption. */
export const NEARER = 15_000;
/** Height of the antennas above the ground in metres. */
export const TOWER_HEIGHT = 30;

/** Places of the towers, about 150 km apart; nothing that exists is meant. The last one stands near the coast. */
export const TOWERS: readonly Geo[] = [
	{ lat: 38.85, lon: -119.25 },
	{ lat: 38.6, lon: -120.95 },
	{ lat: 38.2, lon: -122.65 }
];
/** Metres of its way after which the aircraft leaves the land (Natural Earth, 1:10 million). */
export const COAST = 312_000;
/** Seconds after which it crosses the coast. */
export const COAST_AT = COAST / VOYAGES.overland.speed;

/** Top of a tower in Earth-centred metres. */
export const towerTop = (i: number, out = new Vector3()): Vector3 =>
	atSpot({ ...TOWERS[i]!, up: TOWER_HEIGHT }, out);

/**
 * Beside every tower stands one for phones, so that both can be compared in one picture: compass
 * bearing from the first to the second, metres between them, and height of its antennas. Chosen by us.
 */
export const PHONE_MAST = { bearing: 330, distance: 200, height: 24 } as const;
/** Axes of a tower: x east, y up, z south, with the origin on the ground below it. */
export const towerFrame = (i: number): LocalFrame => FRAMES[i]!;
const FRAMES = TOWERS.map(({ lat, lon }) => surfaceFrame(lat, lon, EARTH_RADIUS));
/** The antennas of the tower for phones in Earth-centred metres. */
export function phoneTop(i: number, out = new Vector3(), height: number = PHONE_MAST.height): Vector3 {
	const { origin, east, up, north } = FRAMES[i]!;
	const { bearing, distance } = PHONE_MAST;
	return out
		.copy(origin)
		.addScaledVector(east, Math.sin(bearing * DEG) * distance)
		.addScaledVector(north, Math.cos(bearing * DEG) * distance)
		.addScaledVector(up, height);
}

const TOPS = TOWERS.map((_, i) => towerTop(i));
/** Metres from the aircraft to every tower, `t` seconds after it set out. */
export function distances(t: number): number[] {
	const here = positionOf('overland', t);
	return TOPS.map((p) => p.distanceTo(here));
}

const RULE: Rule = { limit: -REACH, margin: NEARER };
/** Long enough for the last tower to be out of reach. */
export const FLIGHT = 2400;
let services: readonly Service[] | null = null;
/** Which tower serves when; `by` −1 is none. */
export const towerServices = (): readonly Service[] =>
	(services ??= serviceOver((t) => distances(t).map((d) => -d), RULE, 0, FLIGHT, undefined, 5));

/** The moment at which the last tower is out of reach. */
export const lostAt = (): number => towerServices().at(-1)!.from;

export interface Contact {
	/** Index of the tower in charge, or −1. */
	readonly tower: number;
	/** Metres to it. */
	readonly distance: number;
	/** 1 nearby, 0 where the connection ends: for drawing, not a field strength. */
	readonly strength: number;
}

export function contactAt(t: number): Contact {
	const all = towerServices();
	let i = all.length - 1;
	while (i > 0 && all[i]!.from > t) i--;
	const tower = all[i]!.by;
	if (tower < 0) return { tower, distance: Infinity, strength: 0 };
	const distance = distances(t)[tower]!;
	return { tower, distance, strength: 1 - smoothstep(0.7 * REACH, REACH, distance) };
}

/** Metres over the ground at which somebody at a height sees the top of a tower on the horizon. */
export const horizon = (up: number, top = TOWER_HEIGHT): number =>
	EARTH_RADIUS *
	(Math.acos(EARTH_RADIUS / (EARTH_RADIUS + up)) + Math.acos(EARTH_RADIUS / (EARTH_RADIUS + top)));
