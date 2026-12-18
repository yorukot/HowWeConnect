import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { en } from '#lib/i18n/locales/en/index.ts';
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
	fingers,
	foreign,
	go,
	goTo,
	holdings,
	hurry,
	idsOf,
	lines,
	look,
	names,
	nextStep,
	open,
	part,
	picture,
	pictureAt,
	place,
	previousStep,
	pseudo,
	raised,
	read,
	rest,
	resume,
	row,
	says,
	sentences,
	settled,
	spot,
	state,
	tab,
	tables,
	telling,
	thereAndBack,
	toldAt,
	uncatalogued,
	untidy,
	visit,
	watchLoops,
	whole
} from './helpers';

const PLACE = 'Who is using it?';

const CHAPTER = 'users';

const data = JSON.parse(readFileSync(new URL('../../src/lib/data/users.json', import.meta.url), 'utf8')) as {
	distributions: Record<string, { shares: [string, number][]; digits: number; period: string }>;
};
/** The name of a group in the tables of this part. */
const group = (id: string) => String((en.ui as Record<string, unknown>)[`users.${id}`]);
/** The published shares of some groups together, as they are printed. */
const printed = (table: string, ...ids: string[]) => {
	const { shares, digits } = data.distributions[table]!;
	const sum = ids.reduce((s, id) => s + shares.find(([name]) => name === id)![1], 0);
	return `${sum.toFixed(digits)}%`;
};

test('tells the second part forwards and backwards, and ends with the next question', async ({ page }) => {
	test.slow();
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	await open(page);
	await page.getByTestId('start').click();
	await part(page, 'Who is using it').click();
	await thereAndBack(page, await telling(page, CHAPTER));

	await goTo(page, 'crawlers');
	await arrive(page);
	await page.getByTestId('next').click();
	expect(await current(page)).toBe('return');
	await arrive(page);
	await expect.poll(() => sentences(page)).toEqual(lines((await toldAt(page, CHAPTER, 'return')).cues));
	await expect.poll(async () => (await state(page)).settled).toBe(true);
	expect(await state(page)).toMatchObject({ subject: 'earth', counter: false });
	await previousStep(page);
	await says(page, await toldAt(page, CHAPTER, 'crawlers'));
	expect(errors).toEqual([]);
});

test('says every sentence of the part at its time', async ({ page }) => {
	test.slow();
	await open(page);
	await everySentence(page, await idsOf(page, CHAPTER));
});

test('can be followed and explored with the keyboard alone', async ({ page }) => {
	test.slow();
	await open(page);
	await page.getByTestId('start').focus();
	await page.keyboard.press('Enter');
	await part(page, 'Who is using it').focus();
	await page.keyboard.press('Enter');
	await expect(part(page, 'Who is using it')).toHaveAttribute('aria-current', 'step');
	expect(await current(page)).toBe('people');
	await page.locator('canvas').focus();
	// Both keys go on from picture to picture, until the next step.
	await nextStep(page, () => page.keyboard.press('ArrowRight'));
	await nextStep(page, () => page.keyboard.press('Space'));
	expect(await current(page)).toBe('quiet');
	await previousStep(page, () => page.keyboard.press('ArrowLeft'));
	await says(page, await toldAt(page, CHAPTER, 'connections'));

	await page.keyboard.press('Escape');
	expect(await state(page)).toMatchObject({ mode: 'explore', subject: 'plates' });
	await choice(page, tab('requests')).focus();
	await page.keyboard.press('Enter');
	await expect(choice(page, tab('requests'))).toHaveAttribute('aria-pressed', 'true');
	await choice(page, tab('of.files')).focus();
	await page.keyboard.press('Space');
	expect(await look(page)).toMatchObject({ by: 'files' });
	await row(page, group('bots')).getByRole('button').focus();
	await page.keyboard.press('Enter');
	expect(await look(page)).toMatchObject({ by: 'files' });
	expect(await chosen(page)).toEqual(['bots']);
	await page.keyboard.press('Escape');
	expect(await look(page)).toMatchObject({ by: 'files' });
	expect(await chosen(page)).toEqual([]);
	await resume(page);
	expect((await state(page)).mode).toBe('tour');
	expect(await current(page)).toBe('connections');
});

