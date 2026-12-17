import { expect, type Page, test } from '@playwright/test';
import { Quaternion, Vector3 } from 'three';
import { en } from '#lib/i18n/locales/en/index.ts';
import { accent } from '../support/pseudo';
import {
	arrive,
	asStills,
	atEnd,
	command,
	crowded,
	current,
	everySentence,
	foreign,
	go,
	goByKeys,
	goTo,
	holdings,
	idsOf,
	isText,
	leaveAtNames,
	lines,
	names,
	open,
	part,
	picture,
	pictureAt,
	place,
	pose,
	pseudo,
	rest,
	resume,
	says,
	sentences,
	state,
	stepsOf,
	telling,
	thereAndBack,
	toldAt,
	uncatalogued,
	untidy,
	watchLoops,
	where,
	whole
} from './helpers';

/** The way into the topic in the menu, in any language. */
const PLACE = { place: 'travel' };

const CHAPTER = 'travel';

const ui: Record<string, unknown> = en.ui;
const word = (key: keyof typeof en.ui) => String(en.ui[key]);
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
	await go(page, PLACE);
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
	await part(page, 'How data travels').click();
	await thereAndBack(page, await telling(page, CHAPTER));
	expect(errors).toEqual([]);
});

test('says every sentence of the part at its time', async ({ page }) => {
	test.slow();
	await open(page);
	await everySentence(page, await idsOf(page, CHAPTER));
});

test('a move can be interrupted at any moment and still ends in the same picture', async ({ page }) => {
	test.slow();
	await open(page);
	const ends = new Map<string, Awaited<ReturnType<typeof picture>>>();
	const all = await stepsOf(page, CHAPTER);
	// Every step twice, early, in the middle or late, and each time with another command.
	const cases = all.flatMap(({ id, duration }, i) =>
		[0, 1].flatMap((k) => {
			const name = (['next', 'previous', 'replay'] as const)[(i + k) % 3]!;
			// Not out of the part.
			const out = (name === 'previous' && i === 0) || (name === 'next' && i === all.length - 1);
			return out ? [] : [{ id, name, time: duration * [0.3, 0.55, 0.8][(i + 2 * k) % 3]! }];
		})
	);
	for (const { id, name, time } of cases) {
		const message = `${name} at ${time.toFixed(1)} s of ${id}`;
		await goTo(page, id);
		await page.waitForFunction(() => !window.hwc.state.waiting && window.hwc.director.machine.state.time > 0);
		await page.evaluate((at) => {
			const s = window.hwc.director.machine.state;
			s.time = at;
			// The picture that the tour is on its way to at that moment.
			s.stop = window.hwc.director.machine.step!.stops.findIndex((t) => t >= at - 1e-9);
			s.blendTime = s.blendDuration;
		}, time);
		const { frames } = await page.evaluate(() => window.hwc.stats);
		await page.waitForFunction((from) => window.hwc.stats.frames > from + 1, frames);
		// The picture itself does not change when the command is given, only from then on.
		const { before, after, to } = await command(page, name);
		expect(after, message).toEqual(before);
		// Next and Previous go one picture on or back, Replay plays the way to this one again.
		await expect.poll(() => where(page), { message }).toMatchObject({ index: to[0], stop: to[1] });
		await rest(page);
		const reached = await picture(page);
		expect(reached, message).toEqual(await pictureAt(page, to, ends));
	}
});

test('a step and the whole part can be played again', async ({ page }) => {
	test.slow();
	await open(page);
	await goTo(page, 'local');
	await arrive(page);
	const before = await picture(page);
	await page.getByRole('button', { name: word('tour.replayStep') }).click();
	await expect.poll(async () => (await state(page)).settled).toBe(false);
	expect(await current(page)).toBe('local');
	// Back to the picture before and on to this one again, by itself: skipping ahead would leave it.
	await rest(page);
	expect(await current(page)).toBe('local');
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
	const button = (key: keyof typeof en.ui) => page.getByRole('button', { name: word(key), exact: true });
	for (const key of ['tour.replayPart', 'ending.again', 'ending.explore'] as const)
		await expect(button(key), key).toBeVisible();
	await expect(page.getByTestId('next')).toHaveCount(0);
	await button('tour.replayPart').click();
	expect(await current(page)).toBe(first);

	// Explore the Internet: the Earth as the end has left it.
	await goTo(page, last);
	await arrive(page);
	const end = await pose(page);
	await button('ending.explore').click();
	expect(await state(page)).toMatchObject({ mode: 'explore', subject: 'earth' });
	expect((await pose(page)).dist).toBeCloseTo(end.dist, 6);

	// Start Again: the first picture of the tour, and the time of the journey from zero.
	await resume(page);
	await arrive(page);
	const kept = () =>
		page.evaluate(
			() => JSON.parse(sessionStorage.getItem('hwc.journey') ?? 'null') as { journey: number } | null
		);
	await page.evaluate(() =>
		sessionStorage.setItem('hwc.journey', JSON.stringify({ v: 1, site: 900_000, journey: 600_000 }))
	);
	await button('ending.again').click();
	await expect.poll(() => where(page)).toMatchObject({ index: 0, stop: 0 });
	expect((await kept())?.journey, 'the journey begins anew').toBeLessThan(5000);
	await expect.poll(async () => (await state(page)).settled, { timeout: 60_000 }).toBe(true);
	const cues = await page.evaluate(() => {
		const { step, machine } = window.hwc.director;
		const t = machine.state.time;
		return step!.cues.filter((c) => t >= c.from && (c.to === undefined || t < c.to)).map((c) => c.id);
	});
	await expect.poll(() => sentences(page)).toEqual(lines(cues));
});

