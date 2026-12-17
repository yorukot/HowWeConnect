/**
 * Scene 01, "Who is online?": its steps.
 *
 * It begins where Part 07 ends: the Earth with its people as points of a million each, those offline
 * standing out. The cables fade, the large points give way to the fine ones of `divide.humanity`, one
 * for every few thousand people of a country, and these divide into those online and those offline.
 * Then the years run back to the first one with values, and forward again, country by country, to the
 * present. The scene ends at `hub`, the picture between the scenes of Part 08.
 *
 * Numbers come from `data/divide-people.json` (`scripts/part-08/build_humanity.py`), the drawing from
 * `actors/divide-humanity.ts`. Which point of a country is online is drawn by lot (see there).
 */
import people from '../data/divide-people.json';
import { HUMANITY_NOW, type Humanity, interpolatedAt, PRESENT, pointValue, yearAt } from '../divide/humanity';
import { DIVIDE_STILL } from '../divide/state';
import type { UiKey } from '../i18n/types';
import { easeInOut, saturate } from '../world/math';
import { hub, part07End } from './divide-common';
import type { Figure, Measures } from './figures';
import type { Frame } from './frame';
import { cables } from './space';
import { around, down, up } from './space-poses';
import type { Mark, Step } from './step';

type Moment = ReturnType<Step['compose']>;

const key = (id: string) => id as UiKey;
const EARTH = () => 'earth' as const;
/** The moment of the timeline of the last published year, before the step to the estimate of the present. */
const LAST_PUBLISHED = PRESENT - 1;

// ── What stands beside the picture ──────────────────────────────────────────

/**
 * What a point is worth, for the file on show: the same label as the points of a million in Part 07,
 * so that only the number changes. Nothing until the drawing has said which file it shows.
 * @param note what the tones of the points mean at that moment
 */
export function peopleFigure(note: UiKey): Figure | false {
	const value = pointValue();
	if (value <= 0) return false;
	return { label: key('figure.people'), value, unit: 'count', note };
}
const legend = (divided: boolean) =>
	peopleFigure(key(divided ? 'who.figure.point.note' : 'who.figure.point.plain'));

/** The year on show, and whether its values are partly ours. */
function year(moment: number): Figure {
	const note =
		moment > PRESENT - 0.5
			? key('who.figure.year.estimate')
			: interpolatedAt(moment)
				? key('who.figure.year.interpolated')
				: undefined;
	return { label: key('who.figure.year'), value: yearAt(moment), unit: 'year', ...(note && { note }) };
}

export const figures = (...list: readonly (Figure | false)[]): Measures => ({
	figures: list.filter((f): f is Figure => f !== false)
});

/** The picture between scenes, with the people of another moment or look. */
const withPeople = (frame: Frame, humanity: Partial<Humanity>): Moment => {
	const base = hub(frame);
	return { ...base, divide: { ...DIVIDE_STILL, humanity: { ...HUMANITY_NOW, ...humanity } } };
};

// ── 1: the people of the world ──────────────────────────────────────────────

const WHO_T = {
	/** The cables of Part 07 fade; its points stop telling offline apart, then go. */
	cables: [0, 2.2],
	undivided: [0.3, 2],
	gone: [2, 4.2],
	/** The fine points come, all alike at first, and then divide. */
	people: [2.4, 5.2],
	question: [0.8, 7.6],
	ask: 6.4,
	divided: [7.2, 9.6],
	online: 9.2,
	offline: 11.2,
	end: 15.8
} as const;

const who: Step = {
	id: 'who',
	chapter: 'divide',
	topic: 'divide-who',
	packs: ['space', 'cables', 'divide-humanity'],
	enter: 0.4,
	duration: WHO_T.end,
	hold: 4,
	stops: [WHO_T.ask, WHO_T.end],
	cues: [
		{ id: 'who.question', from: WHO_T.question[0], to: WHO_T.question[1] },
		{ id: 'who.online', from: WHO_T.online },
		{ id: 'who.offline', from: WHO_T.offline }
	],
	subject: EARTH,
	measures(t) {
		// The points of a million keep their number while they are there; then those of this part.
		if (t < WHO_T.gone[0] + 0.4) {
			const note = t < WHO_T.undivided[1] ? { note: key('figure.people.note') } : {};
			return figures({ label: key('figure.people'), value: 1e6, unit: 'count', ...note });
		}
		if (t < WHO_T.people[0] + 1.6) return {};
		return figures(legend(t > WHO_T.divided[0] + 1));
	},
	compose(t, frame) {
		const end = part07End(frame);
		return {
			...end,
			ocean: cables(0.2 * down(t, ...WHO_T.cables)),
			space: {
				...end.space,
				people: { presence: down(t, ...WHO_T.gone), divided: down(t, ...WHO_T.undivided) }
			},
			divide: {
				...DIVIDE_STILL,
				humanity: { ...HUMANITY_NOW, presence: up(t, ...WHO_T.people), divided: up(t, ...WHO_T.divided) }
			}
		};
	}
};

