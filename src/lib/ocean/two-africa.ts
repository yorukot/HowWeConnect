/**
 * How 2Africa is drawn when it grows over the other cables. Towns and states of the landings:
 * data/raw/ocean/records.json.
 *
 * The collection of cables holds its core. What belongs to the project but is not finished, the
 * southern Red Sea and the extension to the Gulf, Pakistan and India ("Pearls"), is sketched here
 * from town to town with a few points at sea. A sketch says which places belong together and
 * nothing about the real course. It is drawn as a broken line and is in no length that we state.
 */
import type { Growth, Place } from './records';

/** Where the sketches leave each other or the core. */
const OFF_SOMALIA = [11.18, 51.872] as const;
const OFF_DHOFAR = [16.4, 55.4] as const;
const OFF_MASIRAH = [22.4, 60.4] as const;
const OFF_MUSCAT = [24.4, 59] as const;
const OFF_KALBA = [25.4, 57] as const;
const OFF_ABU_DHABI = [25.8, 53.6] as const;
const OFF_QATAR = [26.5, 51.8] as const;
const OFF_BAHRAIN = [27, 51] as const;
const OFF_KHOBAR = [27.6, 50.3] as const;
const OFF_KUWAIT = [29.1, 48.8] as const;
const OFF_SUDAN = [20, 38.5] as const;

const DJIBOUTI = [11.589, 43.145] as const;
const JEDDAH = [21.49, 39.186] as const;

/** Landings that are documented and are not among those of the core in the collection. */
const ALSO: readonly Place[] = [
	// The consortium names the country only; the mark stands on its largest island.
	['Comoros', -11.7, 43.28],
	['Salalah, Oman', 17.02, 54.09],
	['Barka, Oman', 23.7, 57.89],
	['Kalba, United Arab Emirates', 25.05, 56.36],
	['Abu Dhabi, United Arab Emirates', 24.48, 54.36],
	['Doha, Qatar', 25.29, 51.54],
	['Manama, Bahrain', 26.23, 50.59],
	['Al Khobar, Saudi Arabia', 26.28, 50.21],
	['Kuwait City, Kuwait', 29.37, 47.98],
	['Karachi, Pakistan', 24.81, 66.98],
	['Mumbai, India', 19.09, 72.82]
];
const town = (name: string): readonly [number, number] => {
	const [, lat, lon] = ALSO.find(([place]) => place.startsWith(name))!;
	return [lat, lon];
};

const PORT_SUDAN = ['Port Sudan, Sudan', 19.62, 37.22] as const;
const AL_FAW = ['Al-Faw, Iraq', 29.97, 48.48] as const;

export const TWO_AFRICA: Growth = {
	// Bude, United Kingdom; then round Africa and through Egypt to the Mediterranean.
	start: [50.82, -4.54],
	// From the Red Sea to Port Said the way is on land.
	bridges: [
		[
			[28.36, 33.08],
			[31.27, 32.3]
		]
	],
	also: ALSO,
	planned: [
		['Libreville, Gabon', 0.464, 9.404],
		['Jeddah, Saudi Arabia', ...JEDDAH],
		['Yanbu, Saudi Arabia', 24.09, 38.062],
		['Duba, Saudi Arabia', 27.351, 35.69],
		PORT_SUDAN,
		AL_FAW
	],
	sketches: [
		// The southern Red Sea, not laid.
		[
			DJIBOUTI,
			[11.95, 43.55],
			[12.6, 43.33],
			[13.8, 42.6],
			[15.5, 41.2],
			[18, 39.7],
			OFF_SUDAN,
			[21.2, 38.8],
			JEDDAH
		],
		[OFF_SUDAN, [PORT_SUDAN[1], PORT_SUDAN[2]]],
		// Pearls: laid for the most part, work stopped in March 2026.
		[
			OFF_SOMALIA,
			[14, 54.2],
			OFF_DHOFAR,
			[19.5, 58.8],
			OFF_MASIRAH,
			OFF_MUSCAT,
			OFF_KALBA,
			[26.4, 56.65],
			[26.2, 55.6],
			OFF_ABU_DHABI,
			OFF_QATAR,
			OFF_BAHRAIN,
			OFF_KHOBAR,
			OFF_KUWAIT,
			town('Kuwait City')
		],
		[OFF_DHOFAR, town('Salalah')],
		[OFF_MUSCAT, town('Barka')],
		[OFF_KALBA, town('Kalba')],
		[OFF_ABU_DHABI, town('Abu Dhabi')],
		[OFF_QATAR, [25.9, 51.9], town('Doha')],
		[OFF_BAHRAIN, town('Manama')],
		[OFF_KHOBAR, [26.9, 50.35], town('Al Khobar')],
		[OFF_KUWAIT, [AL_FAW[1], AL_FAW[2]]],
		[OFF_MUSCAT, [24.2, 63], town('Karachi')],
		[OFF_MASIRAH, [20.8, 66], town('Mumbai')],
		// The branch to the Comoros is on the map of the consortium, without a place or a date.
		[[-12.248, 41.663], town('Comoros')]
	]
};