/** Every name of the part in the middle of its time, with everything that is in its way. */
async function eachName(page: Page): Promise<Record<string, string[]>> {
	const found: Record<string, string[]> = {};
	const low = page.viewportSize()!.height < 450;
	for (const { id, duration, marks: all } of await stepsOf(page, CHAPTER)) {
		await goTo(page, id);
		await page.waitForFunction(() => !window.hwc.state.waiting && window.hwc.director.machine.state.time > 0);
		const marks = all.map(({ id, from, to = duration }) => ({ id, at: (from + Math.min(to, duration)) / 2 }));
		for (const mark of marks) {
			await page.evaluate((at) => {
				const { machine } = window.hwc.director;
				machine.state.time = at;
				machine.state.blendTime = machine.state.blendDuration;
				if (!machine.state.paused) window.hwc.togglePause();
				else window.hwc.setAutoplay(false);
			}, mark.at);
			const text = String(ui[`travel.${mark.id}`]);
			const key = `${id}: ${text} at ${mark.at.toFixed(1)} s`;
			// Left out on purpose in low windows: lines and other names take every free place there, and
			// the other rooms look like the one in the middle, which has its name.
			const leftOut = low && mark.id === 'another-exchange';
			const seen = leftOut
				? []
				: await expect
						.poll(async () => (await names(page)).some((written) => isText(text, written)), { timeout: 8000 })
						.toBe(true)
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
			expect(await crowded(page, await idsOf(page, CHAPTER))).toEqual({});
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
	await expect(views(page).locator('.about:not([aria-hidden])')).toHaveText(
		String(ui['view.interior.about'])
	);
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

test('a movement that begins on a name is meant for the picture, and a click for the name', async ({
	page
}) => {
	test.slow();
	await visit(page);
	const name = door(page, word('view.interior'));
	const middle = async () => {
		const box = (await name.boundingBox())!;
		return [box.x + box.width / 2, box.y + box.height / 2] as const;
	};
	const before = await pose(page);
	const [x, y] = await middle();
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x + 60, y + 8, { steps: 4 });
	await page.mouse.move(x + 130, y + 16, { steps: 4 });
	await page.mouse.up();
	await rest(page);
	const turned = await pose(page);
	expect(Math.abs(turned.quat.reduce((sum, v, i) => sum + v * before.quat[i]!, 0))).toBeLessThan(0.9995);
	expect(await view(page), 'a drag opens nothing').toBe('neighbourhood');

	await page.mouse.move(...(await middle()));
	await page.mouse.wheel(0, -300);
	await expect.poll(async () => (await pose(page)).dist / turned.dist).toBeLessThan(0.95);
	await rest(page);
	expect(await view(page), 'the wheel opens nothing').toBe('neighbourhood');

	await page.mouse.click(...(await middle()));
	await expect.poll(() => view(page)).toBe('interior');
});

test.describe('with fingers on a phone', () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
	test('a pinch that begins on a name zooms, and a tap opens the view', async ({ page }) => {
		test.slow();
		await visit(page);
		const name = door(page, word('view.interior'));
		const box = (await name.boundingBox())!;
		const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
		// One finger stays on the name, the other one moves away from it over the picture.
		const other = await page.evaluate(
			([fromX, fromY]) =>
				[60, -60, 90, -90]
					.flatMap((dx) => [40, -40].map((dy) => ({ x: fromX! + dx, y: fromY! + dy, dx, dy })))
					.find((p) =>
						[1, 1.6].every(
							(k) => document.elementFromPoint(fromX! + p.dx * k, fromY! + p.dy * k)?.tagName === 'CANVAS'
						)
					)!,
			[x, y]
		);
		const cdp = await page.context().newCDPSession(page);
		const fingers = (type: 'touchStart' | 'touchMove' | 'touchEnd', k: number) =>
			cdp.send('Input.dispatchTouchEvent', {
				type,
				touchPoints:
					type === 'touchEnd'
						? []
						: [
								{ x, y, id: 0 },
								{ x: x + other.dx * k, y: y + other.dy * k, id: 1 }
							]
			});
		const before = await pose(page);
		await fingers('touchStart', 1);
		for (const k of [1.15, 1.3, 1.45, 1.6]) await fingers('touchMove', k);
		await fingers('touchEnd', 1.6);
		await expect.poll(async () => (await pose(page)).dist / before.dist).toBeLessThan(0.95);
		await rest(page);
		expect(await view(page), 'a pinch opens nothing').toBe('neighbourhood');
		expect(await page.evaluate(() => visualViewport!.scale), 'the page itself stays as it is').toBe(1);

		await name.tap();
		await expect.poll(() => view(page)).toBe('interior');
	});
});

test('behind closed walls nothing in the apartment has a name', async ({ page }) => {
	test.slow();
	await visit(page);
	await door(page, word('view.interior')).click();
	await rest(page);
	const inside = [word('view.router'), word('view.terminal')];
	for (const name of inside) await expect(door(page, name), name).toBeVisible();
	await tool(page, word('choice.open.0')).click();
	await rest(page);
	const named = async () => (await names(page)).filter((name) => inside.includes(name));
	await expect.poll(named, 'closed').toEqual([]);
	for (const name of inside) await expect(door(page, name), name).toHaveCount(0);
	await tool(page, word('choice.open.1')).click();
	await rest(page);
	await expect.poll(async () => (await named()).sort(), 'open again').toEqual([...inside].sort());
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
	// Another place is open again, and the way back leads to the closed one that was left.
	await door(page, 'Apartment').click();
	await rest(page);
	await expect(tool(page, 'Open')).toHaveAttribute('aria-pressed', 'true');
	await tool(page, 'Back').click();
	await rest(page);
	await expect(tool(page, 'Closed')).toHaveAttribute('aria-pressed', 'true');
	await tool(page, 'Open').click();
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

test('each way to connect shows its own signal, from a place of its own', async ({ page }) => {
	// Six times nine seconds of signals, which take many times as long without a graphics card.
	test.setTimeout(1_500_000);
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
	expect(new Set(signals).size).toBe(3);
	// Where the camera stands each time, in metres.
	const places = poses.map(({ dist, quat, focus }) =>
		new Vector3(0, 0, dist)
			.applyQuaternion(new Quaternion().fromArray(quat))
			.add(new Vector3().fromArray(focus))
	);
	for (const [i, a] of places.entries())
		for (const b of places.slice(i + 1)) expect(a.distanceTo(b)).toBeGreaterThan(1);
});

test('the views can be used with the keyboard alone', async ({ page }) => {
	test.slow();
	await open(page);
	await goByKeys(page, PLACE);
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

test('one can leave while any name of the part is on show', async ({ page }) => {
	test.setTimeout(900_000);
	await open(page);
	expect(await leaveAtNames(page, await idsOf(page, CHAPTER))).toEqual([]);
});

test('one can leave at every step, look around, and go on from there', async ({ page }) => {
	test.slow();
	await open(page);
	for (const id of await idsOf(page, CHAPTER)) {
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
	await go(page, 'What we do online');
	await expect(page.getByTestId('tables')).toBeVisible();
	await expect(views(page)).toHaveCount(0);
	await rest(page);
	await go(page, PLACE);
	await rest(page);
	expect(await state(page)).toMatchObject({ topic: 'travel', view: 'neighbourhood', look: null });
	await resume(page);
	await says(page, await toldAt(page, CHAPTER, 'cellular'));
	await whole(page);
});

test('five journeys from the Earth into the home and back leave nothing behind', async ({ page }) => {
	test.slow();
	await watchLoops(page);
	await open(page);
	const rounds: Record<string, number>[] = [];
	for (let round = 0; round < 5; round++) {
		await go(page, PLACE);
		await rest(page);
		await item(page, 'Apartment').click();
		await rest(page);
		await holdings(page);
		await go(page, 'Earth');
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
		await go(page, PLACE, 'tap');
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
		await asStills(page, await telling(page, CHAPTER, true));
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
		expect(await uncatalogued(page, await telling(page, CHAPTER))).toEqual({});
		await page.keyboard.press('Escape');
		await go(page, PLACE);
		for (const name of ['Apartment', 'Ethernet', 'Independent networks']) {
			await item(page, accent(name)).click();
			await rest(page);
			expect(await foreign(page), name).toEqual([]);
		}
	});
	test('nothing in the part covers anything else or is cut off', async ({ page }) => {
		test.slow();
		await pseudo(page);
		expect(await crowded(page, await idsOf(page, CHAPTER))).toEqual({});
	});
	test('nothing covers anything else in the views', async ({ page }) => {
		test.slow();
		await pseudo(page);
		await go(page, PLACE);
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
