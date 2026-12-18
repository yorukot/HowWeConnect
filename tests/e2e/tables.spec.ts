import { expect, type Page, test } from '@playwright/test';
import { en } from '#lib/i18n/locales/en/index.ts';
import { choice, chosen, drives, go, names, open, pose, row, settled, tab, tables, visit } from './helpers';

const PLACE = en.ui['explore.users'];

test('groups form again, one drive can be looked at, and the whole comes back', async ({ page }) => {
	test.slow();
	await visit(page, PLACE);
	await choice(page, tab('requests')).click();
	await settled(page);
	await choice(page, tab('whole')).click();
	await settled(page);
	const [before, whole] = [await drives(page), await pose(page)];

	await choice(page, tab('regroup')).click();
	expect(await page.evaluate(() => window.hwc.director.exhibit.moving)).toBe(true);
	// While the drives are on their way none of them has a name.
	await expect.poll(() => page.evaluate(() => window.hwc.live.tags.length)).toBe(0);
	await settled(page);
	expect(await drives(page)).toEqual(before);
	expect(await names(page)).toContain('4.5% Googlebot');

	await row(page, 'Googlebot').getByRole('button').click();
	await settled(page);
	await choice(page, tab('inspect')).click();
	await settled(page);
	const close = await page.evaluate(() => {
		const { drivesAt, tags } = window.hwc.live;
		const own = tags.find((tag) => tag.group.id === 'googlebot')!.group.units.map((u) => drivesAt[u]!);
		return Math.max(
			...own
				.filter((b) => b.right > 0 && b.left < innerWidth && b.bottom > 0 && b.top < innerHeight)
				.map((b) => (b.right - b.left) / innerWidth)
		);
	});
	// A drive of the chosen group fills a good part of the window.
	expect(close).toBeGreaterThan(0.2);
	expect(await chosen(page)).toEqual(['googlebot']);

	await choice(page, tab('whole')).click();
	await settled(page);
	const back = await pose(page);
	expect(back.dist).toBeCloseTo(whole.dist, 4);
	for (let i = 0; i < 4; i++) expect(Math.abs(back.quat[i]!)).toBeCloseTo(Math.abs(whole.quat[i]!), 4);
	expect(await chosen(page)).toEqual(['googlebot']);
});

/** The tables, each with every way to count it. */
const everyTable = async (page: Page, visitEach: (name: string) => Promise<void>) => {
	await go(page, PLACE);
	const groups = tables(page).locator('.choice');
	for (const table of await groups.first().getByRole('button').allInnerTexts()) {
		await groups.first().getByRole('button', { name: table, exact: true }).click();
		// Some tables are counted in one way only and so offer no second group.
		const ways = (await groups.count()) > 1 ? await groups.nth(1).getByRole('button').allInnerTexts() : [''];
		for (const way of ways) {
			if (way) await groups.nth(1).getByRole('button', { name: way, exact: true }).click();
			await settled(page);
			await visitEach([table, way].filter(Boolean).join(', '));
		}
	}
};

test.describe('in a window of 1440 × 900', () => {
	test.use({ viewport: { width: 1440, height: 900 }, contextOptions: { reducedMotion: 'reduce' } });
	test('the buttons of each choice stand on one line', async ({ page }) => {
		test.slow();
		await open(page);
		const broken: string[] = [];
		await everyTable(page, async (name) => {
			const lines = await tables(page)
				.locator('.choice')
				.evaluateAll((groups) =>
					groups.map(
						(g) =>
							new Set([...g.querySelectorAll('button')].map((b) => Math.round(b.getBoundingClientRect().top)))
								.size
					)
				);
			lines.forEach((n, i) => n === 1 || broken.push(`${name}: choice ${i + 1} takes ${n} lines`));
		});
		expect(broken).toEqual([]);
	});
});

for (const [width, height] of [
	[1280, 560],
	[390, 844],
	[844, 390]
] as const)
	test.describe(`in a window of ${width} × ${height}`, () => {
		test.use({
			viewport: { width, height },
			hasTouch: width < 1000,
			contextOptions: { reducedMotion: 'reduce' }
		});
		test('rows that do not fit announce themselves until one has scrolled to the last', async ({ page }) => {
			test.slow();
			await open(page);
			const rows = tables(page).locator('.rows');
			const measure = () =>
				rows.evaluate((e) => ({
					hidden: e.scrollHeight - e.scrollTop - e.clientHeight > 4,
					fades: getComputedStyle(e).maskImage !== 'none'
				}));

			await everyTable(page, async (name) => {
				const { hidden } = await measure();
				await expect.poll(measure, { message: name }).toEqual({ hidden, fades: hidden });
				if (!hidden) return;
				await rows.evaluate((e) => e.scrollTo({ top: e.scrollHeight, behavior: 'instant' }));
				await expect
					.poll(measure, { message: `${name}, at its end` })
					.toEqual({ hidden: false, fades: false });
				await expect(rows.locator('tbody tr').last()).toBeInViewport({ ratio: 0.9 });
			});
		});
	});
