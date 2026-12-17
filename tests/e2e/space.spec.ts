import { expect, type Page, test } from '@playwright/test';
import { shareOf } from '#lib/space/capacity.ts';
import { DEG } from '#lib/world/math.ts';
import { FOV_DEG } from '#lib/world/pose.ts';
import facts from '../../src/lib/data/facts.json' with { type: 'json' };
import { choose, enter, figure, figures, item, list, tellsAndExplores, ui, views, visit } from './chapter';
import { rest, state } from './helpers';

/**
 * Part 07, "Internet from space". The tool for single satellites has its own tests in satellites.spec.ts.
 */
tellsAndExplores({
	chapter: 'space',
	doors: true
});

/** The values of one choice of the view on show. */
const valuesOf = (page: Page, choice: string): Promise<number[]> =>
	page.evaluate(
		(wanted) => [...window.hwc.director.view!.choices!.find(({ id }) => id === wanted)!.values],
		choice
	);

const only = async (page: Page) => Object.values(await figures(page))[0] ?? NaN;

test('the numbers of the catalogue agree with each other', async ({ page }) => {
	test.slow();
	await visit(page, 'space');
	await enter(page, 'all-satellites');
	const active = await figure(page, 'figure.satellites');
	let purposes = 0;
	for (const n of [1, 2, 3, 4, 5]) {
		await choose(page, 'purpose', n);
		const count = await figure(page, `choice.purpose.${n}`);
		expect(count, String(ui[`choice.purpose.${n}`])).toBeGreaterThan(0);
		purposes += count;
	}
	expect(purposes).toBeLessThanOrEqual(active);

	await enter(page, 'constellations');
	const five = await figure(page, 'figure.five');
	let networks = 0;
	for (const n of [1, 2, 3, 4, 5]) {
		await choose(page, 'network', n);
		networks += await only(page);
	}
	expect(networks).toBe(five);
	expect(five).toBeLessThan(active);
});

test('the three orbits stand still, or run at the chosen speed', async ({ page }) => {
	test.slow();
	await visit(page, 'space');
	await enter(page, 'three-orbits');
	const clock = () => page.evaluate(() => window.hwc.director.layers.space.clock);
	for (const [pace, moves] of [
		[0, false],
		[60, true],
		[900, true]
	] as const) {
		await choose(page, 'orbit-pace', pace);
		const [before, { frames }] = [await clock(), await page.evaluate(() => window.hwc.stats)];
		if (moves) {
			await expect
				.poll(async () => (await clock()) - before, { message: `${pace} times`, timeout: 20_000 })
				.toBeGreaterThan(pace);
			expect(await page.evaluate(() => window.hwc.stats.frames)).toBeGreaterThan(frames);
		} else {
			await page.waitForTimeout(1500);
			expect(await clock()).toBe(before);
		}
	}
});

test('more satellites see more of the Earth', async ({ page }) => {
	test.slow();
	await visit(page, 'space');
	await enter(page, 'coverage-lab');
	const seen: number[] = [];
	const counts = await valuesOf(page, 'lab-satellites');
	expect(counts.length).toBeGreaterThan(2);
	for (const count of counts) {
		await choose(page, 'lab-satellites', count);
		seen.push(await figure(page, 'figure.covered'));
	}
	expect(seen).toEqual([...seen].sort((a, b) => a - b));
	expect(new Set(seen).size).toBe(counts.length);
	expect(seen.at(-1)).toBeLessThanOrEqual(100);
});

test('users share what the satellites above them can carry', async ({ page }) => {
	test.slow();
	await visit(page, 'space');
	await enter(page, 'capacity-lab');
	const [users, serving] = [await valuesOf(page, 'lab-users'), await valuesOf(page, 'lab-serving')];
	expect(Math.min(users.length, serving.length)).toBeGreaterThan(1);
	for (const some of users) {
		await choose(page, 'lab-users', some);
		const shares: number[] = [];
		for (const above of serving) {
			await choose(page, 'lab-serving', above);
			const shown = await figure(page, 'figure.each');
			const share = shareOf(some, above);
			// Small numbers are printed with one decimal.
			expect(Math.abs(shown - share), `${some} users, ${above} satellites`).toBeLessThanOrEqual(
				share < 9.95 ? 0.0501 : 0.501
			);
			shares.push(shown);
		}
		// More satellites never carry less, and twice as many never twice as much, as printed too.
		for (let i = 1; i < shares.length; i++) {
			expect(shares[i]).toBeGreaterThanOrEqual(shares[i - 1]!);
			expect(shares[i]! / shares[i - 1]!).toBeLessThan(serving[i]! / serving[i - 1]!);
		}
	}
});

