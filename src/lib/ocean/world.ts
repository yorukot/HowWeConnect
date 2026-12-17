/**
 * What follows from the collection of all cables: where the loops round the equator begin, and the
 * one system that is told apart from the others. It takes some tenths of a second to work out, so
 * it happens once, when it is first asked for, and is shared by the drawing and by the steps.
 *
 * Which parts of a cable are in service stands in the details, which are loaded later than the
 * courses. `learn` takes them; what was worked out without them is then worked out again.
 */
import network from '../data/network.json';
import { CABLES, type Cable } from '../engine/cables';
import { type Atlas, atlasOf } from './atlas';
import { Line } from './course';
import { timesEquator } from './lengths';
import { PACIFIC_CABLE, PACIFIC_COURSE, PACIFIC_LINE } from './pacific';
import { drawnLength } from './regions';
import { standingOf, type Told, type Whole, wholeLength, wholeOf } from './records';

/** The longest system, see research/submarine-cable-records. */
export const LONGEST = '2africa';

/** Countries on its way that are named in the picture: the id of the text, and the name in the data. */
export const NAMED = [
	['portugal', 'Portugal'],
	['nigeria', 'Nigeria'],
	['south-africa', 'South Africa'],
	['india', 'India']
] as const;

/** A system with its way from its beginning to its farthest end. */
export interface Shown extends Whole {
	told: Told | undefined;
	line: Line;
	/** How often the complete system goes round the equator, by its length as published. */
	trips: number;
}

let details: readonly Told[] | null = null;
let atlas: Atlas | null = null;
const systems = new Map<string, Shown | null>();

export function learn(all: readonly Told[]): void {
	if (details) return;
	details = all;
	atlas = null;
	systems.clear();
}

/** What both data files say about a cable; the course may come with its region and status. */
export const toldOf = (cable: Cable): Told => ({
	landings: [],
	...(network.cables[cable.index] as Partial<Told>),
	...details?.[cable.index]
});

export const worldAtlas = (): Atlas =>
	(atlas ??= atlasOf(CABLES, { cable: PACIFIC_CABLE, course: PACIFIC_COURSE, line: PACIFIC_LINE }, (cable) =>
		standingOf(toldOf(cable))
	));

export function systemCalled(id: string): Shown | null {
	let found = systems.get(id);
	if (found === undefined) {
		const cable = CABLES.find((c) => c.id === id);
		if (cable) {
			const told = toldOf(cable);
			const whole = wholeOf(cable, told);
			const trips = timesEquator(wholeLength(told, drawnLength(whole.course) * 6371));
			found = { ...whole, told, trips, line: new Line(whole.course, whole.course.farthest) };
		} else found = null;
		systems.set(id, found);
	}
	return found;
}
