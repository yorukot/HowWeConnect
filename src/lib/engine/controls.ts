import { Quaternion, Vector3 } from 'three';
import { WAY } from '../ocean/way';
import { EARTH_RADIUS } from '../physics/facts';
import { QUARTER } from '../travel/place';
import { NORTH, SITE } from '../world/layout';
import { clamp, DEG } from '../world/math';
import { cameraPosition, FOV_DEG, type Pose } from '../world/pose';
import type { SubjectId } from '../tour/step';

/** How close one can come to the surface while exploring the globe, in metres. */
export const LOWEST_ORBIT = 3e5;

interface Limits {
	min: number;
	max: number;
	/** Lowest and highest elevation of the camera, in degrees. */
	low: number;
	high: number;
}

/** What one can do around each subject. Distances in metres from the point of interest. */
function limitsFor(subject: SubjectId, pose: Pose): Limits {
	switch (subject) {
		case 'earth':
			return { min: EARTH_RADIUS + LOWEST_ORBIT, max: 1.4e9, low: -84, high: 84 };
		case 'system':
			return { min: 3e7, max: 2.6e9, low: -84, high: 84 };
		case 'drive':
			return {
				min: Math.min(0.2, pose.dist),
				max: Math.max(1.6, pose.dist * 2.5),
				low: pose.dist > 2 ? 2 : -78,
				high: 86
			};
		case 'chain':
			return { min: 0.07, max: Math.max(1, pose.dist * 2.5), low: -84, high: 84 };
		case 'blocks':
			return { min: 2, max: 40, low: 2, high: 86 };
		case 'plates':
			return { min: 0.3, max: Math.max(9, pose.dist * 1.6), low: 8, high: 89 };
		case 'cable':
			return { min: pose.dist * 0.25, max: pose.dist * 5, low: 4, high: 88 };
		case 'quarter':
			return { min: Math.min(0.6, pose.dist), max: Math.max(900, pose.dist), low: 6, high: 88 };
	}
}

const _q = new Quaternion();
const _back = new Vector3();
const _right = new Vector3();
const _p = new Vector3();

/**
 * Turns and zooms the camera around whatever is in focus. Input sets speeds and targets;
 * `update` applies them, so wheel, pinch, drag and keyboard all feel the same.
 */
export class Controls {
	subject: SubjectId = 'earth';
	/** Viewport height in CSS pixels, for converting drags into angles. */
	height = 900;
	readonly #up = new Vector3(0, 1, 0);
	#limits: Limits = { min: 1, max: 2, low: -80, high: 80 };
	#yaw = 0;
	#pitch = 0;
	#vYaw = 0;
	#vPitch = 0;
	#zoom = 0;
	#dragging = false;

	/** Starts from the camera as it is, whatever brought it there. */
	adopt(subject: SubjectId, pose: Pose): void {
		this.subject = subject;
		this.#limits = limitsFor(subject, pose);
		if (subject === 'earth') this.#up.copy(NORTH);
		else if (subject === 'quarter') this.#up.copy(QUARTER.up);
		else if (subject === 'cable') this.#up.copy(WAY.up);
		else if (subject === 'drive' || subject === 'blocks' || subject === 'plates') this.#up.copy(SITE.up);
		else this.#up.set(0, 1, 0).applyQuaternion(pose.quat);
		this.stop();
	}

	stop(): void {
		this.#yaw = this.#pitch = this.#vYaw = this.#vPitch = this.#zoom = 0;
	}

