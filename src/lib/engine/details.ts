export type CableStatus = 'in service' | 'under construction' | 'planned' | 'retired' | 'unknown';

/** Where a cable appears when they are shown region by region; the rules are in scripts/data/places.py. */
export type CableRegion =
	| 'west-pacific'
	| 'trans-pacific'
	| 'asia'
	| 'indian-ocean'
	| 'europe-africa'
	| 'trans-atlantic'
	| 'americas'
	| 'oceania';

/** A section of a cable: drawn with the others, or not in service and only described here. */
export interface CableSection {
	id: string;
	name: string;
	status: CableStatus;
	/** Numbers of its legs in `CABLES`; none if it is not in service. */
	legs: number[];
	/** Course of a section that is not in service, for `decodeLeg`. */
	lines?: number[][];
	/** Its landings, as those of the cable, with whether the cable has come ashore there. */
	landings?: [string, number, number, 'station' | 'beach' | 'town', 'landed' | 'planned'][];
}

/** What is known about a cable besides its course. In the same order as the cables. */
export interface CableDetail {
	name: string;
	aliases: string[];
	status: CableStatus;
	/** Start of service as YYYY or YYYY-MM, or null where no source gives it. */
	since: string | null;
	/** Length stated by the source, if any. It may count parts that are not drawn. */
	lengthKm: number | null;
	/** Length of the line as drawn. It is never a stated length. */
	drawnKm: number;
	region: CableRegion;
	/** Countries it lands in, as ISO 3166-1 alpha-2 codes, also with sections that are not in service. */
	countries: string[];
	/** Territories with a code of their own, which are not counted as countries. */
	territories: string[];
	/** Share of the drawn length that follows a published chart. */
	charted: number;
	/** Place, latitude, longitude, and what the coordinates mark. */
	landings: [string, number, number, 'station' | 'beach' | 'town'][];
	source: string;
	kind: string;
	confidence: 'high' | 'medium' | 'low';
	/** It ends at another cable at sea, where nobody says, and is drawn to the next landing. */
	joins?: boolean;
	/** Month in which it is expected to be switched off, as YYYY-MM. */
	until?: string;
	/** Length of the complete project as published, where only a part of it is in service. */
	projectLengthKm?: number;
	/** Countries and territories where it is planned to land, besides `countries`. */
	countriesPlanned?: string[];
	/** Its sections, where they differ in state. */
	sections?: CableSection[];
}

let loading: Promise<CableDetail[]> | null = null;

/** Fetches the details the first time a cable is opened. */
export function loadDetails(): Promise<CableDetail[]> {
	loading ??= import('../data/cables.json').then((m) => m.default as unknown as CableDetail[]);
	loading.catch(() => (loading = null));
	return loading;
}
