import { describe, expect, it } from 'vitest';
import { en } from '#lib/i18n/locales/en/index.ts';
import { rememberWelcome, shouldWelcome, type Store, WELCOMED } from '#lib/ui/welcome.ts';

/** A storage of the browser, kept in a map. */
function memory(): { store: Store; held: Map<string, string> } {
	const held = new Map<string, string>();
	const storage = {
		getItem: (key: string) => held.get(key) ?? null,
		setItem: (key: string, value: string) => void held.set(key, String(value))
	};
	return { store: () => storage, held };
}
/** As where the browser keeps nothing for this page: reaching the storage throws. */
const blocked: Store = () => {
	throw new DOMException('The operation is insecure.', 'SecurityError');
};
/** As where the storage is there, but full or refused when written to. */
const refusing: Store = () => ({
	getItem: () => null,
	setItem: () => {
		throw new DOMException('Quota exceeded', 'QuotaExceededError');
	}
});
const home = { search: '', hash: '' };

describe('the welcome of a first visit', () => {
	it('is shown on the first visit, and not once it has been seen', () => {
		const { store, held } = memory();
		expect(shouldWelcome(home, store)).toBe(true);
		rememberWelcome(store);
		expect(shouldWelcome(home, store)).toBe(false);
		// One flag, and nothing else: no identifier, no time.
		expect([...held]).toEqual([[WELCOMED, '1']]);
	});

	it('is not shown where a link leads to a section of the notes', () => {
		const { store } = memory();
		for (const hash of ['#sources', '#about', '#display', '#limitations'])
			expect(shouldWelcome({ search: '', hash }, store), hash).toBe(false);
		// An empty mark is no link anywhere.
		expect(shouldWelcome({ search: '', hash: '#' }, store)).toBe(true);
	});

	it('is not shown in the test mode, or where a link opens a step or a cable', () => {
		const { store } = memory();
		for (const search of ['?inspect', '?inspect&step=second', '?a=1&inspect', '?step=second', '?cable=marea'])
			expect(shouldWelcome({ search, hash: '' }, store), search).toBe(false);
		expect(shouldWelcome({ search: '?utm=x', hash: '' }, store)).toBe(true);
	});

	it('is shown on every load where nothing can be stored, and that is no error', () => {
		expect(shouldWelcome(home, blocked)).toBe(true);
		expect(() => rememberWelcome(blocked)).not.toThrow();
		expect(shouldWelcome(home, blocked)).toBe(true);
		expect(() => rememberWelcome(refusing)).not.toThrow();
		expect(shouldWelcome(home, refusing)).toBe(true);
	});

	it('has its words, with a place for the question mark', () => {
		expect(en.ui['welcome.start']).toMatch(/\S/);
		expect(en.ui['welcome.explore']).toMatch(/\S/);
		expect(en.ui['welcome.sources'].split('{icon}')).toHaveLength(2);
		expect(en.ui['welcome.estimates']).not.toMatch(/[{}]/);
	});
});
