/**
 * Sixth part of the tour: beyond the reach of cables.
 *
 * As in the other parts, a step says when its sentences appear, where the camera is and what
 * state everything is in, all as functions of its own time. The cameras and the moments stand in
 * remote-poses.ts. The numbers beside the picture come from the functions that move it: the race
 * from propagation.ts.
 *
 * Every step begins with the picture and the state that the one before ends with.
 */
import { Vector3 } from 'three';
import type { RemoteAnchorId } from '../engine/actors/remote-anchors';
import { shareOf as onCourse } from '../engine/actors/remote-courses';
import { REGIONS } from '../ocean/regions';
import { CALM, type Globe, type Ocean } from '../ocean/state';
import ice from '../remote/layout/ice.json';
import mountain from '../remote/layout/mountain.json';
import ship from '../remote/layout/ship.json';
import { attitudeOf, bearingOf, type Geo, positionOf, SITES, toFrame } from '../remote/places';
import {
	race,
	RACE,
	raceClock,
	raceDuration,
	raceSeconds,
	roundsIn,
	STEADY_FROM
} from '../remote/propagation';
import { SEAM } from '../remote/seam';
import { type CourseId, type Remote, REMOTE_STILL, remoteSignal, type RemoteSignal } from '../remote/state';
import { CALM_AIR, sunOf, type Surroundings } from '../remote/surroundings';
import { contactAt, REACH, TOWERS } from '../remote/towers';
import { DEG, easeInOut, lerp, loglerp, saturate, smoothstep, surfaceFrame, track } from '../world/math';
import type { Pose } from '../world/pose';
import { REST, type World } from '../world/state';
import type { UiKey } from '../i18n/types';
import type { Figure, Measures } from './figures';
import type { Frame } from './frame';
import type { StepTiming } from './machine';
import { BEATS, CHANGES, FLOWN, FOLLOWED, ORBIT, remotePose, type RemoteStepId } from './remote-poses';
import type { Cue, Mark, SubjectId } from './step';

export type { RemoteStepId } from './remote-poses';

export interface RemoteStep extends StepTiming {
	id: RemoteStepId;
	chapter: 'remote';
	cues: readonly Cue[];
	stops: readonly number[];
	marks: readonly Mark[];
	subject(time: number): SubjectId;
	measures?(time: number): Measures;
	compose(time: number, frame: Frame): RemoteMoment;
}

export interface RemoteMoment {
	pose: Pose;
	world: World;
	remote: Remote;
	air: Surroundings;
	ocean?: Ocean;
}

/** The globe without the traffic and the satellites of the first parts. */
const WORLD: World = { ...REST, activity: 0, satellites: 0 };

const ramp = (t: number, from: number, to: number) => saturate((t - from) / (to - from));
const up = (t: number, from: number, to: number) => smoothstep(from, to, t);
const down = (t: number, from: number, to: number) => 1 - smoothstep(from, to, t);

/** A name in the picture. Where it belongs is known to `remoteAnchor`. */
const name = (
	id: string,
	at: RemoteAnchorId,
	from: number,
	to: number,
	how: Pick<Mark, 'flat' | 'side' | 'on' | 'reach'> = {}
): Mark => ({ id, at: `remote:${at}`, from, to, ...how });
/** A moment long after the end: the name stays in the picture on which a step rests. */
const STAYS = 1e4;

// ── Signals ─────────────────────────────────────────────────────────────────

type Signals = readonly RemoteSignal[];
const NONE = remoteSignal();
const four = (list: Signals): Remote['signals'] => [
	{ ...(list[0] ?? NONE) },
	{ ...(list[1] ?? NONE) },
	{ ...(list[2] ?? NONE) },
	{ ...(list[3] ?? NONE) }
];

/** A way that is in use from one end to the other. */
const whole = (on: CourseId, strength: number): RemoteSignal => ({
	on,
	at: 1,
	glow: strength,
	trail: 0.7 * strength
});

type Clocks = Pick<Remote, 'flown' | 'orbit'>;
const STILL_CLOCKS: Clocks = { flown: 0, orbit: 0 };

/** Places of one course as shares of it: legs and how far along each of them. */
function along(id: CourseId, keys: readonly (readonly [t: number, leg: string, k: number])[]) {
	let way: ((t: number) => number) | undefined;
	return (t: number) =>
		(way ??= track(keys.map(([at, leg, k]) => [at, onCourse(id, leg, k, STILL_CLOCKS)] as const)))(t);
}

/**
 * A signal that has just left an antenna: it comes out of it slowly enough to be seen and is then
 * taken along by the camera. Given as the share of the leg, for a leg of so many metres.
 */
const leaving = (t: number, from: number, to: number, metres: number, far: number) =>
	t <= from ? 0 : loglerp(0.4, far, ramp(t, from, to)) / metres;

// ── Air ─────────────────────────────────────────────────────────────────────

/** Bearing and height of the sun at another place while it stands still over the Pacific. */
function sunAt(
	{ lat, lon }: Geo,
	sun = sunOf(CALM_AIR, new Vector3())
): Pick<Surroundings, 'sunBearing' | 'sunHeight'> {
	const { east, north, up: above } = surfaceFrame(lat, lon, 1);
	return {
		sunBearing: (Math.atan2(sun.dot(east), sun.dot(north)) / DEG + 360) % 360,
		sunHeight: Math.asin(sun.dot(above)) / DEG
	};
}

