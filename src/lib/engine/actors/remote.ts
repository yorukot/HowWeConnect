/**
 * "Beyond the reach of cables" on the stage: vehicles, houses, antennas and satellites, the
 * signals between them, and the marks and lines of the view of the whole Earth.
 *
 *     const remote = new RemoteScene(near, spec, air);
 *     remote.add('aircraft', model);               // each package as soon as it is here
 *     remote.update(view, layers.remote, layers.air, time);
 *     studio.update(…);
 *     remote.light(studio.key);                    // after it
 *
 * Everything is drawn in the near layer, over the map, the sky, the sea and the clouds.
 */
import type { DirectionalLight, Scene } from 'three';
import { presentRemote, type Remote } from '../../remote/state';
import type { Surroundings } from '../../remote/surroundings';
import type { Model } from '../models';
import type { TierSpec } from '../quality';
import type { AirUniforms } from '../shaders/haze';
import type { View } from '../view';
import type { Schedule } from '../../remote/sharing';
import { RemoteFlow } from './remote-flow';
import { RemoteLines } from './remote-lines';
import { RemoteMarks } from './remote-marks';
import { RemoteModels, type RemotePackage } from './remote-models';
import { RemoteVeil } from './remote-veil';

export { remoteAnchor, type RemoteAnchorId } from './remote-anchors';
export { REMOTE_PACKAGES, type RemotePackage } from './remote-models';

export class RemoteScene {
	readonly #models: RemoteModels;
	readonly #lines: RemoteLines;
	readonly #marks: RemoteMarks;
	readonly #flow: RemoteFlow;
	readonly #veil: RemoteVeil;
	readonly #air: AirUniforms;
	#present = false;

	constructor(near: Scene, spec: TierSpec, air: AirUniforms) {
		this.#air = air;
		this.#models = new RemoteModels(near, spec, air);
		this.#lines = new RemoteLines(near);
		this.#marks = new RemoteMarks(near);
		this.#flow = new RemoteFlow(near);
		this.#veil = new RemoteVeil(near);
	}

	/** How many passengers are active when; for visitors who choose it themselves. */
	set schedule(schedule: Schedule) {
		this.#flow.schedule = schedule;
	}

	set spec(spec: TierSpec) {
		this.#models.spec = spec;
	}

	add(id: RemotePackage, model: Model): void {
		this.#models.add(id, model);
	}
	has(id: RemotePackage): boolean {
		return this.#models.has(id);
	}

	/** Call after `setAir`, whose colours the things are lit with. */
	update(view: View, r: Remote, s: Surroundings, time: number): void {
		const there = presentRemote(r);
		if (!there && !this.#present) return;
		this.#present = there;
		this.#models.update(view, r, s, time);
		this.#lines.update(view, r, time);
		this.#marks.update(view, r);
		this.#flow.update(view, r);
		if (there) this.#veil.update(view, r, this.#air.uAirNatural.value);
		else this.#veil.hide();
	}

	light(key: DirectionalLight): void {
		this.#models.light(key, this.#present);
	}

	dispose(): void {
		this.#models.dispose();
		this.#lines.dispose();
		this.#marks.dispose();
		this.#flow.dispose();
		this.#veil.dispose();
	}
}
