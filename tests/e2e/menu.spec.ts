import { expect, type Locator, type Page, test } from '@playwright/test';
import { en } from '#lib/i18n/locales/en/index.ts';
import { go, open, openMenu, place, rest, state, untidy } from './helpers';

/** The menu of free exploration (ui/Menu.svelte): the data to explore first, then the tour part by part. */
test.use({ contextOptions: { reducedMotion: 'reduce' } });

const ui: Record<string, unknown> = en.ui;
const word = (key: string): string => {
	const text = ui[key];
	if (typeof text !== 'string') throw new Error(`the catalog has no text "${key}"`);
	return text;
};
/** The data to explore that can be chosen now, in their order (src/lib/ui/menu.ts). */
const DATA = ['earth', 'countries', 'networks', 'users'];
/** The parts of the tour as the page has them: id, number and first step. */
const partsOf = (page: Page) =>
	page.evaluate(() =>
		(window.hwc.director.machine.steps as unknown as readonly { chapter: string }[]).reduce<
			{ id: string; n: number; start: number }[]
		>(
			(list, { chapter }, i) =>
				list.at(-1)?.id === chapter ? list : [...list, { id: chapter, n: list.length + 1, start: i }],
			[]
		)
	);
const attributes = (list: Locator, name: string) =>
	list.locator(`[${name}]`).evaluateAll((all, name) => all.map((e) => e.getAttribute(name)), name);

test('the data come first, then the tour part by part, with the hard drive in its first part', async ({
	page
}) => {
	await open(page);
	const button = page.getByTestId('menu');
	const panel = page.getByTestId('menu-panel');
	await expect(button).toHaveAccessibleName(word('menu.title'));
	await expect(button).toHaveAttribute('aria-expanded', 'false');
	await expect(panel).toBeHidden();
	await expect(page.getByRole('link', { name: word('guide.read') })).toHaveCount(0);
	await button.click();
	await expect(panel).toBeVisible();
	await expect(button).toHaveAttribute('aria-expanded', 'true');
	await expect(panel).toHaveRole('dialog');
	await expect(panel).toHaveAccessibleName(word('menu.title'));

	const data = panel.getByRole('list', { name: word('menu.data'), exact: true });
	const tour = panel.getByRole('list', { name: word('menu.tour'), exact: true });
	expect(await attributes(data, 'data-place')).toEqual(DATA);
	expect((await attributes(data, 'data-place'))[0]).toBe('earth');
	// Every part, in its order, says that it plays the tour from there.
	const parts = await partsOf(page);
	expect(parts).toHaveLength(9);
	expect(parts[1]).toMatchObject({ id: 'users', n: 2 });
	expect(await attributes(tour, 'data-part')).toEqual(parts.map((part) => part.id));
	for (const { id, n } of parts)
		await expect(tour.locator(`[data-part="${id}"]`)).toHaveAccessibleName(
			word('tour.part')
				.replace('{n}', String(n))
				.replace('{title}', word(`chapter.${id}`))
		);
	// The hard drive and the Moon belong to the first part, not to the data.
	const first = tour.getByRole('list', { name: word('chapter.scale'), exact: true });
	await expect(first.getByRole('button', { name: word('explore.drive'), exact: true })).toBeVisible();
	await expect(first.getByRole('button', { name: word('explore.system'), exact: true })).toBeVisible();
	await expect(data.getByRole('button', { name: word('explore.drive'), exact: true })).toHaveCount(0);
	// The views of a topic stand under its part.
	const ocean = tour.getByRole('list', { name: word('chapter.ocean'), exact: true });
	await expect(ocean.getByRole('button', { name: word('view.longest'), exact: true })).toBeAttached();
	// The data above the tour.
	const [above, below] = [(await data.boundingBox())!, (await tour.boundingBox())!];
	expect(above.y + above.height).toBeLessThanOrEqual(below.y);

	// Each place of the data says what can be done there; the one the visitor is at is marked, and has the keyboard.
	const earth = place(page, word('explore.earth'));
	await expect(earth).toHaveAccessibleDescription(word('menu.earth.about'));
	await expect(earth).toHaveAttribute('aria-current', 'location');
	await expect(earth).toBeFocused();
	await expect(panel.locator('[aria-current]')).toHaveCount(1);
});

test('a choice goes there and closes the menu; Escape, the close button and a click beside it close it too', async ({
	page
}) => {
	await open(page);
	const button = page.getByTestId('menu');
	const panel = page.getByTestId('menu-panel');

	await go(page, word('explore.system'));
	await expect.poll(async () => (await state(page)).subject).toBe('system');
	await expect(button).toBeFocused();
	await expect(button).toHaveAttribute('aria-expanded', 'false');
	await expect(place(page, { place: 'system' })).toHaveAttribute('aria-current', 'location');
	await rest(page);
	await go(page, word('explore.earth'));
	await expect.poll(async () => (await state(page)).subject).toBe('earth');
	await expect(place(page, word('explore.earth'))).toHaveAttribute('aria-current', 'location');
	await rest(page);

	// With the keyboard alone: open, move down, to the end, and Escape back to the button.
	await button.focus();
	await page.keyboard.press('Enter');
	await expect(panel).toBeVisible();
	await expect(place(page, word('explore.earth'))).toBeFocused();
	await page.keyboard.press('ArrowDown');
	await expect(panel.locator('[data-place]').nth(1)).toBeFocused();
	await page.keyboard.press('End');
	await expect(panel.getByRole('link', { name: word('guide.read') })).toBeFocused();
	await page.keyboard.press('ArrowUp');
	await expect(panel.locator(`[data-part="${(await partsOf(page)).at(-1)!.id}"]`)).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(panel).toBeHidden();
	await expect(button).toBeFocused();
	await expect(button).toHaveAttribute('aria-expanded', 'false');

	await button.click();
	await panel.getByRole('button', { name: word('menu.close'), exact: true }).click();
	await expect(panel).toBeHidden();
	await expect(button).toBeFocused();

	// A click beside it closes it, and reaches nothing behind it.
	await openMenu(page);
	const { width, height } = page.viewportSize()!;
	await page.mouse.click(width * 0.3, height * 0.5);
	await expect(panel).toBeHidden();
	expect(await state(page)).toMatchObject({ subject: 'earth', cable: -1, mode: 'explore' });
});

