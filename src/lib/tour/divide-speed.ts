/**
 * Scene 02 of Part 08, "How fast is your Internet?": its steps. SPEC §9.
 *
 * 1. `speed-fixed`: the people of the picture between scenes fade and the countries take the colours
 *    of the average download speed of their speed tests over Wi-Fi or Ethernet (`divide.atlas`), first
 *    over Asia, Africa and Europe, then over the Americas.
 * 2. `speed-mobile`: the same globe with the tests over mobile networks, over Asia.
 * 3. `speed-upload`: upload, over Europe and Africa; then latency, close over East Asia.
 * 4. `speed-race`: the same file of 100 GB in five countries at once (`divide.downloads`), until the
 *    first has it, and faster until the last has it too; then back to the picture between scenes.
 *
 * The scene begins and ends at `hub`. Every number comes from `data/divide-speed.json`, written by
 * `scripts/part-08/build_speed_atlas.py` from the tables of the research.
 */
import speed from '../data/divide-speed.json';
import { type Atlas, type AtlasLayerId } from '../divide/atlas';
import { DOWNLOADS_STILL, type Downloads, FIRST, LAST, plateMark, RACE_AXES, raceBox, RACERS } from '../divide/downloads';
import { HUMANITY_NOW } from '../divide/humanity';
import { DIVIDE_STILL } from '../divide/state';
import type { UiKey } from '../i18n/types';
import { EARTH_RADIUS, MOON_RADIUS } from '../physics/facts';
import { roomBeside } from '../travel/camera';
import { MOON_POSITION, ORIGIN } from '../world/layout';
import { smoothstep } from '../world/math';
import { clonePose, type Pose } from '../world/pose';
import { hub } from './divide-common';
import type { Figure, Measures } from './figures';
import { type Frame, globeDistance } from './frame';
import { around, down, ramp, type Stop, travel, up } from './space-poses';
import type { Mark, Step } from './step';

type Picture = ReturnType<Step['compose']>;

const key = (id: string) => id as UiKey;
const EARTH = () => 'earth' as const;
const PACKS = ['divide-humanity', 'divide-atlas'] as const;

/** Windows in which names take their places for tall windows (`Marks.svelte`). */
const tallOf = (frame: Frame) => (frame.height > frame.width ? 1 : 0);

// ── What the steps share ────────────────────────────────────────────────────

const FIXED: AtlasLayerId = 'speed-fixed-download';
const MOBILE: AtlasLayerId = 'speed-mobile-download';
const UPLOAD: AtlasLayerId = 'speed-fixed-upload';
const LATENCY: AtlasLayerId = 'speed-fixed-latency';

/** The atlas with every field named, so that a blend never keeps one of an earlier moment. */
const atlas = (layer: AtlasLayerId, more: Partial<Atlas> = {}): Atlas => ({
	presence: 1,
	layer,
	next: undefined,
	change: 0,
	highlight: undefined,
	focus: 0,
	legend: 1,
	...more
});

/** A layer turning into another, `k` from 0 to 1; at 1 it is the second one, ready for the one after. */
const turning = (from: AtlasLayerId, to: AtlasLayerId, k: number, after?: AtlasLayerId): Partial<Atlas> =>
	k >= 1 ? { layer: to, next: after, change: 0 } : { layer: from, next: to, change: k };

/** The picture between scenes with the atlas and the downloads, and its people as faint as `people` says. */
function picture(frame: Frame, pose: Pose, state: { atlas: Atlas; people: number; downloads?: Downloads }): Picture {
	const base = hub(frame);
	return {
		...base,
		pose,
		divide: {
			...DIVIDE_STILL,
			humanity: { ...HUMANITY_NOW, presence: state.people },
			atlas: state.atlas,
			downloads: state.downloads ?? { ...DOWNLOADS_STILL, tall: tallOf(frame) }
		}
	};
}

export const figures = (...list: readonly (Figure | false)[]): Measures => ({
	figures: list.filter((f): f is Figure => f !== false)
});

/** Half of the countries with enough tests average more than this. */
const median = (kind: 'fixed' | 'mobile'): Figure => ({
	label: key('speed.figure.median'),
	value: speed.medianOfCountries[kind].value,
	unit: 'megabits',
	note: key('speed.figure.median.note')
});

