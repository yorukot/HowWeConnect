import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';
import { en } from '#lib/i18n/locales/en/index.ts';
import {
	arrive,
	choice,
	chosen,
	current,
	drives,
	fingers,
	finish,
	go,
	goTo,
	look,
	names,
	open,
	pose,
	raised,
	read,
	rest,
	resume,
	row,
	settled,
	spot,
	state,
	tab,
	tables,
	untidy,
	visit,
	whole
} from './helpers';

const mix = JSON.parse(
	readFileSync(new URL('../../src/lib/data/traffic-mix.json', import.meta.url), 'utf8')
) as {
	owners: Record<string, string>;
	residual: string;
	distributions: Record<string, { shares: [string, number][]; digits: number }>;
};
const ui: Record<string, unknown> = en.ui;
/** Between apps and companies, what is left over are other apps; between kinds of content, everything else. */
const label = (id: string, by: 'apps' | 'content' = 'apps') =>
	String(ui[`mix.${id}${id === mix.residual && by === 'apps' ? '-apps' : ''}`]);
type Network = 'mobile' | 'fixed';
/** With as many digits as the report has for that network. */
const percent = (share: number, network: Network = 'mobile') => {
	const { digits } = mix.distributions[`apps-${network}`]!;
	return `${share.toFixed(digits)}%`;
};

const PLACE = 'What we do online';
type Row = [string, number];
/** The largest first, and what the report does not name at the end. */
const ordered = (rows: Row[]) =>
	[...rows].sort((a, b) => Number(a[0] === mix.residual) - Number(b[0] === mix.residual) || b[1] - a[1]);
const apps = (network: Network) => mix.distributions[`apps-${network}`]!.shares;
const companies = (network: Network) => {
	const sums = new Map<string, number>();
	for (const [id, share] of apps(network)) {
		const owner = mix.owners[id] ?? id;
		sums.set(owner, (sums.get(owner) ?? 0) + share);
	}
	return [...sums];
};

test('shows the published shares of every table, as precisely as the report gives them', async ({ page }) => {
	test.slow();
	await visit(page, PLACE);
	const expected = (rows: Row[], network: Network, by?: 'content') =>
		ordered(rows).map(([id, share]) => [label(id, by), percent(share, network)]);

	await expect(choice(page, tab('content'))).toHaveAttribute('aria-pressed', 'true');
	expect(await read(page)).toEqual(
		expected(mix.distributions['content-mobile']!.shares, 'mobile', 'content')
	);
	// The report has this table for mobile networks only, so there is nothing to choose.
	await expect(tables(page).getByRole('group', { name: tab('network') })).toHaveCount(0);

	await choice(page, tab('apps')).click();
	expect(await read(page)).toEqual(expected(apps('mobile'), 'mobile'));
	await choice(page, tab('fixed')).click();
	expect(await read(page)).toEqual(expected(apps('fixed'), 'fixed'));
	await choice(page, tab('owners')).click();
	expect(await look(page)).toMatchObject({ by: 'owners', network: 'fixed' });
	expect(await read(page)).toEqual(expected(companies('fixed'), 'fixed'));
	await choice(page, tab('mobile')).click();
	expect(await read(page)).toEqual(expected(companies('mobile'), 'mobile'));
	await settled(page);
	await expect(row(page, 'Alphabet')).toContainText('YouTube');
	await expect(row(page, 'ByteDance')).toContainText('TikTok');
	await expect(row(page, 'Meta')).toContainText('Facebook, Instagram, and WhatsApp');
	for (const name of ['19% Meta (3 apps)', '15% YouTube', '11% TikTok'])
		await expect.poll(() => names(page)).toContain(name);
});