test('survives impatient visitors and ends where it was sent', async ({ page }) => {
	test.slow();
	await open(page);
	await goTo(page, 'people');
	await arrive(page);
	await page.locator('canvas').focus();
	// Each key goes one picture on or back, from step to step.
	const to = await hurry(page, [
		'Right',
		'Right',
		'Right',
		'Left',
		'Left',
		'Right',
		'Right',
		'Left',
		'Right'
	]);
	await rest(page);
	const hurried = await picture(page);
	expect(await pictureAt(page, to, new Map())).toEqual(hurried);
	expect(await page.evaluate(() => window.hwc.director.exhibit.opacity)).toBe(1);
});

test('old links to the retired chapter open the crowd', async ({ page }) => {
	await open(page, '/?inspect&step=apps#step-apps');
	await expect.poll(() => current(page)).toBe('people');
	await arrive(page);
	await expect.poll(() => sentences(page)).toEqual(lines((await toldAt(page, CHAPTER, 'people')).cues));
});

test('the last traffic picture leads directly to the people, in both directions', async ({ page }) => {
	test.slow();
	await open(page);
	await goTo(page, 'second');
	await arrive(page);
	await page.getByTestId('next').click();
	await expect.poll(() => current(page)).toBe('people');
	await says(page, await toldAt(page, CHAPTER, 'people'));
	expect(await state(page)).toMatchObject({ counter: false });
	await previousStep(page);
	await expect.poll(() => current(page)).toBe('second');
	await arrive(page);
	await whole(page);
});

test('one can jump between the parts while groups have their names', async ({ page }) => {
	test.slow();
	await open(page);
	await goTo(page, 'crawlers');
	await arrive(page);
	await expect.poll(() => names(page)).toContain('18% Search');
	await part(page, 'How much is a zettabyte').click();
	await expect.poll(() => current(page)).toBe('traffic');
	await part(page, 'Who is using it').click();
	await says(page, await toldAt(page, CHAPTER, 'people'));
	await whole(page);
});

test('the notes open at the sources of the scene, and closing them returns to it', async ({ page }) => {
	test.slow();
	await open(page);
	const panel = page.getByRole('dialog');
	for (const [id, topic] of [
		['people', 'users-people'],
		['quiet', 'users-connections'],
		['counting', 'users-pages'],
		['crawlers', 'users-crawlers']
	] as const) {
		await goTo(page, id);
		await arrive(page);
		const before = await picture(page);
		await page.getByTestId('info').click();
		await expect(page).toHaveURL(new RegExp(`#${topic}$`));
		await expect(panel.locator(`#${topic}`)).toBeInViewport();
		await page.keyboard.press('Escape');
		await expect(panel).toBeHidden();
		await rest(page);
		expect(await current(page)).toBe(id);
		expect(await picture(page), id).toEqual(before);
	}
});

