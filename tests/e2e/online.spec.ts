import { expect, type Page, test } from '@playwright/test';
import { accent } from '../support/pseudo';
import {
	arrive,
	asStills,
	choice,
	chosen,
	crowded,
	current,
	drives,
	everySentence,
	foreign,
	go,
	goTo,
	holdings,
	hurry,
	idsOf,
	lines,
	look,
	nextStep,
	open,
	part,
	pictureAt,
	pose,
	previousStep,
	pseudo,
	rest,
	resume,
	row,
	sentences,
	settled,
	state,
	stats,
	tab,
	telling,
	thereAndBack,
	toldAt,
	uncatalogued,
	untidy,
	watchLoops,
	whole
} from './helpers';

const CHAPTER = 'online';
/** The page says what belongs to the end of this step. */
const said = async (page: Page, id: string) =>
	expect.poll(() => sentences(page)).toEqual(lines((await toldAt(page, CHAPTER, id)).cues));

test('tells the second part forwards and backwards', async ({ page }) => {
	test.slow();
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	await open(page);
	await page.getByTestId('start').click();
	await part(page, 'What we do online').click();
	await thereAndBack(page, await telling(page, CHAPTER));
	expect(errors).toEqual([]);
});

test('says every sentence of the part at its time', async ({ page }) => {
	test.slow();
	await open(page);
	await everySentence(page, await idsOf(page, CHAPTER));
});

test('can be followed with the keyboard alone', async ({ page }) => {
	test.slow();
	await open(page);
	await page.getByTestId('start').focus();
	await page.keyboard.press('Enter');
	await part(page, 'What we do online').focus();
	await page.keyboard.press('Enter');
	expect(await current(page)).toBe('sample');
	await page.locator('canvas').focus();
	// Both keys go on from picture to picture, until the next step.
	await nextStep(page, () => page.keyboard.press('ArrowRight'));
	await nextStep(page, () => page.keyboard.press('Space'));
	expect(await current(page)).toBe('remaining');
	await previousStep(page, () => page.keyboard.press('ArrowLeft'));
	expect(await current(page)).toBe('streaming');
	await arrive(page);
	await expect.poll(() => sentences(page)).toContain('64%');

	await page.keyboard.press('Escape');
	expect(await state(page)).toMatchObject({ mode: 'explore', subject: 'plates' });
	const tables = page.getByTestId('tables');
	await tables.getByRole('button', { name: tab('apps') }).focus();
	await page.keyboard.press('Enter');
	await expect(tables.getByRole('button', { name: tab('apps') })).toHaveAttribute('aria-pressed', 'true');
	await tables.getByRole('button', { name: 'TikTok' }).focus();
	await page.keyboard.press('Space');
	expect(await look(page)).toMatchObject({ by: 'apps' });
	expect(await chosen(page)).toEqual(['tiktok']);
	await page.keyboard.press('Escape');
	expect(await look(page)).toMatchObject({ by: 'apps' });
	expect(await chosen(page)).toEqual([]);
	await resume(page);
	expect((await state(page)).mode).toBe('tour');
	expect(await current(page)).toBe('streaming');
});

test('the buttons for the parts start each from its beginning and show where one is', async ({ page }) => {
	test.slow();
	await open(page);
	await page.getByTestId('start').click();
	const [scale, online] = [part(page, 'How much is a zettabyte'), part(page, 'What we do online')];
	await expect(scale).toHaveAttribute('aria-current', 'step');
	await online.click();
	await expect(online).toHaveAttribute('aria-current', 'step');
	await expect(scale).not.toHaveAttribute('aria-current');
	expect(await current(page)).toBe('sample');
	await goTo(page, 'companies');
	await arrive(page);
	await online.click();
	expect(await current(page)).toBe('sample');
	await arrive(page);
	await said(page, 'sample');
	await scale.click();
	expect(await current(page)).toBe('traffic');
	await expect(scale).toHaveAttribute('aria-current', 'step');
});

test('survives impatient visitors and ends where it was sent', async ({ page }) => {
	test.slow();
	await open(page);
	await goTo(page, 'streaming');
	await arrive(page);
	await page.locator('canvas').focus();
	// Each key goes one picture on or back, from step to step.
	const to = await hurry(page, ['Right', 'Right', 'Left', 'Right', 'Right', 'Left', 'Left', 'Right']);
	await rest(page);
	const hurried = await drives(page);
	// The drives are where they are when that picture is shown directly.
	expect((await pictureAt(page, to, new Map())).drives).toEqual(hurried);
	expect(await page.evaluate(() => window.hwc.director.exhibit.opacity)).toBe(1);
});

