/**
 * Sixth part of the tour: beyond the reach of cables.
 *
 * As in the other parts, a step says when its sentences appear, where the camera is and what
 * state everything is in, all as functions of its own time. The cameras and the moments stand in
 * remote-poses.ts. The numbers beside the picture come from the functions that move it: the race
 * from propagation.ts, the shares of the passengers from sharing.ts.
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
import { LOW_ORBIT } from '../remote/orbits';
import { bearingOf, type Geo, HIGH, positionOf, SITES, toFrame } from '../remote/places';
import { race, RACE, raceDuration } from '../remote/propagation';
import { SEAM } from '../remote/seam';
import { activeAt, CAPACITY, DEMONSTRATION, shareOf } from '../remote/sharing';
import { type CourseId, type Remote, REMOTE_STILL, remoteSignal, type RemoteSignal } from '../remote/state';
import { CALM_AIR, sunOf, type Surroundings } from '../remote/surroundings';
import { contactAt } from '../remote/towers';
import { DEG, easeInOut, lerp, loglerp, saturate, smoothstep, surfaceFrame, track } from '../world/math';
import type { Pose } from '../world/pose';
import { REST, type World } from '../world/state';
import type { UiKey } from '../i18n/types';
import type { Figure, Measures } from './figures';
import type { Frame } from './frame';
import type { StepTiming } from './machine';
import {
	BEATS,
	CHANGES,
	FLOWN,
	FOLLOWED,
	LEFT_BEHIND,
	ORBIT,
	remotePose,
	type RemoteStepId
} from './remote-poses';
import type { Cue, Mark, SubjectId } from './step';

export type { RemoteStepId } from './remote-poses';

export interface RemoteStep extends StepTiming {
	id: RemoteStepId;
	chapter: 'remote';
	cues: readonly Cue[];
	stills: readonly number[];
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
const name = (id: string, at: RemoteAnchorId, from: number, to: number): Mark => ({
	id,
	at: `remote:${at}`,
	from,
	to
});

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
const whole = (on: CourseId, strength: number): RemoteSignal => ({ on, at: 1, glow: strength, trail: 0.7 });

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
function sunAt({ lat, lon }: Geo): Pick<Surroundings, 'sunBearing' | 'sunHeight'> {
	const sun = sunOf(CALM_AIR, new Vector3());
	const { east, north, up: above } = surfaceFrame(lat, lon, 1);
	return {
		sunBearing: (Math.atan2(sun.dot(east), sun.dot(north)) / DEG + 360) % 360,
		sunHeight: Math.asin(sun.dot(above)) / DEG
	};
}

export const CALM_PLACE: Surroundings = { ...CALM_AIR, natural: 1 };
export const WEST: Surroundings = {
	...CALM_PLACE,
	lat: SITES.gateway.lat,
	lon: SITES.gateway.lon,
	...sunAt(SITES.gateway),
	land: 1,
	clouds: 0.22,
	cirrus: 0.35
};
export const PEAKS: Surroundings = {
	...CALM_PLACE,
	lat: SITES.home.lat,
	lon: SITES.home.lon,
	sunBearing: mountain.sun.bearing,
	sunHeight: mountain.sun.height,
	land: 1,
	snow: 1,
	clouds: 0.12,
	cirrus: 0.45,
	haze: 0.4
};
export const POLAR: Surroundings = {
	...CALM_PLACE,
	lat: SITES.station.lat,
	lon: SITES.station.lon,
	level: SITES.station.up,
	sunBearing: ice.sun.azimuth,
	sunHeight: ice.sun.elevation,
	land: 1,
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
 * From the surroundings of one place to those of another, at a moment when the camera is so high
 * that the map lies below it. Around that moment there is nothing but the map, whatever the window.
 */
function elsewhere(t: number, at: number, before: Surroundings, after: Surroundings): Surroundings {
	const air = t < at ? before : after;
	return { ...air, natural: air.natural * up(Math.abs(t - at), 0.05, 1.12) };
}

// ── Putting a moment together ───────────────────────────────────────────────

type Change = Partial<Omit<Remote, 'signals' | 'flown' | 'orbit'>> & { signals?: Signals };

