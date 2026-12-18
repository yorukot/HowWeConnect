import { expect, test } from '@playwright/test';
import sharp from 'sharp';
import { DEFAULT_LOCALE, LOCALES } from '#lib/i18n/registry.ts';
import { loadPage } from './helpers';

const site = (process.env.VITE_SITE_URL || 'https://howweconnect.yorukot.me/').replace(/\/?$/, '/');
const path = (code: string, guide: boolean) =>
	(code === DEFAULT_LOCALE ? '' : code + '/') + (guide ? 'guide/' : '');
const canonical = (code: string, guide: boolean) => site + path(code, guide);

test('the site icons and the main image in structured data are public files', async ({ request }) => {
	for (const [file, format, size] of [
		['apple-touch-icon.png', 'png', 180],
		['favicon.svg', 'svg', undefined],
		['assets/earth.webp', 'webp', 1200]
	] as const) {
		const res = await request.get('/' + file);
		expect(res.status()).toBe(200);
		expect(res.headers()['content-type']).toContain('image/' + format);
		const metadata = await sharp(await res.body()).metadata();
		expect(metadata.format).toBe(format);
		expect(metadata.width).toBe(metadata.height);
		if (size) expect(metadata.width).toBe(size);
	}
});

test('robots.txt points to a sitemap of exactly the public pages', async ({ request, page }) => {
	const robots = await request.get('/robots.txt');
	expect(robots.status()).toBe(200);
	expect(await robots.text()).toContain('Sitemap: ' + site + 'sitemap.xml');
	const sitemap = await request.get('/sitemap.xml');
	expect(sitemap.status()).toBe(200);
	expect(sitemap.headers()['content-type']).toContain('xml');
	const urls = await page.evaluate(
		(xml) => {
			const doc = new DOMParser().parseFromString(xml, 'application/xml');
			return Array.from(doc.querySelectorAll('urlset > url > loc'), (el) => el.textContent);
		},
		await sitemap.text()
	);
	const expected = LOCALES.flatMap(({ code }) => [canonical(code, false), canonical(code, true)]);
	expect(urls.sort()).toEqual(expected.sort());
});

