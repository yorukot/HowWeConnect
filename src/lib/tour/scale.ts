/** First part of the tour: how much is a zettabyte? */
import {
	CHAINS,
	CRUISE_ALTITUDE,
	EARTH_RADIUS,
	HDD,
	HDD_COUNT,
	ISS_ALTITUDE,
	LOW_ORBIT_LIMIT,
	MOON_DISTANCE,
	TAIPEI_101,
	USB,
	USB_CHAIN,
	USB_COUNT
} from '../physics/facts';
import { BLOCK_BEARING, RULER, SITE, beside } from '../world/layout';
import { easeInOut, lerp, lookFrom, saturate, smoothstep, track } from '../world/math';
import { distToFitHeight, distToFitWidth, type Pose } from '../world/pose';
import { REST, type World } from '../world/state';
import { chainDistance, chainPose, drivePose, type Frame, globePose, usbPose } from './frame';
import type { Step } from './step';

const log = Math.log10;

// ── The stack of hard drives ────────────────────────────────────────────────

const STACK_START = 8.2;
const drivesFor = (metres: number) => log(metres / HDD.height);

/** Times, after the stack starts growing, at which each comparison is reached and left. */
const MARKS = {
	ten: [2.9, 3.3],
	person: [5.0, 6.0],
	building: [7.6, 8.5],
	tower: [10.3, 11.4],
	airliner: [13.5, 14.5],
	station: [16.8, 17.8],
	orbit: [19.2, 19.7],
	earth: [22.4, 22.4]
} as const;

const growth = track([
	[0, 0],
	[0.9, log(2)],
	[1.6, log(3)],
	[MARKS.ten[0], 1],
	[MARKS.ten[1], 1.03],
	[MARKS.person[0], 2],
	[MARKS.person[1], 2.03],
	[MARKS.building[0], 3],
	[MARKS.building[1], 3.03],
	[MARKS.tower[0], drivesFor(TAIPEI_101)],
	[MARKS.tower[1], drivesFor(TAIPEI_101) + 0.03],
	[MARKS.airliner[0], drivesFor(CRUISE_ALTITUDE)],
	[MARKS.airliner[1], drivesFor(CRUISE_ALTITUDE) + 0.03],
	[MARKS.station[0], drivesFor(ISS_ALTITUDE)],
	[MARKS.station[1], drivesFor(ISS_ALTITUDE) + 0.03],
	[MARKS.orbit[0], drivesFor(LOW_ORBIT_LIMIT)],
	[MARKS.orbit[1], drivesFor(LOW_ORBIT_LIMIT) + 0.03],
	[MARKS.earth[0], log(HDD_COUNT)]
]);
const STACK_END = STACK_START + MARKS.earth[1];

const elevation = track([
	[0, 24],
	[log(40), 14],
	[2, 8],
	[3, 7],
	[drivesFor(TAIPEI_101), 7],
	[drivesFor(CRUISE_ALTITUDE), 9],
	[drivesFor(ISS_ALTITUDE), 9],
	[drivesFor(LOW_ORBIT_LIMIT), 9],
	[9, 7]
]);

/** Width needed for the stack and what stands beside it, as a multiple of its height. */
const company = track([
	[1.2, 0.5],
	[2, 0.82],
	[3, 1.5],
	[3.7, 0.75],
	[drivesFor(TAIPEI_101), 0.75],
	[drivesFor(CRUISE_ALTITUDE), 0.7],
	[9, 0.7]
]);