test('shows the published figures of every table', async ({ page }) => {
	test.slow();
	await visit(page, PLACE);
	await expect(place(page, PLACE)).toHaveAttribute('aria-current', 'location');
	const panel = tables(page);
	const differ = panel.getByRole('group', { name: tab('scope') });
	const about = panel.locator('.about');
	const year = (table: string) => data.distributions[table]!.period.slice(-4);

	// People: nothing to pick out, and everything that is known about them is in view.
	await expect(choice(page, tab('people'))).toHaveAttribute('aria-pressed', 'true');
	expect(await read(page)).toEqual([
		[group('online'), printed('people-online', 'online')],
		[group('offline'), printed('people-online', 'offline')]
	]);
	await expect(row(page, group('online'))).toContainText('6.3 billion people');
	await expect(row(page, group('offline'))).toContainText('2 billion people');
	await expect(about).toContainText(year('people-online'));
	await expect(differ).toHaveCount(0);
	await expect(panel.locator('tbody button')).toHaveCount(0);
	await expect(choice(page, tab('regroup'))).toHaveCount(0);

	await choice(page, tab('connections')).click();
	await expect(choice(page, tab('of.connections'))).toHaveAttribute('aria-pressed', 'true');
	expect(await read(page)).toEqual([
		[group('personal'), printed('mobile-connections', 'personal')],
		[group('machines'), printed('mobile-connections', 'machines')]
	]);
	await row(page, group('machines')).getByRole('button').click();
	await expect(row(page, group('machines'))).toContainText('5 billion connections');

	await choice(page, tab('of.sims')).click();
	expect(await read(page)).toEqual([
		[group('personal'), printed('belgium-sims', 'personal')],
		[group('machines'), printed('belgium-sims', 'machines')]
	]);
	await row(page, group('machines')).getByRole('button').click();
	await expect(row(page, group('machines'))).toContainText('8.54 million SIM cards');
	await expect(about).toContainText(year('belgium-sims'));

	await choice(page, tab('of.data')).click();
	expect(await read(page)).toEqual([
		[group('personal'), printed('belgium-data', 'personal')],
		[group('machines'), printed('belgium-data', 'machines')]
	]);
	await expect(row(page, group('machines'))).toContainText('3.72 million gigabytes');
	await expect(panel.locator('tbody button')).toHaveCount(0);
	await settled(page);
	await expect.poll(() => names(page)).toEqual(['0.28% Machines']);

	await choice(page, tab('requests')).click();
	await expect(choice(page, tab('of.pages'))).toHaveAttribute('aria-pressed', 'true');
	expect(await read(page)).toEqual([
		[group('other-bots'), printed('page-requests', 'other-bots')],
		[group('people'), printed('page-requests', 'people')],
		[group('googlebot'), printed('page-requests', 'googlebot')],
		[group('ai-bots'), printed('page-requests', 'ai-bots')]
	]);
	await choice(page, tab('of.files')).click();
	expect(await read(page)).toEqual([
		[group('people'), printed('all-requests', 'people')],
		[group('bots'), printed('all-requests', 'machines')]
	]);
	await differ.getByRole('button', { name: tab('of.both') }).click();
	expect(await read(page)).toEqual([
		[
			group('bots'),
			printed('page-requests', 'other-bots', 'googlebot', 'ai-bots'),
			printed('all-requests', 'machines')
		],
		[group('people'), printed('page-requests', 'people'), printed('all-requests', 'people')]
	]);
	await expect(panel.getByRole('columnheader')).toHaveText([tab('group'), tab('of.pages'), tab('of.files')]);
	await settled(page);
	await row(page, group('bots')).getByRole('button').click();
	await settled(page);
	expect(await raised(page)).toEqual(['first bots', 'second bots']);

	await choice(page, tab('crawlers')).click();
	expect(await read(page)).toEqual([
		[group('training'), printed('crawler-purpose', 'training')],
		[group('search'), printed('crawler-purpose', 'search')],
		[group('user-action'), printed('crawler-purpose', 'user-action')]
	]);
	await expect(about).toContainText(year('crawler-purpose'));
	await whole(page);
});

test('groups are chosen with the pointer, people and blocks are not', async ({ page }) => {
	test.slow();
	await visit(page, PLACE);
	// A hundred people: there is nothing to point at.
	await page.mouse.move(820, 420);
	await page.mouse.click(820, 420);
	await expect(page.locator('canvas')).not.toHaveClass(/pointing/);
	expect(await chosen(page)).toEqual([]);

	await choice(page, tab('crawlers')).click();
	await settled(page);
	const before = await drives(page);
	const at = await spot(page, 'search');
	await page.mouse.move(at.x, at.y);
	await expect(page.locator('canvas')).toHaveClass(/pointing/);
	await expect(page.locator('.tags .lit')).toHaveText(/Search/);
	await page.mouse.click(at.x, at.y);
	await expect(row(page, group('search')).getByRole('button')).toHaveAttribute('aria-pressed', 'true');
	await settled(page);
	expect(await raised(page)).toEqual(['first search']);

	await choice(page, tab('regroup')).click();
	await settled(page);
	expect(await raised(page)).toEqual(['first search']);
	await choice(page, tab('inspect')).click();
	await settled(page);
	expect(await page.evaluate(() => window.hwc.director.pose.dist)).toBeLessThan(1);
	await choice(page, tab('whole')).click();
	await settled(page);
	await page.keyboard.press('Escape');
	expect(await chosen(page)).toEqual([]);
	await settled(page);
	expect(await drives(page)).toEqual(before);
});