test('sets both networks side by side and says what is not listed', async ({ page }) => {
	test.slow();
	await visit(page, PLACE);
	await choice(page, tab('apps')).click();
	await choice(page, tab('both')).click();
	const [mobile, fixed] = [new Map(apps('mobile')), new Map(apps('fixed'))];
	const shown = new Map((await read(page)).map(([name, ...shares]) => [name, shares]));
	expect([...shown.keys()].sort()).toEqual(
		[...new Set([...mobile.keys(), ...fixed.keys()])].map((id) => label(id)).sort()
	);
	for (const id of new Set([...mobile.keys(), ...fixed.keys()]))
		expect(shown.get(label(id)), id).toEqual(
			(['mobile', 'fixed'] as const).map((network) => {
				const share = { mobile, fixed }[network].get(id);
				return share === undefined ? '–' : percent(share, network);
			})
		);
	// A dash is no zero, and those who listen are told so.
	await expect(row(page, 'Amazon Prime')).toContainText('Not among the ten apps listed for this network');
	await expect(tables(page).getByRole('columnheader')).toHaveText([
		tab('group'),
		tab('mobile'),
		tab('fixed')
	]);

	await settled(page);
	await row(page, 'Netflix').getByRole('button').click();
	await settled(page);
	// The same application is picked out on both sides at once.
	expect(await raised(page)).toEqual(['mobile netflix', 'fixed netflix']);
	await expect(row(page, 'Netflix')).toContainText(percent(mobile.get('netflix')!));
	await expect(row(page, 'Netflix')).toContainText(percent(fixed.get('netflix')!, 'fixed'));
	await row(page, 'Amazon Prime').getByRole('button').click();
	await settled(page);
	expect(await raised(page)).toEqual(['fixed amazon-prime']);

	// There is no such comparison of companies: the choice falls back to one network.
	await choice(page, tab('owners')).click();
	expect(await look(page)).toMatchObject({ by: 'owners', network: 'mobile' });
	expect(await chosen(page)).toEqual([]);
});

test('a group is chosen from the table, explained, and let go of', async ({ page }) => {
	test.slow();
	await visit(page, PLACE);
	await choice(page, tab('apps')).click();
	await settled(page);
	const before = await drives(page);
	const youtube = row(page, 'YouTube');
	await youtube.getByRole('button').click();
	await expect(youtube.getByRole('button')).toHaveAttribute('aria-pressed', 'true');
	await expect(youtube).toContainText('Belongs to Alphabet');
	await expect(youtube).toContainText('233 MB of 1,575 MB per subscriber and day');
	await expect(youtube).toContainText('14.8%');
	await settled(page);
	expect(await raised(page)).toEqual(['mobile youtube']);

	// Another one takes its place; the same one again, or Escape, lets go.
	await row(page, label(mix.residual)).getByRole('button').click();
	await expect(youtube.getByRole('button')).toHaveAttribute('aria-pressed', 'false');
	await expect(row(page, label(mix.residual))).toContainText(String(ui['table.residual']));
	await row(page, label(mix.residual)).getByRole('button').click();
	expect(await chosen(page)).toEqual([]);
	await row(page, 'TikTok').getByRole('button').click();
	expect(await chosen(page)).toEqual(['tiktok']);
	await page.keyboard.press('Escape');
	expect(await chosen(page)).toEqual([]);
	await settled(page);
	expect(await raised(page)).toEqual([]);
	expect(await drives(page)).toEqual(before);
});

test('a company reveals the applications it is made of', async ({ page }) => {
	test.slow();
	await visit(page, PLACE);
	await choice(page, tab('owners')).click();
	await settled(page);
	const colours = () =>
		page.evaluate(() => {
			const { field, groups } = window.hwc.director.exhibit;
			const { units } = groups.find((g) => g.id === 'meta')!;
			return new Set(units.map((u) => field.dye.slice(u * 5, u * 5 + 3).join())).size;
		});
	expect(await colours()).toBe(1);
	await row(page, 'Meta').getByRole('button').click();
	const own = apps('mobile').filter(([id]) => mix.owners[id] === 'meta');
	expect(own.map(([id]) => id)).toEqual(['facebook', 'instagram', 'whatsapp']);
	for (const [id, share] of own)
		await expect(row(page, 'Meta')).toContainText(`${label(id)} ${percent(share)}`);
	await settled(page);
	expect(await raised(page)).toEqual(['mobile meta']);
	expect(await colours()).toBe(own.length);
});

