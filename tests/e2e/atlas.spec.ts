import { expect, type Page, test } from '@playwright/test';
import { en } from '#lib/i18n/locales/en/index.ts';
import { open, rest, state } from './helpers';

/** The Internet Atlas of the Earth home: the countries colored, one country read, two compared. */
test.use({ actionTimeout: 90_000 });

const ui: Record<string, unknown> = en.ui;
const word = (key: string): string => {
	const text = ui[key];
	if (typeof text !== 'string') throw new Error(`the catalog has no text "${key}"`);
	return text;
};
const choices = async (page: Page) =>
	Object.fromEntries(
		(await state(page)).choices
			.split(' ')
			.filter(Boolean)
			.map((pair) => pair.split(':'))
			.map(([id, value]) => [id, Number(value)])
	) as Record<string, number>;
const drawn = (page: Page) => page.evaluate(() => window.hwc.director.layers.divide.atlas);

/** A point of the window over the ground nearest to a latitude and longitude, from the camera as it is. */
async function over(page: Page, lat: number, lon: number): Promise<{ x: number; y: number }> {
	return page.evaluate(
		([lat, lon]) => {
			let best = { x: 0, y: 0, d: Infinity };
			for (let x = 300; x < innerWidth; x += 6)
				for (let y = 60; y < innerHeight - 60; y += 6) {
					const g = window.hwc.groundAt(x, y);
					const d = g ? Math.hypot(g.lat - lat, g.lon - lon) : Infinity;
					if (d < best.d) best = { x, y, d };
				}
			return { x: best.x, y: best.y };
		},
		[lat, lon] as const
	);
}

test('the country data picker scrolls with the keyboard and Escape cancels the change', async ({ page }) => {
	test.skip(
		!(await page.evaluate(() => CSS.supports('(appearance: base-select) and selector(::picker(select))'))),
		'The system picker is outside the page.'
	);
	await page.setViewportSize({ width: 375, height: 640 });
	await open(page);
	const set = page.getByRole('combobox', { name: word('atlas.set') });
	await set.click();
	await page.keyboard.press('End');
	const last = set.locator('option').last();
	await expect(last).toBeFocused();
	await expect(last).toBeInViewport({ ratio: 0.99 });
	await page.keyboard.press('Escape');
	await expect(set).toHaveValue('0');
	await expect(set).toBeFocused();
	await page.keyboard.press('Space');
	await page.keyboard.press('ArrowDown');
	await page.keyboard.press('Enter');
	await expect(set).toHaveValue('1');
	await expect(page.getByTestId('find-countries')).toBeVisible();
});

test('the countries can be colored by one measure, none at first', async ({ page }) => {
	await open(page);
	const set = page.getByRole('combobox', { name: word('atlas.set') });
	await expect(set).toHaveValue('0');
	expect((await drawn(page)).presence).toBe(0);
	await set.selectOption({ label: word('atlas.layer.ipv6') });
	await rest(page);
	expect(await drawn(page)).toMatchObject({ presence: 1, layer: 'ipv6', legend: 0 });
	await expect(page.getByText(word('atlas.ipv6.title'))).toBeVisible();
	await set.selectOption({ label: word('atlas.layer.adoption') });
	await rest(page);
	expect((await drawn(page)).layer).toBe('adoption');
	// Only published values of one year.
	const year = page.getByRole('slider', { name: word('atlas.year') });
	await year.focus();
	await page.keyboard.press('Home');
	await expect.poll(async () => (await choices(page)).year).toBe(1990);
	await rest(page);
	expect((await drawn(page)).layer).toBe('adoption-1990');
	await page.getByRole('button', { name: word('atlas.year.latest') }).click();
	await expect.poll(async () => (await choices(page)).year).toBe(0);
	await set.selectOption({ label: word('atlas.set.none') });
	await rest(page);
	expect((await choices(page)).atlas).toBe(0);
});