const ALWAYS = 1e4;
/** Paper behind the sentences, and none where there is nothing to read for a longer while. */
function marginOf(cues: readonly Cue[], end: number, t: number): number {
	const spans: [from: number, to: number][] = [[-ALWAYS, 0.3]];
	for (const { from, to = ALWAYS } of [...cues, { from: end, to: ALWAYS }]) {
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
	stills: readonly number[];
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

const HEIGHTS = {
	low: { label: key('figure.orbit.low'), value: LOW_ORBIT / 1000, unit: 'kilometer' },
	high: { label: key('figure.orbit.high'), value: HIGH.up / 1000, unit: 'kilometer' }
} as const satisfies Record<string, Figure>;

const milli = (seconds: number) => seconds * 1000;
/** The clock of the race and the moments at which the answers are back, as far as they are. */
function raceFigures(clock: number): readonly Figure[] {
	const { elapsed, low, high } = race(clock);
	const figures: Figure[] = [
		{
			label: key('figure.race'),
			value: Math.round(milli(elapsed)),
			unit: 'millisecond',
			note: key('figure.race.slow')
		}
	];
	const back = (id: 'low' | 'high'): Figure => ({
		label: key(`figure.race.${id}`),
		value: milli(RACE[id].seconds),
		unit: 'millisecond',
		digits: id === 'low' ? 1 : 0
	});
	if (low.arrived) figures.push(back('low'));
	if (high.arrived) figures.push(back('high'));
	return figures;
}

/** Who is active and what each of them gets, at a moment of the demonstration. */
function shareFigures(flow: number): readonly Figure[] {
	const active = Math.round(activeAt(DEMONSTRATION, flow));
	const each = shareOf(active);
	return [
		{ label: key('figure.share.total'), value: CAPACITY, unit: 'megabits' },
		{ label: key('figure.share.active'), value: active, unit: 'count' },
		{
			label: key('figure.share.each'),
			value: each,
			unit: 'megabits',
			digits: each < 10 && each % 1 > 0.04 ? 1 : 0,
			note: key('figure.share.model')
		}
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
		{ id: 'aloft.online', from: 17.4, to: 22.6 }
	],
	stills: [0, 6, 14, 18.4, BEATS.aloft.end],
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
	stills: [5, 7, 11.9, 13.6, 16.8, 19, BEATS.onboard.end],
	marks: [
		name('access-point', 'cabin:access-point', BEATS.onboard.access[0] - 0.4, BEATS.onboard.access[1] + 0.4),
		name('server', 'cabin:network-server', BEATS.onboard.server[0] - 0.4, BEATS.onboard.server[1] + 0.7),
		name('modem', 'cabin:modem', BEATS.onboard.modem[0] - 0.3, BEATS.onboard.modem[1] + 1)
	],
	remote(t) {
		const { open, message, access, crown } = BEATS.onboard;
		return {
			first: 1,
			shell: SHELL(t),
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
/** The wall is gone before the camera goes out through it. */
const SHELL = track([
	[BEATS.onboard.open[0], 0],
	[BEATS.onboard.leave + 0.3, 0.64],
	[BEATS.onboard.open[1], 1]
]);
const ABOARD = board(BEATS.onboard.end);

const PARTS: readonly (readonly [string, RemoteAnchorId])[] = [
	['radome', 'steered:radome'],
	['panel', 'steered:panel'],
	['turning-frame', 'steered:turning-frame'],
	['bearing', 'steered:azimuth-bearing'],
	['adapter-plate', 'steered:adapter-plate'],
	['coaxial-cables', 'steered:coaxial-cables']
];

const radome = step({
	id: 'radome',
	enter: 0.8,
	duration: BEATS.radome.end,
	hold: 2,
	cues: [{ id: 'radome.antenna', from: 0.6, to: 7.4 }],
	stills: [2.8, 6, 11.5, BEATS.radome.end],
	marks: PARTS.map(([id, at], i) => name(id, at, 8.4 + 0.45 * i, i === 1 || i === 2 ? 20.6 : 14.2)),
	remote(t) {
		const { close, open, climb: rise } = BEATS.radome;
		return {
			first: 1,
			shell: down(t, ...close),
			quiet: lerp(CUTAWAY, ON_SHOW, up(t, open[0], open[1])),
			radome: easeInOut(ramp(t, ...open)),
			signals: [{ on: 'cabin', at: t < rise[0] ? ABOARD : climb(t), glow: 1, trail: 0.7 }]
		};
	}
});

const towers = step({
	id: 'towers',
	enter: 0.8,
	duration: BEATS.towers.end,
	hold: 1.6,
	cues: [
		{ id: 'towers.some', from: 7.8, to: 13 },
		{ id: 'towers.phone', from: 13.6, to: 18.4 },
		{ id: 'towers.ocean', from: 26, to: undefined }
	],
	stills: [9.6, 15, 20.6, 23.4, BEATS.towers.end],
	marks: [
		name('belly-antenna', 'cabin:antenna-ground', 13.8, 17.2),
		name('tower', 'tower:0', 20.2, 23.8),
		name('tower-1', 'tower:1', 20.6, 25.4),
		name('tower-2', 'tower:2', 21, 27),
		name('aircraft', 'overland', 20.6, BEATS.towers.end + 600)
	],
	measures: (t) => {
		const { fast } = BEATS.towers;
		if (t < fast[0] + 0.6 || t > BEATS.towers.end) return {};
		return {
			figures: [
				{
					label: key('figure.contact'),
					value: Math.min(999, contactAt(FLOWN.towers(t)).distance / 1000),
					unit: 'kilometer',
					note: key('figure.contact.lapse')
				} satisfies Figure
			].filter(({ value }) => value < 999)
		};
	},
	remote(t, _, { flown }) {
		const { close, belly } = BEATS.towers;
		const left = t < CHANGES.towers;
		const strength = left ? 0 : contactAt(flown).strength ** 0.5;
		const beats = pulses(t, belly - 1.6, 1.25);
		return {
			first: down(t, CHANGES.towers - 1.2, CHANGES.towers - 0.2),
			overland: up(t, CHANGES.towers + 0.1, CHANGES.towers + 1),
			towers: up(t, CHANGES.towers + 0.1, CHANGES.towers + 1),
			radome: down(t, ...close),
			quiet: ON_SHOW * down(t, 0.4, 2.8),
			signals: left
				? [{ on: 'cabin', at: climb(99), glow: down(t, 0, 0.9), trail: 0.7 * down(t, 0, 0.9) }]
				: [{ on: 'tower', at: beats.at, glow: beats.glow * strength, trail: 0 }]
		};
	},
	air: (t) => elsewhere(t, CHANGES.towers, CALM_PLACE, WEST)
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
	stills: [7.4, 12.6, 16.6, 23, BEATS.relay.end],
	marks: [name('satellite', 'satellite:high', 22, 25.6)],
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
			first: up(t, CHANGES.relay + 0.1, CHANGES.relay + 1),
			overland: down(t, CHANGES.relay - 1.2, CHANGES.relay - 0.2),
			towers: down(t, 0.4, CHANGES.relay - 0.2),
			high: up(t, follow[0], follow[0] + 1.4),
			signals: back
				? [
						{
							on: 'first',
							at,
							glow: up(t, signal - 0.1, signal + 0.4),
							trail: 0.7
						}
					]
				: []
		};
	},
	air: (t) => elsewhere(t, CHANGES.relay, WEST, CALM_PLACE)
});

/** Moments in the gateway step at which the surroundings belong to another place. */
const GATEWAY_AIR = { west: 3.6, between: 12.6, sea: 19.2 } as const;

const homeward = answered(BEATS.gateway.device[1] - 1.6, BEATS.gateway.delivered);
const overLand = along('land', [
	[BEATS.gateway.site[0], 'dish', 0],
	[BEATS.gateway.site[1] - 0.6, 'dish', 1],
	[BEATS.gateway.land[0] - 0.2, 'site', 1],
	[BEATS.gateway.land[1], 'fibre', 1]
]);

const gateway = step({
	id: 'gateway',
	enter: 0.8,
	duration: BEATS.gateway.end,
	hold: 2,
	cues: [{ id: 'gateway.same', from: 9.2, to: 16.4 }],
	stills: [9.6, 13.4, 15.8, BEATS.gateway.delivered, BEATS.gateway.end],
	marks: [
		name('ground-station', 'gateway:dish', 8.4, 11.2),
		name('server', 'server', 14.2, 17.2),
		name('aircraft', 'first', 28.9, BEATS.gateway.end + 600),
		name('satellite', 'satellite:high', 29.2, BEATS.gateway.end + 600)
	],
	remote(t, frame, clocks) {
		const { fly: way, answer, device, delivered, out } = BEATS.gateway;
		const k = Math.max(LEFT_SATELLITE / DOWN_LEG, FOLLOWED.gateway(t, frame));
		// The answer takes the same way back, over land, over the satellite, and through the aircraft.
		const overSky = answer[0] + 1.4;
		const onBoard = device[1] - 1.6;
		// At the end the whole connection is there once more.
		const again = up(t, out[0] + 1.6, out[1] - 0.8);
		const back: RemoteSignal =
			t < answer[0]
				? NONE
				: t < overSky
					? {
							on: 'land',
							at: 1 - easeInOut(ramp(t, answer[0], overSky)),
							glow: up(t, answer[0], answer[0] + 0.3),
							trail: 0
						}
					: t < onBoard
						? { on: 'first', at: 1 - ramp(t, overSky, onBoard), glow: 1, trail: 0 }
						: { on: 'cabin', at: homeward(t), glow: 1, trail: 0 };
		return {
			first: 1,
			high: 1,
			gateway: up(t, 1, 2.4),
			shell: up(t, 12, 13),
			quiet: CUTAWAY * up(t, 17.5, 20),
			signals: [
				{
					on: 'first',
					at: onCourse('first', 'down', k, clocks),
					glow: Math.max(down(t, way[1], way[1] + 0.8), again),
					trail: 0.7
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
		t < GATEWAY_AIR.between
			? elsewhere(t, GATEWAY_AIR.west, CALM_PLACE, WEST)
			: elsewhere(t, GATEWAY_AIR.sea, WEST, CALM_PLACE)
});

/** Seconds of the race at a moment of its step: nothing before both requests have set out. */
const raceAt = (t: number) => Math.min(raceDuration(), t - BEATS.distance.race);
const RACE_OVER = BEATS.distance.race + raceDuration();
const lastMile = answered(RACE_OVER, RACE_OVER + 1.3);

const distance = step({
	id: 'distance',
	enter: 0.8,
	duration: BEATS.distance.end,
	hold: 1.6,
	cues: [
		{ id: 'distance.stream', from: 0.8, to: 7.8 },
		{ id: 'distance.message', from: 3, to: 7.8 },
		{ id: 'distance.why', from: 6, to: 7.8 },
		{ id: 'distance.low', from: 8.4, to: 17.2 },
		{ id: 'distance.high', from: 12.8, to: 17.2 },
		{ id: 'distance.matters', from: 19, to: 24 },
		{ id: 'distance.latency', from: 25.4, to: 32.8 }
	],
	stills: [7, 10.8, 16.8, 18.4, 23, 27.6, BEATS.distance.end],
	marks: [
		name('aircraft', 'first', 4.8, 11.8),
		name('aircraft-2', 'second', 4.8, 11.8),
		name('height-low', 'height:low', BEATS.distance.orbits + 0.4, 13),
		name('height-high', 'height:high', 14.8, 20)
	],
	measures(t) {
		const { orbits } = BEATS.distance;
		if (t >= orbits + 1 && t < BEATS.distance.race - 0.4)
			return { figures: t >= 14 ? [HEIGHTS.low, HEIGHTS.high] : [HEIGHTS.low] };
		if (t >= BEATS.distance.race - 0.1 && t < RACE_OVER + 1.2)
			return { figures: raceFigures(Math.max(0, raceAt(t))) };
		return {};
	},
	remote(t, _) {
		const { near, orbits, out, race: start, dive } = BEATS.distance;
		const gone = down(t, 0.2, 1.8);
		const arrived = t >= RACE_OVER;
		return {
			first: 1,
			second: up(t, 0.4, 1.6),
			high: 1,
			low: up(t, 1.2, 2.4),
			gateway: 1,
			shell: 1,
			satellites: Math.min(up(t, near[0] + 1.6, near[1]), down(t, dive[0] + 0.4, dive[0] + 2)),
			gateways: Math.min(up(t, near[0] + 1.6, near[1]), down(t, dive[0] + 0.4, dive[0] + 2)),
			orbits: Math.min(up(t, orbits, orbits + 1.4), down(t, dive[0] + 0.4, dive[0] + 2.4)),
			racing: Math.min(up(t, start - 0.6, start - 0.1), down(t, RACE_OVER, RACE_OVER + 0.5)),
			race: raceAt(t),
			quiet: lerp(CUTAWAY, 0, Math.min(up(t, 1, out[0]), 1)) + CUTAWAY * up(t, dive[0] + 1, dive[1]),
			signals: arrived
				? [
						{ on: 'cabin', at: lastMile(t), glow: 1, trail: 0 },
						NONE,
						NONE,
						whole('cabin', up(t, RACE_OVER, RACE_OVER + 0.8))
					]
				: [
						whole('first', down(t, start - 1.2, start - 0.5)),
						t < 2
							? whole('land', gone)
							: whole('second', Math.min(up(t, 2.2, near[1]), down(t, start - 1.2, start - 0.5))),
						{ on: 'cabin', at: 0, glow: gone, trail: 0 },
						whole('cabin', gone)
					]
		};
	}
});

const flowAt = (t: number) => t - BEATS.sharing.flow;
const LAST_FLOW = flowAt(BEATS.sharing.end);

const sharing = step({
	id: 'sharing',
	enter: 0.8,
	duration: BEATS.sharing.end,
	hold: 2,
	cues: [
		{ id: 'sharing.imagine', from: 0.6, to: 6.2 },
		{ id: 'sharing.fast', from: 7 },
		{ id: 'sharing.until', from: BEATS.sharing.flow + DEMONSTRATION.at(-1)!.from + 0.4 }
	],
	stills: [4.6, 9, 13.6, 17.4, BEATS.sharing.end],
	measures: (t) => (t >= BEATS.sharing.flow ? { figures: shareFigures(flowAt(t)) } : {}),
	remote(t) {
		const gone = down(t, 0, 0.8);
		const { flow } = BEATS.sharing;
		return {
			first: 1,
			second: down(t, 0, 1),
			low: down(t, 0, 1),
			high: down(t, 0, 1),
			gateway: down(t, 0, 1),
			shell: 1,
			quiet: CUTAWAY,
			sharing: up(t, flow - 0.9, flow + 0.2),
			flow: flowAt(t),
			passengers: activeAt(DEMONSTRATION, flowAt(t)),
			signals: [{ on: 'cabin', at: 0, glow: gone, trail: 0 }, NONE, NONE, whole('cabin', gone)]
		};
	}
});

const FLAT_PARTS: readonly (readonly [string, RemoteAnchorId])[] = [
	['flat-radome', 'flat:flat-radome'],
	['elements', 'flat:radiating-elements'],
	['flat-board', 'flat:board']
];

const equipment = step({
	id: 'equipment',
	enter: 0.8,
	duration: BEATS.equipment.end,
	hold: 2,
	cues: [
		{ id: 'equipment.same', from: 5, to: 12 },
		{ id: 'equipment.matter', from: 22.4 }
	],
	stills: [6.4, 12.6, 21.8, BEATS.equipment.end],
	marks: [
		...FLAT_PARTS.map(([id, at], i) => name(id, at, 11.2 + 0.4 * i, BEATS.equipment.back[0] + 0.3)),
		name('panel', 'steered:panel', 22.2, BEATS.equipment.end + 600),
		name('turning-frame', 'steered:turning-frame', 22.6, BEATS.equipment.end + 600),
		name('bearing', 'steered:azimuth-bearing', 23, BEATS.equipment.end + 600)
	],
	remote(t) {
		const { openFlat, openSteered, back, fly: way } = BEATS.equipment;
		const shown = down(t, 0, 1.4);
		return {
			first: 1,
			second: Math.min(up(t, 0.8, 2), down(t, LEFT_BEHIND - 1, LEFT_BEHIND - 0.1)),
			shell: down(t, 0.5, 2.8),
			flat: easeInOut(ramp(t, ...openFlat)) * down(t, back[0] - 0.6, back[0] + 1.6),
			radome: easeInOut(ramp(t, ...openSteered)),
			sharing: shown,
			flow: shown > 0 ? LAST_FLOW : 0,
			passengers: shown > 0 ? 200 : 1,
			quiet: Math.max(
				CUTAWAY * down(t, 0.6, 3),
				ON_SHOW * Math.min(up(t, way[1] + 0.6, openFlat[1]), down(t, back[0], back[0] + 1.8)),
				ON_SHOW * up(t, openSteered[0], openSteered[1])
			)
		};
	}
});

/** Metres from the antenna of the ship to its satellite are the same within a few kilometres. */
const adrift = step({
	id: 'adrift',
	enter: 0.8,
	duration: BEATS.adrift.end,
	hold: 1.4,
	cues: [
		{ id: 'adrift.plane', from: 1.6, to: 9 },
		{ id: 'adrift.nowhere', from: 6.6, to: 12.2 },
		{ id: 'adrift.coast', from: 16.6, to: 22.4 },
		{ id: 'adrift.connected', from: 25.2 }
	],
	stills: [4.4, 8.4, 13, 18, 21.8, BEATS.adrift.end],
	marks: [name('ship-terminal', 'ship:terminal', 24.6, 28.2)],
	remote(t, _, clocks) {
		const { let: go, signal, terminal, end, ship: near } = BEATS.adrift;
		return {
			first: down(t, near[0] - 1, near[0] + 0.6),
			radome: down(t, 0.4, go[1] - 1),
			quiet: ON_SHOW * down(t, 0.6, go[1]),
			ship: up(t, 2, 4),
			signals: [
				{
					on: 'ship',
					at:
						t < signal
							? shipWay(t)
							: onCourse('ship', 'up', leaving(t, signal, end - 0.3, UP_LEG, 90), clocks),
					glow: up(t, terminal - 1.6, terminal - 1),
					trail: 0.7 * up(t, terminal - 1.6, terminal - 1)
				}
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
const MOUNTAIN_AIR = 10.8;

const mountains = step({
	id: 'mountains',
	enter: 0.8,
	duration: BEATS.mountains.end,
	hold: 1.4,
	cues: [
		{ id: 'mountains.fiber', from: 16.8, to: 23.6 },
		{ id: 'mountains.towers', from: 18.4, to: 23.6 },
		{ id: 'mountains.sky', from: 20.4, to: 24.6 }
	],
	stills: [4.4, 7, 14.6, 18.2, 22.6, BEATS.mountains.end],
	marks: [
		name('home-terminal', 'home:terminal', 22.6, 25),
		name('router', 'home:router', 27.4, BEATS.mountains.end + 600)
	],
	remote(t, frame, clocks) {
		const { rise, down: fall, terminal, house, inside } = BEATS.mountains;
		const left = onCourse('ship', 'up', Math.max(90 / UP_LEG, FOLLOWED.mountains(t, frame)), clocks);
		const lit = up(t, terminal - 2.2, terminal - 1.4);
		const beats = pulses(t, terminal - 2, 1.6);
		const last = down(t, BEATS.mountains.end - 0.9, BEATS.mountains.end - 0.2);
		return {
			ship: down(t, 3, 4.4),
			high: Math.min(up(t, rise[0] + 1, rise[0] + 2), down(t, fall[0] + 1.8, fall[0] + 2.8)),
			home: up(t, fall[0] + 1.8, fall[0] + 3),
			house: easeInOut(ramp(t, ...house)),
			signals:
				t < fall[0] + 2
					? [
							{
								on: 'ship',
								at: left,
								glow: down(t, rise[1], fall[0] + 1),
								trail: 0.7 * down(t, rise[1] + 0.4, fall[0] + 1.6)
							}
						]
					: [
							whole('home', lit),
							{ on: 'home', at: skyward(beats.at), glow: beats.glow * last, trail: 0 },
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

const ICE_AIR = 4.4;
const iceStep = step({
	id: 'ice',
	enter: 0.8,
	duration: BEATS.ice.end,
	hold: 2.4,
	cues: [{ id: 'ice.even', from: 14.4, to: 19.4 }],
	stills: [5, 10.6, 16, BEATS.ice.end],
	remote(t) {
		const { antenna } = BEATS.ice;
		const gone = down(t, 0.4, 2);
		const lit = up(t, antenna - 1.4, antenna - 0.2);
		const beats = pulses(t, antenna - 1, 1.7);
		const last = down(t, BEATS.ice.end - 0.9, BEATS.ice.end - 0.2);
		return {
			home: down(t, 3, 4.2),
			station: up(t, 4.6, 6),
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
		{ id: 'together.oceans', from: 11.6 },
		{ id: 'together.clouds', from: 14.2 },
		{ id: 'together.reach', from: 17.6 }
	],
	stills: [4, 9.6, 14.4, BEATS.together.end],
	marks: [
		name('station', 'station', 5.6, 13.4),
		name('home', 'home', 6.4, 13.4),
		name('aircraft', 'first', 7.2, 13.4),
		name('ship', 'ship', 8, 13.4)
	],
	remote(t) {
		const { links, satellites, gateways, fibre, cables } = BEATS.together;
		const gone = down(t, 0.4, 2.4);
		return {
			station: 1,
			home: up(t, 3.6, 5),
			first: up(t, 4.4, 5.8),
			ship: up(t, 5.2, 6.6),
			marks: up(t, 3, 6),
			links: up(t, links, links + 2.4),
			satellites: up(t, satellites, satellites + 2),
			gateways: up(t, gateways, gateways + 2),
			fibre: up(t, fibre, fibre + 2.4),
			cables: up(t, cables, cables + 3),
			signals: [whole('station', gone)]
		};
	},
	air: (t) => ({ ...POLAR, natural: down(t, 2, 6) }),
	ocean: (t) => ({ ...CALM, globe: withCables(up(t, BEATS.together.cables, BEATS.together.cables + 3)) })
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
		{ id: 'lookup.aircraft', from: 5, to: 15.2 },
		{ id: 'lookup.satellite', from: 8.4, to: 15.2 },
		{ id: 'lookup.many', from: 23 }
	],
	stills: [6.6, 9, 13.6, 18.6, BEATS.lookup.end],
	marks: [name('aircraft', 'second', 5, 15.4), name('satellite', 'satellite:second', 6, 15.4)],
	measures: (t) =>
		t >= 5 && t < 15.6
			? {
					figures: [
						{ label: key('figure.lapse'), value: lapseAt(t), unit: 'count', note: key('figure.lapse.note') }
					]
				}
			: {},
	remote(t) {
		const { swarm, follow } = BEATS.lookup;
		const gone = down(t, 0.2, 2.4);
		const after = down(t, follow[0] + 1.6, follow[0] + 4.6);
		return {
			station: gone,
			home: gone,
			first: gone,
			ship: gone,
			second: Math.min(up(t, 1.6, 3.4), after),
			marks: gone,
			links: after,
			satellites: 1,
			gateways: after,
			fibre: gone,
			cables: gone,
			swarm: up(t, ...swarm),
			lapse: t >= 5 ? lapseAt(t) : 1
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
	sharing,
	equipment,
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
	sharing: { topic: 'remote-sharing', models: ['aircraft', 'aircabin'] },
	equipment: { topic: 'remote-equipment', models: ['aircraft', 'aircabin', 'antennas'] },
	adrift: { topic: 'remote-adrift', models: ['aircraft', 'antennas', 'ship'] },
	mountains: { topic: 'remote-mountains', models: ['ship', 'space', 'mountain'] },
	ice: { topic: 'remote-ice', models: ['mountain', 'ice'] },
	together: { topic: 'remote-together', models: ['ice', 'space'], cables: true },
	lookup: { topic: 'remote-lookup', models: ['aircraft', 'space'], cables: true }
};
