import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';
import { Quaternion, Vector3 } from 'three';
import facts from '../../src/lib/data/facts.json' with { type: 'json' };
import network from '../../src/lib/data/network.json' with { type: 'json' };
import ocean from '../../src/lib/data/ocean.json' with { type: 'json' };
import { en } from '#lib/i18n/locales/en/index.ts';
import { DEG, geoToUnit } from '#lib/world/math.ts';
import { FOV_DEG } from '#lib/world/pose.ts';
import { hold } from './chapter';
import {
	arrive,
	choice,
	go,
	goTo,
	idsOf,
	inked,
	look,
	names,
	nextStep,
	open,
	openMenu,
	part,
	place,
	read,
	rest,
	settled,
	state,
	tables,
	untidy,
	whole
} from './helpers';

/** What a visitor finds outside the tour: on the globe, when leaving a step, and with the keyboard. */
test.use({ actionTimeout: 90_000 });

const ui: Record<string, unknown> = en.ui;
const word = (key: string): string => {
	const text = ui[key];
	if (typeof text !== 'string') throw new Error(`the catalog has no text "${key}"`);
	return text;
};

// ── Cables under a finger ────────────────────────────────────────────────────

const RADIUS = facts.measurements['earth.radius'].value;

/** The stored routes, which hold the difference from point to point in parts of a degree. */
const ROUTES = (network.cables as { name: string; legs: number[][]; per?: number }[]).map((cable) => ({
	name: cable.name,
	legs: cable.legs.map((flat) => {
		const points: Vector3[] = [];
		let [lat, lon] = [0, 0];
		for (let i = 0; i < flat.length; i += 2) {
			lat += flat[i]!;
			lon += flat[i + 1]!;
			const next = geoToUnit(lat / (cable.per ?? 1000), lon / (cable.per ?? 1000), new Vector3());
			const last = points.at(-1)?.clone();
			// From one to the next the line follows the ground, not a straight way through it.
			const pieces = last ? Math.max(1, Math.ceil(last.angleTo(next) / DEG)) : 1;
			for (let k = 1; last && k < pieces; k++)
				points.push(
					last
						.clone()
						.lerp(next, k / pieces)
						.normalize()
				);
			points.push(next);
		}
		return points;
	})
}));

interface Spot {
	x: number;
	y: number;
	/** Names of all cables whose lines pass through this point, as far as one can tell them apart. */
	here: string[];
}

/**
 * Points of the window through which lines of cables are drawn, at most one in every square of
 * `apart` pixels. They are worked out from the routes and the camera, without the code that finds
 * what is under a finger.
 */
