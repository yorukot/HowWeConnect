import { expect, type Locator, type Page } from '@playwright/test';
import { en } from '#lib/i18n/locales/en/index.ts';
import { accent, pseudoCatalog } from '../support/pseudo';
import type { Experience } from '../../src/lib/engine/experience';

declare global {
	interface Window {
		/** Present when the page is opened with ?inspect. */
		hwc: Experience;
	}
}

/** Opens the page and waits until the globe is interactive. */
export async function open(page: Page, path = '/?inspect'): Promise<void> {
	await page.goto(path);
	await page.waitForFunction(() => window.hwc?.state.ready);
}

export const state = (page: Page) => page.evaluate(() => window.hwc.state);
export const stats = (page: Page) => page.evaluate(() => window.hwc.stats);

/** Skips to the end of the current step, as if it had been watched. */
export async function finish(page: Page): Promise<void> {
	await page.waitForFunction(() => !window.hwc.state.waiting && window.hwc.director.machine.state.time > 0);
	await page.evaluate(() => {
		const m = window.hwc.director.machine;
		m.state.time = m.step!.duration - 0.01;
		m.state.blendTime = m.state.blendDuration;
	});
	await expect.poll(async () => (await state(page)).settled).toBe(true);
}

export const pose = (page: Page) =>
	page.evaluate(() => {
		const { dist, quat, focus } = window.hwc.director.pose;
		return { dist, quat: quat.toArray(), focus: focus.toArray() };
	});

/** Share of the canvas that is not plain paper, read from a real screenshot of it. */
export async function inked(page: Page): Promise<number> {
	const png = await page.locator('canvas').screenshot();
	return page.evaluate(async (data) => {
		const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
		const canvas = new OffscreenCanvas(image.width, image.height);
		const context = canvas.getContext('2d')!;
		context.drawImage(image, 0, 0);
		const { data: px } = context.getImageData(0, 0, image.width, image.height);
		let n = 0;
		for (let i = 0; i < px.length; i += 4)
			if (Math.abs(px[i]! - 246) + Math.abs(px[i + 1]! - 245) + Math.abs(px[i + 2]! - 241) > 18) n++;
		return n / (px.length / 4);
	}, png.toString('base64'));
}

/** Goes straight to a step of the tour, as a link into it would. */
export const goTo = (page: Page, id: string) =>
	page.evaluate(
		(step) => window.hwc.goTo(window.hwc.director.machine.steps.findIndex((s) => s.id === step)),
		id
	);

/** Id of the step the tour is at, or was left at. */
export const current = (page: Page) => page.evaluate(() => window.hwc.director.step?.id);

/** Waits until everything has arrived and played. Only the globe is drawn on after that. */
export const rest = (page: Page) =>
	page.waitForFunction(
		() => {
			const { state: s, stats: now, director } = window.hwc;
			const done = s.mode === 'tour' ? s.settled : s.played;
			const orbiting = s.subject === 'earth' && director.pose.dist < 1.2e8;
			return !s.waiting && !s.flying && done && !director.exhibit.moving && (orbiting || now.limit === 0);
		},
		null,
		{ timeout: 120_000, polling: 100 }
	);

/** Skips to the end of the current step and waits until the drives have arrived as well. */
export async function arrive(page: Page): Promise<void> {
	const { frames } = await stats(page);
	// The second frame knows whether the models of the scene are still on their way.
	await page.waitForFunction(
		(from) => window.hwc.stats.frames > from + 1 && !window.hwc.state.waiting,
		frames,
		{ timeout: 120_000, polling: 50 }
	);
	await page.evaluate(() => {
		const m = window.hwc.director.machine;
		m.state.time = Math.max(m.state.time, m.step!.duration - 0.01);
		m.state.blendTime = m.state.blendDuration;
	});
	await rest(page);
}

