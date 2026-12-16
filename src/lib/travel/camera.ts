/**
 * Cameras of the neighbourhood.
 *
 * A shot says what has to be seen and from which side; how far away the camera stands and
 * where the subject sits beside the text follows from the shape of the window. A take joins
 * shots into one continuous movement. Everything is in the metres of the neighbourhood:
 * x east, y up, z south.
 */
import { Vector3 } from 'three';
import type { Frame } from '../tour/frame';
import { DEG, lerp, lookFrom, track } from '../world/math';
import { FOV_DEG, type Pose } from '../world/pose';
import type { Triple } from './path';
import { inQuarter, QUARTER } from './place';

const HALF_TAN = Math.tan((FOV_DEG / 2) * DEG);

/** Part of the window that a subject may fill, as fractions from its left and top edge. */
export interface Room {
	left: number;
	right: number;
	top: number;
	bottom: number;
}

/** Width of the column of text with its margins, in CSS pixels. */
const COLUMN = 372;

/** Beside the text, or below it on tall screens, and above the bar of the tour. */
export function roomBeside(frame: Frame): Room {
	const bar = Math.min(0.2, 96 / frame.height);
	if (frame.portrait) return { left: 0.05, right: 0.95, top: 0.34, bottom: 1 - Math.max(0.13, bar) };
	if (frame.short) return { left: 0.4, right: 0.97, top: 0.08, bottom: 1 - bar - 0.02 };
	return { left: Math.min(0.42, (COLUMN + 48) / frame.width), right: 0.955, top: 0.08, bottom: 1 - bar };
}

/** What a shot shows, and from where. */
export interface Aim {
	/** Points that have to be inside the room. */
	points: readonly Triple[];
	/** What the camera turns around; the middle of the points if not given. */
	middle?: Triple;
	/** Compass bearing at which the camera stands: 90 east, 180 south. */
	az: number;
	/** Degrees above the horizon. */
	el: number;
	/** Distance in units of the one that fits: more than 1 stands further back. */
	far?: number;
	room?: (frame: Frame) => Room;
	/** Changes for tall screens, and for phones on their side. */
	tall?: Partial<Omit<Aim, 'tall' | 'short'>>;
	short?: Partial<Omit<Aim, 'tall' | 'short'>>;
}

/** A camera in numbers that can be interpolated one by one. */
export interface Shot {
	focus: Triple;
	dist: number;
	az: number;
	el: number;
	shiftX: number;
	shiftY: number;
}

/** Unit vector from the subject to a camera that stands at a bearing and an elevation. */
export function toCamera(az: number, el: number): Triple {
	const c = Math.cos(el * DEG);
	return [Math.sin(az * DEG) * c, Math.sin(el * DEG), -Math.cos(az * DEG) * c];
}

export const eyeOf = ({ focus, dist, az, el }: Shot): Triple => {
	const d = toCamera(az, el);
	return [focus[0] + d[0] * dist, focus[1] + d[1] * dist, focus[2] + d[2] * dist];
};

/** The corners of a box around a point, for shots of a thing of known size. */
export function around(at: Triple, x: number, y = x, z = x): Triple[] {
	const out: Triple[] = [];
	for (let i = 0; i < 8; i++)
		out.push([at[0] + (i & 1 ? x : -x), at[1] + (i & 2 ? y : -y), at[2] + (i & 4 ? z : -z)]);
	return out;
}