async function drawn(page: Page, apart: number): Promise<Spot[]> {
	const { width, height } = page.viewportSize()!;
	const seen = await page.evaluate(() => {
		const { dist, quat, focus, shiftX, shiftY, lens } = window.hwc.director.pose;
		return { dist, quat: quat.toArray(), focus: focus.toArray(), shiftX, shiftY, lens };
	});
	const turn = new Quaternion().fromArray(seen.quat);
	const [right, up, back] = [[1, 0, 0] as const, [0, 1, 0] as const, [0, 0, 1] as const].map((axis) =>
		new Vector3(...axis).applyQuaternion(turn)
	) as [Vector3, Vector3, Vector3];
	const camera = new Vector3().fromArray(seen.focus).addScaledVector(back, seen.dist * (seen.lens ?? 1));
	const scale = (height / 2 / Math.tan((FOV_DEG * DEG) / 2)) * (seen.lens ?? 1);
	const towards = camera.clone().normalize();
	const at = new Vector3();
	/** Where a place on the ground appears in the window, or null if it faces away. */
	const seenAt = (place: Vector3): readonly [x: number, y: number] | null => {
		if (place.dot(towards) < 0.35) return null;
		at.copy(place).multiplyScalar(RADIUS).sub(camera);
		const k = scale / -at.dot(back);
		return [width * (0.5 + seen.shiftX) + at.dot(right) * k, height * (0.5 - seen.shiftY) - at.dot(up) * k];
	};
	/** Lines on the side of the globe that faces the visitor, as pairs of points of the window. */
	const pieces: { name: string; ax: number; ay: number; bx: number; by: number }[] = [];
	for (const { name, legs } of ROUTES)
		for (const leg of legs)
			for (let i = 0; i + 1 < leg.length; i++) {
				const [a, b] = [seenAt(leg[i]!), seenAt(leg[i + 1]!)];
				if (a && b) pieces.push({ name, ax: a[0], ay: a[1], bx: b[0], by: b[1] });
			}
	const squares = new Map<string, { x: number; y: number }>();
	for (const { ax, ay, bx, by } of pieces) {
		const [x, y] = [(ax + bx) / 2, (ay + by) / 2];
		const square = `${Math.floor(x / apart)},${Math.floor(y / apart)}`;
		if (!squares.has(square)) squares.set(square, { x, y });
	}
	// Where a sentence or a button lies over the globe nobody expects to reach it.
	const free = await page.evaluate(
		(points) => points.filter(({ x, y }) => document.elementFromPoint(x, y)?.tagName === 'CANVAS'),
		[...squares.values()]
	);
	const far = (p: { x: number; y: number }, { ax, ay, bx, by }: (typeof pieces)[number]) => {
		const [dx, dy] = [bx - ax, by - ay];
		const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / (dx * dx + dy * dy || 1)));
		return Math.hypot(ax + dx * t - p.x, ay + dy * t - p.y);
	};
	return free.map((p) => ({
		...p,
		here: [...new Set(pieces.filter((piece) => far(p, piece) < 1).map((piece) => piece.name))]
	}));
}

test.describe('with a finger on a phone', () => {
	test.use({
		viewport: { width: 390, height: 844 },
		hasTouch: true,
		isMobile: true,
		// The globe stands still, so that a point is still where it was when it is touched.
		contextOptions: { reducedMotion: 'reduce' }
	});

	test('every line that is drawn on the opening globe can be taken', async ({ page }) => {
		test.slow();
		await open(page);
		await rest(page);
		const spots = await drawn(page, 12);
		expect(spots.length).toBeGreaterThan(50);
		const dead = await page.evaluate(
			(points) =>
				points.flatMap(({ x, y, here }) => {
					const pick = window.hwc.pickAt(x, y, 24);
					const found = pick?.kind === 'cable' ? pick.name : (pick?.kind ?? 'nothing');
					return here.includes(found)
						? []
						: [`${found} instead of ${here.join(' or ')} at ${x.toFixed()}, ${y.toFixed()}`];
				}),
			spots
		);
		expect(dead, `of ${spots.length} points`).toEqual([]);
	});

	test('a tap on a line opens that cable, and Earth leads back to all of them', async ({ page }) => {
		test.slow();
		await open(page);
		await rest(page);
		const panel = page.getByTestId('cable');
		for (let round = 0; round < 5; round++) {
			const spots = await drawn(page, 24);
			const { x, y, here } = spots[Math.floor(((round + 0.5) / 5) * spots.length)]!;
			await page.touchscreen.tap(x, y);
			const title = panel.getByRole('heading', { level: 2 });
			await expect(title, `at ${x.toFixed()}, ${y.toFixed()}`).toBeVisible();
			expect(here).toContain(await title.innerText());
			// Only the cable is on show then, not the way to other places.
			await expect(page.getByTestId('menu')).toHaveCount(0);
			await panel.getByRole('button', { name: word('cable.close') }).tap();
			await expect(panel).toHaveCount(0);
			await go(page, word('explore.earth'), 'tap');
			await rest(page);
		}
	});
});

// ── Leaving the tour ─────────────────────────────────────────────────────────

type Shares = [id: string, share: number][];
interface Table {
	shares: Shares;
	digits: number;
}
const load = (name: string) =>
	JSON.parse(readFileSync(new URL(`../../src/lib/data/${name}.json`, import.meta.url), 'utf8')) as {
		distributions: Record<string, Table>;
		owners?: Record<string, string>;
		residual?: string;
	};
