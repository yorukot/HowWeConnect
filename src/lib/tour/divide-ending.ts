/**
 * Scene 07, "The Internet is us", the end of the whole tour: its steps.
 *
 * One continuous journey back, as SPEC §14 asks: from the people on the Earth over the Pacific, with
 * the satellites, the aircraft, the ship and the cable of the earlier parts, down to Taiwan, the city,
 * the neighbourhood, the home and its computer, whose screen shows the opening of this site. From
 * there up to the first picture of the tour, where the visitor's own journey is counted with the
 * yearly traffic of the first part; down to the 1 TB drive of the first part, and up again along the
 * stack of drives that this traffic would fill; out to the whole Earth, with what the tour has shown
 * on it, and the last sentence.
 *
 * Nothing here is new: the camera of each picture and the state of each layer are those of the part
 * that showed it first. The steps flow (`StepTiming.flows`): once begun, they play to the end without
 * waiting for Next, and stop at their pictures only for the visitor who goes back, or without motion.
 *
 * The only number that is not fixed is the length of the visitor's journey, which the page tells the
 * steps (`measureJourney`); the height of the stack follows from it as in the first part.
 */
import { DIVIDE_STILL, type Divide } from '../divide/state';
import { REGIONS } from '../ocean/regions';
import { CALM, type Globe, type Ocean } from '../ocean/state';
import { drivesFor, transferredBytes } from '../physics/journey';
import { remoteSignal, type Remote } from '../remote/state';
import type { Space } from '../space/state';
import { type Aim, shotPose, Take } from '../travel/camera';
import home from '../travel/layout/home.json';
import { leg } from '../travel/routes';
import { signal, STILL, type Travel } from '../travel/state';
import { type Web, WEB_STILL, webSignal } from '../travel/topology';
import { blendLayers, type Layers, restingLayers } from '../world/layers';
import { easeInOut, lerp, saturate, smoothstep, track } from '../world/math';
import type { Pose } from '../world/pose';
import { blendWorld, REST, type World } from '../world/state';
import { ADDRESSES } from './divide-addresses';
import { COST } from './divide-cost';
import { LAST_MILE } from './divide-lastmile';
import { SHAPE } from './divide-shape';
import { SPEED } from './divide-speed';
import { WHO } from './divide-who';
import { type Frame, globePose } from './frame';
import { REMOTE } from './remote';
import { figurePose, SCALE, stackPose } from './scale';
import { LAPSE, NOTHING, SPACE } from './space';
import { down, span, travel, up } from './space-poses';
import type { Step } from './step';
import { SHOTS } from './travel';
import { DESCENT_S, descentPose, HANDOVER } from './travel-poses';

// ── The visitor's journey ───────────────────────────────────────────────────

let journeySeconds: () => number = () => 0;

/** The page tells the steps how many seconds the visitor's journey has lasted so far. */
export function measureJourney(seconds: () => number): void {
	journeySeconds = seconds;
}

/**
 * log10 of the 1 TB drives that the world's traffic during the journey would fill, at the mean rate
 * of the first part: `transferredBytes / 10¹²`. Never less than the one drive that the stack begins with.
 */
export const journeyLogDrives = (): number =>
	Math.log10(Math.max(1, drivesFor(transferredBytes(Math.max(0, journeySeconds())))));

// ── What it comes from and goes back to ─────────────────────────────────────

/**
 * The step before this scene: the last of the shape of the Internet (Part 09), which follows the digital
 * divide (Part 08), or of whichever of their scenes comes last, or the end of Part 07.
 */
export const BEFORE: Pick<Step, 'id' | 'duration' | 'compose'> =
	[...WHO, ...SPEED, ...COST, ...LAST_MILE, ...SHAPE, ...ADDRESSES].at(-1) ?? SPACE.at(-1)!;
const before = (frame: Frame) => BEFORE.compose(BEFORE.duration, frame);
/** Seconds over which whatever the step before still shows gives way to this scene. */
const LEAVE = 1.4;

