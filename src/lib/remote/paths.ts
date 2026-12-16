/**
 * The lines that a signal follows, and the camera with it.
 *
 * Between an aircraft, a satellite and a ground station the line is straight. On board, at the
 * cabin and at the station it follows the cables of the layout files, rounded as in
 * src/lib/travel/path.ts, so that the visible cable and the way of the signal are one curve.
 * Over land it lies on the sphere.
 *
 * A course is a chain of such legs. Each leg keeps its points in the axes in which they stand
 * still: those of a vehicle, those of the surroundings of a place, or those of the Earth. That
 * way a cable on board keeps its millimetres although the aircraft is 6,000 km from the origin.
 */
import { Vector3 } from 'three';
import { EARTH_RADIUS } from '../physics/facts';
import { geoToUnit } from '../world/math';
import { Path, rounded, type Triple } from '../travel/path';
import aircraft from './layout/aircraft.json';
import { CONNECTIONS, type HighPlace, type LowPlace, wayOf } from './orbits';
import {
	aboard,
	type GatewayId,
	type Geo,
	groundDistance,
	inFrame,
	isVehicle,
	type PlaceId,
	positionOf,
	SITES,
	toFrame,
	type VehicleId
} from './places';
import { contactAt, towerTop } from './towers';

// ── Cables of the layout files ──────────────────────────────────────────────

/** Cables as they stand in a layout file, in the axes of their vehicle or place. */
export type Cables = Readonly<
	Record<
		string,
		{ readonly diameter: number; readonly bend: number; readonly points: readonly (readonly number[])[] }
	>
>;

const drawn = new WeakMap<Cables, Map<string, Path>>();
/** One cable of a layout file as a line that can be followed. */
export function cableOf(cables: Cables, id: string): Path {
	let paths = drawn.get(cables);
	if (!paths) drawn.set(cables, (paths = new Map()));
	let path = paths.get(id);
	if (!path) {
		const { points, bend } = cables[id]!;
		paths.set(id, (path = new Path(rounded(points as unknown as Triple[], bend))));
	}
	return path;
}

// ── Antennas ────────────────────────────────────────────────────────────────

const [radomeX, radomeY, radomeZ] = aircraft.radome.at as [number, number, number];
const belly = aircraft.antennas.find((a) => a.name === 'ground-fore')!;

/**
 * Where the signal leaves or reaches a vehicle or a place, in its own axes. The aircraft are
 * those of the layout. The others follow the dimension sheets in data/raw/remote and have to
 * be replaced by the points of the models once these are there.
 */
export const ANTENNAS: Record<Exclude<PlaceId, 'server'>, Triple> = {
	first: [radomeX, radomeY + aircraft.radome.height / 2, radomeZ],
	second: [radomeX, radomeY + 0.1, radomeZ],
	overland: [belly.at[0]!, belly.at[1]! + belly.height, belly.at[2]!],
	ship: [-80, 46.6, 9],
	home: [0, 7.5, 0],
	station: [0, 6, 0],
	gateway: [0, 6, 0],
	'gateway-low': [0, 1.5, 0],
	'gateway-north': [0, 1.5, 0],
	'gateway-south': [0, 1.5, 0]
};

/** The antenna of a vehicle or a place in Earth-centred metres. */
export function antennaOf(id: keyof typeof ANTENNAS, t = 0, out = new Vector3()): Vector3 {
	const [x, y, z] = ANTENNAS[id];
	return isVehicle(id) ? aboard(id, x, y, z, t, out) : inFrame(id, x, y, z, out);
}

// ── Courses ─────────────────────────────────────────────────────────────────

/**
 * - `cable` glass or copper of a layout file
 * - `indoors` radio between a device and an access point
 * - `sky` radio between an antenna, a satellite or a tower
 * - `land` fibre in the ground
 */
export type Medium = 'cable' | 'indoors' | 'sky' | 'land';
export type Axes = PlaceId | 'earth';

export interface Leg {
	readonly id: string;
	readonly medium: Medium;
	/** The axes in which its points are given. */
	readonly axes: Axes;
	readonly path: Path;
	/** Metres from the beginning of the course. */
	readonly from: number;
	readonly to: number;
}
export type Piece = Omit<Leg, 'from' | 'to'>;

export interface Course {
	readonly legs: readonly Leg[];
	readonly length: number;
}

/** Legs one after the other. */
export function chained(pieces: readonly Piece[]): Course {
	let length = 0;
	const legs = pieces.map((p) => ({ ...p, from: length, to: (length += p.path.length) }));
	return { legs, length };
}

/** The same course in the other direction. */
export const reversed = ({ legs }: Course): Course =>
	chained(
		[...legs]
			.reverse()
			.map(({ id, medium, axes, path }) => ({ id, medium, axes, path: new Path([...path.points].reverse()) }))
	);