export const CALM_PLACE: Surroundings = { ...CALM_AIR, natural: 1 };
/** On land nothing may move the ground that the surroundings draw up and down, as waves would. */
export const WEST: Surroundings = {
	...CALM_PLACE,
	lat: SITES.gateway.lat,
	lon: SITES.gateway.lon,
	...sunAt(SITES.gateway),
	land: 1,
	waves: 0,
	clouds: 0.22,
	cirrus: 0.35
};
/** The sun over the first tower that shines on another aircraft exactly as it does on the first one over the sea. */
function sunOver(id: 'overland', flown: number, first: number) {
	const sun = sunOf(CALM_AIR, new Vector3())
		.applyQuaternion(attitudeOf('first', first).quat.clone().invert())
		.applyQuaternion(attitudeOf(id, flown).quat);
	return sunAt(TOWERS[0]!, sun);
}
/**
 * Below the aircraft over land. The sun stands as it does for the aircraft over the sea, so that the
 * light on the skin is the same when the one takes the place of the other.
 */
const INLAND: Surroundings = {
	...WEST,
	lat: TOWERS[0]!.lat,
	lon: TOWERS[0]!.lon,
	...sunOver('overland', FLOWN.towers(CHANGES.towers), FLOWN.towers(0))
};
/** Over the sea beyond that coast, with the sun as high over this aircraft as over the one that takes its place. */
const OFFSHORE: Surroundings = {
	...INLAND,
	clouds: CALM_PLACE.clouds,
	cirrus: CALM_PLACE.cirrus,
	haze: CALM_PLACE.haze,
	...sunOver('overland', FLOWN.relay(CHANGES.relay - 1e-6), FLOWN.relay(CHANGES.relay))
};
export const PEAKS: Surroundings = {
	...CALM_PLACE,
	lat: SITES.home.lat,
	lon: SITES.home.lon,
	sunBearing: mountain.sun.bearing,
	sunHeight: mountain.sun.height,
	land: 1,
	waves: 0,
	snow: 1,
	// The land is seen as it is until it is as small as what the map can show of it.
	natureTo: 110_000,
	// Low clouds have their place over the sea, and here that is far below the valleys.
	clouds: 0,
	cirrus: 0.45,
	haze: 0.4
};
export const POLAR: Surroundings = {
	...CALM_PLACE,
	lat: SITES.station.lat,
	lon: SITES.station.lon,
	// The far snow of the model lies lower than the station, and its edge ends under this plane.
	level: SITES.station.up - 5,
	sunBearing: ice.sun.azimuth,
	sunHeight: ice.sun.elevation,
	land: 1,
	waves: 0,
	snow: 1,
	clouds: 0,
	cirrus: 0.3,
	haze: 0.25
};

/** The sea with the ship on it, where it has come to. */
export function withShip(flown: number, wake: number): Surroundings {
	const at = toFrame('ship', positionOf('ship', flown));
	const { length, middle } = ship.water;
	return {
		...CALM_PLACE,
		wake,
		ship: {
			x: at.x + middle,
			z: at.z,
			course: bearingOf('ship', flown),
			length,
			beam: ship.beam,
			speed: ship.water.speed
		}
	};
}

/**
 * From the surroundings of one place to those of another, at a moment when the camera is so far up
 * that nothing but the map is drawn. Neither of them can be seen then, and nothing has to go away.
 */
const elsewhere = (t: number, at: number, before: Surroundings, after: Surroundings): Surroundings =>
	t < at ? before : after;

// ── Putting a moment together ───────────────────────────────────────────────

type Change = Partial<Omit<Remote, 'signals' | 'flown' | 'orbit'>> & { signals?: Signals };

/** Paper behind the sentences, and none where there is nothing to read for a longer while. */
function marginOf(cues: readonly Cue[], end: number, t: number): number {
	const spans: [from: number, to: number][] = [[-STAYS, 0.3]];
	for (const { from, to = STAYS } of [...cues, { from: end, to: STAYS }]) {
		const before = spans.at(-1)!;
		if (from - before[1] < PAUSE) before[1] = Math.max(before[1], to);
		else spans.push([from - 1, to]);
	}
	return Math.max(...spans.map(([a, b]) => Math.min(up(t, a - 0.1, a + 0.9), down(t, b, b + 1.2))));
}
/** Seconds without a sentence for which the paper does not go away. */
const PAUSE = 4.5;

interface Script extends StepTiming {
	id: RemoteStepId;
	cues: readonly Cue[];
	stops: readonly number[];
	marks?: readonly Mark[];
	subject?: (time: number) => SubjectId;
	measures?: (time: number) => Measures;
	remote(t: number, frame: Frame, clocks: Clocks): Change;
	air?(t: number, clocks: Clocks): Surroundings;
	ocean?(t: number, clocks: Clocks): Ocean | undefined;
}

function step({
	remote,
	air = () => CALM_PLACE,
	ocean,
	marks = [],
	subject = () => 'earth',
	...rest
}: Script): RemoteStep {
	const { id, cues, duration } = rest;
	return {
		...rest,
		chapter: 'remote',
		marks,
		subject,
		compose(time, frame) {
			const t = Math.min(duration, Math.max(0, time));
			const clocks = { flown: FLOWN[id](t), orbit: ORBIT[id](t) };
			const { signals = [], ...change } = remote(t, frame, clocks);
			const sea = ocean?.(t, clocks);
			return {
				pose: remotePose(id, t, frame),
				world: WORLD,
				remote: {
					...REMOTE_STILL,
					margin: marginOf(cues, duration, t),
					...clocks,
					...change,
					signals: four(signals)
				},
				air: air(t, clocks),
				...(sea && { ocean: sea })
			};
		}
	};
}

// ── Numbers ─────────────────────────────────────────────────────────────────

/** Labels that the tables of texts do not have yet. */
const key = (id: string) => id as UiKey;

const milli = (seconds: number) => seconds * 1000;
/** The clock of the race, and how many answers are back on each way. */
function raceFigures(seconds: number): readonly Figure[] {
	const { elapsed } = race(raceClock(seconds));
	const over = raceClock(seconds) >= raceDuration();
	const answers = (id: 'low' | 'high'): Figure => ({
		label: key(`figure.race.${id}`),
		// The clock stops exactly with the answer over the high orbit.
		value: over && id === 'high' ? 1 : roundsIn(RACE[id], elapsed),
		unit: 'count'
	});
	return [
		{
			label: key('figure.race'),
			value: Math.round(milli(elapsed)),
			unit: 'millisecond',
			...(seconds >= STEADY_FROM && { note: key('figure.race.slow') })
		},
		answers('low'),
		answers('high')
	];
}

