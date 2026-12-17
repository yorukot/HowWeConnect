/**
 * The drawings of Part 08. Each part comes with its code and data when a step first needs it,
 * as the packs `divide-<part>` say; nothing of it is fetched for the first view.
 */
import type { Divide, DividePart } from '../../divide/state';
import type { TierSpec } from '../quality';
import type { Daylight } from '../shaders/space';
import type { View } from '../view';
import type { DivideActor, DivideKit } from './divide-kit';

type Maker = { create(kit: DivideKit): DivideActor | Promise<DivideActor> };

const PARTS: Record<DividePart, () => Promise<Maker>> = {
	humanity: () => import('./divide-humanity'),
	atlas: () => import('./divide-atlas'),
	downloads: () => import('./divide-downloads'),
	money: () => import('./divide-money'),
	graph: () => import('./divide-graph'),
	addresses: () => import('./divide-addresses'),
	ending: () => import('./divide-ending')
};

export class DivideScene {
	readonly #parts = new Map<DividePart, DivideActor>();
	readonly #pending = new Map<DividePart, Promise<void>>();
	#disposed = false;

	constructor(readonly kit: DivideKit) {}

	prepare(part: DividePart): Promise<void> {
		let pending = this.#pending.get(part);
		if (!pending) {
			pending = PARTS[part]()
				.then((maker) => maker.create(this.kit))
				.then((actor) => {
					if (this.#disposed) return actor.dispose();
					this.#parts.set(part, actor);
					this.kit.onChange();
				});
			this.#pending.set(part, pending);
		}
		return pending;
	}

	set spec(spec: TierSpec) {
		this.kit.spec = spec;
		for (const actor of this.#parts.values()) actor.setSpec?.(spec);
	}

	update(view: View, divide: Divide, light: Daylight | undefined, time: number, dt: number): void {
		for (const actor of this.#parts.values()) actor.update(view, divide, light, time, dt);
	}

	dispose(): void {
		this.#disposed = true;
		for (const actor of this.#parts.values()) actor.dispose();
		this.#parts.clear();
	}
}