test('a click on a country says what is known about it, and a second one compares the two', async ({
	page
}) => {
	test.slow();
	await open(page);
	await page
		.getByRole('combobox', { name: word('atlas.set') })
		.selectOption({ label: word('atlas.layer.adoption') });
	await rest(page);
	// The middle of China, far from any cable.
	const china = await over(page, 34, 104);
	await page.mouse.click(china.x, china.y);
	const column = page.getByTestId('country');
	await expect(column.getByRole('heading', { name: 'China' })).toBeFocused();
	await expect(column.getByText(word('atlas.metric.population'))).toBeVisible();
	await expect(column.getByText(word('atlas.metric.ipv4-count'))).toHaveCount(0);
	const more = column.getByRole('button', { name: word('atlas.more') });
	await more.click();
	await expect(column.getByRole('button', { name: word('atlas.fewer') })).toHaveAttribute(
		'aria-expanded',
		'true'
	);
	await expect(column.getByText(word('atlas.metric.ipv4-count'))).toBeVisible();
	await rest(page);
	expect((await drawn(page)).highlight).toEqual(['CHN']);

	await column.getByTestId('compare').click();
	await expect(page.getByRole('searchbox')).toBeFocused();
	await page.getByRole('searchbox').fill('Taiw');
	await column.getByRole('listitem').first().getByRole('button').click();
	await expect(column.getByRole('heading', { name: 'China and Taiwan' })).toBeFocused();
	const table = column.getByRole('table');
	await expect(table.getByRole('columnheader', { name: 'Taiwan' })).toBeVisible();
	await expect(table.getByRole('rowheader', { name: word('atlas.metric.adoption') })).toBeVisible();
	// Taiwan's value comes from another kind of source, and says so.
	await expect(column.getByText(word('atlas.adoption.taiwan'), { exact: false })).toBeVisible();
	await rest(page);
	expect(new Set((await drawn(page)).highlight)).toEqual(new Set(['CHN', 'TWN']));

	await column.getByTestId('stop-comparing').click();
	await expect(column.getByRole('heading', { name: 'China' })).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(column).toHaveCount(0);
	expect(await choices(page)).toMatchObject({ country: 0, versus: 0, atlas: 1 });
});

test('the keyboard finds a country in the list and comes back to the list after it', async ({ page }) => {
	await open(page);
	await page
		.getByRole('combobox', { name: word('atlas.set') })
		.selectOption({ label: word('atlas.layer.fixed-download') });
	await rest(page);
	const find = page.getByTestId('find-countries');
	await find.focus();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('searchbox')).toBeFocused();
	await page.keyboard.type('Bra');
	const column = page.getByTestId('country');
	await expect(column.getByRole('listitem').first()).toContainText('Brazil');
	await column.getByRole('listitem').first().getByRole('button').focus();
	await page.keyboard.press('Enter');
	await expect(column.getByRole('heading', { name: 'Brazil' })).toBeFocused();
	expect((await choices(page)).country).toBeGreaterThan(0);
	await page.keyboard.press('Escape');
	await expect(column).toHaveCount(0);
	await expect(find).toBeFocused();
});

test('a picked country stays picked when the visitor comes back to the Earth', async ({ page }) => {
	await open(page);
	await page
		.getByRole('combobox', { name: word('atlas.set') })
		.selectOption({ label: word('atlas.layer.coverage-4g') });
	await page.getByTestId('find-countries').click();
	await page.getByRole('searchbox').fill('Kenya');
	await page.getByTestId('country').getByRole('listitem').first().getByRole('button').click();
	await expect(page.getByRole('heading', { name: 'Kenya' })).toBeVisible();
	await page.evaluate(() => window.hwc.open('metro'));
	await rest(page);
	await page.evaluate(() => window.hwc.visit('earth'));
	await rest(page);
	await expect(page.getByRole('heading', { name: 'Kenya' })).toBeVisible();
	expect((await drawn(page)).highlight).toEqual(['KEN']);
});

test('the countries of the menu open the Earth with the countries colored', async ({ page }) => {
	await open(page);
	await page.evaluate(() => window.hwc.open('metro'));
	await rest(page);
	await page.evaluate(() => window.hwc.exploreCountries());
	await rest(page);
	expect(await page.evaluate(() => window.hwc.director.view?.id)).toBe('earth');
	await expect(page.getByRole('combobox', { name: word('atlas.set') })).toHaveValue('1');
	await expect(page.getByTestId('find-countries')).toBeVisible();
	expect((await drawn(page)).layer).toBe('adoption');
});
