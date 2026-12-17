import { expect, test } from '@playwright/test';
import { choose, enter, figure, tellsAndExplores, visit } from './chapter';

/** Part 06, "Beyond the reach of cables". */
tellsAndExplores({
	chapter: 'remote',
	doors: true
});

test('passengers share one connection: the parts add up to the whole', async ({ page }) => {
	test.slow();
	await visit(page, 'remote');
	await enter(page, 'shared-connection');
	const total = await figure(page, 'figure.share.total');
	expect(total).toBeGreaterThan(0);
	for (const passengers of [1, 10, 50, 100, 200]) {
		await choose(page, 'passengers', passengers);
		expect(await figure(page, 'figure.share.active')).toBe(passengers);
		expect(await figure(page, 'figure.share.total')).toBe(total);
		expect(passengers * (await figure(page, 'figure.share.each'))).toBeCloseTo(total, 5);
	}
});

test('the two orbits have their real heights', async ({ page }) => {
	test.slow();
	await visit(page, 'remote');
	await enter(page, 'two-orbits');
	// A geostationary satellite stands 35,786 km above the equator; low orbits end at 2,000 km.
	expect(Math.abs((await figure(page, 'figure.orbit.high')) - 35_786)).toBeLessThan(10);
	const low = await figure(page, 'figure.orbit.low');
	expect(low).toBeGreaterThan(300);
	expect(low).toBeLessThan(2000);
});
