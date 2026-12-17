import { expect, type Locator, type Page } from '@playwright/test';
import { en } from '#lib/i18n/locales/en/index.ts';
import { DEFAULT_LOCALE, LOCALES } from '#lib/i18n/registry.ts';
import { accent, pseudoCatalog } from '../support/pseudo';
import type { Experience } from '../../src/lib/engine/experience';

declare global {
	interface Window {
		/** Present when the page is opened with ?inspect. */
		hwc: Experience;
	}
}

export const UMAMI = 'https://umami.yorukot.me/script.js';

/** Record each external URL so the check catches both extra hosts and duplicate script tags. */
export function externalRequests(page: Page, baseURL: string) {
	const origin = new URL(baseURL).origin;
	const urls: string[] = [];
	page.on('request', (request) => {
		const url = new URL(request.url());
		if (/^https?:$/.test(url.protocol) && url.origin !== origin) urls.push(url.href);
	});
	return urls;
}

/** Exercise the production markup without reporting automated visits to the live site. */
export async function loadPage(page: Page, path: string): Promise<void> {
	await page.route(UMAMI, (route) => route.fulfill({ contentType: 'application/javascript', body: '' }));
	await page.goto(path);
}

/**
 * Opens the page and waits until the globe is interactive. The tour plays by itself for visitors; the tests
 * walk it step by step unless they switch that on (`autoplay`).
 */
export async function open(page: Page, path = '/?inspect', { autoplay = false } = {}): Promise<void> {
	await loadPage(page, path);
	await page.waitForFunction(() => window.hwc?.state.ready);
	if (!autoplay) await page.evaluate(() => window.hwc.setAutoplay(false));
}

export const state = (page: Page) => page.evaluate(() => window.hwc.state);
export const stats = (page: Page) => page.evaluate(() => window.hwc.stats);

