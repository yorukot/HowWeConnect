import { expect, test } from '@playwright/test';
import { finish, inked, nextStep, open, state, stats, where } from './helpers';

test('draws nothing when nothing changes, and nothing in a hidden tab', async ({ page }) => {
	await open(page);
	await page.getByTestId('start').click();
	await nextStep(page);
	await finish(page);
	await page.waitForTimeout(700);
	const still = await stats(page);
	expect(still.limit).toBe(0);
	await page.waitForTimeout(1500);
	expect((await stats(page)).frames).toBe(still.frames);

	await page.evaluate(() => window.hwc.visit('earth'));
	await expect.poll(async () => (await stats(page)).frames).toBeGreaterThan(still.frames);
	await page.evaluate(() => {
		Object.defineProperty(document, 'hidden', { value: true, configurable: true });
		document.dispatchEvent(new Event('visibilitychange'));
	});
	await page.waitForTimeout(200);
	const hidden = (await stats(page)).frames;
	await page.waitForTimeout(1200);
	expect((await stats(page)).frames).toBe(hidden);
	await page.evaluate(() => {
		Object.defineProperty(document, 'hidden', { value: false, configurable: true });
		document.dispatchEvent(new Event('visibilitychange'));
	});
	await expect.poll(async () => (await stats(page)).frames).toBeGreaterThan(hidden);
});

test('limits the resting globe to 24 frames per second', async ({ page }) => {
	await open(page);
	await expect.poll(async () => (await stats(page)).limit).toBe(24);
	const a = await stats(page);
	await page.waitForTimeout(3000);
	expect((await stats(page)).frames - a.frames).toBeLessThanOrEqual(24 * 3.6);
});

test('recovers the same scene after the graphics context is lost', async ({ page }) => {
	await open(page);
	await page.getByTestId('start').click();
	await nextStep(page);
	await finish(page);
	const before = await inked(page);
	await page.evaluate(() => {
		const gl = document.querySelector('canvas')!.getContext('webgl2')!;
		const ext = gl.getExtension('WEBGL_lose_context')!;
		(window as unknown as { back: () => void }).back = () => ext.restoreContext();
		ext.loseContext();
	});
	await expect.poll(async () => (await state(page)).lost).toBe(true);
	await page.evaluate(() => (window as unknown as { back: () => void }).back());
	await expect.poll(async () => (await state(page)).lost).toBe(false);
	await page.waitForTimeout(2500);
	expect((await state(page)).index).toBe(1);
	expect(Math.abs((await inked(page)) - before)).toBeLessThan(0.02);
});

test('says so when a scene cannot be loaded, and tries again', async ({ page }) => {
	let blocked = true;
	await page.route(/models\/hdd/, (route) => (blocked ? route.abort() : route.continue()));
	await open(page);
	await page.getByTestId('start').click();
	// Into the step of the drive, which cannot be loaded: its index changes only once it is there.
	await nextStep(page, undefined, false);
	const notice = page.getByRole('alert');
	await expect(notice).toBeVisible();
	blocked = false;
	await notice.getByRole('button').click();
	await expect(notice).toBeHidden();
	await finish(page);
	expect(await inked(page)).toBeGreaterThan(0.02);
});

test('does not pile up resources over repeated tours', async ({ page }) => {
	await open(page);
	const totals: { geometries: number; textures: number; programs: number }[] = [];
	for (let round = 0; round < 4; round++) {
		await page.evaluate(() => window.hwc.start());
		for (let i = 0; i < 7; i++) {
			await finish(page);
			if (i < 6) await page.evaluate(() => window.hwc.next());
		}
		const { geometries, textures, programs } = await stats(page);
		totals.push({ geometries, textures, programs });
	}
	expect(totals[3]).toEqual(totals[1]);
});

test.describe('with reduced motion', () => {
	test.use({ contextOptions: { reducedMotion: 'reduce' } });
	test('changes between still pictures', async ({ page }) => {
		await open(page);
		await page.waitForTimeout(800);
		const resting = await stats(page);
		expect(resting.limit).toBe(0);
		await page.getByTestId('start').click();
		await nextStep(page);
		await nextStep(page);
		// Through every picture of the stack; each is there at once, and nothing grows between them.
		const seen = new Set<number>();
		const look = async () => {
			seen.add(Math.round(10 ** (await page.evaluate(() => window.hwc.director.world.drives))));
			return (await state(page)).settled;
		};
		const { stops } = await where(page);
		for (let stop = 0; stop < stops; stop++) {
			if (stop) await page.getByTestId('next').click();
			await expect.poll(async () => (await where(page)).stop).toBe(stop);
			await expect.poll(look, { timeout: 90_000, intervals: [300] }).toBe(true);
		}
		expect([...seen].filter((n) => n > 1).length).toBeLessThanOrEqual(stops);
		expect(seen).toContain(1_000_000_000);
	});
});

test.describe('without scripts', () => {
	test.use({ javaScriptEnabled: false });
	test('tells the story as an article', async ({ page }) => {
		await page.goto('/');
		// Text queries skip <noscript>, so the article is read as a whole.
		const article = page.locator('.plain');
		await expect(article).toBeVisible();
		const text = await article.innerText();
		expect(text).toContain('That’s the estimated amount of data transferred over the Internet in 2026.');
		expect(text).toContain('19,990 km');
		expect(text).toContain('Scientific limitations');
	});
});
