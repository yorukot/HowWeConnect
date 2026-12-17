import { Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Director } from '#lib/engine/director.ts';
import { en } from '#lib/i18n/locales/en/index.ts';
import { EARTH_RADIUS, HDD_COUNT, HDD_YEAR } from '#lib/physics/facts.ts';
import { TOPICS } from '#lib/tour/explore.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { TourMachine } from '#lib/tour/machine.ts';
import { COUNTER_AT, SEQUENCE } from '#lib/tour/sequence.ts';
import { CHANGES } from '#lib/tour/remote-poses.ts';
import { cameraPosition, clonePose, type Pose } from '#lib/world/pose.ts';
import type { World } from '#lib/world/state.ts';

const steps = [
	{ id: 'a', enter: 1, duration: 2, hold: 1, stops: [2] },
	{ id: 'b', enter: 1, duration: 4, hold: 1, stops: [1.5, 3, 4] },
	{ id: 'c', enter: 1, duration: 1, hold: 0, stops: [1] }
];
const run = (it: { advance(dt: number): void }, seconds: number, dt = 1 / 30) => {
	for (let t = 0; t < seconds; t += dt) it.advance(dt);
};
/** The machine at a stop of a step, as the visitor finds it after waiting there. */
const at = (index: number, stop: number) => {
	const m = new TourMachine(steps);
	m.start();
	run(m, 30);
	while (m.state.index < index || m.state.stop < stop) {
		m.next();
		run(m, 30);
	}
	return m;
};

