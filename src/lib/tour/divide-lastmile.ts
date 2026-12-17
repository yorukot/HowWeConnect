/**
 * Scene 06, "The last mile": its steps.
 *
 * The globe turns to Africa. The points beyond the reach of mobile broadband turn orange,
 * then those offline within reach turn brown. Keep the barriers separate from the map.
 *
 * Numbers come from `data/divide-people.json` (`scripts/part-08/build_humanity.py`). Which points are
 * beyond reach is a drawing model (see there and the notes), never a map of coverage.
 */
import { HUMANITY_NOW, type Humanity } from '../divide/humanity';
import { DIVIDE_STILL } from '../divide/state';
import type { UiKey } from '../i18n/types';
import { hub } from './divide-common';
import { figures, peopleFigure } from './divide-who';
import type { Frame } from './frame';
import { around, down, up } from './space-poses';
import type { Step } from './step';

type Moment = ReturnType<Step['compose']>;

const key = (id: string) => id as UiKey;
const EARTH = () => 'earth' as const;

const moment = (frame: Frame, people: Partial<Humanity>): Moment => ({
	...hub(frame),
	divide: { ...DIVIDE_STILL, humanity: { ...HUMANITY_NOW, ...people } }
});

// ── 1: beyond reach, and within it ──────────────────────────────────────────

const GAPS_T = {
	reach: [4, 6.4],
	beyond: [1, 10.6],
	beyondCount: 4.8,
	beyondSeen: 9.6,
	within: [10.4, 12.8],
	withinSaid: 10.8,
	withinCount: 12.2,
	end: 17.2
} as const;

/** From the picture between scenes to Africa, where more than half of the people beyond reach live. */
const africa = around(
	[
		{ t: 0, lat: 13, lon: 421, size: 0.97 },
		{ t: 1, lat: 13, lon: 419, size: 0.97 },
		{ t: 5.6, lat: 4, lon: 381, size: 1.14 },
		{ t: GAPS_T.end, lat: 3, lon: 379, size: 1.16 }
	],
	(frame) => hub(frame).pose
);

const gaps: Step = {
	id: 'lastmile-gaps',
	chapter: 'divide',
	topic: 'divide-lastmile-coverage',
	packs: ['divide-humanity'],
	enter: 0.4,
	duration: GAPS_T.end,
	hold: 1.5,
	stops: [GAPS_T.beyondSeen, GAPS_T.end],
	cues: [
		{ id: 'lastmile.beyond', from: GAPS_T.beyond[0], to: GAPS_T.beyond[1] },
		{ id: 'lastmile.beyond-count', from: GAPS_T.beyondCount, to: GAPS_T.beyond[1] },
		{ id: 'lastmile.within', from: GAPS_T.withinSaid },
		{ id: 'lastmile.within-count', from: GAPS_T.withinCount }
	],
	subject: EARTH,
	measures(t) {
		const note =
			t > GAPS_T.within[0] + 0.6
				? 'lastmile.figure.within'
				: t > GAPS_T.reach[0] + 0.6
					? 'lastmile.figure.beyond'
					: 'who.figure.point.note';
		return figures(peopleFigure(key(note)));
	},
	compose: (t, frame) => ({
		...moment(frame, { reach: up(t, ...GAPS_T.reach), within: up(t, ...GAPS_T.within) }),
		pose: africa(frame, t)
	})
};

// ── 2: barriers ─────────────────────────────────────────────────────────────

const BARRIERS_T = {
	back: [0.4, 2.4],
	phone: [2.2, 9.6],
	reasons: 9.8,
	end: 16.4
} as const;
/** How far all points step back while the sentences are read; the colours of reach have gone by then. */
const BACK = 0.7;

const still = around(
	[
		{ t: 0, lat: 3, lon: 379, size: 1.16 },
		{ t: BARRIERS_T.end, lat: 5, lon: 384, size: 1.14 }
	],
	(frame) => africa(frame, GAPS_T.end)
);

const barriers: Step = {
	id: 'lastmile-barriers',
	chapter: 'divide',
	topic: 'divide-lastmile-barriers',
	packs: ['divide-humanity'],
	enter: 0.4,
	duration: BARRIERS_T.end,
	hold: 1.5,
	stops: [BARRIERS_T.phone[1] - 0.4, BARRIERS_T.end],
	cues: [
		{ id: 'lastmile.phone', from: BARRIERS_T.phone[0], to: BARRIERS_T.phone[1] },
		{ id: 'lastmile.reasons', from: BARRIERS_T.reasons }
	],
	subject: EARTH,
	measures: (t) => (t < BARRIERS_T.back[1] ? figures(peopleFigure(key('lastmile.figure.within'))) : {}),
	compose: (t, frame) => ({
		// The colours of reach go before the barriers are named, so that none of them seems to be theirs.
		...moment(frame, {
			reach: down(t, ...BARRIERS_T.back),
			within: down(t, ...BARRIERS_T.back),
			back: BACK * up(t, ...BARRIERS_T.back)
		}),
		pose: still(frame, t)
	})
};

// ── 3: back to the people ───────────────────────────────────────────────────

const RETURN_T = { fade: [0.4, 3.4], signal: 1.4, end: 7.2 } as const;

const home = around(
	[
		{ t: 0, lat: 5, lon: 384, size: 1.14 },
		{ t: 0.6, lat: 5, lon: 385, size: 1.14 },
		{ t: 5.2, lat: 13, lon: 421, size: 0.97 },
		{ t: RETURN_T.end, lat: 13, lon: 421, size: 0.97 }
	],
	(frame) => still(frame, BARRIERS_T.end)
);

const signal: Step = {
	id: 'lastmile-humanity',
	chapter: 'divide',
	topic: 'divide-lastmile',
	packs: ['divide-humanity'],
	enter: 0.4,
	duration: RETURN_T.end,
	hold: 1.4,
	stops: [RETURN_T.end],
	cues: [{ id: 'lastmile.signal', from: RETURN_T.signal }],
	subject: EARTH,
	compose(t, frame) {
		const k = down(t, ...RETURN_T.fade);
		return { ...moment(frame, { back: BACK * k }), pose: home(frame, t) };
	}
};

export const LAST_MILE: readonly Step[] = [gaps, barriers, signal];
