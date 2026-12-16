/**
 * The constellation that is built to explain coverage: one satellite, its orbit, then orbit after
 * orbit until a whole belt of the Earth always has a satellite in view.
 *
 * It is a model of this site and no system that exists. Only four numbers are chosen, after what is
 * published about real systems: height 480 km and inclination 53° (a licensed shell, `fcc-da-26-36`),
 * the lowest elevation of 25° (`fcc-21-48`), and evenly spaced orbits in the pattern of J. G. Walker.
 * The counts follow from them:
 *
 * - 28 in one orbit. A satellite is in view within 7.56° of the point below it, so 24 would just
 *   touch along the orbit, and the strip that always sees one would have no width. 28 is the
 *   smallest number with which that strip is at least half as wide as the area of one satellite.
 * - 22 orbits. With 28 in each, 21 orbits leave gaps between 58° south and 58° north at some moment,
 *   whatever the phasing. 22 leave none with four of their 22 phasings. We take the one with the
 *   most to spare, in which the satellites also keep the farthest from each other, 75 km.
 *
 * scripts/part-07/calculate_coverage.py proves this by dividing the belt and the time until every
 * piece is either inside some area as a whole or a gap is found.
 * Results and limits: research/part-07/satellite-coverage.md.
 */
import { Vector3 } from 'three';
import { geoToUnit } from '../world/math';
import { EARTH_RADIUS } from '../physics/facts';
import { elementsOver, type Orbit, orbitOf } from './orbit';
import { footprintAngle, LIMIT } from './visibility';

/** Circular orbits of one height and inclination, evenly spaced. */
export interface Pattern {
	/** Metres above the sphere, and degrees against the equator. */
	readonly altitude: number;
	readonly inclination: number;
	readonly planes: number;
	readonly perPlane: number;
	/** Walker phasing: a plane is ahead of its western neighbour by `step` × 360° / (planes × perPlane). */
	readonly step: number;
	/** Degrees of longitude over which the ascending nodes are spread: 360, or about 180 near the poles. */
	readonly spread: number;
	/** Node and phase of the first satellite at time 0 in degrees. */
	readonly node: number;
	readonly phase: number;
	/** Degrees above the horizon from which on a satellite counts as in view. */
	readonly limit: number;
}

export interface TeachingSatellite extends Orbit {
	/** Place in the list, which is the order in which satellites join. */
	readonly index: number;
	/** Planes follow each other towards the east: the Earth carries a place into the next one. */
	readonly plane: number;
	/** Slot k is k steps behind the first one, so it comes over the same place k steps later. */
	readonly slot: number;
	/** 0 the constellation itself, 1 the second, equal one between its planes. */
	readonly group: number;
}

/**
 * The satellites of a pattern, plane by plane.
 * @param first index of the first one
 */
export function build(pattern: Pattern, group = 0, first = 0): TeachingSatellite[] {
	const { altitude, inclination, planes, perPlane, step, spread } = pattern;
	const out: TeachingSatellite[] = [];
	for (let plane = 0; plane < planes; plane++) {
		const node = pattern.node + (plane * spread) / planes;
		const ahead = pattern.phase + (360 * step * plane) / (planes * perPlane);
		for (let slot = 0; slot < perPlane; slot++) {
			const phase = ahead - (360 * slot) / perPlane;
			out.push({
				...orbitOf({ altitude, inclination, node, phase }),
				index: first + out.length,
				plane,
				slot,
				group
			});
		}
	}
	return out;
}

/** The place on the ground that the story follows: the position of Delhi. Nothing is said about service there. */
export const PLACE = { lat: 28.6, lon: 77.2 } as const;
/** Earth-centred metres. */
export const PLACE_AT: Vector3 = geoToUnit(PLACE.lat, PLACE.lon).multiplyScalar(EARTH_RADIUS);

const start = elementsOver(PLACE, 480_000, 53, true);

/** The first satellite is exactly above `PLACE` at time 0, on its way north. */
export const TEACHING: Pattern = {
	altitude: start.altitude,
	inclination: start.inclination,
	planes: 22,
	perPlane: 28,
	step: -1,
	spread: 360,
	node: start.node,
	phase: start.phase,
	limit: LIMIT
};

/**
 * A second group like the first, with its planes half way between. Reaching more places is not what
 * it is for: it puts more satellites above each place. The phase keeps it 99 km away from the first.
 */
export const SECOND: Pattern = {
	...TEACHING,
	node: TEACHING.node + 180 / TEACHING.planes,
	phase: TEACHING.phase - 0.307
};

/** All satellites in the order in which they join; every stage is the beginning of this list. */
export const SATELLITES: readonly TeachingSatellite[] = (() => {
	const first = build(TEACHING);
	return [...first, ...build(SECOND, 1, first.length)];
})();

/** Half the width of the area in which one of them is in view, at the middle of the Earth, in radians. */
export const FOOTPRINT = footprintAngle(TEACHING.altitude, TEACHING.limit);

/** Degrees of latitude, north and south, within which the stage `band` leaves no gap at any moment. */
export const BAND = 58;

export type StageId = 'one' | 'plane' | 'seven' | 'band' | 'double';

export interface Stage {
	readonly id: StageId;
	/** The first so many of `SATELLITES`. */
	readonly count: number;
	readonly planes: number;
	/** Share of the surface of the whole Earth with a satellite in view, on average over time. */
	readonly globe: number;
	/** The same within `BAND`. */
	readonly band: number;
}

/** The unit tests and scripts/part-07/calculate_coverage.py work out the same shares. */
export const STAGES: readonly Stage[] = [
	{ id: 'one', count: 1, planes: 1, globe: 0.0043, band: 0.0051 },
	{ id: 'plane', count: 28, planes: 1, globe: 0.113, band: 0.132 },
	{ id: 'seven', count: 196, planes: 7, globe: 0.526, band: 0.613 },
	{ id: 'band', count: 616, planes: 22, globe: 0.866, band: 1 },
	{ id: 'double', count: 1232, planes: 44, globe: 0.868, band: 1 }
];

/**
 * What would close the rest of the globe, if a scene wants it: nine orbits over the poles, 10 km
 * higher so that the two groups never meet. Where the first and the last of them fly in opposite
 * directions they stand closer together. Not part of `SATELLITES`.
 */
export const POLAR_PATTERN: Pattern = {
	altitude: 490_000,
	inclination: 87.9,
	planes: 9,
	perPlane: 28,
	step: 4.5,
	spread: 194.4,
	node: 0,
	phase: 0,
	limit: LIMIT
};
export const POLAR: readonly TeachingSatellite[] = build(POLAR_PATTERN);