/** The first picture of the tour, exactly as the first part shows it when its sentence is complete. */
const OPENING = SCALE[0]!;
const opening = (frame: Frame) => OPENING.compose(OPENING.duration, frame);

const TOGETHER = REMOTE.find((s) => s.id === 'together')!;
/** Aircraft, ship, remote places, their satellites and gateways, as Part 06 shows them on the whole Earth. */
const placesOf = (frame: Frame): Remote => TOGETHER.compose(TOGETHER.duration, frame).remote!;

/** Neither the network nor the satellites of the first part. */
const QUIET_WORLD: World = { ...REST, activity: 0, satellites: 0 };

type Moment = { pose: Pose; world: World } & Partial<Layers>;

const ending = (screen: number): Divide => ({
	...DIVIDE_STILL,
	ending: { presence: screen > 0 ? 1 : 0, screen }
});

/** Two movements one after the other that overlap: the second sets off before the first has stopped. */
function chained(first: Pose, joint: Pose, second: Pose): Pose {
	const quat = second.quat.clone().multiply(joint.quat.clone().invert()).multiply(first.quat);
	return {
		focus: first.focus.clone().add(second.focus).sub(joint.focus),
		dist: (first.dist * second.dist) / joint.dist,
		quat,
		shiftX: first.shiftX + second.shiftX - joint.shiftX,
		shiftY: first.shiftY + second.shiftY - joint.shiftY
	};
}

/** The neighbourhood as seen from high above: the map takes its place. */
const seen = (dist: number) => 1 - smoothstep(1600, 4200, dist);

// ── 1: home ─────────────────────────────────────────────────────────────────

/** Seconds of the first step at which the camera is over the Pacific, and begins to come down. */
const PACIFIC_AT = 4.6;
/** The descent to the neighbourhood is that of Part 04; then the same shots of the home, and the screen. */
const AT = {
	handover: PACIFIC_AT + DESCENT_S - 1.7,
	building: PACIFIC_AT + DESCENT_S + 0.9,
	flat: PACIFIC_AT + DESCENT_S + 2.5,
	screen: PACIFIC_AT + DESCENT_S + 4.2
} as const;
const HOME_S = AT.screen + 0.6;
/** The maps of the city come in below the clouds. */
const CITY = PACIFIC_AT + 2.2;

/** Both shores of the North Pacific with the people, the satellites and the cable between them. */
const pacificPose = (frame: Frame): Pose =>
	frame.portrait ? globePose(frame, 24, 166, 0.82, 0, 0.03) : globePose(frame, 24, 166, 0.86, 0.04, 0);

const MONITOR = home.devices.monitor.at;
/** The corners of the glass of the monitor (see `actors/divide-ending.ts`), and the desk in front of it. */
const SCREEN_SHOT: Aim = {
	points: [
		...[-0.3, 0.3].flatMap((x) =>
			[0.142, 0.478].map((y): [number, number, number] => [
				MONITOR[0]! + x,
				MONITOR[1]! + y,
				MONITOR[2]! + 0.025
			])
		),
		[MONITOR[0]! - 0.24, MONITOR[1]!, MONITOR[2]! + 0.34],
		[MONITOR[0]! + 0.24, MONITOR[1]!, MONITOR[2]! + 0.34]
	],
	middle: [MONITOR[0]!, MONITOR[1]! + 0.31, MONITOR[2]! + 0.03],
	az: 174,
	el: 9,
	far: 1.12,
	tall: { az: 178, el: 6, far: 1.05 }
};

const homeward = new Take([
	{ t: AT.handover, show: () => HANDOVER },
	{ t: AT.building, show: SHOTS.building },
	{ t: AT.flat, show: SHOTS.flat },
	{ t: AT.screen, show: SCREEN_SHOT },
	{ t: HOME_S, show: SCREEN_SHOT }
]);

function homePose(t: number, frame: Frame): Pose {
	const pacific = pacificPose(frame);
	if (t < PACIFIC_AT) return travel(before(frame).pose, pacific, saturate(t / PACIFIC_AT));
	const fall = descentPose(t - PACIFIC_AT, pacific);
	return chained(fall, shotPose(HANDOVER), shotPose(homeward.at(t, frame)));
}

