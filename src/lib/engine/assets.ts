import { asset as resolveAsset } from '$app/paths';

export const asset = (path: string) => resolveAsset(`assets/${path}` as Parameters<typeof resolveAsset>[0]);

/**
 * Loads each heavy asset once, on demand. Failed loads are forgotten so that a later
 * request can try again instead of being stuck with the error.
 */
export class AssetCache {
	readonly #entries = new Map<string, Promise<unknown>>();

	get<T>(key: string, load: () => Promise<T>): Promise<T> {
		let entry = this.#entries.get(key) as Promise<T> | undefined;
		if (!entry) {
			entry = load();
			this.#entries.set(key, entry);
			entry.catch(() => this.#entries.delete(key));
		}
		return entry;
	}
}
