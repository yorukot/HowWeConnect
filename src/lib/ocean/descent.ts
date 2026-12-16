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
import { roomBeside } from '../travel/camera';
import { clamp, DEG, easeInOut, lerp, saturate, smoothstep, track } from '../world/math';
import { blendPose, clonePose, distToFitWidth, type Pose } from '../world/pose';
import { atDepth, DEEP, DEPTH_MARKS } from './profile';
import { BLOCK, onWay, WAY, type Way } from './way';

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
	/** 1 the coast is opened like a block, 0 whole. Only `coastAt` opens it. */
	cut: number;
}

/**
 * u, depth of the ground below the camera (or, from −5 down, metres before the deep place), height of the camera over it, distance to what it looks
 * at, degrees by which it looks up when it does not look at the cable, share of looking at the
 * cable, and metres to the right of it.
 */
const KEYS: readonly (readonly [number, number, number, number, number, number, number])[] = [
	[0, -0.7, 2.0, 15, -2.5, 0, -1.6],
	[0.085, 1, 1.75, 11, -2, 0, -1],
	[0.13, 2, 2.14, 9, -0.5, 0, 0.4],
	[0.17, 2.85, 2.5, 8, 2, 0, 0.8],
	[0.215, 4.7, 1.7, 6, -8, 0, 0.9],
	[0.27, 10.6, 2.3, 8, -11, 0, 1.2],
	[0.34, 28, 5.5, 15, -8, 0.8, 3],
	[0.4, 75, 13, 30, -14, 1, 7],
	[0.47, 190, 30, 70, -20, 1, 17],
	[0.54, 480, 52, 125, -22, 1, 30],
	[0.61, 1020, 75, 180, -22, 1, 42],
	[0.74, 2100, 100, 230, -22, 1, 48],
	[0.83, 3650, 78, 180, -22, 1, 36],
	[0.885, -420, 40, 90, -24, 1, 18],
	[0.925, -120, 13, 30, -25, 1, 6],
	[0.96, -22, 4, 8.6, -26, 1, 2.6],
	[1, DEEP.depth, 1.02, 2, -28, 1, 1.12]
];

const curve = (column: 1 | 2 | 3 | 4 | 5 | 6) => track(KEYS.map((k) => [k[0], k[column]]));
/** Distances grow by ratios, so they are followed in the logarithm. */
const ratio = (column: 2 | 3) => {
	const line = track(KEYS.map((k) => [k[0], Math.log(k[column])]));
	return (u: number) => Math.exp(line(u));
};
const [above, ahead] = [ratio(2), ratio(3)];
const [free, held, aside] = [curve(4), curve(5), curve(6)];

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

/** Distance over the ground from the camera to what it looks at. */
const runOf = (height: number, lead: number) =>
	Math.sqrt(Math.max(lead * lead - height * height, lead * lead * 0.2));
/** Tall windows look more along the cable, and from a little farther, so that it runs up the picture. */
const wideOf = (u: number, frame: Frame) => (frame.portrait ? lerp(1, 1.12, smoothstep(0.2, 0.4, u)) : 1);
const runAtEnd = (frame: Frame) => runOf(above(1) * wideOf(1, frame), ahead(1) * wideOf(1, frame));

/** The course of the cable without the bends that the camera would pass in no time. */
function steady(way: Way, x: number, u: number): number {
	const reach = 420 * smoothstep(0.44, 0.6, u) * (1 - smoothstep(0.84, 0.92, u));
	if (reach < 1) return way.across(x);
	let sum = 0;
	for (let i = -6; i <= 6; i++) sum += way.across(Math.min(x + (i / 6) * reach, way.drawn));
	return sum / 13;
}