/** The signal comes back into the flat by the fibre, to the router and along the cable to the computer. */
const RISER = leg('home', 'fiber-riser');
const inward = track([
	[AT.flat - 0.9, RISER.from + 0.4],
	[AT.screen - 0.2, 0.15]
]);

/** What the cables of the globe are at the end of this step: as in the first part, none. */
const NO_CABLES: Globe = CALM.globe;

/**
 * All cables faintly, the one across the Pacific in blue with a pulse from California back to Taiwan;
 * the cables are let go once the camera is in the city, where they cannot be seen.
 */
function pacificOcean(start: Ocean, t: number): Ocean {
	const near = AT.handover - 0.6;
	const gone = up(t, AT.building, AT.flat);
	const globe: Globe = {
		...start.globe,
		atlas: lerp(start.globe.atlas, 1, up(t, 0.4, 2.6)) * down(t, near - 1.4, near),
		line: 1,
		emphasis: lerp(start.globe.emphasis, 1, up(t, 1.4, 3.2)),
		quiet: lerp(start.globe.quiet, 0.7, up(t, 1.4, 3.2)),
		pulse: 1 - smoothstep(2.6, PACIFIC_AT + 3.2, t),
		glow: span(t, 2.4, 2.9, PACIFIC_AT + 3.2, PACIFIC_AT + 3.8),
		tail: 0.08
	};
	const out = { ...start, globe: { ...globe } };
	for (const key of ['atlas', 'line', 'emphasis', 'quiet', 'pulse', 'glow', 'tail', 'regions'] as const)
		out.globe[key] = lerp(globe[key], NO_CABLES[key], gone);
	return out;
}

/** The places of Part 06 over the Pacific, with the satellites that serve them, until the camera comes down. */
function pacificPlaces(frame: Frame, t: number): Remote {
	const k = span(t, 1.8, 3.4, PACIFIC_AT + 0.6, PACIFIC_AT + 2);
	return {
		...placesOf(frame),
		marks: k,
		// Not the links to satellites far beyond the edge of the picture.
		links: 0,
		satellites: k,
		gateways: 0,
		fibre: 0,
		cables: 0,
		margin: 0,
		signals: [remoteSignal(), remoteSignal(), remoteSignal(), remoteSignal()]
	};
}

/** People, the satellites of the catalogue, and the clock of Part 07 that moves them. */
function homeSpace(start: Space, t: number): Space {
	return {
		...start,
		clock: start.clock + LAPSE * t,
		sky: { ...start.sky, presence: 0.55 * span(t, 1.2, 3, PACIFIC_AT + 0.4, PACIFIC_AT + 1.8), margin: 1 },
		// Everybody alike, then fewer and fewer as the camera comes down to one of them.
		people: {
			presence: start.people.presence * down(t, PACIFIC_AT + 1.6, PACIFIC_AT + 3.4),
			divided: start.people.divided * down(t, 0.3, 2.3)
		}
	};
}

/** The maps of Part 04 below the clouds: the city with its network, and a signal from the coast. */
function homeWeb(t: number): Web {
	return {
		...WEB_STILL,
		presence: up(t, CITY, CITY + 1),
		metro: span(t, CITY, CITY + 0.8, CITY + 1.8, CITY + 2.8),
		backbone: span(t, CITY, CITY + 0.8, CITY + 1.6, CITY + 2.6),
		signals: [
			t > CITY && t < CITY + 1.9
				? webSignal(
						'coast',
						1 - smoothstep(CITY + 0.2, CITY + 1.6, t),
						span(t, CITY, CITY + 0.3, CITY + 1.5, CITY + 1.9),
						0.4
					)
				: webSignal(),
			webSignal()
		]
	};
}

