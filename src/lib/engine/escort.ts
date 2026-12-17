/**
 * The camera beside a satellite that is followed.
 *
 * Far out the whole Earth is in the picture and the satellite crosses it. From there the zoom no longer
 * goes to the middle of the Earth but to the satellite, which keeps its place in the window while the way
 * to it shrinks from thousands of kilometres to some twenty metres. Meanwhile the camera comes down to the
 * side, until the edge of the Earth stands behind the satellite. The way out is the same way back, and it
 * ends at the view of the Earth from which it began.
 *
 * Everything follows from one number, the distance to the satellite, so nothing can get out of step
 * however fast the time runs. Beside it a drag turns the camera around the satellite.
 */
import { Quaternion, Vector3 } from 'three';
import { EARTH_RADIUS } from '../physics/facts';
import type { Guest } from '../space/guest';
import type { Frame } from '../tour/frame';
import { clamp, DEG, lerp, lookFrom, smoothstep } from '../world/math';
import { cameraPosition, clonePose, copyPose, type Pose } from '../world/pose';
import { roomBesideText } from './framing';

/** The nearest that one can come to each model, in metres: its body fills the free part of the window. */
export const NEAREST = { low: 24, high: 36 } as const;
/** Degrees of elevation seen from the satellite. */
const LIMIT = { low: -80, high: 85 } as const;
/** The edge of the Earth stands so many degrees below a model. */
const BELOW = { wide: 6, tall: 4 } as const;
/** Share of the height of the window by which a point stands above the middle: the ground below it is in the picture too. */
const RAISED = 0.1;

/** The view of the Earth is at least so many times as far from its middle as the satellite. */
const ROOM = 1.15;

const ln = Math.log;
const _p = new Vector3();
const _r = new Vector3();
const _up = new Vector3();
const _right = new Vector3();
const _back = new Vector3();
const _q = new Quaternion();

/** Degrees by which the edge of the Earth lies below the horizontal of a place in the sky. */
const dip = (radius: number) => Math.acos(Math.min(1, EARTH_RADIUS / radius)) / DEG;

/** The nearest that one can come to a satellite. A point is seen best with its way over the ground. */
export function nearest({ at, model }: Pick<Guest, 'at' | 'model'>): number {
	if (model) return NEAREST[model];
	const r = at.length();
	return Math.min(2.9 * (r - EARTH_RADIUS), 0.45 * r);
}

export class Escort {
	/** The view of the Earth from which the way began and to which it leads back. */
	#far: Pose | null = null;
	/** Metres to the satellite, along the line of sight. */
	#depth = Infinity;
	/** Compass bearing of the camera, seen from the satellite: 0 is straight ahead of it. */
	#bearing = 0;
	/** What the visitor has added to the bearing and the elevation. */
	#yaw = 0;
	#pitch = 0;

	/** The camera is on its way to a satellite, or beside it. */
	get active(): boolean {
		return this.#far !== null;
	}
	get far(): Pose | null {
		return this.#far;
	}
	get depth(): number {
		return this.#depth;
	}

	/** A camera above the Earth sees the whole orbit, so it also sees where the way to the satellite begins. */
	static sees({ dist }: Pose, at: Vector3): boolean {
		return dist > ROOM * at.length();
	}

	leave(): void {
		this.#far = null;
		this.#depth = Infinity;
	}

	/** Takes over the state of another one. */
	take(other: Escort): this {
		this.#far = other.#far && clonePose(other.#far);
		this.#depth = other.#depth;
		this.#bearing = other.#bearing;
		this.#yaw = other.#yaw;
		this.#pitch = other.#pitch;
		return this;
	}
	/** The same state once more, for a camera that flies away from here. */
	copy(): Escort {
		return new Escort().take(this);
	}

	/**
	 * Comes closer or goes away.
	 * @param amount in e-folds; positive moves away
	 * @param pose the camera as it is, the view of the Earth if the way begins here
	 * @returns what is left for the view of the Earth, after the way has led back to it
	 */
	zoom(amount: number, pose: Pose, guest: Guest): number {
		if (!this.#far) {
			if (amount >= 0) return amount;
			if (depthOf(pose, guest.at) <= nearest(guest)) return 0;
			this.#far = clonePose(pose);
			this.#depth = depthOf(pose, guest.at);
			this.#yaw = this.#pitch = 0;
			_up.copy(guest.at).normalize();
			_right.crossVectors(guest.ahead, _up);
			this.#bearing = Math.atan2(guest.front.dot(_right), guest.front.dot(guest.ahead)) / DEG;
		}
		const start = this.#start(guest);
		// In steps, because the pace changes on the way.
		const steps = Math.max(1, Math.ceil(Math.abs(amount) / 0.02));
		for (let i = 0; i < steps; i++) {
			const next = this.#depth * Math.exp((amount / steps) * pace(this.#depth, guest));
			if (next >= start) {
				copyPose(this.#far, pose);
				this.leave();
				return amount * (1 - i / steps);
			}
			this.#depth = Math.max(next, nearest(guest));
		}
		return 0;
	}

	/** Turns around the satellite, in degrees. */
	turn(yaw: number, pitch: number, { at, model }: Guest): void {
		const level = elevation(at.length(), model);
		this.#yaw += yaw;
		this.#pitch = clamp(this.#pitch + pitch, LIMIT.low - level, LIMIT.high - level);
	}

	/** How far the camera has come down beside the satellite: 0 above the Earth, 1 beside it. */
	beside(guest: Guest): number {
		return this.#far ? this.#weights(guest, this.#start(guest)).beside : 0;
	}

	/** Metres to the satellite in the view of the Earth, which goes back before one that rises high. */
	#start({ at }: Guest): number {
		const far = this.#far!;
		far.dist = Math.max(far.dist, ROOM * at.length());
		return depthOf(far, at);
	}