/** Skips to the end of the current step, as if it had been watched, and stays at its last picture. */
export async function finish(page: Page): Promise<void> {
	await page.waitForFunction(() => !window.hwc.state.waiting && window.hwc.director.machine.state.time > 0);
	await page.evaluate(() => {
		const m = window.hwc.director.machine;
		// Without the stop the tour would go back to the picture that it was on its way to.
		m.state.stop = m.step!.stops.length - 1;
		// With reduced motion the clock stands still, and a picture is shown as it is when it has been reached.
		m.state.time = m.step!.duration - (m.still ? 0 : 0.01);
		// A step that flows on by itself into the next one rests there instead, as when it is gone back to.
		if (m.step!.flows) m.state.returned = true;
		m.state.blendTime = m.state.blendDuration;
		// A command makes the page draw and tell what it shows; with reduced motion nothing else would.
		window.hwc.togglePause();
		window.hwc.togglePause();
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
			// Some views go on by themselves, and the satellites of the catalogue fly while its time runs.
			const going = s.mode === 'explore' && (director.running || (s.catalog && s.pace > 0));
			return (
				!s.waiting && !s.flying && done && !director.exhibit.moving && (orbiting || going || now.limit === 0)
			);
		},
		null,
		{ timeout: 120_000, polling: 100 }
	);

/** Skips to the end of the current step and waits until the drives have arrived as well. */
export async function arrive(page: Page): Promise<void> {
	const { frames } = await stats(page);
	// The second frame knows whether the models of the scene are still on their way. A still picture
	// may have been drawn already, and then nothing follows it.
	await page.waitForFunction(
		(from) => {
			const { state: s, stats: now, director } = window.hwc;
			const still = s.settled && s.index === director.machine.state.index && now.limit === 0;
			return !s.waiting && (still || now.frames > from + 1);
		},
		frames,
		{ timeout: 120_000, polling: 50 }
	);
	await page.evaluate(() => {
		const m = window.hwc.director.machine;
		m.state.stop = m.step!.stops.length - 1;
		m.state.time = m.still ? m.step!.duration : Math.max(m.state.time, m.step!.duration - 0.01);
		// A step that flows on by itself into the next one rests there instead, as when it is gone back to.
		if (m.step!.flows) m.state.returned = true;
		m.state.blendTime = m.state.blendDuration;
		window.hwc.togglePause();
		window.hwc.togglePause();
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
	const layers = await page.evaluate(() => {
		const { layers } = window.hwc.director;
		const { sky, cover, craft, heights: h, links, clock } = layers.space;
		// As in `blendSpace`: the clock stays where it was while nothing is on show that moves with it.
		const seen =
			sky.presence + cover.presence + craft.presence + h.low + h.medium + h.ring + h.fixed + links.net > 0;
		return JSON.stringify(
			{ ...layers, space: { ...layers.space, clock: seen ? clock : 'nothing moves with it' } },
			(_, v: unknown) => (typeof v === 'number' ? Math.round(v * 1e3) / 1e3 : v)
		);
	});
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

/** Something that is shown from one moment of its step to another. */
export interface Timed {
	id: string;
	from: number;
	to?: number;
}
/** What the tests need to know of a step. It is read from the tour, so that it never has to be repeated. */
export interface Told {
	id: string;
	duration: number;
	/** The moment of the last still picture. */
	still: number;
	cues: Timed[];
	marks: Timed[];
	/** Names of the groups of drives, with their shares in percent. */
	groups: (Timed & { share: number; digits?: number; parts?: readonly string[] })[];
}

/** The steps of one part of the tour, in their order. */
export async function stepsOf(page: Page, chapter: string): Promise<Told[]> {
	const steps = await page.evaluate((wanted) => {
		const times = ({ id, from, to }: Timed) => ({ id, from, to });
		return window.hwc.director.machine.steps
			.map((s) => s as unknown as NonNullable<(typeof window.hwc.director)['step']>)
			.filter((s) => s.chapter === wanted)
			.map(({ id, duration, stops, cues, marks = [], scene }) => ({
				id,
				duration,
				still: stops.at(-1)!,
				cues: cues.map(times),
				// Some names are there only in wide windows, or only in tall ones.
				marks: marks.filter(({ on }) => !on || (on === 'tall') === innerHeight > innerWidth).map(times),
				groups: (scene?.().labels ?? []).map(({ group: { id, share, digits, parts }, from, to }) => ({
					id,
					share,
					digits,
					parts,
					from,
					to
				}))
			}));
	}, chapter);
	// Without this, a test that goes through all steps of a missing part would pass.
	expect(steps.length, `steps of ${chapter}`).toBeGreaterThan(0);
	return steps;
}
export const idsOf = async (page: Page, chapter: string) => (await stepsOf(page, chapter)).map((s) => s.id);

const spoken = en.narrative.cues as Record<string, string | { other: string }>;
/** A sentence as it is in the catalog. */
export const textOf = (cue: string): string => {
	const text = spoken[cue];
	if (text === undefined) throw new Error(`no text for ${cue}`);
	return typeof text === 'string' ? text : text.other;
};
const plain = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A text of the catalog as a pattern: numbers are filled in on the page, large ones are set apart by [[ ]]. */
const pattern = (text: string) =>
	text
		.replace(/\[\[|\]\]/g, '')
		.split(/\{\w+\}/)
		.map((piece) => plain(piece).replace(/\s+/g, '\\s+'))
		// A value may itself run over more than one line, as "1 GB · 28 days" over "USD 10.78: 20 GB".
		.join('[^]+');
/** Whether something that is written on the page is this text of the catalog. */
export const isText = (text: string, written: string): boolean =>
	new RegExp(`^${pattern(text)}$`).test(written);
/** The sentences of some cues, to be compared with what `sentences` finds. */
export const lines = (cues: readonly string[]): unknown[] =>
	cues.map((cue) => expect.stringMatching(new RegExp(`^${pattern(textOf(cue))}$`)));

/** A name beside drives as it is written: "15% YouTube". A group without a name is the figure of its scene. */
const nameOf = (chapter: string, { id, share, digits, parts }: Told['groups'][number]): string[] => {
	const ui: Record<string, unknown> = en.ui;
	const key = chapter === 'online' && parts?.length === 1 ? parts[0] : id;
	const name =
		id === 'meta' && parts
			? `Meta (${parts.length} apps)`
			: ui[`${chapter === 'users' ? 'users' : 'mix'}.${key}`];
	if (name === undefined) return [];
	const places = digits ?? (share < 2.95 ? 1 : 0);
	const style = { style: 'percent', minimumFractionDigits: places, maximumFractionDigits: places } as const;
	return [`${new Intl.NumberFormat('en', style).format(share / 100)} ${String(name)}`];
};

/** Steps with the cues and the names that are on show at their end. */
export type Telling = readonly {
	readonly id: string;
	readonly cues: readonly string[];
	readonly names: readonly string[];
}[];

/** What can be read at the end of each step, or in its last still picture. */
export async function telling(page: Page, chapter: string, stops = false): Promise<Telling> {
	const ui: Record<string, unknown> = en.ui;
	return (await stepsOf(page, chapter)).map(({ id, duration, still, cues, marks, groups }) => {
		const end = stops ? still : duration;
		const last = <T extends Timed>(list: T[]) =>
			list.filter(({ from, to = Infinity }) => from <= end && to > end);
		return {
			id,
			cues: last(cues).map((c) => c.id),
			names: [
				...new Set([
					...last(marks).map((m) => String(ui[`${chapter}.${m.id}`])),
					...last(groups).flatMap((g) => nameOf(chapter, g))
				])
			]
		};
	});
}

/** What can be read at the end of one step. */
export const toldAt = async (page: Page, chapter: string, id: string) => {
	const step = (await telling(page, chapter)).find((s) => s.id === id);
	if (!step) throw new Error(`no step ${id} in ${chapter}`);
	return step;
};

/** Where the tour is: its step, and the picture of that step. */
export const where = (page: Page) =>
	page.evaluate(() => {
		const { index, stop } = window.hwc.director.machine.state;
		return { index, stop, stops: window.hwc.director.machine.step?.stops.length ?? 1 };
	});

/**
 * Goes on to the next step as a visitor does: Next goes from picture to picture, so it is pressed
 * once for each picture that is left of this step. `wait` waits until the next step is reached.
 */
export async function nextStep(
	page: Page,
	press = () => page.getByTestId('next').click(),
	wait = true
): Promise<void> {
	const { index, stop, stops } = await where(page);
	for (let k = stop; k < stops; k++) await press();
	if (wait) await expect.poll(async () => (await where(page)).index).toBe(index + 1);
}

/** Back to the last picture of the step before, one picture at a time. */
export async function previousStep(
	page: Page,
	press = () => page.getByRole('button', { name: 'Previous' }).click()
): Promise<void> {
	const { index, stop } = await where(page);
	for (let k = 0; k <= stop; k++) await press();
	await expect.poll(() => where(page)).toMatchObject({ index: index - 1 });
	expect((await where(page)).stop, 'the last picture of the step before').toBe((await where(page)).stops - 1);
}

/**
 * Gives Next, Previous or Replay in the middle of a move. Tells what was on screen just before and just
 * after, and the step and picture to which the command leads.
 */
export const command = (page: Page, name: 'next' | 'previous' | 'replay') =>
	page.evaluate((name) => {
		const { director } = window.hwc;
		const { machine } = director;
		const seen = () => [
			director.pose.dist,
			...director.pose.quat.toArray(),
			...director.pose.focus.toArray()
		];
		const { index, stop } = machine.state;
		const last = machine.step!.stops.length - 1;
		const to = {
			next: stop < last ? [index, stop + 1] : [index + 1, 0],
			previous: stop > 0 ? [index, stop - 1] : [index - 1, machine.steps[index - 1]!.stops.length - 1],
			replay: [index, stop]
		}[name] as [number, number];
		if (machine.state.paused) window.hwc.togglePause();
		const before = seen();
		window.hwc[name]();
		return { before, after: seen(), to };
	}, name);

/** A picture of the tour as it is once it has been reached, kept for when it is asked for again. */
export async function pictureAt(
	page: Page,
	[index, stop]: readonly [number, number],
	kept: Map<string, Awaited<ReturnType<typeof picture>>>
) {
	const key = `${index} ${stop}`;
	if (!kept.has(key)) {
		await page.evaluate(([i, s]) => window.hwc.goTo(i!, s), [index, stop]);
		await rest(page);
		kept.set(key, await picture(page));
	}
	return kept.get(key)!;
}

/**
 * Presses the arrow keys one after the other, each going one picture on or back through the whole tour,
 * and tells at which step and picture they must have ended.
 */
export async function hurry(page: Page, keys: readonly ('Left' | 'Right')[]) {
	const pictures = await page.evaluate(() =>
		window.hwc.director.machine.steps.flatMap((s, index) => s.stops.map((_, stop) => ({ index, stop })))
	);
	const { index, stop } = await where(page);
	let at = pictures.findIndex((p) => p.index === index && p.stop === stop);
	for (const key of keys) {
		await page.keyboard.press(`Arrow${key}`, { delay: 60 });
		at = Math.min(pictures.length - 1, Math.max(0, at + (key === 'Right' ? 1 : -1)));
	}
	await expect.poll(() => where(page)).toMatchObject(pictures[at]!);
	return [pictures[at]!.index, pictures[at]!.stop] as const;
}

/** The tour is at its last step, behind which nothing follows. */
export const atEnd = (page: Page) =>
	page.evaluate(() => window.hwc.state.index === window.hwc.director.machine.steps.length - 1);

export const part = (page: Page, name: string) =>
	page.getByRole('button', { name: new RegExp(`Play part .*${plain(name)}`) });

/** Waits for the end of a step and compares everything that is said there. */
export async function says(page: Page, step: Telling[number] | undefined): Promise<void> {
	const { id, cues, names: wanted } = step!;
	await expect.poll(() => current(page)).toBe(id);
	await arrive(page);
	await expect.poll(() => sentences(page), { message: id }).toEqual(lines(cues));
	// The same words reach those who listen.
	await expect(page.locator('[aria-live]').first()).toHaveText(
		new RegExp(`^\\s*${cues.map((cue) => pattern(textOf(cue))).join('\\s+')}\\s*$`)
	);
	const missing = async () => {
		const there = await names(page);
		return wanted.filter((name) => !there.some((written) => isText(name, written)));
	};
	await expect.poll(missing, { message: `${id}: names that are missing` }).toEqual([]);
	const strange = (await names(page)).filter((written) => !wanted.some((name) => isText(name, written)));
	expect(strange, `${id} shows only names of its own`).toEqual([]);
}

/** Plays a part that is on show from its first step to the one behind it, and back again. */
export async function thereAndBack(page: Page, steps: Telling): Promise<void> {
	const pictures: Awaited<ReturnType<typeof picture>>[] = [];
	for (const step of steps) {
		await says(page, step);
		pictures.push(await picture(page));
		if (!(await atEnd(page))) await nextStep(page);
	}
	const back = [...steps.entries()].reverse();
	// Whatever comes next, the way back leads here again.
	if (await atEnd(page).then(async (end) => end && (await current(page)) === back[0]![1].id)) back.shift();
	else await expect.poll(() => current(page)).not.toBe(back[0]![1].id);
	for (const [i, step] of back) {
		await previousStep(page);
		await says(page, step);
		expect(await picture(page), `${step.id} is the same picture`).toEqual(pictures[i]);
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
				machine.state.stop = machine.step!.stops.findIndex((t) => t >= time - 1e-9);
				// A sentence waits until the picture of the step before it is gone.
				machine.state.blendTime = machine.state.blendDuration;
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
		const trouble = await untidy(page);
		if (trouble.length) found[id] = trouble;
	}
	return found;
}

/** With reduced motion a step is a few still pictures, one for each press of Next, and nothing ever travels. */
export async function asStills(page: Page, steps: Telling): Promise<void> {
	for (const { id, cues } of steps) {
		await goTo(page, id);
		// Watches the whole step: at no moment is the tour between two of its pictures.
		await page.evaluate(() => {
			const { director } = window.hwc;
			const step = director.step!;
			const seen = { pictures: new Set<string>(), moved: false, on: true };
			Object.assign(window, { stills: seen });
			const look = () => {
				if (!seen.on || director.step !== step) return;
				const { exhibit, pose, time } = director;
				// Where no drives belong to the step they only fade; where they are is compared below.
				seen.moved ||= (exhibit.moving && !!step.scene) || !step.stops.includes(time);
				if (exhibit.opacity === 1 || !step.scene)
					seen.pictures.add([...exhibit.field.at, pose.dist, ...pose.quat.toArray()].join());
				setTimeout(look, 40);
			};
			look();
		});
		const settled = () => page.waitForFunction(() => window.hwc.state.settled, null, { timeout: 120_000 });
		await settled();
		const { stops } = await where(page);
		for (let k = 1; k < stops; k++) {
			await page.evaluate(() => window.hwc.next());
			await expect.poll(async () => (await where(page)).stop, { message: id }).toBe(k);
			await settled();
		}
		const { seen, moved } = await page.evaluate(() => {
			const { stills } = window as unknown as {
				stills: { pictures: Set<string>; moved: boolean; on: boolean };
			};
			stills.on = false;
			return { seen: stills.pictures.size, moved: stills.moved };
		});
		expect(moved, id).toBe(false);
		// Never more pictures than stops, plus the one before the step.
		expect(seen, id).toBeGreaterThanOrEqual(1);
		expect(seen, id).toBeLessThanOrEqual(stops + 1);
		await expect.poll(() => sentences(page), { message: id }).toEqual(lines(cues));
		await rest(page);
	}
}

/**
 * Leaves the tour while each name of the given steps is on show, one after the other, and tells
 * where the page did not survive it.
 */
export async function leaveAtNames(page: Page, ids: readonly string[]): Promise<string[]> {
	const broken: string[] = [];
	for (const id of ids) {
		await goTo(page, id);
		const marks = await page.evaluate(() => {
			const { marks = [], duration } = window.hwc.director.step!;
			const once = marks.filter((m, i) => marks.findIndex((other) => other.id === m.id) === i);
			return once.map(({ id, from, to }) => ({ id, at: (from + Math.min(to, duration)) / 2 }));
		});
		for (const mark of marks) {
			await goTo(page, id);
			await page.waitForFunction(() => !window.hwc.state.waiting, null, { timeout: 120_000 });
			// Held there, or a short moment could be over before the next frame is drawn.
			await page.evaluate((at) => {
				const { machine } = window.hwc.director;
				machine.state.time = at;
				machine.state.stop = machine.step!.stops.findIndex((t) => t >= at - 1e-9);
				machine.state.blendTime = machine.state.blendDuration;
				if (!machine.state.paused) window.hwc.togglePause();
				else window.hwc.setAutoplay(false);
			}, mark.at);
			await page.waitForFunction((name) => window.hwc.live.marks.some((m) => m.id === name), mark.id, {
				timeout: 30_000
			});
			const { frames } = await stats(page);
			await page.keyboard.press('Escape');
			// A page that broke draws nothing any more.
			await page
				.waitForFunction((from) => window.hwc.stats.frames > from + 2, frames, { timeout: 15_000 })
				.catch(() => null);
			if ((await page.getByRole('heading', { level: 1 }).textContent()) === 'How We Connect') continue;
			broken.push(`${id}: ${mark.id}`);
			await open(page);
		}
	}
	return broken;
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

// ── The menu of free exploration ─────────────────────────────────────────────

/**
 * An entry of the menu: by its name, or by the id of the place it leads to (`{ place: 'ocean' }`), which
 * is the same in every language. It is in the page while the menu is closed, so that what it says can be
 * read; only `go` and `goByKeys` choose it.
 */
export type Destination = string | { readonly place: string };
export const place = (page: Page, to: Destination) => {
	const panel = page.getByTestId('menu-panel');
	return typeof to === 'string'
		? panel.getByRole('button', { name: to, exact: true, includeHidden: true })
		: panel.locator(`[data-place="${to.place}"]`);
};
/** Opens the menu, unless it is open. */
export async function openMenu(page: Page, how: 'click' | 'tap' = 'click'): Promise<void> {
	const panel = page.getByTestId('menu-panel');
	if (await panel.isVisible()) return;
	await page.getByTestId('menu')[how]();
	await expect(panel).toBeVisible();
}
/** Goes to a place as a visitor does: opens the menu and chooses the place in it, which closes it. */
export async function go(page: Page, to: Destination, how: 'click' | 'tap' = 'click'): Promise<void> {
	await openMenu(page, how);
	const entry = place(page, to);
	await entry.scrollIntoViewIfNeeded();
	await entry[how]();
	await expect(page.getByTestId('menu-panel')).toBeHidden();
}
/** The same with the keyboard alone. */
export async function goByKeys(page: Page, to: Destination): Promise<void> {
	await page.getByTestId('menu').focus();
	await page.keyboard.press('Enter');
	await expect(page.getByTestId('menu-panel')).toBeVisible();
	await place(page, to).focus();
	await page.keyboard.press('Enter');
	await expect(page.getByTestId('menu-panel')).toBeHidden();
}

// ── The tables in free exploration ───────────────────────────────────────────

export const tables = (page: Page): Locator => page.getByTestId('tables');
/** A button of the panel itself; a row of the table can have the same name. */
export const choice = (page: Page, name: string) =>
	tables(page).locator('.choice, .tools').getByRole('button', { name, exact: true });
/** The words on a button of the panel, by the last part of their key. */
export const tab = (key: string): string => {
	const text = (en.ui as Record<string, unknown>)[`table.${key}`];
	if (typeof text !== 'string') throw new Error(`no text for table.${key}`);
	return text;
};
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
	await go(page, name);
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
		/** The room that the letters and signs take, without words that are only there for those who listen. */
		const letters = (e: Element): DOMRect => {
			const range = document.createRange();
			const unseen = (one: Element) => {
				const { width, height } = one.getBoundingClientRect();
				// The buttons of the parts are rows of dashes; their titles appear under the pointer.
				return (width < 2 && height < 2) || (one.matches('em') && !seen(one));
			};
			if (![...e.querySelectorAll('*')].some((one) => one.childElementCount === 0 && unseen(one))) {
				range.selectNodeContents(e);
				return range.getBoundingClientRect();
			}
			const boxes = [...e.childNodes]
				.filter((node) => !(node instanceof Element && unseen(node)))
				.map((node) => (range.selectNode(node), range.getBoundingClientRect()))
				.filter(({ width, height }) => width > 0 && height > 0);
			if (!boxes.length) return new DOMRect(0, 0, 0, 0);
			const [left, top] = [Math.min(...boxes.map((b) => b.left)), Math.min(...boxes.map((b) => b.top))];
			const right = Math.max(...boxes.map((b) => b.right));
			return new DOMRect(left, top, right - left, Math.max(...boxes.map((b) => b.bottom)) - top);
		};
		// The table, the views and, in tall windows, their choices can scroll: what lies outside of their frame is not seen.
		const visible = (e: Element, { left, top, right, bottom }: DOMRect): DOMRect => {
			// The numbers of a view only if there is more of them than fits, and they say so.
			const around = e.closest('.rows, .views .lists, .views .choice, .views .numbers[data-more]');
			const frame =
				around && getComputedStyle(around).overflowX !== 'visible' && around.getBoundingClientRect();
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
			...list(
				'.scale .measure span, header .about, .column .about, .column thead:not(.visually-hidden) th:not(:has(.visually-hidden)), .column th p, .column td > span:first-child, .views h2, .views .about, .clock .moment, .figures.on dt, .figures.on dd, .depth.on span:not(:has(span))'
			)
				// Texts that only keep some room free are not seen.
				.filter((e) => getComputedStyle(e).visibility !== 'hidden')
				.map((e): Thing => ({ kind: 'note', text: e.innerText, box: visible(e, letters(e)) })),
			...list('.captions .current .on').map((e): Thing => {
				if (e.scrollWidth > e.clientWidth + 1) out.push(`"${e.innerText}" is cut off`);
				return { kind: 'sentence', text: e.innerText, box: letters(e) };
			}),
			...list('.scene input[type=range]')
				.filter(seen)
				.map((e): Thing => ({
					kind: 'button',
					text: e.getAttribute('aria-label')!,
					box: e.getBoundingClientRect()
				})),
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
	// As the built site writes its texts, with the code of a space that does not break.
	const quote = (s: string) => '`' + s.replace(/[\\`]|\$\{/g, '\\$&').replaceAll('\u00a0', '\\xA0') + '`';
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
	// Each text as it is written in a script, under its key with or without quotes.
	const written = new Map<string, { pair: string; other: string }>();
	for (const [key, text, other] of pairs)
		for (const name of [`"${key}"`, key])
			written.set(`${name}:${quote(text)}`, { pair: key + text, other: `${name}:${quote(other)}` });
	// The catalogs are split over several chunks, so every script is read once from end to end.
	const entry = /(?:"[^"\\\n]+"|[A-Za-z_$][\w$]*):`(?:[^`\\$]|\\[^]|\$(?!\{))*`/g;
	const exchanged = new Set<string>();
	await page.route(/\.js$/, async (route) => {
		const response = await route.fetch();
		const body = (await response.text()).replace(entry, (found) => {
			const known = written.get(found);
			if (!known) return found;
			exchanged.add(known.pair);
			return known.other;
		});
		await route.fulfill({ response, body });
	});
	await open(page);
	expect(pairs.filter(([key, text]) => !exchanged.has(key + text)).map(([key]) => key)).toEqual([]);
	await expect(page.getByTestId('start')).toContainText(accent(en.ui['tour.start']));
	// The button of the languages names the one on show, in its own words and not from the catalog.
	const { word, name } = LOCALES.find((l) => l.code === DEFAULT_LOCALE)!;
	await expect(page.getByTestId('language')).toHaveAccessibleName(new RegExp(`^${word}:\\s*${name}$`));
}

/** Words in view that did not come from a catalog. */
export const foreign = (page: Page) =>
	page.evaluate(() => {
		const out: string[] = [];
		const walker = document.createTreeWalker(document.querySelector('.scene')!, NodeFilter.SHOW_TEXT);
		while (walker.nextNode()) {
			const { textContent: text, parentElement: at } = walker.currentNode as Text;
			if (!at!.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
			// Units such as "km" and dates come from the browser. A large figure is cut out of its sentence.
			// Each language is named in its own words, which no catalog translates.
			if (at!.closest('.scale, .readout, .value, .unit, .moment, .language')) continue;
			if (/[a-z]{3}/i.test(text!) && !/[⟦⟧~]/.test(text!)) out.push(text!.trim());
		}
		return out;
	});

/** Sentences of a part that are missing, or that did not come from a catalog. */
export async function uncatalogued(page: Page, steps: Telling): Promise<Record<string, string[]>> {
	const found: Record<string, string[]> = {};
	for (const { id, cues } of steps) {
		await goTo(page, id);
		await arrive(page);
		await expect.poll(async () => (await sentences(page)).length, { message: id }).toBe(cues.length);
		const plain = (await sentences(page)).filter((line) => !/[⟦⟧~]/.test(line) && /[a-z]{3}/i.test(line));
		const list = [...plain, ...(await foreign(page))];
		if (list.length) found[id] = list;
	}
	return found;
}
