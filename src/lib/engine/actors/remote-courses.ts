/**
 * The courses on which the signals of "Beyond the reach of cables" run, with the ends that the
 * models have: the panel of the antenna, the reflectors of a satellite, the dish of a ground
 * station. Built from the legs of `src/lib/remote/paths.ts`.
 *
 * A signal says how far it has come as a share of its course. A way through space is a million
 * times as long as the cable in front of it, so nobody should count shares by hand:
 *
 *     shareOf('cabin', 'modem', 0.5, remote)      half way through the modem
 *     stopsOf('first', remote)                    where every leg begins and ends
 *     signalAt('first', share, remote, out)       where that is, for the camera
 *
 * Ids of the legs, in the direction in which a signal leaves:
 * - `cabin` air, access-point, lan-access-point, network-server, lan-server-modem, modem,
 *   coax-transmit, skin, antenna-cables, antenna-base, turning-frame, antenna-panel
 * - `first`, `second` up, relay, down
 * - `ship` room, terminal, up, relay, down; `station` room, terminal, up, relay, across, relay-2, down
 * - `home` up, relay, down; `house` terminal, wifi
 * - `tower` down; `land` dish, site, fibre
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import aircabin from '../../remote/layout/aircabin.json';
import aircraft from '../../remote/layout/aircraft.json';
import antennas from '../../remote/layout/antennas.json';
import ice from '../../remote/layout/ice.json';
import mountain from '../../remote/layout/mountain.json';
import ship from '../../remote/layout/ship.json';
import space from '../../remote/layout/space.json';
import { CONNECTIONS, CONSTELLATION, type LowPlace, servedBy } from '../../remote/orbits';
import {
	type Axes,
	type Cables,
	cableOf,
	chained,
	type Course,
	legAt,
	type Leg,
	overGround,
	type Piece
} from '../../remote/paths';
import { frameOf, isVehicle, type PlaceId, positionOf, spotOf, toFrame } from '../../remote/places';
import { race, RACE, type RacerId, roundsIn, type Runner, runner } from '../../remote/propagation';
import type { CourseId, Remote } from '../../remote/state';
import { contactAt, towerFrame, towerTop } from '../../remote/towers';
import { Path, rounded, type Triple } from '../../travel/path';
import { EARTH_RADIUS } from '../../physics/facts';
import { DEG, saturate } from '../../world/math';
import { PANEL_OUT } from './remote-tower';
import { CROWN, HIGH_POSE, poseSatellite, poseVehicle, RELAY, siteLook, tieTo } from './remote-layers';

type Clocks = Pick<Remote, 'flown' | 'orbit'>;
const triple = (p: readonly number[]): Triple => [p[0]!, p[1]!, p[2]!];
const vector = (p: readonly number[]) => new Vector3(p[0]!, p[1]!, p[2]!);

// ── Ends of the radio links ─────────────────────────────────────────────────

export type RadioPlace = Exclude<PlaceId, 'server'>;

const belly = aircraft.antennas.find((a) => a.name === 'ground-aft')!;
const crowned = (p: readonly number[]) => vector(p).add(CROWN);
const YARD = vector(space.yard.antennas.at[2]!);
/** Middle of the dish of the ground station, where its two axes cross. */
const DISH = vector(space.gateway.objects['gateway-elevation'].pivot);

/** Turns what is given in the axes of the tipping part of the dish into those of the site. */
export function dishTurn(look: { azimuth: number; elevation: number }, out = new Quaternion()): Quaternion {
	_tip.setFromAxisAngle(_z.set(0, 0, 1), look.elevation * DEG);
	return out.setFromAxisAngle(_y.set(0, 1, 0), (90 - look.azimuth) * DEG).multiply(_tip);
}
const _tip = new Quaternion();
const _y = new Vector3();
const _z = new Vector3();

/** Where the dish of the ground station looks: at the high satellite. */
export const GATEWAY_LOOK = siteLook(toFrame('gateway', HIGH_POSE.origin).sub(DISH).normalize(), {
	azimuth: 0,
	elevation: 0
});

/** The way in the dish: opening, dish, subreflector, feed, back of the dish. */
const IN_DISH = space.gateway.signalLocal.points.map((p) =>
	vector(p).applyQuaternion(dishTurn(GATEWAY_LOOK)).add(DISH)
);

