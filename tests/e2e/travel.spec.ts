import { expect, type Page, test } from '@playwright/test';
import { en } from '#lib/i18n/locales/en/index.ts';
import { accent } from '../support/pseudo';
import {
	arrive,
	asStills,
	atEnd,
	crowded,
	current,
	everySentence,
	foreign,
	goTo,
	holdings,
	names,
	open,
	part,
	picture,
	place,
	pose,
	pseudo,
	rest,
	resume,
	says,
	state,
	type Telling,
	thereAndBack,
	uncatalogued,
	untidy,
	watchLoops,
	whole
} from './helpers';

const PLACE = 'How data travels';

/** The step about the networks is still being designed: only the way through it is tested. */
const STEPS: Telling = [
	['connect', ['Every journey across the Internet begins with a connection.'], []],
	['local', ['Both can share the same connection to the Internet.'], ['Fiber-optic terminal']],
	['cellular', ['Even wireless networks rely on physical infrastructure.'], ['Base station']],
	['provider', ['Your Internet service provider connects you to a much larger network.'], []],
	['internet', null, []],
	['coast', ['How does your data get to the other side?'], ['Los Angeles', 'Taipei']]
];
const TOLD = STEPS.filter(([, lines]) => lines);
const IDS = TOLD.map(([id]) => id);

const ui: Record<string, unknown> = en.ui;
const views = (page: Page) => page.getByTestId('views');
const item = (page: Page, name: string) =>
	views(page).locator('.lists').getByRole('button', { name, exact: true });
const tool = (page: Page, name: string) =>
	views(page).locator('.tools').getByRole('button', { name, exact: true });
/** The name of a view in the picture, which leads into it. */
const door = (page: Page, name: string) => page.locator('.marks').getByRole('button', { name, exact: true });
const view = async (page: Page) => (await state(page)).view;

/** Goes to the neighbourhood as a visitor without the tour would. */
async function visit(page: Page): Promise<void> {
	await open(page);
	await place(page, PLACE).click();
	await expect(views(page)).toBeVisible();
	await rest(page);
}

test('tells the fourth part forwards and backwards', async ({ page }) => {
	test.slow();
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	await open(page);
	await page.getByTestId('start').click();
	await part(page, PLACE).click();
	await thereAndBack(page, STEPS);
	expect(errors).toEqual([]);
});

test('the tour ends at the coast for as long as the later parts are not ready', async ({ page }) => {
	test.skip(process.env.VITE_SOON === '1', 'this build shows the later parts');
	await open(page);
	await expect(page.getByTestId('start')).toBeEnabled();
	const steps = await page.evaluate(() => window.hwc.director.machine.steps.map((s) => s.id));
	expect(steps.slice(-STEPS.length)).toEqual(STEPS.map(([id]) => id));
});

test('says every sentence of the part at its time', async ({ page }) => {
	test.slow();
	await open(page);
	await everySentence(page, IDS);
});

