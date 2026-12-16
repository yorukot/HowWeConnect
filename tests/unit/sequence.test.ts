import { describe, expect, it } from 'vitest';
import { CHAPTERS, SEQUENCE } from '../../src/lib/tour/sequence';

const repeated = (ids: readonly string[]) => ids.filter((id, i) => ids.indexOf(id) !== i);

describe('the whole sequence', () => {
	it('gives every step a name of its own', () => {
		expect(repeated(SEQUENCE.map((s) => s.id))).toEqual([]);
	});

	it('never uses a sentence id twice', () => {
		expect(repeated(SEQUENCE.flatMap((s) => s.cues.map((c) => c.id)))).toEqual([]);
	});

	it('keeps the steps of a part together', () => {
		expect(repeated(CHAPTERS.map((c) => c.id))).toEqual([]);
		expect(CHAPTERS.reduce((n, c) => n + c.count, 0)).toBe(SEQUENCE.length);
	});
});