describe('tour machine', () => {
	it('starts at the first step and waits at its picture', () => {
		const m = new TourMachine(steps);
		expect(m.state.mode).toBe('explore');
		m.start();
		run(m, 30);
		expect(m.state).toMatchObject({ mode: 'tour', index: 0, stop: 0, time: 2 });
		expect(m.animating).toBe(false);
	});
	it('waits at every finished picture, and Next goes on to the next one', () => {
		const m = at(0, 0);
		const seen: [number, number, number][] = [];
		for (let i = 0; i < 4; i++) {
			m.next();
			expect(m.animating).toBe(true);
			run(m, 30);
			expect(m.animating).toBe(false);
			seen.push([m.state.index, m.state.stop, m.state.time]);
		}
		expect(seen).toEqual([
			[1, 0, 1.5],
			[1, 1, 3],
			[1, 2, 4],
			[2, 0, 1]
		]);
	});
	it('sets off gently from a picture within a step and comes to rest at the next', () => {
		const m = at(1, 0);
		m.next();
		const speeds: number[] = [];
		let before = m.state.time;
		for (let i = 0; i < 90; i++) {
			m.advance(1 / 30);
			speeds.push((m.state.time - before) * 30);
			before = m.state.time;
		}
		expect(speeds[0]).toBeLessThan(0.2);
		expect(Math.max(...speeds)).toBeCloseTo(1, 6);
		const last = speeds.filter((v) => v > 0).at(-1)!;
		expect(last).toBeLessThan(0.3);
		expect(m.state.time).toBe(3);
	});
	it('leaves out the rest of the way when Next is pressed on the way', () => {
		const m = at(1, 0);
		m.next();
		run(m, 0.5);
		expect(m.state.time).toBeLessThan(3);
		m.next();
		expect(m.state).toMatchObject({ index: 1, stop: 2, time: 3, blendTime: 0 });
		run(m, 30);
		expect(m.state.time).toBe(4);
	});
	it('goes back one finished picture at a time, into the step before', () => {
		const m = at(1, 2);
		const seen: [number, number, number, boolean][] = [];
		for (let i = 0; i < 4; i++) {
			m.previous();
			seen.push([m.state.index, m.state.stop, m.state.time, m.state.returned]);
			run(m, 3);
		}
		expect(seen).toEqual([
			[1, 1, 3, true],
			[1, 0, 1.5, true],
			[0, 0, 2, true],
			[0, 0, 2, true]
		]);
	});
	it('stays within its ends however fast it is driven', () => {
		const m = new TourMachine(steps);
		m.start();
		for (let i = 0; i < 20; i++) m.next();
		expect([m.state.index, m.state.stop]).toEqual([2, 0]);
		for (let i = 0; i < 20; i++) m.previous();
		expect([m.state.index, m.state.stop]).toEqual([0, 0]);
	});
	it('pauses, continues and plays the way to a picture again', () => {
		const m = at(1, 0);
		m.next();
		run(m, 0.6);
		m.togglePause();
		const was = m.state.time;
		run(m, 5);
		expect(m.state.time).toBe(was);
		m.togglePause();
		run(m, 30);
		expect(m.state.time).toBe(3);
		// Back to the picture before, as Previous goes, and from there along the same way again.
		m.replay();
		expect(m.state).toMatchObject({ index: 1, stop: 0, time: 1.5, returned: true });
		run(m, 2.3);
		expect(m.state).toMatchObject({ stop: 1, returned: false });
		run(m, 30);
		expect(m.state).toMatchObject({ index: 1, stop: 1, time: 3 });
		// At the first picture of a step the whole way into it is played again.
		m.previous();
		run(m, 3);
		m.replay();
		expect(m.state).toMatchObject({ index: 1, stop: 0, time: 0, paused: false });
	});
	it('lets no sentence speak before its picture has come', () => {
		const m = new TourMachine(steps);
		m.start();
		expect(m.arriving).toBe(false);
		run(m, 30);
		m.next();
		expect(m.arriving, 'goes on from where the last one rests').toBe(false);
		run(m, 0.2);
		m.previous();
		run(m, 30);
		m.next();
		run(m, 0.2);
		m.next();
		m.next();
		m.next();
		expect(m.state.index).toBe(2);
		expect(m.arriving, 'the last one was cut short').toBe(true);
		run(m, 1.3);
		expect(m.arriving).toBe(false);
		for (const go of [() => m.previous(), () => (m.exit(), m.resume())]) {
			run(m, 30);
			go();
			expect(m.arriving).toBe(true);
			run(m, 1.3);
			expect(m.arriving).toBe(false);
		}
	});
	it('plays by itself without waiting at the pictures, to the end, then stops', () => {
		const m = new TourMachine(steps);
		m.start();
		m.setAutoplay(true);
		run(m, 3.2);
		expect(m.state.index).toBe(1);
		run(m, 2);
		expect(m.state).toMatchObject({ index: 1, stop: 1 });
		expect(m.state.time).toBeGreaterThan(1.9);
		run(m, 20);
		expect(m.state).toMatchObject({ index: 2, autoplay: false, finished: true });
	});
	it('plays by itself from the start when that is wished, and keeps the wish while the visitor explores', () => {
		const m = new TourMachine(steps);
		m.wantsAutoplay = true;
		expect(m.state.autoplay).toBe(false);
		m.start();
		expect(m.state.autoplay).toBe(true);
		run(m, 3.2);
		expect(m.state.index).toBe(1);
		m.exit();
		expect(m.state.autoplay).toBe(false);
		m.resume();
		expect(m.state.autoplay).toBe(true);
		// Switched off, it stays off when the visitor leaves and comes back, and when they go to a part.
		m.setAutoplay(false);
		m.exit();
		m.resume();
		expect(m.state.autoplay).toBe(false);
		m.exit();
		m.go(2);
		expect(m.state.autoplay).toBe(false);
		// The end stops the playing; starting again plays once more.
		m.setAutoplay(true);
		run(m, 20);
		expect(m.state).toMatchObject({ index: 2, autoplay: false, finished: true });
		m.start();
		expect(m.state.autoplay).toBe(true);
	});
	it('lingers at a picture that the visitor went back to, then plays on by itself', () => {
		const m = new TourMachine(steps);
		m.start();
		m.setAutoplay(true);
		run(m, 6.6);
		expect(m.state).toMatchObject({ index: 1, stop: 2 });
		m.previous();
		run(m, 4.5);
		expect(m.state).toMatchObject({ index: 1, stop: 1, time: 3 });
		run(m, 1);
		expect(m.state.time).toBeGreaterThan(3);
	});
	it('shows only finished pictures without motion, and lets them be read', () => {
		const m = new TourMachine(steps);
		m.setStill(true);
		m.reading = (index, stop) => (index === 1 && stop === 1 ? 7 : 0);
		m.start();
		expect(m.state).toMatchObject({ index: 0, stop: 0, time: 2 });
		m.next();
		expect(m.state).toMatchObject({ index: 1, stop: 0, time: 1.5 });
		m.next();
		expect(m.state).toMatchObject({ index: 1, stop: 1, time: 3 });
		expect(m.blend).toBeLessThan(1);
		run(m, 0.1);
		expect(m.blend).toBe(1);
		m.setAutoplay(true);
		run(m, 6.5);
		expect(m.state.stop, 'a picture with more to read stays longer').toBe(1);
		run(m, 1);
		expect(m.state.stop).toBe(2);
		run(m, 3.2);
		expect(m.state).toMatchObject({ index: 2, stop: 0, time: 1 });
	});
	it('keeps its place when left, and comes back to it', () => {
		const m = at(1, 0);
		m.next();
		run(m, 0.8);
		const time = m.state.time;
		m.exit();
		run(m, 5);
		expect(m.state).toMatchObject({ mode: 'explore', index: 1, stop: 1, time });
		const handover = vi.fn();
		m.onHandover = handover;
		m.resume();
		expect(m.state).toMatchObject({ mode: 'tour', index: 1, stop: 1, time });
		expect(handover).toHaveBeenCalledOnce();
	});
});

