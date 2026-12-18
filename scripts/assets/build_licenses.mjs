/**
 * Writes static/licenses.txt for the project's code, libraries and fonts.
 * They ask that their text goes along with every copy.
 * Run after a change to LICENSE, dependencies or fonts: node scripts/assets/build_licenses.mjs
 */
import { readdir, readFile, realpath, stat, writeFile } from 'node:fs/promises';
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
	'@fontsource-variable/newsreader',
	'@fontsource/instrument-sans',
	// Type used in the baked device textures.
	'@fontsource-variable/inter',
	'@fontsource/ibm-plex-mono',
	'@fontsource/frank-ruhl-libre'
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

const projectLicense = (await readFile(path.join(root, 'LICENSE'), 'utf8')).trim();
const parts = [
	`How We Connect (original source code)
${'-'.repeat(60)}
The MIT license below covers the original code. Data, editorial content,
models, images, fonts and third-party materials have separate terms.
See the site credits and the repository's DATA-LICENSES.md and ASSETS-LICENSES.md.

${projectLicense}`
];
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
// Subsets of Chiron and Noto made by scripts/assets/subset_fonts.py, and where they are. A family counts where its
// files exist, and every font file in these folders must belong to a family here.
const FONTS = [
	['Chiron Sung HK', ['static/fonts/zh-Hant/']],
	['Chiron Hei HK', ['static/fonts/zh-Hant/', 'src/lib/ui/fonts/languages-tc.woff2']],
	['Noto Serif JP', ['static/fonts/ja/']],
	['Noto Sans JP', ['static/fonts/ja/', 'src/lib/ui/fonts/languages-jp.woff2']]
];
const exists = async (p) => Boolean(await stat(path.join(root, p)).catch(() => null));
const fontFiles = (
	await Promise.all(
		['static/fonts', 'src/lib/ui/fonts'].map(async (folder) =>
			(await readdir(path.join(root, folder), { recursive: true }).catch(() => []))
				.filter((f) => f.endsWith('.woff2'))
				.map((f) => `${folder}/${f}`)
		)
	)
).flat();
const places = FONTS.flatMap(([, at]) => at);
const stray = fontFiles.filter((f) => !places.some((p) => (p.endsWith('/') ? f.startsWith(p) : f === p)));
if (stray.length) throw new Error(`No licence listed for ${stray.join(', ')}`);
const and = new Intl.ListFormat('en', { type: 'conjunction' });
for (const [family, at] of FONTS) {
	const present = (await Promise.all(at.map(exists))).flatMap((yes, i) => (yes ? [at[i]] : []));
	if (!present.length) continue;
	const file = `${family.toLowerCase().replaceAll(' ', '-')}.txt`;
	const text = (await readFile(path.join(root, 'scripts/assets/licenses', file), 'utf8')).trim();
	parts.push(`${family} (OFL-1.1), subset in ${and.format(present)}\n${'-'.repeat(60)}\n${text}`);
}
await writeFile(
	path.join(root, 'static/licenses.txt'),
	`Licenses of the software and fonts contained in this site\n\n\n${parts.join('\n\n\n')}\n`
);
console.log(parts.map((p) => p.split('\n')[0]).join('\n'));
