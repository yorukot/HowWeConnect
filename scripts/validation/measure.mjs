/**
 * Measures the built site and writes research/verification/performance.json.
 * Run `pnpm build` first, then:  CHROME=/usr/bin/google-chrome node scripts/validation/measure.mjs [folder]
 *
 * Transfer sizes, scene cost and resource counts do not depend on the graphics hardware.
 * Frame times do: the renderer used is recorded with them.
 */
import { createServer } from 'node:http';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';

const [ROOT = 'build'] = process.argv.slice(2);
const TYPES = {
	'.html': 'text/html; charset=utf-8',
	'.js': 'text/javascript',
	'.css': 'text/css',
	'.json': 'application/json',
	'.svg': 'image/svg+xml',
	'.webp': 'image/webp',
	'.woff2': 'font/woff2',
	'.glb': 'model/gltf-binary'
};
const ZIPPED = new Set(['.html', '.js', '.css', '.json', '.svg', '.glb']);

const server = createServer(async (req, res) => {
	let path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
	if (path.endsWith('/')) path += 'index.html';
	const file = join(ROOT, path);
	try {
		if (!(await stat(file)).isFile()) throw new Error();
		const ext = extname(file);
		let body = await readFile(file);
		const headers = { 'content-type': TYPES[ext] ?? 'application/octet-stream' };
		if (ZIPPED.has(ext)) {
			body = gzipSync(body, { level: 9 });
			headers['content-encoding'] = 'gzip';
		}
		res.writeHead(200, { ...headers, 'content-length': body.length }).end(body);
	} catch {
		res.writeHead(404).end();
	}
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const address = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({
	executablePath: process.env.CHROME,
	args: [
		'--use-angle=swiftshader',
		'--enable-unsafe-swiftshader',
		'--ignore-gpu-blocklist',
		'--js-flags=--expose-gc'
	]
});

const PROFILES = {
	unlimited: null,
	'10 Mbit/s, 40 ms': { offline: false, downloadThroughput: 1.25e6, uploadThroughput: 1.25e6, latency: 40 },
	'1.6 Mbit/s, 150 ms': { offline: false, downloadThroughput: 2e5, uploadThroughput: 1e5, latency: 150 }
};

async function open({
	width = 1440,
	height = 900,
	quality,
	network,
	path = '/?inspect',
	mobile = false
} = {}) {
	const context = await browser.newContext({
		viewport: { width, height },
		hasTouch: mobile,
		isMobile: mobile
	});
	const page = await context.newPage();
	if (quality)
		await page.addInitScript(
			(q) => localStorage.setItem('how-we-connect', JSON.stringify({ quality: q })),
			quality
		);
	const cdp = await context.newCDPSession(page);
	await cdp.send('Network.enable');
	if (network) await cdp.send('Network.emulateNetworkConditions', network);
	const transfer = { bytes: 0, requests: 0 };
	cdp.on('Network.loadingFinished', (e) => {
		transfer.bytes += e.encodedDataLength;
		transfer.requests++;
	});
	await page.goto(`${address}${path}`);
	const ready = await page
		.waitForFunction(() => (window.hwc?.state.ready ? performance.now() : 0), null, {
			timeout: 120_000,
			polling: 20
		})
		.then((h) => h.jsonValue());
	return { context, page, transfer, ready, initial: { ...transfer } };
}

/** What a picture may cost: draw calls and triangles. */
const BUDGETS = { low: [50, 100_000], medium: [100, 300_000], high: [150, 800_000] };
/** Seconds of a step between two measurements of its cost. */
const EVERY = 0.75;

const report = {
	measured: new Date().toISOString().slice(0, 10),
	notes: [],
	budgets: BUDGETS,
	/** Scenes that cost more than they may. */
	over: [],
	load: {},
	scenes: {},
	frames: {},
	cycles: []
};

// ── Loading ──────────────────────────────────────────────────────────────────
for (const [name, network] of Object.entries(PROFILES)) {
	const { context, page, transfer, ready, initial } = await open({ network, quality: 'high' });
	const paint = await page.evaluate(
		() => performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null
	);
	report.load[name] = {
		firstContentfulPaintMs: Math.round(paint),
		interactiveMs: Math.round(ready),
		transferBeforeInteractive: initial.bytes,
		requestsBeforeInteractive: initial.requests
	};
	if (!network) {
		await page.waitForTimeout(6000);
		report.load[name].transferAfterIdle = transfer.bytes;
		await page.evaluate(async () => {
			window.hwc.start();
			for (let i = 1; i < window.hwc.director.machine.steps.length; i++) {
				window.hwc.goTo(i);
				await new Promise((r) => setTimeout(r, 1800));
			}
		});
		report.load[name].transferWholeTour = transfer.bytes;
	}
	await context.close();
}
for (const quality of ['low', 'medium']) {
	const { context, initial } = await open({ quality, width: 390, height: 844, mobile: true });
	report.load[`unlimited, ${quality}, phone`] = {
		transferBeforeInteractive: initial.bytes,
		requestsBeforeInteractive: initial.requests
	};
	await context.close();
}

// ── What each scene costs to draw ────────────────────────────────────────────
for (const quality of ['low', 'medium', 'high']) {
	const { context, page } = await open({ quality });
	report.renderer ??= await page.evaluate(() => {
		const gl = document.createElement('canvas').getContext('webgl2');
		return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
	});
	const scenes = await page.evaluate(async (every) => {
		const it = window.hwc;
		const rest = (ms) => new Promise((r) => setTimeout(r, ms));
		await rest(2500);
		const out = { opening: it.stats };
		it.start();
		for (let i = 0; i < it.director.machine.steps.length; i++) {
			it.goTo(i);
			while (it.state.waiting || it.director.machine.state.time === 0) await rest(50);
			const m = it.director.machine;
			const worst = { calls: 0, triangles: 0, at: 0, geometries: 0, textures: 0, programs: 0 };
			const end = m.step.duration;
			m.state.blendTime = m.state.blendDuration;
			for (let t = Math.min(every, end); ; t = Math.min(end, t + every)) {
				// Drives and crowds follow what came before, so the time runs and does not jump.
				m.state.paused = false;
				for (let k = 0; k < 2000 && m.state.time < t - 1e-3; k++) it.director.advance(1 / 20);
				m.state.paused = true;
				const { frames } = it.stats;
				it.resize(innerWidth, innerHeight);
				for (let k = 0; k < 400 && it.stats.frames === frames; k++) await rest(15);
				if (it.stats.triangles > worst.triangles) worst.at = Math.round(t * 10) / 10;
				for (const key in worst) if (key !== 'at') worst[key] = Math.max(worst[key], it.stats[key]);
				if (t >= end) break;
			}
			out[m.step.id] = worst;
		}
		return out;
	}, EVERY);
	report.scenes[quality] = scenes;
	const [calls, triangles] = BUDGETS[quality];
	for (const [id, cost] of Object.entries(scenes))
		if (cost.calls > calls || cost.triangles > triangles)
			report.over.push(`${quality}, ${id}: ${cost.calls} calls, ${cost.triangles} triangles`);
	await context.close();
}

// ── Frame rates ──────────────────────────────────────────────────────────────
for (const [name, options] of Object.entries({
	'desktop 1440×900, low': { quality: 'low' },
	'desktop 1440×900, high': { quality: 'high' },
	'phone 390×844, low': { quality: 'low', width: 390, height: 844, mobile: true }
})) {
	const { context, page } = await open(options);
	report.frames[name] = await page.evaluate(async () => {
		const it = window.hwc;
		const rate = async (seconds) => {
			const a = it.stats.frames;
			const t = performance.now();
			const limit = it.stats.limit;
			await new Promise((r) => setTimeout(r, seconds * 1000));
			return { limit, reached: Math.round(((it.stats.frames - a) / (performance.now() - t)) * 10000) / 10 };
		};
		await rate(4);
		const resting = await rate(4);
		it.start();
		await rate(0.3);
		const transition = await rate(1.6);
		it.goTo(2);
		while (it.state.waiting || it.director.machine.state.time === 0) await rate(0.1);
		it.director.machine.state.time = 14;
		const stacking = await rate(4);
		it.director.machine.state.time = it.director.machine.step.duration;
		it.goTo(1);
		it.director.machine.state.time = it.director.machine.step.duration;
		it.director.machine.state.blendTime = 99;
		await rate(1);
		const still = await rate(2);
		// The heaviest moments of the later parts, while they move.
		const moving = {};
		const { steps } = it.director.machine;
		const heaviest = {
			...{ sample: 6, apps: 4, networks: 5, people: 4, quiet: 9 },
			...{ local: 8, cellular: 7, internet: 12, crossing: 14, descent: 15, planet: 12 },
			...{ onboard: 8, towers: 12, gateway: 8, adrift: 9, mountains: 9, ice: 9 },
			...{ heights: 20, demand: 12, owners: 8, spacecraft: 14, both: 12, offline: 8 }
		};
		for (const [id, at] of Object.entries(heaviest)) {
			const i = steps.findIndex((s) => s.id === id);
			if (i < 0) continue;
			it.goTo(i);
			while (it.state.waiting || it.director.machine.state.time === 0) await rate(0.1);
			it.director.machine.state.blendTime = 99;
			it.director.machine.state.time = at;
			moving[id] = await rate(3);
		}
		return { resting, transition, stacking, still, moving };
	});
	await context.close();
}

// ── Repeated tours ───────────────────────────────────────────────────────────
{
	const { context, page } = await open({ quality: 'medium' });
	// Every pass shows every step at many moments, so all that can be loaded is there after the first.
	for (let round = 0; round < 3; round++) {
		report.cycles.push(
			await page.evaluate(async () => {
				const it = window.hwc;
				const rest = (ms) => new Promise((r) => setTimeout(r, ms));
				it.start();
				const last = it.director.machine.steps.length - 1;
				for (let i = 0; i <= last; i++) {
					it.goTo(i);
					while (it.state.waiting || it.director.machine.state.time === 0) await rest(50);
					const m = it.director.machine;
					const end = m.step.duration;
					m.state.blendTime = m.state.blendDuration;
					for (let t = Math.min(1.5, end); ; t = Math.min(end, t + 1.5)) {
						m.state.paused = false;
						for (let k = 0; k < 2000 && m.state.time < t - 1e-3; k++) it.director.advance(1 / 20);
						m.state.paused = true;
						const { frames } = it.stats;
						it.resize(innerWidth, innerHeight);
						for (let k = 0; k < 400 && it.stats.frames === frames; k++) await rest(15);
						if (t >= end) break;
					}
				}
				window.gc?.();
				await rest(200);
				const { geometries, textures, programs } = it.stats;
				return {
					geometries,
					textures,
					programs,
					heapMB: Math.round(performance.memory.usedJSHeapSize / 1e5) / 10
				};
			})
		);
	}
	await context.close();
}

await browser.close();
server.close();
await writeFile('research/verification/performance.json', JSON.stringify(report, null, '\t') + '\n');
console.log(JSON.stringify(report, null, 1));
if (report.over.length) console.error(`Over the budget:\n${report.over.join('\n')}`);
process.exit(report.over.length ? 1 : 0);
