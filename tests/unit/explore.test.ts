import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { en } from '#lib/i18n/locales/en/index.ts';
import { Director } from '#lib/engine/director.ts';
import { View as Screen } from '#lib/engine/view.ts';
import { aboutKey, choicesFor, firstView, namesOf, TOPICS, type View, viewOfId } from '#lib/tour/explore.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { SEQUENCE } from '#lib/tour/sequence.ts';
import { TRAVEL } from '#lib/tour/travel.ts';
import { roomBesideLists } from '#lib/tour/travel-explore.ts';
import type { Triple } from '#lib/travel/path.ts';
import { inQuarter } from '#lib/travel/place.ts';
import { cameraPosition } from '#lib/world/pose.ts';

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
		for (const view of VIEWS)
			for (const { id, values } of view.choices ?? [])
				for (const value of values) {
					expect(en.ui).toHaveProperty([`choice.${id}.${value}`]);
					expect(en.ui).toHaveProperty([aboutKey(view, { [id]: value })]);
				}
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
	it('keeps the physical picture only as long as there is one', () => {
		const d = new Director(1440, 900);
		const names = () => {
			settle(d);
			return d.marks.map((m) => m.id);
		};
		d.open('networks');
		expect(names()).toContain('net-cloud');
		d.choose('logical', 0);
		// On the map there is only the provider, and in the building only equipment.
		expect(names()).toEqual(['net-you']);
		expect(d.layers.interconnect.presence).toBe(0);
		d.open('exchange-point');
		expect(d.choices).toEqual({ logical: 0 });
		expect(names()).toEqual(['switch']);
		expect(d.layers.interconnect).toMatchObject({ room: 1, networks: 0, lifted: 0, others: 0 });
		// A direct connection is shown as a diagram only, and after it every view is one again.
		d.open('peering');
		expect(d.choices).toEqual({});
		expect(names()).toContain('peering');
		d.open('exchange-point');
		expect(d.choices).toEqual({ logical: 1 });
		expect(names()).toContain('exchange-point');
	});
	it('forgets the topic when another place or the tour is chosen', () => {
		const d = new Director(1440, 900);
		d.open('metro');
		// The Earth is the home of free exploration, a view of no topic.
		d.visit('earth');
		expect([d.topic, d.view?.id]).toEqual([null, 'earth']);
		d.open('metro');
		d.machine.start();
		d.advance(1 / 30);
		expect([d.topic, d.view]).toEqual([null, null]);
	});
});

describe('leaving the part about how data travels', () => {
	/** A step of the tour at a moment of its own time, after the camera has arrived. */
	const during = (id: string, time: number, [width, height] = [1440, 900]) => {
		const d = new Director(width!, height!);
		const index = d.machine.steps.findIndex((s) => s.id === id);
		d.machine.go(index);
		// On the way to the picture that comes at that moment.
		d.machine.state.stop = d.machine.steps[index]!.stops.findIndex((s) => s >= time);
		d.machine.state.time = time;
		d.machine.state.blendTime = d.machine.state.blendDuration;
		d.advance(0);
		return d;
	};
	it('knows the view that shows the same thing', () => {
		for (const step of TRAVEL)
			for (let t = 0; t <= step.duration; t += 0.1) {
				const id = step.view(t);
				if (id) expect(viewOfId(id)?.topic.id, `${step.id} at ${t.toFixed(1)}`).toBe('travel');
			}
		const shown = (id: string, t: number) => TRAVEL.find((s) => s.id === id)!.view(t);
		expect(shown('connect', 1)).toBeUndefined();
		expect(shown('local', 6)).toBe('router');
		expect(shown('cellular', 9)).toBe('station');
		expect(shown('provider', 3.2)).toBe('underground');
		expect(shown('provider', 11)).toBe('exchange');
	});
	it('marks that view, and changes neither the picture nor its names', () => {
		for (const [step, time, view] of [
			['local', 14.8, 'interior'],
			['cellular', 9, 'station'],
			['provider', 11.5, 'exchange']
		] as const) {
			const d = during(step, time);
			const [layers, pose, marks] = [structuredClone(d.layers), structuredClone(d.pose.dist), d.marks];
			expect(marks.length, step).toBeGreaterThan(0);
			d.release();
			for (let i = 0; i < 60; i++) d.advance(1 / 30);
			expect(d.view?.id, step).toBe(view);
			expect(d.topic, step).toBe('travel');
			expect(d.layers, step).toEqual(layers);
			expect(d.pose.dist, step).toBeCloseTo(pose, 6);
			expect(d.marks, step).toEqual(marks);
			expect(d.doors, step).toEqual([]);
			// Chosen from the list it is the view with everything that belongs to it.
			d.open(view);
			settle(d);
			expect(d.marks, step).toEqual(namesOf(d.view!, d.choices));
			expect(d.doors.length + d.marks.length, step).toBeGreaterThan(1);
		}
	});
	it('keeps the names of the tour only as long as its picture', () => {
		const d = during('provider', 11.5);
		d.take();
		expect(d.marks.map((m) => m.id)).toContain('core-router');
		d.choose('open', 0);
		settle(d);
		expect(d.marks).toEqual([]);
	});
	it('moves the picture above the lists of a phone, with its names', () => {
		const d = during('cellular', 9, [390, 844]);
		const screen = Object.assign(new Screen(), { width: 390, height: 844 });
		const spots = () => {
			screen.update(d.pose);
			return d.marks.map(({ at }) => {
				const p = inQuarter(...(at as Triple), new Vector3());
				screen.project(p, p);
				return p.y / 844;
			});
		};
		expect(Math.max(...spots())).toBeGreaterThan(0.6);
		d.release();
		settle(d);
		expect(d.marks.length).toBeGreaterThan(1);
		for (const y of spots()) {
			expect(y).toBeGreaterThan(roomBesideLists(d.frame).top);
			expect(y).toBeLessThan(roomBesideLists(d.frame).bottom);
		}
	});
	it('lets a camera that is on its way arrive first', () => {
		for (const id of ['people', 'pages', 'connect', 'cellular', 'provider', 'internet', 'coast']) {
			const index = SEQUENCE.findIndex((s) => s.id === id);
			const d = during(SEQUENCE[index - 1]!.id, SEQUENCE[index - 1]!.duration);
			d.machine.next();
			for (let i = 0; i < 12; i++) d.advance(1 / 30);
			const { step, time } = d;
			d.release();
			settle(d);
			const { pose } = step!.compose(Math.max(0, time), d.frame);
			expect(d.pose.focus.distanceTo(pose.focus), id).toBeLessThan(1e-3 * pose.dist);
			expect(d.pose.dist / pose.dist, id).toBeCloseTo(1, 4);
		}
	});
});

