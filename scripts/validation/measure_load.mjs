/**
 * Measures what a visitor downloads before the first view is complete, and afterwards while idle.
 *
 * Serves a build from disk as a static host with Brotli would, opens it once with an empty cache,
 * and adds up the bodies of all answers. Headers are not counted.
 * Usage: node scripts/validation/measure_load.mjs [folder with the build] [--write]
 */
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { brotliCompressSync, constants } from 'node:zlib';
import { chromium } from '@playwright/test';

const root = path.resolve(import.meta.dirname, '../..');
const [folder = 'build'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const from = path.resolve(root, folder);
const LIMIT = 3_000_000;
/** Seconds after the first view in which the page may load more on its own. */
const IDLE_S = 20;
const TYPES = {
	'.html': 'text/html',
	'.js': 'text/javascript',
	'.css': 'text/css',
	'.json': 'application/json',
	'.svg': 'image/svg+xml',
	'.txt': 'text/plain',
	'.bin': 'application/octet-stream',
	'.glb': 'model/gltf-binary',
	'.webp': 'image/webp',
	'.woff2': 'font/woff2'
};
const PACKED = new Set(['.webp', '.woff2', '.glb']);

const sent = [];
const server = createServer(async (request, response) => {
	const name = decodeURIComponent(new URL(request.url, 'http://x').pathname);
	const file = path.join(from, name.endsWith('/') ? `${name}index.html` : name);
	const kind = path.extname(file);
	try {
		if (!file.startsWith(from)) throw new Error('outside');
		const body = await readFile(file);
		const small = PACKED.has(kind)
			? body
			: brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } });
		sent.push({ name, bytes: small.length });
		response.writeHead(200, {
			'content-type': TYPES[kind] ?? 'application/octet-stream',
			...(PACKED.has(kind) ? {} : { 'content-encoding': 'br' })
		});
		response.end(small);
	} catch {
		response.writeHead(404).end();
	}
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const address = `http://127.0.0.1:${server.address().port}/?inspect`;

const browser = await chromium.launch({
	executablePath: process.env.CHROME ?? '/usr/bin/google-chrome',
	args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox']
});
const results = {};
for (const [device, viewport] of [
	['desktop', { width: 1440, height: 900 }],
	['phone', { width: 390, height: 844 }]
]) {
	const context = await browser.newContext({
		viewport,
		isMobile: device === 'phone',
		hasTouch: device === 'phone'
	});
	const page = await context.newPage();
	sent.length = 0;
	await page.goto(address);
	await page.waitForFunction(() => window.hwc?.state.ready, null, { timeout: 120_000 });
	const first = [...sent];
	await page.waitForTimeout(IDLE_S * 1000);
	const sum = (list) => list.reduce((total, f) => total + f.bytes, 0);
	results[device] = {
		firstView: sum(first),
		files: first.length,
		largest: [...first].sort((a, b) => b.bytes - a.bytes).slice(0, 8),
		afterIdle: sum(sent)
	};
	await context.close();
}
await browser.close();
server.close();

for (const [device, r] of Object.entries(results)) {
	console.log(`${device}: ${(r.firstView / 1e6).toFixed(2)} MB in ${r.files} files before the first view,`);
	console.log(`  ${(r.afterIdle / 1e6).toFixed(2)} MB after ${IDLE_S} s without any input`);
	for (const { name, bytes } of r.largest)
		console.log(`  ${String(Math.round(bytes / 1000)).padStart(6)} kB  ${name}`);
}
if (process.argv.includes('--write')) {
	const file = path.join(root, 'research/verification/load.json');
	const report = { measured: new Date().toISOString().slice(0, 10), limit: LIMIT, ...results };
	await writeFile(file, `${JSON.stringify(report, null, '\t')}\n`);
}
const over = Object.values(results).some((r) => r.firstView > LIMIT);
if (over) console.error(`More than ${LIMIT / 1e6} MB before the first view.`);
process.exit(over ? 1 : 0);
