/**
 * "Beyond the reach of cables" on the stage: vehicles, houses, antennas and satellites, the
 * signals between them, and the marks and lines of the view of the whole Earth.
 *
 *     const remote = new RemoteScene(near, spec, air, maps);
 *     remote.add('aircraft', model);               // each package as soon as it is here
 *     sea.update(view, remote.sea(view, layers.air), time);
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
import type { NatureMaps } from '../shaders/cover';
import type { AirUniforms } from '../shaders/haze';
import type { View } from '../view';
import { RemoteFlow } from './remote-flow';
import { RemoteLand } from './remote-land';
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
	readonly #land: RemoteLand;
	readonly #air: AirUniforms;
	#present = false;

	constructor(
		near: Scene,
		spec: TierSpec,
		air: AirUniforms,
		maps: Pick<NatureMaps, 'sea' | 'cover'>,
		onLoad?: () => void
	) {
		this.#air = air;
		this.#models = new RemoteModels(near, spec, air);
		this.#lines = new RemoteLines(near);
		this.#marks = new RemoteMarks(near);
		this.#flow = new RemoteFlow(near);
		this.#veil = new RemoteVeil(near);
		this.#land = new RemoteLand(near, spec, air, maps, onLoad);
	}

	set spec(spec: TierSpec) {
		this.#models.spec = spec;
		this.#land.spec = spec;
	}

	/** Fetches what belongs to a package besides its model. */
	async prepare(id: RemotePackage): Promise<void> {
		if (id === 'mountain') await this.#land.loadPeaks();
	}

	add(id: RemotePackage, model: Model): void {
		this.#models.add(id, model);
	}
	has(id: RemotePackage): boolean {
		return this.#models.has(id);
	}

	/** Call after `setAir`, whose colours the things are lit with. */
	update(view: View, r: Remote, s: Surroundings, time: number): void {
		this.#land.update(view, s, time);
		const there = presentRemote(r);
		if (!there && !this.#present) return;
		this.#present = there;
		this.#models.update(view, r, s, time);
		this.#lines.update(view, r, time);
		this.#marks.update(view, r, this.#air.uAirNatural.value);
		this.#flow.update(view, r);
		if (there) this.#veil.update(view, r, this.#air.uAirNatural.value);
		else this.#veil.hide();
	}

	/** What the sea has to draw while the land lies over it; pass this to it instead of `s`. */
	sea(view: View, s: Surroundings): Surroundings {
		return this.#land.sea(view, s);
	}

	/**
	 * Call in every frame: what is changed on the light here is put back when nothing of this is there.
	 * @param free false while something else needs the light as it usually is
	 */
	light(key: DirectionalLight, free = true): void {
		this.#models.light(key, free && this.#present);
	}

	dispose(): void {
		this.#models.dispose();
		this.#lines.dispose();
		this.#marks.dispose();
		this.#flow.dispose();
		this.#veil.dispose();
		this.#land.dispose();
	}
}
