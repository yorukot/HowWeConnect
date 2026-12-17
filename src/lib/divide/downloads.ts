/**
 * The same file downloaded at the same moment in five countries. Scene 02.
 *
 * A state of Part 08: numbers with a resting value at which nothing of it is there. The steps say
 * what it is at each moment; `actors/divide-downloads.ts` draws it.
 *
 * The file is 100 GB: a plate of a hundred drives of one gigabyte each, as in "What do we use it
 * for?", where 100 GB of downloads were a hundred drives. Every plate fills at the average speed of
 * the fixed speed tests of its country (`divide-speed.json`), from one shared clock: a model with
 * constant speed and no overhead, not the time that a real download takes.
 *
 * The plates stand above the Earth, each joined to its country by a thin line: on wide windows in an
 * arch around the upper half of the globe, on tall ones in two rows above it, each where its line
 * crosses no other. Their places are given
 * in Earth radii in the plane of the picture of the race (`RACE_VIEW`), which passes through the middle
 * of the Earth, so that the camera can fit them (`raceBox`) and names can hang below them (`plateMark`).
 */
import { Quaternion, Vector3 } from 'three';
import speed from '../data/divide-speed.json';
import { EARTH_RADIUS } from '../physics/facts';
import { SPACING, UNIT } from '../stats/field';
import { globeFrame } from '../world/layout';
import { DEG, geoToUnit, lookFrom } from '../world/math';
import { blendPlain } from './blend';

export interface Downloads {
	/** 0 when nothing of it is there. */
	presence: number;
	/** Seconds of the shared clock of the download. */
	clock: number;
	/** 0 each plate lies small on its country, 1 it stands in its place above the Earth. */
	rise: number;
	/** 0 to 1: the lines from the countries to their plates. */
	lines: number;
	/** 1 in windows taller than wide: the plates stand in two rows instead of an arch. */
	tall: number;
}

export const DOWNLOADS_STILL: Downloads = { presence: 0, clock: 0, rise: 0, lines: 0, tall: 0 };

export const blendDownloads = (a: Downloads, b: Downloads, t: number, out: Downloads): Downloads =>
	blendPlain(a, b, t, out);

// ── The experiment ──────────────────────────────────────────────────────────

export const FILE_BYTES = speed.race.fileBytes;
/** Drives of a plate, one gigabyte each, in rows of ten. */
export const UNITS = 100;
export const COLUMNS = 10;

/** Idealised seconds for a file at a speed: bytes × 8 / (Mbps × 10⁶). */
export const idealSeconds = (bytes: number, mbps: number) => (bytes * 8) / (mbps * 1e6);

export interface Racer {
	iso3: string;
	/** Mean download speed of the country's fixed speed tests, in megabits per second. */
	mbps: number;
	/** Idealised seconds for the whole file. */
	seconds: number;
	/** Where the line to the plate leaves the country. */
	lat: number;
	lon: number;
}

/**
 * Points well inside each country, from which the lines leave: places in a picture, not data,
 * near where many of the country's people live rather than in the middle of its area.
 */
const ANCHORS: Record<string, readonly [number, number]> = {
	USA: [38.5, -94],
	BRA: [-14, -48],
	NGA: [9.5, 8],
	IND: [22, 79],
	TWN: [23.7, 121]
};

/** The five countries, from west to east. Where their plates stand is up to `LAYOUTS`. */
export const RACERS: readonly Racer[] = speed.race.rows.map(({ iso3, mbps }) => ({
	iso3,
	mbps,
	seconds: idealSeconds(FILE_BYTES, mbps),
	lat: ANCHORS[iso3]![0],
	lon: ANCHORS[iso3]![1]
}));

/** Share of the file that has arrived after `clock` seconds, 0 to 1. */
export const received = (racer: Pick<Racer, 'seconds'>, clock: number): number =>
	Math.min(1, Math.max(0, clock / racer.seconds));

/** Seconds after which the first and the last have the whole file. */
export const FIRST = Math.min(...RACERS.map((r) => r.seconds));
export const LAST = Math.max(...RACERS.map((r) => r.seconds));

// ── Where the plates stand ──────────────────────────────────────────────────

/** The camera of the race looks at the Earth from above this place. */
export const RACE_VIEW = { lat: 22, lon: 25 } as const;

/** Axes of the picture of the race: to the right, up and towards the camera. */
export const RACE_AXES = (() => {
	const quat: Quaternion = lookFrom(globeFrame, -RACE_VIEW.lon, RACE_VIEW.lat);
	return {
		quat,
		right: new Vector3(1, 0, 0).applyQuaternion(quat),
		up: new Vector3(0, 1, 0).applyQuaternion(quat),
		back: new Vector3(0, 0, 1).applyQuaternion(quat)
	};
})();

/** How far the plates lean back from facing the camera, so that they are seen a little from above, in degrees. */
export const TILT = 38;
/** A plate in metres of the drives of "What do we use it for?", before it is scaled. */
export const PITCH = { x: UNIT.width + SPACING, z: UNIT.depth + SPACING } as const;
export const PLATE = { width: COLUMNS * PITCH.x - SPACING, depth: (UNITS / COLUMNS) * PITCH.z - SPACING } as const;
/** Height of a plate on screen for each unit of its width. */
const ASPECT = (PLATE.depth / PLATE.width) * Math.cos(TILT * DEG);

