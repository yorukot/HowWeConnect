/**
 * The general model of a communication satellite in the geostationary orbit, for somebody who comes close
 * to one of the catalogue. It is the invented one of "Beyond the reach of cables":
 * scripts/assets/build_space.py, sizes and axes in src/lib/remote/layout/space.json.
 */
import { Matrix4, MeshDepthMaterial, Quaternion, type Scene, Vector3 } from 'three';
import space from '../../remote/layout/space.json';
import type { Place } from '../../space/craft-views';
import type { Model } from '../models';
import type { TierSpec } from '../quality';
import type { Daylight } from '../shaders/space';
import type { View } from '../view';
import { lightUp, Machine, spaceLight } from './heights';

const { geostationary: GEO } = space;
const WINGS = ['geo-wing-south', 'geo-wing-north'] as const;
/** Metres for one pixel up to which the finest and the middle version are drawn. */
const LIMITS = [0.025, 0.12] as const;

const _sun = new Vector3();
const _q = new Quaternion();

export class Stationary {
	readonly #light = spaceLight();
	readonly #depth = new MeshDepthMaterial();
	readonly #machine: Machine;
	readonly #wings = WINGS.map(() => new Matrix4());

	/** @param model `space-1k` */
	constructor(scene: Scene, model: Model, spec: TierSpec) {
		const copies = [
			...['geo-body', 'geo-reflectors'].map((thing) => ({ thing, matrix: new Matrix4() })),
			...WINGS.map((thing, i) => ({ thing, matrix: this.#wings[i]! }))
		];
		const finest = spec.triangles > 200_000 ? 0 : 1;
		const size = GEO.size[2]!;
		this.#machine = new Machine(scene, model, copies, this.#light, this.#depth, size, LIMITS, finest);
	}

	/** @param light `Heavens.light` */
	update(view: View, { origin, quat }: Place, light: Daylight, there: boolean): void {
		if (there) {
			// Both wings turn together around the axis that points north.
			_sun.copy(light.sun).applyQuaternion(_q.copy(quat).invert());
			const turn = Math.atan2(-_sun.x, _sun.y);
			WINGS.forEach((name, i) => {
				const [x, y, z] = GEO.objects[name].pivot;
				this.#wings[i]!.makeRotationZ(turn).setPosition(x!, y!, z!);
			});
			lightUp(this.#light, view, origin, light);
		}
		this.#machine.update(view, origin, quat, there, there ? WINGS : []);
	}

	dispose(): void {
		this.#machine.dispose();
		this.#depth.dispose();
	}
}