test('a group is chosen with the pointer on the drives themselves', async ({ page }) => {
	test.slow();
	await visit(page, PLACE);
	await choice(page, tab('apps')).click();
	await settled(page);
	const at = await spot(page, 'facebook');
	await page.mouse.move(at.x, at.y);
	await expect(page.locator('canvas')).toHaveClass(/pointing/);
	await expect(page.locator('.tags .lit')).toHaveText(/Facebook/);
	await page.mouse.click(at.x, at.y);
	await expect(row(page, 'Facebook').getByRole('button')).toHaveAttribute('aria-pressed', 'true');
	await settled(page);
	expect(await raised(page)).toEqual(['mobile facebook']);
	// A click on the empty paper beside the drives lets go.
	const beside = await page.evaluate(() => {
		for (let x = innerWidth - 20; x > 0; x -= 20)
			for (let y = 80; y < innerHeight - 120; y += 20)
				if (document.elementFromPoint(x, y)?.tagName === 'CANVAS' && !window.hwc.groupAt(x, y))
					return { x, y };
		throw new Error('no paper in view');
	});
	await page.mouse.click(beside.x, beside.y);
	expect(await chosen(page)).toEqual([]);
	await expect(row(page, 'Facebook').getByRole('button')).toHaveAttribute('aria-pressed', 'false');
});

test('groups form again, one drive can be looked at, and the whole comes back', async ({ page }) => {
	test.slow();
	await visit(page, PLACE);
	await choice(page, tab('apps')).click();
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
	expect(await names(page)).toContain('15% YouTube');

	await row(page, 'TikTok').getByRole('button').click();
	await settled(page);
	await choice(page, tab('inspect')).click();
	await settled(page);
	const close = await page.evaluate(() => {
		const { drivesAt, tags } = window.hwc.live;
		const own = tags.find((tag) => tag.group.id === 'tiktok')!.group.units.map((u) => drivesAt[u]!);
		return Math.max(
			...own
				.filter((b) => b.right > 0 && b.left < innerWidth && b.bottom > 0 && b.top < innerHeight)
				.map((b) => (b.right - b.left) / innerWidth)
		);
	});
	// A drive of the chosen group fills a good part of the window.
	expect(close).toBeGreaterThan(0.2);
	expect(await chosen(page)).toEqual(['tiktok']);

	await choice(page, tab('whole')).click();
	await settled(page);
	const back = await pose(page);
	expect(back.dist).toBeCloseTo(whole.dist, 4);
	for (let i = 0; i < 4; i++) expect(Math.abs(back.quat[i]!)).toBeCloseTo(Math.abs(whole.quat[i]!), 4);
	expect(await chosen(page)).toEqual(['tiktok']);
});

test('leaving the tour opens the table it was showing, and the tour goes on from there', async ({ page }) => {
	test.slow();
	await open(page);
	for (const [id, by, network] of [
		// The report divides kinds of content on mobile networks only, so there is no network to choose.
		['remaining', tab('content'), null],
		['networks', tab('apps'), tab('both')]
	] as const) {
		await goTo(page, id);
		await arrive(page);
		const [before, camera] = [await drives(page), await pose(page)];
		await page.getByTestId('exit').click();
		await expect(choice(page, by)).toHaveAttribute('aria-pressed', 'true');
		if (network) await expect(choice(page, network)).toHaveAttribute('aria-pressed', 'true');
		await settled(page);
		expect(await pose(page), id).toEqual(camera);
		expect(await drives(page), id).toEqual(before);

		await tables(page).locator('tbody button').first().click();
		await settled(page);
		expect(await drives(page), id).not.toEqual(before);
		await resume(page);
		expect((await state(page)).mode).toBe('tour');
		expect(await current(page)).toBe(id);
		await arrive(page);
		expect(await drives(page), id).toEqual(before);
		const back = await pose(page);
		expect(back.dist, id).toBeCloseTo(camera.dist, 4);
	}
});

