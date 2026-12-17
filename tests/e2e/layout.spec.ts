import { expect, test, type Page } from '@playwright/test';
import { accent } from '../support/pseudo';
import { atEnd, current, finish, open } from './helpers';

/** Interactive things must stay on screen, be big enough to touch and not cover one another. */
async function controls(page: Page) {
	const boxes = await page.evaluate(() =>
		[...document.querySelectorAll<HTMLElement>('.scene button, .scene a')]
			.filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
			// On phones a finger goes through the credit of the map, to what is behind it.
			.filter((e) => getComputedStyle(e).pointerEvents !== 'none')
			.map((e) => {
				const { left, top, right, bottom, width, height } = e.getBoundingClientRect();
				const box = { left, top, right, bottom, width, height };
				return { name: e.getAttribute('aria-label') ?? e.innerText, ...box };
			})
			.filter((box) => box.right > box.left)
	);
	const { width, height } = page.viewportSize()!;
	for (const b of boxes) {
		expect(b.left, `${b.name} left`).toBeGreaterThanOrEqual(0);
		expect(b.right, `${b.name} right`).toBeLessThanOrEqual(width + 0.5);
		expect(b.top, `${b.name} top`).toBeGreaterThanOrEqual(0);
		expect(b.bottom, `${b.name} bottom`).toBeLessThanOrEqual(height + 0.5);
	}
	for (const [i, a] of boxes.entries())
		for (const b of boxes.slice(i + 1)) {
			const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
			const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
			expect(w > 12 && h > 12, `${a.name} covers ${b.name}`).toBe(false);
		}
	return boxes;
}

const SIZES = [
	[1920, 1080],
	[1440, 900],
	[1280, 800],
	[768, 1024],
	[390, 844],
	[375, 812],
	[844, 390]
] as const;

for (const [width, height] of SIZES)
	test.describe(`${width}×${height}`, () => {
		test.use({ viewport: { width, height }, hasTouch: width < 1000 });
		test('controls fit and text stays on the page', async ({ page }) => {
			// Every step of every part, as many as there are in this build.
			test.setTimeout(2_400_000);
			await open(page);
			await controls(page);
			const steps = await page.evaluate(() => window.hwc.director.machine.steps.map((s) => s.id));
			await page.evaluate(() => window.hwc.start());
			for (const id of steps) {
				expect(await current(page)).toBe(id);
				await finish(page);
				for (const b of await controls(page))
					if (width < 1000) expect(b.height, `${b.name} in ${id}`).toBeGreaterThanOrEqual(44);
				const overflow = await page.evaluate(() =>
					[
						...document.querySelectorAll<HTMLElement>(
							'.captions p, .readout dd, [data-testid=counter] p:not(.visually-hidden)'
						)
					]
						.filter((e) => e.checkVisibility({ opacityProperty: true }))
						.some((e) => e.getBoundingClientRect().right > innerWidth || e.scrollWidth > e.clientWidth + 1)
				);
				expect(overflow, `text of ${id}`).toBe(false);
				expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), id).toBe(true);
				await page.evaluate(() => window.hwc.next());
			}
			// There was nothing left to go on to.
			expect(await atEnd(page)).toBe(true);
		});
	});

test('leaves room for languages that need more of it', async ({ page }) => {
	await open(page);
	await page.getByTestId('start').click();
	await finish(page);
	const texts = await page.evaluate(() => {
		const walker = document.createTreeWalker(document.querySelector('.scene')!, NodeFilter.SHOW_TEXT);
		const nodes: Text[] = [];
		while (walker.nextNode())
			if (walker.currentNode.textContent!.trim()) nodes.push(walker.currentNode as Text);
		(window as unknown as { nodes: Text[] }).nodes = nodes;
		return nodes.map((n) => n.textContent!);
	});
	await page.evaluate(
		(longer) =>
			(window as unknown as { nodes: Text[] }).nodes.forEach((n, i) => (n.textContent = longer[i]!)),
		texts.map((s) => (/[a-z]{3}/i.test(s) ? accent(s) : s))
	);
	await controls(page);
});
