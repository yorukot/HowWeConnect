import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { measure } from '../../scripts/data/measure_scenes.mjs';

type Numbers = Record<string, Record<string, number>>;

describe('the numbers of the scenes that the notes print', () => {
	it('are those that the code calculates now', async () => {
		const modules = import.meta.glob(['../../src/lib/ocean/*.ts', '../../src/lib/remote/*.ts']);
		const load = (name: string) => modules[`../../src/lib/${name}.ts`]!();
		const now = (await measure(load)) as unknown as Numbers;
		const written = JSON.parse(readFileSync('data/calculations/scenes.json', 'utf8')) as Numbers;
		// When this fails: node scripts/data/measure_scenes.mjs, then build_ocean.py and build_remote.py.
		for (const part of ['ocean', 'remote']) expect(written[part]).toEqual(now[part]);
	});
});