// The row of places has the bottom of the window to itself.
for (const [width, height] of [
	[1280, 720],
	[1440, 900],
	[768, 1024],
	[390, 844],
	[844, 390]
] as const)
	test.describe(`in a window of ${width} × ${height}`, () => {
		test.use({ viewport: { width, height }, hasTouch: width < 1000 });
		test('the pointer leads from the tables back into the tour', async ({ page }) => {
			test.slow();
			await open(page);
			await goTo(page, 'networks');
			await arrive(page);
			await page.getByTestId('exit').click();
			await settled(page);
			await page.getByTestId('resume').click({ timeout: 10_000 });
			expect((await state(page)).mode).toBe('tour');
		});
	});

// The sum over three groups has no name of its own (`hidden` in Scene.svelte).
for (const id of ['apps', 'companies'])
	test(`the tour can be left at the end of ${id}`, async ({ page }) => {
		test.slow();
		await open(page);
		await goTo(page, id);
		await arrive(page);
		await expect.poll(() => page.locator('.captions .current .on').count()).toBe(2);
		await page.getByTestId('exit').click();
		await expect(tables(page)).toBeVisible({ timeout: 10_000 });
		await rest(page);
		await whole(page);
	});

test('a table chosen while the drives appear is shown in full', async ({ page }) => {
	test.slow();
	await open(page);
	await go(page, PLACE);
	// The models are here and the drives have begun to show.
	await page.waitForFunction(() => window.hwc.director.exhibit.opacity > 0.02, null, {
		timeout: 120_000,
		polling: 20
	});
	await page.evaluate(() => window.hwc.look({ by: 'apps', network: 'mobile', focus: [] }));
	await rest(page);
	expect(await page.evaluate(() => window.hwc.director.exhibit.opacity)).toBe(1);
});

for (const [width, height] of [
	[768, 1024],
	[1024, 768]
] as const)
	test.describe(`on a tablet of ${width} × ${height}`, () => {
		test.use({ viewport: { width, height }, hasTouch: true, contextOptions: { reducedMotion: 'reduce' } });
		test('all drives stay beside the table, also after the tablet is turned', async ({ page }) => {
			test.slow();
			const hidden = () =>
				page.evaluate(() => {
					const panel = document.querySelector('[data-testid=tables] .rows')!.getBoundingClientRect();
					const below = innerWidth / innerHeight < 0.95;
					return window.hwc.live.drivesAt
						.filter((b) => b !== null)
						.filter(
							(b) =>
								(below ? b.bottom > panel.top : b.left < panel.right) ||
								b.left < 0 ||
								b.right > innerWidth ||
								b.top < 0
						).length;
				});
			await visit(page, PLACE);
			await choice(page, tab('apps')).click();
			await settled(page);
			expect(await hidden(), 'as opened').toBe(0);
			await page.setViewportSize({ width: height, height: width });
			await expect.poll(hidden, { message: 'after turning', timeout: 15_000 }).toBe(0);
		});
	});

test.describe('on a phone', () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
	test('a tap on the drives chooses a group, and every control is large enough', async ({ page }) => {
		test.slow();
		await visit(page, PLACE);
		await choice(page, tab('apps')).tap();
		await settled(page);
		const at = await spot(page, 'youtube');
		await page.touchscreen.tap(at.x, at.y);
		await expect(row(page, 'YouTube').getByRole('button')).toHaveAttribute('aria-pressed', 'true');
		await settled(page);
		expect(await raised(page)).toEqual(['mobile youtube']);
		const again = await spot(page, 'youtube');
		await page.touchscreen.tap(again.x, again.y);
		expect(await chosen(page)).toEqual([]);

		await fingers(page);
		// The table lies below the drives and does not cover them.
		const top = (await tables(page).locator('.choice').first().boundingBox())!.y;
		const lowest = await page.evaluate(() =>
			Math.max(...window.hwc.live.drivesAt.flatMap((b) => (b ? [b.bottom] : [])))
		);
		expect(lowest).toBeLessThan(top);
	});
});

