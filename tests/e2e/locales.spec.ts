import { expect, test } from '@playwright/test';
import { DEFAULT_LOCALE, LOCALES } from '#lib/i18n/registry.ts';
import { finish, open, pose, sentences, state } from './helpers';

/** Each language at its own address, written the right way round, with its own words on screen. */
for (const locale of LOCALES.filter((l) => l.code !== DEFAULT_LOCALE)) {
	test(`${locale.code}: opens at its own address and goes on with Next`, async ({ page }) => {
		const errors: string[] = [];
		const hosts = new Set<string>();
		page.on('pageerror', (e) => errors.push(e.message));
		page.on('request', (r) => /^https?:/.test(r.url()) && hosts.add(new URL(r.url()).host));
		await open(page, `/${locale.code}/?inspect`);
		const html = page.locator('html');
		await expect(html).toHaveAttribute('lang', locale.code);
		await expect(html).toHaveAttribute('dir', locale.dir);
		await expect(page.getByTestId('language')).toContainText(locale.name);

		await page.getByTestId('start').click();
		await finish(page);
		const catalog = await locale.load();
		const opening = (catalog.narrative.cues['traffic.lead'] as string | undefined)?.split('{')[0]?.trim();
		const shown = (await sentences(page)).join(' ');
		expect(shown.length).toBeGreaterThan(0);
		if (opening) expect(shown).toContain(opening.slice(0, 8));
		await page.getByTestId('next').click();
		await expect
			.poll(async () => (await state(page)).stop + 10 * (await state(page)).index)
			.toBeGreaterThan(0);
		expect([...hosts]).toHaveLength(1);
		expect(errors).toEqual([]);
	});
}

test('another language takes the place of this one where the visitor is, and is remembered', async ({
	page
}) => {
	await open(page);
	await page.getByTestId('start').click();
	await finish(page);
	await page.getByTestId('next').click();
	await finish(page);
	const before = await state(page);
	const camera = await pose(page);
	// Gone if the page were loaded again.
	await page.evaluate(() => Object.assign(window, { stayed: true }));

	const menu = page.getByTestId('language');
	await menu.focus();
	await page.keyboard.press('Enter');
	await expect(menu).toHaveAttribute('aria-expanded', 'true');
	const chinese = page.locator('#languages a[lang="zh-Hant"]');
	await expect(chinese).toHaveAttribute('hreflang', 'zh-Hant');
	await chinese.click();

	await expect(page).toHaveURL(/\/zh-Hant\/\?inspect$/);
	await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hant');
	await expect(menu).toHaveAttribute('aria-expanded', 'false');
	await expect(menu).toBeFocused();
	expect(await page.evaluate(() => 'stayed' in window)).toBe(true);
	const after = await state(page);
	expect([after.mode, after.index, after.stop]).toEqual([before.mode, before.index, before.stop]);
	expect(await pose(page)).toEqual(camera);
	const chosen = await LOCALES.find((l) => l.code === 'zh-Hant')!.load();
	await expect(page.getByTestId('next')).toContainText(chosen.ui['tour.next'] as string);
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('how-we-connect') ?? '{}').locale)).toBe(
		'zh-Hant'
	);

	// The root address now opens in Chinese; English is one choice away.
	await page.goto('/?inspect');
	await expect(page).toHaveURL(/\/zh-Hant\/\?inspect$/);
	await page.waitForFunction(() => window.hwc?.state.ready);
	await page.getByTestId('language').click();
	await page.locator('#languages a[lang="en"]').click();
	await expect(page).toHaveURL(/\/\?inspect$/);
	await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
	await page.goto('/?inspect');
	await expect(page).toHaveURL(/:\d+\/\?inspect$/);
});

test('the menu of languages is closed with Escape and read in each language', async ({ page }) => {
	await open(page, '/zh-Hant/?inspect');
	const menu = page.getByTestId('language');
	await menu.click();
	const links = page.locator('#languages a');
	await expect(links).toHaveCount(LOCALES.length);
	for (const l of LOCALES) await expect(page.locator(`#languages a[lang="${l.code}"]`)).toHaveText(l.name);
	await expect(page.locator('#languages a[aria-current]')).toBeFocused();
	await page.keyboard.press('ArrowDown');
	await expect(page.locator('#languages a[lang="es"]')).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(menu).toHaveAttribute('aria-expanded', 'false');
	await expect(menu).toBeFocused();
	await expect(menu).toHaveAccessibleName(/^語言/);
});
