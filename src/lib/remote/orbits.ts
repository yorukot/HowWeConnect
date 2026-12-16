/**
 * Satellites as functions of time.
 *
 * Every orbit is a circle around the middle of the Earth that keeps its place among the
 * stars, while the Earth turns beneath it. Positions are given in axes that keep still
 * (`inertial`) and in those that turn with the Earth (`satelliteAt`), which is where
 * everything else of the engine is. Seconds count from the moment at which both are the same.
 *
 * The constellation is an illustration. Its planes follow the pattern that J. G. Walker
 * described (planes evenly around the equator, satellites evenly along each plane, each plane
 * a fixed step ahead of the last), but the numbers of planes and satellites are ours, and it is
 * no system that exists. It is turned so that at time 0 the scenes of this part find the
 * satellites they need; what they need is written in tests/unit/remote-orbits.test.ts.
 */
import { Vector3 } from 'three';
import { EARTH_RADIUS } from '../physics/facts';
import { clamp, DEG } from '../world/math';
import { atSpot, type GatewayId, type Geo, HIGH, positionOf } from './places';

/** Gravity of the Earth in m³/s², and its turning in radians per second against the stars. */
export const GM = 3.986004418e14;
export const EARTH_SPIN = 7.2921159e-5;

/** Seconds of a circular orbit, against the stars. */
export const periodOf = (radius: number) => 2 * Math.PI * Math.sqrt(radius ** 3 / GM);
/** Metres per second along it. */
export const speedOf = (radius: number) => Math.sqrt(GM / radius);

export type ShellId = 'inclined' | 'polar';

export interface Shell {
	/** Metres above the sphere. */
	readonly altitude: number;
	/** Degrees against the equator; more than 90 is against the turning of the Earth. */
	readonly inclination: number;
	readonly planes: number;
	readonly perPlane: number;
	/** Steps of 360° / (planes × perPlane) that a plane is ahead of its western neighbour. */
	readonly step: number;
	/** Degrees of longitude over which the ascending nodes are spread. */
	readonly spread: 360 | 180;
	/** Where one of its satellites stands at time 0, and whether it is on its way north. */
	readonly over: Geo;
	readonly north: boolean;
}

/** Metres above the sphere at which the low satellites of this part fly. Chosen by us. */
export const LOW_ORBIT = 480_000;

export const SHELLS: Record<ShellId, Shell> = {
	inclined: {
		altitude: LOW_ORBIT,
		inclination: 53,
		planes: 72,
		perPlane: 22,
		step: 65,
		spread: 360,
		over: { lat: 39, lon: -129.5 },
		north: false
	},
	// A little higher, so that the two never meet. At this inclination the planes keep their
	// angle to the Sun, as those of most satellites near the poles do.
	polar: {
		altitude: LOW_ORBIT + 10_000,
		inclination: 97.4,
		planes: 15,
		perPlane: 20,
		step: 10,
		spread: 180,
		over: { lat: -79.6, lon: -147 },
		north: true
	}
};

export interface Satellite {
	readonly index: number;
	readonly shell: ShellId;
	readonly plane: number;
	readonly radius: number;
	/** Radians from the ascending node at time 0, and per second. */
	readonly phase: number;
	readonly rate: number;
	/** Unit vectors to the ascending node and to the point a quarter of the orbit later, at time 0. */
	readonly p: Vector3;
	readonly q: Vector3;
}

/** Longitude of the ascending node, and degrees from it, of a satellite above a place. */
function reach({ over, north, inclination }: Shell): { node: number; phase: number } {
	const tilt = inclination * DEG;
	const rising = Math.asin(clamp(Math.sin(over.lat * DEG) / Math.sin(tilt), -1, 1));
	const along = north ? rising : Math.PI - rising;
	const east = Math.atan2(Math.cos(tilt) * Math.sin(along), Math.cos(along));
	return { node: over.lon - east / DEG, phase: along / DEG };
}

/**
 * The satellites of one shell; `index` begins at `first`. The one above `over` is the first of
 * the plane in the middle of the list: where the planes are spread over half the equator only,
 * neighbours at the two ends of the list fly in opposite directions, with gaps between them.
 */