/** The sentences and figures of the tour that can be read at the moment. */
export const sentences = async (page: Page) =>
	(await page.locator('.captions .current .on').allInnerTexts()).map((s) => s.replace(/\s+/g, ' ').trim());

/** The names that can be read at the moment, such as "15% YouTube" or "Base station". */
export const names = (page: Page) =>
	page.evaluate(() => [
		...[...document.querySelectorAll<HTMLElement>('.tags span')]
			.filter((e) => e.style.opacity === '1')
			.map((e) => `${e.querySelector('b')!.textContent} ${e.querySelector('i')!.textContent}`),
		...[...document.querySelectorAll<HTMLElement>('.marks .mark')]
			.filter((e) => e.style.opacity === '1')
			.map((e) => e.textContent!.trim())
	]);

const round = (list: ArrayLike<number>) => Array.from(list, (v) => Math.round(v * 1e4) / 1e4);

/** Where every drive is and what it looks like, to compare two pictures. */
export const drives = async (page: Page) =>
	(
		await page.evaluate(() => {
			const { at, dye, present } = window.hwc.director.exhibit.field;
			return [at, dye, present].map((list) => [...list]);
		})
	).map(round);

/** The drives, what stands beside them, and the view of them. */
export async function picture(page: Page) {
	const world = await page.evaluate(() => Object.entries(window.hwc.director.world));
	const layers = await page.evaluate(() =>
		JSON.stringify(window.hwc.director.layers, (_, v: unknown) =>
			typeof v === 'number' ? Math.round(v * 1e3) / 1e3 : v
		)
	);
	const { dist, quat, focus } = await pose(page);
	return {
		drives: await drives(page),
		layers,
		world: world.map(([key, value]) => [
			key,
			typeof value === 'number' ? Math.round(value * 1e3) / 1e3 : value
		]),
		// Two opposite quaternions are the same view.
		view: round([dist, ...quat.map((v) => v * Math.sign(quat[3]! || 1))]),
		focus: focus.map(Math.round)
	};
}

/** The page is the story and not the report of an error. */
export const whole = async (page: Page) => {
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('How We Connect');
	await expect(page.locator('canvas')).toHaveCount(1);
};

// ── Parts that are told with a hundred drives ────────────────────────────────

/** Steps with the sentences that stay at their end, if they are known, and names on show then. */
export type Telling = readonly (readonly [
	id: string,
	lines: readonly string[] | null,
	names: readonly string[]
])[];

/** The tour is at its last step, behind which nothing follows. */
export const atEnd = (page: Page) =>
	page.evaluate(() => window.hwc.state.index === window.hwc.director.machine.steps.length - 1);

export const part = (page: Page, name: string) =>
	page.getByRole('button', { name: new RegExp(`Play part .*${name}`) });

/** Waits for the end of a step and compares everything that is said there. */
export async function says(page: Page, [id, lines, groups]: Telling[number]): Promise<void> {
	await expect.poll(() => current(page)).toBe(id);
	await arrive(page);
	if (!lines) return;
	await expect.poll(() => sentences(page), { message: id }).toEqual([...lines]);
	// The same words reach those who listen.
	await expect(page.locator('[aria-live]').first()).toHaveText(lines.join(' '));
	for (const name of groups)
		await expect.poll(() => names(page), { message: `${id}: ${name}` }).toContain(name);
	if (!groups.length) expect(await names(page), id).toEqual([]);
}

/** Plays a part that is on show from its first step to the one behind it, and back again. */
export async function thereAndBack(page: Page, steps: Telling): Promise<void> {
	const pictures: Awaited<ReturnType<typeof picture>>[] = [];
	for (const step of steps) {
		await says(page, step);
		pictures.push(await picture(page));
		if (!(await atEnd(page))) await page.getByTestId('next').click();
	}
	const back = [...steps.entries()].reverse();
	// Whatever comes next, the way back leads here again.
	if (await atEnd(page).then(async (end) => end && (await current(page)) === back[0]![1][0])) back.shift();
	else await expect.poll(() => current(page)).not.toBe(back[0]![1][0]);
	for (const [i, step] of back) {
		await page.getByRole('button', { name: 'Previous' }).click();
		await says(page, step);
		expect(await picture(page), `${step[0]} is the same picture`).toEqual(pictures[i]);
	}
}