/**
 * The camera around the Earth through `stops`. On tall windows the globe stands a little higher at the
 * stops between the first and the last, and a little smaller, so that the legend below it stays free.
 */
function globe(stops: readonly (Stop & { hub?: boolean })[], start?: (frame: Frame) => Pose) {
	const wide = around(stops, start);
	const tall = around(
		stops.map((s) => (s.hub ? s : { ...s, size: s.size * 0.92, lift: (s.lift ?? 0) + 0.04 })),
		start
	);
	return (frame: Frame, t: number) => (frame.portrait ? tall : wide)(frame, t);
}

const HUB_STOP = { lat: 13, lon: 421, size: 0.97, hub: true } as const;
const startAtHub = (frame: Frame) => hub(frame).pose;

// ── 1: speeds over Wi-Fi or Ethernet ────────────────────────────────────────

const FIXED_T = {
	people: [0.4, 2.6],
	atlas: [0.8, 3.0],
	legend: [2.4, 3.6],
	question: 0.6,
	fixed: 2.4,
	first: 8,
	/** The globe turns west to the Americas. */
	turn: [9.6, 13.2],
	tests: 10.6,
	half: 12.6,
	americas: 12.8,
	end: 17.5
} as const;

const fixedEarth = globe(
	[
		{ t: 0, ...HUB_STOP },
		{ t: 4.8, lat: 24, lon: 418, size: 0.97 },
		{ t: FIXED_T.turn[0], lat: 24, lon: 418, size: 0.97 },
		{ t: FIXED_T.turn[1], lat: 14, lon: 290, size: 0.97 },
		{ t: FIXED_T.end, lat: 14, lon: 290, size: 0.97 }
	],
	startAtHub
);

/** Where the names of countries stand: near where many of their people live. */
const PLACES = {
	twn: { lat: 23.7, lon: 121 },
	ind: { lat: 22, lon: 79 },
	nga: { lat: 9.5, lon: 8 },
	deu: { lat: 51, lon: 10 },
	usa: { lat: 38.5, lon: -97 },
	bra: { lat: -11, lon: -51 },
	kor: { lat: 36.5, lon: 127.8 },
	jpn: { lat: 36, lon: 138.5 }
} as const;

/** Names over Asia, Africa and Europe, one after the other. */
const firstMarks: readonly Mark[] = (['twn', 'ind', 'nga', 'deu'] as const).map((id, i) => ({
	id: `speed-${id}`,
	at: PLACES[id],
	from: 3.6 + i * 0.35,
	to: FIXED_T.turn[0] + 0.6
}));

const fixed: Step = {
	id: 'speed-fixed',
	chapter: 'divide',
	topic: 'divide-speed',
	packs: [...PACKS],
	enter: 0.4,
	duration: FIXED_T.end,
	hold: 4,
	stops: [FIXED_T.first, FIXED_T.end],
	cues: [
		{ id: 'speed.question', from: FIXED_T.question, to: FIXED_T.turn[0] + 0.6 },
		{ id: 'speed.fixed', from: FIXED_T.fixed, to: FIXED_T.turn[0] + 0.6 },
		{ id: 'speed.tests', from: FIXED_T.tests },
		{ id: 'speed.half', from: FIXED_T.half }
	],
	marks: [
		...firstMarks,
		{ id: 'speed-usa', at: PLACES.usa, from: FIXED_T.americas, to: FIXED_T.end + 60 },
		{ id: 'speed-bra', at: PLACES.bra, from: FIXED_T.americas + 0.35, to: FIXED_T.end + 60 }
	],
	subject: EARTH,
	compose(t, frame) {
		if (t <= 0) return hub(frame);
		return picture(frame, fixedEarth(frame, t), {
			people: down(t, ...FIXED_T.people),
			atlas: atlas(FIXED, {
				presence: up(t, ...FIXED_T.atlas),
				legend: up(t, ...FIXED_T.legend),
				next: MOBILE
			})
		});
	}
};

// ── 2: mobile ───────────────────────────────────────────────────────────────

const MOBILE_T = {
	change: [0.8, 2.8],
	turn: [1.6, 5.2],
	question: 0.6,
	faster: 3.6,
	names: 5.0,
	end: 10
} as const;