// ── The steps ───────────────────────────────────────────────────────────────

const CUTAWAY = 0.4;
const ON_SHOW = 0.55;

/** The signal on board: from the phone to the skin below the antenna, then up into the antenna. */
const board = (() => {
	const b = BEATS.onboard;
	return along('cabin', [
		[b.access[0] - 0.9, 'air', 0],
		[b.access[0] + 0.3, 'air', 1],
		[b.access[1], 'access-point', 1],
		[b.server[0], 'lan-access-point', 1],
		[b.server[1], 'network-server', 1],
		[b.modem[0], 'lan-server-modem', 1],
		[b.modem[1], 'modem', 1],
		[b.crown - 0.6, 'coax-transmit', 1]
	]);
})();
const climb = along('cabin', [
	[BEATS.radome.climb[0], 'coax-transmit', 1],
	[BEATS.radome.climb[0] + 1.4, 'antenna-cables', 1],
	[BEATS.radome.climb[1] - 1.4, 'turning-frame', 1],
	[BEATS.radome.climb[1], 'antenna-panel', 1]
]);
/** The answer on board, backwards from the antenna to the phone. */
const answered = (from: number, to: number) => {
	const way = along('cabin', [
		[0, 'antenna-panel', 1],
		[0.3, 'coax-transmit', 1],
		[0.62, 'modem', 0.5],
		[0.82, 'access-point', 0.5],
		[1, 'air', 0]
	]);
	return (t: number) => way(ramp(t, from, to));
};

/** One light after the other, for a connection that is in use. */
const pulses = (t: number, from: number, period: number): Pick<RemoteSignal, 'at' | 'glow'> => {
	const k = t < from ? 0 : ((t - from) / period) % 1;
	return { at: k, glow: t < from ? 0 : Math.min(1, 6 * k, 6 * (1 - k)) };
};

const ATLAS: Globe = {
	...CALM.globe,
	atlas: 1,
	line: 1,
	regions: REGIONS.length,
	emphasis: 0,
	quiet: SEAM.quiet
};

const aloft = step({
	id: 'aloft',
	enter: 1,
	duration: BEATS.aloft.end,
	hold: 1.2,
	cues: [
		{ id: 'aloft.crossing', from: 3.4, to: 7.6 },
		{ id: 'aloft.height', from: 11, to: 15.4 },
		{ id: 'aloft.online', from: 17.4 }
	],
	stops: [7.5, 15.3, BEATS.aloft.end],
	// It is a small cross for a long while, and the sentence speaks of it.
	marks: [name('your-aircraft', 'first', 3.2, 8.4)],
	remote: (t) => ({ first: up(t, 1.4, 3) }),
	air: (t) => ({ ...CALM_PLACE, natural: up(t, 0.4, 2) }),
	ocean(t, { flown }) {
		// The cables step back as the sea comes closer.
		if (t > BEATS.aloft.fly[1] + 2) return undefined;
		return {
			...CALM,
			aircraft: 1,
			flown,
			globe: {
				...ATLAS,
				atlas: down(t, 3.6, 7),
				quiet: lerp(SEAM.quiet, 1, up(t, 0.8, 4))
			}
		};
	}
});

const onboard = step({
	id: 'onboard',
	enter: 0.8,
	duration: BEATS.onboard.end,
	hold: 1,
	cues: [
		{ id: 'onboard.starts', from: 2.2, to: 8.8 },
		{ id: 'onboard.wifi', from: 5.4, to: 8.8 }
	],
	stops: [6.9, 13.7, 17.7, 19.2, BEATS.onboard.end],
	marks: [
		name('access-point', 'cabin:access-point', BEATS.onboard.access[0] - 0.4, BEATS.onboard.access[1] + 0.4),
		name('server', 'cabin:network-server', BEATS.onboard.server[0] - 0.4, BEATS.onboard.server[1] + 0.7),
		name('modem', 'cabin:modem', BEATS.onboard.modem[0] - 0.3, BEATS.onboard.modem[1] + 1)
	],
	remote(t) {
		const { open, message, access, crown, close } = BEATS.onboard;
		return {
			first: 1,
			shell: SHELL(t) * down(t, ...close),
			message: ASKED(t - message),
			quiet: CUTAWAY * up(t, open[0], open[1]),
			equipment: Math.min(up(t, access[0] - 1, access[0] + 0.4), down(t, crown - 1.4, crown + 0.4)),
			signals: [
				{
					on: 'cabin',
					at: board(t),
					glow: up(t, message, message + 0.5),
					trail: 0.7 * up(t, message, message + 0.5)
				}
			]
		};
	}
});
/** A message on the screen of the phone, seconds after it is sent: it appears, and then it waits. */
const ASKED = (t: number) => up(t, 0, 0.5) + up(t, 1, 1.5);
const WAITING = 2;
const ANSWERED = 3;
/** The wall is gone before the camera goes out through it. */
const SHELL = track([
	[BEATS.onboard.open[0], 0],
	[BEATS.onboard.leave - 0.5, 0.64],
	[BEATS.onboard.open[1], 1]
]);
const ABOARD = board(BEATS.onboard.end);

/** Both that turn on the right of the pile, what stands still on the left. The order is that of the pile. */
const PARTS: readonly (readonly [string, RemoteAnchorId, NonNullable<Mark['side']>])[] = [
	['radome', 'steered:radome', 'left'],
	['panel', 'steered:panel', 'right'],
	['turning-frame', 'steered:turning-frame', 'right'],
	['coaxial-cables', 'steered:coaxial-cables', 'left']
];
/** Seconds on the clock of the panel at which one looks at its face from three quarters; it then turns towards us. */
export const FACING = 9.5;
const TURNED = FACING + clockOf(99, BEATS.radome.climb[1] - 0.4, BEATS.radome.end - 0.2);