/** Holds the tour in the middle of every sentence and looks for its words. */
export async function everySentence(page: Page, ids: readonly string[]): Promise<void> {
	const cues: Record<string, string | { other: string }> = en.narrative.cues;
	for (const id of ids) {
		await goTo(page, id);
		const times = await page.evaluate((wanted) => {
			const step = window.hwc.director.machine.steps.find((s) => s.id === wanted) as unknown as {
				duration: number;
				cues: { id: string; from: number; to?: number }[];
			};
			return step.cues.map((c) => ({
				cue: c.id,
				at: (c.from + Math.min(c.to ?? step.duration, step.duration)) / 2
			}));
		}, id);
		expect(times.length, id).toBeGreaterThan(0);
		for (const { cue, at } of times) {
			const text = cues[cue]!;
			// The words without the figures, which other tests compare with the data.
			const [longest] = (typeof text === 'string' ? text : text.other)
				.split(/\{\w+\}|\[\[|\]\]/)
				.sort((a, b) => b.length - a.length);
			await page.evaluate((time) => {
				const { machine } = window.hwc.director;
				machine.state.time = time;
				if (!machine.state.paused) window.hwc.togglePause();
				else window.hwc.setAutoplay(false);
			}, at);
			await expect
				.poll(async () => (await sentences(page)).join(' '), { message: `${cue} at ${at}` })
				.toContain(longest!.trim());
		}
	}
}

/** Everything in the way of something else at the end of each step. */
export async function crowded(page: Page, ids: readonly string[]): Promise<Record<string, string[]>> {
	const found: Record<string, string[]> = {};
	for (const id of ids) {
		await goTo(page, id);
		await arrive(page);
		await expect.poll(() => sentences(page)).not.toEqual([]);
		const trouble = await untidy(page);
		if (trouble.length) found[id] = trouble;
	}
	return found;
}

/** With reduced motion a step is a few still pictures, and nothing ever travels. */
export async function asStills(page: Page, steps: Telling): Promise<void> {
	for (const [id, lines] of steps) {
		await goTo(page, id);
		const { stills, seen, moved } = await page.evaluate(
			() =>
				new Promise<{ stills: number; seen: number; moved: boolean }>((done) => {
					const { director } = window.hwc;
					const pictures = new Set<string>();
					let moved = false;
					const look = () => {
						moved ||= director.exhibit.moving;
						const { exhibit, pose, time } = director;
						if (!director.step!.stills.includes(time)) moved = true;
						if (exhibit.opacity === 1 || !director.step!.scene)
							pictures.add([...exhibit.field.at, pose.dist, ...pose.quat.toArray()].join());
						if (window.hwc.state.settled)
							done({ stills: director.step!.stills.length, seen: pictures.size, moved });
						else setTimeout(look, 40);
					};
					look();
				})
		);
		expect(moved, id).toBe(false);
		// Never more pictures than stills, plus the one before the step.
		expect(seen, id).toBeGreaterThanOrEqual(1);
		expect(seen, id).toBeLessThanOrEqual(stills + 1);
		if (lines) await expect.poll(() => sentences(page), { message: id }).toEqual([...lines]);
		await rest(page);
	}
}

