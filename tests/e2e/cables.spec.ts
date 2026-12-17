import { expect, type Page, test } from '@playwright/test';
import { en } from '#lib/i18n/locales/en/index.ts';
import details from '../../src/lib/data/cables.json' with { type: 'json' };
import network from '../../src/lib/data/network.json' with { type: 'json' };
import { geoToUnit } from '../../src/lib/world/math';
import { open } from './helpers';

/** A point on screen where the engine finds a cable. */
const somewhere = (page: Page) =>
	page.evaluate(() => {
		for (let y = innerHeight * 0.3; y < innerHeight * 0.75; y += 4)
			for (let x = innerWidth * 0.3; x < innerWidth * 0.8; x += 4) {
				const pick = window.hwc.pickAt(x, y, 6);
				if (pick?.kind === 'cable') return { x, y, name: pick.name };
			}
		throw new Error('no cable in view');
	});
const arrived = (page: Page) =>
	page.waitForFunction(() => window.hwc.state.cable >= 0 && !window.hwc.state.flying, null, {
		timeout: 60_000
	});

test('clicking a cable shows all of it and what is known about it', async ({ page }) => {
	await open(page);
	const hit = await somewhere(page);
	await page.mouse.click(hit.x, hit.y);
	const panel = page.getByTestId('cable');
	await expect(panel.getByRole('heading', { level: 2 })).toHaveText(hit.name);
	await expect(panel).toContainText(en.ui['cable.since']);
	await expect(panel.getByRole('listitem').first()).toBeVisible();
	await expect(panel.getByRole('link', { name: en.ui['cable.source'] })).toHaveAttribute('href', /^https?:/);
	await arrived(page);
	// Every landing on the near side is inside the window.
	const marks = await page.evaluate(() => window.hwc.live.landings);
	expect(marks.length).toBeGreaterThan(1);
	for (const m of marks.filter((mark) => mark.visible)) {
		expect(m.x).toBeGreaterThan(0);
		expect(m.x).toBeLessThan(page.viewportSize()!.width);
		expect(m.y).toBeGreaterThan(0);
		expect(m.y).toBeLessThan(page.viewportSize()!.height);
	}
	await page.keyboard.press('Escape');
	await expect(panel).toHaveCount(0);
});

test('cables can be found and opened with the keyboard alone', async ({ page }) => {
	await open(page);
	await page.getByTestId('cables').focus();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('searchbox')).toBeFocused();
	await page.keyboard.type('marea');
	await expect(page.getByRole('status').filter({ hasText: 'submarine cable' })).toHaveText(
		/^1 submarine cable$/
	);
	await page.keyboard.press('Tab');
	await page.keyboard.press('Tab');
	await page.keyboard.press('Enter');
	await expect(page.getByRole('heading', { name: 'MAREA' })).toBeFocused();
	await arrived(page);
	await page.keyboard.press('Escape');
	await expect(page.getByTestId('cable')).toHaveCount(0);
});

test('a place finds the cables that land there', async ({ page }) => {
	await open(page);
	await page.getByTestId('cables').click();
	await page.getByRole('searchbox').fill('toucheng');
	const expected = details.filter((d) => d.landings.some(([place]) => /toucheng/i.test(String(place))));
	expect(expected.length).toBeGreaterThan(1);
	await expect(page.getByTestId('cable').getByRole('listitem')).toHaveCount(expected.length);
	await page.getByRole('searchbox').fill('no such cable');
	await expect(page.getByTestId('cable').getByRole('listitem')).toHaveCount(0);
});

test('the scale bar is right close to a short cable', async ({ page }) => {
	const index = details.findIndex((d) => d.landings.length === 2 && d.drawnKm > 10 && d.drawnKm < 16);
	await open(page, `/?inspect&cable=${network.cables[index]!.id}`);
	await arrived(page);
	const [a, b] = await page.evaluate(() => window.hwc.live.landings);
	const pixels = Math.hypot(a!.x - b!.x, a!.y - b!.y);
	const km = (pixels * (await page.evaluate(() => window.hwc.live.metresPerPixel))) / 1000;
	const [from, to] = details[index]!.landings.map(([, lat, lon]) => geoToUnit(Number(lat), Number(lon)));
	expect(km / (from!.angleTo(to!) * 6371)).toBeCloseTo(1, 0);
});