describe('the parts of the neighbourhood', () => {
	const view = (id: string) => viewOfId(id)!.view;
	const names = (id: string, chosen = {}) => namesOf(view(id), choicesFor(view(id), chosen));
	it('have names where no door leads further, as long as they can be seen', () => {
		expect(names('underground').map((n) => n.id)).toContain('handhole');
		expect(names('underground', { open: 0 })).toEqual([]);
		expect(names('station').map((n) => n.id)).toEqual(['antenna', 'cabinet']);
		expect(names('exchange').map((n) => n.id)).toEqual(['frame', 'line-terminal', 'core-router']);
		for (const { id, doors } of VIEWS) if (doors?.length) expect(names(id), id).toEqual([]);
	});
	it('stand in the free part of the window', () => {
		const [look, p] = [new Screen(), new Vector3()];
		for (const [width, height] of FRAMES) {
			const frame = makeFrame(width, height);
			const room = roomBesideLists(frame);
			Object.assign(look, { width, height });
			for (const id of ['ethernet', 'wifi', 'cellular', 'underground', 'station', 'exchange']) {
				look.update(view(id).compose(frame, 0, choicesFor(view(id), {})).pose);
				for (const { id: part, at } of names(id)) {
					const [x, y, z] = at as Triple;
					look.project(inQuarter(x, y, z, p), p);
					const where = `${part} in ${id}, ${width} × ${height}`;
					expect(p.z, where).toBeGreaterThan(0);
					expect(p.x / width, where).toBeGreaterThan(room.left - 0.02);
					expect(p.x / width, where).toBeLessThan(room.right + 0.02);
					expect(p.y / height, where).toBeGreaterThan(room.top - 0.02);
					expect(p.y / height, where).toBeLessThan(room.bottom + 0.02);
				}
			}
		}
	});
	it('behind the walls have no name while the house is closed', () => {
		const d = new Director(1440, 900);
		d.open('interior');
		settle(d);
		const leads = () => d.doors.map(({ to }) => to);
		expect(leads()).toEqual(['router', 'terminal']);
		d.choose('open', 0);
		settle(d);
		expect(leads()).toEqual([]);
		d.choose('open', 1);
		settle(d);
		expect(leads()).toEqual(['router', 'terminal']);
	});
	it('are looked at from another place for each way to connect', () => {
		const frame = makeFrame(1440, 900);
		const poses = ['ethernet', 'wifi', 'cellular'].map((id) => view(id).compose(frame, 0, {}).pose);
		for (const [i, a] of poses.entries())
			for (const b of poses.slice(i + 1))
				expect(cameraPosition(a, new Vector3()).distanceTo(cameraPosition(b, new Vector3()))).toBeGreaterThan(
					1
				);
	});
});
