/** First part of the tour: how much is a zettabyte? */
import {
	CRUISE_ALTITUDE,
	EARTH_RADIUS,
	HDD,
	HDD_COUNT,
	HDD_YEAR,
	ISS_ALTITUDE,
	LOW_ORBIT_LIMIT,
	TAIPEI_101
} from '../physics/facts';
import { BLOCK_BEARING, SITE, beside } from '../world/layout';
import { easeInOut, lerp, lookFrom, smoothstep, track } from '../world/math';
import { distToFitHeight, distToFitWidth, type Pose } from '../world/pose';
import { REST, type World } from '../world/state';
import { drivePose, type Frame, globePose, textEnd } from './frame';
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

/** The camera on a stack of `10 ** logDrives` drives. The ending of the tour uses it again. */
export function stackPose(logDrives: number, frame: Frame, azimuth: number): Pose {
	const height = HDD.height * 10 ** logDrives;
	const single = drivePose(frame, azimuth, 0, 0, 0);
	// Nearly all of the frame height goes to the stack; the rest keeps the ground in view.
	const share = frame.portrait ? 0.5 : 0.66;
	// In a low window the buttons need a larger part of it.
	const room = frame.portrait ? 0.07 : frame.short ? 0.02 : 0.14;
	const beside = frame.portrait ? distToFitWidth(height * company(logDrives), 0.97, frame.aspect) : 0;
	const planet = smoothstep(5.6, 7.3, log(height));
	const span = height + planet * 2 * EARTH_RADIUS;
	// On tall screens the top of the whole stack stays below the figures.
	const fit = Math.max(distToFitHeight(span, share + planet * room), beside);
	const dist = Math.cbrt(single.dist ** 3 + fit ** 3);
	const middle = lerp(height / 2, (height - 2 * EARTH_RADIUS) / 2, planet);
	const lone = 1 - smoothstep(0.2, 2, logDrives);
	const alone = Math.max(lone, planet);
	// The apartment building is the widest companion; the stack moves over for it.
	const wide = smoothstep(2.1, 2.9, logDrives) * (1 - smoothstep(3.05, 3.9, logDrives));
	// A name stands to the right of the line on tall screens.
	const shiftX = frame.portrait
		? lerp(lerp(-0.26, 0, lone), -0.2, planet)
		: lerp(0.03, 0.17, alone) - 0.11 * wide;
	return {
		focus: beside0(middle),
		dist,
		quat: lookFrom(SITE, BLOCK_BEARING + azimuth, elevation(logDrives)),
		shiftX,
		shiftY: frame.portrait
			? lerp(-0.13, -0.14, planet)
			: lerp(-0.01, -0.02, lone) + (frame.short ? 0.055 * planet : 0)
	};
}
const beside0 = (up: number) => beside(BLOCK_BEARING, 0, 0, up);

// ── A whole year ────────────────────────────────────────────────────────────

/** When, in the last but one step, the stack grows from one zettabyte to those of a year. */
const GROWS = [1.8, 7] as const;
const yearGrowth = (t: number) =>
	lerp(log(HDD_COUNT), log(HDD_YEAR), easeInOut((t - GROWS[0]) / (GROWS[1] - GROWS[0])));

// ── Every second ────────────────────────────────────────────────────────────

const BLOCKS_AT = 3.8;
/** One row of drives, with a new group every second. */
export const BLOCK_SECONDS = 6;
const BLOCKS_END = BLOCKS_AT + BLOCK_SECONDS + 0.2;

function blocksPose(frame: Frame, t: number): Pose {
	const k = smoothstep(BLOCKS_AT, BLOCKS_AT + BLOCK_SECONDS, t);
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

/** The globe of the first picture, beside its sentence and its large number. The ending returns to it. */
export function figurePose(frame: Frame, lat = 20, lon = 112): Pose {
	// On a tall screen the globe stands between the figure and the buttons.
	const top = textEnd(frame, [2], true) + 0.02;
	const room = Math.min(0.94 - top, 0.97 * frame.aspect);
	return frame.portrait
		? globePose(frame, lat, lon, room / Math.min(1, 1.13 * frame.aspect), 0, 0.5 - (top + 0.94) / 2)
		: globePose(frame, lat, lon, 0.9, 0.2, 0);
}

const w = (changes: Partial<World>): World => ({ ...REST, drivesOpacity: 0, ...changes });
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
		stops: [3.2],
		cues: [
			{ id: 'traffic.lead', from: 0.5 },
			{ id: 'traffic.figure', from: 0.9 }
		],
		subject: () => 'earth',
		compose: (_t, frame) => ({ pose: figurePose(frame), world: w({ activity: 1 }) })
	},
	{
		id: 'question',
		chapter: 'scale',
		topic: 'devices',
		enter: ARRIVE_DRIVE,
		duration: 10,
		hold: 1,
		packs: ['site'],
		stops: [10],
		cues: [{ id: 'question.lead', from: 0.9 }],
		subject: (t) => (t < 1.5 ? 'earth' : 'drive'),
		compose: (t, frame) => {
			const turn = easeInOut((t - 2) / 8);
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
		duration: STACK_END + 3,
		hold: 4,
		packs: ['site'],
		stops: [
			3.8,
			STACK_START - 0.6,
			...[MARKS.person, MARKS.building, MARKS.tower, MARKS.airliner, MARKS.station, MARKS.orbit].map(
				(m) => STACK_START + m[1]
			),
			STACK_END + 3
		],
		cues: [
			{ id: 'stack.this', from: 0.3, to: 3.9 },
			{ id: 'stack.need', from: 4.3, to: STACK_END - 0.8 },
			{ id: 'stack.count', from: 5, to: STACK_START - 0.5 },
			{ id: 'stack.result', from: STACK_END - 0.2 },
			{ id: 'stack.just', from: STACK_END + 1.8 }
		],
		readout: { from: STACK_START - 0.3 },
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
		id: 'multiply',
		chapter: 'scale',
		topic: 'year',
		enter: 2.4,
		duration: 9,
		hold: 5,
		packs: ['site'],
		stops: [9],
		cues: [
			{ id: 'multiply.by', from: 0.2 },
			{ id: 'multiply.year', from: GROWS[1] + 0.2 }
		],
		readout: { from: 0 },
		subject: () => 'earth',
		compose: (t, frame) => {
			const drives = yearGrowth(t);
			return {
				pose: stackPose(drives, frame, 0),
				world: w({
					drives,
					drivesOpacity: 1,
					references: 1,
					activity: 0.28,
					satellites: 0.6 * (1 - smoothstep(GROWS[0], GROWS[0] + 2, t))
				})
			};
		}
	},
	{
		id: 'second',
		chapter: 'scale',
		topic: 'second',
		enter: BLOCKS_AT - 0.2,
		duration: BLOCKS_END,
		hold: 0,
		packs: ['site'],
		stops: [BLOCKS_END],
		cues: [
			{ id: 'second.every', from: 0.5 },
			{ id: 'second.figure', from: 1.1 }
		],
		marks: [{ id: 'second', at: 'blocks:first', from: BLOCKS_AT + 0.9, to: 99 }],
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
export const COUNTER_AT = BLOCKS_AT + 1.6;