function stackPose(logDrives: number, frame: Frame, azimuth: number): Pose {
	const height = HDD.height * 10 ** logDrives;
	const single = drivePose(frame, azimuth, 0, 0, 0);
	// Nearly all of the frame height goes to the stack; the rest keeps the ground in view.
	const share = frame.portrait ? 0.5 : 0.66;
	const beside = frame.portrait ? distToFitWidth(height * company(logDrives), 0.97, frame.aspect) : 0;
	const planet = smoothstep(5.6, 7.3, log(height));
	const span = height + planet * 2 * EARTH_RADIUS;
	const fit = Math.max(distToFitHeight(span, share + planet * 0.14), beside);
	const dist = Math.cbrt(single.dist ** 3 + fit ** 3);
	const middle = lerp(height / 2, (height - 2 * EARTH_RADIUS) / 2, planet);
	const lone = 1 - smoothstep(0.2, 2, logDrives);
	const alone = Math.max(lone, planet);
	// The apartment building is the widest companion; the stack moves over for it.
	const wide = smoothstep(2.1, 2.9, logDrives) * (1 - smoothstep(3.05, 3.9, logDrives));
	const shiftX = frame.portrait ? lerp(-0.26, 0, alone) : lerp(0.03, 0.17, alone) - 0.11 * wide;
	return {
		focus: beside0(middle),
		dist,
		quat: lookFrom(SITE, BLOCK_BEARING + azimuth, elevation(logDrives)),
		shiftX,
		shiftY: frame.portrait ? -0.13 : lerp(-0.01, -0.02, lone)
	};
}
const beside0 = (up: number) => beside(BLOCK_BEARING, 0, 0, up);

// ── The chain of USB drives ─────────────────────────────────────────────────

const CHAIN_START = 6.6;
const sticksFor = (metres: number) => log(metres / USB.length);
const chainGrowth = track([
	[0, 0],
	[1.0, log(2)],
	[1.8, log(3)],
	[3.2, 1],
	[4.6, sticksFor(12)],
	[6.6, sticksFor(1e4)],
	[8.6, sticksFor(1e7)],
	[10.4, sticksFor(5e7)],
	[13.6, sticksFor(3e8)],
	[15.2, sticksFor(MOON_DISTANCE)],
	[16.6, sticksFor(4.1e8)],
	[19.4, log(USB_COUNT)]
]);
const CHAIN_END = CHAIN_START + 19.4;
const PASSES_MOON = CHAIN_START + 15.2;

/** How far the camera stands from the chain (log10 metres), and how far it has turned. */
const chainZoom = track([
	[0, 0],
	[8.6, 7.25],
	[10.6, 7.95],
	[12.2, 8.15],
	[13.6, 7.8],
	[15.0, 7.3],
	[16.7, 7.22],
	[19.8, 10]
]);
const CLOSE = 7.22;
const chainTurn = track([
	[0, 0],
	[16.7, 0],
	[18.2, 14],
	[19.8, 68]
]);

/** The whole Earth–Moon line, the chain beside it, and room below for more of them. */
function systemPose(frame: Frame, chains: number): Pose {
	const rows = smoothstep(1, 3, chains);
	const dist = chainDistance(
		frame,
		USB_CHAIN,
		frame.portrait ? lerp(0.6, 0.56, rows) : frame.short ? 0.58 : lerp(0.8, 0.76, rows)
	);
	const pose = chainPose(
		frame,
		USB_CHAIN / 2,
		dist,
		68,
		lerp(RULER.offset * 0.5, -RULER.spacing * 4.4 * 0.5, rows),
		0,
		0
	);
	// Below the text, which keeps the upper left of the frame.
	pose.shiftY = frame.portrait ? -0.05 : lerp(-0.2, -0.16, rows);
	if (frame.portrait) pose.shiftX = lerp(0.3, 0.14, rows);
	// Beside the text, where there is no room below it.
	if (frame.short) Object.assign(pose, { shiftX: 0.175, shiftY: -0.02 });
	return pose;
}

/** Share of the frame the growing chain takes up, leaving room for the text. */
const SPAN = (frame: Frame) => (frame.portrait ? 0.48 : 0.62);

