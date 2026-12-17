/**
 * One spacecraft from close by: where it stands, how it is turned, what is opened when, and the cameras.
 * Pure functions of the local time of the step `spacecraft` and of the shape of the window.
 *
 * Place and partner are satellites of the teaching model (`link-views.ts`), so the light of the next
 * step begins and ends at the two craft of this one. The craft turns about the vertical so that its
 * wings can face the Sun, as satellites with one axis for their wings do, but only as far as its
 * terminal still sees the partner; that this one does so here and now is our assumption. Axes of the
 * craft as in `layout/spacecraft.json`: x along the wings, y away from the Earth, z towards the
 * thruster, which is the side of the Sun.
 *
 * Bearings of the cameras are those of `travel/camera.ts` read in these axes: 90 is +x, 180 is +z.
 */
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { Frame } from '../tour/frame';
import type { Mark } from '../tour/step';
import { between, type Room, roomBeside, type Shot, Take } from '../travel/camera';
import type { Triple } from '../travel/path';
import { DEG, geoToUnit, lerp as mix, lookFrom, saturate, smoothstep, track } from '../world/math';
import { FOV_DEG, type Pose } from '../world/pose';
import LAYOUT from './layout/spacecraft.json';
import { onChain, START } from './link-views';
import type { Craft } from './state';

// ── State ───────────────────────────────────────────────────────────────────

/** Everything that `actors/spacecraft.ts` draws. */
export type CraftScene = Craft;

export const CRAFT_STILL: CraftScene = {
	presence: 0,
	opened: 0,
	antennas: 0,
	terminal: 0,
	partner: 0,
	array: 0,
	light: 0,
	tint: 0
};

/** Seconds of the step `spacecraft`. */
export const CRAFT = {
	/** The whole machine, seen from slightly above, with the Earth below it. */
	whole: 0,
	/** The side that looks at the Earth, with its antennas; then the wings. */
	below: 3.2,
	antennas: 4.6,
	array: 7,
	/** One optical terminal, closed, at the edge. */
	near: 10,
	/** It comes apart along the way of its light. */
	open: 11,
	opened: 14.4,
	/** The camera goes back behind the craft; the terminal has begun to close, and is whole soon after. */
	close: 19.2,
	end: 22
} as const;

const span = (t: number, a: number, b: number, c: number, d: number) =>
	smoothstep(a, b, t) * (1 - smoothstep(c, d, t));

export function craftAt(time: number): CraftScene {
	const c = CRAFT;
	return {
		presence: 1,
		opened: smoothstep(c.open, c.opened, time) * (1 - smoothstep(c.close - 0.5, c.close + 1.1, time)),
		antennas: span(time, c.antennas - 0.7, c.antennas, c.array - 0.8, c.array - 0.1),
		array: span(time, c.array - 0.6, c.array + 0.1, c.near - 1.6, c.near - 0.8),
		terminal: span(time, c.near - 1.2, c.near - 0.3, c.close + 0.6, c.close + 1.6),
		light: span(time, c.opened - 0.4, c.opened + 0.8, c.close - 0.9, c.close - 0.4),
		partner: smoothstep(c.close + 0.6, c.close + 1.8, time),
		tint: 0
	};
}

/** As fast as life, so that the ground passes below; the next step takes over at its `START`. */
export const craftClock = (time: number): number => START - (CRAFT.end - time);

// ── Place ───────────────────────────────────────────────────────────────────

export interface Place {
	/** The middle of the Earth side of the craft, in metres from the middle of the Earth. */
	readonly origin: Vector3;
	/** Turns the axes of the craft into those of the engine. */
	readonly quat: Quaternion;
	/** Where its partner is, and the unit vector to it. */
	readonly partner: Vector3;
	readonly aim: Vector3;
}
export const newPlace = (): Place => ({
	origin: new Vector3(),
	quat: new Quaternion(),
	partner: new Vector3(),
	aim: new Vector3()
});

const _x = new Vector3();
const _y = new Vector3();
const _z = new Vector3();
const _m = new Matrix4();
const _a = new Vector3();

/** Bearings from +z towards +x at which the terminal that opens sees past the rest of the craft. */
const REACH = { from: -30, to: 95 } as const;

/**
 * A craft at `origin` whose terminal can see its partner, and which turns its wings to the Sun as far
 * as that allows.
 */
