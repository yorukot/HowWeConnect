import { expect, type Page, test } from '@playwright/test';
import { en } from '#lib/i18n/locales/en/index.ts';
import { accent } from '../support/pseudo';
import {
	arrive,
	asStills,
	atEnd,
	command,
	current,
	foreign,
	go,
	goByKeys,
	goTo,
	holdings,
	idsOf,
	isText,
	leaveAtNames,
	names,
	open,
	part,
	picture,
	pictureAt,
	pose,
	previousStep,
	pseudo,
	rest,
	resume,
	sentences,
	state,
	stats,
	stepsOf,
	telling,
	textOf,
	thereAndBack,
	type Timed,
	untidy,
	watchLoops,
	where,
	whole
} from './helpers';

/**
 * The tests that every part with views of its own has to pass (Parts 05 to 07). Steps, times, names,
 * doors and choices are read from the page itself, because they may still change.
 */
export interface Part {
	chapter: 'ocean' | 'remote' | 'space';
	/** Some views have names in their picture that lead into others. */
	doors: boolean;
}

type Picture = Awaited<ReturnType<typeof picture>>;

const SIZES = [
	[1440, 900],
	// What the browser of a small laptop leaves.
	[1366, 650],
	[768, 1024],
	[390, 844],
	[844, 390]
] as const;
const LONG = 2_400_000;
/** Names give way where there is no room. With words a third longer than the English ones, only these do. */
const NO_ROOM: Readonly<Record<string, string>> = {
	capacity: 'pair',
	crossing: 'steep',
	descent: 'sheath'
};

export const ui: Record<string, unknown> = en.ui;
/** The longest piece of a sentence without its numbers, which other tests compare with the data. */
const piece = (cue: string) =>
	textOf(cue)
		.split(/\{\w+\}|\[\[|\]\]/)
		.sort((a, b) => b.length - a.length)[0]!
		.replace(/\s+/g, ' ')
		.trim();

/** Holds a step at a moment, as if it had been paused there, until that moment is drawn. */
export async function hold(page: Page, at: number): Promise<void> {
	await page.waitForFunction(() => !window.hwc.state.waiting, null, { timeout: 120_000 });
	const frames = await page.evaluate((time) => {
		const { machine } = window.hwc.director;
		machine.state.time = time;
		// The picture that the tour is on its way to at that moment.
		machine.state.stop = machine.step!.stops.findIndex((t) => t >= time - 1e-9);
		machine.state.blendTime = machine.state.blendDuration;
		if (!machine.state.paused) window.hwc.togglePause();
		else window.hwc.setAutoplay(false);
		return window.hwc.stats.frames;
	}, at);
	// One frame shows that moment; after it a paused tour has no reason to draw another.
	await page.waitForFunction((from) => window.hwc.stats.frames > from, frames, { timeout: 60_000 });
}

/**
 * Goes through the part and stops while each sentence and each name is on show. Tells which of them
 * cannot be read there, and what is in the way of something else.
 */
