/**
 * Scene 03 of Part 08, "How much does the Internet cost?": its steps. SPEC §10.
 *
 * 1. `cost-ten`: what about USD 10 buys. The camera turns east around the Earth, from Asia over the
 *    Pacific to the Americas and back over Europe and Africa to the picture between scenes; at each
 *    country of the test the gigabytes rise as cubes of one gigabyte, or an empty place stays.
 * 2. `cost-home`: the cubes sink; a home connection is paid every month, compared only within ITU's
 *    group of similar plans.
 * 3. `cost-income`: the same money is not worth the same everywhere. Down to the floor of "Who is
 *    using it?", where a month of average income lies as a thousand blocks, and the price of mobile
 *    data takes 4, 12, 28 and 80 of them in the four income groups.
 * 4. `cost-work`: clocks wind up the minutes of work for one month of mobile data in eight economies,
 *    and the camera goes back to the Earth.
 *
 * The scene begins and ends at `hub`. Every number comes from `data/divide-cost.json`, written by
 * `scripts/part-08/build_cost.py` from the tables of the research.
 */
import { Vector3 } from 'three';
import data from '../data/divide-cost.json';
import { MONEY_STILL, type Money } from '../divide/money';
import {
	ACROSS,
	aboveGround,
	BLOCK,
	blockAt,
	CLOCK,
	clockAt,
	clockTop,
	CUBE,
	FIELD,
	HOME,
	onFloor,
	pileHeight,
	RISE,
	TEN,
	type TenPlace,
	type RegionId,
	targetLine,
	WORK
} from '../divide/money-layout';
import { DIVIDE_STILL } from '../divide/state';
import { EARTH_RADIUS } from '../physics/facts';
import { roomBeside } from '../travel/camera';
import { globeFrame } from '../world/layout';
import { DEG, lerp, lookFrom, surfaceFrame } from '../world/math';
import { FOV_DEG, type Pose } from '../world/pose';
import { hub } from './divide-common';
import type { Frame } from './frame';
import { type Corner, fitCorners, type Room, roomFor } from './plates';
import { down, pacing, ramp, travel, up } from './space-poses';
import type { Mark, Step, Where } from './step';

type Picture = ReturnType<Step['compose']>;

// ── What the steps share ────────────────────────────────────────────────────

/**
 * The picture between scenes with this scene's drawing in it, and the people leaving by `quiet`
 * (0 as they are, 1 gone), so that the cubes and names can be read; they come back at the end.
 */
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

const HALF_TAN = Math.tan((FOV_DEG / 2) * DEG);

/** The nearest camera with this orientation that shows some points, in Earth-centred metres, inside a room. */
function fitWorld(
	frame: Frame,
	points: readonly Vector3[],
	focus: Vector3,
	quat: Pose['quat'],
	room: Room
): Pose {
	const right = new Vector3(1, 0, 0).applyQuaternion(quat);
	const upward = new Vector3(0, 1, 0).applyQuaternion(quat);
	const back = new Vector3(0, 0, 1).applyQuaternion(quat);
	const d = new Vector3();
	const corners = points.map((p) => {
		d.copy(p).sub(focus);
		return [d.dot(right), d.dot(upward), d.dot(back)] as const;
	});
	const reach = (dist: number) => {
		let [l, r, b, t] = [Infinity, -Infinity, Infinity, -Infinity];
		for (const [x, y, z] of corners) {
			const depth = Math.max(dist - z, 1);
			const u = x / depth / (2 * HALF_TAN * frame.aspect);
			const v = y / depth / (2 * HALF_TAN);
			[l, r, b, t] = [Math.min(l, u), Math.max(r, u), Math.min(b, v), Math.max(t, v)];
		}
		return { l, r, b, t };
	};
	let [near, far] = [1e5, 1e9];
	for (let i = 0; i < 60; i++) {
		const dist = Math.sqrt(near * far);
		const s = reach(dist);
		if (s.r - s.l <= room.right - room.left && s.t - s.b <= room.bottom - room.top) far = dist;
		else near = dist;
	}
	const s = reach(far);
	return {
		focus: focus.clone(),
		dist: far,
		quat: quat.clone(),
		shiftX: (room.left + room.right) / 2 - 0.5 - (s.l + s.r) / 2,
		shiftY: 0.5 - (room.top + room.bottom) / 2 - (s.b + s.t) / 2
	};
}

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