test.describe('prerendered pages as seen by crawlers', () => {
	test.use({ javaScriptEnabled: false, viewport: { width: 360, height: 740 } });
	for (const { code, ogLocale, load } of LOCALES) {
		for (const guide of [false, true]) {
			const relative = path(code, guide);
			test('/' + relative, async ({ page, request }) => {
				const response = await page.goto('/' + relative);
				expect(response?.status()).toBe(200);
				const url = site + relative;
				const { ui, info } = await load();
				const title = ui[guide ? 'guide.title' : 'site.topic'] + ' | ' + ui['site.title'];
				const description = ui[guide ? 'guide.intro' : 'site.description'];
				const head = page.locator('head');
				const meta = (name: string) =>
					head.locator(`meta[${name.startsWith('og:') ? 'property' : 'name'}="${name}"]`);
				await expect(page.locator('html')).toHaveAttribute('lang', code);
				await expect(page).toHaveTitle(title);
				await expect(head.locator('link[rel=canonical]')).toHaveAttribute('href', url);
				await expect(head.locator('link[hreflang]')).toHaveCount(LOCALES.length + 1);
				for (const lang of [...LOCALES.map((l) => l.code), 'x-default']) {
					await expect(head.locator(`link[rel=alternate][hreflang="${lang}"]`)).toHaveAttribute(
						'href',
						canonical(lang === 'x-default' ? DEFAULT_LOCALE : lang, guide)
					);
				}
				const image = `share/${guide ? 'guide' : 'tour'}-${code}.jpg`;
				const expected = {
					description,
					robots: 'max-image-preview:large',
					'og:type': 'website',
					'og:site_name': ui['site.title'],
					'og:locale': ogLocale,
					'og:url': url,
					'og:title': title,
					'og:description': description,
					'og:image': site + image,
					'og:image:width': '1200',
					'og:image:height': '630',
					'og:image:type': 'image/jpeg',
					'og:image:alt': ui['site.preview'],
					'twitter:card': 'summary_large_image',
					'twitter:title': title,
					'twitter:description': description,
					'twitter:image': site + image,
					'twitter:image:alt': ui['site.preview']
				};
				for (const [name, value] of Object.entries(expected)) {
					expect(await meta(name).getAttribute('content'), name).toEqual(value);
				}
				expect(
					await meta('og:locale:alternate').evaluateAll((els) => els.map((el) => el.getAttribute('content')))
				).toEqual(LOCALES.filter((l) => l.code !== code).map((l) => l.ogLocale));
				const card = await request.get('/' + image);
				expect(card.status()).toBe(200);
				expect(await sharp(await card.body()).metadata()).toMatchObject({
					format: 'jpeg',
					width: 1200,
					height: 630
				});
				const json = await head.locator('script[type="application/ld+json"]').textContent();
				const graph = JSON.parse(json!)['@graph'];
				expect(graph).toMatchObject([
					{ '@type': 'WebSite', url: site },
					{
						'@type': 'WebPage',
						url,
						inLanguage: code,
						name: title,
						description,
						primaryImageOfPage: {
							'@type': 'ImageObject',
							url: site + 'assets/earth.webp',
							width: 1200,
							height: 1200
						}
					}
				]);
				const article = page.locator('main.fallback');
				const languages = article.locator('nav a[hreflang]:visible');
				expect(
					await languages.evaluateAll((links) =>
						links.map((a) => [a.getAttribute('hreflang'), (a as HTMLAnchorElement).pathname])
					)
				).toEqual(LOCALES.map(({ code }) => [code, '/' + path(code, guide)]));
				const chaptersInOrder = article.locator('#contents a[href^="#chapter-"]');
				await expect(chaptersInOrder).toHaveCount(9);
				await expect(chaptersInOrder.nth(1)).toHaveAttribute('href', '#chapter-users');
				await expect(article.locator('#chapter-online, #online, #step-apps, #step-companies')).toHaveCount(0);
				await expect(article.locator('#divide-atlas')).toHaveText(
					info!.find((s) => s.id === 'divide-atlas')!.title
				);
				expect(await article.locator('details nav a').allTextContents()).toEqual(info!.map((s) => s.title));
				expect(
					await article
						.locator('a[href^="#"]')
						.evaluateAll((links) =>
							links
								.map((a) => (a as HTMLAnchorElement).hash)
								.filter((hash) => !document.getElementById(hash.slice(1)))
						)
				).toEqual([]);
				expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
				if (guide) {
					await expect(page.locator('h1')).toHaveText(String(ui['guide.title']));
					expect(
						await page.evaluate(() =>
							Array.from(document.links)
								.filter((a) => a.textContent.trim() === a.href)
								.map((a) => a.href)
						)
					).toEqual([]);
					await expect(page.locator('main .chapter a[href*="?step="]')).toHaveCount(9);
					await expect(page.locator('main #sources')).toBeVisible();
					await expect(page.locator('canvas, link[rel=modulepreload]')).toHaveCount(0);
					const chapters = await article
						.locator('.chapter')
						.evaluateAll((els) =>
							els.map((el) => ({ id: el.id, name: el.nextElementSibling!.textContent.trim() }))
						);
					expect(graph[1].hasPart).toEqual(
						chapters.map(({ id, name }, i) => ({
							'@type': 'WebPageElement',
							name,
							url: url + '#' + id,
							position: i + 1
						}))
					);
					await expect(article.locator('#step-crossing a.related')).toHaveAttribute(
						'href',
						'#ocean-crossing'
					);
					await expect(article.locator('#step-crossing a.related')).toContainText(
						await article.locator('#ocean-crossing').innerText()
					);
				} else {
					expect(graph[1].hasPart).toBeUndefined();
					await expect(page.locator('#welcome-about')).toContainText(String(description));
					await expect(page.getByTestId('welcome-start')).toHaveText(String(ui['welcome.start']));
					await expect(page.locator('dialog a[hreflang]')).toHaveCount(LOCALES.length);
					const href = await article
						.getByRole('link', { name: String(ui['guide.read']) })
						.getAttribute('href');
					expect(new URL(href!, page.url()).pathname).toBe('/' + path(code, true));
				}
			});
		}
	}

	test('chapter links keep the same place in the no-script transcript', async ({ page }) => {
		await page.goto('/es/guide/');
		await page.locator('#chapter-ocean a[href*="?step="]').click();
		await expect(page).toHaveURL(/\/es\/\?step=crossing#step-crossing$/);
		await expect(page.locator('#step-crossing')).toBeInViewport();
	});
});

test('switching languages updates the whole head and keeps query parameters out of it', async ({ page }) => {
	await loadPage(page, '/?utm_source=example');
	const dialog = page.getByTestId('welcome');
	await dialog.locator('a[lang="zh-Hant"]').click();
	await expect(page).toHaveURL(/\/zh-Hant\/\?utm_source=example$/);
	const url = canonical('zh-Hant', false);
	await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', url);
	await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', url);
	await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'zh_TW');
	for (const [rel, file] of [
		['preload', 'assets/earth.webp'],
		['apple-touch-icon', 'apple-touch-icon.png']
	]) {
		const target = await page
			.locator(`head link[rel="${rel}"]`)
			.first()
			.evaluate((el: HTMLLinkElement) => el.href);
		expect(new URL(target).pathname).toBe('/' + file);
	}
	await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
		'content',
		site + 'share/tour-zh-Hant.jpg'
	);
	const json = await page.locator('script[type="application/ld+json"]').textContent();
	expect(JSON.parse(json!)['@graph'][1]).toMatchObject({ inLanguage: 'zh-Hant', url });
	await expect(dialog.locator('a[href*="guide/"]')).toHaveCount(0);
	await dialog.getByTestId('welcome-explore').click();
	await page.getByTestId('menu').click();
	await page.getByTestId('menu-panel').getByRole('link', { name: '閱讀圖文版' }).click();
	await expect(page).toHaveURL(/\/zh-Hant\/guide\/$/);
	await expect(page.locator('main .chapter')).toHaveCount(9);
});

test('an English chapter chosen in the guide takes priority over a previous language', async ({ page }) => {
	await loadPage(page, '/es/guide/');
	await page.evaluate(() => localStorage.setItem('how-we-connect', JSON.stringify({ locale: 'es' })));
	await page.locator('header a[hreflang=en]').click();
	await page.locator('#chapter-ocean a[href*="?step="]').click();
	await expect(page.locator('.captions .current')).toBeVisible({ timeout: 30000 });
	await expect(page.locator('html')).toHaveAttribute('lang', 'en');
	await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', site);
	await expect(page).toHaveURL(/:\d+\/\?step=crossing#step-crossing$/);
});
