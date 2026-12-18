import { expect, type Page, test } from '@playwright/test';
import { en } from '#lib/i18n/locales/en/index.ts';
import { LOCALES } from '#lib/i18n/registry.ts';
import { WELCOMED } from '#lib/ui/welcome.ts';
import { open, loadPage } from './helpers';

/** The welcome of a first visit (src/lib/ui/Welcome.svelte). Every test starts with an empty storage. */
const welcome = (page: Page) => page.getByTestId('welcome');
const start = (page: Page) => page.getByTestId('welcome-start');
const explore = (page: Page) => page.getByTestId('welcome-explore');
const flag = (page: Page) => page.evaluate((key) => localStorage.getItem(key), WELCOMED);
const [before] = en.ui['welcome.sources'].split(' {icon}');

/** Looking around freely at the Earth home, with the way into the tour at hand. */
async function atHome(page: Page) {
	await expect(welcome(page)).toHaveCount(0);
	await expect(page.getByTestId('start')).toBeEnabled();
	await expect(page.getByTestId('layers')).toBeVisible();
	await expect(page.getByTestId('next')).toHaveCount(0);
}

test('the first visit begins with a welcome over the Earth, which leads into the tour', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await loadPage(page, '/');
	const dialog = page.getByRole('dialog', { name: en.ui['site.title'] });
	await expect(dialog).toBeVisible();
	await expect(dialog).toHaveAttribute('lang', 'en');
	const sources = en.ui['welcome.sources'].replace('{icon}', en.ui['info.open']);
	await expect(dialog).toHaveAccessibleDescription(
		[en.ui['site.description'], sources, en.ui['welcome.estimates']].join(' ')
	);
	await expect(dialog).toContainText(en.ui['site.description']);
	await expect(dialog).toContainText(before!);
	await expect(dialog).toContainText(en.ui['welcome.estimates']);
	// The question mark of the corner, and the name of that button for those who hear it.
	await expect(dialog.locator('.mark svg circle')).toHaveCount(1);
	for (const { code, name } of LOCALES) await expect(dialog.locator(`a[lang="${code}"]`)).toHaveText(name);
	await expect(dialog.locator('a[aria-current]')).toHaveAttribute('lang', 'en');

	// The way into the tour comes first, and the keyboard stays in the welcome.
	await expect(start(page)).toBeFocused();
	await expect(start(page)).toHaveText(en.ui['welcome.start']);
	await expect(explore(page)).toHaveText(en.ui['welcome.explore']);
	for (let i = 0; i < 8; i++) {
		await page.keyboard.press('Tab');
		const outside = await page.evaluate(
			() => document.activeElement !== document.body && !document.activeElement?.closest('dialog')
		);
		expect(outside, `Tab ${i + 1}`).toBe(false);
	}

	// The picture behind it loads meanwhile.
	await expect(page.locator('canvas.shown')).toHaveCount(1);
	await start(page).click();
	await expect(welcome(page)).toHaveCount(0);
	await expect(page.getByTestId('next')).toBeVisible();
	await expect(page.getByRole('switch', { name: en.ui['tour.autoplay'] })).toHaveAttribute(
		'aria-checked',
		'true'
	);
	expect(await flag(page)).toBe('1');

	// Seen once: the next visit begins at the picture.
	await page.reload();
	await expect(page.getByTestId('start')).toBeEnabled();
	await expect(welcome(page)).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('the way into the tour may be chosen before the picture is ready', async ({ page }) => {
	// The scripts that draw arrive late; the tour begins once they are there.
	await page.route(/\.js$/, async (route) => {
		const response = await route.fetch();
		const body = await response.text();
		if (body.includes('webglcontextrestored')) await new Promise((done) => setTimeout(done, 2500));
		await route.fulfill({ response, body });
	});
	await loadPage(page, '/');
	await expect(start(page)).toBeFocused();
	await expect(page.getByTestId('start')).toBeDisabled();
	await start(page).click();
	await expect(welcome(page)).toHaveCount(0);
	await expect(page.getByTestId('next')).toBeVisible();
});

test('Explore freely leaves the visitor at the Earth home, and the keyboard at the picture', async ({
	page
}) => {
	await loadPage(page, '/');
	await explore(page).click();
	await atHome(page);
	await expect(page.locator('canvas')).toBeFocused();
	expect(await flag(page)).toBe('1');
});

test('Escape is the same as Explore freely', async ({ page }) => {
	await loadPage(page, '/');
	await expect(start(page)).toBeFocused();
	await page.keyboard.press('Escape');
	await atHome(page);
	expect(await flag(page)).toBe('1');
});

test('a language chosen in the welcome is put in place at once, and remembered', async ({ page }) => {
	const japanese = LOCALES.find((l) => l.code === 'ja')!;
	const catalog = await japanese.load();
	await loadPage(page, '/');
	await expect(start(page)).toBeFocused();
	await welcome(page).locator('a[lang="ja"]').click();
	await expect(page).toHaveURL(/\/ja\/$/);
	await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
	await expect(welcome(page)).toHaveAttribute('lang', 'ja');
	await expect(welcome(page).locator('a[aria-current]')).toHaveAttribute('lang', 'ja');
	await expect(welcome(page)).toContainText(catalog.ui['site.description'] as string);
	// A text not translated yet is English, and says so.
	const word = catalog.ui['welcome.start'];
	if (word) await expect(start(page)).toHaveText(word as string);
	else await expect(start(page)).toHaveAttribute('lang', 'en');
	// The welcome is still there, and so is the keyboard.
	await expect(welcome(page).locator('a[lang="ja"]')).toBeFocused();
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('how-we-connect') ?? '{}').locale)).toBe(
		'ja'
	);

	await start(page).click();
	await expect(page.getByTestId('next')).toBeVisible();
	await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
});