function homeTravel(t: number, dist: number): Travel {
	if (t < AT.handover - 1) return STILL;
	return {
		...STILL,
		presence: seen(dist),
		home: smoothstep(AT.building - 0.4, AT.flat - 0.2, t),
		signals: [
			t > AT.flat - 0.9 && t < AT.screen
				? signal('home', inward(t), span(t, AT.flat - 0.9, AT.flat - 0.5, AT.screen - 0.4, AT.screen), 0)
				: signal(),
			signal(),
			signal()
		]
	};
}

function homeAt(t: number, frame: Frame): Moment {
	const start = before(frame);
	const pose = homePose(t, frame);
	const own: Moment = {
		pose,
		world: QUIET_WORLD,
		space: homeSpace(start.space ?? NOTHING, t),
		remote: pacificPlaces(frame, t),
		ocean: pacificOcean(start.ocean ?? CALM, t),
		travel: homeTravel(t, pose.dist),
		web: homeWeb(t),
		divide: ending(up(t, AT.screen - 1.3, AT.screen - 0.2))
	};
	if (t >= LEAVE) return own;
	// Whatever the step before shows besides goes, where it does not go on in this one.
	const k = easeInOut(t / LEAVE);
	const layers = blendLayers(start, own, k, restingLayers());
	return { ...own, ...layers, pose, world: blendWorld(start.world, own.world, k, { ...own.world }) };
}

/** What stays from the first step when its places have gone: the same numbers, nothing of them on show. */
const kept = new Map<string, Pick<Layers, 'space' | 'remote' | 'ocean'>>();
function after(frame: Frame): Pick<Layers, 'space' | 'remote' | 'ocean'> {
	const key = `${frame.width}x${frame.height}`;
	let found = kept.get(key);
	if (!found) {
		if (kept.size > 8) kept.clear();
		const { space, remote, ocean } = homeAt(HOME_S, frame);
		kept.set(key, (found = { space: space!, remote: remote!, ocean: ocean! }));
	}
	return structuredClone(found);
}

// ── 2: since you began ──────────────────────────────────────────────────────

/** Back out of the flat, up over the city to the first picture of the tour. */
const RISE = { from: 2.2, seconds: DESCENT_S } as const;
const UP = RISE.from + RISE.seconds;
const outward = new Take([
	{ t: 0, show: SCREEN_SHOT },
	{ t: 0.4, show: SCREEN_SHOT },
	{ t: 1.6, show: SHOTS.flat },
	{ t: 2.8, show: SHOTS.building },
	{ t: RISE.from + 1.7, show: () => HANDOVER },
	{ t: UP + 1, show: () => HANDOVER }
]);
/** The sentences about the journey, one after another while the first picture comes. */
const SAID = { since: UP - 3.2, time: UP - 2.4, transferred: UP - 1.4, amount: UP - 0.6 } as const;
/** The counter runs for a while on the first picture before the camera goes on. */
const COUNTED = UP + 3.6;
/** Down to the one drive of the first part, as from its first picture to its second. */
const DRIVE = { from: COUNTED + 0.3, at: COUNTED + 5 } as const;
const ONE = DRIVE.at + 0.4;
/** The stack grows from one drive, through ten, a hundred and so on, to those of the journey. */
const GROW = { from: ONE + 0.3, to: ONE + 6.6 } as const;
const ALL = GROW.to + 0.3;
const SINCE_S = ALL + 1.8;

function risePose(t: number, frame: Frame): Pose {
	const first = opening(frame).pose;
	if (t < RISE.from) return shotPose(outward.at(t, frame));
	const rising = descentPose(Math.max(0, UP - t), first);
	const pose = chained(rising, shotPose(HANDOVER), shotPose(outward.at(t, frame)));
	// The last of the way settles on the first picture exactly.
	return travel(pose, first, smoothstep(UP - 1.2, UP, t));
}

/** log10 of the drives in the stack at a moment of the second step: one, then ten, a hundred…, then the journey's. */
export function grown(t: number, all: number): number {
	if (t <= GROW.from) return 0;
	if (t >= GROW.to) return all;
	const keys: [number, number][] = [[GROW.from, 0]];
	const length = GROW.to - GROW.from;
	// Each power of ten stands for a moment, so that it can be seen.
	for (let d = 1; d < all - 0.2; d++) {
		const at = GROW.from + (length * d) / all;
		keys.push([at - 0.12, d], [at + 0.12, d + 0.01]);
	}
	keys.push([GROW.to, all]);
	return track(keys)(t);
}