export function standing(origin: Vector3, partner: Vector3, sun: Vector3, out = newPlace()): Place {
	out.origin.copy(origin);
	out.partner.copy(partner);
	out.aim.subVectors(partner, origin).normalize();
	_y.copy(origin).normalize();
	_x.copy(out.aim).addScaledVector(_y, -out.aim.dot(_y)).normalize();
	// With the Sun overhead any bearing serves, and then the craft looks at its partner.
	_z.copy(sun).addScaledVector(_y, -sun.dot(_y));
	_z.addScaledVector(_x, Math.max(0, 0.25 - _z.length()) * 4).normalize();
	const turn = Math.atan2(_a.crossVectors(_z, _x).dot(_y), _z.dot(_x)) / DEG;
	const past = turn > REACH.to ? turn - REACH.to : turn < REACH.from ? turn - REACH.from : 0;
	_z.applyAxisAngle(_y, past * DEG);
	_x.crossVectors(_y, _z);
	out.quat.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
	return out;
}

/**
 * The Sun above the Earth at `START` of the catalogue of 16 December 2026: the same direction as
 * `Daylight.sun` in this step, to a tenth of a degree. Give that one wherever it is at hand.
 */
export const SUN: Vector3 = geoToUnit(-23.34, ((-61 - START / 240 + 540) % 360) - 180);

const _at = new Vector3();
const _to = new Vector3();
const _b = new Vector3();
/** The craft of this part at a moment of the clock. */
export const craftPlace = (clock: number, sun: Vector3 = SUN, out = newPlace()): Place =>
	standing(onChain(0, clock, _at), onChain(1, clock, _to), sun, out);

/** Where the terminal looks, in the axes of the craft: bearing from +z to +x, and height, in degrees. */
export function aimOf(direction: Vector3, facing = 0): { turn: number; tilt: number } {
	const { swing, tilt: limits } = LAYOUT.terminals;
	const bearing = Math.atan2(direction.x, direction.z) / DEG - facing;
	const turn = ((((bearing + 180) % 360) + 360) % 360) - 180;
	const tilt = Math.asin(Math.min(1, Math.max(-1, direction.y))) / DEG;
	return {
		turn: Math.min(swing, Math.max(-swing, turn)),
		tilt: Math.min(limits[1]!, Math.max(limits[0]!, tilt))
	};
}

// ── The terminal that opens ─────────────────────────────────────────────────

const { wing, exhibit } = LAYOUT;
/** Middle of its window across the head: what lies in the line of the row. */
const ASIDE = LAYOUT.terminals.telescope.at[0]!;
const OPENS = LAYOUT.terminals.places.find(({ id }) => id === LAYOUT.terminals.opens)!;
const _e = new Euler();
const _q = new Quaternion();

/** How a head is turned that looks along `turn` and `tilt`, in the axes of the craft. */
export const headTurn = (facing: number, turn: number, tilt: number, out: Quaternion): Quaternion =>
	out.setFromEuler(_e.set(-tilt * DEG, (facing + turn) * DEG, 0, 'YXZ'));

/** Where the head is that opens: first out from under its bracket, then up to where the row hangs. */
export function headAt(opened: number, look: Quaternion, out: Vector3): Vector3 {
	const [from, to] = exhibit.leave as unknown as [number, number];
	const gone = smoothstep(from, to, opened);
	const arc = Math.sin(Math.PI * gone);
	out.fromArray(exhibit.at).sub(_a.set(ASIDE, 0, 0).applyQuaternion(look));
	out.sub(_a.fromArray(OPENS.at)).multiplyScalar(gone).add(_a);
	out.y -= 0.1 * arc * arc;
	out.z += 0.22 * arc;
	return out;
}

// ── Cameras ─────────────────────────────────────────────────────────────────

const HALF_TAN = Math.tan((FOV_DEG / 2) * DEG);

/** A picture in the axes of the craft. In space nothing says where up is, so the camera may be rolled. */
interface Look {
	/** What has to be inside the free part of the window. */
	points: readonly Triple[];
	middle: Triple;
	az: number;
	el: number;
	/** Degrees; positive turns the picture clockwise. */
	roll?: number;
	/** Distance in units of the one that fits. */
	far?: number;
	/** Moves the subject across the window, as shares of its width and height: to the right, and up. */
	aside?: readonly [number, number];
	/** Leaves so much more of the height to the sentences and numbers of the tour above it. */
	below?: number;
}
export interface Picture extends Look {
	/** Changes for tall windows. */
	tall?: Partial<Look>;
}
/** A shot of `travel/camera.ts` with the roll of the camera. */
export interface Rolled extends Shot {
	roll: number;
}