const radome = step({
	id: 'radome',
	enter: 0.8,
	duration: BEATS.radome.end,
	hold: 2,
	cues: [{ id: 'radome.antenna', from: 0.6, to: 7.4 }],
	stops: [7.3, 11.3, 17.2, BEATS.radome.end],
	marks: PARTS.map(([id, at, side], i) =>
		name(id, at, 7.4 + 0.4 * i, i === 1 ? BEATS.radome.end : BEATS.radome.climb[0] + 0.4, { side })
	),
	remote(t) {
		const { open, climb: rise } = BEATS.radome;
		return {
			first: 1,
			message: WAITING,
			quiet: lerp(CUTAWAY, ON_SHOW, up(t, open[0], open[1])),
			radome: easeInOut(ramp(t, ...open)),
			// It stands still while its parts have names, and follows its satellite afterwards.
			sweep: FACING + clockOf(t, rise[1] - 0.4, BEATS.radome.end - 0.2),
			signals: [{ on: 'cabin', at: t < rise[0] ? ABOARD : climb(t), glow: 1, trail: 0.7 }]
		};
	}
});

/** The last moment at which a tower is in reach. */
const LOST = (() => {
	let t: number = BEATS.towers.fast[0];
	while (contactAt(FLOWN.towers(t)).tower >= 0) t += 0.02;
	return t;
})();

const towers = step({
	id: 'towers',
	enter: 0.8,
	duration: BEATS.towers.end,
	hold: 2,
	cues: [
		{ id: 'towers.some', from: 2.2, to: 8 },
		{ id: 'towers.phone', from: 8.8, to: 13.4 },
		{ id: 'towers.ocean', from: LOST + 2.2, to: undefined }
	],
	stops: [5.1, 12.3, 17, BEATS.towers.end],
	marks: [
		name('belly-antenna', 'cabin:antenna-ground', 4.2, 6.2),
		name('air-mast', 'mast:0', 8.9, 12.5, { side: 'left' }),
		name('phone-mast', 'phone-mast:0', 9.3, 12.5),
		name('tower', 'tower:0', 15.4, 19.4),
		name('aircraft', 'overland', 15.4, STAYS),
		name('last-tower', 'tower:2', 19.6, STAYS)
	],
	measures: (t) => {
		const { up: rise, alone } = BEATS.towers;
		if (t < rise[1] - 0.6 || t > alone[0] + 2) return {};
		return {
			figures: [
				{
					label: key('figure.reach'),
					value: REACH / 1000,
					unit: 'kilometer',
					note: key('figure.reach.note')
				}
			]
		};
	},
	remote(t, _, { flown }) {
		const { close, belly, down: fall, up: rise, fast, alone } = BEATS.towers;
		const left = t < CHANGES.towers;
		const beats = pulses(t, belly - 0.6, 1.25);
		const linked = up(t, belly - 0.8, belly + 0.2);
		const there = contactAt(flown).tower >= 0 ? 1 : 0;
		return {
			first: left ? 1 : 0,
			overland: left ? 0 : 1,
			message: WAITING,
			towers: left ? 0 : 1,
			radome: down(t, ...close),
			sweep: TURNED,
			quiet: ON_SHOW * down(t, 0.4, 2.4),
			fans: Math.min(up(t, fall[1] - 1, fall[1] + 0.6), down(t, rise[0], rise[0] + 1)),
			reach: Math.min(up(t, rise[1] - 2.2, rise[1] - 0.2), lerp(1, 0.6, up(t, ...alone))),
			signals: left
				? [{ on: 'cabin', at: climb(99), glow: down(t, 0, 0.9), trail: 0.7 * down(t, 0, 0.9) }]
				: [
						{
							on: 'tower',
							at: beats.at,
							glow: beats.glow * linked * there * down(t, fast[0], fast[0] + 1),
							trail: 0
						}
					]
		};
	},
	air: (t) => elsewhere(t, CHANGES.towers, CALM_PLACE, elsewhere(t, 17, INLAND, OFFSHORE))
});

/** Metres between the first aircraft and its satellite, and from there to the ground. */
const UP_LEG = RACE.high.legs[0]!.length;
const DOWN_LEG = RACE.high.legs[1]!.length;
/** How far the signal has left the satellite behind when the relay step ends. */
const LEFT_SATELLITE = 2.2e5;

const relay = step({
	id: 'relay',
	enter: 0.8,
	duration: BEATS.relay.end,
	hold: 1.2,
	cues: [
		{ id: 'relay.up', from: 5.8, to: 10.4 },
		{ id: 'relay.relays', from: 21.4 }
	],
	stops: [10.3, 20, BEATS.relay.end],
	marks: [
		name('aircraft', 'overland', -1, 2.4),
		name('last-tower', 'tower:2', -1, 0.8),
		name('satellite', 'satellite:high', 21.6, 25, { side: 'right' }),
		// The sentence speaks of it, and far below it is in the picture.
		name('ground-station', 'gateway:dish', BEATS.relay.end - 1.8, STAYS)
	],
	remote(t, frame, clocks) {
		const { signal, follow, through, end } = BEATS.relay;
		const back = t >= CHANGES.relay;
		const on = (leg: string, k: number) => onCourse('first', leg, k, clocks);
		const at = !back
			? 0
			: t < follow[1]
				? on('up', Math.max(leaving(t, signal, follow[0] + 1.2, UP_LEG, 60), FOLLOWED.relay(t, frame)))
				: t < through[1]
					? on('relay', ramp(t, follow[1], through[1]))
					: on('down', leaving(t, through[1], end - 0.3, DOWN_LEG, LEFT_SATELLITE));
		return {
			first: back ? 1 : 0,
			overland: back ? 0 : 1,
			message: WAITING,
			towers: down(t, 0.6, 1.8),
			reach: 0.6 * down(t, 0.2, 1.4),
			high: up(t, follow[0], follow[0] + 1.4),
			gateway: up(t, follow[1], follow[1] + 1.4),
			signals: back
				? [
						{
							on: 'first',
							at,
							glow: up(t, signal - 0.1, signal + 0.4),
							trail: 0.7 * up(t, signal - 0.3, signal)
						}
					]
				: []
		};
	},
	air: (t) => elsewhere(t, CHANGES.relay, OFFSHORE, CALM_PLACE)
});