/** The bearing of the first part's stack, which turns towards what stands beside it as it grows. */
const azimuthOf = (drives: number) => lerp(-14, 0, smoothstep(0.5, 4, drives));

function sincePose(t: number, frame: Frame, all: number): Pose {
	if (t < DRIVE.from) return risePose(t, frame);
	if (t < GROW.from)
		return travel(
			opening(frame).pose,
			stackPose(0, frame, -14),
			saturate((t - DRIVE.from) / (DRIVE.at - DRIVE.from))
		);
	const drives = grown(t, all);
	return stackPose(drives, frame, azimuthOf(drives));
}

function sinceWorld(t: number, frame: Frame, all: number): World {
	const first = opening(frame).world;
	if (t < DRIVE.from) return blendWorld(QUIET_WORLD, first, up(t, RISE.from + 2.4, UP - 0.4), { ...first });
	// As in the first part: the network quiet behind the drive, and the drive itself.
	const k = up(t, DRIVE.from, DRIVE.at - 0.6);
	return {
		...first,
		drives: grown(t, all),
		drivesOpacity: up(t, DRIVE.at - 2, DRIVE.at - 0.6),
		references: up(t, GROW.from - 0.6, GROW.from),
		activity: lerp(first.activity, 0.28, k),
		satellites: first.satellites * down(t, DRIVE.from, DRIVE.from + 2.4)
	};
}

function sinceAt(t: number, frame: Frame): Moment {
	const all = journeyLogDrives();
	const pose = sincePose(t, frame, all);
	const near = t < UP;
	return {
		pose,
		world: sinceWorld(t, frame, all),
		...after(frame),
		travel: near
			? {
					...homeTravel(HOME_S, pose.dist),
					presence: seen(pose.dist) * down(t, RISE.from + 1, RISE.from + 2.4)
				}
			: STILL,
		web: { ...WEB_STILL, presence: down(t, RISE.from + 1.6, RISE.from + 2.8) },
		divide: ending(down(t, 0.4, 1.6))
	};
}

// ── 3: the Internet ─────────────────────────────────────────────────────────

/** Out from the stack to the whole Earth, which turns slowly while the last sentences come. */
const OUT = 4.6;
const LINES = { message: OUT + 0.3, photograph: OUT + 1.7, idea: OUT + 3.1, gone: OUT + 4.6 } as const;
const TOGETHER_AT = LINES.gone + 0.5;
const INTERNET_AT = TOGETHER_AT + 3.1;
const EARTH_S = INTERNET_AT + 2.2;
/** Longitude in the middle of the final globe: Asia and the Pacific, turning eastwards under the camera. */
const turning = (t: number) => lerp(150, 136, smoothstep(OUT - 2, EARTH_S, t));

function earthPose(t: number, frame: Frame, all: number): Pose {
	return travel(stackPose(all, frame, azimuthOf(all)), figurePose(frame, 22, turning(t)), saturate(t / OUT));
}