const mobileEarth = globe([
	{ t: 0, lat: 14, lon: 290, size: 0.97 },
	{ t: MOBILE_T.turn[0], lat: 14, lon: 290, size: 0.97 },
	{ t: MOBILE_T.turn[1], lat: 26, lon: 458, size: 0.97 },
	{ t: MOBILE_T.end, lat: 26, lon: 458, size: 0.97 }
]);

const mobile: Step = {
	id: 'speed-mobile',
	chapter: 'divide',
	topic: 'divide-speed-mobile',
	packs: [...PACKS],
	enter: 0.4,
	duration: MOBILE_T.end,
	hold: 4,
	stops: [MOBILE_T.end],
	cues: [
		{ id: 'speed.mobile', from: MOBILE_T.question },
		{ id: 'speed.faster', from: MOBILE_T.faster }
	],
	marks: [
		{ id: 'speed-ind-mobile', at: PLACES.ind, from: MOBILE_T.names, to: MOBILE_T.end + 60 },
		{ id: 'speed-kor-mobile', at: PLACES.kor, from: MOBILE_T.names + 0.35, to: MOBILE_T.end + 60 }
	],
	subject: EARTH,
	measures(t) {
		return t >= MOBILE_T.faster ? figures(median('mobile')) : {};
	},
	compose(t, frame) {
		const k = up(t, ...MOBILE_T.change);
		return picture(frame, mobileEarth(frame, t), {
			people: 0,
			atlas: atlas(FIXED, turning(FIXED, MOBILE, k, UPLOAD))
		});
	}
};

// ── 3: upload, and latency ──────────────────────────────────────────────────

const UPLOAD_T = {
	upload: [0.6, 2.6],
	toEurope: [0.4, 3.6],
	told: 2.0,
	germany: 3.6,
	first: 6.4,
	latency: [8.0, 10.0],
	toAsia: [7.6, 11.0],
	near: 8.6,
	names: 10.8,
	end: 16.4
} as const;

/** Close over East Asia, Japan and Taiwan in the picture. */
const EAST_ASIA = { lat: 30, lon: 488, size: 1.3 } as const;

const uploadEarth = globe([
	{ t: 0, lat: 26, lon: 458, size: 0.97 },
	{ t: UPLOAD_T.toEurope[1], lat: 33, lon: 374, size: 0.97 },
	{ t: UPLOAD_T.toAsia[0], lat: 33, lon: 374, size: 0.97 },
	{ t: UPLOAD_T.toAsia[1], ...EAST_ASIA },
	{ t: UPLOAD_T.end, ...EAST_ASIA }
]);

const upload: Step = {
	id: 'speed-upload',
	chapter: 'divide',
	topic: 'divide-speed-upload',
	packs: [...PACKS],
	enter: 0.4,
	duration: UPLOAD_T.end,
	hold: 4,
	stops: [UPLOAD_T.first, UPLOAD_T.end],
	cues: [
		{ id: 'speed.upload', from: UPLOAD_T.told, to: UPLOAD_T.latency[0] },
		{ id: 'speed.latency', from: UPLOAD_T.near }
	],
	marks: [
		{ id: 'speed-deu-upload', at: PLACES.deu, from: UPLOAD_T.germany, to: UPLOAD_T.toAsia[0] + 0.6 },
		{ id: 'speed-jpn-latency', at: PLACES.jpn, from: UPLOAD_T.names, to: UPLOAD_T.end + 60 },
		{ id: 'speed-twn-latency', at: PLACES.twn, from: UPLOAD_T.names + 0.35, to: UPLOAD_T.end + 60 }
	],
	subject: EARTH,
	compose(t, frame) {
		const state =
			t < UPLOAD_T.latency[0]
				? turning(MOBILE, UPLOAD, up(t, ...UPLOAD_T.upload), LATENCY)
				: turning(UPLOAD, LATENCY, up(t, ...UPLOAD_T.latency), FIXED);
		return picture(frame, uploadEarth(frame, t), { people: 0, atlas: atlas(MOBILE, state) });
	}
};

// ── 4: the same file in five countries ──────────────────────────────────────