test('no signal is faster than light on the shortest way', async ({ page }) => {
	test.slow();
	const places = {
		taipei: [25.04, 121.56],
		losAngeles: [34.05, -118.24],
		london: [51.51, -0.13],
		paris: [48.86, 2.35],
		newYork: [40.71, -74.01],
		frankfurt: [50.11, 8.68],
		singapore: [1.35, 103.82],
		perth: [-31.95, 115.86],
		johannesburg: [-26.2, 28.05]
	} as const;
	const km = (a: keyof typeof places, b: keyof typeof places) => {
		const [[f, l], [g, m]] = [places[a], places[b]].map((p) => p.map((d) => (d * Math.PI) / 180)) as [
			[number, number],
			[number, number]
		];
		return 6371 * Math.acos(Math.sin(f) * Math.sin(g) + Math.cos(f) * Math.cos(g) * Math.cos(l - m));
	};
	await visit(page, 'space');
	await enter(page, 'route-lab');
	const pairs = [
		['taipei', 'losAngeles'],
		['london', 'paris'],
		['london', 'newYork'],
		['frankfurt', 'singapore'],
		['perth', 'johannesburg']
	] as const;
	const won: string[] = [];
	for (const [n, [a, b]] of pairs.entries()) {
		await choose(page, 'lab-pair', n);
		const [space, glass] = [await figure(page, 'figure.by-space'), await figure(page, 'figure.by-glass')];
		const straight = km(a, b);
		expect(space, `${a} to ${b}, through space`).toBeGreaterThan((straight / 299_792) * 1000);
		expect(glass, `${a} to ${b}, through glass`).toBeGreaterThan((straight / 210_000) * 1000);
		won.push(space < glass ? 'space' : 'glass');
	}
	// Going up and down again only pays on long ways.
	expect(won[1]).toBe('glass');
	expect(won[4]).toBe('space');
});

// ── The catalogue of satellites ──────────────────────────────────────────────

test('a search that finds nothing says so, and the next one takes its place', async ({ page }) => {
	test.slow();
	await visit(page, 'space');
	await enter(page, 'all-satellites');
	const panel = page.getByTestId('satellite');
	const field = page.getByRole('searchbox', { name: String(ui['satellite.search']) });
	const find = page.getByTestId('find-satellite');
	await find.click();
	await expect(field).toBeFocused();
	await expect(panel.locator('.index button').first()).toBeVisible();
	await page.keyboard.type('qqqq');
	await expect(panel.getByRole('status')).toHaveText(String(ui['satellite.none']));
	await expect(panel.locator('.index button')).toHaveCount(0);

	await page.keyboard.press('Escape');
	await expect(panel).toHaveCount(0);
	await find.click();
	await expect(field).toBeFocused();
	await expect(field).toHaveValue('qqqq');
	const selected = await field.evaluate((e: HTMLInputElement) => [e.selectionStart, e.selectionEnd]);
	expect(selected).toEqual([0, 4]);
	await page.keyboard.type('starlink');
	await expect(field).toHaveValue('starlink');
	await expect(panel.locator('.index button').first()).toBeVisible();
	await expect(panel.getByRole('status')).not.toHaveText(String(ui['satellite.none']));
});

/** The lowest point of the globe in the window. */
const ground = async (page: Page): Promise<number> => {
	const { dist, lens, shiftY } = await page.evaluate(() => {
		const { dist, lens, shiftY } = window.hwc.director.pose;
		return { dist, lens: lens ?? 1, shiftY };
	});
	const { height } = page.viewportSize()!;
	const radius = Math.tan(Math.asin(facts.measurements['earth.radius'].value / (dist * lens)));
	return height * (0.5 - shiftY) + ((height / 2) * lens * radius) / Math.tan((FOV_DEG * DEG) / 2);
};

for (const [width, height] of [
	[1440, 900],
	[1280, 800],
	[1024, 768]
] as const)
	test.describe(`in a window of ${width} × ${height}`, () => {
		test.use({ viewport: { width, height }, contextOptions: { reducedMotion: 'reduce' } });
		test('the time stands below the Earth and covers nothing', async ({ page }) => {
			test.slow();
			await visit(page, 'space');
			const trouble: string[] = [];
			let count = 0;
			for (const name of await list(page)) {
				await item(page, name).click();
				await rest(page);
				if (!(await state(page)).catalog) continue;
				count++;
				const time = (await views(page).locator('.time').boundingBox())!;
				const earth = await ground(page);
				if (time.y < earth) trouble.push(`${name}: ${time.y.toFixed()} is above ${earth.toFixed()}`);
				const others = await page.evaluate(() =>
					[
						...document.querySelectorAll<HTMLElement>(
							'[data-testid=menu], .scale, .scale button, .views .lists, .views .tools, .views .figures.on, .marks .mark, header'
						)
					]
						.filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
						.map((e) => {
							const { left, right, top, bottom } = e.getBoundingClientRect();
							return { what: e.innerText.trim() || e.className, left, right, top, bottom };
						})
				);
				for (const { what, left, right, top, bottom } of others)
					if (
						Math.min(right, time.x + time.width) - Math.max(left, time.x) > 0 &&
						Math.min(bottom, time.y + time.height) - Math.max(top, time.y) > 0
					)
						trouble.push(`${name}: the time covers "${what}"`);
				if (time.x < 0 || time.x + time.width > width || time.y + time.height > height)
					trouble.push(`${name}: the time leaves the window`);
			}
			expect(count).toBeGreaterThan(0);
			expect(trouble).toEqual([]);
		});
	});