/** Where a radio link ends, in the axes of its vehicle or place. */
export const RADIO_ENDS: Readonly<Record<RadioPlace, Vector3>> = {
	first: crowned(antennas.steered.panelFace.at),
	second: crowned(antennas.flat.face.at),
	overland: vector(belly.at).add(new Vector3(0, -antennas.belly.size.height * 0.6, 0)),
	ship: vector(ship.antennas.dish.at),
	home: vector(mountain.terminal.at),
	station: vector(ice.antennas.flat.at),
	gateway: IN_DISH[0]!,
	'gateway-low': YARD,
	'gateway-north': YARD,
	'gateway-south': YARD
};

const _origin = new Vector3();
const _quat = new Quaternion();

/** From the axes of a vehicle or a place into Earth-centred metres. */
export function outOf(id: PlaceId, p: Vector3, flown: number, out: Vector3): Vector3 {
	if (isVehicle(id)) {
		poseVehicle(id, flown, _origin, _quat);
		return out.copy(p).applyQuaternion(_quat).add(_origin);
	}
	const { origin, quat } = frameOf(id);
	return out.copy(p).applyQuaternion(quat).add(origin);
}
/** The clock of a place: the second aircraft moves with the low satellites. */
const clockOf = (id: PlaceId, r: Clocks) => (id === 'second' ? r.orbit : r.flown);

/** The end of a radio link in Earth-centred metres. */
export const radioEnd = (id: RadioPlace, r: Clocks, out = new Vector3()): Vector3 =>
	outOf(id, RADIO_ENDS[id], clockOf(id, r), out);

/** Where a link ends at a tower: in front of its mast, on the side of the aircraft. */
export function mastEnd(tower: number, from: Vector3, out = new Vector3()): Vector3 {
	const { up } = towerFrame(tower);
	towerTop(tower, out);
	_y.subVectors(from, out);
	_y.addScaledVector(up, -_y.dot(up)).setLength(PANEL_OUT.mast);
	return out.add(_y);
}

// ── Ways through space ──────────────────────────────────────────────────────

export type SkyPlace = 'first' | 'second' | 'ship' | 'home' | 'station';
export const SKY_PLACES: readonly SkyPlace[] = ['first', 'second', 'ship', 'home', 'station'];
export const isHigh = (id: SkyPlace): id is 'first' | 'ship' => id === 'first' || id === 'ship';
export const gatewayOf = (id: SkyPlace) => (isHigh(id) ? 'gateway' : CONNECTIONS[id].gateway);

/** A way from an antenna over one or two satellites to the ground, kept for the next frame. */
export interface SkyWay {
	/** Points in Earth-centred metres; only the first `count` count. */
	readonly points: Vector3[];
	/** Metres from the beginning to each point. */
	readonly at: Float64Array;
	count: number;
	/** Satellites it goes over: index in the constellation, or −1 for the high one. */
	readonly over: number[];
}
const MOST = 12;
export const makeWay = (): SkyWay => ({
	points: Array.from({ length: MOST }, () => new Vector3()),
	at: new Float64Array(MOST),
	count: 0,
	over: []
});

/** Fills a way for a moment. It has no points while no satellite is in reach. */
export function fillWay(id: SkyPlace, r: Clocks, way: SkyWay, by?: readonly number[]): SkyWay {
	way.count = 0;
	way.over.length = 0;
	if (isHigh(id)) way.over.push(-1);
	else for (const i of by ?? servedBy(id as LowPlace, r.orbit)) way.over.push(i);
	if (!way.over.length) return way;
	radioEnd(id, r, way.points[way.count++]!);
	for (const i of way.over) {
		let pose = HIGH_POSE;
		if (i >= 0) {
			poseSatellite(CONSTELLATION[i]!, r.orbit, _low.origin, _low.quat);
			pose = _low;
		}
		for (const p of i < 0 ? RELAY.high : RELAY.low)
			way.points[way.count++]!.copy(p).applyQuaternion(pose.quat).add(pose.origin);
	}
	radioEnd(gatewayOf(id), r, way.points[way.count++]!);
	way.at[0] = 0;
	for (let i = 1; i < way.count; i++)
		way.at[i] = way.at[i - 1]! + way.points[i]!.distanceTo(way.points[i - 1]!);
	return way;
}
const _low = { origin: new Vector3(), quat: new Quaternion() };
const _way = makeWay();