/** Moments in the gateway step at which the surroundings belong to another place. */
const GATEWAY_AIR = { west: 3.6, sea: 16.4 } as const;

const homeward = answered(BEATS.gateway.device[1] - 1.6, BEATS.gateway.delivered);
const overLand = along('land', [
	[BEATS.gateway.site[0], 'dish', 0],
	[BEATS.gateway.site[1] - 0.6, 'dish', 1],
	[BEATS.gateway.land[0] - 0.2, 'site', 1],
	[BEATS.gateway.land[1], 'fibre', 1]
]);

/** The stations of the whole connection, and where a light that goes along it comes to each of them. */
const CHAIN = [
	['your-aircraft', 'first', 0],
	['satellite', 'satellite:high', 0.4],
	['ground-station', 'gateway:dish', 0.8],
	['server', 'server', 0.96]
] as const;
/** On a tall screen the aircraft stands so close to the others that its name needs the room at its side. */
const inChain = (id: (typeof CHAIN)[number][0], at: (typeof CHAIN)[number][1], from: number, to: number) =>
	id === 'your-aircraft'
		? [name(id, at, from, to, { on: 'wide' }), name(id, at, from, to, { on: 'tall', side: 'left' })]
		: [name(id, at, from, to)];
const alongChain = (k: number): RemoteSignal => {
	const onLand = k > 0.8;
	const [from, to] = onLand ? [0.8, 1] : [0, 0.8];
	const glow = Math.min(1, 12 * (k - from), 12 * (to - k));
	return { on: onLand ? 'land' : 'first', at: (k - from) / (to - from), glow, trail: 0 };
};

const gateway = step({
	id: 'gateway',
	enter: 0.8,
	duration: BEATS.gateway.end,
	hold: 2,
	cues: [{ id: 'gateway.same', from: 9.2, to: 16.4 }],
	stops: [10, 15.1, 22.8, BEATS.gateway.end],
	marks: [
		name('ground-station', 'gateway:dish', -1, 2.6),
		name('ground-station', 'gateway:dish', 8.4, 11.2, { side: 'right' }),
		name('server', 'server', 13.4, 15.5),
		...CHAIN.flatMap(([id, at, share]) => inChain(id, at, lerp(...BEATS.gateway.again, share) - 0.2, STAYS))
	],
	remote(t, frame, clocks) {
		const { fly: way, land, answer, device, delivered, out, again: run } = BEATS.gateway;
		const k = Math.max(LEFT_SATELLITE / DOWN_LEG, FOLLOWED.gateway(t, frame));
		// The answer takes the same way back, over land, over the satellite, and through the aircraft.
		const overSky = answer[0] + 1.4;
		const onBoard = device[1] - 1.6;
		// At the end the whole connection is there once more.
		const again = up(t, out[0] + 1.6, out[1] - 0.8);
		const back: RemoteSignal =
			t < answer[0]
				? NONE
				: t > out[1] - 0.6
					? alongChain(ramp(t, ...run))
					: t < overSky
						? {
								on: 'land',
								at: 1 - easeInOut(ramp(t, answer[0], overSky)),
								glow: Math.min(up(t, answer[0], answer[0] + 0.3), down(t, overSky - 0.3, overSky)),
								trail: 0
							}
						: t < onBoard
							? {
									on: 'first',
									at: 1 - ramp(t, overSky, onBoard),
									glow: Math.min(up(t, overSky, overSky + 0.3), down(t, onBoard - 0.3, onBoard)),
									trail: 0
								}
							: {
									on: 'cabin',
									at: homeward(t),
									glow: Math.min(up(t, onBoard, onBoard + 0.3), down(t, out[0] + 1, out[0] + 2)),
									trail: 0
								};
		return {
			first: 1,
			high: 1,
			gateway: 1,
			shell: up(t, 12, 13),
			message: WAITING + up(t, delivered, delivered + 0.5),
			quiet: CUTAWAY * up(t, 17.5, 20),
			signals: [
				{
					on: 'first',
					at: onCourse('first', 'down', k, clocks),
					glow: Math.max(down(t, way[1], way[1] + 0.8), again),
					// It would lead out of the map of the land, behind the sentence.
					trail: 0.7 * Math.max(down(t, land[0], land[0] + 1.4), up(t, device[0] + 0.8, device[0] + 1.6))
				},
				{
					on: 'land',
					at: overLand(t),
					glow: Math.max(Math.min(up(t, way[1], way[1] + 0.4), down(t, answer[0], answer[0] + 0.6)), again),
					trail: 0.7
				},
				back,
				whole('cabin', up(t, onBoard, delivered))
			]
		};
	},
	air: (t) =>
		t < (GATEWAY_AIR.west + GATEWAY_AIR.sea) / 2
			? elsewhere(t, GATEWAY_AIR.west, CALM_PLACE, WEST)
			: elsewhere(t, GATEWAY_AIR.sea, WEST, CALM_PLACE)
});

/** Seconds since both requests have set out, on screen and on the clock of the race; below 0 they have not. */
const racedFor = (t: number) => Math.min(raceSeconds(), t - BEATS.distance.race);
const RACE_OVER = BEATS.distance.race + raceSeconds();
/** The camera is with the passenger when the answer comes on board. */
const BACK = [BEATS.distance.dive[1] - 1.6, BEATS.distance.dive[1]] as const;
const lastMile = answered(...BACK);

