/**
 * The single source of physical truth. Values come from scripts/data/build_facts.py;
 * the exact quantities are recomputed here from the same measurements, and the unit
 * tests check that both derivations agree.
 */
import facts from '../data/facts.json';
import { BYTES, devicesFor, meanBytesPerSecond, rowLength, zettabytes } from './quantities';

const m = facts.measurements;
const metres = (key: keyof typeof m) => m[key].value;

export const YEAR = facts.year;
export const UPDATED = facts.updated;

export const HDD = {
	height: metres('hdd.height'),
	width: metres('hdd.width'),
	depth: metres('hdd.depth'),
	heightMicrometres: 19_990n,
	capacity: BYTES.TB
} as const;

export const USB = {
	length: metres('usb.length'),
	width: metres('usb.width'),
	thickness: metres('usb.thickness'),
	lengthMicrometres: 67_300n,
	capacity: 128n * BYTES.GB
} as const;

export const EARTH_RADIUS = metres('earth.radius');
export const MOON_RADIUS = metres('moon.radius');
export const MOON_DISTANCE = metres('moon.distance');

export const PERSON = metres('person.height');
export const BUILDING = metres('building.height');
export const TAIPEI_101 = metres('taipei101.height');
export const CRUISE_ALTITUDE = metres('airliner.altitude');
export const ISS_ALTITUDE = metres('iss.altitude');
export const LOW_ORBIT_LIMIT = metres('space.altitude');

export const ORBITS = {
	starlink: metres('orbit.starlink'),
	oneweb: metres('orbit.oneweb'),
	o3b: metres('orbit.o3b'),
	geo: metres('orbit.geo')
} as const;

/** Annual traffic, as published and in whole bytes. */
export const TRAFFIC_ZB = '9.2';
export const TRAFFIC_BYTES = zettabytes(TRAFFIC_ZB);
export const BYTES_PER_SECOND = meanBytesPerSecond(TRAFFIC_BYTES, YEAR);
/** One-terabyte drives filled every second, on average. */
export const DRIVES_PER_SECOND = BYTES_PER_SECOND / Number(BYTES.TB);

export const HDD_COUNT = Number(devicesFor(BYTES.ZB, HDD.capacity));
export const HDD_STACK = rowLength(devicesFor(BYTES.ZB, HDD.capacity), HDD.heightMicrometres);
export const USB_COUNT = Number(devicesFor(BYTES.ZB, USB.capacity));
export const USB_CHAIN = rowLength(devicesFor(BYTES.ZB, USB.capacity), USB.lengthMicrometres);
/** How many one-zettabyte chains the year amounts to. */
export const CHAINS = Number(TRAFFIC_ZB);
