import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const READ = `
import json, pathlib, sys
sys.path.insert(0, 'scripts/validation')
sys.dont_write_bytecode = True
import validate
names = list(validate.cable_records(pathlib.Path(sys.argv[1])))
print(json.dumps({'names': names, 'problems': validate.problems}))
`;
const CABLE = { name: 'Test cable', landings: [] };

let folder: string;
beforeEach(() => void (folder = mkdtempSync(join(tmpdir(), 'cables-'))));
afterEach(() => rmSync(folder, { recursive: true }));

/** What the validator reads from a folder with these files. */
function read(files: Record<string, unknown>) {
	for (const [name, content] of Object.entries(files))
		writeFileSync(join(folder, name), typeof content === 'string' ? content : JSON.stringify(content));
	return JSON.parse(execFileSync('python3', ['-c', READ, folder], { encoding: 'utf8' })) as {
		names: string[];
		problems: string[];
	};
}

describe('records of cables in the validator', () => {
	it('leaves out the files that hold something else', () => {
		const other = { about: 'decisions' };
		const files = { 'merge.json': other, 'route-names.json': other, 'routes-sources.json': other };
		expect(read({ 'europe.json': [CABLE], ...files })).toEqual({ names: ['Test cable'], problems: [] });
	});
	it.each([
		['an object', { about: 'no list' }],
		['a list of words', ['Test cable']],
		['a cable without a name', [CABLE, { landings: [] }]],
		['a cable without landing points', [{ name: 'Test cable' }]],
		['broken JSON', '[{"name": "Test']
	])('reports %s in any other file', (_, content) => {
		const { names, problems } = read({ 'asia.json': content });
		expect(names).toEqual([]);
		expect(problems).toHaveLength(1);
		expect(problems[0]).toContain('asia.json');
	});
});
