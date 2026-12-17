/**
 * Compare the share of average monthly income first, then the working time at the median wage.
 * Operator offers and fixed-line prices are separate tables in the notes.
 */
import data from '../data/divide-cost.json';
import { MONEY_STILL, type Money } from '../divide/money';
import {
	BAR,
	barZ,
	CLOCK,
	clockAt,
	clockTop,
	onFloor,
	targetHalf,
	targetX,
	WORK
} from '../divide/money-layout';
import { DIVIDE_STILL } from '../divide/state';
import type { Pose } from '../world/pose';
import { hub } from './divide-common';
import type { Frame } from './frame';
import { type Corner, fitCorners, type Room, roomFor } from './plates';
import { down, pacing, ramp, travel, up } from './space-poses';
import type { Mark, Step } from './step';

type Picture = ReturnType<Step['compose']>;

// ── What the steps share ────────────────────────────────────────────────────

/** The people fade while the camera goes down to the chart and return after the clocks. */
function picture(frame: Frame, pose: Pose, money: Partial<Money>, quiet: number): Picture {
	const between = hub(frame);
	const divide = between.divide ?? DIVIDE_STILL;
	const people = between.space?.people;
	const humanity = divide.humanity;
	return {
		...between,
		pose,
		...(between.space && people
			? { space: { ...between.space, people: { ...people, presence: people.presence * (1 - quiet) } } }
			: {}),
		divide: {
			...divide,
			humanity: { ...humanity, presence: humanity.presence * (1 - quiet) },
			money: { ...MONEY_STILL, ...money }
		}
	};
}

/** Rows of clocks: one on wide windows, two on tall ones; the drawing counts them the same way. */
const rowsFor = (frame: Frame) => (frame.portrait ? 2 : 1);

/** Remembers a camera for each size of window: they take some work and are asked for every frame. */
function perFrame<T>(make: (frame: Frame) => T): (frame: Frame) => T {
	const made = new Map<string, T>();
	return (frame) => {
		const key = `${frame.width}x${frame.height}`;
		let value = made.get(key);
		if (value === undefined) {
			if (made.size > 8) made.clear();
			made.set(key, (value = make(frame)));
		}
		return value;
	};
}

// ── 1: A month of income ──────────────────────────────────────────────────

const INCOME_AT = {
	dive: [0.4, 5.6],
	bars: [5, 7.4],
	target: [7.6, 8.6],
	end: 13.6
} as const;

const chartView = perFrame((frame): Pose => {
	const room = roomFor(frame, false);
	// Leave the group names to the left and the target label above the line.
	const left = room.left + Math.min(0.45, (frame.width < 700 ? 150 : 184) / frame.width);
	const half = targetHalf(frame.portrait);
	const corners: Corner[] = [
		[BAR.left, BAR.height, -half],
		[BAR.left + BAR.width, BAR.height, half]
	];
	return fitCorners(frame, corners, [0, BAR.height, 0], 0, 90, {
		...room,
		left,
		top: room.top + 42 / frame.height
	});
});

const INCOME_MARKS: Mark[] = ([false, true] as const).flatMap((tall): Mark[] => {
	const on = tall ? 'tall' : 'wide';
	const to = INCOME_AT.end + 1;
	return [
		...data.income.groups.map((g, i): Mark => ({
			id: `cost-group-${g.id}`,
			at: onFloor(BAR.left, BAR.height, barZ(i, tall)),
			side: 'left',
			reach: 0.14,
			from: INCOME_AT.bars[1],
			to,
			on
		})),
		{
			id: 'cost-target',
			at: onFloor(targetX, BAR.height, -targetHalf(tall) - 0.12),
			flat: 'tag',
			from: INCOME_AT.target[0],
			to,
			on
		}
	];
});

// ── 2: Working time ─────────────────────────────────────────────────────────

const CLOCK_CORNERS = (rows: number): Corner[] =>
	WORK.flatMap((w, i) => {
		const [x, , z] = clockAt(i, rows);
		const r = CLOCK.radius;
		return [
			[x - r, 0, z - r],
			[x + r, 0, z + r],
			[x - r, clockTop(w.minutes), z + r],
			[x + r, clockTop(w.minutes), z - r]
		] as Corner[];
	});

function clockRoom(frame: Frame): Room {
	const room = roomFor(frame, false);
	return frame.portrait
		? { ...room, top: Math.max(room.top, 0.4), bottom: room.bottom - 0.12 }
		: { ...room, top: room.top + 0.1, bottom: room.bottom - 0.04 };
}

const clockView = perFrame((frame): Pose => {
	const rows = rowsFor(frame);
	return fitCorners(
		frame,
		CLOCK_CORNERS(rows),
		[0, 0.12, 0],
		frame.portrait ? -6 : -10,
		frame.portrait ? 30 : 24,
		clockRoom(frame)
	);
});

