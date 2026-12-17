/**
 * The way down: from the beach at Toucheng to a place beside the cable on the floor of the deep sea.
 *
 * `descentAt` is a pure function of one number: 0 is the beach, 1 the end. It gives the camera and
 * what the sea has to be told. The camera goes out over the ground and looks along the cable. Its
 * height over the ground follows the depth, so that the ground never races past. `depth` is the
 * true depth of the camera below the sea, not of the ground; it only grows.
 *
 * `depthScale` gives the marks of a scale of depth as numbers. Who draws it is the interface.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Frame } from '../tour/frame';
import { frameShot, roomBeside } from '../travel/camera';
import { clamp, DEG, lerp, saturate, smoothstep, track } from '../world/math';
import type { Pose } from '../world/pose';
import { atDepth, DEEP, DEPTH_MARKS } from './profile';
import { BLOCK, blockFor, onWay, WAY, type Way } from './way';

export interface DescentView {
	pose: Pose;
	/** True depth of the camera in metres, below 0 in the air. This is the number to show. */
	depth: number;
	/** The ground that the camera looks at: share of the drawn way, and true kilometres of the course. */
	along: number;
	km: number;
	/** For the sea, see `Sea` in src/lib/engine/shaders/water.ts. */
	lamp: number;
	dust: number;
}

interface Key {
	/** Seconds since the camera has left the beach; `descentAt` takes them as a share of `DOWN`. */
	s: number;
	/**
	 * Where the camera is: depth in metres of the ground below it, a share of the deepest place, or
	 * metres before the deep place.
	 */
	at: { depth: number } | { share: number } | { before: number };
	/** Height of the camera over the ground, and the distance to what it looks at. */
	above: number;
	ahead: number;
	/** Degrees by which it looks up when it does not look at the cable, and the share of looking at the cable. */
	pitch: number;
	held: number;
	/** Metres to the right of the cable. */
	aside: number;
}
const key = (
	s: number,
	at: Key['at'],
	[above, ahead, pitch, held, aside]: readonly [number, number, number, number, number]
): Key => ({ s, at, above, ahead, pitch, held, aside });

/** Seconds of the whole way. */
export const DOWN = 15.9;

const KEYS: readonly Key[] = [
	key(0, { depth: -0.7 }, [2, 15, -6, 0, -1.6]),
	key(1.3, { depth: 0.9 }, [1.75, 11, -5, 0, -1]),
	// Through the surface, then a look back at it from below.
	key(2.1, { depth: 1.5 }, [1.9, 10, -4, 0, -0.2]),
	key(2.9, { depth: 2.5 }, [2.1, 10, 0, 0, 0.3]),
	key(3.5, { depth: 4 }, [2.5, 9, 19, 0, 0.6]),
	key(4.2, { depth: 6.2 }, [3, 9.5, 37, 0, 0.9]),
	key(4.9, { depth: 11 }, [4.6, 14, 4, 0, 2]),
	key(5.7, { depth: 28 }, [14, 42, -15, 0.75, 7]),
	key(6.3, { depth: 75 }, [30, 75, -18, 1, 17]),
	key(6.9, { depth: 190 }, [48, 115, -21, 1, 26]),
	key(7.5, { depth: 480 }, [66, 160, -22, 1, 36]),
	key(8.1, { depth: 1020 }, [88, 210, -22, 1, 46]),
	// In the dark nothing shows how fast it goes.
	key(9, { share: 0.447 }, [100, 235, -22, 1, 48]),
	key(9.7, { share: 0.8 }, [88, 205, -22, 1, 40]),
	// The lamp finds the ground, and the cable on it.
	key(10.6, { before: 480 }, [46, 105, -24, 1, 21]),
	key(11.55, { before: 130 }, [14, 33, -25, 1, 6.5]),
	// Slowly past the amplifier, which lies some metres before the deep place, and down beside the cable.
	key(12.45, { before: 15.2 }, [3, 7.6, -26, 1, 2.8]),
	key(14.65, { before: 12.3 }, [2.2, 5.6, -27, 1, 2.1]),
	key(DOWN, { before: 0 }, [1.02, 2, -28, 1, 1.12])
];