export function walker(shell: ShellId, s: Shell = SHELLS[shell], first = 0): Satellite[] {
	const radius = EARTH_RADIUS + s.altitude;
	const rate = Math.sqrt(GM / radius ** 3);
	const tilt = s.inclination * DEG;
	const start = reach(s);
	const middle = Math.floor(s.planes / 2);
	const out: Satellite[] = [];
	for (let plane = 0; plane < s.planes; plane++) {
		const node = (start.node + ((plane - middle) * s.spread) / s.planes) * DEG;
		const p = new Vector3(Math.cos(node), 0, -Math.sin(node));
		const pole = new Vector3(
			Math.sin(tilt) * Math.sin(node),
			Math.cos(tilt),
			Math.sin(tilt) * Math.cos(node)
		);
		const q = new Vector3().crossVectors(pole, p).normalize();
		for (let k = 0; k < s.perPlane; k++) {
			const ahead = (360 * k) / s.perPlane + (360 * s.step * (plane - middle)) / (s.planes * s.perPlane);
			const phase = (start.phase + ahead) * DEG;
			out.push({ index: first + out.length, shell, plane, radius, phase, rate, p, q });
		}
	}
	return out;
}

export const CONSTELLATION: readonly Satellite[] = (() => {
	const inclined = walker('inclined');
	return [...inclined, ...walker('polar', SHELLS.polar, inclined.length)];
})();
export const shellOf = (id: ShellId): readonly Satellite[] => CONSTELLATION.filter((s) => s.shell === id);

/** Position after `t` seconds in axes that do not turn with the Earth. */
export function inertial(s: Satellite, t: number, out = new Vector3()): Vector3 {
	const a = s.phase + s.rate * t;
	return out
		.copy(s.p)
		.multiplyScalar(Math.cos(a) * s.radius)
		.addScaledVector(s.q, Math.sin(a) * s.radius);
}

/** From axes that keep still into those that have turned with the Earth for `t` seconds. */
export function intoEarthAxes(v: Vector3, t: number): Vector3 {
	const [c, s] = [Math.cos(EARTH_SPIN * t), Math.sin(EARTH_SPIN * t)];
	return v.set(v.x * c - v.z * s, v.y, v.z * c + v.x * s);
}

/** Earth-centred position after `t` seconds, as everything else in the engine. */
export const satelliteAt = (s: Satellite, t: number, out = new Vector3()): Vector3 =>
	intoEarthAxes(inertial(s, t, out), t);

// ── What a place sees ───────────────────────────────────────────────────────

/** Degrees above the horizon at which `b` stands for somebody at `a`. */
export function elevationOf(a: Vector3, b: Vector3): number {
	const [x, y, z] = [b.x - a.x, b.y - a.y, b.z - a.z];
	const sine = (x * a.x + y * a.y + z * a.z) / (Math.hypot(x, y, z) * a.length());
	return Math.asin(clamp(sine, -1, 1)) / DEG;
}

/**
 * Lowest elevation in degrees at which a satellite is used, at both ends of a connection. Near
 * the horizon the way is long, and mountains, waves or the aircraft itself stand in front of it.
 */
export const LIMIT = 25;

export interface Sighting {
	readonly satellite: number;
	/** Degrees above the horizon, and metres in a straight line. */
	readonly elevation: number;
	readonly distance: number;
}

const _at = new Vector3();

/** All satellites that stand above a limit for somebody at `from`, the highest first. */
export function visible(from: Vector3, t: number, limit = LIMIT, among = CONSTELLATION): Sighting[] {
	const out: Sighting[] = [];
	for (const s of among) {
		const p = satelliteAt(s, t, _at);
		const elevation = elevationOf(from, p);
		if (elevation >= limit) out.push({ satellite: s.index, elevation, distance: from.distanceTo(p) });
	}
	return out.sort((a, b) => b.elevation - a.elevation || a.satellite - b.satellite);
}

// ── Who serves whom ─────────────────────────────────────────────────────────

/** A span of time during which one satellite, or one tower, is in charge; `by` −1 is nobody. */
export interface Service {
	readonly by: number;
	readonly from: number;
	readonly to: number;
}

export interface Rule {
	/** A candidate with a lower score is out of reach. */
	readonly limit: number;
	/** Another one takes over only if its score is higher by this much. */
	readonly margin: number;
}

