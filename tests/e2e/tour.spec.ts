import { expect, type Page, test } from '@playwright/test';
import { Quaternion, Vector3 } from 'three';
import { en } from '#lib/i18n/locales/en/index.ts';
import facts from '../../src/lib/data/facts.json' with { type: 'json' };
import { DEG, geoToUnit } from '#lib/world/math.ts';
import { FOV_DEG } from '#lib/world/pose.ts';
import { hold } from './chapter';
import {
	atEnd,
	current,
	externalRequests,
	finish,
	go,
	goTo,
	inked,
	lines,
	nextStep,
	open,
	pose,
	rest,
	says,
	sentences,
	state,
	telling,
	UMAMI,
	where
} from './helpers';

test('opens on the Earth with local assets, the project link and the Umami script', async ({
	page,
	baseURL
}) => {
	const errors: string[] = [];
	const external = externalRequests(page, baseURL!);
	page.on('pageerror', (e) => errors.push(e.message));
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	await open(page);
	await expect(page.locator('h1')).toHaveText('How We Connect');
	await expect(page.locator('h1 img')).toHaveAttribute('src', /favicon\.svg$/);
	const repo = page.getByRole('link', { name: 'GitHub', exact: true });
	await expect(repo).toHaveAttribute('href', 'https://github.com/yorukot/HowWeConnect');
	await expect(repo).toHaveAttribute('target', '_blank');
	await expect(page.locator('script[defer][data-website-id]')).toHaveAttribute(
		'data-website-id',
		'8199269c-37f3-4fe0-8517-ea0e1deb2ec2'
	);
	await expect(page.getByTestId('start')).toBeVisible();
	await page.waitForTimeout(2500);
	expect(await inked(page)).toBeGreaterThan(0.15);
	expect(external).toEqual([UMAMI]);
	expect(errors).toEqual([]);
});

test('plays by itself unless the visitor switches that off, and remembers the choice', async ({ page }) => {
	await open(page, '/?inspect', { autoplay: true });
	await page.getByTestId('start').click();
	const autoplay = page.getByRole('switch', { name: 'Autoplay' });
	await expect(autoplay).toHaveAttribute('aria-checked', 'true');
	expect((await state(page)).autoplay).toBe(true);
	// Without a key pressed, the tour goes on to its next picture.
	await expect
		.poll(
			async () => {
				const { index, stop } = await page.evaluate(() => window.hwc.director.machine.state);
				return index > 0 || stop > 0;
			},
			{ timeout: 60_000 }
		)
		.toBe(true);
	await autoplay.click();
	await expect(autoplay).toHaveAttribute('aria-checked', 'false');
	await page.evaluate(() => window.hwc.exit());
	await page.evaluate(() => window.hwc.resume());
	await expect(autoplay).toHaveAttribute('aria-checked', 'false');
});

test('tells the whole story with the keyboard alone', async ({ page }) => {
	// Every step of every part, as many as there are in this build.
	test.setTimeout(2_400_000);
	await open(page);
	await page.getByTestId('start').focus();
	await page.keyboard.press('Enter');
	await page.locator('canvas').focus();
	const chapters = await page.evaluate(() => [
		...new Set(window.hwc.director.machine.steps.map((s) => (s as unknown as { chapter: string }).chapter))
	]);
	const story = [];
	for (const chapter of chapters) story.push(...(await telling(page, chapter)));
	for (const [i, step] of story.entries()) {
		await says(page, step);
		expect((await state(page)).index).toBe(i);
		expect(await inked(page), `${step.id} is drawn`).toBeGreaterThan(0.004);
		if (step.id === 'second')
			await expect(page.getByTestId('counter')).toContainText('transferred worldwide');
		await page.keyboard.press(i % 2 ? 'Space' : 'ArrowRight');
	}
	// Behind the last step there is nothing more, and the visitor is told what can be done now.
	await finish(page);
	expect(await current(page)).toBe(story.at(-1)!.id);
	expect(await atEnd(page)).toBe(true);
	await expect(page.getByTestId('next')).toHaveCount(0);
	await expect(page.getByRole('button', { name: String(en.ui['ending.again']), exact: true })).toBeVisible();
	await page.getByRole('button', { name: String(en.ui['ending.explore']), exact: true }).click();
	expect((await state(page)).mode).toBe('explore');
});