/** The leg on which a distance from the beginning lies. */
export function legAt({ legs }: Course, s: number): Leg {
	let i = legs.length - 1;
	while (i > 0 && legs[i]!.from > s) i--;
	return legs[i]!;
}

/** From the axes of a leg into Earth-centred metres. */
export function toEarth(axes: Axes, p: Vector3, t = 0): Vector3 {
	if (axes === 'earth') return p;
	return isVehicle(axes) ? aboard(axes, p.x, p.y, p.z, t, p) : inFrame(axes, p.x, p.y, p.z, p);
}

/**
 * The point at a distance from the beginning of a course, in Earth-centred metres.
 * @param t seconds for which vehicles have been moving
 */
export function pointOn(course: Course, s: number, t = 0, out = new Vector3()): Vector3 {
	const { axes, path, from } = legAt(course, s);
	return toEarth(axes, path.point(s - from, out), t);
}

/**
 * The way on board or in a house: cables of one layout file, and the gaps between them where
 * there is none, such as the few metres through the air from a device to an access point.
 * @param parts names of cables in order, or points of the ways between them
 */
export const indoors = (
	axes: PlaceId,
	cables: Cables,
	parts: readonly (
		string | { readonly id: string; readonly medium: Medium; readonly points: readonly Triple[] }
	)[]
): Course =>
	chained(
		parts.map((part) =>
			typeof part === 'string'
				? { id: part, medium: 'cable', axes, path: cableOf(cables, part) }
				: {
						id: part.id,
						medium: part.medium,
						axes,
						path: new Path(part.points.map((p) => new Vector3(...p)))
					}
		)
	);

const straight = (id: string, points: readonly Vector3[]): Piece => ({
	id,
	medium: 'sky',
	axes: 'earth',
	path: new Path(points)
});

/**
 * Straight through space, from the antenna of a place over its satellite or satellites to the
 * ground station: `up`, `across` where two satellites carry the signal, `down`. Null while no
 * satellite is in reach.
 * @param t seconds on the clock of the place; that of the low satellites for their places
 */
export function skyCourse(place: HighPlace | LowPlace, t: number): Course | null {
	const way = wayOf(place, t);
	if (!way.length) return null;
	const gateway: GatewayId = place === 'first' || place === 'ship' ? 'gateway' : CONNECTIONS[place].gateway;
	const points = [antennaOf(place, t), ...way.slice(1, -1), antennaOf(gateway)];
	return chained(
		points.slice(1).map((p, i) => {
			const id = i === 0 ? 'up' : i === points.length - 2 ? 'down' : 'across';
			return straight(id, [points[i]!, p]);
		})
	);
}

/** From the belly of the aircraft over land to the tower in charge; null when there is none. */
export function towerCourse(t: number): Course | null {
	const { tower } = contactAt(t);
	return tower < 0 ? null : chained([straight('down', [antennaOf('overland', t), towerTop(tower)])]);
}

/** Metres between two points of a line over land. */
const PACE = 5_000;

/** The shortest line over the ground between two places, as points on the sphere. */
export function overGround(a: Geo, b: Geo, up = 0): Vector3[] {
	const [p, q] = [geoToUnit(a.lat, a.lon), geoToUnit(b.lat, b.lon)];
	const angle = groundDistance(a, b) / EARTH_RADIUS;
	const n = Math.max(1, Math.ceil((angle * EARTH_RADIUS) / PACE));
	return Array.from({ length: n + 1 }, (_, i) => {
		const t = i / n;
		return new Vector3()
			.addScaledVector(p, Math.sin((1 - t) * angle))
			.addScaledVector(q, Math.sin(t * angle))
			.setLength(EARTH_RADIUS + up);
	});
}

/**
 * From a ground station to the server. The line is drawn freely: no cable that exists is meant,
 * and its length is not part of any delay that we show. The ground station in the south is an
 * ocean away from the server: what it carries goes on through submarine cables.
 */
export function landCourse(gateway: Exclude<GatewayId, 'gateway-south'>): Course {
	const antenna = new Vector3(...ANTENNAS[gateway]);
	const foot = new Vector3(antenna.x, 0, antenna.z);
	const line = overGround(SITES[gateway], SITES.server).map((p) => toFrame(gateway, p));
	const first = line[0]!;
	return chained([
		{
			id: 'station',
			medium: 'cable',
			axes: gateway,
			path: new Path(foot.distanceTo(first) > 1e-6 ? [antenna, foot, first] : [antenna, first])
		},
		{ id: 'fibre', medium: 'land', axes: gateway, path: new Path(line) }
	]);
}

/** Where a vehicle is seen from its own surroundings: metres east, up and south of its start. */
export const inSurroundings = (id: VehicleId, t: number, out = new Vector3()): Vector3 =>
	toFrame(id, positionOf(id, t, out), out);