/** Who is in charge next, if `by` was until now. */
export function choose(scores: readonly number[], by: number, { limit, margin }: Rule): number {
	let best = -1;
	for (let i = 0; i < scores.length; i++)
		if (scores[i]! >= limit && (best < 0 || scores[i]! > scores[best]!)) best = i;
	if (by < 0 || best < 0 || scores[by]! < limit) return best;
	return scores[best]! >= scores[by]! + margin ? best : by;
}

/**
 * Who serves when, from one moment to another. The one in charge stays in charge until it is
 * out of reach or another one is clearly better, so the connection does not swing between two
 * that are equally good. What came before decides, which is why this is worked out from a
 * fixed beginning and not asked for a single moment.
 * @param scores how good each candidate is at a moment; more is better
 */
export function serviceOver(
	scores: (t: number) => readonly number[],
	rule: Rule,
	from: number,
	to: number,
	by = choose(scores(from), -1, rule),
	step = 1
): Service[] {
	const out: Service[] = [];
	let since = from;
	for (let k = 1, before = from; before < to; k++) {
		const t = Math.min(to, from + k * step);
		if (choose(scores(t), by, rule) !== by) {
			// The exact moment lies between the last two looks.
			let [low, high] = [before, t];
			for (let i = 0; i < 24; i++) {
				const middle = (low + high) / 2;
				if (choose(scores(middle), by, rule) === by) low = middle;
				else high = middle;
			}
			out.push({ by, from: since, to: high });
			by = choose(scores(high), by, rule);
			since = high;
		}
		before = t;
	}
	out.push({ by, from: since, to });
	return out;
}

/** Metres above the surface that the straight line between two satellites keeps, at least. */
export const CLEAR = 100_000;
/** The lowest point of the straight line between two satellites, in metres above the surface. */
export function clearance(a: Vector3, b: Vector3): number {
	const ahead = b.clone().sub(a);
	const nearest = clamp(-a.dot(ahead) / ahead.lengthSq(), 0, 1);
	return ahead.multiplyScalar(nearest).add(a).length() - EARTH_RADIUS;
}

/** Places that use low satellites. */
export type LowPlace = 'second' | 'home' | 'station';

export const CONNECTIONS: Record<LowPlace, { readonly gateway: GatewayId; readonly shell: ShellId }> = {
	second: { gateway: 'gateway-low', shell: 'inclined' },
	home: { gateway: 'gateway-north', shell: 'inclined' },
	// No ground station on land is in sight of a satellite above the station, so its signal
	// goes on to a second satellite that sees one.
	station: { gateway: 'gateway-south', shell: 'polar' }
};
export const isRelayed = (place: LowPlace) => place === 'station';

/** A new satellite takes over once it is this many degrees better than the one in charge. */
export const MARGIN = 3;
/** Who serves is worked out from this moment on, well before the first scene at 0. */
const BEGIN = -300;

/** Who serves one end of a connection; worked out piece by piece and kept. */
class Roster {
	static readonly PIECE = 600;
	/** Seconds between two looks for satellites that may matter, and how low they may stand then. */
	static readonly LOOK = 20;
	static readonly LOW = 8;
	readonly #services: Service[] = [];
	readonly #end: (t: number, out: Vector3) => Vector3;
	readonly #partner: Vector3 | null;
	readonly #shell: readonly Satellite[];

	/** @param partner a ground station that has to see the same satellite */
	constructor(
		end: (t: number, out: Vector3) => Vector3,
		shell: readonly Satellite[],
		partner: Vector3 | null = null
	) {
		this.#end = end;
		this.#shell = shell;
		this.#partner = partner;
	}

