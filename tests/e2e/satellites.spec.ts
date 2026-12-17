import { expect, type Page, test } from '@playwright/test';
import { en } from '#lib/i18n/locales/en/index.ts';
import { open, pose, state } from './helpers';

/**
 * The tool for single satellites in "Internet from space": search, facts, following and the clock.
 */
const { ui } = en;
const ISS = 25544;
const clock = (page: Page) => page.evaluate(() => window.hwc.live.clock);
const still = (page: Page) =>
	expect.poll(async () => (({ waiting, flying }) => waiting || flying)(await state(page))).toBe(false);

/** Opens the first view in which every satellite of the catalogue can be picked. */
async function openCatalogue(page: Page): Promise<void> {
	await open(page);
	await page.evaluate(() => window.hwc.visit('space' as Parameters<typeof window.hwc.visit>[0]));
	await still(page);
	await expect(page.getByTestId('find-satellite')).toBeVisible();
}

async function choose(page: Page, name: string): Promise<void> {
	await page.getByTestId('find-satellite').click();
	await page.getByRole('searchbox', { name: ui['satellite.search'] }).fill(name);
	await page.locator('.index button').first().click();
	await expect(page.getByTestId('satellite')).toBeVisible();
	await still(page);
}

test('a satellite is found by its number, and its facts are shown', async ({ page }) => {
	await openCatalogue(page);
	await choose(page, String(ISS));
	const facts = page.getByTestId('satellite');
	await expect(facts).toContainText(ui['satellite.known.25544']);
	await expect(facts).toContainText(String(ISS));
	await expect(facts).toContainText(ui['satellite.calculated']);
	// The height comes from the orbit: the station flies at about 400 km.
	const text = await facts.innerText();
	const height = Number(/([\d,]+)\s*km/.exec(text)?.[1]?.replace(',', ''));
	expect(height).toBeGreaterThan(380);
	expect(height).toBeLessThan(450);
});

test('time stands still, runs, and stands still again', async ({ page }) => {
	await openCatalogue(page);
	await choose(page, String(ISS));
	await page.getByRole('button', { name: ui['clock.600.label'] }).click();
	const before = await clock(page);
	await expect.poll(async () => (await clock(page)) - before).toBeGreaterThan(300);
	await page.getByRole('button', { name: ui['clock.0.label'] }).click();
	const stopped = await clock(page);
	await page.waitForTimeout(1200);
	expect(await clock(page)).toBe(stopped);
});

test('following holds the satellite until the visitor takes the camera', async ({ page }) => {
	await openCatalogue(page);
	await choose(page, String(ISS));
	const follow = page.getByTestId('follow');
	if (!(await state(page)).following) await follow.click();
	await expect.poll(async () => (await state(page)).following).toBe(true);
	await page.getByRole('button', { name: ui['clock.600.label'] }).click();
	const from = await pose(page);
	await expect
		.poll(async () => Math.hypot(...(await pose(page)).quat.map((x, i) => x - from.quat[i]!)))
		.toBeGreaterThan(0.02);
	const { width, height } = page.viewportSize()!;
	await page.mouse.move(width * 0.7, height * 0.4);
	await page.mouse.down();
	await page.mouse.move(width * 0.62, height * 0.5, { steps: 5 });
	await page.mouse.up();
	await expect.poll(async () => (await state(page)).following).toBe(false);
});

test('the button leads back to all satellites', async ({ page }) => {
	await openCatalogue(page);
	await choose(page, String(ISS));
	await page.getByRole('button', { name: ui['satellite.all'] }).click();
	await expect.poll(async () => (await state(page)).satellite).toBe(-1);
	await still(page);
	await expect(page.getByTestId('find-satellite')).toBeVisible();
});
