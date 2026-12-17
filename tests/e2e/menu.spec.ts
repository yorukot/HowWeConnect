import { expect, test } from '@playwright/test';
import { en } from '#lib/i18n/locales/en/index.ts';
import { ready } from '#lib/ui/menu.ts';
import { go, open, openMenu, place, rest, state, untidy } from './helpers';

/** The menu of free exploration (ui/Menu.svelte): the data to explore first, the places of the tour after them. */
test.use({ contextOptions: { reducedMotion: 'reduce' } });

const ui: Record<string, unknown> = en.ui;
const word = (key: string): string => {
	const text = ui[key];
	if (typeof text !== 'string') throw new Error(`the catalog has no text "${key}"`);
	return text;
};

test('the data come first, and the hard drive is among the places of the tour', async ({ page }) => {
	await open(page);
	const button = page.getByTestId('menu');
	const panel = page.getByTestId('menu-panel');
	await expect(button).toHaveAccessibleName(word('menu.title'));
	await expect(button).toHaveAttribute('aria-expanded', 'false');
	await expect(panel).toBeHidden();
	await button.click();
	await expect(panel).toBeVisible();
	await expect(button).toHaveAttribute('aria-expanded', 'true');
	await expect(panel).toHaveRole('dialog');
	await expect(panel).toHaveAccessibleName(word('menu.title'));

	// Everything that can be chosen, in its order: the data, then the tour.
	const order = await panel
		.locator('[data-place]')
		.evaluateAll((all) => all.map((e) => e.getAttribute('data-place')));
	expect(order).toEqual(ready().map((entry) => entry.id));
	const data = panel.getByRole('list', { name: word('menu.data') });
	const tour = panel.getByRole('list', { name: word('menu.tour') });
	const ids = (list: typeof data) =>
		list.locator('[data-place]').evaluateAll((all) => all.map((e) => e.getAttribute('data-place')));
	expect(await ids(data)).toEqual(
		ready()
			.filter((e) => e.group === 'data')
			.map((e) => e.id)
	);
	expect(await ids(tour)).toEqual(['travel', 'ocean', 'remote', 'space', 'system', 'drive']);
	expect(order.indexOf('earth')).toBe(0);
	await expect(tour.getByRole('button', { name: word('explore.drive'), exact: true })).toBeVisible();
	await expect(data.getByRole('button', { name: word('explore.drive'), exact: true })).toHaveCount(0);
	await expect(tour.getByRole('button', { name: word('explore.system'), exact: true })).toBeVisible();
	// The data first, above the tour.
	const [first, second] = [(await data.boundingBox())!, (await tour.boundingBox())!];
	expect(first.y + first.height).toBeLessThanOrEqual(second.y);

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
	await expect(place(page, word('explore.system'))).toHaveAttribute('aria-current', 'location');
	await rest(page);
	await go(page, word('explore.earth'));
	await expect.poll(async () => (await state(page)).subject).toBe('earth');
	await expect(place(page, word('explore.earth'))).toHaveAttribute('aria-current', 'location');
	await rest(page);

	// With the keyboard alone: open, move down, and Escape back to the button.
	await button.focus();
	await page.keyboard.press('Enter');
	await expect(panel).toBeVisible();
	await expect(place(page, word('explore.earth'))).toBeFocused();
	await page.keyboard.press('ArrowDown');
	await expect(panel.locator('[data-place]').nth(1)).toBeFocused();
	await page.keyboard.press('End');
	await expect(place(page, word('explore.drive'))).toBeFocused();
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
	await page.mouse.click(width * 0.4, height * 0.5);
	await expect(panel).toBeHidden();
	expect(await state(page)).toMatchObject({ subject: 'earth', cable: -1, mode: 'explore' });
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
			const zoom = await page.getByRole('button', { name: word('explore.zoomIn') }).boundingBox();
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
			// The last place can be reached, and a finger finds every one.
			const last = place(page, word('explore.drive'));
			await last.scrollIntoViewIfNeeded();
			await expect(last).toBeInViewport({ ratio: 0.99 });
			for (const entry of await page.getByTestId('menu-panel').locator('[data-place]').all())
				expect((await entry.boundingBox())!.height).toBeGreaterThanOrEqual(width <= 700 ? 44 : 34);
		});
	});