/** Drawn distance at which the ground is this deep, also on land. */
function placeOf(way: Way, depth: number): number {
	let low = way.from;
	let high = way.drawn;
	for (let i = 0; i < 46; i++) {
		const middle = (low + high) / 2;
		if (-way.bed(middle) < depth) low = middle;
		else high = middle;
	}
	return (low + high) / 2;
}

/** 0 before and 1 after these seconds of the way down. */
const during = (u: number, from: number, to: number) => smoothstep(from, to, u * DOWN);

/** Distance over the ground from the camera to what it looks at. */
const runOf = (height: number, lead: number) =>
	Math.sqrt(Math.max(lead * lead - height * height, lead * lead * 0.2));
/** Tall windows look more along the cable, and from a little farther, so that it runs up the picture. */
const wideOf = (u: number, frame: Frame) => (frame.portrait ? lerp(1, 1.12, during(u, 3.0, 6.1)) : 1);
/** The course of the cable without the bends that the camera would pass in no time. */
function steady(way: Way, x: number, u: number): number {
	const reach = 420 * during(u, 6.4, 7.9) * (1 - during(u, 10.4, 11.7));
	if (reach < 1) return way.across(x);
	let sum = 0;
	for (let i = -6; i <= 6; i++) sum += way.across(Math.min(x + (i / 6) * reach, way.drawn));
	return sum / 13;
}

const SPREAD = 12;

interface Course {
	/** Drawn metres of the camera along the way; the other columns of `KEYS`. */
	x(u: number): number;
	above(u: number): number;
	ahead(u: number): number;
	pitch(u: number): number;
	held(u: number): number;
	aside(u: number): number;
}
const courses = new WeakMap<Way, Course>();
/** `KEYS` on a way. */
function courseOf(way: Way): Course {
	const known = courses.get(way);
	if (known) return known;
	const last = KEYS.at(-1)!;
	const xs = KEYS.map(({ at }) =>
		// The last step ends behind the deep place, so that the camera looks at it.
		'before' in at
			? way.drawn - (at.before || runOf(last.above, last.ahead))
			: placeOf(way, 'share' in at ? at.share * DEEP.depth : at.depth)
	);
	const us = KEYS.map((k) => k.s / DOWN);
	const over = (value: (k: Key, i: number) => number) => track(KEYS.map((k, i) => [us[i]!, value(k, i)]));
	// Distances grow by ratios, so they are followed in the logarithm.
	const [x, above, ahead] = [
		over((_, i) => Math.asinh(xs[i]! / SPREAD)),
		over((k) => Math.log(k.above)),
		over((k) => Math.log(k.ahead))
	];
	const course: Course = {
		x: (u) => Math.sinh(x(u)) * SPREAD,
		above: (u) => Math.exp(above(u)),
		ahead: (u) => Math.exp(ahead(u)),
		pitch: over((k) => k.pitch),
		held: over((k) => k.held),
		aside: over((k) => k.aside)
	};
	courses.set(way, course);
	return course;
}

const _eye = new Vector3();
const _at = new Vector3();
const _back = new Vector3();
const _right = new Vector3();
const _up = new Vector3();
const _m = new Matrix4();

