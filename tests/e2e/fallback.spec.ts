import { expect, test } from '@playwright/test';

test.use({ launchOptions: { executablePath: process.env.CHROME, args: ['--disable-3d-apis'] } });

test('without WebGL the same content is an illustrated article', async ({ page }) => {
	await page.goto('/');
	const article = page.locator('main.fallback');
	await expect(article.getByText('This device cannot show the 3D view.')).toBeVisible();
	await expect(
		article.getByRole('heading', { name: 'In 2026, global Internet traffic is estimated to reach' })
	).toBeVisible();
	await expect(article.getByText('Laid end to end, they would stretch past the Moon.')).toBeVisible();
	await expect(article.getByText('7,812,500,000').first()).toBeVisible();
	await expect(article.locator('img').first()).toBeVisible();
	await expect(page.locator('canvas')).toHaveCount(0);
});