// ── 1: What about USD 10 buys ───────────────────────────────────────────────

/** Where the camera looks at a part of the world from: a place on the ground, and its bearing and height. */
interface Look {
	lat: number;
	lon: number;
	az: number;
	el: number;
}

/**
 * On tall windows Asia is seen from the south-west and lower down: the line from India to Japan runs
 * up the window instead of across it, so the whole is larger. The Americas are seen from high enough
 * that Washington is not at the edge of the Earth.
 */
const LOOK: Record<Exclude<RegionId, 'europe'>, { wide: Look; tall: Look }> = {
	asia: { wide: { lat: 22, lon: 110, az: 184, el: 58 }, tall: { lat: 16, lon: 108, az: 214, el: 42 } },
	americas: { wide: { lat: 12, lon: -76, az: 172, el: 66 }, tall: { lat: 8, lon: -74, az: 172, el: 58 } }
};

/** Room left above each pile for its name, in metres at the size of the Earth. */
const NAME_ROOM = 900e3;

const regionView = (region: keyof typeof LOOK) =>
	perFrame((frame): Pose => {
		const look = LOOK[region][frame.portrait ? 'tall' : 'wide'];
		const ground = surfaceFrame(look.lat, look.lon, EARTH_RADIUS);
		const quat = lookFrom(ground, look.az, look.el);
		const points: Vector3[] = [];
		for (const place of TEN.filter((p) => p.region === region)) {
			const [halfEast, halfNorth] = place.pile.half.map((h) => h * CUBE) as [number, number];
			const local = surfaceFrame(place.lat, place.lon, EARTH_RADIUS);
			for (const [e, n] of [
				[-1, -1],
				[1, -1],
				[-1, 1],
				[1, 1]
			] as const)
				points.push(
					local.origin
						.clone()
						.addScaledVector(local.east, e * halfEast)
						.addScaledVector(local.north, n * halfNorth)
				);
			points.push(aboveGround(place.lat, place.lon, pileHeight(place) + NAME_ROOM));
		}
		const room = roomBeside(frame);
		// Names stand to the right of their poles; on tall windows they move left where they must.
		const named = frame.portrait
			? { ...room, left: room.left + 0.06, right: room.right - 0.03 }
			: { ...room, right: room.right - 0.1 };
		return fitWorld(frame, points, ground.origin, quat, named);
	});

/** Moments of the first step. */
const TEN_AT = {
	question: 0.5,
	/** The question has been asked. */
	asked: 2.8,
	asia: { move: [2.8, 6.0], grow: [5.4, 10.0], stop: 11.0 },
	/** Over the Pacific the camera passes the whole Earth without stopping. */
	pacific: [11.0, 14.0],
	americas: { move: [13.0, 16.4], grow: [16.0, 18.4], stop: 19.4 },
	/** Back to the picture between scenes, which shows Europe, Africa and Asia. */
	home: { move: [19.4, 23.4], grow: [21.2, 23.0] },
	end: 25.4
} as const;

/** The whole Earth over the Pacific, on the way from Asia to the Americas. */
const PACIFIC = { lat: 12, lon: 196 } as const;
const pacificView = perFrame((frame): Pose => {
	const between = hub(frame).pose;
	return { ...between, quat: lookFrom(globeFrame, -PACIFIC.lon, PACIFIC.lat) };
});

/** The camera of the first step: two movements overlap where it passes the Pacific. */
function tenPose(frame: Frame, t: number): Pose {
	const start = hub(frame).pose;
	const { asia, pacific, americas, home } = TEN_AT;
	if (t < asia.move[1]) return travel(start, regionView('asia')(frame), ramp(t, ...asia.move));
	if (t < americas.move[0])
		return travel(regionView('asia')(frame), pacificView(frame), ramp(t, ...pacific), [0, 0.9]);
	if (t < home.move[0]) {
		const crossing = travel(regionView('asia')(frame), pacificView(frame), ramp(t, ...pacific), [0, 0.9]);
		return travel(crossing, regionView('americas')(frame), ramp(t, ...americas.move));
	}
	return travel(regionView('americas')(frame), start, ramp(t, ...home.move));
}

/** Gigabytes grown in each place of a part of the world: the small piles are complete first. */
const MOST: Record<RegionId, number> = { asia: 0, americas: 0, europe: 0 };
for (const place of TEN) MOST[place.region] = Math.max(MOST[place.region], place.gb, 1);
const POWER = 2;
const grownAt = (t: number, [from, to]: readonly [number, number], most: number) =>
	most * ramp(t, from, to) ** POWER;