function chainCamera(t: number, frame: Frame): Pose {
	const s = t - CHAIN_START;
	const close = usbPose(frame);
	const length = USB.length * 10 ** chainGrowth(s);
	const end = systemPose(frame, 1);
	const aside = frame.portrait ? end.shiftX : 0.06;
	if (s < 8.6) {
		// Everything so far stays in the picture while the Earth waits behind it.
		const fit = chainDistance(frame, length, SPAN(frame));
		const dist = Math.cbrt(close.dist ** 3 + fit ** 3);
		const wide = smoothstep(0, 1.2, log(length / USB.length));
		return chainPose(
			frame,
			length / 2,
			dist,
			lerp(-3, 0, wide),
			0,
			lerp(close.shiftX, aside, wide),
			close.shiftY
		);
	}
	// Then the camera follows the far end of the chain to the Moon, and steps back.
	const start = log(Math.cbrt(close.dist ** 3 + chainDistance(frame, 1e7, SPAN(frame)) ** 3));
	const narrow = frame.portrait ? 0 : Math.max(0, log(1.6 / frame.aspect));
	const k = smoothstep(8.6, 10.6, s);
	const out = easeInOut((s - 16.7) / 3.1);
	const dist =
		10 ** (out > 0 ? lerp(CLOSE + narrow, log(end.dist), out) : lerp(start, chainZoom(s) + narrow, k));
	const across = dist / chainDistance(frame, 1, 1);
	const head = Math.min(length + 0.1 * across, MOON_DISTANCE);
	const theta = chainTurn(s);
	// Widening fast, the frame only needs to reach its centre once it is wide enough to show it.
	const centred = out > 0 ? smoothstep(0.35, 1, out) : 0;
	return chainPose(
		frame,
		lerp(lerp(length / 2, head, k), USB_CHAIN / 2, centred),
		dist,
		theta,
		RULER.offset * 0.5 * (theta / 68) ** 1.5,
		lerp(aside, end.shiftX, k),
		lerp(close.shiftY, end.shiftY, smoothstep(8.6, 11.2, s))
	);
}

// ── Every second ────────────────────────────────────────────────────────────

const BLOCKS_AT = 5.4;
export const BLOCK_SECONDS = 24;

function blocksPose(frame: Frame, t: number): Pose {
	const k = smoothstep(BLOCKS_AT + 2, BLOCKS_AT + BLOCK_SECONDS, t);
	const width = frame.portrait ? 5.9 : 5.6;
	return {
		focus: beside(BLOCK_BEARING, frame.portrait ? 2.95 : 2.75, 0.8, 0.78),
		dist: distToFitWidth(width, frame.portrait ? 0.98 : 0.66, frame.aspect) * lerp(0.94, 1.04, k),
		quat: lookFrom(SITE, BLOCK_BEARING + lerp(-9, 5, k), lerp(13, 17, k)),
		shiftX: frame.portrait ? 0 : 0.15,
		shiftY: frame.portrait ? -0.05 : -0.04
	};
}

// ── The steps ───────────────────────────────────────────────────────────────

const w = (changes: Partial<World>): World => ({ ...REST, drivesOpacity: 0, sticksOpacity: 0, ...changes });
const ARRIVE_DRIVE = 5.8;

