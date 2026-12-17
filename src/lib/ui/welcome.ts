/**
 * When the welcome of a first visit is shown (Welcome.svelte), and how it is remembered: one flag in
 * localStorage that says it was seen. No identifier and no time are kept with it.
 */
export const WELCOMED = 'hwc.welcomed';

/** The browser's storage. Reaching it may throw where the page is not allowed to keep anything. */
export type Store = () => Pick<Storage, 'getItem' | 'setItem'>;

/** What of the address decides it. */
export interface Arrival {
	search: string;
	hash: string;
}

/**
 * On the first visit, but not where a link leads somewhere directly: to a section of the notes
 * (`#sources`), a step of the tour or a cable. Never in the test mode (`?inspect`). Where nothing can
 * be stored, the welcome is shown once on every load.
 */
export function shouldWelcome({ search, hash }: Arrival, store: Store): boolean {
	if (hash.length > 1) return false;
	const params = new URLSearchParams(search);
	if (['inspect', 'step', 'cable'].some((name) => params.has(name))) return false;
	try {
		return store().getItem(WELCOMED) === null;
	} catch {
		return true;
	}
}

export function rememberWelcome(store: Store): void {
	try {
		store().setItem(WELCOMED, '1');
	} catch {
		// Nothing else depends on it.
	}
}