describe('sequence', () => {
	const frames = [makeFrame(1440, 900), makeFrame(390, 844), makeFrame(844, 390), makeFrame(768, 1024)];

	it('refers only to texts and panel sections that exist', () => {
		const anchors = new Set(
			en.info.flatMap((s) => [s.id, ...s.blocks.flatMap((b) => ('h' in b && b.id ? [b.id] : []))])
		);
		for (const step of SEQUENCE) {
			expect(anchors, step.id).toContain(step.topic);
			for (const cue of step.cues) expect(en.narrative.cues, cue.id).toHaveProperty([cue.id]);
		}
	});
	it('shows every text before the step ends, with motion and without', () => {
		const shown = new Set<string>();
		for (const step of SEQUENCE)
			for (const cue of step.cues) {
				expect(cue.from, cue.id).toBeLessThan(step.duration);
				// What goes on from the step before has been in a still of that one.
				if (cue.id !== 'stack.count' && !shown.has(cue.id)) {
					const seen = step.stops.some((t) => t >= cue.from && (cue.to === undefined || t < cue.to));
					expect(seen, `${cue.id} in a still`).toBe(true);
					shown.add(cue.id);
				}
			}
		expect(COUNTER_AT).toBeLessThan(SEQUENCE.find((s) => s.id === 'second')!.duration);
	});
	it('counts exactly one zettabyte, and then those of a year', () => {
		const end = (id: string) => {
			const step = SEQUENCE.find((s) => s.id === id)!;
			return step.compose(step.duration, frames[0]!).world;
		};
		expect(10 ** end('stack').drives).toBeCloseTo(HDD_COUNT, -2);
		expect(10 ** end('multiply').drives).toBeCloseTo(HDD_YEAR, -2);
		expect(HDD_YEAR).toBe(9.2e9);
	});
	it('leaves no drive behind, which would be a dot beside the globe in later parts', () => {
		const left: string[] = [];
		const look = (name: string, { drivesOpacity }: World) => {
			if (drivesOpacity > 0) left.push(name);
		};
		for (const step of SEQUENCE)
			if (['travel', 'ocean', 'remote', 'space'].includes(step.chapter))
				for (let t = 0; t <= step.duration; t += 0.5)
					look(`${step.id} at ${t} s`, step.compose(t, frames[0]!).world);
		for (const { id, groups } of Object.values(TOPICS))
			for (const view of groups.flatMap((g) => g.views)) {
				const choices = Object.fromEntries((view.choices ?? []).map((c) => [c.id, c.initial]));
				look(`${id}: ${view.id}`, view.compose(frames[0]!, 0, choices).world);
			}
		expect(left).toEqual([]);
	});
	it('never lets a count run backwards', () => {
		for (const [id, key] of [
			['stack', 'drives'],
			['multiply', 'drives'],
			['second', 'blocks']
		] as const) {
			const step = SEQUENCE.find((s) => s.id === id)!;
			let last = -Infinity;
			for (let t = 0; t <= step.duration; t += 0.05) {
				const now = step.compose(t, frames[0]!).world[key];
				expect(now).toBeGreaterThanOrEqual(last - 1e-9);
				last = now;
			}
		}
	});
	it('moves the camera smoothly and keeps it out of the ground in every window shape', () => {
		const p = new Vector3();
		// The same camera can be described from the middle of the Earth or from the ground below it.
		const above = ({ focus, dist }: Pose) => (focus.lengthSq() < 1 ? dist - EARTH_RADIUS : dist);
		const zoom = (a: Pose, b: Pose) =>
			Math.min(Math.abs(Math.log(a.dist / b.dist)), Math.abs(Math.log(above(a) / above(b))));
		for (const frame of frames)
			for (const step of SEQUENCE) {
				let before: Pose | null = null;
				for (let t = 0; t <= step.duration; t += 1 / 30) {
					const { pose } = step.compose(t, frame);
					// Only the part about the ocean goes below the sea.
					if (step.chapter !== 'ocean')
						expect(cameraPosition(pose, p).length(), `${step.id} at ${t}`).toBeGreaterThan(EARTH_RADIUS);
					// There one aircraft takes the place of another, which looks the same from the same side.
					const cut = (CHANGES as Record<string, number>)[step.id];
					if (before && !(cut !== undefined && t >= cut && t - 1 / 30 < cut)) {
						expect(zoom(pose, before), `${step.id} zoom at ${t}`).toBeLessThan(0.45);
						expect(pose.quat.angleTo(before.quat), `${step.id} turn at ${t}`).toBeLessThan(0.12);
					}
					before = clonePose(pose);
				}
			}
	});
});