	#weights(guest: Guest, start: number): { beside: number; turned: number } {
		const height = guest.at.length() - EARTH_RADIUS;
		const near = guest.model ? Math.min(0.35 * height, start / 8) : nearest(guest);
		const from = Math.max(Math.min(0.8 * start, Math.max(6 * height, 5 * near)), 1.01 * near);
		const d = ln(this.#depth);
		return {
			beside: 1 - smoothstep(ln(near), ln(from), d),
			// The visitor can turn it as soon as the way has begun.
			turned: 1 - smoothstep(ln(start) - 0.6, ln(start), d)
		};
	}

	/** The camera at this moment. */
	place(frame: Frame, guest: Guest, out: Pose): Pose {
		const far = this.#far;
		if (!far) return out;
		const { at, ahead, model } = guest;
		const start = this.#start(guest);
		const depth = Math.min(this.#depth, start);
		const { beside, turned } = this.#weights(guest, start);
		const radius = at.length();
		_up.copy(at).divideScalar(radius);

		const side = { north: ahead, east: new Vector3().crossVectors(ahead, _up), up: _up };
		const low = elevation(radius, model) + (model && frame.portrait ? BELOW.wide - BELOW.tall : 0);
		out.quat.copy(far.quat).slerp(lookFrom(side, this.#bearing, low), beside);
		out.quat.premultiply(_q.setFromAxisAngle(_up, this.#yaw * turned * DEG));
		// Never into the ground: below the satellite there is only as much room as it flies high.
		const now = Math.asin(clamp(_back.set(0, 0, 1).applyQuaternion(out.quat).dot(_up), -1, 1)) / DEG;
		const floor = -Math.asin(Math.min(1, (0.6 * (radius - EARTH_RADIUS)) / depth)) / DEG;
		const wanted = clamp(now + this.#pitch * turned, Math.min(now, floor), Math.max(now, LIMIT.high));
		_right.set(1, 0, 0).applyQuaternion(out.quat);
		out.quat.premultiply(_q.setFromAxisAngle(_right, (now - wanted) * DEG)).normalize();

		// In the view of the Earth the satellite stands beside the axis of the camera. It comes into it.
		_r.copy(at).sub(cameraPosition(far, _p));
		const aside = _right.set(1, 0, 0).applyQuaternion(far.quat).dot(_r) / start;
		const above = _right.set(0, 1, 0).applyQuaternion(far.quat).dot(_r) / start;
		const left = depth * (1 - beside);
		out.focus
			.copy(at)
			.addScaledVector(_right.set(1, 0, 0).applyQuaternion(out.quat), -aside * left)
			.addScaledVector(_right.set(0, 1, 0).applyQuaternion(out.quat), -above * left);
		out.dist = depth;
		const room = roomBesideText(frame);
		out.shiftX = lerp(far.shiftX, (room.left + room.right) / 2 - 0.5, beside);
		const middle = 0.5 - (room.top + room.bottom) / 2 + (model ? 0 : RAISED * (room.bottom - room.top));
		out.shiftY = lerp(far.shiftY, middle, beside);
		delete out.lens;
		return out;
	}
}

/** Metres from the camera to a place, along the line of sight. */
function depthOf(pose: Pose, at: Vector3): number {
	_back.set(0, 0, 1).applyQuaternion(pose.quat);
	return cameraPosition(pose, _p).sub(at).dot(_back);
}

/** Elevation of the camera beside a satellite, in degrees: so that the edge of the Earth is in the picture. */
function elevation(radius: number, model: Guest['model']): number {
	return model ? dip(radius) - BELOW.wide : clamp(dip(radius) + 15, 35, 75);
}

/**
 * How much faster than its own pace the zoom goes. Between the height of the satellite and the first
 * glimpse of the model nothing changes but a ring on the ground far below: that stretch passes quickly.
 */
function pace(depth: number, { at, model }: Guest): number {
	if (!model) return 1.8;
	const d = ln(depth);
	const above = ln(0.5 * (at.length() - EARTH_RADIUS));
	const [glimpse, there] = [ln(300 * NEAREST[model]), ln(10 * NEAREST[model])];
	const empty = smoothstep(above + 0.7, above - 0.3, d) * smoothstep(glimpse - 0.5, glimpse + 0.5, d);
	const slow =
		d > glimpse ? lerp(3, 2.3, smoothstep(glimpse, above, d)) : lerp(1.8, 3, smoothstep(there, glimpse, d));
	return lerp(slow, 8, empty);
}