/** Counts drawing contexts and the callbacks that keep asking for another frame. Call it before `open`. */
export const watchLoops = (page: Page) =>
	page.addInitScript(() => {
		const loops = new Map<FrameRequestCallback, number>();
		const request = window.requestAnimationFrame.bind(window);
		window.requestAnimationFrame = (callback) => {
			loops.set(callback, (loops.get(callback) ?? 0) + 1);
			return request(callback);
		};
		let contexts = 0;
		const get = HTMLCanvasElement.prototype.getContext;
		HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
			if (String(args[0]).startsWith('webgl')) contexts++;
			return get.apply(this, args as never);
		} as typeof get;
		Object.assign(window, {
			tally: () => {
				const running = [...loops.values()].filter((n) => n > 8).length;
				loops.clear();
				return { running, contexts };
			}
		});
	});

/** What the page holds on to at the moment: memory of the graphics system, and running loops. */
export async function holdings(page: Page): Promise<Record<string, number>> {
	const { geometries, textures, programs } = await stats(page);
	const loops = await page.evaluate(() =>
		(window as unknown as { tally(): { running: number; contexts: number } }).tally()
	);
	return { geometries, textures, programs, ...loops };
}

// ── The tables in free exploration ───────────────────────────────────────────

export const place = (page: Page, name: string) =>
	page.locator('nav.places').getByRole('button', { name, exact: true });
export const tables = (page: Page): Locator => page.getByTestId('tables');
/** A button of the panel itself; a row of the table can have the same name. */
export const choice = (page: Page, name: string) =>
	tables(page).locator('.choice, .tools').getByRole('button', { name, exact: true });
export const row = (page: Page, name: string) =>
	tables(page)
		.locator('tbody tr')
		.filter({ has: page.getByText(name, { exact: true }) });
export const look = async (page: Page) => (await state(page)).look;
/** The groups that are picked out of the table. */
export const chosen = async (page: Page): Promise<readonly string[]> => (await look(page))?.focus ?? [];

/** The models are here, the camera has arrived and the drives lie still. */
export async function settled(page: Page): Promise<void> {
	await page.waitForFunction(
		() => {
			const { state: s, director } = window.hwc;
			return s.subject === 'plates' && !s.waiting && director.exhibit.opacity > 0.99;
		},
		null,
		{ timeout: 120_000, polling: 100 }
	);
	await rest(page);
}

/** Opens free exploration and goes to the hundred drives, as a visitor without the tour would. */
export async function visit(page: Page, name: string): Promise<void> {
	await open(page);
	await place(page, name).click();
	await expect(tables(page)).toBeVisible();
	await settled(page);
}

/** What the table says, row by row. */
export const read = (page: Page) =>
	tables(page)
		.locator('tbody tr')
		.evaluateAll((rows) =>
			rows.map((r) => [
				r.querySelector('th button, th > span')!.textContent!.trim(),
				...[...r.querySelectorAll('td > span:first-child')].map((c) => c.textContent!)
			])
		);

/**
 * Returns to the tour with the keyboard. Whether the pointer can do the same is the subject of
 * a test of its own in tables.spec.ts, so that one obstacle does not fail all the others.
 */
export async function resume(page: Page): Promise<void> {
	await page.getByTestId('resume').focus();
	await page.keyboard.press('Enter');
	await expect.poll(async () => (await state(page)).mode).toBe('tour');
}

/** Groups whose drives are all raised above the others. */
export const raised = (page: Page) =>
	page.evaluate(() => {
		const { field, groups } = window.hwc.director.exhibit;
		return groups
			.filter((g) => g.units.every((u) => field.at[u * 3 + 1]! > 0.05))
			.map((g) => `${g.network} ${g.id}`);
	});