/** The moment at which a pile of `gb` is complete. */
const completeAt = ([from, to]: readonly [number, number], most: number, gb: number) =>
	from + (to - from) * Math.min(1, Math.max(gb, 1) / most) ** (1 / POWER);

const GROW: Record<RegionId, readonly [number, number]> = {
	asia: TEN_AT.asia.grow,
	americas: TEN_AT.americas.grow,
	europe: TEN_AT.home.grow
};

/** All piles complete, as the later steps keep them while they are gone, so that going back blends cleanly. */
const SETTLED: Partial<Money> = {
	presence: 1,
	asia: MOST.asia,
	americas: MOST.americas,
	europe: MOST.europe
};

function tenMoney(t: number): Partial<Money> {
	return {
		presence: up(t, 0, 0.4),
		globe: up(t, TEN_AT.asked - 0.2, TEN_AT.asked + 0.6),
		asia: grownAt(t, GROW.asia, MOST.asia),
		americas: grownAt(t, GROW.americas, MOST.americas),
		europe: grownAt(t, GROW.europe, MOST.europe)
	};
}

/** Until when each name of the first step stands: those of Asia go before the Americas, but India's stays. */
const TEN_UNTIL: Record<RegionId, number> = {
	asia: TEN_AT.asia.stop + 0.6,
	americas: TEN_AT.americas.stop + 0.8,
	europe: TEN_AT.end + 1
};

/** Ids of the names of the first step: `cost-ten-ind` and so on. */
export const tenMark = (iso3: string) => `cost-ten-${iso3.toLowerCase()}`;
/** Where a pile's name stands: just above its top, or on the ground at an empty place. */
const atPile = (place: TenPlace): Where => ({
	lat: place.lat,
	lon: place.lon,
	up: pileHeight(place) + 0.3 * CUBE
});

/** Names that hang below their place, where the one above would cross a neighbour. */
const BELOW = new Set(['SGP', 'BRA', 'ZAF']);

/** Tall windows leave little room between the names of Asia; Thailand's stands left of its pile. */
const LEFT_TALL = new Set(['THA']);

/**
 * Names are given room in the order of their marks: from north to south, as those nearest the top of
 * the Earth have the fewest places to go on short windows.
 */
const northFirst = <T extends { lat: number }>(list: readonly T[]) => [...list].sort((a, b) => b.lat - a.lat);

const TEN_MARKS: Mark[] = northFirst(TEN).flatMap((place): Mark[] => {
	const mark: Mark = {
		id: tenMark(place.iso3),
		at: atPile(place),
		from: completeAt(GROW[place.region], MOST[place.region], place.gb) + 0.3,
		to: place.iso3 === 'IND' ? TEN_UNTIL.europe : TEN_UNTIL[place.region],
		...(BELOW.has(place.iso3) ? { side: 'below' as const } : {})
	};
	return LEFT_TALL.has(place.iso3)
		? [
				{ ...mark, on: 'wide' },
				{ ...mark, on: 'tall', side: 'left' }
			]
		: [mark];
});

// ── 2: A home connection ────────────────────────────────────────────────────

export const homeMark = (iso3: string) => `cost-home-${iso3.toLowerCase()}`;

const HOME_AT = { sink: [0.2, 1.6], names: 1.6, end: 5.2 } as const;

/** On short wide windows Germany's name hangs below it, where India's would stand: India's hangs too. */
const BELOW_WIDE = new Set(['IND']);

const HOME_MARKS: Mark[] = northFirst(HOME.map((h) => ({ ...h, lat: h.place[0]! }))).flatMap(
	(h, i): Mark[] => {
		const mark: Mark = {
			id: homeMark(h.iso3),
			at: { lat: h.place[0]!, lon: h.place[1]!, up: 0 },
			from: HOME_AT.names + 0.15 * i,
			to: HOME_AT.end + 1,
			...(BELOW.has(h.iso3) ? { side: 'below' as const } : {})
		};
		return BELOW_WIDE.has(h.iso3)
			? [
					{ ...mark, on: 'wide', side: 'below' },
					{ ...mark, on: 'tall' }
				]
			: [mark];
	}
);

// ── 3: A month of income ────────────────────────────────────────────────────