export const SCALE: readonly Step[] = [
	{
		id: 'traffic',
		chapter: 'scale',
		topic: 'traffic',
		enter: 2.4,
		duration: 3.2,
		hold: 4,
		packs: [],
		stills: [3.2],
		cues: [
			{ id: 'traffic.lead', from: 0.5 },
			{ id: 'traffic.figure', from: 0.9 }
		],
		subject: () => 'earth',
		compose: (_t, frame) => ({
			pose: frame.portrait
				? globePose(frame, 20, 112, Math.min(0.86, 0.55 / frame.aspect), 0, -0.14)
				: globePose(frame, 20, 112, 0.9, 0.2, 0),
			world: w({ activity: 1 })
		})
	},
	{
		id: 'question',
		chapter: 'scale',
		topic: 'devices',
		enter: ARRIVE_DRIVE,
		duration: 13,
		hold: 1,
		packs: ['site'],
		stills: [13],
		cues: [
			{ id: 'question.figure', from: 0 },
			{ id: 'question.lead', from: 0.9 }
		],
		subject: (t) => (t < 1.5 ? 'earth' : 'drive'),
		compose: (t, frame) => {
			const turn = easeInOut((t - 2) / 11);
			return {
				pose: {
					...drivePose(
						frame,
						lerp(-58, -14, turn),
						lerp(31, 24, turn),
						frame.portrait ? 0 : 0.17,
						frame.portrait ? -0.13 : -0.02
					)
				},
				world: w({ drivesOpacity: 1 })
			};
		}
	},
	{
		id: 'stack',
		chapter: 'scale',
		topic: 'stack',
		enter: 2.2,
		duration: STACK_END + 1.2,
		hold: 5,
		packs: ['site'],
		stills: [
			3.4,
			...[
				MARKS.ten,
				MARKS.person,
				MARKS.building,
				MARKS.tower,
				MARKS.airliner,
				MARKS.station,
				MARKS.orbit
			].map((m) => STACK_START + m[1]),
			STACK_END + 1.2
		],
		cues: [
			{ id: 'stack.this', from: 0.3, to: 3.9 },
			{ id: 'stack.need', from: 4.3, to: STACK_END - 0.8 },
			{ id: 'stack.count', from: 5, to: STACK_START - 0.5 },
			{ id: 'stack.result', from: STACK_END - 0.2 }
		],
		readout: { kind: 'stack', from: STACK_START - 0.3 },
		subject: (t) => (t > STACK_START + MARKS.station[1] ? 'earth' : 'drive'),
		compose: (t, frame) => {
			const drives = growth(t - STACK_START);
			const azimuth = lerp(-14, 0, smoothstep(0.5, 4, drives));
			return {
				pose: stackPose(drives, frame, azimuth),
				world: w({
					drives,
					drivesOpacity: 1,
					references: t > STACK_START - 1 ? 1 : 0,
					activity: 0.28,
					satellites: smoothstep(STACK_END - 2, STACK_END, t) * 0.6
				})
			};
		}
	},
	{
		id: 'chain',
		chapter: 'scale',
		topic: 'chain',
		enter: 5.2,
		duration: CHAIN_END + 3.4,
		hold: 4,
		packs: ['site', 'chain', 'moon'],
		stills: [5.6, CHAIN_START + 3.2, CHAIN_START + 8.6, PASSES_MOON + 1.2, CHAIN_END + 3.4],
		cues: [
			{ id: 'chain.what', from: 1.0, to: CHAIN_START + 1.2 },
			{ id: 'chain.fill', from: CHAIN_START + 1.6, to: PASSES_MOON - 2.6 },
			{ id: 'chain.reach', from: PASSES_MOON - 1 },
			{ id: 'chain.just', from: CHAIN_END + 1.8 }
		],
		readout: { kind: 'chain', from: CHAIN_START - 0.2 },
		subject: (t) => (t < CHAIN_START + 8 ? 'chain' : 'system'),
		compose: (t, frame) => ({
			pose: chainCamera(t, frame),
			world: w({
				drives: log(HDD_COUNT),
				sticks: Math.min(chainGrowth(t - CHAIN_START), log(USB_COUNT)),
				sticksOpacity: 1,
				cap: saturate((t - 4.9) / 1.3),
				activity: 0.3,
				satellites: 0
			})
		})
	},
	{
		id: 'multiply',
		chapter: 'scale',
		topic: 'year',
		enter: 2.4,
		duration: 9,
		hold: 5,
		packs: ['site', 'chain', 'moon'],
		stills: [9],
		cues: [
			{ id: 'multiply.by', from: 0.2 },
			{ id: 'multiply.year', from: 7.2 }
		],
		subject: () => 'system',
		compose: (t, frame) => ({
			pose: systemPose(frame, 10),
			world: w({
				drives: log(HDD_COUNT),
				sticks: log(USB_COUNT),
				sticksOpacity: 1,
				chains: 1 + (CHAINS - 1) * easeInOut((t - 1.8) / 5.2),
				activity: 0.3,
				satellites: 0
			})
		})
	},
	{
		id: 'second',
		chapter: 'scale',
		topic: 'second',
		enter: 5.2,
		duration: BLOCKS_AT + BLOCK_SECONDS + 1,
		hold: 0,
		packs: ['site'],
		stills: [BLOCKS_AT + 1, BLOCKS_AT + 8, BLOCKS_AT + BLOCK_SECONDS + 1],
		cues: [
			{ id: 'second.figure', from: 0.6 },
			{ id: 'second.every', from: BLOCKS_AT - 0.5 }
		],
		subject: () => 'blocks',
		compose: (t, frame) => ({
			pose: blocksPose(frame, t),
			world: w({
				drives: 0,
				blocks: Math.max(0.002, Math.min(BLOCK_SECONDS, t - BLOCKS_AT)),
				references: 1,
				activity: 0.3
			})
		})
	}
];

/** Seconds after entering the step at which the session counter is introduced. */
export const COUNTER_AT = BLOCKS_AT + 6;
