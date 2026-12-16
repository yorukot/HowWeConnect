/**
 * The figures this part calculates with, in one place. Nothing else states a figure.
 *
 * Those marked `provisional` are taken from section 7 of the specification, which calls them leads
 * to be verified. The others were checked against the research files in data/raw/ocean/, where
 * `record` is their id. When all are there, a build script should write src/lib/data/ocean.json
 * from them, and only this file has to change.
 */

/** What a published number says about the true one. */
export type Bound = 'exact' | 'about' | 'at least';

export interface Given {
	value: number;
	unit: string;
	bound: Bound;
	/** Who says so, and about what. */
	scope: string;
	provisional: boolean;
	/** Id of the fact in data/raw/ocean/. */
	record?: string;
}

export const GIVEN = {
	/** Light in a fiber, as a round figure; `SPEED_OF_LIGHT_KM_S` over the group index is about 204,000. */
	fiberSpeed: {
		value: 200_000,
		unit: 'km/s',
		bound: 'about',
		scope: 'group velocity in silica fiber at 1550 nm, rounded',
		provisional: true
	},
	/** Chosen by us for teaching. Not the measured length of any cable. */
	exampleFiber: {
		value: 12_000,
		unit: 'km',
		bound: 'exact',
		scope: 'a chosen example between the two limits for PLCN, 10,916 and 12,499 km',
		provisional: false,
		record: 'pacific-light.json: Example for the time of light'
	},
	/** Light in one direction through one pair of fibers, as designed. Not what is used. */
	pairDesign: {
		value: 24,
		unit: 'Tbps',
		bound: 'at least',
		scope: 'minimum design capacity of one fiber pair of PLCN, license of the FCC',
		provisional: false,
		record: 'pacific-light.json: plcn-trunk-pair-capacity'
	},
	/** All systems in service together. */
	totalLength: {
		value: 1_500_000,
		unit: 'km',
		bound: 'at least',
		// SubTel Forum, 25 October 2026: 1,575,319 km reported for 495 of 523 systems.
		scope: 'submarine cables in service worldwide, 2026, rounded down',
		provisional: false,
		record: 'statistics.json: tg-length-in-service, stf-length-operating'
	},
	/** The complete project, with sections that are not in service yet. */
	longestSystem: {
		value: 45_000,
		unit: 'km',
		bound: 'about',
		scope: '2Africa, the complete project with Pearls, which is not finished',
		provisional: false,
		record: 'records.json: 2africa-complete'
	},
	/** The same system: countries where its end has come ashore, in service or not. */
	countriesReached: {
		value: 31,
		unit: 'countries',
		bound: 'exact',
		scope: '2Africa, countries with a documented landing, territories apart, 16 December 2026',
		provisional: false,
		record: 'records.json: counts2Africa.landed'
	},
	/** Systems in service worldwide. */
	systems: {
		value: 500,
		unit: 'systems',
		bound: 'at least',
		// 523 of them.
		scope: 'operating or ready for service, SubTel Forum, 25 October 2026, rounded down',
		provisional: false,
		record: 'statistics.json: stf-systems-operating'
	}
} as const satisfies Record<string, Given>;

/** Exact by definition of the metre. */
export const SPEED_OF_LIGHT_KM_S = 299_792.458;
/** Equatorial radius of the WGS 84 ellipsoid, in kilometers. */
export const EQUATORIAL_RADIUS_KM = 6378.137;
/** The one reference for every comparison with a trip around the Earth. */
export const EQUATOR_KM = 2 * Math.PI * EQUATORIAL_RADIUS_KM;