const RACE_T = {
	back: [0.4, 2.4],
	focus: [1.6, 3.4],
	pull: [0, 3.6],
	game: 0.8,
	plates: [2.6, 3.4],
	rise: [2.8, 6.6],
	lines: [2.8, 4.2],
	names: 5.6,
	same: 5.2,
	ready: 8.6,
	/** The shared clock runs evenly until the first file is complete. */
	run: [9.4, 17.8],
	first: 18.2,
	freeze: 19.4,
	/** Then faster, until the last is complete. */
	fast: [20.2, 29.4],
	last: 29.6,
	ideal: 30.2,
	done: 31.4,
	/** Back to the picture between scenes. */
	away: [35.0, 37.2],
	atlasAway: [36.0, 39.0],
	people: [37.0, 39.6],
	home: [35.2, 40.8],
	pay: 36.6,
	end: 41.6
} as const;

/** Seconds of the shared clock at a moment of the step. */
function clockAt(t: number): number {
	if (t < RACE_T.fast[0]) return FIRST * ramp(t, ...RACE_T.run);
	return FIRST + (LAST - FIRST) * smoothstep(RACE_T.fast[0], RACE_T.fast[1], t);
}

/** The moment at which the clock reaches some seconds. */
function momentOf(seconds: number): number {
	if (seconds <= FIRST) return RACE_T.run[0] + (seconds / FIRST) * (RACE_T.run[1] - RACE_T.run[0]);
	let [a, b] = [RACE_T.fast[0] as number, RACE_T.fast[1] as number];
	for (let i = 0; i < 40; i++) {
		const m = (a + b) / 2;
		if (clockAt(m) < seconds) a = m;
		else b = m;
	}
	return b;
}

/** Altitude of the camera above which the Moon takes shape on paper (`actors/moon.ts`). */
const MOON_SHOWS = 6e7;

/**
 * The lens that keeps the Moon out of the picture of the race. Seen from `RACE_VIEW` the Moon stands
 * behind the Earth, a little above it. Where the race is small, on tall windows, the camera stands so
 * far out that the Moon takes shape there, a grey ball among the sentences. A longer lens moves the
 * camera farther still while the plates keep their size, and the Moon moves up, out of the window.
 * `above`: Earth radii in the plane of the plates from the middle of the Earth to the top of the window.
 */
function lensFor(dist: number, above: number): number {
	if (dist - EARTH_RADIUS < MOON_SHOWS) return 1;
	const up = MOON_POSITION.dot(RACE_AXES.up) / EARTH_RADIUS - MOON_RADIUS / EARTH_RADIUS;
	const behind = -MOON_POSITION.dot(RACE_AXES.back) / EARTH_RADIUS;
	// From a camera C radii out, the Moon stands up × C / (C + behind) radii above the middle of the Earth.
	const clear = above + 0.4;
	if (up <= clear || behind <= 0) return 1;
	const camera = (clear * behind) / (up - clear);
	return Math.max(1, (camera * EARTH_RADIUS) / dist);
}