describe('director', () => {
	const jump = (a: Pose, b: Pose) => ({
		zoom: Math.abs(Math.log(a.dist / b.dist)),
		turn: a.quat.angleTo(b.quat),
		shift:
			cameraPosition(a, new Vector3()).distanceTo(cameraPosition(b, new Vector3())) / Math.min(a.dist, b.dist)
	});
	const settle = (d: Director, seconds = 60) => run(d, seconds);

	it('never jumps, whatever interrupts whatever', () => {
		const d = new Director(1440, 900);
		const actions = [
			() => d.machine.start(),
			() => d.machine.next(),
			() => d.machine.next(),
			() => d.machine.previous(),
			() => d.release(),
			() => d.machine.resume(),
			() => d.machine.next(),
			() => d.visit('drive'),
			() => d.visit('system'),
			() => d.machine.resume(),
			() => d.machine.next(),
			() => d.machine.replay(),
			() => d.take(),
			() => d.visit('earth')
		];
		let n = 0;
		for (const act of actions) {
			run(d, 0.35 + ((n++ * 0.37) % 1.4));
			const before = clonePose(d.pose);
			const world = { ...d.world };
			act();
			d.advance(1 / 60);
			const j = jump(before, d.pose);
			expect(j.zoom, `action ${n}`).toBeLessThan(0.1);
			expect(j.turn, `action ${n}`).toBeLessThan(0.05);
			expect(Math.abs(d.world.drivesOpacity - world.drivesOpacity), `action ${n}`).toBeLessThan(0.05);
		}
	});
	it('keeps the camera and the scene when the tour is left', () => {
		const d = new Director(1440, 900);
		d.machine.start();
		d.machine.next();
		d.machine.next();
		run(d, 14);
		const pose = clonePose(d.pose);
		const world = { ...d.world };
		d.release();
		run(d, 3);
		expect(jump(pose, d.pose)).toEqual({ zoom: 0, turn: expect.closeTo(0, 6), shift: expect.closeTo(0, 6) });
		expect(d.world).toEqual(world);
	});
	it('returns to the exact composition after free exploration', () => {
		const d = new Director(1440, 900);
		d.machine.start();
		d.machine.next();
		settle(d);
		const composed = clonePose(d.pose);
		d.take();
		d.controls.drag(400, -120, 0.016, d.pose);
		d.controls.zoom(0.8);
		settle(d, 5);
		expect(jump(composed, d.pose).turn).toBeGreaterThan(0.2);
		d.machine.resume();
		settle(d);
		expect(jump(composed, d.pose).zoom).toBeCloseTo(0, 6);
		expect(jump(composed, d.pose).turn).toBeCloseTo(0, 5);
	});
	it('arrives at the same view forwards and backwards', () => {
		const view = (path: (d: Director) => void) => {
			const d = new Director(1440, 900);
			d.machine.start();
			path(d);
			settle(d);
			return clonePose(d.pose);
		};
		const forward = view((d) => (d.machine.next(), d.machine.next()));
		const back = view(
			(d) => (d.machine.next(), d.machine.next(), d.machine.next(), settle(d, 4), d.machine.previous())
		);
		const j = jump(forward, back);
		expect(j.zoom).toBeCloseTo(0, 6);
		expect(j.turn).toBeCloseTo(0, 5);
		expect(j.shift).toBeCloseTo(0, 4);
	});
	it('leaves the globe where the visitor turned it', () => {
		const d = new Director(1440, 900);
		const start = clonePose(d.pose);
		run(d, 5);
		expect(start.quat.angleTo(d.pose.quat)).toBeGreaterThan(0.05);
		d.take();
		const held = clonePose(d.pose);
		run(d, 10);
		expect(held.quat.angleTo(d.pose.quat)).toBeLessThan(1e-6);
	});
	it('shows stops instead of travelling when motion is reduced', () => {
		const d = new Director(1440, 900);
		const cut = vi.fn();
		d.onCut = cut;
		d.setReduced(true);
		d.machine.go(SEQUENCE.findIndex((s) => s.id === 'stack'));
		for (const _ of SEQUENCE[2]!.stops.slice(1)) {
			run(d, 1);
			d.machine.next();
		}
		run(d, 1);
		expect(d.step!.id).toBe('stack');
		expect(cut.mock.calls.length).toBeGreaterThan(SEQUENCE[2]!.stops.length - 1);
		expect(10 ** d.world.drives).toBeCloseTo(HDD_COUNT, -2);
		expect(d.demonstrating).toBe(false);
	});
});