function earthAt(t: number, frame: Frame): Moment {
	const all = journeyLogDrives();
	const quiet = after(frame);
	const places = placesOf(frame);
	const { space } = quiet;
	const first = opening(frame).world;
	// A message crosses the Pacific by the cable, from Taiwan.
	const message = smoothstep(LINES.message, LINES.message + 1.6, t);
	return {
		pose: earthPose(t, frame, all),
		world: {
			...first,
			drives: all,
			drivesOpacity: down(t, 1.2, 2.6),
			references: down(t, 0.2, 1.4),
			activity: lerp(0.28, 0.5, up(t, 2.4, 4.4)),
			satellites: 0
		},
		space: {
			...space,
			clock: space.clock + LAPSE * t,
			people: { presence: 0.6 * up(t, 2, 4), divided: 0 },
			sky: { ...space.sky, presence: 0.35 * up(t, 3.4, 5.4), margin: 1 }
		},
		remote: {
			...places,
			marks: up(t, 3.6, 4.8),
			// Without the links to satellites that are far beyond the edge of the picture.
			links: 0,
			satellites: up(t, 4.2, 5.6),
			gateways: up(t, 4.6, 6),
			fibre: 0.7 * up(t, 3, 4.6),
			cables: 0,
			margin: 0,
			signals: [remoteSignal(), remoteSignal(), remoteSignal(), remoteSignal()]
		},
		ocean: {
			...quiet.ocean,
			globe: {
				...quiet.ocean.globe,
				// The cables of the world come back faintly, the one across the Pacific first.
				line: up(t, 2.2, 3.6),
				regions: REGIONS.length * up(t, 2.6, 5.2),
				quiet: 0.5 * up(t, 2.6, 4),
				pulse: message,
				glow: span(t, LINES.message, LINES.message + 0.2, LINES.gone, LINES.gone + 0.6),
				tail: lerp(quiet.ocean.globe.tail, 0.3, up(t, 2.2, 3.6))
			}
		}
	};
}

// ── The steps ───────────────────────────────────────────────────────────────

export const ENDING: readonly Step[] = [
	{
		id: 'ending-home',
		chapter: 'ending',
		topic: 'divide-ending',
		enter: 0.4,
		duration: HOME_S,
		hold: 2.6,
		flows: true,
		packs: ['space', 'remote', 'cables', 'maps', 'home', 'town', 'divide-ending'],
		stops: [PACIFIC_AT, HOME_S],
		cues: [{ id: 'ending.you', from: AT.screen - 0.4 }],
		subject: (t) => (t < PACIFIC_AT + DESCENT_S - 2 ? 'earth' : 'quarter'),
		compose: homeAt
	},
	{
		id: 'ending-since',
		chapter: 'ending',
		topic: 'divide-ending-journey',
		enter: 0.4,
		duration: SINCE_S,
		hold: 2.4,
		flows: true,
		packs: ['maps', 'home', 'town', 'site', 'divide-ending'],
		stops: [COUNTED, ONE, SINCE_S],
		cues: [
			{ id: 'ending.since', from: SAID.since, to: ALL },
			{ id: 'ending.time', from: SAID.time },
			{ id: 'ending.transferred', from: SAID.transferred },
			{ id: 'ending.amount', from: SAID.amount },
			{ id: 'ending.all', from: ALL }
		],
		// The count and the height of the stack, as in the first part.
		readout: { from: GROW.from - 0.3 },
		subject: (t) => (t < RISE.from + 1 ? 'quarter' : t < DRIVE.at - 1 ? 'earth' : 'drive'),
		compose: sinceAt
	},
	{
		id: 'ending-earth',
		chapter: 'ending',
		topic: 'divide-ending',
		enter: 0.4,
		duration: EARTH_S,
		hold: 0,
		flows: true,
		packs: ['space', 'remote', 'cables', 'site'],
		stops: [LINES.gone - 0.2, INTERNET_AT - 0.2, EARTH_S],
		cues: [
			{ id: 'ending.message', from: LINES.message, to: LINES.gone },
			{ id: 'ending.photograph', from: LINES.photograph, to: LINES.gone },
			{ id: 'ending.idea', from: LINES.idea, to: LINES.gone },
			{ id: 'ending.together', from: TOGETHER_AT, to: INTERNET_AT - 0.1 },
			{ id: 'ending.internet', from: INTERNET_AT }
		],
		subject: (t) => (t < 1.4 ? 'drive' : 'earth'),
		compose: earthAt
	}
];

/** Moments of the scene that the page and the tests need. */
export const ENDING_TIMES = {
	pacific: PACIFIC_AT,
	screen: AT.screen,
	opening: UP,
	counted: COUNTED,
	one: ONE,
	growing: GROW.from,
	grown: GROW.to
} as const;