test('a move can be interrupted at any moment and still ends in the same picture', async ({ page }) => {
	test.slow();
	await open(page);
	const ends = new Map<string, Awaited<ReturnType<typeof picture>>>();
	for (const [id] of STEPS) {
		await goTo(page, id);
		await arrive(page);
		ends.set(id, await picture(page));
	}
	const command = (name: 'next' | 'previous' | 'replay') =>
		page.evaluate((to) => {
			const { director } = window.hwc;
			const view = () => [
				director.pose.dist,
				...director.pose.quat.toArray(),
				...director.pose.focus.toArray()
			];
			const before = view();
			window.hwc[to]();
			return { before, after: view() };
		}, name);
	for (const [id, time, name, to] of [
		['connect', 6, 'next', 'local'],
		['local', 8, 'previous', 'connect'],
		['local', 4, 'next', 'cellular'],
		['cellular', 6.5, 'replay', 'cellular'],
		['cellular', 9, 'next', 'provider'],
		['provider', 13.6, 'previous', 'cellular'],
		['coast', 8, 'previous', 'internet']
	] as const) {
		const message = `${name} at ${time} s of ${id}`;
		await goTo(page, id);
		await page.waitForFunction(() => !window.hwc.state.waiting && window.hwc.director.machine.state.time > 0);
		await page.evaluate((at) => {
			const s = window.hwc.director.machine.state;
			s.time = at;
			s.blendTime = s.blendDuration;
		}, time);
		const { frames } = await page.evaluate(() => window.hwc.stats);
		await page.waitForFunction((from) => window.hwc.stats.frames > from + 1, frames);
		// The picture itself does not change when the command is given, only from then on.
		const { before, after } = await command(name);
		expect(after, message).toEqual(before);
		// And once more while that move is under way.
		const { frames: now } = await page.evaluate(() => window.hwc.stats);
		await page.waitForFunction((from) => window.hwc.stats.frames > from + 2, now);
		expect(await current(page), message).toBe(to);
		await arrive(page);
		expect(await picture(page), message).toEqual(ends.get(to));
	}
});

test('a step and the whole part can be played again', async ({ page }) => {
	test.slow();
	await open(page);
	await goTo(page, 'local');
	await arrive(page);
	const before = await picture(page);
	await page.getByRole('button', { name: 'Replay this step' }).click();
	await expect.poll(async () => (await state(page)).settled).toBe(false);
	expect(await current(page)).toBe('local');
	await arrive(page);
	expect(await picture(page)).toEqual(before);

	// The closing buttons belong to the last step of the tour, whichever that is.
	const { last, first } = await page.evaluate(() => {
		const steps = window.hwc.director.machine.steps as unknown as { id: string; chapter: string }[];
		const { id, chapter } = steps.at(-1)!;
		return { last: id, first: steps.find((s) => s.chapter === chapter)!.id };
	});
	await goTo(page, last);
	await arrive(page);
	expect(await atEnd(page)).toBe(true);
	for (const name of ['Replay this part', 'Replay Tour', 'Back to Earth', 'Continue exploring'])
		await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
	await expect(page.getByTestId('next')).toHaveCount(0);
	await page.getByRole('button', { name: 'Replay this part' }).click();
	expect(await current(page)).toBe(first);
	await goTo(page, last);
	await arrive(page);
	await page.getByRole('button', { name: 'Back to Earth' }).click();
	expect(await state(page)).toMatchObject({ mode: 'explore', subject: 'earth' });
	await resume(page);
	await arrive(page);
	await page.getByRole('button', { name: 'Replay Tour' }).click();
	expect((await state(page)).index).toBe(0);
});

/** Every name of the part in the middle of its time, with everything that is in its way. */
async function eachName(page: Page): Promise<Record<string, string[]>> {
	const found: Record<string, string[]> = {};
	for (const id of IDS) {
		await goTo(page, id);
		await page.waitForFunction(() => !window.hwc.state.waiting && window.hwc.director.machine.state.time > 0);
		const marks = await page.evaluate(() => {
			const { marks = [], duration } = window.hwc.director.step!;
			return marks.map(({ id, from, to }) => ({ id, at: (from + Math.min(to, duration)) / 2 }));
		});
		for (const mark of marks) {
			await page.evaluate((at) => {
				const { machine } = window.hwc.director;
				machine.state.time = at;
				machine.state.blendTime = machine.state.blendDuration;
				if (!machine.state.paused) window.hwc.togglePause();
				else window.hwc.setAutoplay(false);
			}, mark.at);
			const text = String(ui[`travel.${mark.id}`]);
			const key = `${id}: ${text}`;
			const seen = await expect
				.poll(() => names(page), { timeout: 8000 })
				.toContain(text)
				.then(
					() => [],
					() => ['is not shown']
				);
			const trouble = [...seen, ...(await untidy(page))];
			if (trouble.length) found[key] = trouble;
		}
	}
	return found;
}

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
			expect(await crowded(page, IDS)).toEqual({});
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
		});

		test('every name can be read when its thing is told of', async ({ page }) => {
			test.slow();
			await open(page);
			expect(await eachName(page)).toEqual({});
		});

		// The views are composed the same without the flights between them, which take minutes here.
		test.describe('without flights', () => {
			test.use({ contextOptions: { reducedMotion: 'reduce' } });
			test('nothing covers anything else in any view', async ({ page }) => {
				test.slow();
				await visit(page);
				const found: Record<string, string[]> = {};
				for (const name of await views(page).locator('.lists button').allInnerTexts()) {
					await item(page, name).click();
					await rest(page);
					await expect(item(page, name)).toHaveAttribute('aria-current', 'true');
					const trouble = await untidy(page);
					if (trouble.length) found[name] = trouble;
				}
				expect(found).toEqual({});
			});
		});
	});

