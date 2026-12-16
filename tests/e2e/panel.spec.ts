import { expect, test } from '@playwright/test';
import { finish, open, pose, state } from './helpers';

test('opens at the notes for the current scene and returns to that scene', async ({ page }) => {
	await open(page);
	await page.getByTestId('start').click();
	await page.getByTestId('next').click();
	await page.getByTestId('next').click();
	await finish(page);
	const before = await pose(page);
	await page.getByTestId('info').focus();
	await page.keyboard.press('Enter');
	const panel = page.getByRole('dialog');
	await expect(panel).toBeVisible();
	await expect(page).toHaveURL(/#stack$/);
	await expect(panel.getByRole('heading', { name: 'The stack of hard drives' })).toBeInViewport();
	await page.keyboard.press('Escape');
	await expect(panel).toBeHidden();
	await expect(page.getByTestId('info')).toBeFocused();
	expect((await state(page)).index).toBe(2);
	expect(await pose(page)).toEqual(before);
});

test('holds the tour while it is open', async ({ page }) => {
	await open(page);
	await page.getByTestId('start').click();
	await page.getByRole('switch', { name: 'Autoplay' }).click();
	await page.getByTestId('info').click();
	await expect(page.getByRole('dialog')).toBeVisible();
	await page.waitForTimeout(300);
	const time = () => page.evaluate(() => window.hwc.director.machine.state.time);
	const at = await time();
	await page.waitForTimeout(1500);
	expect(await time()).toBe(at);
	await page.keyboard.press('Escape');
	await expect.poll(time).toBeGreaterThan(at);
	expect((await state(page)).autoplay).toBe(true);
});

test('every section has an address, and the browser goes back', async ({ page }) => {
	await page.goto('/?inspect#limitations');
	const panel = page.getByRole('dialog');
	await expect(panel.getByRole('heading', { name: 'Scientific limitations' })).toBeInViewport();
	await panel.getByRole('link', { name: 'Data sources' }).click();
	await expect(page).toHaveURL(/#sources$/);
	await expect(panel.getByRole('heading', { name: 'Data sources' })).toBeInViewport();
	await page.goBack();
	await expect(page).toHaveURL(/#limitations$/);
	const names = [
		'About',
		'Data sources',
		'Methodology',
		'Calculations',
		'Assumptions',
		'Scientific limitations',
		'Credits',
		'Last updated'
	];
	for (const name of names) await expect(panel.getByRole('link', { name, exact: true })).toHaveCount(1);
	const links = await panel
		.locator('a[href^="http"]')
		.evaluateAll((all) => all.map((a) => (a as HTMLAnchorElement).href));
	expect(links.length).toBeGreaterThan(20);
	expect(links.every((l) => l.startsWith('http'))).toBe(true);
});

test('keeps the keyboard inside while open', async ({ page }) => {
	await open(page);
	await page.getByTestId('info').click();
	const panel = page.getByRole('dialog');
	await expect(panel).toBeVisible();
	for (let i = 0; i < 60; i++) await page.keyboard.press('Tab');
	expect(
		await page.evaluate(() => {
			const a = document.activeElement;
			return a === document.body || !!a?.closest('dialog, [role=dialog]');
		})
	).toBe(true);
});

test('remembers the display settings', async ({ page }) => {
	await open(page, '/?inspect#display');
	await page.getByRole('radio', { name: 'Medium' }).check();
	await page.getByRole('radio', { name: 'Reduced' }).check();
	await page.reload();
	await page.waitForFunction(() => window.hwc?.state.ready);
	expect(await state(page)).toMatchObject({ tier: 'medium', quality: 'medium' });
	expect(await page.evaluate(() => window.hwc.director.reduced)).toBe(true);
});
