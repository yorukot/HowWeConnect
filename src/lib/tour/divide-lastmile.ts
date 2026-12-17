/**
 * Scene 06, "The last mile": its steps.
 *
 * It begins and ends at `hub`, the Earth with the people of the present, online and offline. First the
 * means come back: the submarine cables, the satellites, the lines between cities. Then they fade and
 * the camera turns to Africa: a part of the people offline turns orange, those who live beyond the reach
 * of mobile broadband, and then the others offline turn dark brown, those within reach of a network
 * they do not use. Measured barriers follow one by one as sentences, none of them a part of the people
 * offline, and the colours fade back to the people of the present.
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
import { cables, LAPSE, satellites } from './space';
import { around, down, up } from './space-poses';
import type { Step } from './step';

type Moment = ReturnType<Step['compose']>;

const key = (id: string) => id as UiKey;
const EARTH = () => 'earth' as const;

/** The network of the first part, as busy as it is at rest there. */
const NETWORK = 0.5;
/** How much of the cables is left while the network is there; the network shows where they are faint. */
const CABLES_WITH_NETWORK = 0.4;

/**
 * The picture between scenes with what is added to it: how much of the cables, satellites and network
 * there is, the seconds the satellites have moved, and how the people are told apart.
 */
function moment(
	frame: Frame,
	{
		atlas = 0,
		sky = 0,
		network = 0,
		moved = 0,
		people = {}
	}: {
		atlas?: number;
		sky?: number;
		network?: number;
		moved?: number;
		people?: Partial<Humanity>;
	}
): Moment {
	const base = hub(frame);
	const space = base.space!;
	return {
		...base,
		world: { ...base.world, activity: network },
		ocean: cables(atlas),
		space: {
			...space,
			clock: space.clock + LAPSE * moved,
			sky: satellites({ ...space.sky, presence: sky, margin: 1 })
		},
		divide: { ...DIVIDE_STILL, humanity: { ...HUMANITY_NOW, ...people } }
	};
}

// ── 1: what we have built ───────────────────────────────────────────────────

const MEANS_T = {
	cables: [0.6, 2.6],
	sky: [3.2, 5.2],
	network: [6, 8],
	said: { cables: 0.9, sky: 3.6, network: 6.4, gone: 11.2 },
	built: 10.4,
	question: 11.6,
	end: 15.6
} as const;

const means: Step = {
	id: 'lastmile',
	chapter: 'divide',
	topic: 'divide-lastmile-networks',
	packs: ['space', 'cables', 'divide-humanity'],
	enter: 0.4,
	duration: MEANS_T.end,
	hold: 4,
	stops: [MEANS_T.built, MEANS_T.end],
	cues: [
		{ id: 'lastmile.cables', from: MEANS_T.said.cables, to: MEANS_T.said.gone },
		{ id: 'lastmile.satellites', from: MEANS_T.said.sky, to: MEANS_T.said.gone },
		{ id: 'lastmile.networks', from: MEANS_T.said.network, to: MEANS_T.said.gone },
		{ id: 'lastmile.question', from: MEANS_T.question }
	],
	subject: EARTH,
	measures: () => figures(peopleFigure(key('who.figure.point.note'))),
	compose: (t, frame) =>
		moment(frame, {
			// The lines between cities are drawn only where the cables step back: both stay in sight.
			atlas: up(t, ...MEANS_T.cables) * (1 - (1 - CABLES_WITH_NETWORK) * up(t, ...MEANS_T.network)),
			sky: up(t, ...MEANS_T.sky),
			network: NETWORK * up(t, ...MEANS_T.network),
			moved: t
		})
};

// ── 2: beyond reach, and within it ──────────────────────────────────────────

const GAPS_T = {
	/** Cables, satellites and network step back; once the satellites are gone, their clock goes back too. */
	fade: [0.2, 2.4],
	rewind: [3.2, 6],
	reach: [4, 6.4],
	beyond: [4.4, 10.6],
	beyondCount: 5.8,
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
	packs: ['space', 'cables', 'divide-humanity'],
	enter: 0.4,
	duration: GAPS_T.end,
	hold: 4,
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
	compose(t, frame) {
		const stay = down(t, ...GAPS_T.fade);
		return {
			...moment(frame, {
				atlas: CABLES_WITH_NETWORK * stay,
				sky: stay,
				network: NETWORK * stay,
				moved: (MEANS_T.end + t) * down(t, ...GAPS_T.rewind),
				people: { reach: up(t, ...GAPS_T.reach), within: up(t, ...GAPS_T.within) }
			}),
			pose: africa(frame, t)
		};
	}
};

// ── 3: barriers ─────────────────────────────────────────────────────────────

const BARRIERS_T = {
	back: [0.4, 2.4],
	price: [2.2, 10.4],
	phone: 4,
	cost: 9.4,
	power: [10.8, 21],
	reasons: 12.8,
	asked: 19.8,
	access: 21.4,
	end: 26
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
	hold: 4,
	stops: [BARRIERS_T.cost, BARRIERS_T.asked, BARRIERS_T.end],
	cues: [
		{ id: 'lastmile.price', from: BARRIERS_T.price[0], to: BARRIERS_T.price[1] },
		{ id: 'lastmile.phone', from: BARRIERS_T.phone, to: BARRIERS_T.price[1] },
		{ id: 'lastmile.power', from: BARRIERS_T.power[0], to: BARRIERS_T.power[1] },
		{ id: 'lastmile.reasons', from: BARRIERS_T.reasons, to: BARRIERS_T.power[1] },
		{ id: 'lastmile.access', from: BARRIERS_T.access }
	],
	subject: EARTH,
	measures: (t) =>
		figures(peopleFigure(key(t < BARRIERS_T.back[1] ? 'lastmile.figure.within' : 'who.figure.point.note'))),
	compose: (t, frame) => ({
		// The colours of reach go before the barriers are named, so that none of them seems to be theirs.
		...moment(frame, {
			people: {
				reach: down(t, ...BARRIERS_T.back),
				within: down(t, ...BARRIERS_T.back),
				back: BACK * up(t, ...BARRIERS_T.back)
			}
		}),
		pose: still(frame, t)
	})
};

// ── 4: back to the people ───────────────────────────────────────────────────

const RETURN_T = { fade: [0.4, 3.4], signal: 4, end: 10.4 } as const;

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
	hold: 6,
	stops: [RETURN_T.end],
	cues: [{ id: 'lastmile.signal', from: RETURN_T.signal }],
	subject: EARTH,
	measures: () => figures(peopleFigure(key('who.figure.point.note'))),
	compose(t, frame) {
		const k = down(t, ...RETURN_T.fade);
		return { ...moment(frame, { people: { back: BACK * k } }), pose: home(frame, t) };
	}
};

export const LAST_MILE: readonly Step[] = [means, gaps, barriers, signal];
