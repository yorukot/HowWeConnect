import { expect, type Page, test } from '@playwright/test';
import { en } from '#lib/i18n/locales/en/index.ts';
import { finish, goTo, open, state } from './helpers';

/**
 * The map of networks of Explore (Part 09): the last picture of "The shape of the Internet" is taken
 * over as it is, a network is found by its number, Escape lets it go, and the keyboard reaches it all.
 */
const { ui } = en;
const still = (page: Page) =>
	expect.poll(async () => (({ waiting, flying }) => waiting || flying)(await state(page))).toBe(false);
const picked = async (page: Page) => /(?:^| )network:(-?\d+)/.exec((await state(page)).choices)?.[1];

async function fromTheScene(page: Page): Promise<void> {
	await open(page);
	await goTo(page, 'shape-topology');
	await finish(page);
	const before = await page.evaluate(() => ({ ...window.hwc.director.pose, quat: null, focus: null }));
	await page.getByTestId('exit').click();
	await expect.poll(async () => (await state(page)).view).toBe('network-map');
	await still(page);
	const after = await page.evaluate(() => ({ ...window.hwc.director.pose, quat: null, focus: null }));
	// The picture stays: the visitor goes on from where the tour left the camera.
	expect(after.dist / before.dist).toBeCloseTo(1, 3);
}

test('"Explore freely" at the end of the scene keeps the graph and opens the map of networks', async ({ page }) => {
	await fromTheScene(page);
	const s = await state(page);
	expect(s.mode).toBe('explore');
	expect(s.topic).toBe('networks');
	expect(await page.evaluate(() => window.hwc.director.layers.divide.graph.presence)).toBeGreaterThan(0.9);
	await expect(page.getByTestId('find-network')).toBeVisible();
});

test('a search for 15169 chooses Google’s main network, and Escape lets it go', async ({ page }) => {
	await fromTheScene(page);
	await page.getByTestId('find-network').click();
	const search = page.getByRole('searchbox', { name: ui['network.search'] });
	await expect(search).toBeFocused();
	await search.fill('15169');
	await page.locator('[data-testid="network"] .index button').first().click();
	const panel = page.getByTestId('network');
	await expect(panel).toContainText('AS15169');
	await expect(panel).toContainText(ui['network.country']);
	await expect(panel).toContainText(ui['network.links']);
	await expect(page.getByTestId('network-shown')).toContainText('CAIDA');
	expect(await picked(page)).toBe('0');
	await still(page);
	expect(await page.evaluate(() => window.hwc.director.layers.divide.graph.selected)).toBe(0);
	await page.keyboard.press('Escape');
	await expect.poll(() => picked(page)).toBe('-1');
	await expect(panel).toBeHidden();
	// The keyboard goes on where a network is found.
	await expect(page.getByTestId('find-network')).toBeFocused();
});

test('the keyboard reaches the search, and the search is read out', async ({ page }) => {
	await fromTheScene(page);
	await page.locator('body').click({ position: { x: 5, y: 5 } });
	let reached = false;
	for (let i = 0; i < 60 && !reached; i++) {
		await page.keyboard.press('Tab');
		reached = await page.evaluate(() => document.activeElement?.getAttribute('data-testid') === 'find-network');
	}
	expect(reached).toBe(true);
	await page.keyboard.press('Enter');
	const search = page.getByRole('searchbox', { name: ui['network.search'] });
	await expect(search).toBeFocused();
	await page.keyboard.type('AS3356');
	await expect(page.getByTestId('network').getByRole('status')).toContainText(/network/);
	await page.keyboard.press('Tab');
	await page.keyboard.press('Tab');
	await page.keyboard.press('Enter');
	await expect(page.getByTestId('network')).toContainText('AS3356');
});
