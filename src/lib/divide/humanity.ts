/**
 * People of the world as points: who is online, in which year. Scenes 01, 06 and 07.
 *
 * A state of Part 08: numbers with a resting value at which nothing of it is there. The steps say
 * what it is at each moment; `actors/divide-humanity.ts` draws it, from the points of
 * `humanity-points.ts`.
 *
 * The timeline has one moment for every year from 1990 to 2024 and then one for 2026: the present of
 * ITU's estimates. Population and Internet use stay apart: the year decides how many points exist and,
 * separately, how many of them are online.
 */
import people from '../data/divide-people.json';
import { blendPlain } from './blend';

export interface Humanity {
	/** 0 when nothing of it is there. */
	presence: number;
	/** 0 all points alike; 1 those online and those offline told apart, and economies without data. */
	divided: number;
	/** Place on the timeline: 0 is 1990, `PRESENT` is 2026. Between two moments the counts are blended. */
	moment: number;
	/** 0 to 1: the offline people beyond the reach of mobile broadband stand out. */
	reach: number;
	/** 0 to 1: the offline people within reach of mobile broadband stand out, and those online step back. */
	within: number;
	/** 0 to 1: all points step back behind something else in the picture, such as cables. */
	back: number;
}

/** Years of the timeline, one per moment. */
export const YEARS: readonly number[] = people.timeline.years;
/** The moment of 2026. */
export const PRESENT = YEARS.length - 1;
/** The moment of a year of the timeline. */
export const momentOf = (year: number): number => {
	const i = YEARS.indexOf(year);
	if (i < 0) throw new Error(`${year} is not on the timeline`);
	return i;
};
/** The year that a moment shows, to the nearest year on the timeline. */
export const yearAt = (moment: number): number => YEARS[Math.min(PRESENT, Math.max(0, Math.round(moment)))]!;
/**
 * Whether the values of a year rest partly on interpolation, for a part of the people with a value large
 * enough to say so beside the year.
 */
export const interpolatedAt = (moment: number): boolean =>
	people.timeline.moments[Math.min(PRESENT, Math.max(0, Math.round(moment)))]!.interpolated >= 0.01;

export const HUMANITY_STILL: Humanity = {
	presence: 0,
	divided: 0,
	moment: PRESENT,
	reach: 0,
	within: 0,
	back: 0
};

/** The present day, online and offline told apart: the picture between the scenes of Part 08. */
export const HUMANITY_NOW: Humanity = { ...HUMANITY_STILL, presence: 1, divided: 1 };

export const blendHumanity = (a: Humanity, b: Humanity, t: number, out: Humanity): Humanity =>
	blendPlain(a, b, t, out);

/**
 * People that one point stands for in the drawing on show: 10,000 on high quality and 100,000 on the
 * others, 0 until the drawing has been made. The drawing sets it; the legend reads it, so that it never
 * names the value of the other file.
 */
let each = 0;
export const pointValue = (): number => each;
export const setPointValue = (value: number): void => {
	each = value;
};