test('a view of a part opens in Explore, and a part plays the tour from its beginning', async ({ page }) => {
	await open(page);
	await openMenu(page);
	const view = page.getByTestId('menu-panel').locator('[data-view="longest"]');
	await view.scrollIntoViewIfNeeded();
	await view.click();
	await expect.poll(async () => (await state(page)).view).toBe('longest');
	expect(await state(page)).toMatchObject({ mode: 'explore', topic: 'ocean' });
	await expect(view).toHaveAttribute('aria-current', 'location');
	await rest(page);

	await openMenu(page);
	const part = page.getByTestId('menu-panel').locator('[data-part="remote"]');
	await part.scrollIntoViewIfNeeded();
	await part.click();
	await expect.poll(async () => (await state(page)).mode).toBe('tour');
	expect((await state(page)).index).toBe((await partsOf(page)).find((p) => p.id === 'remote')!.start);
	await expect(page.getByTestId('menu')).toHaveCount(0);
});

test('the tour leaves the menu to Explore, where it stands beside the way back into the tour', async ({
	page
}) => {
	await open(page);
	await page.getByTestId('start').click();
	await expect.poll(async () => (await state(page)).mode).toBe('tour');
	await expect(page.getByTestId('menu')).toHaveCount(0);
	await page.getByTestId('exit').click();
	await expect.poll(async () => (await state(page)).mode).toBe('explore');
	const [resume, menu] = [page.getByTestId('resume'), page.getByTestId('menu')];
	await expect(resume).toBeVisible();
	await expect(menu).toBeVisible();
	const [a, b] = [(await resume.boundingBox())!, (await menu.boundingBox())!];
	expect(a.x + a.width).toBeLessThanOrEqual(b.x);
	expect(Math.abs(a.y - b.y)).toBeLessThan(2);
});

for (const [width, height] of [
	[1440, 900],
	[768, 1024],
	[390, 844],
	[844, 390]
] as const)
	test.describe(`in a window of ${width} × ${height}`, () => {
		test.use({ viewport: { width, height }, hasTouch: width < 1000 });
		test('the button and the menu fit, and cover none of the other controls', async ({ page }) => {
			await open(page);
			await rest(page);
			expect(await untidy(page)).toEqual([]);
			const button = (await page.getByTestId('menu').boundingBox())!;
			// A phone has no zoom buttons: two fingers zoom there.
			const zoomIn = page.getByRole('button', { name: word('explore.zoomIn') });
			const zoom = (await zoomIn.count()) ? await zoomIn.boundingBox() : null;
			await openMenu(page, width < 1000 ? 'tap' : 'click');
			const panel = (await page.getByTestId('menu-panel').boundingBox())!;
			expect(panel.x).toBeGreaterThanOrEqual(0);
			expect(panel.x + panel.width).toBeLessThanOrEqual(width + 0.5);
			expect(panel.y).toBeGreaterThanOrEqual(0);
			expect(panel.y + panel.height).toBeLessThanOrEqual(height + 0.5);
			if (width > 700) {
				// At the right, below the button, and above the zoom.
				expect(width - (panel.x + panel.width)).toBeLessThan(40);
				expect(panel.y).toBeGreaterThanOrEqual(button.y + button.height - 1);
				expect(panel.width).toBeLessThan(width / 2);
				if (zoom) expect(panel.y + panel.height).toBeLessThanOrEqual(zoom.y);
			} else {
				// A sheet over the whole width at the bottom.
				expect(panel.width).toBeGreaterThanOrEqual(width - 1);
				expect(height - (panel.y + panel.height)).toBeLessThan(1);
			}
			// The last part can be reached, and a finger finds the data and the parts.
			const end = (await partsOf(page)).at(-1)!.id;
			const last = page.getByTestId('menu-panel').locator(`[data-part="${end}"]`);
			await last.scrollIntoViewIfNeeded();
			await expect(last).toBeInViewport({ ratio: 0.99 });
			const guide = page.getByTestId('menu-panel').getByRole('link', { name: word('guide.read') });
			await guide.scrollIntoViewIfNeeded();
			await expect(guide).toBeInViewport({ ratio: 0.99 });
			for (const entry of await page.getByTestId('menu-panel').locator('.data button, [data-part]').all())
				expect((await entry.boundingBox())!.height).toBeGreaterThanOrEqual(width <= 700 ? 44 : 34);
		});
	});