/** A point of the window where the pointer meets a drive of the group and nothing else. */
export const spot = (page: Page, id: string) =>
	page.evaluate((wanted) => {
		const { tags, drivesAt } = window.hwc.live;
		for (const u of tags.find((tag) => tag.group.id === wanted)!.group.units) {
			const box = drivesAt[u]!;
			const [x, y] = [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
			if (window.hwc.groupAt(x, y)?.id === wanted && document.elementFromPoint(x, y)?.tagName === 'CANVAS')
				return { x, y };
		}
		throw new Error(`${wanted} cannot be reached`);
	}, id);

/** Every control of the tables is inside the window and large enough for a finger. */
export async function fingers(page: Page): Promise<void> {
	const { width } = page.viewportSize()!;
	for (const button of await tables(page).getByRole('button').all()) {
		const box = (await button.boundingBox())!;
		expect(box.height, await button.innerText()).toBeGreaterThanOrEqual(44);
		expect(box.x).toBeGreaterThanOrEqual(0);
		expect(box.x + box.width).toBeLessThanOrEqual(width + 0.5);
	}
}

/**
 * Everything that stands in the way of something else: names, titles, sentences, notes and buttons
 * that cover each other, and any of them cut off or outside the window.
 */
export const untidy = (page: Page) =>
	page.evaluate(() => {
		interface Thing {
			kind: 'name' | 'title' | 'sentence' | 'note' | 'button';
			text: string;
			box: DOMRect;
		}
		const out: string[] = [];
		const seen = (e: Element) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
		const letters = (e: Element) => {
			const range = document.createRange();
			range.selectNodeContents(e);
			// The buttons of the parts are rows of dashes; their titles appear under the pointer.
			const title = e.querySelector('em');
			if (title && !seen(title)) range.setEndBefore(title);
			return range.getBoundingClientRect();
		};
		// The table and the places on a phone scroll: what lies outside of their frame is not seen.
		const visible = (e: Element, { left, top, right, bottom }: DOMRect): DOMRect => {
			const frame = e.closest('.rows, .places.row')?.getBoundingClientRect();
			if (!frame) return new DOMRect(left, top, right - left, bottom - top);
			// The table only scrolls up and down: nothing of it may be missing at the side.
			const beside = left < frame.left - 1 || right > frame.right + 1;
			if (beside && e.closest('.rows') && bottom > frame.top && top < frame.bottom)
				out.push(`"${(e as HTMLElement).innerText}" is cut off at the side`);
			const [x, y] = [Math.max(left, frame.left), Math.max(top, frame.top)];
			return new DOMRect(
				x,
				y,
				Math.max(0, Math.min(right, frame.right) - x),
				Math.max(0, Math.min(bottom, frame.bottom) - y)
			);
		};
		const list = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
		const all: Thing[] = [
			...list('.tags span')
				.filter((e) => e.style.opacity === '1')
				.map((e): Thing => ({ kind: 'name', text: e.innerText, box: e.getBoundingClientRect() })),
			...list('.tags p.shown').map((e): Thing => ({ kind: 'title', text: e.innerText, box: letters(e) })),
			...list('.marks .mark')
				.filter((e) => e.style.opacity === '1' && !e.querySelector('button'))
				.map((e): Thing => ({ kind: 'name', text: e.innerText, box: letters(e.lastElementChild!) })),
			...list('.column .about, .column th p, .column td > span:first-child, .views h2, .views .about').map(
				(e): Thing => ({
					kind: 'note',
					text: e.innerText,
					box: visible(e, letters(e))
				})
			),
			...list('.captions .current .on').map((e): Thing => {
				if (e.scrollWidth > e.clientWidth + 1) out.push(`"${e.innerText}" is cut off`);
				return { kind: 'sentence', text: e.innerText, box: letters(e) };
			}),
			...list('.scene button, .scene a')
				.filter(seen)
				.map((e): Thing => {
					// Some buttons reach further than their box, to be easier to hit; their text may not.
					if (letters(e).width > e.getBoundingClientRect().width + 1) out.push(`"${e.innerText}" is cut off`);
					const text = e.getAttribute('aria-label') ?? e.innerText;
					return {
						kind: 'button',
						text,
						box: visible(e, e.innerText ? letters(e) : e.getBoundingClientRect())
					};
				})
		];
		const things = all.filter(({ box }) => box.width > 0 && box.height > 0);
		for (const { kind, text, box } of things)
			if (box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1)
				out.push(`${kind} "${text}" leaves the window`);
		things.forEach((a, i) =>
			things.slice(i + 1).forEach((b) => {
				const across = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
				const down = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
				// Sentences stand in the rows of a grid; only their tall line boxes meet. All other
				// text has some air above and below the letters.
				const rows = a.kind === 'sentence' && b.kind === 'sentence';
				if (!rows && across > 2 && down > 4) out.push(`${a.kind} "${a.text}" covers ${b.kind} "${b.text}"`);
			})
		);
		return out.map((s) => s.replace(/\s+/g, ' '));
	});

// ── A made-up language with longer words ─────────────────────────────────────

/**
 * Opens the built page in the made-up language of tests/support/pseudo.ts. The page itself
 * does not know it: the texts of its catalog are exchanged on their way to the browser.
 */
export async function pseudo(page: Page): Promise<void> {
	type Texts = Record<string, string | Record<string, string>>;
	const quote = (s: string) => '`' + s.replace(/[\\`]|\$\{/g, '\\$&') + '`';
	const pairs = (
		[
			[en.ui, pseudoCatalog.ui],
			[en.narrative.cues, pseudoCatalog.narrative.cues],
			[en.narrative.scenes, pseudoCatalog.narrative.scenes]
		] as [Texts, Texts][]
	).flatMap(([from, to]) =>
		Object.entries(from).flatMap(([key, text]): [string, string, string][] => {
			const other = to[key]!;
			return typeof text === 'string'
				? [[key, text, other as string]]
				: Object.entries(text).map(([form, s]) => [form, s, (other as Record<string, string>)[form]!]);
		})
	);
	const exchanged = new Set<string>();
	await page.route(/\.js$/, async (route) => {
		const response = await route.fetch();
		let body = await response.text();
		if (body.includes(quote(en.ui['tour.start'])))
			for (const [key, text, other] of pairs)
				for (const name of [`"${key}"`, key]) {
					const from = `${name}:${quote(text)}`;
					if (!body.includes(from)) continue;
					body = body.replaceAll(from, () => `${name}:${quote(other)}`);
					exchanged.add(key + text);
				}
		await route.fulfill({ response, body });
	});
	await open(page);
	expect(pairs.filter(([key, text]) => !exchanged.has(key + text)).map(([key]) => key)).toEqual([]);
	await expect(page.getByTestId('start')).toContainText(accent(en.ui['tour.start']));
}

/** Words in view that did not come from a catalog. */
export const foreign = (page: Page) =>
	page.evaluate(() => {
		const out: string[] = [];
		const walker = document.createTreeWalker(document.querySelector('.scene')!, NodeFilter.SHOW_TEXT);
		while (walker.nextNode()) {
			const { textContent: text, parentElement: at } = walker.currentNode as Text;
			if (!at!.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
			// Units such as "km" come from the browser. A large figure is cut out of its sentence.
			if (at!.closest('.scale, .readout, .value, .unit')) continue;
			if (/[a-z]{3}/i.test(text!) && !/[⟦⟧~]/.test(text!)) out.push(text!.trim());
		}
		return out;
	});

/** Sentences of a part that are missing, or that did not come from a catalog. */
export async function uncatalogued(page: Page, steps: Telling): Promise<Record<string, string[]>> {
	const found: Record<string, string[]> = {};
	for (const [id, lines] of steps) {
		await goTo(page, id);
		await arrive(page);
		if (lines)
			await expect.poll(async () => (await sentences(page)).length, { message: id }).toBe(lines.length);
		const plain = (await sentences(page)).filter((line) => !/[⟦⟧~]/.test(line) && /[a-z]{3}/i.test(line));
		const list = [...plain, ...(await foreign(page))];
		if (list.length) found[id] = list;
	}
	return found;
}
