/**
 * Records among cable systems: the longest, and the one that connects the most countries.
 *
 * Counted are landings that are documented: a country that a cable only passes does not count, and
 * several landings in one country count once. Territories with their own name in the data are kept
 * apart from the countries, because sources count them differently. Results hold for the systems
 * that are passed in. Whether that is all the world is for the words on screen to say.
 */
import { Vector3 } from 'three';
import type { Cable } from '../engine/cables';
import type { CableDetail } from '../engine/details';
import { geoToUnit } from '../world/math';
import type { Standing } from './atlas';
import { type Course, courseOf, distances, nearestOn, pointOn } from './course';
import type { Bound } from './given';
import { type RegionId, REGIONS } from './regions';
import { TWO_AFRICA } from './two-africa';

/** Details of a cable with the fields that are being added; until they are there, they are absent. */
export interface Told extends Pick<CableDetail, 'landings'> {
	status?: string;
	/** State of its parts, where they differ: numbers of legs. */
	sections?: { status: string; legs: number[] }[];
	/** Length as published, if any; and that of the complete project where parts of it are not finished. */
	lengthKm?: number | null;
	projectLengthKm?: number | null;
	/** One of `REGIONS`. */
	region?: string;
}

/** Territories and the states they belong to. Everything else in the data counts as a country. */
export const TERRITORIES: Readonly<Record<string, string>> = {
	Åland: 'Finland',
	'American Samoa': 'United States',
	Anguilla: 'United Kingdom',
	Aruba: 'Netherlands',
	Bermuda: 'United Kingdom',
	'British Indian Ocean Territory': 'United Kingdom',
	'British Virgin Islands': 'United Kingdom',
	'Caribbean Netherlands': 'Netherlands',
	'Cayman Islands': 'United Kingdom',
	'Cocos (Keeling) Islands': 'Australia',
	'Christmas Island': 'Australia',
	'Cook Islands': 'New Zealand',
	Curaçao: 'Netherlands',
	'Falkland Islands': 'United Kingdom',
	'Faroe Islands': 'Denmark',
	'French Guiana': 'France',
	'French Polynesia': 'France',
	Gibraltar: 'United Kingdom',
	Greenland: 'Denmark',
	Guadeloupe: 'France',
	Guam: 'United States',
	Guernsey: 'United Kingdom',
	'Hong Kong': 'China',
	'Isle of Man': 'United Kingdom',
	Jersey: 'United Kingdom',
	Macau: 'China',
	Martinique: 'France',
	Mayotte: 'France',
	Montserrat: 'United Kingdom',
	'New Caledonia': 'France',
	Niue: 'New Zealand',
	'Norfolk Island': 'Australia',
	'Northern Mariana Islands': 'United States',
	Palestine: '',
	'Puerto Rico': 'United States',
	Réunion: 'France',
	'Saint Barthélemy': 'France',
	'Saint Helena': 'United Kingdom',
	'Saint Martin': 'France',
	'Saint Pierre and Miquelon': 'France',
	'Sint Maarten': 'Netherlands',
	Svalbard: 'Norway',
	Tokelau: 'New Zealand',
	'Turks and Caicos Islands': 'United Kingdom',
	'U.S. Virgin Islands': 'United States',
	'Wallis and Futuna': 'France',
	'Western Sahara': ''
};

/** Two spellings of the same country, as in data/raw/cables/merge.json. */
const SAME: Readonly<Record<string, string>> = {
	Bahamas: 'The Bahamas',
	'Cabo Verde': 'Cape Verde',
	'DR Congo': 'Democratic Republic of the Congo',
	Macao: 'Macau',
	// Counted as in ISO 3166-1, like data/raw/ocean/records.json. Not a statement on its status.
	Somaliland: 'Somalia'
};

/** "Telde, Gran Canaria, Spain" is in Spain. */
export function countryOf(place: string): string {
	const last = place.split(', ').at(-1)!.trim();
	return SAME[last] ?? last;
}