const mix = load('traffic-mix');
const usage = load('users');

/** A table as it has to be printed: the name of each group and its share in every column. */
type Printed = Record<string, string[]>;
const columns = (prefix: 'mix' | 'users', ...tables: Table[]): Printed => {
	const ids = [...new Set(tables.flatMap(({ shares }) => shares.map(([id]) => id)))];
	return Object.fromEntries(
		ids.map((id) => [
			word(`${prefix}.${id}`),
			tables.map(({ shares, digits }) => {
				const share = shares.find(([other]) => other === id)?.[1];
				return share === undefined ? '–' : `${share.toFixed(digits)}%`;
			})
		])
	);
};
/** The same table with some of its groups put together. */
const grouped = ({ shares, digits }: Table, to: (id: string) => string): Table => {
	const sums = new Map<string, number>();
	for (const [id, share] of shares) sums.set(to(id), (sums.get(to(id)) ?? 0) + share);
	return { shares: [...sums], digits };
};
const online = (id: string) => mix.distributions[id]!;
/** Between apps and companies the rest has a name of its own. */
const apps = (id: string) =>
	grouped(online(id), (group) => (group === mix.residual ? `${group}-apps` : group));
const users = (id: string) => usage.distributions[id]!;
const bots = (id: string) => (id === 'people' ? id : 'bots');

/** What the data files say about each table that a step can leave behind. */
const TABLES: Record<string, () => Printed> = {
	'content mobile': () => columns('mix', online('content-mobile')),
	'apps mobile': () => columns('mix', apps('apps-mobile')),
	'apps both': () => columns('mix', apps('apps-mobile'), apps('apps-fixed')),
	'owners mobile': () =>
		columns(
			'mix',
			grouped(apps('apps-mobile'), (id) => mix.owners![id] ?? id)
		),
	people: () => columns('users', users('people-online')),
	connections: () => columns('users', users('mobile-connections')),
	sims: () => columns('users', users('belgium-sims')),
	data: () => columns('users', users('belgium-data')),
	pages: () => columns('users', users('page-requests')),
	files: () => columns('users', grouped(users('all-requests'), bots)),
	both: () => columns('users', grouped(users('page-requests'), bots), grouped(users('all-requests'), bots)),
	crawlers: () => columns('users', users('crawler-purpose'))
};

for (const chapter of ['online', 'users'] as const)
	test(`whoever leaves a step of "${word(`chapter.${chapter}`)}" finds the numbers of the data files`, async ({
		page
	}) => {
		test.setTimeout(1_200_000);
		await open(page);
		const left = new Set<string>();
		for (const id of await idsOf(page, chapter))
			for (const share of [0.15, 0.5, 1]) {
				await goTo(page, id);
				// Leaving before the drives are to be seen is the subject of the next tests.
				await page.waitForFunction(
					() => !window.hwc.director.step!.scene || window.hwc.director.exhibit.opacity > 0.5,
					null,
					{ timeout: 120_000, polling: 50 }
				);
				if (share === 1) await arrive(page);
				else await hold(page, (await page.evaluate(() => window.hwc.director.step!.duration)) * share);
				await page.keyboard.press('Escape');
				const message = `${id} at ${share * 100} %`;
				expect(await state(page), message).toMatchObject({ mode: 'explore' });
				const now = await look(page);
				if (!now) {
					// The drives are gone, and so there is nothing that could be divided.
					await expect(tables(page), message).toHaveCount(0);
					continue;
				}
				await settled(page);
				const on = tables(page).locator('.choice [aria-pressed=true]');
				if (now.by === 'plain') {
					// Closed drives stand for no table: nothing is listed, and nothing is chosen yet.
					await expect(on, message).toHaveCount(0);
					await expect(tables(page).getByRole('table'), message).toHaveCount(0);
					await expect(tables(page), message).not.toContainText('%');
					expect(await tables(page).locator('.choice button').count(), message).toBeGreaterThan(1);
					expect(await names(page), message).toEqual([]);
					continue;
				}
				const table = 'network' in now ? `${now.by} ${now.network}` : now.by;
				left.add(table);
				await expect(on.first(), message).toBeVisible();
				const rows = await read(page);
				const wanted = TABLES[table]!();
				expect(Object.fromEntries(rows.map(([name, ...shares]) => [name!, shares])), message).toEqual(wanted);
				expect(rows, `${message}: every group once`).toHaveLength(Object.keys(wanted).length);
				// What stands beside the drives is the same number, only rounded.
				const strange = async () =>
					(await names(page)).filter((label) => {
						const [, shown, name] = /^([\d.]+)% (.+)$/.exec(label) ?? [];
						if (!name) return false;
						return !wanted[name]?.some((v) => Math.abs(parseFloat(v) - Number(shown)) <= 0.5001);
					});
				// The names of the tour give way to those of the table with the next picture.
				await expect.poll(strange, { message: `${message}: names that are not in the table` }).toEqual([]);
			}
		expect(left.size, 'tables that were compared').toBeGreaterThan(2);
		await whole(page);
	});