const distance = step({
	id: 'distance',
	enter: 0.8,
	duration: BEATS.distance.end,
	hold: 1.6,
	cues: [
		{ id: 'distance.stream', from: 0.8, to: 7.8 },
		{ id: 'distance.message', from: 3, to: 7.8 },
		{ id: 'distance.why', from: 6, to: 7.8 },
		{ id: 'distance.low', from: 8.4, to: 18.2 },
		{ id: 'distance.high', from: 13.4, to: 18.2 },
		{ id: 'distance.matters', from: 19.4, to: 24.6 },
		{ id: 'distance.latency', from: 25.6 }
	],
	// The race as it ends: both orbits, and the first answer over the high one.
	// The race is over and its last answer is in, and nothing fades any more.
	stops: [7.7, 12.4, 18.1, 24.5, RACE_OVER + 1.05, BEATS.distance.end],
	marks: [
		...CHAIN.flatMap(([id, at]) => inChain(id, at, -1, 0.6)),
		name('movie', 'second', 4.2, 12.8),
		name('message', 'first', 4.6, BEATS.distance.dive[0]),
		name('height-low', 'height:low', BEATS.distance.orbits + 0.4, 12.6, { side: 'right' }),
		name('height-high', 'height:high', 16.4, 21)
	],
	measures(t) {
		// They stand at nothing for a moment before both signals leave.
		const on = t >= BEATS.distance.orbits + 0.2 && t < RACE_OVER + 1.2;
		return on ? { figures: raceFigures(Math.max(0, racedFor(t))) } : {};
	},
	remote(t) {
		const { near, orbits, out, race: start, dive, end } = BEATS.distance;
		const gone = down(t, 0.2, 1.8);
		const home = down(t, dive[0] + 0.4, dive[0] + 2);
		const high = up(t, 2.6, near[1]);
		const before = down(t, start - 0.9, start - 0.2);
		// The way of the answer leads the camera back to the aircraft.
		const led = whole(
			'first',
			Math.min(up(t, RACE_OVER, RACE_OVER + 0.5), down(t, dive[1] - 1.6, dive[1] - 0.8))
		);
		return {
			first: 1,
			second: up(t, 0.4, 1.6),
			high: 1,
			low: up(t, 1.2, 2.4),
			gateway: 1,
			shell: 1,
			// The answer of before is read and gone; the next question waits as long as the race takes.
			message:
				ANSWERED * down(t, 2.4, 4) + ASKED(t - start) + up(t, BACK[1], Math.min(BACK[1] + 0.5, end - 0.5)),
			satellites: Math.min(up(t, near[0] + 1.6, near[1]), home),
			gateways: Math.min(up(t, near[0] + 1.6, near[1]), home),
			orbits:
				(up(t, orbits, orbits + 1.2) + up(t, out[0] + 0.6, out[1] - 0.6)) * down(t, RACE_OVER, RACE_OVER + 1),
			racing: Math.min(up(t, start - 0.6, start - 0.1), down(t, RACE_OVER, RACE_OVER + 0.45)),
			race: t < start ? t - start : raceClock(racedFor(t)),
			quiet: lerp(CUTAWAY, 0, up(t, 1, out[0])) + CUTAWAY * up(t, dive[0] + 1, dive[1]),
			signals:
				t >= BACK[0]
					? [
							{ on: 'cabin', at: lastMile(t), glow: up(t, BACK[0], BACK[0] + 0.3), trail: 0 },
							NONE,
							led,
							whole('cabin', up(t, BACK[0], BACK[1]))
						]
					: [
							whole('first', t < 2.6 ? lerp(gone, 0, up(t, 2, 2.6)) : high * before),
							t < 2 ? whole('land', gone) : whole('second', Math.min(up(t, 2.2, near[1]), before)),
							led,
							whole('cabin', gone)
						]
		};
	}
});

/** Seconds of a movement that begins and ends gently. */
function clockOf(t: number, from: number, to: number): number {
	const soft = 0.6;
	const s = Math.min(Math.max(0, t - from), to - from);
	const begun = s < soft ? (s * s) / (2 * soft) : s - soft / 2;
	const left = to - from - s;
	return left < soft ? begun - (soft - left) ** 2 / (2 * soft) : begun;
}

/** Metres from the antenna of the ship to its satellite are the same within a few kilometres. */
const adrift = step({
	id: 'adrift',
	enter: 0.8,
	duration: BEATS.adrift.end,
	hold: 1.4,
	cues: [
		{ id: 'adrift.plane', from: 1.6, to: 7.4 },
		{ id: 'adrift.nowhere', from: 8.2, to: 14.2 },
		{ id: 'adrift.coast', from: 17.8, to: 23.6 },
		{ id: 'adrift.connected', from: 26.4 }
	],
	stops: [4.4, 12.9, 20.8, BEATS.adrift.end],
	marks: [name('ship-terminal', 'ship:terminal', 23.8, 26.4)],
	remote(t, _, clocks) {
		const { out, close, sink, signal, terminal, lift, end } = BEATS.adrift;
		const gone = down(t, 0, 1);
		return {
			// The clock of the race stays where the step before has left it.
			race: raceClock(raceSeconds()),
			first: down(t, sink[1] - 1.4, sink[1] - 0.2),
			second: gone,
			low: gone,
			high: gone,
			gateway: gone,
			shell: down(t, ...close),
			message: ANSWERED * down(t, ...close),
			quiet: CUTAWAY * down(t, 0.6, out[1]),
			radome: easeInOut(ramp(t, ...lift)),
			ship: up(t, 2, 4),
			signals: [
				// The answer that has just come to the phone goes with the cabin.
				{ on: 'cabin', at: lastMile(BEATS.distance.end), glow: down(t, ...close), trail: 0 },
				NONE,
				{
					on: 'ship',
					at:
						t < signal
							? shipWay(t)
							: onCourse('ship', 'up', leaving(t, signal, end - 0.3, UP_LEG, 90), clocks),
					glow: up(t, terminal - 1.6, terminal - 1),
					trail: 0.7 * up(t, terminal - 1.6, terminal - 1)
				},
				whole('cabin', down(t, ...close))
			]
		};
	},
	air: (t, { flown }) => withShip(flown, up(t, 2, 4))
});
/** From the common room through the bridge to the antenna. */
const shipWay = along('ship', [
	[BEATS.adrift.terminal - 2, 'room', 0],
	[BEATS.adrift.terminal - 0.6, 'terminal', 0],
	[BEATS.adrift.signal, 'terminal', 1]
]);

