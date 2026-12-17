import { expect, test } from '@playwright/test';
import { en } from '#lib/i18n/locales/en/index.ts';

test.use({ launchOptions: { executablePath: process.env.CHROME, args: ['--disable-3d-apis'] } });

test('without WebGL the same content is an illustrated article', async ({ page }) => {
	await page.goto('/');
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
	await expect(article.locator('img').first()).toBeVisible();
	await expect(page.locator('canvas')).toHaveCount(0);
});

test('without WebGL a link to a section still leads there', async ({ page }) => {
	const title = en.info.find(({ id }) => id === 'sources')!.title;
	await page.goto('/#sources');
	const article = page.locator('main.fallback');
	await expect(article).toBeVisible();
	await expect(article.getByRole('heading', { name: title, exact: true })).toBeInViewport();
	// Not because the article is so short that everything is in view.
	await expect(article.getByRole('heading', { level: 1 })).not.toBeInViewport();
});