/** @param t 0 the beach, 1 beside the cable in the deep place */
export function descentAt(way: Way, t: number, frame: Frame): DescentView {
	const u = saturate(t);
	const course = courseOf(way);
	const tall = frame.portrait;
	// On tall windows the camera stays some metres farther back at the amplifier, so that all of it is seen.
	const x = course.x(u) - (tall ? 2.6 * during(u, 11.8, 12.35) * (1 - during(u, 14.4, DOWN - 0.2)) : 0);
	const height = course.above(u) * wideOf(u, frame);
	const side = course.aside(u) * (tall ? 0.42 : 1);
	const lead = course.ahead(u) * wideOf(u, frame);
	const held = course.held(u);

	// The smooth course of the ground, not every gully: the camera does not shake.
	const reach = clamp(lead * 0.6, 2, 130);
	const floor = (way.bed(x - reach) + 2 * way.bed(x) + way.bed(x + reach)) / 4;
	const eye = _eye.set(x, floor + height, steady(way, x, u) * during(u, 4.7, 6.7) + side);

	// Looking at the cable ahead, or freely along the way.
	const run = runOf(height, lead);
	// At the end it is the deep place itself, also on windows that stand farther away.
	const runAtEnd = runOf(course.above(1) * wideOf(1, frame), course.ahead(1) * wideOf(1, frame));
	const there = x + run + (way.drawn - course.x(1) - runAtEnd) * during(u, DOWN - 1.4, DOWN);
	const at = _at.set(
		there,
		lerp(way.bed(there), way.axis(there), during(u, 10.2, 12)),
		steady(way, there, u)
	);
	const toward = at.clone().sub(eye).normalize();
	const pitch = course.pitch(u) * DEG;
	const level = new Vector3(Math.cos(pitch), Math.sin(pitch), -side / Math.max(40, lead * 4)).normalize();
	const look = level.lerp(toward, held).normalize();

	const back = _back.copy(look).negate();
	const right = _right.set(0, 1, 0).cross(back).normalize();
	const up = _up.copy(back).cross(right);
	const quat = new Quaternion().setFromRotationMatrix(_m.makeBasis(right, up, back)).premultiply(WAY.quat);
	const dist = lerp(lead, eye.distanceTo(at), held);
	const depth = -eye.y;

	const room = roomBeside(frame);
	// On the way the horizon stays where it is; only at the end the cable stands beside the text.
	const centred = during(u, 1.8, 5.3);
	const focus = onWay(eye.x + look.x * dist, eye.y + look.y * dist, eye.z + look.z * dist);
	const ground = -way.bed(Math.min(there, way.drawn));
	return {
		pose: {
			focus,
			dist,
			quat,
			shiftX: ((room.left + room.right) / 2 - 0.5) * centred,
			shiftY: tall ? (0.5 - (room.top + room.bottom) / 2) * centred : 0
		},
		depth,
		along: saturate(there / way.drawn),
		// The plain is almost level, so its last meters of depth stand for many kilometers.
		km: there > way.drawn - 0.5 ? DEEP.km : atDepth(ground).km,
		// Daylight is gone somewhere between 200 and 1,000 m. For a while there is nothing to see, only what the
		// camera needs to keep its place. Then the lamp of the illustration reaches the ground.
		lamp: Math.max(
			0.012 * smoothstep(150, 700, depth),
			smoothstep(0.84 * DEEP.depth, 0.97 * DEEP.depth, depth)
		),
		dust:
			smoothstep(0.5, 4, depth) * (1 - 0.5 * smoothstep(28, 75, depth) * (1 - smoothstep(200, 500, depth)))
	};
}

/**
 * The opened coast from the side, a little from above: hills, beach, shelf and the slope. The camera
 * stands a little towards the land, so that one side of the block can be seen too.
 */