export interface Reached {
	countries: string[];
	territories: string[];
}

/** Distinct countries and territories of a list of landings, in the order of the list. */
export function reached(places: readonly string[]): Reached {
	const all = [...new Set(places.map(countryOf))];
	return {
		countries: all.filter((c) => !(c in TERRITORIES)),
		territories: all.filter((c) => c in TERRITORIES)
	};
}

/** What a comparison of systems needs. */
export interface SystemFacts {
	id: string;
	/** Published length of the whole, in kilometers. */
	km: number | null;
	bound: Bound;
	/** Whether the length is that of what is in service, or of the complete project. */
	scope: 'in service' | 'whole project';
	/** Landings in service. */
	places: readonly string[];
}

/** The longest of the systems whose length is known, or null. Lengths of one scope only. */
export function longest<T extends SystemFacts>(systems: readonly T[], scope: SystemFacts['scope']): T | null {
	let best: T | null = null;
	for (const s of systems) if (s.km !== null && s.scope === scope && s.km > (best?.km ?? -Infinity)) best = s;
	return best;
}

/** The system with the most countries; territories decide only between equals, then the length. */
export function mostConnected<T extends SystemFacts>(systems: readonly T[]): T | null {
	const key = (s: T) => {
		const { countries, territories } = reached(s.places);
		return [countries.length, territories.length, s.km ?? 0];
	};
	return systems.reduce<T | null>((best, s) => {
		if (!best) return s;
		const [a, b] = [key(s), key(best)];
		const i = a.findIndex((x, k) => x !== b[k]);
		return i >= 0 && a[i]! > b[i]! ? s : best;
	}, null);
}

/** A country on the way of a system, with the first place where the system comes ashore there. */
export interface CountryMark {
	name: string;
	territory: boolean;
	place: string;
	dir: Vector3;
	/** Share of the growth of the system at which it is reached, 0 to 1. */
	at: number;
}

/** The countries of a system in the order in which its growing line reaches them. */
export function countriesAlong(
	course: Course,
	landings: readonly (readonly [string, number, number, ...unknown[]])[]
): CountryMark[] {
	const first = new Map<string, CountryMark>();
	for (const [place, lat, lon] of landings) {
		const dir = geoToUnit(lat, lon);
		let near = 0;
		course.nodes.forEach((n, i) => {
			if (n.dir.distanceToSquared(dir) < course.nodes[near]!.dir.distanceToSquared(dir)) near = i;
		});
		const at = course.from[near]! / course.reach;
		const name = countryOf(place);
		if (at < (first.get(name)?.at ?? Infinity))
			first.set(name, { name, territory: name in TERRITORIES, place, dir, at });
	}
	return [...first.values()].sort((a, b) => a.at - b.at || (a.name < b.name ? -1 : 1));
}

/** How many countries, without territories, lie within this share of the course: the counter. */
export const countriesReached = (marks: readonly CountryMark[], grown: number) =>
	marks.filter((m) => !m.territory && m.at <= grown).length;

/** A place with the town or the country as its name, latitude and longitude. */
export type Place = readonly [name: string, lat: number, lon: number];
type Point = readonly [lat: number, lon: number];

/** How a system is drawn when it grows over the others. */
export interface Growth {
	/** Where it begins, if not at the beginning of its first line. */
	start: Point;
	/** Gaps in the drawn lines that its course leads over. */
	bridges: readonly (readonly [from: Point, to: Point])[];
	/** Documented landings that the collection of cables does not have. */
	also: readonly Place[];
	/** Landings that are announced only: their lines are broken and their countries do not count. */
	planned: readonly Place[];
	/** Parts that are not finished and not in the collection, from place to place. Always broken. */
	sketches: readonly (readonly Point[])[];
}

/** The systems for which something has to be added to the collection. */
export const GROWTH: Readonly<Record<string, Growth>> = { '2africa': TWO_AFRICA };

