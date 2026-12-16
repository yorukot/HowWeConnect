import { expect, test } from '@playwright/test';
import { finish, inked, open, pose, state } from './helpers';

const LINES = [
	['In 2026, global Internet traffic is estimated to reach', '9.2 zettabytes.'],
	['But how much is a single zettabyte?'],
	['Stacked together, they would reach nearly 20,000 kilometers into space.'],
	['Laid end to end, they would stretch past the Moon.', 'And that’s just one zettabyte.'],
	['Now multiply that by 9.2.', 'That’s the estimated amount of data transferred over the Internet in 2026.'],
	['Nearly 292 terabytes.', 'Every single second.']
];
const said = (text: string) => text.replace(/\s+/g, ' ').trim();

test('opens on the Earth, offline from everyone else and without errors', async ({ page }) => {
	const errors: string[] = [];
	const hosts = new Set<string>();
	page.on('pageerror', (e) => errors.push(e.message));
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('request', (r) => /^https?:/.test(r.url()) && hosts.add(new URL(r.url()).host));
	await open(page);
	await expect(page.locator('h1')).toHaveText('How We Connect');
	await expect(page.getByTestId('start')).toBeVisible();
	await page.waitForTimeout(2500);
	expect(await inked(page)).toBeGreaterThan(0.15);
	expect([...hosts]).toEqual(['localhost:5318']);
	expect(errors).toEqual([]);
});

test('tells the whole story with the keyboard alone', async ({ page }) => {
	await open(page);
	await page.getByTestId('start').focus();
	await page.keyboard.press('Enter');
	await page.locator('canvas').focus();
	for (const [i, lines] of LINES.entries()) {
		await expect.poll(async () => (await state(page)).index).toBe(i);
		await finish(page);
		for (const line of lines)
			await expect
				.poll(async () => said(await page.locator('.captions').innerText()), { message: line })
				.toContain(line);
		expect(await inked(page), `step ${i} is drawn`).toBeGreaterThan(0.004);
		await page.keyboard.press(i % 2 ? 'Space' : 'ArrowRight');
	}
	await finish(page);
	await expect(page.getByText('Continue exploring')).toBeVisible();
	await expect(page.getByText('Replay Tour')).toBeVisible();
	await expect(page.getByText('of data have been transferred worldwide.', { exact: true })).toBeVisible();
	await page.getByText('Continue exploring').click();
	expect((await state(page)).mode).toBe('explore');
});

test('survives impatient navigation and ends where it was sent', async ({ page }) => {
	await open(page);
	await page.getByTestId('start').click();
	await page.locator('canvas').focus();
	for (const key of ['Right', 'Right', 'Right', 'Left', 'Right', 'Right', 'Left', 'Left', 'Left', 'Right'])
		await page.keyboard.press(`Arrow${key}`, { delay: 5 });
	expect((await state(page)).index).toBe(2);
	await finish(page);
	await expect
		.poll(async () => said(await page.locator('.captions').innerText()))
		.toContain('nearly 20,000 kilometers');
	await expect(page.locator('.readout').getByText('1,000,000,000')).toBeVisible();
	await expect(page.getByText('19,990 km')).toBeVisible();
});

test('hands the camera over, keeps the scene, and returns to it', async ({ page }) => {
	await open(page);
	await page.getByTestId('start').click();
	await page.getByTestId('next').click();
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
	await open(page);
	await page.getByTestId('start').click();
	await page.getByRole('switch', { name: 'Autoplay' }).click();
	await expect.poll(async () => (await state(page)).index).toBe(1);
	await page.getByRole('button', { name: 'Pause' }).click();
	const at = await page.evaluate(() => window.hwc.director.machine.state.time);
	await page.waitForTimeout(1200);
	expect(await page.evaluate(() => window.hwc.director.machine.state.time)).toBe(at);
	await page.getByRole('button', { name: 'Play', exact: true }).click();
	await expect.poll(() => page.evaluate(() => window.hwc.director.machine.state.time)).toBeGreaterThan(at);
});

test('counts by the clock, not by frames', async ({ page }) => {
	await open(page, '/?inspect&step=second');
	const read = async () =>
		Number((await page.getByTestId('counter').innerText()).match(/([\d,]+)\s*GB/)![1]!.replaceAll(',', ''));
	await expect(page.getByTestId('counter')).toContainText('GB');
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
	expect(rate).toBeGreaterThan(291_730 * 0.75);
	expect(rate).toBeLessThan(291_730 * 1.25);
});