test('the tables follow each other in any order', async ({ page }) => {
	test.slow();
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	await visit(page, PLACE);
	await expect(choice(page, tab('people'))).toHaveAttribute('aria-pressed', 'true');
	await settled(page);
	expect(await names(page)).toEqual([]);

	await choice(page, tab('requests')).click();
	await settled(page);
	await expect.poll(() => names(page)).toContain('4.5% Googlebot');
	const pages = await picture(page);
	await choice(page, tab('crawlers')).click();
	await settled(page);
	await expect.poll(() => names(page)).toContain('18% Search');

	// Without waiting for anything to finish.
	await go(page, PLACE);
	for (const name of [tab('connections'), tab('of.data'), tab('crawlers'), tab('people'), tab('requests')])
		await choice(page, name).click();
	await settled(page);
	expect((await picture(page)).drives).toEqual(pages.drives);
	expect((await picture(page)).world).toEqual(pages.world);
	expect(await page.evaluate(() => window.hwc.director.exhibit.opacity)).toBe(1);
	await expect.poll(() => names(page)).toContain('4.5% Googlebot');
	expect(errors).toEqual([]);
});

for (const [id, pressed] of [
	['people', [tab('people')]],
	['connections', [tab('connections'), tab('of.connections')]],
	['quiet', [tab('connections'), tab('of.data')]],
	['pages', [tab('requests'), tab('of.pages')]],
	['counting', [tab('requests'), tab('of.both')]],
	['crawlers', [tab('crawlers')]]
] as const)
	test(`leaving the tour at the end of ${id} opens its table, and the tour goes on from there`, async ({
		page
	}) => {
		test.slow();
		await open(page);
		await goTo(page, id);
		await arrive(page);
		const before = await picture(page);
		await page.getByTestId('exit').click();
		for (const name of pressed) await expect(choice(page, name)).toHaveAttribute('aria-pressed', 'true');
		await rest(page);
		const left = await picture(page);
		expect(left.view).toEqual(before.view);
		expect(left.drives).toEqual(before.drives);
		await whole(page);

		await choice(page, id === 'people' ? tab('crawlers') : tab('people')).click();
		await settled(page);
		await resume(page);
		expect(await current(page)).toBe(id);
		await arrive(page);
		expect(await picture(page)).toEqual(before);
	});

test('the tour can be left in the middle of any step of this part', async ({ page }) => {
	test.slow();
	await open(page);
	const steps = await idsOf(page, CHAPTER);
	const found: Record<string, unknown> = {};
	for (const id of steps)
		for (const part of [0.25, 0.6]) {
			await goTo(page, id);
			await page.waitForFunction(
				() => !window.hwc.state.waiting && window.hwc.director.machine.state.time > 0,
				null,
				{ timeout: 120_000, polling: 50 }
			);
			await page.evaluate((k) => {
				const m = window.hwc.director.machine;
				m.state.time = m.step!.duration * k;
				// The picture that the tour is on its way to at that moment, or it would go back to the one before.
				m.state.stop = m.step!.stops.findIndex((t) => t >= m.state.time - 1e-9);
				m.state.blendTime = m.state.blendDuration;
			}, part);
			const { frames } = await page.evaluate(() => window.hwc.stats);
			await page.waitForFunction((from) => window.hwc.stats.frames > from + 1, frames);
			await page.getByTestId('exit').click();
			await rest(page);
			await whole(page);
			const { opacity, finite, wanted } = await page.evaluate(() => {
				const { exhibit, world, pose } = window.hwc.director;
				const numbers = [...exhibit.field.at, ...Object.values(world).map(Number), pose.dist];
				// Where the story has gone back to the Earth, there are no drives to be left with.
				const wanted = window.hwc.director.step!.scene ? 1 : 0;
				return { opacity: exhibit.opacity, finite: numbers.every(Number.isFinite), wanted };
			});
			if (opacity !== wanted || !finite) found[`${id} at ${part}`] = { opacity, finite };
		}
	expect(found).toEqual({});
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
		for (const id of ['people', 'quiet', 'crawlers']) {
			await goTo(page, id);
			await arrive(page);
		}
		await page.getByTestId('exit').click();
		for (const name of [tab('people'), tab('connections'), tab('of.data')]) {
			await choice(page, name).click();
			await rest(page);
		}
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
	[1280, 800],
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

		test('nothing covers anything else in any table', async ({ page }) => {
			test.slow();
			await visit(page, PLACE);
			const found: Record<string, string[]> = {};
			for (const by of [
				'people',
				'connections',
				'sims',
				'data',
				'pages',
				'files',
				'both',
				'crawlers'
			] as const) {
				await page.evaluate((b) => window.hwc.look({ by: b }), by);
				await settled(page);
				const trouble: string[] = [];
				// Every group that is picked out by its colour has its name in the picture too.
				if (by !== 'people')
					await expect
						.poll(async () => (await names(page)).length, { timeout: 10_000 })
						.toBeGreaterThan(0)
						.catch(() => trouble.push('no group has a name in the picture'));
				trouble.push(...(await untidy(page)));
				if (trouble.length) found[by] = trouble;
			}
			expect(found).toEqual({});
		});
	});

