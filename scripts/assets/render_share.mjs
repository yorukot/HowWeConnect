/**
 * Run after pnpm build. Render each card with the site's own localized headline, fonts,
 * logo and opening globe. The JPEGs ship as static files so crawlers need no JavaScript.
 */
import { mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const root = path.resolve(import.meta.dirname, '../..');
const build = path.join(root, 'build');
const out = path.join(root, 'static/share');
await mkdir(out, { recursive: true });
await sharp(path.join(root, 'static/favicon.svg'))
	.resize(180)
	.png()
	.toFile(path.join(root, 'static/apple-touch-icon.png'));
const browser = await chromium.launch({ executablePath: process.env.CHROME });
try {
	const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
	// Only local styles, images and fonts. Do not boot the app or contact analytics.
	await page.route('**/*', (route) =>
		route.request().resourceType() === 'script' || !route.request().url().startsWith('file:')
			? route.abort()
			: route.continue()
	);
	const files = await readdir(build, { recursive: true });
	for (const file of files.filter((f) => path.basename(f) === 'index.html')) {
		await page.goto(pathToFileURL(path.join(build, file)).href);
		await page.addStyleTag({
			content: `
			body { margin: 0; overflow: hidden; background: var(--paper); }
			#earth { position: absolute; width: 1240px; top: 72px; left: -20px; transform: rotate(-19deg); }
			article { position: absolute; top: 48px; left: 320px; width: 560px; text-align: center; }
			#mark { width: 54px; height: 54px; margin: 0 16px 0 0; vertical-align: -.04em; }
			article h1:lang(en) { font: 380 66px/1.1 var(--latin-serif); letter-spacing: -.045em; margin: 0; white-space: nowrap; }
			p { color: var(--data); font: 400 34px/1.23 var(--sans); margin: 9px 0 0; text-wrap: balance; }
			p:lang(zh), p:lang(ja) { font-size: 31px; white-space: pre-line; }
		`
		});
		const filename = await page.evaluate(async () => {
			const site = document.querySelector('meta[property="og:site_name"]').content;
			const target = document.querySelector('meta[property="og:image"]').content;
			const poster = document.querySelector('img[src$="earth.webp"]').src;
			const icon = document.querySelector('link[rel="icon"][type="image/svg+xml"]').href;
			document.body.innerHTML =
				'<img id="earth"><article><h1 lang="en"><img id="mark"></h1><p></p></article>';
			document.querySelector('#earth').src = poster;
			document.querySelector('#mark').src = icon;
			document.querySelector('h1').append(site);
			document.querySelector('p').textContent = document.title.split(' | ')[0].replace('。', '。\n');
			await Promise.all(Array.from(document.images, (img) => img.decode()));
			await document.fonts.ready;
			// The central 630px square must keep the title and mark, even on a cropped preview.
			const article = document.querySelector('article');
			if (article.scrollWidth > article.clientWidth || article.getBoundingClientRect().bottom > 210)
				throw new Error('Card overflow: ' + target);
			return target.split('/').pop();
		});
		await page.screenshot({ path: path.join(out, filename), type: 'jpeg', quality: 94 });
		console.log(filename);
	}
} finally {
	await browser.close();
}