test('names in the picture lead into views, and Back leads out again', async ({ page }) => {
	test.slow();
	await visit(page);
	await expect(place(page, PLACE)).toHaveAttribute('aria-current', 'location');
	expect(await view(page)).toBe('neighbourhood');
	for (const name of ['Apartment', 'Base station', 'Under the street', 'Provider’s building'])
		await expect(door(page, name), name).toBeVisible();
	await expect(tool(page, 'Back')).toHaveCount(0);
	const outside = await picture(page);

	await door(page, 'Apartment').click();
	await rest(page);
	expect(await state(page)).toMatchObject({ view: 'interior', deeper: true, topic: 'travel' });
	await expect(views(page).locator('.about')).toHaveText(String(ui['view.interior.about']));
	const inside = await picture(page);
	await door(page, 'Wi-Fi router').click();
	await rest(page);
	expect(await state(page)).toMatchObject({ view: 'router', deeper: true });

	await tool(page, 'Back').click();
	await rest(page);
	expect(await view(page)).toBe('interior');
	expect(await picture(page)).toEqual(inside);
	// Escape does the same for those who use the keyboard.
	await item(page, 'Apartment').focus();
	await page.keyboard.press('Escape');
	await rest(page);
	expect(await state(page)).toMatchObject({ view: 'neighbourhood', deeper: false });
	expect(await picture(page)).toEqual(outside);

	// A view that is chosen from the list is a beginning of its own.
	await door(page, 'Base station').click();
	await rest(page);
	await item(page, 'Fiber-optic terminal').click();
	await rest(page);
	expect(await state(page)).toMatchObject({ view: 'terminal', deeper: false });
	await expect(tool(page, 'Back')).toHaveCount(0);
});

test('the things themselves lead into their views as well', async ({ page }) => {
	test.slow();
	await visit(page);
	const at = await page.evaluate(() => {
		const { x, y } = window.hwc.live.marks.find((m) => m.id === 'station')!;
		return { x, y };
	});
	await page.mouse.move(at.x, at.y);
	await expect(page.locator('canvas')).toHaveClass(/pointing/);
	await page.mouse.click(at.x, at.y);
	await expect.poll(() => view(page)).toBe('station');
	expect((await state(page)).deeper).toBe(true);
});

test('walls and ground can be closed, and networks seen as places or as a diagram', async ({ page }) => {
	test.slow();
	await visit(page);
	const layers = async () => (await picture(page)).layers;
	const open_ = await layers();
	const before = await pose(page);
	await expect(tool(page, 'Open')).toHaveAttribute('aria-pressed', 'true');
	await tool(page, 'Closed').click();
	await rest(page);
	await expect(tool(page, 'Closed')).toHaveAttribute('aria-pressed', 'true');
	expect(await layers()).not.toBe(open_);
	// Only the world changes: the camera stays where the visitor has it.
	expect((await pose(page)).dist).toBeCloseTo(before.dist, 6);
	// The choice is kept for the next view that has it.
	await item(page, 'Provider’s building').click();
	await rest(page);
	await expect(tool(page, 'Closed')).toHaveAttribute('aria-pressed', 'true');
	await tool(page, 'Open').click();
	await item(page, 'Neighborhood').click();
	await rest(page);
	expect(await layers()).toBe(open_);

	await item(page, 'Independent networks').click();
	await rest(page);
	const logical = await layers();
	await expect(tool(page, 'Logical')).toHaveAttribute('aria-pressed', 'true');
	await tool(page, 'Physical').click();
	await rest(page);
	expect(await layers()).not.toBe(logical);
	await tool(page, 'Logical').click();
	await rest(page);
	expect(await layers()).toBe(logical);
});