test('survives impatient navigation and ends where it was sent', async ({ page }) => {
	await open(page);
	await page.getByTestId('start').click();
	await page.locator('canvas').focus();
	const keys = ['Right', 'Right', 'Right', 'Left', 'Right', 'Right', 'Left', 'Left', 'Left', 'Right'];
	for (const key of keys) await page.keyboard.press(`Arrow${key}`, { delay: 5 });
	// Each key goes one picture on or back, through the steps.
	const pictures = await page.evaluate(() =>
		window.hwc.director.machine.steps.flatMap((s, index) => s.stops.map((_, stop) => ({ index, stop })))
	);
	const sent = keys.reduce((at, key) => Math.max(0, at + (key === 'Right' ? 1 : -1)), 0);
	expect(await where(page)).toMatchObject(pictures[sent]!);
	await expect.poll(async () => (await state(page)).settled, { timeout: 60_000 }).toBe(true);
	const { time, goal, cues } = await page.evaluate(() => {
		const { machine, step } = window.hwc.director;
		const t = machine.state.time;
		const on = step!.cues.filter((c) => t >= c.from && (c.to === undefined || t < c.to)).map((c) => c.id);
		return { time: t, goal: machine.goal, cues: on };
	});
	expect(time).toBe(goal);
	// What is said belongs to that picture.
	await expect.poll(() => sentences(page)).toEqual(lines(cues));
});

test('Next and Previous go from picture to picture, and Replay plays the way to one again', async ({
	page
}) => {
	test.slow();
	await open(page);
	const { index, stops, total, before } = await page.evaluate(() => {
		const { steps } = window.hwc.director.machine;
		const index = steps.findIndex((s) => s.id === 'stack');
		return {
			index,
			stops: [...steps[index]!.stops],
			total: steps.length,
			before: { stops: steps[index - 1]!.stops.length, duration: steps[index - 1]!.duration }
		};
	});
	expect(stops.length, 'pictures of the stack').toBeGreaterThan(3);
	const at = async (stop: number) => {
		await expect.poll(() => where(page)).toMatchObject({ index, stop });
		await rest(page);
		expect(await page.evaluate(() => window.hwc.director.machine.state.time)).toBe(stops[stop]);
		const told = `Step ${index + 1} of ${total}, picture ${stop + 1} of ${stops.length}`;
		await expect(page.getByText(told, { exact: true })).toHaveCount(1);
	};
	const next = page.getByTestId('next');
	const previous = page.getByRole('button', { name: 'Previous' });
	await page.evaluate((i) => window.hwc.goTo(i), index);
	await at(0);
	await next.click();
	await at(1);
	// Whoever doesn't wait leaves out the rest of the way.
	await next.click();
	await next.click();
	await at(3);
	await previous.click();
	await at(2);
	await page.getByRole('button', { name: String(en.ui['tour.replayStep']), exact: true }).click();
	await expect.poll(async () => (await state(page)).settled).toBe(false);
	await at(2);
	// From the first picture of a step, Previous goes to the last one of the step before.
	await page.evaluate((i) => window.hwc.goTo(i, 0), index);
	await at(0);
	await previous.click();
	await expect.poll(() => where(page)).toMatchObject({ index: index - 1, stop: before.stops - 1 });
	await rest(page);
	expect(await page.evaluate(() => window.hwc.director.machine.state.time)).toBe(before.duration);
});

