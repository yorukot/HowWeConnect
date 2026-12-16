import { readFileSync } from 'node:fs';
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
	fingers,
	foreign,
	goTo,
	holdings,
	look,
	names,
	open,
	part,
	picture,
	place,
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
	tables,
	type Telling,
	thereAndBack,
	uncatalogued,
	untidy,
	visit,
	watchLoops,
	whole
} from './helpers';

const PLACE = 'Who is using it?';

const STEPS: Telling = [
	[
		'people',
		['Imagine the world as 100 people.', '76 of them use the Internet.', 'About 2 billion people don’t.'],
		[]
	],
	[
		'connections',
		['Each drive now stands for 1% of the world’s mobile connections.', 'About 36% belong to machines.'],
		['64% People’s connections', '36% Machines']
	],
	[
		'quiet',
		['Now take 1,000 gigabytes of that country’s mobile data.', 'Machines caused only 3 of them.'],
		['0.28% Machines']
	],
	[
		'pages',
		[
			'Each drive now stands for 1% of the requests for web pages on one large network.',
			'In 2025, bots made more than half of them.',
			'57%'
		],
		['47.9% Other bots', '43.5% People', '4.5% Googlebot', '4.2% AI bots']
	],
	[
		'counting',
		[
			'But it depends on what you count.',
			'Count every file instead of every page, and the bots’ share falls to around 30%.'
		],
		['56.6% Bots', '43.5% People', '30% Bots', '70% People']
	],
	[
		'crawlers',
		[
			'Of every 100 requests they made, 80 were made to train AI models.',
			'Only 2 were made because someone had asked a question.'
		],
		['80% Training AI models', '18% Search', '2% Answering a question']
	]
];
const IDS = STEPS.map(([id]) => id);

const data = JSON.parse(readFileSync(new URL('../../src/lib/data/users.json', import.meta.url), 'utf8')) as {
	distributions: Record<string, { shares: [string, number][]; digits: number; period: string }>;
};
/** The published shares of some groups together, as they are printed. */
const printed = (table: string, ...ids: string[]) => {
	const { shares, digits } = data.distributions[table]!;
	const sum = ids.reduce((s, id) => s + shares.find(([name]) => name === id)![1], 0);
	return `${sum.toFixed(digits)}%`;
};

test('tells the third part forwards and backwards, and ends with the next question', async ({ page }) => {
	test.slow();
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	await open(page);
	await page.getByTestId('start').click();
	await part(page, 'Who is using it').click();
	await thereAndBack(page, STEPS);

	await goTo(page, 'crawlers');
	await arrive(page);
	await page.getByTestId('next').click();
	expect(await current(page)).toBe('return');
	await expect.poll(() => sentences(page)).toEqual(['But how does your data get there?']);
	await expect.poll(async () => (await state(page)).settled).toBe(true);
	expect(await state(page)).toMatchObject({ subject: 'earth', counter: false });
	await page.getByRole('button', { name: 'Previous' }).click();
	await says(page, STEPS.at(-1)!);
	expect(errors).toEqual([]);
});

test('says every sentence of the part at its time', async ({ page }) => {
	test.slow();
	await open(page);
	await everySentence(page, [...IDS, 'return']);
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
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press('Space');
	expect(await current(page)).toBe('quiet');
	await page.keyboard.press('ArrowLeft');
	await says(page, STEPS[1]!);

	await page.keyboard.press('Escape');
	expect(await state(page)).toMatchObject({ mode: 'explore', subject: 'plates' });
	await choice(page, 'Requests').focus();
	await page.keyboard.press('Enter');
	await expect(choice(page, 'Requests')).toHaveAttribute('aria-pressed', 'true');
	await choice(page, 'All files').focus();
	await page.keyboard.press('Space');
	expect(await look(page)).toMatchObject({ by: 'files' });
	await row(page, 'Bots').getByRole('button').focus();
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
	for (const key of ['Right', 'Right', 'Right', 'Left', 'Left', 'Right', 'Right', 'Left', 'Right'])
		await page.keyboard.press(`Arrow${key}`, { delay: 60 });
	await says(page, STEPS[3]!);
	const hurried = await picture(page);
	await goTo(page, 'pages');
	await arrive(page);
	expect(await picture(page)).toEqual(hurried);
	expect(await page.evaluate(() => window.hwc.director.exhibit.opacity)).toBe(1);
});