test('a cable without a known year says so and shows none', async ({ page }) => {
	const index = network.cables.findIndex((c) => c.year === null);
	await open(page, `/?inspect&cable=${network.cables[index]!.id}`);
	const panel = page.getByTestId('cable');
	await expect(panel).toContainText(en.ui['cable.undated']);
	await expect(panel).not.toContainText('null');
	await expect(panel.getByRole('link', { name: en.ui['cable.source'] })).toHaveAttribute(
		'href',
		details[index]!.source
	);
});

test('a drawn length is told apart from a published one that differs a lot', async ({ page }) => {
	const share = (d: (typeof details)[number]) => (d.lengthKm ? d.drawnKm / d.lengthKm : null);
	const first = {
		far: details.findIndex((d) => (share(d) ?? 1) < 0.7),
		near: details.findIndex((d) => Math.abs((share(d) ?? 0) - 1) < 0.05),
		none: details.findIndex((d) => !d.lengthKm)
	};
	const { 'cable.length': published, 'cable.drawn': drawn } = en.ui;
	for (const [which, labels] of [
		['far', [published, drawn]],
		['near', [published]],
		['none', [drawn]]
	] as const) {
		const index = first[which];
		expect(index, which).toBeGreaterThanOrEqual(0);
		await open(page, `/?inspect&cable=${network.cables[index]!.id}`);
		const panel = page.getByTestId('cable');
		await expect(panel.getByRole('heading', { level: 2 })).toHaveText(network.cables[index]!.name);
		const terms = panel.locator('dt').filter({ hasText: /length/i });
		await expect(terms, which).toHaveText([...labels]);
		const { lengthKm, drawnKm } = details[index]!;
		const wanted = [...(lengthKm ? [lengthKm] : []), ...(labels.some((l) => l === drawn) ? [drawnKm] : [])];
		const shown = await terms.evaluateAll((all) =>
			all.map((e) => Number(e.nextElementSibling!.textContent!.replace(/[^\d.]/g, '')))
		);
		expect(shown.length).toBe(wanted.length);
		for (const [i, km] of shown.entries()) expect(Math.abs(km - wanted[i]!), which).toBeLessThanOrEqual(0.51);
	}
});

test('landings of which only the town is known are marked', async ({ page }) => {
	const index = details.findIndex((d) => {
		const towns = d.landings.filter(([, , , kind]) => kind === 'town').length;
		return towns > 0 && towns < d.landings.length;
	});
	await open(page, `/?inspect&cable=${network.cables[index]!.id}`);
	const panel = page.getByTestId('cable');
	const towns = details[index]!.landings.filter(([, , , kind]) => kind === 'town').length;
	await expect(panel.getByRole('listitem').filter({ hasText: '*' })).toHaveCount(towns);
	await expect(panel).toContainText(en.ui['cable.town']);
});

test('the tour lets go of a chosen cable', async ({ page }) => {
	await open(page, '/?inspect&cable=marea');
	await arrived(page);
	await page.getByTestId('start').click();
	await expect(page.getByTestId('cable')).toHaveCount(0);
	expect(await page.evaluate(() => window.hwc.state.cable)).toBe(-1);
});

test.describe('on a phone', () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
	test('a tap opens a cable below the globe', async ({ page }) => {
		await open(page);
		const hit = await somewhere(page);
		await page.touchscreen.tap(hit.x, hit.y);
		const panel = page.getByTestId('cable');
		await expect(panel.getByRole('heading', { level: 2 })).toBeVisible();
		const box = (await panel.boundingBox())!;
		expect(box.y).toBeGreaterThan(300);
		expect(box.y + box.height).toBeLessThanOrEqual(845);
	});

	test('the list of all cables scrolls and can be searched', async ({ page }) => {
		await open(page);
		await page.getByTestId('cables').tap();
		const panel = page.getByTestId('cable');
		const rows = panel.getByRole('listitem');
		await expect(rows).toHaveCount(network.cables.length);
		await rows.last().scrollIntoViewIfNeeded();
		await expect(rows.last()).toBeInViewport();
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
		await page.getByRole('searchbox').fill('marea');
		await rows.first().getByRole('button').tap();
		await expect(panel.getByRole('heading', { level: 2 })).toHaveText('MAREA');
	});
});