async function walk(
	page: Page,
	chapter: string,
	say = (text: string) => text,
	noRoom: Readonly<Record<string, string>> = {}
): Promise<object> {
	// A piece of a sentence has neither the beginning nor the end of the made-up language.
	const inside = (text: string) => say(text).replace(/^⟦|~*⟧$/g, '');
	const found: Record<string, string[]> = {};
	for (const { id, duration, cues, marks } of await stepsOf(page, chapter)) {
		await goTo(page, id);
		// Some names are there from the beginning, and are then given a time before it.
		const middle = ({ from, to = duration }: Timed) => (Math.max(0, from) + Math.min(to, duration)) / 2;
		const moments = [...new Set([...cues, ...marks].map(middle)), duration - 0.01].sort((a, b) => a - b);
		const seen = new Set<string>();
		for (const at of moments) {
			await hold(page, at);
			const now = (list: Timed[]) =>
				list.filter(({ from, to = Infinity }) => from <= at && to > at).map((c) => c.id);
			const missing = async () => {
				const [read, named] = [(await sentences(page)).join(' '), await names(page)];
				const reached = (await there(page)).filter((m) => now(marks).includes(m) && noRoom[id] !== m);
				for (const m of reached) seen.add(m);
				return [
					...now(cues).filter((c) => !read.includes(inside(piece(c)))),
					...reached
						.map((m) => say(String(ui[`${chapter}.${m}`])))
						.filter((name) => !named.some((written) => isText(name, written)))
				].map((what) => `"${what}" cannot be read`);
			};
			// Numbers below the sentences slide down when another one comes. What counts is where they stay.
			const amiss = async () => [...(await missing()), ...(await untidy(page))];
			await expect
				.poll(amiss, { timeout: 6000 })
				.toEqual([])
				.catch(() => null);
			const trouble = await amiss();
			if (trouble.length) found[`${id} at ${at.toFixed(1)} s`] = trouble;
		}
		// Those that were outside of the picture at these moments have another one at which they are read.
		for (const { id: mark, from, to = duration } of marks.filter((m) => !seen.has(m.id)))
			for (let k = 1; k < 10 && !seen.has(mark); k++) {
				const [first, last] = [Math.max(0, from), Math.min(to, duration - 0.01)];
				await hold(page, first + ((last - first) * k) / 10);
				if (!(await there(page)).includes(mark)) continue;
				const name = say(String(ui[`${chapter}.${mark}`]));
				const read = async () => (await names(page)).some((written) => isText(name, written));
				await expect
					.poll(read, { timeout: 3000 })
					.toBe(true)
					.then(
						() => seen.add(mark),
						() => null
					);
			}
		const never = marks.map((m) => m.id).filter((m) => !seen.has(m) && noRoom[id] !== m);
		if (never.length) found[id] = [`never to be read: ${never.join(', ')}`];
	}
	return found;
}

// ── The views of the part in free exploration ────────────────────────────────

export const views = (page: Page) => page.getByTestId('views');
export const item = (page: Page, name: string) =>
	views(page).locator('.lists').getByRole('button', { name, exact: true });
export const tool = (page: Page, name: string) =>
	views(page).locator('.tools').getByRole('button', { name, exact: true });
/** One value of a choice. */
export const value = (page: Page, choice: string, of: number | string) =>
	views(page)
		.getByRole('group', { name: String(ui[`choice.${choice}`]), exact: true })
		.getByRole('button', { name: String(ui[`choice.${choice}.${of}`]), exact: true });
/** What is said about the view on show. The other texts in its place only keep room for themselves. */
export const about = (page: Page) => views(page).locator('.about:not([aria-hidden])');
/** What the catalog has for it, with the choices that are made now. */
const said = async (page: Page): Promise<string> => {
	const key = await page.evaluate(() => {
		const { view, choices } = window.hwc.director;
		const rest = view!.about?.(choices);
		return `view.${view!.id}.about${rest ? `.${rest}` : ''}`;
	});
	return String(ui[key]);
};
const door = (page: Page, name: string) => page.locator('.marks').getByRole('button', { name, exact: true });
export const list = (page: Page) => views(page).locator('.lists button').allInnerTexts();

export async function visit(page: Page, chapter: string): Promise<void> {
	await open(page);
	await go(page, { place: chapter });
	await expect(views(page)).toBeVisible();
	await rest(page);
}

export async function enter(page: Page, view: string): Promise<void> {
	await item(page, String(ui[`view.${view}`])).click();
	await rest(page);
	expect((await state(page)).view).toBe(view);
}

/** The numbers beside the picture, by their names. */
export const figures = (page: Page): Promise<Record<string, number>> =>
	page.evaluate(() =>
		Object.fromEntries(
			[...document.querySelectorAll('[data-testid=figures].on dt')].map((e) => [
				e.textContent!.trim(),
				Number(e.nextElementSibling!.textContent!.replace(/[^\d.]/g, ''))
			])
		)
	);
/** One of them, by the key of its name; not a number if it is not there. */
export const figure = async (page: Page, key: string): Promise<number> =>
	(await figures(page))[String(ui[key])] ?? NaN;

/** Makes a choice of the view on show and waits for what follows from it. */
export async function choose(page: Page, choice: string, of: number): Promise<void> {
	await value(page, choice, of).click();
	await rest(page);
	await expect(value(page, choice, of)).toHaveAttribute('aria-pressed', 'true');
}

