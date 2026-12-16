/**
 * Writes static/licenses.txt: the licences of the libraries and fonts that the built site contains.
 * They ask that their text goes along with every copy.
 * Run after a change of dependencies:  node scripts/assets/build_licenses.mjs
 */
import { readdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');

/** Packages of which some part reaches the browser; `d3-array` and the like come with another one. */
const SHIPPED = [
	'three',
	'd3-geo',
	'd3-geo>d3-array',
	'd3-geo>d3-array>internmap',
	'svelte',
	'@sveltejs/kit',
	'meshoptimizer',
	'@fontsource-variable/inter',
	'@fontsource/ibm-plex-mono',
	'@fontsource/instrument-serif'
];

async function folderOf(chain) {
	let from = root;
	for (const name of chain.split('>')) {
		const local = path.join(from, 'node_modules', name);
		const sibling = path.join(from, name.startsWith('@') ? '../..' : '..', name);
		from = await realpath(local).catch(() => realpath(sibling));
	}
	return from;
}

const parts = [];
for (const chain of SHIPPED) {
	const folder = await folderOf(chain);
	const { name, version, license } = createRequire(import.meta.url)(path.join(folder, 'package.json'));
	const file = (await readdir(folder)).find((f) => /^licen[cs]e/i.test(f));
	if (!file) throw new Error(`${name} has no licence text in ${folder}`);
	const text = (await readFile(path.join(folder, file), 'utf8')).trim();
	parts.push(`${name} ${version} (${license})\n${'-'.repeat(60)}\n${text}`);
}
// Code that was ported into src/ and is no package.
const PORTED = [['sgp4 2.27 (MIT), ported in src/lib/space/sgp4.ts', 'sgp4.txt']];
for (const [title, file] of PORTED) {
	const text = (await readFile(path.join(root, 'scripts/assets/licenses', file), 'utf8')).trim();
	parts.push(`${title}\n${'-'.repeat(60)}\n${text}`);
}
await writeFile(
	path.join(root, 'static/licenses.txt'),
	`Licenses of the software and fonts contained in this site\n\n\n${parts.join('\n\n\n')}\n`
);
console.log(parts.map((p) => p.split('\n')[0]).join('\n'));