function skyPieces(id: SkyPlace, r: Clocks): Piece[] {
	const { points, count, over } = fillWay(id, r, _way);
	if (!count) return [];
	const inside = (over[0]! < 0 ? RELAY.high : RELAY.low).length;
	const p = points.slice(0, count).map((q) => q.clone());
	const piece = (name: string, from: number, to: number, medium: Piece['medium'] = 'sky'): Piece => ({
		id: name,
		medium,
		axes: 'earth',
		path: new Path(p.slice(from, to + 1))
	});
	const out = [piece('up', 0, 1), piece('relay', 1, inside, 'cable')];
	if (over.length > 1)
		out.push(piece('across', inside, inside + 1), piece('relay-2', inside + 1, 2 * inside, 'cable'));
	out.push(piece('down', count - 2, count - 1));
	return out;
}

// ── Cables on board and in houses ───────────────────────────────────────────

/** A leg that belongs to a layer of the antenna and leaves its place with it. */
type Tied = Piece & { readonly part?: string };
export const partOf = (leg: Leg): string | undefined => (leg as Leg & { part?: string }).part;

const line = (
	id: string,
	axes: Axes,
	points: readonly (readonly number[])[],
	medium: Piece['medium'] = 'cable',
	bend = 0
): Piece => ({
	id,
	medium,
	axes,
	path: new Path(bend ? rounded(points.map(triple), bend) : points.map(vector))
});
const backwards = (points: readonly (readonly number[])[]) => [...points].reverse();

const CABIN: Course = (() => {
	const board = aircabin.path.map((leg): Tied => {
		const { id, medium } = leg as { id: string; medium: Piece['medium'] };
		return 'cable' in leg
			? { id, medium, axes: 'first', path: cableOf(aircabin.cables as unknown as Cables, leg.cable!) }
			: line(id, 'first', leg.points!, medium);
	});
	// The layout tells the way of an answer, from the panel down to the skin.
	const { receive, transmit } = antennas.signal;
	const crown = (id: string, part: string, points: readonly (readonly number[])[], bend = 0): Tied => {
		const { path } = line(id, 'first', points, 'cable', bend);
		return { id, part, medium: 'cable', axes: 'first', path: new Path(path.points.map((p) => p.add(CROWN))) };
	};
	const way = (part: string, of = receive) => backwards(of.find((p) => p.part === part)!.points);
	const { bend } = antennas.cables.transmit;
	const base = way('antenna-base');
	const plug = vector(aircabin.cables['coax-transmit'].points.at(-1)!).sub(CROWN).toArray();
	return chained([
		...board,
		// Both layouts have the plug in the skin: the cable below it ends inside the piece of this one.
		crown('skin', 'fuselage-skin', [plug, way('fuselage-skin', transmit).at(-1)!]),
		crown('antenna-cables', 'antenna-cables', way('antenna-cables', transmit), bend),
		crown('antenna-base', 'antenna-base', [antennas.cables.transmit.points[0]!, ...base.slice(1)]),
		crown('turning-frame', 'turning-frame', way('turning-frame'), 0.03),
		crown('antenna-panel', 'antenna-panel', way('antenna-panel'), 0.02)
	] as Tied[]);
})();

const SHIP = (() => {
	const { terminalToBridge, bridgeToRoom, bend } = ship.cable;
	return [
		line('room', 'ship', backwards(bridgeToRoom), 'cable', bend),
		line('terminal', 'ship', backwards(terminalToBridge), 'cable', bend)
	];
})();

const STATION = (() => {
	const { flatToRoom, roomToDevice, bend } = ice.cable;
	return [
		line('room', 'station', backwards(roomToDevice), 'cable', bend),
		line('terminal', 'station', backwards(flatToRoom), 'cable', bend)
	];
})();

const HOUSE: Course = chained([
	line('terminal', 'home', mountain.cable.points, 'cable', mountain.cable.bend),
	line('wifi', 'home', [mountain.cable.points.at(-1)!, mountain.wifi.from, mountain.wifi.to], 'indoors')
]);

/**
 * Places between the ground station and the server where lines meet: share of the way, and metres
 * beside the shortest line. Drawn freely, like the line itself: no cable and no place that exists
 * is meant. See `landCourse` in paths.ts.
 */
const BETWEEN = [
	[0.27, 31_000],
	[0.56, -24_000],
	[0.82, 17_000]
] as const;
export const NODE_SHARES: readonly number[] = BETWEEN.map(([share]) => share);
export const GROUND_NODES: readonly Vector3[] = BETWEEN.map(([share, aside]) => {
	const [a, b] = [positionOf('gateway', 0), positionOf('server', 0)];
	const at = a.clone().lerp(b, share).normalize();
	return at.addScaledVector(b.sub(a).cross(at).normalize(), aside / EARTH_RADIUS).setLength(EARTH_RADIUS);
});
/** The fibre from the ground station over these places to the server, as points on the ground. */
export const GROUND_LINE: readonly Vector3[] = (() => {
	const stops = [positionOf('gateway', 0), ...GROUND_NODES, positionOf('server', 0)].map(spotOf);
	return stops.slice(1).flatMap((to, i) => overGround(stops[i]!, to).slice(i ? 1 : 0));
})();