/** Corners of the machine, with its wings turned to a Sun that stands low on the side of +z. */
const ALL: readonly Triple[] = [-1, 1].flatMap((s): Triple[] => [
	[s * wing.to, wing.axis + 1.9, -0.9],
	[s * wing.to, wing.axis - 1.9, 0.9],
	[s * 1.3, 0, 2.8],
	[s * 1.3, 0, -2.4]
]);
const BODY: readonly Triple[] = [-1, 1].flatMap((s): Triple[] => [
	[s * 2.9, 0.3, 1.9],
	[s * 2.9, 0, -2.1],
	[s * 0.6, 0, 2.8]
]);
/** The inner half of the wing on the side of the partner. */
const SAIL: readonly Triple[] = [3.2, 11.5].flatMap((x): Triple[] => [
	[x, wing.axis + 1.9, -0.9],
	[x, wing.axis - 1.9, 0.9]
]);
const [ax, ay, az] = exhibit.at as unknown as Triple;
/** The ends of the row of the opened terminal, if its partner is where it is in this step. */
const ROW: readonly Triple[] = [
	[ax - 0.44, ay - 0.1, az - 0.1],
	[ax - 0.44, ay + 0.16, az - 0.1],
	[ax + 0.58, ay - 0.1, az + 0.04],
	[ax + 0.42, ay + 0.4, az],
	[ax + 0.3, ay - 0.16, az]
];
/** The front half of the body, and its partner far ahead. */
const AHEAD: Triple = (() => {
	const { aim, quat } = craftPlace(START);
	return aim.clone().applyQuaternion(quat.clone().invert()).multiplyScalar(1e5).toArray();
})();
const FRONT: readonly Triple[] = [AHEAD, [1.3, 0, 2.3], [-1.3, 0, 2.3], [0, 0.1, 3]];
const HEAD: Triple = [
	LAYOUT.terminals.places[1]!.at[0]!,
	LAYOUT.terminals.places[1]!.at[1]! + 0.02,
	LAYOUT.terminals.places[1]!.at[2]!
];
const box = (at: Triple, r: number): Triple[] =>
	[-r, r].flatMap((x) => [-r, r].map((z): Triple => [at[0] + x, at[1] + (x * z > 0 ? r : -r), at[2] + z]));

/** Pictures that the step goes through. Any of them can also be a view of its own. */
export const SHOTS = {
	/** Everything, from the side of the Sun, with the edge of the Earth below. */
	whole: { points: ALL, middle: [0, 0.4, 0], az: 115, el: 14, tall: { az: 112, el: 19, roll: 24 } },
	/** The side that looks at the Earth. */
	antennas: { points: BODY, middle: [0, 0, 0.2], az: 203, el: -37, tall: { roll: -28 } },
	array: { points: SAIL, middle: [7, 0.6, 0], az: 214, el: 12, tall: { az: 224, el: 8, roll: 38 } },
	/** The terminal at its edge, looking towards its partner. */
	terminal: { points: box(HEAD, 0.19), middle: HEAD, az: 137, el: -7 },
	opened: {
		points: ROW,
		middle: [ax + 0.06, ay + 0.02, az],
		az: 153,
		el: -8,
		tall: { roll: -66, below: 0.08 }
	},
	/** From behind along the wing, with the partner ahead. */
	behind: {
		points: [...FRONT, [1.3, 0, -2.3], [-1.3, 0, -1.5]],
		middle: [1, 0.4, 0.6],
		az: 258,
		el: 19,
		far: 1.3,
		aside: [0, 0.05],
		tall: {
			points: [...FRONT, [1.3, 0, 0], [-1.3, 0, 0]],
			az: 262,
			el: 14,
			roll: -35,
			far: 1.05,
			aside: [0.06, 0.05]
		}
	}
} satisfies Record<string, Picture>;
export type ShotId = keyof typeof SHOTS;

/** The nearest camera at the wanted angles that has all points inside the room. */
export function fit(frame: Frame, id: ShotId | Picture, room: (f: Frame) => Room = roomBeside): Rolled {
	const { tall, ...wide }: Picture = typeof id === 'string' ? SHOTS[id] : id;
	const look: Look = { ...wide, ...(frame.portrait ? tall : {}) };
	const { points, middle, az, el, roll = 0, far = 1, aside = [0, 0], below = 0 } = look;
	const free = { ...room(frame) };
	if (room === roomBeside) free.top += below;
	const quat = lookFrom(LOCAL, az, el, roll).invert();
	const seen = points.map((p) =>
		_a
			.set(p[0], p[1], p[2])
			.sub(_x.set(...middle))
			.applyQuaternion(quat)
			.toArray()
	);
	const spread = (dist: number) => {
		let [l, r, b, t] = [Infinity, -Infinity, Infinity, -Infinity];
		for (const [x, y, z] of seen) {
			const tallest = 2 * HALF_TAN * Math.max(dist - z, 1e-3);
			const [u, v] = [x / tallest / frame.aspect, y / tallest];
			[l, r, b, t] = [Math.min(l, u), Math.max(r, u), Math.min(b, v), Math.max(t, v)];
		}
		return { l, r, b, t };
	};
	let [near, wideEnough] = [0.05, 1e4];
	for (let i = 0; i < 44; i++) {
		const dist = Math.sqrt(near * wideEnough);
		const s = spread(dist);
		if (s.r - s.l <= free.right - free.left && s.t - s.b <= free.bottom - free.top) wideEnough = dist;
		else near = dist;
	}
	const dist = wideEnough * far;
	const s = spread(dist);
	return {
		focus: middle,
		dist,
		az,
		el,
		roll,
		shiftX: (free.left + free.right) / 2 - 0.5 - (s.l + s.r) / 2 + aside[0],
		shiftY: 0.5 - (free.top + free.bottom) / 2 - (s.b + s.t) / 2 + aside[1]
	};
}