test('a link into the notes opens them over a scene, and closing them returns to it', async ({ page }) => {
	test.slow();
	await open(page, '/?inspect&step=companies#online-companies');
	const panel = page.getByRole('dialog');
	await expect(panel).toBeVisible();
	await expect(panel.locator('#online-companies')).toBeInViewport();
	// Nothing goes on behind the notes.
	const time = () => page.evaluate(() => window.hwc.director.machine.state.time);
	const held = await time();
	await page.keyboard.press('Escape');
	await expect(panel).toBeHidden();
	await expect.poll(time).not.toBe(held);
	await arrive(page);
	await said(page, 'companies');

	const [before, camera] = [await drives(page), await pose(page)];
	await page.getByTestId('info').click();
	await expect(page).toHaveURL(/#online-companies$/);
	await expect(panel.locator('#online-companies')).toBeInViewport();
	await panel.getByRole('button', { name: 'Close' }).click();
	await expect(panel).toBeHidden();
	await rest(page);
	expect(await current(page)).toBe('companies');
	expect(await drives(page)).toEqual(before);
	expect(await pose(page)).toEqual(camera);
	await said(page, 'companies');
});

test('draws nothing while a distribution is being read', async ({ page }) => {
	test.slow();
	await open(page);
	for (const id of ['remaining', 'networks']) {
		await goTo(page, id);
		await arrive(page);
		// The names and the soft edge of the text are the page's own work; the engine is asleep.
		const { frames } = await stats(page);
		await page.evaluate(
			() =>
				new Promise<void>((done) => {
					let left = 90;
					const wait = () => (left-- ? requestAnimationFrame(wait) : done());
					wait();
				})
		);
		expect((await stats(page)).frames, id).toBe(frames);
		expect((await stats(page)).limit, id).toBe(0);
	}
});

test('can be entered and left again and again without leaving anything behind', async ({ page }) => {
	test.slow();
	await watchLoops(page);
	await open(page);
	const rounds: Record<string, number>[] = [];
	for (let round = 0; round < 4; round++) {
		await goTo(page, 'second');
		await arrive(page);
		await holdings(page);
		for (const id of ['sample', 'apps', 'networks']) {
			await goTo(page, id);
			await arrive(page);
		}
		await page.getByTestId('exit').click();
		await choice(page, tab('owners')).click();
		await rest(page);
		await choice(page, tab('regroup')).click();
		await rest(page);
		await go(page, 'Earth');
		await page.waitForFunction(() => !window.hwc.state.flying, null, { timeout: 120_000, polling: 100 });
		await resume(page);
		await arrive(page);
		rounds.push(await holdings(page));
	}
	expect(rounds[3]).toEqual(rounds[1]);
	expect(rounds[2]).toEqual(rounds[1]);
	expect(rounds[3]!.running).toBe(1);
	await whole(page);
});

for (const [width, height] of [
	[1440, 900],
	[768, 1024],
	[390, 844],
	[844, 390]
] as const)
	test.describe(`in a window of ${width} × ${height}`, () => {
		test.use({ viewport: { width, height }, hasTouch: width < 1000 });
		test('nothing in the part covers anything else or is cut off', async ({ page }) => {
			test.slow();
			await open(page);
			expect(await crowded(page, await idsOf(page, CHAPTER))).toEqual({});
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
		});
	});

test.describe('with reduced motion', () => {
	test.use({ contextOptions: { reducedMotion: 'reduce' } });
	test('shows the same states as still pictures, one after the other', async ({ page }) => {
		test.slow();
		await open(page);
		await asStills(page, await telling(page, CHAPTER, true));
	});
});

test.describe('in a language that needs more room', () => {
	test('every text comes from the catalogs', async ({ page }) => {
		test.slow();
		await pseudo(page);
		expect(await uncatalogued(page, await telling(page, CHAPTER))).toEqual({});
		await goTo(page, 'networks');
		await arrive(page);
		await page.getByTestId('exit').click();
		await choice(page, accent(tab('owners'))).click();
		await row(page, accent('Meta')).getByRole('button').click();
		await rest(page);
		expect(await foreign(page)).toEqual([]);
	});
	test('nothing in the part covers anything else or is cut off', async ({ page }) => {
		test.slow();
		await pseudo(page);
		expect(await crowded(page, await idsOf(page, CHAPTER))).toEqual({});
	});
	test('nothing covers anything else in any table', async ({ page }) => {
		test.slow();
		await pseudo(page);
		await go(page, accent('What we do online'));
		const found: Record<string, string[]> = {};
		for (const [by, network] of [
			['content', 'mobile'],
			['apps', 'both'],
			['owners', 'mobile']
		] as const) {
			await page.evaluate(([b, n]) => window.hwc.look({ by: b, network: n }), [by, network] as const);
			await settled(page);
			const trouble = await untidy(page);
			if (trouble.length) found[`${by} ${network}`] = trouble;
		}
		expect(found).toEqual({});
	});
});