test('a link to a section of the notes, or the test mode, opens without the welcome', async ({ page }) => {
	await loadPage(page, '/#sources');
	await expect(page.getByRole('dialog', { name: en.ui['info.title'] })).toBeVisible();
	await expect(welcome(page)).toHaveCount(0);
	expect(await flag(page)).toBeNull();

	await open(page, '/?inspect');
	await expect(welcome(page)).toHaveCount(0);
});

test('where nothing can be stored, the welcome is shown on each load and nothing breaks', async ({
	page
}) => {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await page.addInitScript(() =>
		Object.defineProperty(window, 'localStorage', {
			get() {
				throw new DOMException('The operation is insecure.', 'SecurityError');
			}
		})
	);
	await loadPage(page, '/');
	await explore(page).click();
	await atHome(page);
	await page.reload();
	await expect(welcome(page)).toBeVisible();
	expect(errors).toEqual([]);
});

test('without motion the welcome is simply there', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await loadPage(page, '/');
	await expect(welcome(page)).toBeVisible();
	expect(await welcome(page).evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
	await explore(page).click();
	await atHome(page);
});

test('without WebGL the article in place of the picture is not covered by the welcome', async ({ page }) => {
	await page.addInitScript(() => {
		const get = HTMLCanvasElement.prototype.getContext;
		HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
			return String(args[0]).startsWith('webgl') ? null : get.apply(this, args as never);
		} as typeof get;
	});
	await loadPage(page, '/');
	await expect(page.locator('main.fallback')).toBeVisible();
	await page.waitForTimeout(500);
	await expect(welcome(page)).toHaveCount(0);
	await expect(page.getByRole('dialog')).toHaveCount(0);
});

for (const [width, height] of [
	[390, 844],
	[375, 812],
	[844, 390]
] as const)
	test.describe(`on a phone of ${width}×${height}`, () => {
		test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });
		test('it fits without scrolling, with buttons for a finger', async ({ page }) => {
			await loadPage(page, '/');
			await expect(welcome(page)).toBeVisible();
			const { scroll, inside } = await welcome(page).evaluate((el) => {
				const box = el.getBoundingClientRect();
				return {
					scroll: el.scrollHeight - el.clientHeight,
					inside: box.top >= 0 && box.left >= 0 && box.bottom <= innerHeight && box.right <= innerWidth
				};
			});
			expect(scroll).toBeLessThanOrEqual(0);
			expect(inside).toBe(true);
			for (const target of [start(page), explore(page), welcome(page).locator('a[lang]').first()]) {
				const box = (await target.boundingBox())!;
				expect(box.height).toBeGreaterThanOrEqual(44);
			}
			await start(page).tap();
			await expect(welcome(page)).toHaveCount(0);
		});
	});