const LOCAL = {
	east: new Vector3(1, 0, 0),
	north: new Vector3(0, 0, -1),
	up: new Vector3(0, 1, 0)
};

const WAY: readonly (readonly [number, ShotId])[] = [
	[CRAFT.whole, 'whole'],
	[CRAFT.antennas, 'antennas'],
	[CRAFT.array - 0.6, 'antennas'],
	[CRAFT.array + 1, 'array'],
	[CRAFT.near - 1.4, 'array'],
	[CRAFT.near + 0.4, 'terminal'],
	[CRAFT.open + 0.2, 'terminal'],
	[CRAFT.opened - 0.3, 'opened'],
	[CRAFT.close, 'opened'],
	[CRAFT.end, 'behind']
];
const take = new Take(WAY.map(([t, id]) => ({ t, show: (frame: Frame) => fit(frame, id) })));
const rolls = [false, true].map((tall) =>
	track(WAY.map(([t, id]) => [t, (tall && (SHOTS[id] as Picture).tall?.roll) || 0] as const))
);

/** A shot in the axes of the craft as a pose in the world. `lens` as in `Pose`. */
export function poseAt(place: Place, shot: Shot & { roll?: number }, lens = 1): Pose {
	return {
		focus: new Vector3(...shot.focus).applyQuaternion(place.quat).add(place.origin),
		dist: shot.dist,
		quat: place.quat.clone().multiply(lookFrom(LOCAL, shot.az, shot.el, shot.roll)),
		shiftX: shot.shiftX,
		shiftY: shot.shiftY,
		...(lens === 1 ? {} : { lens })
	};
}

/** One of the pictures, in any room. */
export const shotView = (
	frame: Frame,
	id: ShotId,
	place: Place,
	room: (f: Frame) => Room = roomBeside
): Pose => poseAt(place, fit(frame, id, room));

/** The camera of the step. The actor has to get the same place. */
export function craftView(frame: Frame, time: number, place: Place = craftPlace(craftClock(time))): Pose {
	const t = saturate(time / CRAFT.end) * CRAFT.end;
	if (t <= CRAFT.open || t >= CRAFT.opened)
		return poseAt(place, { ...take.at(t, frame), roll: rolls[+frame.portrait]!(t) });
	// While the terminal leaves the craft the camera stays with it, and steps back before the parts spread.
	const [a, b] = [fit(frame, 'terminal'), fit(frame, 'opened')];
	const s = smoothstep(CRAFT.open, CRAFT.opened - 0.8, t);
	const aim = _b.copy(place.aim).applyQuaternion(_q.copy(place.quat).invert());
	const { turn, tilt } = aimOf(aim, OPENS.facing);
	const look = headTurn(OPENS.facing, turn, tilt, _q);
	const shot = between(a, b, s);
	const [here, from, to] = [craftAt(t).opened, 0, 1].map((o) => headAt(o, look, new Vector3()));
	const focus = here!
		.toArray()
		.map((v, k) => v + mix(a.focus[k]! - from!.getComponent(k), b.focus[k]! - to!.getComponent(k), s));
	return poseAt(place, { ...shot, focus: focus as unknown as Triple, roll: mix(a.roll, b.roll, s) });
}

// ── Names ───────────────────────────────────────────────────────────────────

/** What can be pointed at. The actor knows where it is: `Spacecraft.anchor`. */
export const ANCHORS = [
	'craft',
	'body',
	'antennas',
	'dish',
	'array',
	'terminal',
	'window',
	'telescope',
	'steering',
	'fast',
	'detector',
	'transmitter',
	'cover'
] as const;
export type AnchorId = (typeof ANCHORS)[number];

const name = (id: AnchorId, from: number, to: number): Mark => ({ id, at: `spacecraft:${id}`, from, to });

/** Names in the picture, never more than six at once. `Stage.anchor` passes the part to the actor. */
export const craftMarks: readonly Mark[] = [
	name('antennas', CRAFT.antennas, CRAFT.array - 0.6),
	name('array', CRAFT.array + 0.3, CRAFT.near - 1.1),
	name('terminal', CRAFT.near, CRAFT.open + 0.5),
	...(['window', 'telescope', 'steering', 'fast', 'detector', 'transmitter'] as const).map((id, i) =>
		name(id, CRAFT.opened + 0.1 + i * 0.12, CRAFT.close - 0.5)
	)
];