	get active(): boolean {
		return (
			this.#dragging ||
			Math.abs(this.#vYaw) + Math.abs(this.#vPitch) > 0.02 ||
			Math.abs(this.#yaw) + Math.abs(this.#pitch) > 1e-4 ||
			Math.abs(this.#zoom) > 4e-4
		);
	}

	set dragging(on: boolean) {
		this.#dragging = on;
		if (on) this.#vYaw = this.#vPitch = 0;
	}

	/** Degrees turned per pixel: on a globe the surface follows the pointer. */
	#perPixel(pose: Pose): number {
		if (this.subject === 'earth' && pose.focus.lengthSq() < 1) {
			const surface = pose.dist - EARTH_RADIUS;
			const metres = (2 * Math.tan((FOV_DEG / 2) * DEG) * surface) / this.height;
			return Math.min(0.34, metres / EARTH_RADIUS / DEG);
		}
		return (0.3 * 900) / Math.max(480, this.height);
	}

	drag(dx: number, dy: number, dt: number, pose: Pose): void {
		const k = this.#perPixel(pose);
		this.#yaw -= dx * k;
		this.#pitch += dy * k;
		const seconds = clamp(dt, 0.004, 0.1);
		this.#vYaw = this.#vYaw * 0.6 - ((dx * k) / seconds) * 0.4;
		this.#vPitch = this.#vPitch * 0.6 + ((dy * k) / seconds) * 0.4;
	}

	/** Lets go without leaving the view spinning if the pointer had come to rest. */
	release(idleMs: number): void {
		this.dragging = false;
		if (idleMs > 90) this.#vYaw = this.#vPitch = 0;
		else {
			this.#vYaw = clamp(this.#vYaw, -90, 90);
			this.#vPitch = clamp(this.#vPitch, -60, 60);
		}
	}

	nudge(yaw: number, pitch: number): void {
		this.#vYaw = clamp(this.#vYaw + yaw, -50, 50);
		this.#vPitch = clamp(this.#vPitch + pitch, -40, 40);
	}

	/** Positive moves away; the amount is in e-folds. */
	zoom(amount: number): void {
		this.#zoom = clamp(this.#zoom + amount, -2.4, 2.4);
	}

	update(dt: number, pose: Pose, immediate = false): void {
		if (!this.#dragging) {
			this.#yaw += this.#vYaw * dt;
			this.#pitch += this.#vPitch * dt;
			const decay = Math.exp(-dt * 4.2);
			this.#vYaw *= decay;
			this.#vPitch *= decay;
			if (Math.abs(this.#vYaw) + Math.abs(this.#vPitch) < 0.02) this.#vYaw = this.#vPitch = 0;
		}
		const k = immediate ? 1 : 1 - Math.exp(-dt * 26);
		const yaw = this.#yaw * k;
		const pitch = this.#pitch * k;
		this.#yaw -= yaw;
		this.#pitch -= pitch;
		if (Math.abs(yaw) + Math.abs(pitch) > 1e-6) this.turn(pose, yaw, pitch);

		const z = this.#zoom * (immediate ? 1 : 1 - Math.exp(-dt * 11));
		this.#zoom -= z;
		if (Math.abs(this.#zoom) < 4e-4) this.#zoom = 0;
		if (z) this.#applyZoom(pose, z);
	}

	turn(pose: Pose, yaw: number, pitch: number): void {
		const before = pose.quat.clone();
		const altitude = cameraPosition(pose, _p).length();
		pose.quat.premultiply(_q.setFromAxisAngle(this.#up, yaw * DEG));
		_back.set(0, 0, 1).applyQuaternion(pose.quat);
		const elevation = Math.asin(clamp(_back.dot(this.#up), -1, 1)) / DEG;
		const { low, high } = this.#limits;
		// An orientation inherited from the tour may lie outside the limits; let it come back.
		const next = clamp(elevation + pitch, Math.min(low, elevation), Math.max(high, elevation));
		_right.set(1, 0, 0).applyQuaternion(pose.quat);
		pose.quat.premultiply(_q.setFromAxisAngle(_right, -(next - elevation) * DEG)).normalize();
		if (this.#underground(pose, altitude)) pose.quat.copy(before);
	}

	#applyZoom(pose: Pose, amount: number): void {
		const { min, max } = this.#limits;
		const before = pose.dist;
		const altitude = cameraPosition(pose, _p).length();
		const core = this.subject === 'earth' && pose.focus.lengthSq() < 1 ? EARTH_RADIUS : 0;
		const next = core + (pose.dist - core) * Math.exp(amount);
		pose.dist = clamp(next, Math.min(min, before), Math.max(max, before));
		if (this.#underground(pose, altitude)) pose.dist = before;
	}

	/** The camera may not enter the Earth, unless it is looking at a small object's underside. */
	#underground(pose: Pose, before: number): boolean {
		if (pose.dist < 2) return false;
		const radius = cameraPosition(pose, _p).length();
		const orbit = pose.focus.lengthSq() < 1;
		const margin = orbit ? LOWEST_ORBIT * 0.95 : pose.dist > 1e6 ? 8e5 : pose.dist * 0.02;
		return radius < EARTH_RADIUS + margin && radius < before;
	}
}
