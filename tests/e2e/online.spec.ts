import { expect, test } from '@playwright/test';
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
	goTo,
	holdings,
	look,
	names,
	open,
	part,
	place,
	pose,
	pseudo,
	rest,
	resume,
	row,
	sentences,
	settled,
	state,
	stats,
	type Telling,
	thereAndBack,
	uncatalogued,
	untidy,
	watchLoops,
	whole
} from './helpers';

const STEPS: Telling = [
	['sample', ['Imagine 100 GB of mobile downloads.', 'Each drive now represents 1% of that data.'], []],
	[
		'streaming',
		['Nearly two-thirds of those downloads are streaming.', '64%', 'Most of it is watched on demand.'],
		['57% On-demand streaming', '7% Live streaming']
	],
	[
		'remaining',
		['And the remaining 36 GB?', 'Messaging accounts for just 2%.'],
		['57% On-demand streaming', '11% File delivery', '1.8% Messaging', '1.2% Voice calls', '10% Other']
	],
	[
		'apps',
		['Three apps account for more than a third of the downloads in this sample.', '39%'],
		['15% YouTube', '13% Facebook', '11% TikTok', '5% Netflix']
	],
	[
		'companies',
		['Apps from just three companies account for nearly half of the downloads in this sample.', '45%'],
		['19% Meta', '15% Alphabet', '11% ByteDance']
	],
	[
		'networks',
		['And social media takes a larger share on mobile networks.'],
		['34% Social media', '17% Social media']
	],
	['asking', ['We’ve seen what travels across the Internet.', 'But who is actually using it?'], []]
];
const IDS = STEPS.map(([id]) => id);
const linesOf = (id: string) => [...STEPS.find((s) => s[0] === id)![1]!];

test('tells the second part forwards and backwards', async ({ page }) => {
	test.slow();
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	await open(page);
	await page.getByTestId('start').click();
	await part(page, 'What we do online').click();
	await thereAndBack(page, STEPS);
	expect(errors).toEqual([]);
});

test('says every sentence of the part at its time', async ({ page }) => {
	test.slow();
	await open(page);
	await everySentence(page, IDS);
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
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press('Space');
	expect(await current(page)).toBe('remaining');
	await page.keyboard.press('ArrowLeft');
	expect(await current(page)).toBe('streaming');
	await arrive(page);
	await expect.poll(() => sentences(page)).toContain('64%');

	await page.keyboard.press('Escape');
	expect(await state(page)).toMatchObject({ mode: 'explore', subject: 'plates' });
	const tables = page.getByTestId('tables');
	await tables.getByRole('button', { name: 'By app' }).focus();
	await page.keyboard.press('Enter');
	await expect(tables.getByRole('button', { name: 'By app' })).toHaveAttribute('aria-pressed', 'true');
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
	await expect.poll(() => sentences(page)).toEqual(linesOf('sample'));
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
	for (const key of ['Right', 'Right', 'Left', 'Right', 'Right', 'Left', 'Left', 'Right'])
		await page.keyboard.press(`Arrow${key}`, { delay: 60 });
	expect(await current(page)).toBe('apps');
	await arrive(page);
	await expect.poll(() => sentences(page)).toEqual(linesOf('apps'));
	await expect.poll(() => names(page)).toContain('15% YouTube');
	const hurried = await drives(page);
	await goTo(page, 'apps');
	await arrive(page);
	expect(await drives(page)).toEqual(hurried);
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
	await expect.poll(() => sentences(page)).toEqual(linesOf('companies'));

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
	await expect.poll(() => sentences(page)).toEqual(linesOf('companies'));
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
		await choice(page, 'By company').click();
		await rest(page);
		await choice(page, 'Group again').click();
		await rest(page);
		await place(page, 'Earth').click();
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
			expect(await crowded(page, IDS)).toEqual({});
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
		});
	});

test.describe('with reduced motion', () => {
	test.use({ contextOptions: { reducedMotion: 'reduce' } });
	test('shows the same states as still pictures, one after the other', async ({ page }) => {
		test.slow();
		await open(page);
		await asStills(page, STEPS);
	});
});

test.describe('in a language that needs more room', () => {
	test('every text comes from the catalogs', async ({ page }) => {
		test.slow();
		await pseudo(page);
		expect(await uncatalogued(page, STEPS)).toEqual({});
		await goTo(page, 'networks');
		await arrive(page);
		await page.getByTestId('exit').click();
		await choice(page, accent('By company')).click();
		await row(page, accent('Meta')).getByRole('button').click();
		await rest(page);
		expect(await foreign(page)).toEqual([]);
	});
	test('nothing in the part covers anything else or is cut off', async ({ page }) => {
		test.slow();
		await pseudo(page);
		expect(await crowded(page, IDS)).toEqual({});
	});
	test('nothing covers anything else in any table', async ({ page }) => {
		test.slow();
		await pseudo(page);
		await place(page, accent('What we do online')).click();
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
