/**
 * Cameras for the arrangements of units, composed for any window.
 *
 * The plates are looked down on from the front or a little to one side. The field of view is
 * fixed, so the calm, almost parallel look of a technical drawing comes from standing back
 * as far as the window allows and from looking down steeply: the far edge of a plate is then
 * only a few per cent smaller than the near one. Two plates are always seen squarely, with
 * the camera midway between them, so both are equally far away and drawn at the same size.
 */
import { Vector3 } from 'three';
import { boundsOf, type Field, UNIT } from '../stats/field';
import { FLOOR, fromFloor } from '../stats/floor';
import { finish } from '../stats/choreography';
import type { SceneId, Show } from '../stats/show';
import { SITE } from '../world/layout';
import { DEG, easeInOut, lookFrom } from '../world/math';
import { blendPose, clonePose, FOV_DEG, type Pose } from '../world/pose';
import { type Frame, textEnd } from './frame';

const HALF_TAN = Math.tan((FOV_DEG / 2) * DEG);

/** Width of the column of text with its margins, in CSS pixels. */
const COLUMN = 372;

/** Part of the window left for the plates, as fractions from its left and top edge. */
export interface Room {
	left: number;
	right: number;
	top: number;
	bottom: number;
}

/** Text stands beside the plates, and above them on tall screens. */
export function roomFor(frame: Frame, pair: boolean): Room {
	const { width, height } = frame;
	const bar = Math.min(0.2, 96 / height);
	if (frame.portrait)
		return { left: 0.06, right: 0.94, top: pair ? 0.3 : 0.36, bottom: 1 - Math.max(0.14, bar) };
	if (frame.short) return { left: 0.42, right: 0.94, top: 0.2, bottom: 1 - bar - 0.03 };
	// The names on the left of the plates need some space between them and the text.
	return { left: Math.min(0.45, (COLUMN + 104) / width), right: 0.915, top: 0.125, bottom: 1 - bar };
}

/** A large number and a sentence stand below the first one, so that the plate begins lower. */
function leadRoom(frame: Frame): Room {
	const room = roomFor(frame, false);
	return frame.portrait ? { ...room, top: Math.max(room.top, textEnd(frame, [2, 1], true) + 0.02) } : room;
}

/** On a phone small groups are named at the right, where the plate leaves room for a few words. */
export function namesRoom(frame: Frame): Room {
	const room = roomFor(frame, false);
	return frame.portrait && frame.width < 700 ? { ...room, right: 0.72 } : room;
}

/** A point on the floor of the plates: metres right, up and towards the viewer. */
export type Corner = readonly [number, number, number];

/** The corners of some units, or of all that are present. */
export function unitCorners(field: Field, chosen?: readonly number[]): Corner[] {
	const corners: Corner[] = [];
	for (const i of chosen ?? field.present.keys()) {
		if (field.present[i]! < 0.5) continue;
		for (let c = 0; c < 8; c++)
			corners.push([
				field.at[i * 3]! + (c & 1 ? 0.5 : -0.5) * UNIT.width,
				field.at[i * 3 + 1]! + (c & 2 ? UNIT.height : 0),
				field.at[i * 3 + 2]! + (c & 4 ? 0.5 : -0.5) * UNIT.depth
			]);
	}
	return corners;
}

/**
 * The nearest camera that shows some units inside a room. The units themselves are fitted,
 * not the box around them, whose empty corners would cost a sixth of the size.
 * @param chosen only these units; all that are present if not given
 * @param azimuth degrees to the right of looking at the rows squarely
 */
export function fitPose(
	frame: Frame,
	field: Field,
	azimuth: number,
	elevation: number,
	room: Room,
	chosen?: readonly number[]
): Pose {
	const { min, max } = boundsOf(field, chosen);
	const middle = [0, 1, 2].map((k) => (min[k]! + max[k]!) / 2) as [number, number, number];
	return fitCorners(frame, unitCorners(field, chosen), middle, azimuth, elevation, room);
}

/**
 * The nearest camera that shows some points inside a room.
 * @param middle what the camera looks at and turns around
 */
export function fitCorners(
	frame: Frame,
	points: readonly Corner[],
	middle: Corner,
	azimuth: number,
	elevation: number,
	room: Room
): Pose {
	const quat = lookFrom(SITE, FLOOR.bearing - azimuth, elevation);
	const focus = fromFloor(...middle);
	const right = new Vector3(1, 0, 0).applyQuaternion(quat);
	const up = new Vector3(0, 1, 0).applyQuaternion(quat);
	const back = new Vector3(0, 0, 1).applyQuaternion(quat);
	const corners = points.map((point) => {
		const p = fromFloor(...point).sub(focus);
		return [p.dot(right), p.dot(up), p.dot(back)] as const;
	});
	const reach = (dist: number) => {
		let [l, r, b, t] = [Infinity, -Infinity, Infinity, -Infinity];
		for (const [x, y, z] of corners) {
			const depth = Math.max(dist - z, 1e-3);
			const u = x / depth / (2 * HALF_TAN * frame.aspect);
			const v = y / depth / (2 * HALF_TAN);
			[l, r, b, t] = [Math.min(l, u), Math.max(r, u), Math.min(b, v), Math.max(t, v)];
		}
		return { l, r, b, t };
	};
	let near = 0.3;
	let far = 200;
	for (let i = 0; i < 48; i++) {
		const dist = Math.sqrt(near * far);
		const s = reach(dist);
		const fits = s.r - s.l <= room.right - room.left && s.t - s.b <= room.bottom - room.top;
		if (fits) far = dist;
		else near = dist;
	}
	const s = reach(far);
	return {
		focus,
		dist: far,
		quat,
		shiftX: (room.left + room.right) / 2 - 0.5 - (s.l + s.r) / 2,
		shiftY: 0.5 - (room.top + room.bottom) / 2 - (s.b + s.t) / 2
	};
}