/** Moments of the last step before the clocks have wound, which decide the rest. */
const WIND = {
	ask: 0.5,
	move: [0.3, 3.2],
	clocks: [1.2, 2.8],
	bars: [0.3, 1.6],
	from: 3.4,
	/** Minutes a second at first and at last, and how long the clocks take to speed up. */
	pace: { from: 14, to: 260, over: 4.5 }
} as const;

/** Minutes wound on every clock at a moment. */
const woundAt = (t: number) =>
	t <= WIND.from ? 0 : pacing(t - WIND.from, WIND.pace.from, WIND.pace.to, WIND.pace.over);

/** The moment at which `minutes` have been wound. */
function windsTo(minutes: number): number {
	let a: number = WIND.from;
	let b = a + 60;
	for (let i = 0; i < 50; i++) {
		const m = (a + b) / 2;
		if (woundAt(m) >= minutes) b = m;
		else a = m;
	}
	return b;
}

const TOLD = windsTo(Math.max(...WORK.map((w) => w.minutes))) + 0.5;
const WORK_AT = {
	...WIND,
	/** All clocks have stopped and the sentence says what they show. */
	told: TOLD,
	stop: TOLD + 0.6,
	/** Back to the picture between scenes. */
	back: [TOLD + 3.2, TOLD + 7.4],
	end: TOLD + 8.8
} as const;

export const workMark = (iso3: string) => `cost-work-${iso3.toLowerCase()}`;

/**
 * On tall windows the names of the front row hang below their clocks, clear of the row behind, every
 * other one lower so that neighbours do not meet.
 */
const WORK_MARKS: Mark[] = WORK.flatMap((w, i) =>
	([1, 2] as const).map((rows): Mark => {
		const [x, , z] = clockAt(i, rows);
		const front = rows === 2 && z > 0;
		return {
			id: workMark(w.iso3),
			at: onFloor(x, front ? 0 : clockTop(w.minutes) + 0.01, z),
			from: windsTo(w.minutes) + 0.15,
			to: WORK_AT.back[0] + 0.8,
			on: rows === 1 ? 'wide' : 'tall',
			...(front ? { side: 'below' as const, reach: i % 2 ? 1 : 2.4 } : {})
		};
	})
);

function workPose(frame: Frame, t: number): Pose {
	const [from, to] = WORK_AT.back;
	if (t < from) return travel(chartView(frame), clockView(frame), ramp(t, ...WORK_AT.move));
	return travel(clockView(frame), hub(frame).pose, ramp(t, from, to), [0.45, 0.95]);
}

// ── The steps ───────────────────────────────────────────────────────────────

const FLOOR: Step['packs'] = ['divide-humanity', 'site', 'divide-money'];

export const COST: readonly Step[] = [
	{
		id: 'cost-income',
		chapter: 'divide',
		topic: 'divide-cost-income',
		enter: 0.4,
		duration: INCOME_AT.end,
		hold: 2,
		packs: FLOOR,
		stops: [INCOME_AT.end],
		cues: [
			{ id: 'cost.basket', from: 0.3 },
			{ id: 'cost.twenty', from: INCOME_AT.target[1] }
		],
		marks: INCOME_MARKS,
		subject: (t) => (t < INCOME_AT.dive[0] + 3 ? 'earth' : 'plates'),
		compose(t, frame) {
			const pose = travel(hub(frame).pose, chartView(frame), ramp(t, ...INCOME_AT.dive), [0.05, 0.55]);
			const money = {
				presence: up(t, 0, 1),
				bars: up(t, ...INCOME_AT.bars),
				target: ramp(t, ...INCOME_AT.target)
			};
			return picture(frame, pose, money, up(t, 0, 1.6));
		}
	},
	{
		id: 'cost-work',
		chapter: 'divide',
		topic: 'divide-cost-work',
		enter: 0.4,
		duration: WORK_AT.end,
		hold: 4,
		packs: FLOOR,
		stops: [WORK_AT.stop, WORK_AT.end],
		cues: [
			{ id: 'cost.work', from: WORK_AT.ask, to: WORK_AT.back[0] + 0.6 },
			{ id: 'cost.employee', from: WORK_AT.told - 0.3, to: WORK_AT.back[0] + 0.6 },
			{ id: 'cost.close', from: WORK_AT.back[1] - 0.4 }
		],
		marks: WORK_MARKS,
		subject: (t) => (t < WORK_AT.back[0] + 2 ? 'plates' : 'earth'),
		compose(t, frame) {
			const [from, to] = WORK_AT.back;
			// Once the clocks have gone, nothing of the scene is left, not even numbers.
			const money: Partial<Money> =
				t >= to
					? {}
					: {
							presence: down(t, from, from + 1.4),
							bars: down(t, ...WORK_AT.bars),
							target: down(t, ...WORK_AT.bars),
							clocks: up(t, ...WORK_AT.clocks),
							minutes: woundAt(t)
						};
			return picture(frame, workPose(frame, t), money, down(t, to - 2.4, to));
		}
	}
];

/** For the tests: the moments that the text and the drawing depend on. */
export const COST_TIMES = { INCOME_AT, WORK_AT, woundAt, windsTo } as const;
