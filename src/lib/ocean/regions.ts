/**
 * Groups of cables, in the order in which they appear: outwards from the one across the Pacific,
 * then westwards round the Earth as the camera passes them (`shownOnTurn` in globe-views.ts).
 * The order is one of places. It says nothing about when a cable was built.
 */
import { Vector3 } from 'three';
import { DEG } from '../world/math';
import type { Course } from './course';

export const REGIONS = [
	/** Japan, Korea, China, Taiwan and Guam, also with Southeast Asia. */
	'west-pacific',
	/** From Asia and Oceania to the Americas. */
	'trans-pacific',
	/** Australia, New Zealand and the islands of the Pacific, also with Asia. */
	'oceania',
	/** Within Southeast Asia. */
	'asia',
	/** East Africa, the Red Sea, the Gulf and South Asia, and from there to Europe or Asia. */
	'indian-ocean',
	/** Europe, the Mediterranean and the coasts of Africa. */
	'europe-africa',
	/** From Europe and Africa to the Americas. */
	'trans-atlantic',
	/** Within the Americas, with the Caribbean. */
	'americas'
] as const;
export type RegionId = (typeof REGIONS)[number];

type Zone = 'america' | 'europe' | 'africa' | 'indian' | 'east' | 'southeast' | 'oceania';

/**
 * The part of the world that a landing belongs to, from its coordinates alone. Rough on purpose:
 * scripts/data/places.py knows the countries, and this stands in where its answer is missing.
 */
function zoneOf(lat: number, lon: number): Zone {
	if (lon < -31.5 || (lon > 170 && lat > 50)) return lon < -125 && lat < 30 ? 'oceania' : 'america';
	if (lon > 94) {
		if (lon > 163 && lat < 30) return 'oceania';
		if ((lon > 140 && lat < 12) || (lon > 110 && lat < -10.5)) return 'oceania';
		if (lon > 133 && lon < 136 && lat > 5 && lat < 9) return 'oceania';
		const hainan = lon > 108.4 && lon < 112 && lat > 18;
		return lat > 21 || hainan || lon > 140 ? 'east' : 'southeast';
	}
	if (lon > 43.5) return lat > 36 && lon < 60 ? 'europe' : 'indian';
	if (lon > 32 && lat < 30 && lat > 11.5) return 'indian';
	if ((lon > 30 && lat < 11.5) || (lon > 20 && lat < -20)) return 'indian';
	return lat < 36 && !(lat > 33 && lon > 22) ? 'africa' : 'europe';
}

const _p = new Vector3();

/** Places where a cable comes ashore: ends of its lines that do not join another at sea. */
export function landingsOf(course: Course): { lat: number; lon: number }[] {
	return course.nodes
		.filter((n, i) => course.from[i] === 0 && (n.along === 0 || n.along === course.lengths[n.leg]))
		.map(({ dir }) => {
			_p.copy(dir);
			return { lat: Math.asin(Math.max(-1, Math.min(1, _p.y))) / DEG, lon: Math.atan2(-_p.z, _p.x) / DEG };
		});
}

/** Length of the lines of a cable, in radians. */
export const drawnLength = (course: Course): number => course.lengths.reduce((a, b) => a + b, 0);

/** The group of a cable from the places where it comes ashore. The same rules as in places.py. */
export function regionOf(landings: readonly { lat: number; lon: number }[]): RegionId {
	const zones = new Set(landings.map(({ lat, lon }) => zoneOf(lat, lon)));
	const any = (...z: Zone[]) => z.some((x) => zones.has(x));
	const pacific = any('east', 'southeast', 'oceania');
	if (any('america')) {
		if (pacific) return 'trans-pacific';
		return any('europe', 'africa') ? 'trans-atlantic' : 'americas';
	}
	const southAsia = landings.some(({ lat, lon }) => lon > 60 && zoneOf(lat, lon) === 'indian');
	if (any('europe', 'africa')) return southAsia || pacific ? 'indian-ocean' : 'europe-africa';
	if (any('indian')) return 'indian-ocean';
	if (any('oceania')) return 'oceania';
	return any('east') ? 'west-pacific' : 'asia';
}