// The first step of "Who is using it?" shows people, not drives: the drives come with the step after it.
for (const { chapter, onward, other, name } of [
	{ chapter: 'online', onward: false, other: 'table.apps', name: '15% YouTube' },
	{ chapter: 'users', onward: true, other: 'table.crawlers', name: '80% Training AI models' }
] as const)
	test(`leaving "${word(`chapter.${chapter}`)}" while it still loads does not lose the drives`, async ({
		page
	}) => {
		test.slow();
		// The models stay on their way until the visitor has left.
		let release = () => {};
		const released = new Promise<void>((done) => (release = done));
		await page.route(/\/models\//, async (route) => {
			await released;
			await route.continue();
		});
		await open(page);
		await page.getByTestId('start').click();
		await part(page, word(`chapter.${chapter}`)).click();
		await expect.poll(async () => (await state(page)).waiting).toBe(true);
		if (onward) await nextStep(page, () => page.keyboard.press('ArrowRight'), false);
		await page.keyboard.press('Escape');
		expect(await state(page)).toMatchObject({ mode: 'explore', subject: 'plates' });
		await expect(tables(page)).toBeVisible();
		release();

		const there = () =>
			page.evaluate(() => {
				const { opacity, field } = window.hwc.director.exhibit;
				return { opacity, some: field.present.some((v) => v > 0.5) };
			});
		await expect.poll(there, { timeout: 60_000 }).toEqual({ opacity: 1, some: true });
		await settled(page);
		expect(await inked(page), 'share of the picture that is not paper').toBeGreaterThan(0.02);

		await choice(page, word(other)).click();
		await settled(page);
		expect(await there()).toEqual({ opacity: 1, some: true });
		await expect(choice(page, word(other))).toHaveAttribute('aria-pressed', 'true');
		await expect.poll(() => names(page)).toContain(name);
	});

// ── The keyboard goes on where it was ────────────────────────────────────────

test('the keyboard goes on at the next button when the one that was pressed is gone', async ({ page }) => {
	test.slow();
	await open(page);
	const exact = (key: string) => page.getByRole('button', { name: word(key), exact: true });
	await page.getByTestId('start').focus();
	await page.keyboard.press('Enter');
	await expect(page.getByTestId('next')).toBeFocused();
	// And it stays there from picture to picture, and from step to step.
	await nextStep(page, async () => {
		await page.keyboard.press('Enter');
		await expect(page.getByTestId('next')).toBeFocused();
	});

	await page.keyboard.press('Escape');
	await expect(page.getByTestId('resume')).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(page.getByTestId('next')).toBeFocused();

	// The last step of the tour ends with other buttons.
	const before = await page.evaluate(() => window.hwc.director.machine.steps.at(-2)!.id);
	await goTo(page, before);
	await arrive(page);
	await page.getByTestId('next').focus();
	await page.keyboard.press('Enter');
	await arrive(page);
	await expect(exact('ending.explore')).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(page.getByTestId('resume')).toBeFocused();
});