/**
 * Where the Moon stands: on the line from the Earth that is square to the north and to a point in the
 * South China Sea, as in `world/layout.ts`. That file cannot be loaded here. Should the Moon move, the
 * picture of "Earth and Moon" below finds no Moon at this place.
 */
const MOON = new Vector3()
	.crossVectors(new Vector3(0, 1, 0), geoToUnit(9, 117))
	.normalize()
	.multiplyScalar(facts.measurements['moon.distance'].value);

/** Share of a small square around the place of the Moon on screen that is not plain paper. */
async function atTheMoon(page: Page): Promise<number> {
	const { focus, quat, dist, shiftX, shiftY, lens } = await page.evaluate(() => {
		const { focus: f, quat: q, dist, shiftX, shiftY, lens = 1 } = window.hwc.director.pose;
		return { focus: f.toArray(), quat: q.toArray(), dist, shiftX, shiftY, lens };
	});
	// As the camera of the page projects it.
	const turn = new Quaternion(...quat);
	const axis = (x: number, y: number, z: number) => new Vector3(x, y, z).applyQuaternion(turn);
	const eye = new Vector3(...focus).addScaledVector(axis(0, 0, 1), dist * lens);
	const r = MOON.clone().sub(eye);
	const depth = -r.dot(axis(0, 0, 1));
	const { width, height } = page.viewportSize()!;
	const f = (height / 2 / Math.tan((FOV_DEG / 2) * DEG)) * lens;
	const x = width * (0.5 + shiftX) + (r.dot(axis(1, 0, 0)) / depth) * f;
	const y = height * (0.5 - shiftY) - (r.dot(axis(0, 1, 0)) / depth) * f;
	expect(
		depth > 0 && x > 10 && x < width - 10 && y > 10 && y < height - 10,
		'its place is in the window'
	).toBe(true);
	const png = await page.screenshot({ clip: { x: x - 8, y: y - 8, width: 16, height: 16 } });
	return page.evaluate(async (data) => {
		const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
		const context = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
		context.drawImage(image, 0, 0);
		const { data: px } = context.getImageData(0, 0, image.width, image.height);
		let n = 0;
		for (let i = 0; i < px.length; i += 4)
			if (Math.abs(px[i]! - 246) + Math.abs(px[i + 1]! - 245) + Math.abs(px[i + 2]! - 241) > 18) n++;
		return n / (px.length / 4);
	}, png.toString('base64'));
}

test.describe('in a wide window', () => {
	test.use({ viewport: { width: 1440, height: 900 } });
	test('the stack grows from one zettabyte to a year, without the Moon beside it', async ({ page }) => {
		const figures = page.locator('.readout.on dd');
		const note = (key: 'note.zettabyte' | 'note.moon') =>
			page.locator('.notes .note').filter({ has: page.getByText(String(en.ui[key]), { exact: true }) });
		const strength = (key: Parameters<typeof note>[0]) =>
			note(key).evaluate((e) => Number((e as HTMLElement).style.opacity));
		await open(page);
		await goTo(page, 'multiply');
		await hold(page, 1);
		await expect(figures).toHaveText(['1,000,000,000', '19,990 km']);
		expect(await strength('note.zettabyte'), 'nothing to compare with yet').toBe(0);

		// `hold` paused the tour there.
		await page.evaluate(() => window.hwc.togglePause());
		await finish(page);
		await rest(page);
		await expect(figures).toHaveText(['9,200,000,000', '183,908 km']);
		expect((await sentences(page)).join(' ')).toContain('transferred over the Internet in 2026');
		await expect(note('note.zettabyte')).toHaveText(/One zettabyte\s*19,990 km/);
		expect(await strength('note.zettabyte')).toBeGreaterThan(0.9);
		expect(await strength('note.moon')).toBe(0);
		expect(await atTheMoon(page), 'blank paper where the Moon would be').toBe(0);

		// The same look finds the Moon where it is shown.
		await page.getByTestId('exit').click();
		await go(page, String(en.ui['explore.system']));
		await rest(page);
		await expect.poll(() => atTheMoon(page)).toBeGreaterThan(0.1);
		expect(await strength('note.moon')).toBeGreaterThan(0.9);
	});
});

