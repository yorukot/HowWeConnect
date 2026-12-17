import { expect, type Page, test } from '@playwright/test';
import { Quaternion, Vector3 } from 'three';
import { current, goTo, idsOf, open, state, stats } from './helpers';

/**
 * Whoever takes the camera in the middle of a step stays with what is in the picture. Close to a
 * ship, a hut or a satellite the camera turns around that thing and not around the Earth.
 */
test.use({ actionTimeout: 90_000 });

/** Nearer than this, in metres, one looks at a thing and not at a map. */
const NEAR = 5000;
interface Seen {
	dist: number;
	focus: number[];
	quat: number[];
}

/** The moment nearest to the middle of a step at which the camera is close to a thing, if there is one. */
const closeBy = (page: Page): Promise<number | null> =>
	page.evaluate((near) => {
		const { frame, step } = window.hwc.director;
		const { duration } = step!;
		const times = Array.from({ length: 19 }, (_, i) => (duration * (i + 1)) / 20).filter((time) => {
			const { dist, focus } = step!.compose(time, frame).pose;
			return dist < near && focus.length() > 1;
		});
		const away = (time: number) => Math.abs(time - duration / 2);
		return times.sort((a, b) => away(a) - away(b))[0] ?? null;
	}, NEAR);

/** Lets the step run on from a moment, until a few pictures of it have been drawn. */
async function runFrom(page: Page, at: number): Promise<void> {
	// Only the pictures after the first one know whether the models of the step are still on their way.
	const { frames } = await stats(page);
	await page.waitForFunction(
		(n) =>
			!window.hwc.state.waiting &&
			window.hwc.stats.frames > n + 2 &&
			window.hwc.director.machine.state.time > 0,
		frames,
		{ timeout: 120_000, polling: 50 }
	);
	const from = await page.evaluate((time) => {
		const { machine } = window.hwc.director;
		machine.state.time = time;
		// The picture that the tour is on its way to at that moment, or it would go back to the one before.
		machine.state.stop = machine.step!.stops.findIndex((t) => t >= time - 1e-9);
		machine.state.blendTime = machine.state.blendDuration;
		return window.hwc.stats.frames;
	}, at);
	await page.waitForFunction((n) => window.hwc.stats.frames > n + 1, from, { timeout: 60_000 });
}

/** A point of the picture with nothing in front of it, as near to the middle as possible. */
const free = (page: Page) =>
	page.evaluate(() => {
		const points = [0.5, 0.4, 0.6, 0.7, 0.3, 0.8].flatMap((y) =>
			[0.5, 0.6, 0.7, 0.4, 0.8].map((x) => ({ x: innerWidth * x, y: innerHeight * y }))
		);
		return points.find(({ x, y }) => document.elementFromPoint(x, y)?.tagName === 'CANVAS')!;
	});

/** The camera as it is now, and where the step had it at the moment when it was left. */
const cameras = (page: Page): Promise<{ now: Seen; then: Seen; subject: string }> =>
	page.evaluate(() => {
		const { director } = window.hwc;
		const told = ({ dist, focus, quat }: typeof director.pose) => ({
			dist,
			focus: focus.toArray() as number[],
			quat: quat.toArray() as number[]
		});
		const { machine, step, frame, controls, pose } = director;
		return {
			now: told(pose),
			then: told(step!.compose(machine.state.time, frame).pose),
			subject: controls.subject
		};
	});

const turnBetween = (a: Seen, b: Seen) =>
	new Quaternion().fromArray(a.quat).angleTo(new Quaternion().fromArray(b.quat));
/** How far the picture leans to one side, as the sine of the angle. 0 is a level horizon. */
const lean = ({ focus, quat }: Seen) =>
	new Vector3(1, 0, 0)
		.applyQuaternion(new Quaternion().fromArray(quat))
		.dot(new Vector3().fromArray(focus).normalize());

for (const [chapter, known] of [
	['remote', ['adrift', 'mountains', 'ice', 'gateway']],
	['space', ['spacecraft']]
] as const)
	test(`the camera stays with the thing it was close to: ${chapter}`, async ({ page }) => {
		test.setTimeout(2_400_000);
		await open(page);
		const tried: string[] = [];
		const found: Record<string, string[]> = {};
		for (const id of await idsOf(page, chapter)) {
			await goTo(page, id);
			const at = await closeBy(page);
			if (at === null) continue;
			tried.push(id);
			const trouble: string[] = [];
			await runFrom(page, at);
			const { x, y } = await free(page);
			await page.mouse.move(x, y);
			await page.mouse.down();
			await page.mouse.move(x + 60, y + 15, { steps: 3 });
			await page.mouse.move(x + 120, y + 30, { steps: 3 });
			await page.mouse.up();
			expect((await state(page)).mode, id).toBe('explore');
			expect(await current(page), id).toBe(id);
			const turned = async () => {
				const { now, then } = await cameras(page);
				return turnBetween(now, then);
			};
			await expect.poll(turned, { message: `${id}: the picture turns` }).toBeGreaterThan(0.03);

			const { now, then, subject } = await cameras(page);
			if (subject === 'earth') trouble.push('it turns around the Earth');
			const away = new Vector3().fromArray(now.focus).distanceTo(new Vector3().fromArray(then.focus));
			if (away > then.dist * 0.05) trouble.push(`it looks ${away.toFixed(1)} m beside the thing`);
			if (Math.abs(now.dist / then.dist - 1) > 0.05)
				trouble.push(`the distance went from ${then.dist.toFixed(1)} to ${now.dist.toFixed(1)} m`);
			// Beside something on the ground the horizon is as level as the step had it.
			if (subject === 'place' && Math.abs(lean(now)) > Math.abs(lean(then)) + 0.005)
				trouble.push(`the horizon leans by ${((Math.asin(lean(now)) * 180) / Math.PI).toFixed(1)}°`);

			await page.mouse.move(x, y);
			await page.mouse.wheel(0, -600);
			await expect
				.poll(async () => (await cameras(page)).now.dist / now.dist, { timeout: 15_000 })
				.toBeLessThan(0.9)
				.catch(async () => {
					const { dist } = (await cameras(page)).now;
					trouble.push(`the wheel brings it from ${now.dist.toFixed(1)} to ${dist.toFixed(1)} m only`);
				});
			if (trouble.length) found[`${id} at ${at.toFixed(1)} s, ${subject}`] = trouble;
		}
		console.log(`${chapter}: the camera was taken in`, tried.join(', '));
		expect(found).toEqual({});
		expect(tried).toEqual(expect.arrayContaining([...known]));
	});
