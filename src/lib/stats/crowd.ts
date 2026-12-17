/**
 * Where a hundred people stand, and how they differ.
 *
 * Ten by ten on the floor behind the plates, the nearest row first. Nobody is a copy of a
 * neighbour: body, height, heading and clothes vary, but always in the same way, because
 * they follow from the person's number alone.
 */
import { easeInOut, saturate, smoothstep } from '../world/math';

export const PEOPLE = 100;
const PER_ROW = 10;
/** Metres between neighbours, and from the middle of the plates to the first row. */
const PITCH = { x: 1.14, z: 1.32 };
const FIRST_ROW = 2.5;
/** How far those who are not online step back. */
const BACK = 1.05;
/** Part of the arrival during which a single person appears. */
const SHARE = 0.34;

export interface Person {
	/** Metres right of the middle of the floor and towards the viewer. */
	readonly x: number;
	readonly z: number;
	/** Degrees turned away from the viewer, to the right if positive. */
	readonly turn: number;
	/** Height relative to the model's. */
	readonly size: number;
	/** Which of the bodies, and which of the colours for each garment; all from 0 to 1. */
	readonly body: number;
	readonly top: number;
	readonly legs: number;
	readonly skin: number;
	readonly hair: number;
}

/** A repeatable number from 0 to 1 for a person and a trait. */
function trait(person: number, which: number): number {
	let h = Math.imul(person + 1, 0x9e3779b1) ^ Math.imul(which + 7, 0x85ebca6b);
	h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35);
	h = Math.imul(h ^ (h >>> 13), 0x27d4eb2f);
	return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
}

export const CROWD: readonly Person[] = Array.from({ length: PEOPLE }, (_, i) => {
	const column = i % PER_ROW;
	const row = Math.floor(i / PER_ROW);
	const around = (which: number, width: number) => (trait(i, which) - 0.5) * 2 * width;
	return {
		x: (column - (PER_ROW - 1) / 2) * PITCH.x + around(1, 0.09),
		z: -FIRST_ROW - row * PITCH.z + around(2, 0.09),
		turn: around(3, 34),
		size: 1 + around(4, 0.045),
		// The same body never stands twice in a row, seen along a row or along a column.
		body: ((column + row * 2 + (trait(i, 5) < 0.2 ? 1 : 0)) % 3) / 3,
		top: trait(i, 6),
		legs: trait(i, 7),
		skin: trait(i, 8),
		hair: trait(i, 9)
	};
});

export interface Stand {
	x: number;
	z: number;
	/** 0 not there, 1 there. */
	there: number;
	/** 0 in their own colours, 1 pale like an unpainted figure. */
	pale: number;
}

/**
 * One person at a moment.
 * @param crowd 0 nobody is there, 1 everybody is; they come row by row and go the same way back
 * @param offline 0 all are alike, 1 those who are not online are pale and have stepped back
 * @param online how many of the hundred are online; they are the nearest ones
 */
export function standing(i: number, crowd: number, offline: number, online: number, out: Stand): Stand {
	const { x, z } = CROWD[i]!;
	const row = Math.floor(i / PER_ROW) / (PEOPLE / PER_ROW - 1);
	const order = row * 0.86 + ((i % PER_ROW) / (PER_ROW - 1)) * 0.14;
	out.there = smoothstep(0, 1, (crowd - order * (1 - SHARE)) / SHARE);
	const away = i < online ? 0 : saturate((offline - (1 - row) * 0.6) / 0.6);
	out.pale = i < online ? 0 : smoothstep(0, 0.75, away);
	out.x = x;
	out.z = z - BACK * easeInOut(away);
	return out;
}

/**
 * Where the name of a group stands: on the ground before the first row of those who are online,
 * and above the heads of the last row of the others. Metres right, up and towards the viewer.
 */
export function nameOf(group: 'online' | 'offline'): [number, number, number] {
	if (group === 'online') return [0, 0, -FIRST_ROW + 0.75];
	return [0, 2.1, -FIRST_ROW - (PEOPLE / PER_ROW - 1) * PITCH.z - BACK];
}

/** Corners of the space the people take up, with those who are offline already back. */
export function crowdCorners(): [number, number, number][] {
	return CROWD.flatMap(({ x, z }, i): [number, number, number][] => {
		const back = i >= PEOPLE / 2 ? BACK : 0;
		return [
			[x - 0.28, 0, z + 0.15],
			[x + 0.28, 0, z + 0.15],
			[x - 0.2, 1.78, z - back],
			[x + 0.2, 1.78, z - back]
		];
	});
}