test.describe('on a phone', () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
	test('a tap on the drives chooses a group, and every control is large enough', async ({ page }) => {
		test.slow();
		await open(page);
		await go(page, PLACE, 'tap');
		await settled(page);
		await fingers(page);
		await choice(page, tab('connections')).tap();
		await settled(page);
		const at = await spot(page, 'machines');
		await page.touchscreen.tap(at.x, at.y);
		await expect(row(page, group('machines')).getByRole('button')).toHaveAttribute('aria-pressed', 'true');
		await settled(page);
		expect(await raised(page)).toEqual(['first machines']);
		const again = await spot(page, 'machines');
		await page.touchscreen.tap(again.x, again.y);
		expect(await chosen(page)).toEqual([]);
		for (const name of [tab('connections'), tab('requests'), tab('crawlers')]) {
			await choice(page, name).tap();
			await fingers(page);
		}
	});
});

test.describe('with reduced motion', () => {
	test.use({ contextOptions: { reducedMotion: 'reduce' } });
	test('shows the same states as still pictures, one after the other', async ({ page }) => {
		test.slow();
		await open(page);
		await asStills(page, await telling(page, CHAPTER, true));
	});
	test('tables change without a journey', async ({ page }) => {
		test.slow();
		await open(page);
		await go(page, PLACE);
		for (const name of [
			tab('connections'),
			tab('of.data'),
			tab('requests'),
			tab('crawlers'),
			tab('people')
		]) {
			await choice(page, name).click();
			expect(await page.evaluate(() => window.hwc.director.exhibit.moving), name).toBe(false);
			await expect.poll(async () => (await state(page)).flying, { timeout: 20_000 }).toBe(false);
			await rest(page);
			// There is no movement that could be repeated.
			await expect(choice(page, tab('regroup'))).toHaveCount(0);
		}
		expect(await page.evaluate(() => window.hwc.director.exhibit.opacity)).toBe(1);
	});
});

test.describe('in a language that needs more room', () => {
	test('every text comes from the catalogs', async ({ page }) => {
		test.slow();
		await pseudo(page);
		expect(await uncatalogued(page, await telling(page, CHAPTER))).toEqual({});
		await page.keyboard.press('Escape');
		await go(page, accent(PLACE));
		for (const name of [tab('people'), tab('connections'), tab('requests'), tab('crawlers')]) {
			await choice(page, accent(name)).click();
			await settled(page);
			expect(await foreign(page), name).toEqual([]);
		}
	});
	test('nothing in the part covers anything else or is cut off', async ({ page }) => {
		test.slow();
		await pseudo(page);
		expect(await crowded(page, await idsOf(page, CHAPTER))).toEqual({});
	});
	test('nothing covers anything else in any table', async ({ page }) => {
		test.slow();
		await pseudo(page);
		await go(page, accent(PLACE));
		const found: Record<string, string[]> = {};
		for (const by of ['people', 'sims', 'data', 'both', 'crawlers'] as const) {
			await page.evaluate((b) => window.hwc.look({ by: b }), by);
			await settled(page);
			const trouble = await untidy(page);
			if (trouble.length) found[by] = trouble;
		}
		expect(found).toEqual({});
	});
});