/** Where the choices of the view on show stand, the list of the views, and what is told below them. */
const standing = (page: Page): Promise<Record<string, string>> =>
	page.evaluate(() =>
		Object.fromEntries(
			[
				...document.querySelectorAll<HTMLElement>(
					'.views .tools button, .views .lists button, .views .about:not([aria-hidden]), .views .figures.on'
				)
			]
				.filter((e) => e.checkVisibility({ visibilityProperty: true }))
				.map((e, i) => {
					const { left, top } = e.getBoundingClientRect();
					const what = e.matches('button') ? e.innerText : e.matches('.about') ? 'description' : 'numbers';
					return [`${i} ${what}`, `${left.toFixed()}, ${top.toFixed()}`];
				})
		)
	);

/**
 * The names whose things are in the picture now. Some come only when the light has reached them, or
 * with another choice, some go when the camera leaves them, and some belong to wide windows or to
 * tall ones.
 */
const there = (page: Page): Promise<string[]> =>
	page.evaluate(() => [
		...new Set(
			window.hwc.live.marks
				.filter(({ visible, on }) => visible && (!on || (on === 'tall') === innerHeight > innerWidth))
				// What is at the edge, below the buttons or under the sentences has no name there.
				.filter(({ x, y, flat }) => {
					const from = !flat && innerWidth > innerHeight ? 0.24 * innerWidth : 12;
					return x > from && x < innerWidth - 12 && y > 8 && y < innerHeight - 60;
				})
				.map(({ id }) => id)
		)
	]);

/** Every view in turn, with the names that are missing in its picture and what covers what. */
async function everyView(page: Page): Promise<object> {
	const found: Record<string, string[]> = {};
	for (const name of await list(page)) {
		await item(page, name).click();
		await rest(page);
		const missing = async () => {
			const named = await names(page);
			const wanted = await there(page);
			return wanted.length > named.length
				? [`only ${named.join(', ') || 'none'} of ${wanted.join(', ')}`]
				: [];
		};
		const amiss = async () => [...(await missing()), ...(await untidy(page))];
		await expect
			.poll(amiss, { timeout: 6000 })
			.toEqual([])
			.catch(() => null);
		const trouble = await amiss();
		if (trouble.length) found[name] = trouble;
	}
	return found;
}

/** Everything that can be tapped is high enough for a finger. */
async function tappable(page: Page): Promise<void> {
	for (const button of await page.locator('.views button, .marks button').all()) {
		if (!(await button.evaluate((e) => e.checkVisibility({ opacityProperty: true })))) continue;
		expect((await button.boundingBox())!.height, await button.innerText()).toBeGreaterThanOrEqual(44);
	}
}

// ── The tests ────────────────────────────────────────────────────────────────