/** The surroundings change while the satellite is behind the camera and the mountains still a map. */
const MOUNTAIN_AIR = 9.4;

const mountains = step({
	id: 'mountains',
	enter: 0.8,
	duration: BEATS.mountains.end,
	hold: 1.6,
	cues: [
		{ id: 'mountains.fiber', from: 14.4, to: 21 },
		{ id: 'mountains.towers', from: 16.4, to: 21 },
		{ id: 'mountains.sky', from: 18.4, to: 23 }
	],
	stops: [6.3, 17.8, 20.8, BEATS.mountains.end],
	marks: [
		name('satellite', 'satellite:high', 4.4, 7),
		name('home', 'home', 9.6, 13),
		name('home-terminal', 'home:terminal', 19.8, 21.6),
		name('router', 'home:router', 24.6, STAYS)
	],
	remote(t, frame, clocks) {
		const { rise, down: fall, terminal, house, inside, end } = BEATS.mountains;
		const left = onCourse('ship', 'up', Math.max(90 / UP_LEG, FOLLOWED.mountains(t, frame)), clocks);
		// The signal of the ship goes on from the satellite down to its own ground station.
		const ahead =
			t < rise[1] ? left : onCourse('ship', 'down', easeInOut(ramp(t, rise[1], fall[0] + 2.4)), clocks);
		// That of the cabin comes down from a satellite of its own, with the camera.
		const fallen = easeInOut(ramp(t, fall[0] + 1.6, fall[1] - 0.6));
		const high = onCourse('home', 'up', 1, clocks);
		const lit = up(t, terminal - 2.2, terminal - 1.4);
		const beats = pulses(t, terminal - 2, 1.6);
		const last = down(t, end - 0.9, end - 0.2);
		return {
			ship: down(t, 3, 4.4),
			high: Math.min(up(t, rise[0] + 1, rise[0] + 2), down(t, fall[0] + 2.4, fall[0] + 3.4)),
			// How near one has to be to see more than the pictures of the land, the model knows itself.
			home: up(t, fall[1] - 2, fall[1] - 1.5),
			house: easeInOut(ramp(t, ...house)),
			satellites: Math.min(up(t, fall[0] + 1.2, fall[0] + 2.2), down(t, fall[1], fall[1] + 1)),
			marks: Math.min(up(t, fall[0] + 2.6, fall[0] + 3.4), down(t, fall[1] - 0.8, fall[1])),
			// What was opened on the ship stays open until the ship is out of sight.
			radome: down(t, 4.4, 5),
			signals: [
				t < fall[1] - 1
					? {
							on: 'ship',
							at: ahead,
							glow: down(t, fall[0] + 1.6, fall[0] + 2.6),
							trail: 0.7 * down(t, fall[0] + 1.8, fall[0] + 3)
						}
					: whole('home', lit),
				t < terminal - 2.4
					? {
							on: 'home',
							at: high * (1 - fallen),
							from: high,
							glow: Math.min(up(t, fall[0] + 1.4, fall[0] + 2.2), down(t, fall[1], fall[1] + 1)),
							trail: 0.7 * Math.min(up(t, fall[0] + 1.4, fall[0] + 2.2), down(t, fall[1], fall[1] + 1))
						}
					: { on: 'home', at: skyward(beats.at), glow: beats.glow * last, trail: 0 },
				{
					on: 'house',
					at: ramp(t, house[0] + 0.6, inside),
					glow: up(t, house[0] + 0.4, house[0] + 0.9),
					trail: 0.7 * up(t, house[0] + 0.4, house[0] + 0.9)
				}
			]
		};
	},
	air: (t, { flown }) => elsewhere(t, MOUNTAIN_AIR, withShip(flown, down(t, 2, 4)), PEAKS)
});
/** Near the antenna a light on its way to a satellite is only seen if it leaves it slowly. */
const skyward = (k: number) => (k <= 0 ? 0 : loglerp(2e-7, 1, k));

const ICE_AIR = 5.4;
const iceStep = step({
	id: 'ice',
	enter: 0.8,
	duration: BEATS.ice.end,
	hold: 2.4,
	cues: [{ id: 'ice.even', from: 10.4 }],
	stops: [11, BEATS.ice.end],
	marks: [
		name('station', 'station', 6.2, 9.6),
		name('station-terminal', 'station:flat', BEATS.ice.antenna, STAYS)
	],
	remote(t) {
		const { antenna } = BEATS.ice;
		const gone = down(t, 0.4, 2);
		const lit = up(t, antenna - 1.4, antenna - 0.2);
		const beats = pulses(t, antenna - 1, 1.7);
		const last = down(t, BEATS.ice.end - 0.9, BEATS.ice.end - 0.2);
		return {
			// By then only the pictures of the land are seen, and half a second later only the map.
			home: down(t, 4.2, 4.7),
			// While it is still tiny: it is all there is to see on the white plain.
			station: up(t, 5.6, 6.2),
			// The mark shows where it is until the model is large enough.
			marks: Math.min(up(t, 5.4, 6.2), down(t, 8.8, 9.3)),
			house: down(t, 1, 3),
			signals:
				t < ICE_AIR
					? [whole('home', gone), NONE, { on: 'house', at: 1, glow: gone, trail: 0.7 * gone }]
					: [
							whole('station', lit),
							{ on: 'station', at: skyward(beats.at), glow: beats.glow * last, trail: 0 }
						]
		};
	},
	air: (t) => elsewhere(t, ICE_AIR, PEAKS, POLAR)
});