test('the three ways to connect can be compared in the same view', async ({ page }) => {
	test.slow();
	await visit(page);
	const poses: Awaited<ReturnType<typeof pose>>[] = [];
	const signals: string[] = [];
	for (const name of ['Ethernet', 'Wi-Fi', '4G / 5G']) {
		await item(page, name).click();
		await page.waitForFunction(() => !window.hwc.state.waiting && !window.hwc.state.flying);
		await expect(tool(page, 'Replay')).toBeDisabled();
		// In the middle of the way the signal shows which one it is.
		const used = await page.evaluate(
			() =>
				new Promise<string[]>((done) => {
					const seen = new Set<string>();
					const look = () => {
						for (const s of window.hwc.director.layers.travel.signals) if (s.glow > 0.3) seen.add(s.on);
						if (window.hwc.state.played) done([...seen].sort());
						else setTimeout(look, 30);
					};
					look();
				})
		);
		signals.push(used.join());
		await rest(page);
		poses.push(await pose(page));
		const end = await picture(page);
		await expect(tool(page, 'Replay')).toBeEnabled();
		await tool(page, 'Replay').click();
		await expect.poll(async () => (await state(page)).played).toBe(false);
		await rest(page);
		expect(await picture(page), name).toEqual(end);
	}
	// Nothing but the way differs.
	expect(new Set(signals).size).toBe(3);
	for (const other of poses.slice(1)) {
		expect(other.dist).toBeCloseTo(poses[0]!.dist, 4);
		for (let i = 0; i < 4; i++) expect(other.quat[i]!).toBeCloseTo(poses[0]!.quat[i]!, 5);
	}
});

test('the views can be used with the keyboard alone', async ({ page }) => {
	test.slow();
	await open(page);
	await place(page, PLACE).focus();
	await page.keyboard.press('Enter');
	await rest(page);
	await door(page, 'Apartment').focus();
	await page.keyboard.press('Enter');
	await expect.poll(() => view(page)).toBe('interior');
	await tool(page, 'Closed').focus();
	await page.keyboard.press('Space');
	await expect(tool(page, 'Closed')).toHaveAttribute('aria-pressed', 'true');
	await tool(page, 'Back').focus();
	await page.keyboard.press('Enter');
	await expect.poll(() => view(page)).toBe('neighbourhood');
	await item(page, 'Peering').focus();
	await page.keyboard.press('Enter');
	await expect.poll(() => view(page)).toBe('peering');
	await rest(page);
	await whole(page);
});

test('one can leave at every step, look around, and go on from there', async ({ page }) => {
	test.slow();
	await open(page);
	for (const [id] of STEPS) {
		await goTo(page, id);
		await arrive(page);
		const before = await picture(page);
		await page.keyboard.press('Escape');
		expect(await state(page), id).toMatchObject({ mode: 'explore', topic: 'travel' });
		await expect(views(page)).toBeVisible();
		await rest(page);
		// Leaving changes nothing in the picture.
		expect((await picture(page)).view, id).toEqual(before.view);
		expect((await picture(page)).layers, id).toEqual(before.layers);
		await item(page, id === 'local' ? 'City network' : 'Apartment').click();
		await rest(page);
		await resume(page);
		expect(await current(page)).toBe(id);
		await arrive(page);
		expect(await picture(page), id).toEqual(before);
	}
	// Also from the middle of a step, and to the tables and back.
	await goTo(page, 'cellular');
	await page.waitForFunction(() => window.hwc.director.machine.state.time > 2);
	await page.keyboard.press('Escape');
	await place(page, 'What we do online').click();
	await expect(page.getByTestId('tables')).toBeVisible();
	await expect(views(page)).toHaveCount(0);
	await rest(page);
	await place(page, PLACE).click();
	await rest(page);
	expect(await state(page)).toMatchObject({ topic: 'travel', view: 'neighbourhood', look: null });
	await resume(page);
	await says(page, STEPS[2]!);
	await whole(page);
});