const GROUPS = data.income.groups;
const TARGET = targetLine(data.income.target.units);

/** Corners of the field of blocks, with the line of the target, on the floor of the plates. */
const FIELD_CORNERS: Corner[] = [-1, 1].flatMap((x) =>
	[-1, 1].flatMap((z) =>
		[0, BLOCK.height + RISE].map((y): Corner => [x * (FIELD.width / 2 + 0.1), y, z * (FIELD.depth / 2)])
	)
);

/**
 * Room for the field: below the sentences on tall windows, which take more of a tablet than of a
 * phone, and some more for the names in front of it.
 */
function fieldRoom(frame: Frame): Room {
	const room = roomFor(frame, false);
	return frame.portrait
		? { ...room, top: Math.max(room.top, frame.aspect > 0.6 ? 0.5 : 0.43), bottom: room.bottom - 0.12 }
		: { ...room, bottom: room.bottom - 0.08 };
}

/**
 * The field from in front. On tall windows from lower down: the far rows come closer together and the
 * near ones, which the prices take, are as wide as the window.
 */
const fieldView = perFrame((frame): Pose =>
	fitCorners(frame, FIELD_CORNERS, [0, 0, 0], 0, frame.portrait ? 34 : 46, fieldRoom(frame))
);

const INCOME_AT = {
	worth: 0.4,
	stop: 2.8,
	dive: [2.8, 8.0],
	field: [6.8, 9.0],
	counted: 10.0,
	/** Each group: when its blocks begin to be taken and when they all are. */
	groups: [
		[10.6, 11.4],
		[12.0, 12.9],
		[13.5, 14.5],
		[15.1, 16.9]
	],
	target: [17.4, 18.4],
	end: 20.0
} as const;

/** Blocks taken at a moment: each group adds its own to those before. */
function takenAt(t: number): number {
	let taken = 0;
	GROUPS.forEach((g, i) => {
		const [from, to] = INCOME_AT.groups[i]!;
		taken = lerp(taken, g.units, up(t, from, to));
	});
	return taken;
}

export const groupMark = (id: string) => `cost-group-${id}`;
/** The last block that a group's price takes, from the near edge. */
const lastOf = (units: number) => blockAt(units - 1);

/**
 * Where the names of the field stand on tall windows, where there is no room beside it: the groups
 * whose blocks end in the first row hang below it, the others stand over the field, each at its own
 * height so that none covers another.
 */
const TALL_GROUP: Record<string, Pick<Mark, 'side' | 'reach'>> = {
	high: { side: 'below' },
	upperMiddle: { side: 'below' },
	lowerMiddle: { reach: 1 },
	low: { reach: 2 }
};

const INCOME_MARKS: Mark[] = [
	...GROUPS.flatMap((g, i): Mark[] => {
		const [x, , z] = lastOf(g.units);
		const mark = {
			id: groupMark(g.id),
			at: onFloor(x, BLOCK.height + RISE, z),
			from: INCOME_AT.groups[i]![1] + 0.1,
			to: INCOME_AT.end + 1
		};
		// The last group fills whole rows and is named at their end; the others hang in front of the field.
		const whole = g.units % ACROSS === 0;
		return [
			{ ...mark, side: whole ? 'right' : 'below', on: 'wide' },
			{ ...mark, ...TALL_GROUP[g.id], on: 'tall' }
		];
	}),
	// The target is named at the start of its line, beside the field on wide windows and over it on tall ones.
	{
		id: 'cost-target',
		at: onFloor(TARGET.from, TARGET.y, TARGET.z),
		from: INCOME_AT.target[1],
		to: INCOME_AT.end + 1,
		side: 'left',
		on: 'wide'
	},
	{
		id: 'cost-target',
		at: onFloor(lerp(TARGET.from, TARGET.to, 0.1), TARGET.y, TARGET.z),
		from: INCOME_AT.target[1],
		to: INCOME_AT.end + 1,
		on: 'tall'
	}
];

function incomePose(frame: Frame, t: number): Pose {
	return travel(hub(frame).pose, fieldView(frame), ramp(t, ...INCOME_AT.dive), [0.05, 0.55]);
}

// ── 4: Working time ─────────────────────────────────────────────────────────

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
	field: [0.3, 1.6],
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
	if (t < from) return travel(fieldView(frame), clockView(frame), ramp(t, ...WORK_AT.move));
	return travel(clockView(frame), hub(frame).pose, ramp(t, from, to), [0.45, 0.95]);
}