/** The nearest camera at the wanted angles that has all points inside the room. */
export function frameShot(frame: Frame, aim: Aim): Shot {
	const a: Aim = { ...aim, ...(frame.portrait ? aim.tall : frame.short ? aim.short : {}) };
	const { points, az, el, far = 1 } = a;
	const room = (a.room ?? roomBeside)(frame);
	const middle =
		a.middle ??
		([0, 1, 2].map((k) => {
			const v = points.map((p) => p[k]!);
			return (Math.min(...v) + Math.max(...v)) / 2;
		}) as unknown as Triple);
	const back = new Vector3(...toCamera(az, el));
	const right = new Vector3(0, 1, 0).cross(back).normalize();
	const up = back.clone().cross(right);
	const corners = points.map((p) => {
		const v = new Vector3(p[0] - middle[0], p[1] - middle[1], p[2] - middle[2]);
		return [v.dot(right), v.dot(up), v.dot(back)] as const;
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
	let near = 0.05;
	let wide = 1e5;
	for (let i = 0; i < 52; i++) {
		const dist = Math.sqrt(near * wide);
		const s = reach(dist);
		if (s.r - s.l <= room.right - room.left && s.t - s.b <= room.bottom - room.top) wide = dist;
		else near = dist;
	}
	const dist = wide * far;
	const s = reach(dist);
	return {
		focus: middle,
		dist,
		az,
		el,
		shiftX: (room.left + room.right) / 2 - 0.5 - (s.l + s.r) / 2,
		shiftY: 0.5 - (room.top + room.bottom) / 2 - (s.b + s.t) / 2
	};
}

export const shotPose = (s: Shot): Pose => ({
	focus: inQuarter(...s.focus),
	dist: s.dist,
	quat: lookFrom(QUARTER, s.az, s.el),
	shiftX: s.shiftX,
	shiftY: s.shiftY
});

/** A shot and the moment at which the camera has it. */
export interface Key {
	t: number;
	/** What to show. The camera rests where two keys in a row show the same. */
	show: Aim | ((frame: Frame) => Shot);
	/**
	 * How the camera gets here. Around what it looks at, unless it walks: then its own
	 * position goes straight, as it has to on the way through a window.
	 */
	walk?: boolean;
}

/** Seconds before and after a moment over which the movement is averaged. */
const SOFT = 0.32;
/** Weights of a raised cosine. */
const WEIGHTS = (() => {
	const n = 15;
	const w = Array.from({ length: n }, (_, i) => 1 + Math.cos(((2 * (i + 0.5)) / n - 1) * Math.PI));
	const sum = w.reduce((a, b) => a + b, 0);
	return w.map((weight, i) => ({ at: ((2 * (i + 0.5)) / n - 1) * SOFT, weight: weight / sum }));
})();

type Channel = (t: number) => number;

/**
 * A continuous movement through a list of keys, as a pure function of time.
 *
 * Every number runs through its keys without overshooting, then the whole movement is
 * averaged over a moment, which rounds off what is left of the corners.
 */
export class Take {
	readonly #keys: readonly Key[];
	readonly #made = new Map<string, (t: number) => Shot>();

	constructor(keys: readonly Key[]) {
		this.#keys = keys;
	}

	at(time: number, frame: Frame): Shot {
		const name = `${frame.width}x${frame.height}`;
		let take = this.#made.get(name);
		if (!take) {
			if (this.#made.size > 8) this.#made.clear();
			this.#made.set(name, (take = this.#make(frame)));
		}
		return take(time);
	}

	#make(frame: Frame): (t: number) => Shot {
		const keys = this.#keys;
		const shots = keys.map(({ show }) => (typeof show === 'function' ? show(frame) : frameShot(frame, show)));
		const eyes = shots.map(eyeOf);
		const channel = (value: (s: Shot, i: number) => number): Channel =>
			track(shots.map((s, i) => [keys[i]!.t, value(s, i)] as const));
		// What the camera looks at moves in step with the scale, as it does in perspective: coming
		// close to a thing it is in the middle long before it is large, and never out of sight.
		const pulled = [0, 1, 2].map((k) => channel((s) => s.focus[k]! / s.dist));
		const pull = channel((s) => 1 / s.dist);
		const eye = [0, 1, 2].map((k) => channel((_, i) => eyes[i]![k]!));
		const size = channel((s) => Math.log(s.dist));
		const az = channel((s) => s.az);
		const el = channel((s) => s.el);
		const shiftX = channel((s) => s.shiftX);
		const shiftY = channel((s) => s.shiftY);
		const walks = (t: number) => {
			const next = keys.findIndex((k) => k.t > t);
			return next > 0 && !!keys[next]!.walk;
		};
		return (time) => {
			const p: [number, number, number] = [0, 0, 0];
			const sum = { size: 0, az: 0, el: 0, shiftX: 0, shiftY: 0 };
			for (const { at, weight } of WEIGHTS) {
				const t = time + at;
				const [a, e, s] = [az(t), el(t), size(t)];
				sum.size += s * weight;
				sum.az += a * weight;
				sum.el += e * weight;
				sum.shiftX += shiftX(t) * weight;
				sum.shiftY += shiftY(t) * weight;
				const on = walks(t);
				const d = toCamera(a, e);
				const dist = Math.exp(s);
				for (let k = 0; k < 3; k++)
					p[k]! += (on ? eye[k]!(t) : pulled[k]!(t) / pull(t) + d[k]! * dist) * weight;
			}
			const dist = Math.exp(sum.size);
			const d = toCamera(sum.az, sum.el);
			return {
				focus: [p[0] - d[0] * dist, p[1] - d[1] * dist, p[2] - d[2] * dist],
				dist,
				az: sum.az,
				el: sum.el,
				shiftX: sum.shiftX,
				shiftY: sum.shiftY
			};
		};
	}
}

/** A shot that stands between two others. */
export const between = (a: Shot, b: Shot, t: number): Shot => ({
	focus: [0, 1, 2].map((k) => lerp(a.focus[k]!, b.focus[k]!, t)) as unknown as Triple,
	dist: Math.exp(lerp(Math.log(a.dist), Math.log(b.dist), t)),
	az: lerp(a.az, b.az, t),
	el: lerp(a.el, b.el, t),
	shiftX: lerp(a.shiftX, b.shiftX, t),
	shiftY: lerp(a.shiftY, b.shiftY, t)
});
