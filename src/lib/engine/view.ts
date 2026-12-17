import { type Object3D, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { cameraPosition, FOV_DEG, type Pose } from '../world/pose';
import { DEG } from '../world/math';
import { EARTH_RADIUS, MOON_RADIUS } from '../physics/facts';
import { MOON_POSITION } from '../world/layout';

const HALF_TAN = Math.tan((FOV_DEG / 2) * DEG);

/**
 * Everything is drawn relative to the camera, which always sits at the origin of the
 * rendered scene. Positions are subtracted in double precision on the CPU and divided by
 * a unit chosen for the current scale, so the GPU only ever sees small, precise numbers,
 * whether the subject is a screw or the orbit of the Moon.
 *
 * Two layers share the camera: `near` is scaled to the distance of the subject, `far` to
 * the distance of the planet. Each has its own depth range.
 */
export class View {
	readonly near = new PerspectiveCamera(FOV_DEG, 1, 0.01, 1000);
	readonly far = new PerspectiveCamera(FOV_DEG, 1, 0.01, 1000);
	readonly position = new Vector3();
	readonly quat = new Quaternion();
	readonly right = new Vector3();
	readonly up = new Vector3();
	readonly back = new Vector3();
	width = 1;
	height = 1;
	dpr = 1;
	/** Metres per rendered unit in each layer. */
	nearUnit = 1;
	farUnit = 1;
	dist = 1;
	altitude = 1;
	shiftX = 0;
	shiftY = 0;
	/** See `Pose.lens`. */
	lens = 1;

	update(pose: Pose): void {
		cameraPosition(pose, this.position);
		this.quat.copy(pose.quat);
		this.right.set(1, 0, 0).applyQuaternion(pose.quat);
		this.up.set(0, 1, 0).applyQuaternion(pose.quat);
		this.back.set(0, 0, 1).applyQuaternion(pose.quat);
		this.dist = pose.dist;
		this.lens = pose.lens ?? 1;
		this.altitude = Math.max(this.position.length() - EARTH_RADIUS, 0.01);
		this.nearUnit = pose.dist;
		this.shiftX = pose.shiftX;
		this.shiftY = pose.shiftY;

		const toMoon = this.position.distanceTo(MOON_POSITION) - MOON_RADIUS;
		const closest = Math.max(0.05, Math.min(this.altitude, toMoon));
		this.farUnit = closest;
		const reach = this.position.length() + 6e8;
		this.#project(this.near, 0.02 * this.lens ** 1.6, 4000);
		this.#project(this.far, this.altitude < 4e5 ? 0.02 : 0.1, Math.max(50, reach / this.farUnit));
	}

	#project(camera: PerspectiveCamera, near: number, far: number): void {
		camera.fov = (2 * Math.atan(HALF_TAN / this.lens)) / DEG;
		camera.near = near;
		camera.far = far;
		camera.aspect = this.width / this.height;
		camera.position.set(0, 0, 0);
		camera.quaternion.copy(this.quat);
		camera.updateProjectionMatrix();
		const p = camera.projectionMatrix.elements;
		p[8] = -2 * this.shiftX;
		p[9] = -2 * this.shiftY;
		camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
		camera.updateMatrixWorld();
	}

	/** Places an object given in metres into a layer. */
	place(object: Object3D, world: Vector3, quat: Quaternion | null, unit: number, size = 1): void {
		object.position.copy(world).sub(this.position).divideScalar(unit);
		if (quat) object.quaternion.copy(quat);
		object.scale.setScalar(size / unit);
	}

	#rel = new Vector3();

	/** Projects a point in metres to CSS pixels; z is the distance in metres along the view. */
	project(world: Vector3, out: Vector3): Vector3 {
		const r = this.#rel.copy(world).sub(this.position);
		const x = r.dot(this.right);
		const y = r.dot(this.up);
		const z = -r.dot(this.back);
		const f = (this.height / 2 / HALF_TAN) * this.lens;
		const w = z > 0 ? z : 1e-9;
		return out.set(
			this.width * (0.5 + this.shiftX) + (x / w) * f,
			this.height * (0.5 - this.shiftY) - (y / w) * f,
			z
		);
	}

	/** Metres per CSS pixel at a given distance from the camera. */
	metresPerPixel(distance = this.dist * this.lens): number {
		return (2 * HALF_TAN * distance) / this.lens / this.height;
	}

	#oc = new Vector3();

	/** Some of the Earth is within the edges of the window. */
	get earthInSight(): boolean {
		const r = this.#oc.copy(this.position).negate();
		const depth = -r.dot(this.back);
		if (depth < -EARTH_RADIUS) return false;
		const f = (this.height / 2 / HALF_TAN) * this.lens;
		const within = (along: number, size: number, shift: number) =>
			[-size * (0.5 + shift), size * (0.5 - shift)].every((edge, side) => {
				const slope = edge / f;
				const inside = (along - slope * depth) / Math.hypot(1, slope);
				return (side ? -inside : inside) > -EARTH_RADIUS;
			});
		return (
			within(r.dot(this.right), this.width, this.shiftX) && within(r.dot(this.up), this.height, this.shiftY)
		);
	}

	/** True when the solid Earth stands between the camera and a point. */
	behindEarth(world: Vector3): boolean {
		const v = this.#oc.copy(world).sub(this.position);
		const a = v.lengthSq();
		const b = this.position.dot(v);
		const c = this.position.lengthSq() - EARTH_RADIUS * EARTH_RADIUS;
		const disc = b * b - a * c;
		if (disc <= 0 || b >= 0) return false;
		return (-b - Math.sqrt(disc)) / a < 0.9999;
	}
}