const together = step({
	id: 'together',
	enter: 0.8,
	duration: BEATS.together.end,
	hold: 4,
	cues: [
		{ id: 'together.oceans', from: BEATS.together.cables },
		{ id: 'together.clouds', from: 12 },
		{ id: 'together.reach', from: 15 }
	],
	stops: [11.9, 14.9, BEATS.together.end],
	marks: [
		name('station', 'station', 3.8, STAYS),
		name('home', 'home', 6, STAYS),
		name('aircraft', 'first', 6.4, STAYS),
		name('ship', 'ship', 6.8, STAYS),
		name('satellite', 'satellite:high', BEATS.together.satellites, STAYS)
	],
	remote(t) {
		const { links, satellites, gateways, fibre, cables } = BEATS.together;
		// The way up stays until the station is too small to be seen.
		const gone = down(t, 2.4, 3.9);
		return {
			station: down(t, 4.6, 5.2),
			marks: up(t, 3.6, 4.2),
			links: up(t, links, links + 2),
			satellites: up(t, satellites, satellites + 1.6),
			gateways: up(t, gateways, gateways + 1.6),
			fibre: up(t, fibre, fibre + 2.4),
			cables: up(t, cables, cables + 2.6),
			signals: [whole('station', gone)]
		};
	},
	air: (t) => ({ ...POLAR, natural: down(t, 4.7, 5.9) }),
	ocean: (t) => ({ ...CALM, globe: withCables(up(t, BEATS.together.cables, BEATS.together.cables + 2.6)) })
});
/** The submarine cables of the part before, behind everything else. */
const withCables = (atlas: number): Globe => ({ ...ATLAS, atlas, quiet: SEAM.quiet });

/** How many times faster than life the satellites go at a moment. */
const lapseAt = (t: number) =>
	Math.round(Math.max(1, (ORBIT.lookup(t + 0.05) - ORBIT.lookup(t - 0.05)) / 0.1));

const lookup = step({
	id: 'lookup',
	enter: 0.8,
	duration: BEATS.lookup.end,
	hold: 5,
	cues: [
		{ id: 'lookup.aircraft', from: 4.8, to: 15.2 },
		{ id: 'lookup.satellite', from: 8.4, to: 15.2 },
		{ id: 'lookup.many', from: 23 }
	],
	// Before and after the aircraft goes over to another satellite.
	// Before and after another satellite takes over, both with the sentence about it.
	stops: [9.8, 15, BEATS.lookup.end],
	marks: [
		name('aircraft', 'second', 5, 15.4),
		name('satellite', 'satellite:second', 6, 15.4, { on: 'wide' }),
		// On a tall screen the numbers stand above it.
		name('satellite', 'satellite:second', 6, 15.4, { on: 'tall', side: 'right' })
	],
	measures: (t) =>
		// As long as the time of the satellites runs evenly.
		t >= BEATS.lookup.scene[1] && t < BEATS.lookup.follow[0]
			? {
					figures: [
						{
							label: key('figure.race'),
							value: Math.floor(ORBIT.lookup(t) - ORBIT.lookup(BEATS.lookup.scene[1])),
							unit: 'second',
							note: key('figure.lapse.note')
						}
					]
				}
			: {},
	remote(t) {
		const { scene, swarm, follow } = BEATS.lookup;
		const gone = down(t, 0.2, 2.4);
		const after = down(t, follow[0] + 1.6, follow[0] + 4.6);
		return {
			second: Math.min(up(t, 1.6, 3.4), after),
			marks: gone,
			links: after,
			// Each of them is one of the many as soon as these are there.
			satellites: 1 - up(t, ...swarm),
			gateways: after,
			fibre: gone,
			cables: gone,
			swarm: up(t, ...swarm),
			lapse: t >= scene[1] ? lapseAt(t) : 1
		};
	},
	air: () => CALM_AIR,
	ocean: (t) => ({ ...CALM, globe: withCables(down(t, 0.2, 3)) })
});

export const REMOTE: readonly RemoteStep[] = [
	aloft,
	onboard,
	radome,
	towers,
	relay,
	gateway,
	distance,
	adrift,
	mountains,
	iceStep,
	together,
	lookup
];

/** Section of the panel and models of every step, for sequence.ts. */
export type RemotePack = 'aircraft' | 'aircabin' | 'antennas' | 'space' | 'ship' | 'mountain' | 'ice';
export const ABOUT_REMOTE: Record<
	RemoteStepId,
	{ topic: string; models: readonly RemotePack[]; cables?: true }
> = {
	aloft: { topic: 'remote-aloft', models: ['aircraft'], cables: true },
	onboard: { topic: 'remote-onboard', models: ['aircraft', 'aircabin'] },
	radome: { topic: 'remote-radome', models: ['aircraft', 'aircabin', 'antennas'] },
	towers: { topic: 'remote-towers', models: ['aircraft', 'antennas'] },
	relay: { topic: 'remote-relay', models: ['aircraft', 'antennas', 'space'] },
	gateway: { topic: 'remote-gateway', models: ['aircraft', 'aircabin', 'space'] },
	distance: { topic: 'remote-delay', models: ['aircraft', 'aircabin', 'space'] },
	adrift: { topic: 'remote-adrift', models: ['aircraft', 'aircabin', 'ship'] },
	mountains: { topic: 'remote-mountains', models: ['ship', 'space', 'mountain'] },
	ice: { topic: 'remote-ice', models: ['mountain', 'ice'] },
	together: { topic: 'remote-together', models: ['ice', 'space'], cables: true },
	lookup: { topic: 'remote-lookup', models: ['aircraft', 'space'], cables: true }
};