// ── The steps ───────────────────────────────────────────────────────────────

/** The people of the picture between scenes are drawn by `divide-humanity`. */
const GLOBE: Step['packs'] = ['divide-humanity', 'divide-money'];
const FLOOR: Step['packs'] = ['divide-humanity', 'site', 'divide-money'];

export const COST: readonly Step[] = [
	{
		id: 'cost-ten',
		chapter: 'divide',
		topic: 'divide-cost-ten',
		enter: 0.4,
		duration: TEN_AT.end,
		hold: 4,
		packs: GLOBE,
		stops: [TEN_AT.asked, TEN_AT.asia.stop, TEN_AT.americas.stop, TEN_AT.end],
		cues: [
			{ id: 'cost.question', from: TEN_AT.question, to: TEN_AT.asked + 0.6 },
			{ id: 'cost.budget', from: TEN_AT.question + 0.5, to: TEN_AT.asked + 0.6 },
			{ id: 'cost.cube', from: TEN_AT.asia.grow[0] + 0.2, to: TEN_AT.asia.stop + 0.6 },
			{ id: 'cost.empty', from: TEN_AT.asia.grow[1] - 1.2, to: TEN_AT.asia.stop + 0.6 },
			{ id: 'cost.cents', from: TEN_AT.americas.grow[0] + 0.4, to: TEN_AT.americas.stop + 0.6 },
			{ id: 'cost.same', from: TEN_AT.home.move[1] }
		],
		marks: TEN_MARKS,
		subject: () => 'earth',
		compose(t, frame) {
			const quiet = up(t, TEN_AT.asked - 0.4, TEN_AT.asked + 1.2);
			return picture(frame, tenPose(frame, t), tenMoney(t), quiet);
		}
	},
	{
		id: 'cost-home',
		chapter: 'divide',
		topic: 'divide-cost-home',
		enter: 0.4,
		duration: HOME_AT.end,
		hold: 3,
		packs: GLOBE,
		stops: [HOME_AT.end],
		cues: [
			{ id: 'cost.home', from: 0.3 },
			{ id: 'cost.home-range', from: HOME_AT.names + 0.6 }
		],
		marks: HOME_MARKS,
		subject: () => 'earth',
		compose(t, frame) {
			return picture(frame, hub(frame).pose, { ...SETTLED, globe: down(t, ...HOME_AT.sink) }, 1);
		}
	},
	{
		id: 'cost-income',
		chapter: 'divide',
		topic: 'divide-cost-income',
		enter: 0.4,
		duration: INCOME_AT.end,
		hold: 4,
		packs: FLOOR,
		stops: [INCOME_AT.stop, INCOME_AT.counted, INCOME_AT.end],
		cues: [
			{ id: 'cost.worth', from: INCOME_AT.worth, to: INCOME_AT.stop + 0.6 },
			{ id: 'cost.income', from: INCOME_AT.field[1] - 0.6 },
			{ id: 'cost.units', from: INCOME_AT.field[1] - 0.3, to: INCOME_AT.groups[0][0] },
			{ id: 'cost.basket', from: INCOME_AT.groups[0][0] },
			{ id: 'cost.twenty', from: INCOME_AT.target[1] + 0.2 }
		],
		marks: INCOME_MARKS,
		subject: (t) => (t < INCOME_AT.dive[0] + 3 ? 'earth' : 'plates'),
		compose(t, frame) {
			const money: Partial<Money> = {
				...SETTLED,
				field: up(t, ...INCOME_AT.field),
				taken: takenAt(t),
				target: ramp(t, ...INCOME_AT.target)
			};
			return picture(frame, incomePose(frame, t), money, 1);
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
							...SETTLED,
							presence: down(t, from, from + 1.4),
							field: down(t, ...WORK_AT.field),
							taken: takenAt(INCOME_AT.end),
							target: down(t, ...WORK_AT.field),
							clocks: up(t, ...WORK_AT.clocks),
							minutes: woundAt(t)
						};
			return picture(frame, workPose(frame, t), money, down(t, to - 2.4, to));
		}
	}
];

/** For the tests: the moments that the text and the drawing depend on. */
export const COST_TIMES = { TEN_AT, HOME_AT, INCOME_AT, WORK_AT, takenAt, woundAt, windsTo } as const;