test('five journeys from the Earth into the home and back leave nothing behind', async ({ page }) => {
	test.slow();
	await watchLoops(page);
	await open(page);
	const rounds: Record<string, number>[] = [];
	for (let round = 0; round < 5; round++) {
		await place(page, PLACE).click();
		await rest(page);
		await item(page, 'Apartment').click();
		await rest(page);
		await holdings(page);
		await place(page, 'Earth').click();
		await rest(page);
		rounds.push(await holdings(page));
	}
	// The first round brings the models, and finer maps may still arrive during it.
	for (const round of rounds.slice(2)) expect(round).toEqual(rounds[1]);
	expect(rounds[4]!.running).toBe(1);
	expect(rounds[4]!.contexts).toBe(rounds[0]!.contexts);
	await whole(page);
});

test.describe('on a phone', () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
	test('views are opened with a finger, and every control is large enough', async ({ page }) => {
		test.slow();
		await open(page);
		await place(page, PLACE).tap();
		await rest(page);
		for (const button of await page.locator('.views button, .marks button').all()) {
			if (!(await button.evaluate((e) => e.checkVisibility({ opacityProperty: true })))) continue;
			const box = (await button.boundingBox())!;
			expect(box.height, await button.innerText()).toBeGreaterThanOrEqual(44);
		}
		await door(page, 'Apartment').tap();
		await rest(page);
		expect(await view(page)).toBe('interior');
		await tool(page, 'Back').tap();
		await rest(page);
		expect(await view(page)).toBe('neighbourhood');
	});
});

test.describe('with reduced motion', () => {
	test.use({ contextOptions: { reducedMotion: 'reduce' } });
	test('shows the part as still pictures, one after the other', async ({ page }) => {
		test.slow();
		await open(page);
		await asStills(page, STEPS);
	});
	test('views change without a journey', async ({ page }) => {
		test.slow();
		await visit(page);
		for (const name of ['Apartment', 'Ethernet', 'Peering', 'Neighborhood']) {
			await item(page, name).click();
			await expect.poll(async () => (await state(page)).flying, { timeout: 20_000 }).toBe(false);
			await rest(page);
			await expect(item(page, name)).toHaveAttribute('aria-current', 'true');
		}
		await whole(page);
	});
});

test.describe('in a language that needs more room', () => {
	test('every text comes from the catalogs', async ({ page }) => {
		test.slow();
		await pseudo(page);
		expect(await uncatalogued(page, TOLD)).toEqual({});
		await place(page, accent(PLACE)).click();
		for (const name of ['Apartment', 'Ethernet', 'Independent networks']) {
			await item(page, accent(name)).click();
			await rest(page);
			expect(await foreign(page), name).toEqual([]);
		}
	});
	test('nothing in the part covers anything else or is cut off', async ({ page }) => {
		test.slow();
		await pseudo(page);
		expect(await crowded(page, IDS)).toEqual({});
	});
	test('nothing covers anything else in the views', async ({ page }) => {
		test.slow();
		await pseudo(page);
		await place(page, accent(PLACE)).click();
		const found: Record<string, string[]> = {};
		for (const name of ['Neighborhood', 'Apartment', 'Ethernet', 'Independent networks']) {
			await item(page, accent(name)).click();
			await rest(page);
			const trouble = await untidy(page);
			if (trouble.length) found[name] = trouble;
		}
		expect(found).toEqual({});
	});
});