const SPREAD = 12;
const places = new WeakMap<Way, (u: number) => number>();
/** Drawn metres of the camera along the way. */
function outward(way: Way): (u: number) => number {
	let f = places.get(way);
	if (!f) {
		// The last step ends behind the deep place, so that the camera looks at it.
		const keys = KEYS.map(([u, depth, height, lead]) => {
			const x =
				u === 1 ? way.drawn - runOf(height, lead) : depth < -5 ? way.drawn + depth : placeOf(way, depth);
			return [u, Math.asinh(x / SPREAD)] as const;
		});
		const line = track(keys);
		f = (u) => Math.sinh(line(u)) * SPREAD;
		places.set(way, f);
	}
	return f;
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
	const x = outward(way)(u);
	const tall = frame.portrait;
	const height = above(u) * wideOf(u, frame);
	const side = aside(u) * (tall ? 0.42 : 1);
	const lead = ahead(u) * wideOf(u, frame);

	// The smooth course of the ground, not every gully: the camera does not shake.
	const reach = clamp(lead * 0.6, 2, 130);
	const floor = (way.bed(x - reach) + 2 * way.bed(x) + way.bed(x + reach)) / 4;
	const eye = _eye.set(x, floor + height, steady(way, x, u) * smoothstep(0.3, 0.5, u) + side);

	// Looking at the cable ahead, or freely along the way.
	const run = runOf(height, lead);
	// At the end it is the deep place itself, also on windows that stand farther away.
	const there = x + run + (way.drawn - outward(way)(1) - runAtEnd(frame)) * smoothstep(0.86, 1, u);
	const at = _at.set(
		there,
		lerp(way.bed(there), way.axis(there), smoothstep(0.74, 0.92, u)),
		steady(way, there, u)
	);
	const toward = at.clone().sub(eye).normalize();
	const pitch = free(u) * DEG;
	const level = new Vector3(Math.cos(pitch), Math.sin(pitch), -side / Math.max(40, lead * 4)).normalize();
	const look = level.lerp(toward, held(u)).normalize();

	const back = _back.copy(look).negate();
	const right = _right.set(0, 1, 0).cross(back).normalize();
	const up = _up.copy(back).cross(right);
	const quat = new Quaternion().setFromRotationMatrix(_m.makeBasis(right, up, back)).premultiply(WAY.quat);
	const dist = lerp(lead, eye.distanceTo(at), held(u));
	const depth = -eye.y;

	const room = roomBeside(frame);
	// On the way the horizon stays where it is; only at the end the cable stands beside the text.
	const centred = smoothstep(0.12, 0.35, u);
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
		lamp: smoothstep(45, 260, depth),
		dust: smoothstep(0.5, 4, depth) * (1 - 0.7 * smoothstep(0.44, 0.56, u) * (1 - smoothstep(0.86, 0.94, u))),
		cut: 0
	};
}

/** The opened coast from the side, a little from above: hills, beach, shelf and the upper slope. */
function blockPose(frame: Frame): Pose {
	const room = roomBeside(frame);
	// On tall windows its ends run out of the picture.
	const [from, to] = frame.portrait ? [-460, 1880] : [BLOCK.from, BLOCK.to];
	const [yaw, rise] = [(frame.portrait ? 16 : 22) * DEG, 11 * DEG];
	const back = new Vector3(-Math.sin(yaw) * Math.cos(rise), Math.sin(rise), Math.cos(yaw) * Math.cos(rise));
	const right = new Vector3(0, 1, 0).cross(back).normalize();
	const up = back.clone().cross(right);
	return {
		focus: onWay((from + to) / 2, -430, BLOCK.front),
		dist: distToFitWidth(
			(to - from) * Math.cos(yaw),
			frame.portrait ? 0.96 : room.right - room.left,
			frame.aspect
		),
		quat: new Quaternion()
			.setFromRotationMatrix(new Matrix4().makeBasis(right, up, back))
			.premultiply(WAY.quat),
		shiftX: (room.left + room.right) / 2 - 0.5,
		shiftY: 0.5 - (room.top + room.bottom) / 2
	};
}

/**
 * Before the way down: from the opened coast (0) to the beach (1), where `descentAt(way, 0, …)` goes on.
 * While the camera comes close, the block closes: its front passes the camera and leaves the picture.
 */
export function coastAt(way: Way, k: number, frame: Frame): DescentView {
	const beach = descentAt(way, 0, frame);
	const t = easeInOut(k);
	const block = blockPose(frame);
	const pose = blendPose(block, beach.pose, t, clonePose(block), smoothstep(0.1, 1, t));
	return { ...beach, pose, depth: lerp(-400, beach.depth, t), dust: 0, cut: 1 - smoothstep(0.25, 0.95, k) };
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