test('hands the camera over, keeps the scene, and returns to it', async ({ page }) => {
	await open(page);
	await page.getByTestId('start').click();
	await nextStep(page);
	await finish(page);
	const composed = await pose(page);
	await page.getByTestId('exit').click();
	expect(await state(page)).toMatchObject({ mode: 'explore', index: 1, subject: 'drive' });
	expect((await pose(page)).dist).toBeCloseTo(composed.dist, 9);
	await page.mouse.move(650, 330);
	await page.mouse.down();
	await page.mouse.move(800, 300, { steps: 6 });
	await page.mouse.up();
	await expect.poll(async () => (await pose(page)).quat[1]).not.toBeCloseTo(composed.quat[1]!, 2);
	expect((await pose(page)).dist).toBeCloseTo(composed.dist, 6);
	await page.getByTestId('resume').click();
	await finish(page);
	const back = await pose(page);
	for (let i = 0; i < 4; i++) expect(Math.abs(back.quat[i]!)).toBeCloseTo(Math.abs(composed.quat[i]!), 4);
	expect(back.dist).toBeCloseTo(composed.dist, 6);
});

test('takes the camera out of a moving scene when the visitor drags', async ({ page }) => {
	await open(page);
	await page.getByTestId('start').click();
	await page.waitForTimeout(600);
	await page.mouse.move(600, 320);
	await page.mouse.down();
	await page.mouse.move(700, 320, { steps: 4 });
	await page.mouse.up();
	expect((await state(page)).mode).toBe('explore');
	await expect(page.getByTestId('resume')).toBeVisible();
});

test('plays by itself, pauses and goes on', async ({ page }) => {
	test.slow();
	await open(page);
	await page.getByTestId('start').click();
	await page.getByRole('switch', { name: 'Autoplay' }).click();
	// A picture moves the clock on by a tenth of a second at most, so a busy machine needs its time.
	await expect.poll(async () => (await state(page)).index, { timeout: 150_000 }).toBe(1);
	await page.getByRole('button', { name: 'Pause' }).click();
	const at = await page.evaluate(() => window.hwc.director.machine.state.time);
	await page.waitForTimeout(1200);
	expect(await page.evaluate(() => window.hwc.director.machine.state.time)).toBe(at);
	await page.getByRole('button', { name: 'Play', exact: true }).click();
	await expect.poll(() => page.evaluate(() => window.hwc.director.machine.state.time)).toBeGreaterThan(at);
});

test('counts by the clock, not by frames', async ({ page }) => {
	await open(page, '/?inspect&step=second');
	// The counter is already visible when the row is complete.
	await page.waitForFunction(() => window.hwc.state.settled);
	await expect(page.getByTestId('counter')).toBeVisible();
	const read = async () =>
		Number((await page.getByTestId('counter').innerText()).match(/([\d,]+)\s*TB/)![1]!.replaceAll(',', ''));
	await expect(page.getByTestId('counter')).toContainText('TB');
	await page.waitForTimeout(1500);
	const [a, ta] = [await read(), Date.now()];
	await page.evaluate(() => {
		Object.defineProperty(document, 'hidden', { value: true, configurable: true });
		document.dispatchEvent(new Event('visibilitychange'));
	});
	await page.waitForTimeout(4000);
	await page.evaluate(() => {
		Object.defineProperty(document, 'hidden', { value: false, configurable: true });
		document.dispatchEvent(new Event('visibilitychange'));
	});
	await page.waitForTimeout(800);
	const [b, tb] = [await read(), Date.now()];
	const rate = (b - a) / ((tb - ta) / 1000);
	expect(rate).toBeGreaterThan(291.73 * 0.75);
	expect(rate).toBeLessThan(291.73 * 1.25);
});