	#extend(): void {
		const last = this.#services.pop();
		const from = last?.to ?? BEGIN;
		const to = from + Roster.PIECE;
		const here = new Vector3();
		const near = this.#shell.filter((s) => {
			for (let t = from; t <= to; t += Roster.LOOK)
				if (elevationOf(this.#end(t, here), satelliteAt(s, t, _at)) > Roster.LOW) return true;
			return false;
		});
		const scores = (t: number) => {
			this.#end(t, here);
			return near.map((s) => {
				const p = satelliteAt(s, t, _at);
				const there = this.#partner ? elevationOf(this.#partner, p) : 90;
				return Math.min(elevationOf(here, p), there);
			});
		};
		const rule = { limit: LIMIT, margin: MARGIN };
		const before = last && last.by >= 0 ? near.findIndex((s) => s.index === last.by) : undefined;
		const found = serviceOver(scores, rule, from, to, before).map((s) => ({
			...s,
			by: s.by < 0 ? -1 : near[s.by]!.index
		}));
		// The last one of the piece before simply goes on.
		if (last) found[0] = { ...found[0]!, from: last.from };
		this.#services.push(...found);
	}

	until(t: number): readonly Service[] {
		while (!this.#services.length || this.#services.at(-1)!.to < t) this.#extend();
		return this.#services;
	}

	at(t: number): Service {
		const all = this.until(t);
		let i = all.length - 1;
		while (i > 0 && all[i]!.from > t) i--;
		return all[i]!;
	}
}

const rosters = new Map<string, Roster>();
function roster(place: LowPlace, end: 'up' | 'down'): Roster {
	const key = `${place} ${end}`;
	let r = rosters.get(key);
	if (!r) {
		const { gateway, shell } = CONNECTIONS[place];
		const ground = positionOf(gateway);
		r =
			end === 'up'
				? new Roster((t, out) => positionOf(place, t, out), shellOf(shell), isRelayed(place) ? null : ground)
				: new Roster((_, out) => out.copy(ground), shellOf(shell));
		rosters.set(key, r);
	}
	return r;
}

/**
 * The satellites that carry a connection at a moment, from the place to the ground station:
 * one, or two where the signal is passed on in space, or none while nobody is in reach.
 *
 * The rule: a satellite is as good as its elevation at the end that sees it lower. The best one
 * is taken if that is at least `LIMIT`, and it is kept until it falls below or another one is
 * better by `MARGIN`. Moving places are where they are `t` seconds after they set out.
 * Where the signal is passed on, each end follows the rule by itself, and the two satellites
 * have to see each other well above the air.
 */
export function servedBy(place: LowPlace, t: number): readonly number[] {
	const at = Math.max(BEGIN, t);
	const up = roster(place, 'up').at(at).by;
	if (!isRelayed(place)) return up < 0 ? [] : [up];
	const down = roster(place, 'down').at(at).by;
	if (up < 0 || down < 0) return [];
	if (up === down) return [up];
	const [a, b] = [satelliteAt(CONSTELLATION[up]!, at), satelliteAt(CONSTELLATION[down]!, at)];
	return clearance(a, b) < CLEAR ? [] : [up, down];
}

/** Every moment from `from` until `to` at which the satellite above a place changes, or is lost (`next` −1). */
export function handovers(
	place: LowPlace,
	from: number,
	to: number
): { at: number; last: number; next: number }[] {
	const all = roster(place, 'up').until(to);
	return all
		.slice(1)
		.map((s, i) => ({ at: s.from, last: all[i]!.by, next: s.by }))
		.filter((h) => h.at >= from && h.at <= to);
}

/** Places whose signal goes through the satellite that stands still above the equator. */
export type HighPlace = 'first' | 'ship';

/**
 * The points that a connection touches one after the other, in Earth-centred metres: the place,
 * one or two satellites, the ground station. Empty while no satellite is in reach.
 * @param t seconds on the clock of the place; that of the low satellites for their places
 */
export function wayOf(place: HighPlace | LowPlace, t: number): Vector3[] {
	if (place === 'first' || place === 'ship')
		return [positionOf(place, t), atSpot(HIGH), positionOf('gateway')];
	const by = servedBy(place, t);
	if (!by.length) return [];
	const above = by.map((i) => satelliteAt(CONSTELLATION[i]!, t));
	return [positionOf(place, t), ...above, positionOf(CONNECTIONS[place].gateway)];
}

/**
 * The scene of the last step. Played `lapse` times faster than life it begins at `from`, and
 * half way through one satellite hands the second aircraft over to the next. The race of the
 * two signals is run at `race`, while time nearly stands still.
 */
export const SCENE = { from: 196, to: 316, lapse: 10, race: 0 } as const;