/** Landings and announced landings closer than this are the same, in radians (some 30 km). */
const SAME_PLACE = 0.005;

/** The point on the lines of a cable that is closest to `p`, unless `p` is on a line or far from all. */
function nearestTo(cable: Cable, p: Vector3): Vector3 | null {
	let best = { far: 0.1, leg: -1, along: 0 };
	cable.legs.forEach((leg, i) => {
		const hit = nearestOn(leg, distances(leg), p);
		if (hit.far < best.far) best = { ...hit, leg: i };
	});
	if (best.leg < 0 || best.far < 1e-5) return null;
	const leg = cable.legs[best.leg]!;
	return pointOn(leg, distances(leg), best.along);
}

/** A system with all its parts, finished or not. */
export interface Whole {
	course: Course;
	/** Whether a leg of `course.cable` is not in service, or not known to be. */
	planned: (leg: number) => boolean;
	marks: CountryMark[];
}

export function wholeOf(cable: Cable, told: Told | undefined): Whole {
	const growth = GROWTH[cable.id];
	const standing = standingOf(told);
	const at = (p: Point) => geoToUnit(p[0], p[1]);
	const announced = growth?.planned.map(([, lat, lon]) => geoToUnit(lat, lon)) ?? [];
	const isAnnounced = (p: Vector3) => announced.some((q) => q.angleTo(p) < SAME_PLACE);
	const sketches = (growth?.sketches ?? []).map((s, i, all) => {
		const points = s.map(at);
		// The collection is refined from time to time, so a sketch begins at the line as it is now.
		const joins = all.some(
			(other, j) => j !== i && other.some(([lat, lon]) => lat === s[0]![0] && lon === s[0]![1])
		);
		const start = joins ? null : nearestTo(cable, points[0]!);
		if (start) points.unshift(start);
		return new Float32Array(points.flatMap((p) => p.toArray()));
	});
	const legs = [...cable.legs, ...sketches];
	const course = courseOf(
		{ ...cable, legs },
		[growth ? at(growth.start) : new Vector3().fromArray(cable.legs[0]!, 0)],
		growth?.bridges.map(([a, b]) => [at(a), at(b)])
	);
	const broken = legs.map(
		(leg, i) =>
			i >= cable.legs.length ||
			(standing.planned?.(i) ?? false) ||
			[0, leg.length - 3].some((k) => isAnnounced(new Vector3().fromArray(leg, k)))
	);
	const landings = [...(told?.landings ?? []), ...(told?.landings.length ? (growth?.also ?? []) : [])];
	const landed = landings.filter(([, lat, lon]) => !isAnnounced(geoToUnit(lat, lon)));
	return { course, planned: (leg) => broken[leg]!, marks: countriesAlong(course, landed) };
}

/**
 * Length of a system with all its parts, in kilometers, for comparisons: as published, for the
 * complete project if there is such a figure, because the drawing holds its unfinished parts too.
 * Lines on a map are simplified and shorter, so they count only where nobody has published a length.
 */
export const wholeLength = (told: Told | undefined, drawnKm: number): number =>
	told?.projectLengthKm ?? told?.lengthKm ?? drawnKm;

/** Words for a section that carries traffic. All others, also an unknown state, are drawn broken. */
const SERVES = /^(in service|operat|active)/i;

/** What the details say about how a cable is to be drawn. Says nothing where they are silent. */
export function standingOf(told: Told | undefined): Partial<Standing> {
	const standing: Partial<Standing> = {};
	if (told?.region && (REGIONS as readonly string[]).includes(told.region))
		standing.region = told.region as RegionId;
	const out = new Set(told?.sections?.filter((s) => !SERVES.test(s.status)).flatMap((s) => s.legs));
	const all = !!told?.status && !SERVES.test(told.status);
	if (all || out.size) standing.planned = (leg) => (told?.sections ? out.has(leg) : all);
	return standing;
}
