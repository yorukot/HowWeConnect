import { Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Director } from '#lib/engine/director.ts';
import { en } from '#lib/i18n/locales/en/index.ts';
import { EARTH_RADIUS, HDD_COUNT, MOON_DISTANCE, USB, USB_COUNT } from '#lib/physics/facts.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { TourMachine } from '#lib/tour/machine.ts';
import { COUNTER_AT, SEQUENCE } from '#lib/tour/sequence.ts';
import { cameraPosition, clonePose, type Pose } from '#lib/world/pose.ts';

const steps = [
	{ id: 'a', enter: 1, duration: 2, hold: 1 },
	{ id: 'b', enter: 1, duration: 4, hold: 1 },
	{ id: 'c', enter: 1, duration: 1, hold: 0 }
];
const run = (it: { advance(dt: number): void }, seconds: number, dt = 1 / 30) => {
	for (let t = 0; t < seconds; t += dt) it.advance(dt);
};

describe('tour machine', () => {
	it('starts at the first step and waits at its end', () => {
		const m = new TourMachine(steps);
		expect(m.state.mode).toBe('explore');
		m.start();
		run(m, 30);
		expect(m.state).toMatchObject({ mode: 'tour', index: 0, time: 2 });
		expect(m.animating).toBe(false);
	});
	it('goes forward from the beginning of a step and back to the finished one', () => {
		const m = new TourMachine(steps);
		m.start();
		m.next();
		expect(m.state).toMatchObject({ index: 1, time: 0 });
		m.next();
		m.previous();
		expect(m.state).toMatchObject({ index: 1, time: 4 });
	});
	it('stays within its ends however fast it is driven', () => {
		const m = new TourMachine(steps);
		m.start();
		for (let i = 0; i < 20; i++) m.next();
		expect(m.state.index).toBe(2);
		for (let i = 0; i < 20; i++) m.previous();
		expect(m.state.index).toBe(0);
	});
	it('pauses, continues and replays', () => {
		const m = new TourMachine(steps);
		m.start();
		m.next();
		run(m, 1);
		m.togglePause();
		const at = m.state.time;
		run(m, 5);
		expect(m.state.time).toBe(at);
		m.togglePause();
		run(m, 1);
		expect(m.state.time).toBeGreaterThan(at);
		m.replay();
		expect(m.state).toMatchObject({ index: 1, time: 0, paused: false });
	});
	it('plays by itself to the end, then stops', () => {
		const m = new TourMachine(steps);
		m.start();
		m.setAutoplay(true);
		run(m, 3.2);
		expect(m.state.index).toBe(1);
		run(m, 20);
		expect(m.state).toMatchObject({ index: 2, autoplay: false, finished: true });
	});
	it('keeps its place when left, and comes back to it', () => {
		const m = new TourMachine(steps);
		m.start();
		m.next();
		run(m, 1.5);
		const at = m.state.time;
		m.exit();
		run(m, 5);
		expect(m.state).toMatchObject({ mode: 'explore', index: 1, time: at });
		const handover = vi.fn();
		m.onHandover = handover;
		m.resume();
		expect(m.state).toMatchObject({ mode: 'tour', index: 1, time: at });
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
		for (const step of SEQUENCE)
			for (const cue of step.cues) {
				expect(cue.from, cue.id).toBeLessThan(step.duration);
				if (cue.id !== 'stack.count') {
					const seen = step.stills.some((t) => t >= cue.from && (cue.to === undefined || t < cue.to));
					expect(seen, `${cue.id} in a still`).toBe(true);
				}
			}
		expect(COUNTER_AT).toBeLessThan(SEQUENCE.find((s) => s.id === 'second')!.duration);
	});
	it('counts exactly one zettabyte of each device at the end', () => {
		const end = (id: string) => {
			const step = SEQUENCE.find((s) => s.id === id)!;
			return step.compose(step.duration, frames[0]!).world;
		};
		expect(10 ** end('stack').drives).toBeCloseTo(HDD_COUNT, -2);
		expect(10 ** end('chain').sticks).toBeCloseTo(USB_COUNT, -2);
		expect(end('multiply').chains).toBeCloseTo(9.2, 12);
	});
	it('never lets a count run backwards', () => {
		for (const [id, key] of [
			['stack', 'drives'],
			['chain', 'sticks'],
			['multiply', 'chains'],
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
	it('reaches the Moon while it says so', () => {
		const step = SEQUENCE.find((s) => s.id === 'chain')!;
		const from = step.cues.find((c) => c.id === 'chain.reach')!.from;
		const length = (t: number) => USB.length * 10 ** step.compose(t, frames[0]!).world.sticks;
		expect(length(from + 2)).toBeGreaterThan(MOON_DISTANCE);
	});
	it('moves the camera smoothly and keeps it out of the ground in every window shape', () => {
		const p = new Vector3();
		for (const frame of frames)
			for (const step of SEQUENCE) {
				let before: Pose | null = null;
				for (let t = 0; t <= step.duration; t += 1 / 30) {
					const { pose } = step.compose(t, frame);
					expect(cameraPosition(pose, p).length(), `${step.id} at ${t}`).toBeGreaterThan(EARTH_RADIUS);
					if (before) {
						expect(Math.abs(Math.log(pose.dist / before.dist)), `${step.id} zoom at ${t}`).toBeLessThan(0.45);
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
			expect(Math.abs(d.world.sticksOpacity - world.sticksOpacity), `action ${n}`).toBeLessThan(0.05);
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
	it('shows stills instead of travelling when motion is reduced', () => {
		const d = new Director(1440, 900);
		const cut = vi.fn();
		d.onCut = cut;
		d.setReduced(true);
		d.machine.start();
		d.machine.next();
		d.machine.next();
		run(d, 40);
		expect(cut.mock.calls.length).toBeGreaterThan(SEQUENCE[2]!.stills.length - 1);
		expect(10 ** d.world.drives).toBeCloseTo(HDD_COUNT, -2);
		expect(d.demonstrating).toBe(false);
	});
});