test('one can jump between the parts while groups have their names', async ({ page }) => {
	test.slow();
	await open(page);
	await goTo(page, 'apps');
	await arrive(page);
	await expect.poll(() => names(page)).toContain('15% YouTube');
	await part(page, 'Who is using it').click();
	await says(page, STEPS[0]!);
	await goTo(page, 'crawlers');
	await arrive(page);
	await expect.poll(() => names(page)).toContain('18% Search');
	await part(page, 'What we do online').click();
	await expect.poll(() => current(page)).toBe('sample');
	await arrive(page);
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
	const differ = panel.getByRole('group', { name: 'Choose where and how it is counted' });
	const about = panel.locator('.about');
	const year = (table: string) => data.distributions[table]!.period.slice(-4);

	// People: nothing to pick out, and everything that is known about them is in view.
	await expect(choice(page, 'People')).toHaveAttribute('aria-pressed', 'true');
	expect(await read(page)).toEqual([
		['Use the Internet', printed('people-online', 'online')],
		['Do not use it', printed('people-online', 'offline')]
	]);
	await expect(row(page, 'Use the Internet')).toContainText('6.3 billion people');
	await expect(row(page, 'Do not use it')).toContainText('2 billion people');
	await expect(about).toContainText(year('people-online'));
	await expect(differ).toHaveCount(0);
	await expect(panel.locator('tbody button')).toHaveCount(0);
	await expect(choice(page, 'Group again')).toHaveCount(0);

	await choice(page, 'Connections').click();
	await expect(choice(page, 'Worldwide')).toHaveAttribute('aria-pressed', 'true');
	expect(await read(page)).toEqual([
		['People’s connections', printed('mobile-connections', 'personal')],
		['Machines', printed('mobile-connections', 'machines')]
	]);
	await row(page, 'Machines').getByRole('button').click();
	await expect(row(page, 'Machines')).toContainText('5 billion connections');

	await choice(page, 'Belgium, SIM cards').click();
	expect(await read(page)).toEqual([
		['People’s connections', printed('belgium-sims', 'personal')],
		['Machines', printed('belgium-sims', 'machines')]
	]);
	await row(page, 'Machines').getByRole('button').click();
	await expect(row(page, 'Machines')).toContainText('8.54 million SIM cards');
	await expect(about).toContainText(year('belgium-sims'));

	await choice(page, 'Belgium, data').click();
	expect(await read(page)).toEqual([
		['People’s connections', printed('belgium-data', 'personal')],
		['Machines', printed('belgium-data', 'machines')]
	]);
	await expect(row(page, 'Machines')).toContainText('3.72 million gigabytes');
	await expect(panel.locator('tbody button')).toHaveCount(0);
	await settled(page);
	await expect.poll(() => names(page)).toEqual(['0.28% Machines']);

	await choice(page, 'Requests').click();
	await expect(choice(page, 'Web pages')).toHaveAttribute('aria-pressed', 'true');
	expect(await read(page)).toEqual([
		['Other bots', printed('page-requests', 'other-bots')],
		['People', printed('page-requests', 'people')],
		['Googlebot', printed('page-requests', 'googlebot')],
		['AI bots', printed('page-requests', 'ai-bots')]
	]);
	await choice(page, 'All files').click();
	expect(await read(page)).toEqual([
		['People', printed('all-requests', 'people')],
		['Bots', printed('all-requests', 'machines')]
	]);
	await differ.getByRole('button', { name: 'Side by side' }).click();
	expect(await read(page)).toEqual([
		[
			'Bots',
			printed('page-requests', 'other-bots', 'googlebot', 'ai-bots'),
			printed('all-requests', 'machines')
		],
		['People', printed('page-requests', 'people'), printed('all-requests', 'people')]
	]);
	await expect(panel.getByRole('columnheader')).toHaveText(['Group', 'Web pages', 'All files']);
	await settled(page);
	await row(page, 'Bots').getByRole('button').click();
	await settled(page);
	expect(await raised(page)).toEqual(['mobile bots', 'fixed bots']);

	await choice(page, 'AI crawlers').click();
	expect(await read(page)).toEqual([
		['Training AI models', printed('crawler-purpose', 'training')],
		['Search', printed('crawler-purpose', 'search')],
		['Answering a question', printed('crawler-purpose', 'user-action')]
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

	await choice(page, 'AI crawlers').click();
	await settled(page);
	const before = await drives(page);
	const at = await spot(page, 'search');
	await page.mouse.move(at.x, at.y);
	await expect(page.locator('canvas')).toHaveClass(/pointing/);
	await expect(page.locator('.tags .lit')).toHaveText(/Search/);
	await page.mouse.click(at.x, at.y);
	await expect(row(page, 'Search').getByRole('button')).toHaveAttribute('aria-pressed', 'true');
	await settled(page);
	expect(await raised(page)).toEqual(['mobile search']);

	await choice(page, 'Group again').click();
	await settled(page);
	expect(await raised(page)).toEqual(['mobile search']);
	await choice(page, 'Look at one drive').click();
	await settled(page);
	expect(await page.evaluate(() => window.hwc.director.pose.dist)).toBeLessThan(1);
	await choice(page, 'Whole picture').click();
	await settled(page);
	await page.keyboard.press('Escape');
	expect(await chosen(page)).toEqual([]);
	await settled(page);
	expect(await drives(page)).toEqual(before);
});

test('the tables of both parts follow each other in any order', async ({ page }) => {
	test.slow();
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	await visit(page, 'What we do online');
	await choice(page, 'By app').click();
	await settled(page);
	await expect.poll(() => names(page)).toContain('15% YouTube');
	await place(page, PLACE).click();
	await expect(choice(page, 'People')).toHaveAttribute('aria-pressed', 'true');
	await settled(page);
	expect(await names(page)).toEqual([]);

	await choice(page, 'Requests').click();
	await settled(page);
	await expect.poll(() => names(page)).toContain('4.5% Googlebot');
	const pages = await picture(page);
	await place(page, 'What we do online').click();
	await settled(page);
	await expect.poll(() => names(page)).toContain('57% On-demand streaming');

	// Without waiting for anything to finish.
	await place(page, PLACE).click();
	for (const name of ['Connections', 'Belgium, data', 'AI crawlers', 'People', 'Requests'])
		await choice(page, name).click();
	await settled(page);
	expect((await picture(page)).drives).toEqual(pages.drives);
	expect((await picture(page)).world).toEqual(pages.world);
	expect(await page.evaluate(() => window.hwc.director.exhibit.opacity)).toBe(1);
	await expect.poll(() => names(page)).toContain('4.5% Googlebot');
	expect(errors).toEqual([]);
});

for (const [id, pressed] of [
	['people', ['People']],
	['connections', ['Connections', 'Worldwide']],
	['quiet', ['Connections', 'Belgium, data']],
	['pages', ['Requests', 'Web pages']],
	['counting', ['Requests', 'Side by side']],
	['crawlers', ['AI crawlers']]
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

		await choice(page, id === 'people' ? 'AI crawlers' : 'People').click();
		await settled(page);
		await resume(page);
		expect(await current(page)).toBe(id);
		await arrive(page);
		expect(await picture(page)).toEqual(before);
	});

test('the tour can be left in the middle of any step of both parts', async ({ page }) => {
	test.slow();
	await open(page);
	const steps = ['sample', 'streaming', 'remaining', 'apps', 'companies', 'networks', 'asking', ...IDS];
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
				m.state.blendTime = m.state.blendDuration;
			}, part);
			const { frames } = await page.evaluate(() => window.hwc.stats);
			await page.waitForFunction((from) => window.hwc.stats.frames > from + 1, frames);
			await page.getByTestId('exit').click();
			await rest(page);
			await whole(page);
			const { opacity, finite } = await page.evaluate(() => {
				const { exhibit, world, pose } = window.hwc.director;
				const numbers = [...exhibit.field.at, ...Object.values(world).map(Number), pose.dist];
				return { opacity: exhibit.opacity, finite: numbers.every(Number.isFinite) };
			});
			if (opacity !== 1 || !finite) found[`${id} at ${part}`] = { opacity, finite };
		}
	expect(found).toEqual({});
});