test('the keyboard goes back to the list of cables when a cable is closed', async ({ page }) => {
	test.slow();
	await open(page);
	const list = page.getByTestId('cables');
	const panel = page.getByTestId('cable');
	for (const way of ['Escape', 'button'] as const) {
		await list.focus();
		await page.keyboard.press('Enter');
		await expect(page.getByRole('searchbox')).toBeFocused();
		// What was looked for before is still there.
		await page.getByRole('searchbox').fill('marea');
		await expect(panel.getByRole('listitem')).toHaveCount(1);
		await panel.getByRole('listitem').getByRole('button').focus();
		await page.keyboard.press('Enter');
		await expect(page.getByRole('heading', { name: 'MAREA' })).toBeFocused();
		if (way === 'button') await panel.getByRole('button', { name: word('cable.close') }).focus();
		await page.keyboard.press(way === 'button' ? 'Enter' : 'Escape');
		await expect(panel, way).toHaveCount(0);
		await expect(list, way).toBeFocused();
	}
});

test('Escape lets go of a cable or a satellite, wherever the focus is', async ({ page }) => {
	test.slow();
	await open(page);
	/** Where the focus can be while something is picked out: nowhere, on the picture, or on a button elsewhere. */
	const elsewhere: [string, () => Promise<unknown>][] = [
		['nowhere', () => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())],
		['the picture', () => page.locator('canvas').focus()],
		['zoom', () => page.getByRole('button', { name: word('explore.zoomIn') }).focus()],
		// The menu is not there while a cable is open; the top bar is.
		['the top bar', () => page.getByTestId('start').focus()]
	];
	const marea = network.cables.findIndex(({ name }) => name === 'MAREA');
	for (const [where, focus] of elsewhere) {
		await page.evaluate((i) => window.hwc.select(i), marea);
		await expect(page.getByTestId('cable'), where).toBeVisible();
		await focus();
		await page.keyboard.press('Escape');
		await expect(page.getByTestId('cable'), where).toHaveCount(0);
		expect((await state(page)).cable, where).toBe(-1);
	}

	await go(page, { place: 'space' });
	await rest(page);
	const { view } = await state(page);
	expect((await state(page)).catalog).toBe(true);
	for (const [where, focus] of elsewhere) {
		await page.evaluate(() => window.hwc.pickOut(0));
		await expect(page.getByTestId('satellite'), where).toBeVisible();
		await focus();
		await page.keyboard.press('Escape');
		await expect(page.getByTestId('satellite'), where).toHaveCount(0);
		expect(await state(page), where).toMatchObject({ satellite: -1, view, topic: 'space' });
	}
});

test('the list of cables says what others count, until one looks for something', async ({ page }) => {
	await open(page);
	await page.getByTestId('cables').click();
	const panel = page.getByTestId('cable');
	const { systems, 'systems-elsewhere': elsewhere } = ocean.figures;
	const note = word('cable.counted')
		.replace('{a}', String(systems.value))
		.replace('{b}', String(elsewhere.value));
	expect(note).not.toMatch(/[{}]/);
	await expect(panel.getByText(note, { exact: true })).toBeVisible();
	const field = page.getByRole('searchbox');
	await field.fill('qqqq');
	await expect(panel.getByText(note, { exact: true })).toHaveCount(0);
	await expect(panel.getByRole('status')).toHaveText(word('cable.none'));
	await expect(panel.getByRole('listitem')).toHaveCount(0);
	// Opened again, the old text gives way to the first letter.
	await page.keyboard.press('Escape');
	await page.getByTestId('cables').click();
	await expect(field).toBeFocused();
	await expect(field).toHaveValue('qqqq');
	await page.keyboard.type('marea');
	await expect(field).toHaveValue('marea');
	await expect(panel.getByRole('listitem')).toHaveCount(1);
});

