import { expect, test } from '@playwright/test';
import { about, choose, enter, figure, tellsAndExplores, value, visit } from './chapter';
import { arrive, go, goTo, open, picture, pose, rest, stats } from './helpers';

/** Part 05, "Beneath the ocean". */
tellsAndExplores({
	chapter: 'ocean',
	doors: false
});

test('nothing is drawn any more when the cable lies still', async ({ page }) => {
	test.slow();
	await open(page);
	await goTo(page, 'descent');
	await arrive(page);
	await expect.poll(async () => (await stats(page)).limit, { timeout: 20_000 }).toBe(0);
});

test('the layers of the cable open and close again', async ({ page }) => {
	test.slow();
	await visit(page, 'ocean');
	await enter(page, 'cable');
	const apart = (await picture(page)).layers;
	const before = await pose(page);
	const opened: number[] = [];
	for (const n of [0, 1, 2]) {
		await choose(page, 'layers', n);
		opened.push(await page.evaluate(() => window.hwc.director.layers.ocean.subsea.opened));
	}
	expect(opened[0]).toBeLessThan(opened[1]!);
	expect(opened[1]).toBeLessThan(opened[2]!);
	expect((await picture(page)).layers).toBe(apart);
	expect((await pose(page)).dist, 'the camera stays').toBeCloseTo(before.dist, 6);
	// Each material stands out in its turn, and all are equal again in the end.
	const lit = new Set<string>();
	const told = new Set<string>();
	for (const n of [1, 2, 3, 4, 5]) {
		await choose(page, 'material', n);
		lit.add(await page.evaluate(() => window.hwc.director.layers.ocean.subsea.layer));
		told.add(await about(page).innerText());
	}
	expect(lit.size).toBe(5);
	expect(told.size, 'each material has a sentence of its own').toBe(5);
	await choose(page, 'material', 0);
	expect((await picture(page)).layers).toBe(apart);
});

test('light needs the same time whether it is shown in real time or slowed down', async ({ page }) => {
	test.slow();
	await visit(page, 'ocean');
	await enter(page, 'light-path');
	for (const km of [1000, 5000, 12_000]) {
		await choose(page, 'distance', km);
		const times: number[] = [];
		for (const pace of [1, 100]) {
			await choose(page, 'pace', pace);
			expect(await figure(page, 'figure.fiber')).toBe(km);
			times.push(await figure(page, 'figure.transit'));
		}
		// Light in glass covers between 200,000 and 210,000 km in a second.
		expect(times[0], `${km} km`).toBeGreaterThanOrEqual(Math.floor(km / 210));
		expect(times[0], `${km} km`).toBeLessThanOrEqual(Math.ceil(km / 200));
		expect(times[1], `${km} km`).toBe(times[0]);
	}
});

test('the numbers of the cables agree with each other', async ({ page }) => {
	test.slow();
	await visit(page, 'ocean');
	await enter(page, 'length');
	const laid = await figure(page, 'figure.laid');
	expect(laid).toBeGreaterThan(1e6);
	expect(await figure(page, 'figure.trips')).toBe(Math.floor(laid / 40_075));
	await choose(page, 'laid', 0);
	expect(await page.evaluate(() => window.hwc.director.layers.ocean.globe.wound)).toBe(0);

	await enter(page, 'longest');
	await choose(page, 'equator', 1);
	const equator = await figure(page, 'figure.equator');
	expect(Math.round(equator / 100)).toBe(401);
	expect(await figure(page, 'figure.system')).toBeGreaterThan(equator);
	await expect(value(page, 'equator', 0)).toHaveAttribute('aria-pressed', 'false');
});

test('nothing of the sea is left over the Earth', async ({ page }) => {
	test.slow();
	await open(page);
	for (const id of ['crossing', 'descent', 'light']) {
		await goTo(page, id);
		await arrive(page);
		await page.keyboard.press('Escape');
		await go(page, 'Earth');
		await rest(page);
		const { water, subsea, fiber, shade } = await page.evaluate(() => window.hwc.director.layers.ocean);
		expect([water.presence, subsea.presence, fiber.presence, shade], id).toEqual([0, 0, 0, 0]);
	}
});
