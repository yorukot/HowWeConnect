import { describe, expect, it } from 'vitest';
import { CHAPTERS, SEQUENCE } from '../../src/lib/tour/sequence';
import { en } from '../../src/lib/i18n/locales/en';

const repeated = (ids: readonly string[]) => ids.filter((id, i) => ids.indexOf(id) !== i);

describe('the whole sequence', () => {
	it('gives every step a name of its own', () => {
		expect(repeated(SEQUENCE.map((s) => s.id))).toEqual([]);
	});

	it('never uses a sentence id twice', () => {
		// Except for the last sentence of a step, which may go on into the next one.
		const own = SEQUENCE.flatMap(({ cues }, i) => {
			const before = SEQUENCE[i - 1]?.cues.at(-1);
			const goesOn = (id: string, from: number) => from === 0 && before?.id === id && before.to === undefined;
			return cues.filter((c) => !goesOn(c.id, c.from)).map((c) => c.id);
		});
		expect(repeated(own)).toEqual([]);
	});

	it('has a name in English for every mark, under the part its step belongs to', () => {
		// The page finds the name of a mark as `<chapter>.<id>`: a step moved to another part takes its names along.
		const missing = SEQUENCE.flatMap((step) =>
			(step.marks ?? []).map((m) => `${step.chapter}.${m.id}`).filter((key) => !(key in en.ui))
		);
		expect(missing).toEqual([]);
	});

	it('keeps the steps of a part together', () => {
		expect(repeated(CHAPTERS.map((c) => c.id))).toEqual([]);
		expect(CHAPTERS.reduce((n, c) => n + c.count, 0)).toBe(SEQUENCE.length);
	});
});