const LAND: Course = (() => {
	const site = space.gateway.fibre.points;
	const gate = vector(site.at(-1)!);
	const ground = GROUND_LINE.map((p) => toFrame('gateway', p.clone()));
	const [x, y, z] = [gate.x, gate.y, gate.z];
	// The first kilometres lead from the road of the site to the line between both places.
	const far = ground.slice(1);
	return chained([
		{ id: 'dish', medium: 'cable', axes: 'gateway', path: new Path([...IN_DISH, DISH.clone()]) },
		line('site', 'gateway', [DISH.toArray(), ...site.slice(1)], 'cable', 0.25),
		{ id: 'fibre', medium: 'land', axes: 'gateway', path: new Path([new Vector3(x, y, z), ...far]) }
	]);
})();

const FIXED: Partial<Record<CourseId, Course>> = { cabin: CABIN, house: HOUSE, land: LAND };
/** Cables before the antenna, for courses that go on through space. */
export const BEFORE: Partial<Record<CourseId, readonly Piece[]>> = { ship: SHIP, station: STATION };
export const beforeOf = (id: CourseId): number =>
	(BEFORE[id] ?? []).reduce((sum, { path }) => sum + path.length, 0);

/**
 * A course at a moment; null while there is none, because no satellite or tower is in reach.
 * Ways through space are built anew for every moment: ask once a frame, not once a label.
 */
export function courseOf(id: CourseId, r: Clocks): Course | null {
	const fixed = FIXED[id];
	if (fixed) return fixed;
	if (id === 'tower') {
		const { tower } = contactAt(r.flown);
		if (tower < 0) return null;
		const from = radioEnd('overland', r);
		const path = new Path([from, mastEnd(tower, from)]);
		return chained([{ id: 'down', medium: 'sky', axes: 'earth', path }]);
	}
	const sky = skyPieces(id as SkyPlace, r);
	return sky.length ? chained([...(BEFORE[id] ?? []), ...sky]) : null;
}

/** Share of a course at which something lies, `k` of the way along one of its legs. */
export function shareOf(id: CourseId, leg: string, k: number, r: Clocks): number {
	const course = courseOf(id, r);
	const own = course?.legs.find((l) => l.id === leg);
	return course && own ? (own.from + (own.to - own.from) * k) / course.length : 0;
}

export interface Stop {
	readonly leg: string;
	/** Shares of the course. */
	readonly from: number;
	readonly to: number;
	readonly metres: number;
}
/** All legs of a course in order, as shares of it. */
export function stopsOf(id: CourseId, r: Clocks): Stop[] {
	const course = courseOf(id, r);
	if (!course) return [];
	return course.legs.map((l) => ({
		leg: l.id,
		from: l.from / course.length,
		to: l.to / course.length,
		metres: l.to - l.from
	}));
}

const _tied = new Matrix4();

/**
 * Where a signal is, in Earth-centred metres, also while the antenna it runs through is taken
 * apart. Returns false while there is no such course.
 */
export function signalAt(
	id: CourseId,
	share: number,
	r: Clocks & Pick<Remote, 'radome' | 'sweep'>,
	out: Vector3
): boolean {
	const course = courseOf(id, r);
	if (!course) return false;
	const s = saturate(share) * course.length;
	const leg = legAt(course, s);
	leg.path.point(s - leg.from, out);
	const part = partOf(leg);
	if (part) out.applyMatrix4(tieTo(part, r, _tied));
	if (leg.axes !== 'earth') outOf(leg.axes, out, clockOf(leg.axes, r), out);
	return true;
}

// ── The race ────────────────────────────────────────────────────────────────

/**
 * The two signals of the race at a moment of its clock. The low one sets out again as soon as it is
 * back, for as long as the high one is on its way; `rounds` counts its answers.
 */
export function racers(clock: number): Record<RacerId, Runner> & { readonly rounds: number } {
	const { elapsed, high, low } = race(clock);
	const rounds = roundsIn(RACE.low, elapsed);
	if (!rounds || high.arrived) return { high, low, rounds };
	return { high, low: runner(RACE.low, elapsed - rounds * RACE.low.seconds), rounds };
}