// ── 2: through the years ────────────────────────────────────────────────────

const PAST_T = {
	past: [0.6, 9.4],
	/** Back to the first year with values, while the camera turns to where the first people were online. */
	back: [1.2, 6.2],
	start: [6, 9.4],
	first: 7.4,
	/** Forward again, a year in half a second, then the step to the estimate of the present. */
	forward: [9.2, 26.2],
	present: [26.6, 27.8],
	spread: 10.2,
	end: 29.8
} as const;

/** Where on the timeline the step is. Moments between two years blend their values. */
function momentAt(t: number): number {
	const { back, forward, present } = PAST_T;
	if (t < forward[0]) return PRESENT * (1 - easeInOut(saturate((t - back[0]) / (back[1] - back[0]))));
	if (t < present[0]) return LAST_PUBLISHED * saturate((t - forward[0]) / (forward[1] - forward[0]));
	return LAST_PUBLISHED + easeInOut(saturate((t - present[0]) / (present[1] - present[0])));
}

/** From the picture between scenes to the Atlantic, North America and Europe, and slowly back east. */
const pastEarth = around(
	[
		{ t: 0, lat: 13, lon: 421, size: 0.97 },
		{ t: PAST_T.back[0] + 0.4, lat: 13, lon: 419, size: 0.97 },
		{ t: PAST_T.back[1] + 0.6, lat: 30, lon: 336, size: 0.97 },
		{ t: PAST_T.forward[0], lat: 30, lon: 335, size: 0.97 },
		{ t: PAST_T.forward[1], lat: 15, lon: 418, size: 0.97 },
		{ t: PAST_T.end, lat: 13, lon: 421, size: 0.97 }
	],
	(frame) => hub(frame).pose
);

const past: Step = {
	id: 'who-history',
	chapter: 'divide',
	topic: 'divide-who-history',
	packs: ['divide-humanity'],
	enter: 0.4,
	duration: PAST_T.end,
	hold: 4,
	stops: [PAST_T.first, PAST_T.end],
	cues: [
		{ id: 'who.past', from: PAST_T.past[0], to: PAST_T.past[1] },
		{ id: 'who.start', from: PAST_T.start[0], to: PAST_T.start[1] },
		{ id: 'who.spread', from: PAST_T.spread }
	],
	subject: EARTH,
	measures(t) {
		if (t < PAST_T.past[0]) return figures(legend(true));
		return figures(year(momentAt(t)), legend(true));
	},
	compose(t, frame) {
		return { ...withPeople(frame, { moment: momentAt(t) }), pose: pastEarth(frame, t) };
	}
};

// ── 3: today ────────────────────────────────────────────────────────────────

const TODAY_T = { today: 0.6, africa: 2.2, europe: 3.2, taiwan: 4.4, end: 8.6 } as const;

/** Shares of two of the six regions of ITU; their names stand on the land the region covers most of. */
const todayMarks: readonly Mark[] = [
	{ id: 'who-africa', at: { lat: 2, lon: 22 }, from: TODAY_T.africa, to: TODAY_T.end + 60, flat: 'tag' },
	{ id: 'who-europe', at: { lat: 51, lon: 14 }, from: TODAY_T.europe, to: TODAY_T.end + 60, flat: 'tag' },
	// Its points follow a national survey, not ITU's indicator; the notes say which.
	{
		id: 'who-taiwan',
		at: { lat: 23.7, lon: 121 },
		from: TODAY_T.taiwan,
		to: TODAY_T.end + 60,
		// Near the edge of the globe: on a narrow screen its name would stand far from it.
		on: 'wide'
	}
];

const today: Step = {
	id: 'who-today',
	chapter: 'divide',
	topic: 'divide-who-today',
	packs: ['divide-humanity'],
	enter: 0.4,
	duration: TODAY_T.end,
	hold: 4,
	stops: [TODAY_T.end],
	cues: [{ id: 'who.today', from: TODAY_T.today }],
	marks: todayMarks,
	subject: EARTH,
	measures: () => figures(legend(true)),
	compose: (_, frame) => hub(frame)
};

export const WHO: readonly Step[] = [who, past, today];

/** For tests: the timeline of the second step, and the years that it stops at. */
export const WHO_TIMES = { momentAt, first: PAST_T.first, years: people.timeline.years } as const;