for (const [width, height] of [
	[1280, 800],
	[768, 1024],
	[390, 844],
	[844, 390]
] as const)
	test.describe(`in a window of ${width} × ${height}`, () => {
		test.use({ viewport: { width, height }, hasTouch: width < 1000 });
		test('nothing covers anything else in any table', async ({ page }) => {
			test.slow();
			await visit(page, PLACE);
			const found: Record<string, string[]> = {};
			for (const [by, network] of [
				['content', 'mobile'],
				['apps', 'mobile'],
				['apps', 'fixed'],
				['apps', 'both'],
				['owners', 'mobile'],
				['owners', 'fixed']
			] as const) {
				await page.evaluate(([b, n]) => window.hwc.look({ by: b, network: n }), [by, network] as const);
				await settled(page);
				expect((await names(page)).length, `names in ${by} ${network}`).toBeGreaterThan(3);
				const trouble = await untidy(page);
				if (trouble.length) found[`${by} ${network}`] = trouble;
			}
			expect(found).toEqual({});
		});
	});

// A cut may be asked for while no frame is being made.
test.describe('with reduced motion', () => {
	test.use({ contextOptions: { reducedMotion: 'reduce' } });
	test('one can go to a place and from there back into the tour', async ({ page }) => {
		test.slow();
		await open(page);
		await go(page, 'Earth and Moon');
		await expect.poll(async () => (await state(page)).flying, { timeout: 20_000 }).toBe(false);
		await goTo(page, 'stack');
		await finish(page);
		expect(await current(page)).toBe('stack');
	});
	test('tables change without a journey', async ({ page }) => {
		test.slow();
		await open(page);
		await go(page, PLACE);
		for (const name of [tab('content'), tab('apps'), tab('both'), tab('owners')]) {
			await choice(page, name).click();
			expect(await page.evaluate(() => window.hwc.director.exhibit.moving), name).toBe(false);
			await expect.poll(async () => (await state(page)).flying, { timeout: 20_000 }).toBe(false);
			await settled(page);
		}
		expect(await page.evaluate(() => window.hwc.director.exhibit.opacity)).toBe(1);
	});
});

/** The tables of both parts, each with every way to count it. */
const everyTable = async (page: Page, visitEach: (name: string) => Promise<void>) => {
	for (const part of ['explore.plates', 'explore.users']) {
		await go(page, String(ui[part]));
		const groups = tables(page).locator('.choice');
		for (const table of await groups.first().getByRole('button').allInnerTexts()) {
			await groups.first().getByRole('button', { name: table, exact: true }).click();
			// Some tables are counted in one way only and so offer no second group.
			const ways =
				(await groups.count()) > 1 ? await groups.nth(1).getByRole('button').allInnerTexts() : [''];
			for (const way of ways) {
				if (way) await groups.nth(1).getByRole('button', { name: way, exact: true }).click();
				await settled(page);
				await visitEach([table, way].filter(Boolean).join(', '));
			}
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
			let long = 0;
			await everyTable(page, async (name) => {
				const { hidden } = await measure();
				await expect.poll(measure, { message: name }).toEqual({ hidden, fades: hidden });
				if (!hidden) return;
				long++;
				await rows.evaluate((e) => e.scrollTo({ top: e.scrollHeight, behavior: 'instant' }));
				await expect
					.poll(measure, { message: `${name}, at its end` })
					.toEqual({ hidden: false, fades: false });
				await expect(rows.locator('tbody tr').last()).toBeInViewport({ ratio: 0.9 });
			});
			expect(long, 'tables that do not fit').toBeGreaterThan(0);
		});
	});
