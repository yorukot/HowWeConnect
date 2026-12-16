/**
 * Renders the opening Earth to static/assets/earth.webp. The page shows this picture until
 * the 3D view takes over, so it must match its first frame: run it again after changing the
 * globe, the palette or the opening view.
 * Needs the development server:  pnpm dev & node scripts/assets/render_poster.mjs
 */
import path from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const url = process.argv[2] ?? 'http://localhost:5317/?inspect';
const out = path.resolve(import.meta.dirname, '../../static/assets/earth.webp');
const browser = await chromium.launch({
	executablePath: process.env.CHROME,
	args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
});
const page = await browser.newPage({ viewport: { width: 1200, height: 1200 }, deviceScaleFactor: 1 });
await page.addInitScript(() => localStorage.setItem('how-we-connect', '{"quality":"high"}'));
await page.goto(url);
await page.waitForFunction(() => window.hwc?.state.ready, null, { timeout: 90_000 });
await page.evaluate(() => {
	// Hold the very first pose while the last maps arrive; satellites are added live.
	const { director } = window.hwc;
	director.advance = () => {};
	director.world.satellites = 0;
	director.resize(innerWidth, innerHeight);
	director.reframe();
});
await page.waitForTimeout(4000);
await page.addStyleTag({ content: 'main > *:not(canvas) { display: none !important }' });
await page.waitForTimeout(2500);
const shot = await page.screenshot();
await browser.close();
const info = await sharp(shot).webp({ quality: 80, effort: 6 }).toFile(out);
console.log(`earth.webp ${info.width}×${info.height}, ${(info.size / 1024).toFixed(0)} kB`);
