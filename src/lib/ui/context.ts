import { getContext, setContext } from 'svelte';
import type { Live } from '../engine/experience';
import type { Translator } from '../i18n/translator';

const KEY = Symbol('translator');
export const provideTranslator = (t: Translator) => setContext(KEY, t);
export const useTranslator = () => getContext<Translator>(KEY);

/**
 * Figures that change every frame go straight to the elements that show them. Passing them
 * through component state would re-run the interface sixty times a second.
 */
export class LiveFeed {
	readonly #readers = new Set<(live: Live) => void>();
	last: Live | null = null;

	emit(live: Live): void {
		this.last = live;
		for (const read of this.#readers) read(live);
	}

	read(reader: (live: Live) => void): () => void {
		this.#readers.add(reader);
		if (this.last) reader(this.last);
		return () => this.#readers.delete(reader);
	}
}
