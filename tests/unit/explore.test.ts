import { describe, expect, it } from 'vitest';
import { en } from '#lib/i18n/locales/en/index.ts';
import { Director } from '#lib/engine/director.ts';
import { choicesFor, firstView, TOPICS, type View, viewOfId } from '#lib/tour/explore.ts';
import { makeFrame } from '#lib/tour/frame.ts';

const VIEWS: readonly View[] = Object.values(TOPICS).flatMap((t) => t.groups.flatMap((g) => g.views));
const FRAMES = [
	[1920, 1080],
	[1440, 900],
	[1280, 800],
	[768, 1024],
	[390, 844],
	[844, 390]
] as const;

function settle(d: Director): void {
	for (let i = 0; i < 4000 && d.flying; i++) d.advance(1 / 30);
	expect(d.flying).toBe(false);
}

describe('the views of a topic', () => {
	it('have unique ids, names and a sentence', () => {
		expect(new Set(VIEWS.map((v) => v.id)).size).toBe(VIEWS.length);
		for (const { id } of VIEWS) {
			expect(en.ui, id).toHaveProperty([`view.${id}`]);
			expect(en.ui, id).toHaveProperty([`view.${id}.about`]);
		}
		for (const { choices = [] } of VIEWS)
			for (const { id, values } of choices)
				for (const value of values) expect(en.ui).toHaveProperty([`choice.${id}.${value}`]);
	});
	it('compose a finite picture in every window, for every choice and at every moment', () => {
		for (const [width, height] of FRAMES)
			for (const view of VIEWS) {
				const combinations = (view.choices ?? []).flatMap((c) => c.values.map((v) => ({ [c.id]: v })));
				for (const chosen of [{}, ...combinations])
					for (const share of [0, 0.5, 1]) {
						const { pose } = view.compose(
							makeFrame(width, height),
							share * (view.plays ?? 0),
							choicesFor(view, chosen)
						);
						const numbers = [
							...pose.focus.toArray(),
							...pose.quat.toArray(),
							pose.dist,
							pose.shiftX,
							pose.shiftY
						];
						expect(numbers.every(Number.isFinite), `${view.id} ${width} × ${height}`).toBe(true);
						expect(pose.dist).toBeGreaterThan(0);
					}
			}
	});
	it('name only doors that exist, and never themselves', () => {
		for (const { id, doors = [] } of VIEWS)
			for (const { to } of doors) {
				expect(viewOfId(to), `${id} → ${to}`).toBeDefined();
				expect(to).not.toBe(id);
			}
	});
});

describe('exploring a topic', () => {
	it('opens at its first view and returns through the doors as it was left', () => {
		const d = new Director(1440, 900);
		d.visit('travel');
		settle(d);
		expect(d.view?.id).toBe(firstView('travel').id);
		d.choose('open', 0);
		settle(d);
		d.open('interior', true);
		settle(d);
		expect(d.choices).toEqual({ open: 1 });
		d.controls.nudge(0.4, 0.1);
		settle(d);
		const left = d.pose.quat.clone();
		d.open('router', true);
		settle(d);
		expect(d.deeper).toBe(true);
		expect(d.choices).toEqual({});
		d.back();
		settle(d);
		expect(d.view?.id).toBe('interior');
		expect(d.pose.quat.angleTo(left)).toBeLessThan(1e-3);
		d.back();
		settle(d);
		expect(d.choices).toEqual({ open: 0 });
		expect(d.deeper).toBe(false);
	});
	it('keeps the physical or logical picture from network to network', () => {
		const d = new Director(1440, 900);
		d.open('networks');
		d.choose('logical', 0);
		d.open('peering');
		expect(d.choices).toEqual({ logical: 0 });
		d.open('interior');
		d.open('peering');
		expect(d.choices).toEqual({ logical: 1 });
	});
	it('forgets the topic when another place or the tour is chosen', () => {
		const d = new Director(1440, 900);
		d.open('metro');
		d.visit('earth');
		expect([d.topic, d.view]).toEqual([null, null]);
		d.open('metro');
		d.machine.start();
		d.advance(1 / 30);
		expect([d.topic, d.view]).toEqual([null, null]);
	});
});