export function blockPose(way: Way, frame: Frame): Pose {
	// On tall windows over the corner, so that it is seen as a block although it is small.
	const [yaw, rise] = frame.portrait ? [50 * DEG, 17 * DEG] : [24 * DEG, 11 * DEG];
	const back = new Vector3(-Math.sin(yaw) * Math.cos(rise), Math.sin(rise), Math.cos(yaw) * Math.cos(rise));
	const right = new Vector3(0, 1, 0).cross(back).normalize();
	const up = back.clone().cross(right);
	const { front, foot } = BLOCK;
	const { from, to, back: depth } = blockFor(frame.portrait);
	const behind = front - depth;
	const high = way.bed(from) + (frame.portrait ? 0 : 40);
	const shot = frameShot(frame, {
		points: [
			[from, high, front],
			[from, foot, front],
			[to, 0, front],
			[to, foot, front],
			[from, way.bed(from), behind],
			[from, foot, behind],
			[to, 0, behind]
		],
		az: 180 + yaw / DEG,
		el: rise / DEG,
		room: (f) => {
			const room = roomBeside(f);
			return f.portrait ? { ...room, left: 0.04, right: 0.96 } : { ...room, left: room.left + 64 / f.width };
		}
	});
	return {
		focus: onWay(...shot.focus),
		dist: shot.dist,
		quat: new Quaternion()
			.setFromRotationMatrix(new Matrix4().makeBasis(right, up, back))
			.premultiply(WAY.quat),
		shiftX: shot.shiftX,
		shiftY: shot.shiftY
	};
}

/** The place on the way at which the camera has reached a depth: the inverse of `descentAt().depth`. */
export function whenAt(way: Way, depth: number, frame: Frame): number {
	let low = 0;
	let high = 1;
	for (let i = 0; i < 30; i++) {
		const middle = (low + high) / 2;
		if (descentAt(way, middle, frame).depth < depth) low = middle;
		else high = middle;
	}
	return (low + high) / 2;
}

export interface DepthMark {
	/** Metres below the sea. */
	depth: number;
	/** Place on the picture in CSS pixels from the top. */
	y: number;
	/** Where the sea floor has this depth for the first time, in kilometres along the course. */
	km: number;
	/** There is room for its number. A mark without it is only a tick. */
	named: boolean;
	/** 0 still ahead, 1 the camera has passed it; changes softly. */
	passed: number;
}

export interface DepthScale {
	/** Ends of the line in CSS pixels from the top: the surface and the deepest place of the way. */
	top: number;
	bottom: number;
	/** Depth of the lower end. The scale is linear: equal heights are equal depths. */
	deepest: number;
	marks: DepthMark[];
	/** Where the camera is on the line, and its depth; not above the surface. */
	y: number;
	depth: number;
}

/** Least distance in pixels between two numbers. */
const ROOM = 20;

/**
 * A scale of depth beside the picture. It is linear and does not move, so that the height of the
 * ocean can be seen: the first hundred metres, in which nearly all light is lost, are its upper end.
 * @param depth of the camera, as `descentAt` gives it
 */
export function depthScale(frame: Frame, depth: number): DepthScale {
	const { height } = frame;
	const room = roomBeside(frame);
	const top = Math.round(height * (frame.portrait ? room.top + 0.02 : 0.16));
	const bottom = Math.round(height * (room.bottom - (frame.portrait ? 0.03 : 0.05)));
	const deepest = DEEP.depth;
	const at = (d: number) => lerp(top, bottom, saturate(d / deepest));
	const all = [...DEPTH_MARKS];
	if (deepest - all.at(-1)!.depth > deepest * 0.05) all.push({ depth: deepest, km: DEEP.km });
	const marks: DepthMark[] = all.map((m) => ({
		...m,
		y: at(m.depth),
		named: true,
		passed: smoothstep(m.depth * 0.985 - 1, m.depth * 1.015 + 1, depth)
	}));
	// The surface and the round thousands keep their numbers; others give way.
	const order = [...marks].sort((a, b) => weight(b.depth, deepest) - weight(a.depth, deepest));
	const taken: number[] = [];
	for (const m of order) {
		m.named = taken.every((y) => Math.abs(y - m.y) >= ROOM);
		if (m.named) taken.push(m.y);
	}
	return { top, bottom, deepest, marks, y: at(Math.max(0, depth)), depth: Math.max(0, depth) };
}

const weight = (d: number, deepest: number) =>
	d === 0 ? 4 : d === deepest ? 3 : d % 1000 === 0 ? 2 : 1 + d / 1e4;
