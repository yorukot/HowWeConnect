import { expect, test } from '@playwright/test';
import { en } from '#lib/i18n/locales/en/index.ts';
import { loadPage } from './helpers';

test.use({ launchOptions: { executablePath: process.env.CHROME, args: ['--disable-3d-apis'] } });

test('without WebGL the same content is an illustrated article', async ({ page }) => {
	await loadPage(page, '/');
	const article = page.locator('main.fallback');
	await expect(article.getByText('This device cannot show the 3D view.')).toBeVisible();
	await expect(
		article.getByRole('heading', { name: 'In 2026, global Internet traffic is estimated to reach' })
	).toBeVisible();
	await expect(
		article.getByText('Stacked together, they would reach nearly 20,000 kilometers into space.')
	).toBeVisible();
	await expect(article.getByText('9,200,000,000').first()).toBeVisible();
	await expect(article.getByText('183,908 km').first()).toBeVisible();
	await expect(article.locator('img[alt]:not([alt=""])')).toBeVisible();
	await expect(article.getByRole('link', { name: 'GitHub', exact: true })).toBeVisible();
	await expect(page.locator('canvas')).toHaveCount(0);
});

test('without WebGL a link to a section still leads there', async ({ page }) => {
	const title = en.info.find(({ id }) => id === 'sources')!.title;
	await loadPage(page, '/#sources');
	const article = page.locator('main.fallback');
	await expect(article).toBeVisible();
	await expect(article.getByRole('heading', { name: title, exact: true })).toBeInViewport();
	// Not because the article is so short that everything is in view.
	await expect(article.getByRole('heading', { level: 1 })).not.toBeInViewport();
});

test('a scene link without WebGL keeps the step while changing languages', async ({ page }) => {
	await loadPage(page, '/es/?step=crossing');
	const article = page.locator('main.fallback');
	await expect(article.locator('#step-crossing')).toBeInViewport();
	await article.locator('a[hreflang=en]').click();
	await expect(page).toHaveURL(/:\d+\/\?step=crossing$/);
	await expect(article.locator('#step-crossing')).toBeInViewport();
	await expect(page.locator('html')).toHaveAttribute('lang', 'en');
	await article.locator('a[hreflang="ja"]').click();
	await expect(page).toHaveURL(/\/ja\/\?step=crossing$/);
	await page.goto('/');
	await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
});