export interface Key {
	/** Seconds between which the camera moves to this view. */
	from: number;
	to: number;
	azimuth: number;
	elevation: number;
	pair?: boolean;
	/** The arrangement that has to fit. */
	field: () => Field;
	/** Only these units have to fit, for going closer than the whole. */
	units?: readonly number[];
	/** Other things that have to fit as well, and what the camera looks at then. */
	beside?: { readonly corners: readonly Corner[]; readonly middle: Corner };
	/** Room for this view alone, instead of the usual one. */
	room?: (frame: Frame) => Room;
	/** Angles for tall screens, if the usual change does not suit the view. */
	tall?: { readonly azimuth: number; readonly elevation: number };
}

/** Views of every scene, in degrees. The first one is where the scene starts. */
function keys(show: Show, scene: SceneId): Key[] {
	const end = (id: SceneId) => () => finish(show.act(id));
	const start = { from: -1, to: 0 };
	switch (scene) {
		case 'matrix':
			return [{ ...start, azimuth: -20, elevation: 37, field: end('matrix') }];
		case 'lead':
			return [
				{ ...start, azimuth: -20, elevation: 37, field: end('matrix') },
				{ from: 0.6, to: 3.8, azimuth: -25, elevation: 34, field: end('content'), room: leadRoom }
			];
		case 'content':
			return [
				{ ...start, azimuth: -25, elevation: 34, field: end('content'), room: leadRoom },
				{ from: 0.2, to: 4.8, azimuth: -17, elevation: 39, field: end('content'), room: namesRoom }
			];
		case 'apps':
			return [
				{ ...start, azimuth: -17, elevation: 39, field: end('content'), room: namesRoom },
				{ from: 0.4, to: 4, azimuth: -20, elevation: 37, field: end('apps') },
				{ from: 7.6, to: 10.6, azimuth: -23, elevation: 37, field: end('apps') }
			];
		case 'owners':
			return [
				{ ...start, azimuth: -23, elevation: 37, field: end('apps') },
				{ from: 2, to: 6.6, azimuth: -16, elevation: 38, field: end('owners') },
				{ from: 9.6, to: 12.2, azimuth: -22, elevation: 37, field: end('owners') }
			];
		case 'compare':
			return [
				{ ...start, azimuth: -22, elevation: 37, field: end('owners') },
				{ from: 0.2, to: 4, azimuth: 0, elevation: 50, pair: true, field: end('compare') }
			];
		case 'closing':
			return [
				{ ...start, azimuth: 0, elevation: 50, pair: true, field: end('compare') },
				{ from: 0.5, to: 6, ...CLOSING_VIEW, field: end('closing') }
			];
	}
}

/** Three by three drives at the near left corner of the first plate, for a view from close by. */
export const CORNER: readonly number[] = [0, 1, 2, 10, 11, 12, 20, 21, 22];
/** Where the camera stands when the part ends. */
export const CLOSING_VIEW = { azimuth: -24, elevation: 24, units: CORNER } as const;

/** Pose of the camera at a moment of a scene. */
export const platePose = (show: Show, scene: SceneId, time: number, frame: Frame): Pose =>
	poseAlong(show, scene, keys(show, scene), time, frame);

/**
 * Pose on the way from view to view.
 * @param owner whose scene it is; the fitted views are kept as long as it exists
 */
export function poseAlong(
	owner: object,
	scene: string,
	track: readonly Key[],
	time: number,
	frame: Frame
): Pose {
	let pose: Pose | null = null;
	for (const k of track) {
		if (time <= k.from && pose) break;
		const next = viewOf(owner, scene, k, frame);
		pose = pose ? blendPose(pose, next, easeInOut((time - k.from) / (k.to - k.from)), clonePose(next)) : next;
	}
	return pose!;
}

const fitted = new WeakMap<object, Map<string, Pose>>();

function viewOf(owner: object, scene: string, k: Key, frame: Frame): Pose {
	const known = fitted.get(owner) ?? new Map<string, Pose>();
	fitted.set(owner, known);
	const key = `${scene}:${k.from}:${frame.width}x${frame.height}`;
	let pose = known.get(key);
	if (!pose) {
		if (known.size > 64) known.clear();
		pose = fitKey(k, frame);
		known.set(key, pose);
	}
	return clonePose(pose);
}

/** The camera for one view, which nobody keeps. */
export function fitKey(k: Omit<Key, 'from' | 'to'>, frame: Frame): Pose {
	// On tall screens a pair is seen from its left end, one plate behind the other
	// and the key light at the back of the camera. A single plate
	// is as wide as the window there, and seen more steeply it makes use of the height too.
	let { azimuth, elevation } = k;
	if (frame.portrait && k.tall) ({ azimuth, elevation } = k.tall);
	else if (frame.portrait && !k.units) {
		azimuth = k.pair ? -90 : azimuth / 2;
		elevation = k.pair ? 74 : elevation + 15;
	}
	const room = k.room?.(frame) ?? roomFor(frame, !!k.pair);
	if (!k.beside) return fitPose(frame, k.field(), azimuth, elevation, room, k.units);
	const corners = [...unitCorners(k.field(), k.units), ...k.beside.corners];
	return fitCorners(frame, corners, k.beside.middle, azimuth, elevation, room);
}