/** The camera that shows the globe and the five plates in the free part of the window. */
function racePose(frame: Frame): Pose {
	const tall = tallOf(frame);
	const box = raceBox(tall);
	// On tall windows the sentences and the clock stand above the plates.
	const beside = roomBeside(frame);
	// On wide ones the longest sentences reach a little into the room beside them.
	const room = tall ? { ...beside, top: Math.max(beside.top, 0.43) } : { ...beside, left: beside.left + 0.025 };
	const [w, h] = [box.right - box.left, box.top - box.bottom];
	// Share of the window's height for one Earth radius in the plane of the plates.
	// A little less than fits: the plates lean towards the camera, so their front edges are larger.
	const k = 0.94 * Math.min(((room.right - room.left) * frame.aspect) / w, (room.bottom - room.top) / h);
	const [cx, cy] = [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
	const shiftY = 0.5 - (room.top + room.bottom) / 2 - cy * k;
	const dist = globeDistance(2 * k);
	const lens = lensFor(dist, (0.5 - shiftY) / k);
	return {
		focus: ORIGIN.clone(),
		dist,
		quat: RACE_AXES.quat.clone(),
		shiftX: (room.left + room.right) / 2 - 0.5 - (cx * k) / frame.aspect,
		shiftY,
		...(lens > 1 ? { lens } : {})
	};
}

function raceCamera(frame: Frame, t: number): Pose {
	if (t < RACE_T.home[0]) return travel(uploadEarth(frame, UPLOAD_T.end), racePose(frame), ramp(t, ...RACE_T.pull));
	const k = ramp(t, ...RACE_T.home);
	return k >= 1 ? clonePose(hub(frame).pose) : travel(racePose(frame), hub(frame).pose, k, [0.3, 0.9]);
}

const lower = (iso3: string) => iso3.toLowerCase();
const FIVE = RACERS.map((r) => r.iso3);

/** Names under the plates: the speed, the share at the first finish, and the time of each. */
const RACE_MARKS: readonly Mark[] = RACERS.flatMap((r, i) => {
	const done = momentOf(r.seconds);
	const first = r.seconds <= FIRST;
	const named = (id: string, from: number, to: number): Mark[] =>
		to > from
			? ([0, 1] as const).map(
					(tall): Mark => ({ id, at: plateMark(i, tall), from, to, side: 'below', on: tall ? 'tall' : 'wide' })
				)
			: [];
	const c = lower(r.iso3);
	return [
		...named(`speed-race-${c}`, RACE_T.names + i * 0.25, RACE_T.first - 0.2),
		...named(`speed-share-${c}`, RACE_T.first - 0.2, first ? RACE_T.away[0] + 0.4 : RACE_T.fast[0] + 0.4),
		...(first ? [] : named(`speed-race-${c}`, RACE_T.fast[0] + 0.4, done)),
		...(first ? [] : named(`speed-time-${c}`, Math.max(done, RACE_T.fast[0] + 0.4), RACE_T.away[0] + 0.4))
	];
});

const race: Step = {
	id: 'speed-race',
	chapter: 'divide',
	topic: 'divide-speed-download',
	packs: [...PACKS, 'divide-downloads'],
	enter: 0.4,
	duration: RACE_T.end,
	hold: 4,
	stops: [RACE_T.ready, RACE_T.freeze, RACE_T.done, RACE_T.end],
	cues: [
		{ id: 'speed.game', from: RACE_T.game, to: RACE_T.first },
		{ id: 'speed.same', from: RACE_T.same, to: RACE_T.first },
		{ id: 'speed.first', from: RACE_T.first, to: RACE_T.last },
		{ id: 'speed.last', from: RACE_T.last, to: RACE_T.away[0] + 1 },
		{ id: 'speed.ideal', from: RACE_T.ideal, to: RACE_T.away[0] + 1 },
		{ id: 'speed.pay', from: RACE_T.pay }
	],
	marks: RACE_MARKS,
	subject: EARTH,
	measures(t) {
		// Once the last file is complete, its sentence gives the time and the clock leaves.
		if (t < RACE_T.run[0] - 0.4 || t >= RACE_T.last) return {};
		return figures({
			label: key('speed.figure.clock'),
			value: clockAt(t) / 60,
			unit: 'minute',
			note: key('speed.figure.clock.note')
		});
	},
	compose(t, frame) {
		// By then everything of the scene has gone and the camera is home.
		if (t >= RACE_T.home[1]) return hub(frame);
		const tall = tallOf(frame);
		const away = down(t, ...RACE_T.away);
		const downloads: Downloads = {
			presence: up(t, ...RACE_T.plates) * away,
			clock: clockAt(t),
			rise: up(t, ...RACE_T.rise) * (t < RACE_T.away[0] ? 1 : 0.35 + 0.65 * away),
			lines: up(t, ...RACE_T.lines) * away,
			tall
		};
		const leaving = t >= RACE_T.away[0];
		const state = turning(LATENCY, FIXED, up(t, ...RACE_T.back));
		return picture(frame, raceCamera(frame, t), {
			people: up(t, ...RACE_T.people),
			downloads,
			atlas: atlas(LATENCY, {
				...state,
				presence: down(t, ...RACE_T.atlasAway),
				highlight: t >= RACE_T.back[0] ? FIVE : undefined,
				focus: 0.85 * up(t, ...RACE_T.focus) * down(t, RACE_T.away[0], RACE_T.away[1] + 0.6),
				// On tall windows the plates need the room of the legend.
				legend: (tall ? down(t, ...RACE_T.focus) : 1) * (leaving ? down(t, RACE_T.away[0], RACE_T.away[0] + 1) : 1)
			})
		});
	}
};

export const SPEED: readonly Step[] = [fixed, mobile, upload, race];

/** For tests: the clock of the race and the moments of its stops. */
export const SPEED_TIMES = { clockAt, momentOf, race: RACE_T, racePose } as const;