for (const [width, height] of [
	[1440, 900],
	[1280, 800]
] as const)
	test.describe(`in a window of ${width} × ${height}`, () => {
		test.use({ viewport: { width, height }, contextOptions: { reducedMotion: 'reduce' } });
		test('the tables to choose from stay under the pointer', async ({ page }) => {
			test.slow();
			await open(page);
			const moved: string[] = [];
			for (const topic of ['plates', 'users']) {
				await go(page, word(`explore.${topic}`));
				await settled(page);
				const groups = tables(page).locator('.choice');
				/** The names in one row of tables, and where each of them stands. */
				const row = (n: number) =>
					groups.nth(n).evaluate((e) =>
						[...e.querySelectorAll('button')].map((b) => {
							const { left, top } = b.getBoundingClientRect();
							return [b.innerText, `${left.toFixed()}, ${top.toFixed()}`] as const;
						})
					);
				const first = (await row(0)).map(([name]) => name);
				expect(first.length).toBeGreaterThan(1);
				for (const family of first) {
					const before = await row(0);
					await groups.nth(0).getByRole('button', { name: family, exact: true }).click();
					await settled(page);
					if (JSON.stringify(await row(0)) !== JSON.stringify(before)) moved.push(`${topic}: ${family}`);
					if ((await groups.count()) < 2) continue;
					for (const [name] of await row(1)) {
						const rows = [await row(0), await row(1)];
						await groups.nth(1).getByRole('button', { name, exact: true }).click();
						await settled(page);
						if (JSON.stringify([await row(0), await row(1)]) !== JSON.stringify(rows))
							moved.push(`${topic}: ${family}, ${name}`);
					}
				}
			}
			expect(moved).toEqual([]);
		});
	});