/**
 * Middles of the plates in the plane of the picture, in Earth radii from the middle of the Earth,
 * and the width of a plate. Seen from `RACE_VIEW` the United States lies at the upper left of the
 * globe, just behind its edge, and Brazil at the lower left; Nigeria a little left of the middle;
 * India to the right and Taiwan at the upper right. Each country takes the place that its line reaches
 * without crossing another line or passing through another plate.
 *
 * Wide: an arch over the Earth. Brazil's line leaves the globe below the United States', so Brazil
 * takes the outer place on the left; India's leaves below Taiwan's, so India takes it on the right.
 * Taiwan's place stands far enough from India's that the name under it stays clear of India's plate.
 *
 * Tall: three plates in a high row and two in a low one. Brazil's line passes outside the low left
 * plate (the United States), Taiwan's outside the low right one (India), and Nigeria's between the two,
 * a little left of the middle, to the middle of the high row.
 */
const LAYOUTS = (() => {
	const arch = { radius: 1.9, size: 0.78 };
	const angles: Record<string, number> = { BRA: 178, USA: 122, NGA: 90, TWN: 58, IND: 2 };
	const onArch = (a: number) => [Math.cos(a * DEG) * arch.radius, Math.sin(a * DEG) * arch.radius] as const;
	const size = 0.78;
	const h = size * ASPECT;
	// Between the rows hang the names of the high plates.
	const gap = { x: 0.44, y: 0.96 };
	const low = 1 + 0.58 + h / 2;
	const high = low + h + gap.y;
	const pitch = size + gap.x;
	const rows: Record<string, readonly [number, number]> = {
		BRA: [-pitch, high],
		NGA: [0, high],
		TWN: [pitch, high],
		USA: [-pitch / 2 - 0.06, low],
		IND: [pitch / 2 - 0.1, low]
	};
	// Any other five countries stand in the order of the table.
	const order = [178, 122, 90, 58, 2];
	const spare = [[-pitch, high], [0, high], [pitch, high], [-pitch / 2, low], [pitch / 2, low]] as const;
	return {
		wide: { at: RACERS.map((r, i) => onArch(angles[r.iso3] ?? order[i]!)), size: arch.size },
		tall: { at: RACERS.map((r, i) => rows[r.iso3] ?? spare[i]!), size }
	};
})();

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Width of a plate in Earth radii; its height on screen is `ASPECT` times that. */
export const plateSize = (tall: number) => lerp(LAYOUTS.wide.size, LAYOUTS.tall.size, tall);

/** Where plate `i` stands in the plane of the picture, in Earth radii: to the right and up. */
export function plateXY(i: number, tall: number): readonly [number, number] {
	const [a, b] = [LAYOUTS.wide.at[i]!, LAYOUTS.tall.at[i]!];
	return [lerp(a[0], b[0], tall), lerp(a[1], b[1], tall)];
}

/** The middle of plate `i` in its place above the Earth, in Earth radii from the Earth's centre. */
export function plateHome(i: number, tall: number, out = new Vector3()): Vector3 {
	const [x, y] = plateXY(i, tall);
	return out.copy(RACE_AXES.right).multiplyScalar(x).addScaledVector(RACE_AXES.up, y);
}

/**
 * What the camera of the race must show, in Earth radii in the plane of the picture: the plates and
 * the Earth. On tall windows the lower part of the Earth may leave the picture; it holds nothing of the race.
 */
export function raceBox(tall: number): { left: number; right: number; bottom: number; top: number } {
	const half = plateSize(tall) / 2;
	const places = RACERS.map((_, i) => plateXY(i, tall));
	return {
		left: Math.min(-1, ...places.map(([x]) => x - half)),
		right: Math.max(1, ...places.map(([x]) => x + half)),
		bottom: tall > 0.5 ? -0.35 : -1,
		top: Math.max(...places.map(([, y]) => y + half * ASPECT + 0.04))
	};
}

/** Where the line of country `i` leaves the ground, in Earth radii. */
export const groundOf = (i: number, out = new Vector3()): Vector3 =>
	geoToUnit(RACERS[i]!.lat, RACERS[i]!.lon, out);

const ease = (k: number) => k * k * (3 - 2 * k);

/**
 * A point of the line from a country to its plate, `s` from 0 at the ground to 1 at the plate: it
 * leaves the ground straight up, then bends towards the plate.
 */
export function pathPoint(ground: Vector3, home: Vector3, s: number, out: Vector3): Vector3 {
	const u = 1 - s;
	const lift = 1.25;
	// A quadratic curve through the ground, a point above it and the plate.
	return out
		.copy(ground)
		.multiplyScalar(u * u + 2 * u * s * lift)
		.addScaledVector(home, s * s);
}

/**
 * The middle of plate `i` as it rises from just above its country to its place, along its line, and
 * how large it is then, as a share of its full size.
 */
export function plateAt(i: number, tall: number, rise: number, out = new Vector3()): { at: Vector3; scale: number } {
	const k = Math.min(1, Math.max(0, rise));
	if (k >= 1) return { at: plateHome(i, tall, out), scale: 1 };
	const ground = groundOf(i, new Vector3());
	const home = plateHome(i, tall, new Vector3());
	pathPoint(ground, home, ease(k), out);
	return { at: out, scale: 0.08 + 0.92 * ease(k) };
}

/** A place in the form that names take, for a point given in Earth radii. */
export function placeOf(p: Vector3): { lat: number; lon: number; up: number } {
	const r = p.length();
	return {
		lat: Math.asin(p.y / r) / DEG,
		lon: Math.atan2(-p.z, p.x) / DEG,
		up: (r - 1) * EARTH_RADIUS
	};
}

/** Where the name of plate `i` stands: under the middle of its front edge, from where it hangs. */
export function plateMark(i: number, tall: number): { lat: number; lon: number; up: number } {
	const [x, y] = plateXY(i, tall);
	const below = (plateSize(tall) * ASPECT) / 2 + 0.03;
	const p = new Vector3().copy(RACE_AXES.right).multiplyScalar(x).addScaledVector(RACE_AXES.up, y - below);
	return placeOf(p);
}