test('can be entered and left again and again without leaving anything behind', async ({ page }) => {
	test.slow();
	await watchLoops(page);
	await open(page);
	const rounds: Record<string, number>[] = [];
	for (let round = 0; round < 4; round++) {
		await goTo(page, 'asking');
		await arrive(page);
		await holdings(page);
		for (const id of ['people', 'quiet', 'crawlers']) {
			await goTo(page, id);
			await arrive(page);
		}
		await page.getByTestId('exit').click();
		for (const name of ['People', 'Connections', 'Belgium, data']) {
			await choice(page, name).click();
			await rest(page);
		}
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
			expect(await crowded(page, [...IDS])).toEqual({});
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
				if (by !== 'people') expect((await names(page)).length, `names in ${by}`).toBeGreaterThan(0);
				const trouble = await untidy(page);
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
		await place(page, PLACE).tap();
		await settled(page);
		await fingers(page);
		await choice(page, 'Connections').tap();
		await settled(page);
		const at = await spot(page, 'machines');
		await page.touchscreen.tap(at.x, at.y);
		await expect(row(page, 'Machines').getByRole('button')).toHaveAttribute('aria-pressed', 'true');
		await settled(page);
		expect(await raised(page)).toEqual(['mobile machines']);
		const again = await spot(page, 'machines');
		await page.touchscreen.tap(again.x, again.y);
		expect(await chosen(page)).toEqual([]);
		for (const name of ['Connections', 'Requests', 'AI crawlers']) {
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
		await asStills(page, STEPS);
	});
	test('tables change without a journey', async ({ page }) => {
		test.slow();
		await open(page);
		await place(page, PLACE).click();
		for (const name of ['Connections', 'Belgium, data', 'Requests', 'AI crawlers', 'People']) {
			await choice(page, name).click();
			expect(await page.evaluate(() => window.hwc.director.exhibit.moving), name).toBe(false);
			await expect.poll(async () => (await state(page)).flying, { timeout: 20_000 }).toBe(false);
			await rest(page);
			// There is no movement that could be repeated.
			await expect(choice(page, 'Group again')).toHaveCount(0);
		}
		expect(await page.evaluate(() => window.hwc.director.exhibit.opacity)).toBe(1);
	});
});

test.describe('in a language that needs more room', () => {
	test('every text comes from the catalogs', async ({ page }) => {
		test.slow();
		await pseudo(page);
		expect(await uncatalogued(page, STEPS)).toEqual({});
		await place(page, accent(PLACE)).click();
		for (const name of ['People', 'Connections', 'Requests', 'AI crawlers']) {
			await choice(page, accent(name)).click();
			await settled(page);
			expect(await foreign(page), name).toEqual([]);
		}
	});
	test('nothing in the part covers anything else or is cut off', async ({ page }) => {
		test.slow();
		await pseudo(page);
		expect(await crowded(page, IDS)).toEqual({});
	});
	test('nothing covers anything else in any table', async ({ page }) => {
		test.slow();
		await pseudo(page);
		await place(page, accent(PLACE)).click();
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