/** Defines the tests of one part. */
export function tellsAndExplores({ chapter, doors: leads }: Part): void {
	// The way into the topic in the menu, in any language.
	const PLACE = { place: chapter };
	// The tests may take long, but a button that is not there should not be waited for until their end.
	test.use({ actionTimeout: 90_000 });

	test('is told forwards and backwards', async ({ page }) => {
		test.setTimeout(LONG);
		const errors: string[] = [];
		page.on('pageerror', (e) => errors.push(e.message));
		page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
		await open(page);
		await page.getByTestId('start').click();
		await part(page, String(ui[`chapter.${chapter}`])).click();
		await thereAndBack(page, await telling(page, chapter));
		expect(errors).toEqual([]);
	});

	test('a move can be interrupted at any moment and still ends in the same picture', async ({ page }) => {
		test.setTimeout(LONG);
		await open(page);
		const all = await stepsOf(page, chapter);
		const ends = new Map<string, Picture>();
		const shares = [0.3, 0.55, 0.8];
		for (const [i, { id, duration }] of all.entries()) {
			const commands = ['next', 'previous', 'replay'] as const;
			let name = commands[i % 3]!;
			// Not out of the part: its first step may be the first of the tour.
			if ((name === 'previous' && i === 0) || (name === 'next' && i === all.length - 1)) name = 'replay';
			const at = duration * shares[(i + Math.floor(i / 3)) % 3]!;
			const message = `${name} at ${at.toFixed(1)} s of ${id}`;
			await goTo(page, id);
			await hold(page, at);
			// The picture does not change when the command is given, only from then on.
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
		test.setTimeout(LONG);
		await open(page);
		const ids = await idsOf(page, chapter);
		await goTo(page, ids[1]!);
		await arrive(page);
		const before = await picture(page);
		await page.getByRole('button', { name: String(ui['tour.replayStep']) }).click();
		await expect.poll(async () => (await state(page)).settled).toBe(false);
		expect(await current(page)).toBe(ids[1]);
		// Back to the picture before and on to this one again, by itself: skipping ahead would leave it.
		await rest(page);
		expect(await current(page)).toBe(ids[1]);
		expect(await picture(page)).toEqual(before);
		await goTo(page, ids.at(-1)!);
		await arrive(page);
		// Only the last part of the tour ends with buttons of its own.
		if (!(await atEnd(page))) return;
		await page.getByRole('button', { name: 'Replay this part' }).click();
		expect(await current(page)).toBe(ids[0]);
	});

	test('one can leave while any name of the part is on show', async ({ page }) => {
		test.setTimeout(LONG);
		await open(page);
		expect(await leaveAtNames(page, await idsOf(page, chapter))).toEqual([]);
	});

	test('one can leave at every step, look around, and go on from there', async ({ page }) => {
		test.setTimeout(LONG);
		await open(page);
		for (const id of await idsOf(page, chapter)) {
			await goTo(page, id);
			await arrive(page);
			const before = await picture(page);
			const moved = await page.evaluate(() => {
				const { director } = window.hwc;
				const seen = () => [director.pose.dist, ...director.pose.quat.toArray()].join();
				const was = seen();
				window.hwc.exit();
				return was !== seen();
			});
			expect(moved, `${id}: leaving moves nothing`).toBe(false);
			expect(await state(page), id).toMatchObject({ mode: 'explore' });
			await go(page, PLACE);
			await rest(page);
			expect(await state(page), id).toMatchObject({ topic: chapter });
			await resume(page);
			expect(await current(page)).toBe(id);
			await arrive(page);
			expect(await picture(page), id).toEqual(before);
		}
		await whole(page);
	});

	test('every view opens, explains itself and comes to rest', async ({ page }) => {
		test.setTimeout(LONG);
		const errors: string[] = [];
		page.on('pageerror', (e) => errors.push(e.message));
		page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
		await visit(page, chapter);
		const all = await list(page);
		const seen = new Set<string>();
		for (const name of all) {
			await item(page, name).click();
			await rest(page);
			await expect(item(page, name)).toHaveAttribute('aria-current', 'true');
			const { view, topic } = await state(page);
			expect(topic).toBe(chapter);
			await expect(about(page)).toHaveText(await said(page));
			seen.add(view);
		}
		expect(seen.size).toBe(all.length);
		expect(errors).toEqual([]);
	});

	if (leads)
		test('names in the picture lead into other views, and Back leads out again', async ({ page }) => {
			test.setTimeout(LONG);
			await visit(page, chapter);
			let count = 0;
			for (const name of await list(page)) {
				await item(page, name).click();
				await rest(page);
				const { view } = await state(page);
				const doors = await page.evaluate(() => window.hwc.live.marks.filter((m) => m.door).map((m) => m.id));
				count += doors.length;
				for (const to of doors) {
					const way = `${view} to ${to}`;
					const before = await pose(page);
					await door(page, String(ui[`view.${to}`])).click();
					await rest(page);
					expect(await state(page), way).toMatchObject({ view: to, deeper: true });
					await tool(page, String(ui['views.back'])).click();
					await rest(page);
					expect(await state(page), way).toMatchObject({ view, deeper: false });
					const after = await pose(page);
					expect(Math.abs(after.dist / before.dist - 1), way).toBeLessThan(1e-3);
					for (let i = 0; i < 4; i++) expect(after.quat[i], way).toBeCloseTo(before.quat[i]!, 3);
				}
			}
			expect(count).toBeGreaterThan(0);
		});

	// Without flights, which would take most of the time here and are tested with the views.
	test.describe('without flights', () => {
		test.use({ contextOptions: { reducedMotion: 'reduce' } });
		test('every choice can be made, makes a difference, and leaves the camera alone', async ({ page }) => {
			test.setTimeout(LONG);
			await visit(page, chapter);
			for (const name of await list(page)) {
				await item(page, name).click();
				await rest(page);
				const choices = await page.evaluate(() => {
					const { view, frame, choices: made } = window.hwc.director;
					return (view?.choices ?? []).map(({ id, values, ...more }) => ({
						id,
						values: [...values],
						moves: 'moves' in more && !!more.moves,
						// What the view shows and counts with each of the values, at the same moment.
						different: new Set(
							values.map((v) => {
								const chosen = { ...made, [id]: v };
								const at = view!.plays ?? 5;
								const { world: _, ...shown } = view!.compose(frame, at, chosen);
								return JSON.stringify([shown, view!.measures?.(at, chosen)]);
							})
						).size
					}));
				});
				for (const { id, values, moves, different } of choices) {
					expect(different, `${name}: ${id}`).toBe(values.length);
					for (const v of values) {
						const before = await pose(page);
						await value(page, id, v).click();
						await rest(page);
						await expect(value(page, id, v), `${name}: ${id}`).toHaveAttribute('aria-pressed', 'true');
						expect((await state(page)).choices.split(' '), name).toContain(`${id}:${v}`);
						if (!moves) expect((await pose(page)).dist / before.dist, `${name}: ${id}`).toBeCloseTo(1, 5);
					}
				}
			}
			await whole(page);
		});
	});

	for (const [width, height] of [
		[1440, 900],
		[1280, 800]
	] as const)
		test.describe(`without flights, in a window of ${width} × ${height}`, () => {
			test.use({ viewport: { width, height }, contextOptions: { reducedMotion: 'reduce' } });
			test('a click on a choice moves nothing away from the pointer', async ({ page }) => {
				test.setTimeout(LONG);
				await visit(page, chapter);
				const moved: string[] = [];
				let clicks = 0;
				for (const name of await list(page)) {
					await item(page, name).click();
					await rest(page);
					const choices = await page.evaluate(() =>
						(window.hwc.director.view?.choices ?? []).map(({ id, values }) => ({ id, values: [...values] }))
					);
					// One choice after the other, and then the first once more with the others as they are now.
					for (const { id, values } of [...choices, ...(choices.length > 1 ? [choices[0]!] : [])])
						for (const v of values) {
							const before = await standing(page);
							await value(page, id, v).click();
							await rest(page);
							clicks++;
							const after = await standing(page);
							await expect(about(page)).toHaveText(await said(page));
							for (const [what, at] of Object.entries(before)) {
								const now = after[what];
								// Some choices leave nothing to count. The numbers then go, and the rest stays.
								if (now === at || (now === undefined && what.endsWith(' numbers'))) continue;
								moved.push(`${name}, ${id} ${v}: ${what} from ${at} to ${now ?? 'nowhere'}`);
							}
						}
				}
				expect(moved).toEqual([]);
				expect(clicks).toBeGreaterThan(0);
			});
		});

	test('the views can be used with the keyboard alone', async ({ page }) => {
		test.setTimeout(LONG);
		await open(page);
		await goByKeys(page, PLACE);
		await rest(page);
		const all = await list(page);
		for (const name of all.slice(0, 3)) {
			await item(page, name).focus();
			await page.keyboard.press('Enter');
			await expect(item(page, name)).toHaveAttribute('aria-current', 'true');
			await rest(page);
		}
		await whole(page);
	});

	test('five journeys from the Earth through the part and back leave nothing behind', async ({ page }) => {
		test.setTimeout(2 * LONG);
		await watchLoops(page);
		const fetched: string[] = [];
		page.on('request', (r) => r.url().startsWith('http') && fetched.push(new URL(r.url()).pathname));
		await open(page);
		const ids = await idsOf(page, chapter);
		const rounds: Record<string, number>[] = [];
		const asked: string[][] = [];
		const earths: unknown[] = [];
		for (let round = 0; round < 5; round++) {
			fetched.length = 0;
			for (const id of ids) {
				await goTo(page, id);
				await arrive(page);
			}
			// And back up through the same steps, as a visitor would.
			for (const id of [...ids].reverse().slice(1)) {
				await previousStep(page);
				expect(await current(page)).toBe(id);
				await arrive(page);
			}
			await page.keyboard.press('Escape');
			await go(page, 'Earth');
			await rest(page);
			await holdings(page);
			const { frames } = await stats(page);
			// Not at every frame, or this would itself be counted as a loop that draws.
			await page.waitForFunction((from) => window.hwc.stats.frames > from + 12, frames, {
				timeout: 60_000,
				polling: 100
			});
			rounds.push(await holdings(page));
			asked.push([...fetched]);
			const { layers, world } = await picture(page);
			earths.push({ layers, world });
		}
		console.log(`${chapter}: resources after each round`, JSON.stringify(rounds));
		// The first round brings the models, and finer maps may still arrive during it.
		for (const round of rounds.slice(2)) expect(round).toEqual(rounds[1]);
		expect(rounds[4]!.running, 'one loop draws').toBe(1);
		expect(rounds[4]!.contexts).toBe(rounds[0]!.contexts);
		// Only the finest coast, of which one piece is kept at a time, comes and goes with the camera.
		for (const again of asked.slice(1))
			expect(
				again.filter((path) => !path.includes('/textures/coast/')),
				'nothing else is fetched again'
			).toEqual([]);
		for (const earth of earths.slice(1)) expect(earth, 'the Earth is as before').toEqual(earths[0]);
		await whole(page);
	});

	for (const [width, height] of SIZES)
		test.describe(`in a window of ${width} × ${height}`, () => {
			test.use({ viewport: { width, height }, hasTouch: width < 1000 });
			test('every sentence and every name can be read, and nothing covers them', async ({ page }) => {
				test.setTimeout(LONG);
				await open(page);
				expect(await walk(page, chapter)).toEqual({});
				expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
			});
			// The views are composed the same without the flights between them, which take minutes here.
			test.describe('without flights', () => {
				test.use({ contextOptions: { reducedMotion: 'reduce' } });
				test('all names of the views can be read, and nothing covers anything else', async ({ page }) => {
					test.setTimeout(LONG);
					await visit(page, chapter);
					expect(await everyView(page)).toEqual({});
				});
			});
		});

	test.describe('on a phone', () => {
		test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
		test('views are opened with a finger, and every control is large enough', async ({ page }) => {
			test.setTimeout(LONG);
			await open(page);
			await go(page, PLACE, 'tap');
			await rest(page);
			await tappable(page);
			const second = (await list(page))[1]!;
			await item(page, second).tap();
			await expect(item(page, second)).toHaveAttribute('aria-current', 'true');
			await rest(page);
			await tappable(page);
		});
	});

	test.describe('with reduced motion', () => {
		test.use({ contextOptions: { reducedMotion: 'reduce' } });
		test('the part is shown as still pictures, one after the other', async ({ page }) => {
			test.setTimeout(LONG);
			await open(page);
			await asStills(page, await telling(page, chapter, true));
		});
	});

	test.describe('in a language that needs more room', () => {
		test('every sentence and every name can be read, and nothing covers them', async ({ page }) => {
			test.setTimeout(LONG);
			await pseudo(page);
			expect(await walk(page, chapter, accent, NO_ROOM)).toEqual({});
		});
		test.describe('without flights', () => {
			test.use({ contextOptions: { reducedMotion: 'reduce' } });
			test('the views find their texts in the catalogs and their place on the page', async ({ page }) => {
				test.setTimeout(LONG);
				await pseudo(page);
				await go(page, PLACE);
				await rest(page);
				const found: Record<string, string[]> = {};
				for (const name of await list(page)) {
					await item(page, name).click();
					await rest(page);
					const trouble = [...(await foreign(page)), ...(await untidy(page))];
					if (trouble.length) found[name] = trouble;
				}
				expect(found).toEqual({});
			});
		});
	});
}