for (const width of [375, 390, 768])
	test.describe(`in a window ${width} pixels wide`, () => {
		test.use({ viewport: { width, height: width < 700 ? 844 : 1024 }, hasTouch: true });
		test('every button has a name for those who listen, also where only its sign is shown', async ({
			page
		}) => {
			await open(page);
			/** Buttons and links without a name, as a screen reader is told. */
			const nameless = async () =>
				(await page.locator('.scene').ariaSnapshot())
					.split('\n')
					.filter((line) => /- '?(button|link|switch)(?! ")/.test(line));
			expect(await nameless(), 'on the opening globe').toEqual([]);
			const steps = await page.evaluate(() => window.hwc.director.machine.steps.map((s) => s.id));
			for (const id of [steps[1]!, steps.at(-1)!]) {
				await goTo(page, id);
				await arrive(page);
				await expect(
					page.getByRole('button', { name: word('tour.previous'), exact: true }),
					id
				).toBeVisible();
				expect(await nameless(), id).toEqual([]);
			}
		});
	});

// ── The way to other places ──────────────────────────────────────────────────

for (const [width, height] of [
	[1440, 900],
	[768, 1024],
	[390, 844],
	[844, 390]
] as const)
	test.describe(`in a window of ${width} × ${height}`, () => {
		test.use({
			viewport: { width, height },
			hasTouch: width < 1000,
			contextOptions: { reducedMotion: 'reduce' }
		});
		test('the menu leads to every place, and nothing covers what is told of them', async ({ page }) => {
			test.slow();
			await open(page);
			const button = page.getByTestId('menu');
			await openMenu(page);
			const ids = await page
				.getByTestId('menu-panel')
				.locator('[data-place]')
				.evaluateAll((all) => all.map((e) => e.getAttribute('data-place')!));
			await page.keyboard.press('Escape');
			expect(ids.length).toBeGreaterThan(6);
			const found: Record<string, string[]> = {};
			for (const name of ids) {
				await go(page, { place: name });
				await rest(page);
				await expect(place(page, { place: name })).toHaveAttribute('aria-current', 'location');
				await expect(button).toBeInViewport({ ratio: 0.99 });
				// In the top corner beside the way back into the tour; on a phone in the bottom one.
				const box = (await button.boundingBox())!;
				expect(width - (box.x + box.width), `${name}: at the side`).toBeLessThan(40);
				if (width <= 700) expect(height - (box.y + box.height), `${name}: at the bottom`).toBeLessThan(40);
				else expect(box.y, `${name}: at the top`).toBeLessThan(40);
				const trouble = await untidy(page);
				if (trouble.length) found[name] = trouble;
			}
			expect(found).toEqual({});
		});
	});

test('the amount since the arrival is shown over the Earth, but not while a topic is open', async ({
	page
}) => {
	test.slow();
	await open(page);
	const counter = page.getByTestId('counter');
	const shown = () =>
		counter.evaluate((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
	// It is introduced by a step of the tour and belongs to the Earth from then on.
	await goTo(page, 'second');
	await arrive(page);
	await page.keyboard.press('Escape');
	await go(page, word('explore.earth'));
	await rest(page);
	expect((await state(page)).counter).toBe(true);
	await expect.poll(shown).toBe(true);
	await go(page, { place: 'travel' });
	await rest(page);
	expect((await state(page)).counter).toBe(false);
	await expect.poll(shown).toBe(false);
	await go(page, word('explore.earth'));
	await rest(page);
	await expect.poll(shown).toBe(true);
});

// ── Windows of phones and tablets ────────────────────────────────────────────

for (const [width, height] of [
	[375, 812],
	[390, 844],
	[768, 1024]
] as const)
	test.describe(`in a window of ${width} × ${height}`, () => {
		test.use({
			viewport: { width, height },
			hasTouch: true,
			contextOptions: { reducedMotion: 'reduce' }
		});
		test('no step of the tour is wider than the window, not even the last', async ({ page }) => {
			test.setTimeout(2_400_000);
			await open(page);
			const steps = await page.evaluate(() => window.hwc.director.machine.steps.map((s) => s.id));
			const wide: string[] = [];
			for (const id of steps) {
				await goTo(page, id);
				await arrive(page);
				const found = await page.evaluate(() => {
					const seen = [
						...document.querySelectorAll<HTMLElement>('.bar, .bar *, .side, .side *, .captions .on')
					];
					const beyond = seen
						.filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
						.filter((e) => {
							const { left, right, width } = e.getBoundingClientRect();
							return width > 0 && (left < -1 || right > innerWidth + 1);
						})
						.map((e) => {
							const { left, right } = e.getBoundingClientRect();
							const what = e.getAttribute('aria-label') ?? (e.innerText.slice(0, 40) || e.className);
							return `${what}: ${left.toFixed()} to ${right.toFixed()}`;
						});
					const { scrollWidth } = document.documentElement;
					return scrollWidth > innerWidth ? [`the page: ${scrollWidth} pixels`, ...beyond] : beyond;
				});
				wide.push(...found.map((what) => `${id}, ${what}`));
			}
			expect(wide).toEqual([]);
			// The closing buttons take the most room, so they have to have been there.
			await expect(page.getByRole('button', { name: word('ending.explore'), exact: true })).toBeVisible();
		});
	});

test('the map is credited while it is in the picture, and not on blank paper', async ({ page }) => {
	test.slow();
	await open(page);
	const credit = page.locator('.credit');
	await goTo(page, 'traffic');
	await arrive(page);
	expect(await page.evaluate(() => window.hwc.live.earth)).toBe(true);
	await expect(credit).toHaveCount(1);
	// Beside a few drives there is only paper, and from far out in space no coast can be made out.
	const seen = new Set<string>();
	for (const id of ['stack', 'multiply']) {
		await goTo(page, id);
		const end = await page.evaluate(() => window.hwc.director.step!.duration);
		for (let at = 1; at < end; at++) {
			await hold(page, at);
			const { earth, metresPerPixel: metres } = await page.evaluate(() => window.hwc.live);
			const what = !earth ? 'paper' : metres < 1 ? 'drives' : metres > 100_000 ? 'a far globe' : 'the Earth';
			if (what !== 'the Earth') await expect(credit, `${what} in ${id} at ${at} s`).toHaveCount(0);
			seen.add(`${what}, ${(await credit.count()) ? 'credited' : 'no credit'}`);
		}
	}
	expect([...seen]).toContain('drives, no credit');
	expect([...seen]).toContain('the Earth, credited');
	expect([...seen]).toContain('a far globe, no credit');
});
