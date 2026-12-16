import { describe, expect, it } from 'vitest';
import { FRAME_LIMITS, FrameScheduler, type SchedulerHost } from '#lib/engine/scheduler.ts';

/** A display refreshing at `hz`, with timers, driven by hand. */
class FakeHost implements SchedulerHost {
	t = 0;
	isHidden = false;
	#id = 1;
	frames = new Map<number, (now: number) => void>();
	timers = new Map<number, { at: number; cb: () => void }>();
	constructor(readonly hz: number) {}
	now = () => this.t;
	hidden = () => this.isHidden;
	requestFrame = (cb: (now: number) => void) => {
		this.frames.set(this.#id, cb);
		return this.#id++;
	};
	cancelFrame = (id: number) => void this.frames.delete(id);
	setTimer = (cb: () => void, ms: number) => {
		this.timers.set(this.#id, { at: this.t + ms, cb });
		return this.#id++;
	};
	clearTimer = (id: number) => void this.timers.delete(id);
	run(seconds: number) {
		const refreshes = Math.round(seconds * this.hz);
		for (let i = 0; i < refreshes; i++) {
			this.t += 1000 / this.hz;
			for (const [id, timer] of [...this.timers])
				if (timer.at <= this.t) {
					this.timers.delete(id);
					timer.cb();
				}
			if (this.isHidden) continue;
			const due = [...this.frames];
			this.frames.clear();
			for (const [, cb] of due) cb(this.t);
		}
	}
}

describe.each([60, 120, 144, 240])('on a %i Hz display', (hz) => {
	it.each([
		['transition', 60],
		['passive', 24],
		['decorative', 15]
	] as const)('limits the %s lane to %i fps', (lane, fps) => {
		const host = new FakeHost(hz);
		const scheduler = new FrameScheduler(() => {}, host);
		scheduler.setLane(lane, true);
		host.run(10);
		expect(scheduler.frames / 10).toBeLessThanOrEqual(fps + 0.2);
		expect(scheduler.frames / 10).toBeGreaterThan(fps * 0.78);
	});
});

describe('frame scheduler', () => {
	it('uses the lower limits on mobile', () => {
		expect(FRAME_LIMITS.mobile).toEqual({
			interaction: 30,
			transition: 30,
			demo: 30,
			passive: 20,
			decorative: 12
		});
		const host = new FakeHost(120);
		const scheduler = new FrameScheduler(() => {}, host);
		scheduler.device = 'mobile';
		scheduler.setLane('interaction', true);
		host.run(5);
		expect(scheduler.frames / 5).toBeLessThanOrEqual(30.2);
	});
	it('renders nothing while the scene is settled', () => {
		const host = new FakeHost(60);
		const scheduler = new FrameScheduler(() => {}, host);
		host.run(1);
		expect(scheduler.frames).toBe(0);
		scheduler.invalidate();
		scheduler.invalidate();
		host.run(1);
		expect(scheduler.frames).toBe(1);
		expect(host.frames.size + host.timers.size).toBe(0);
	});
	it('stops in a hidden tab and continues without a time jump', () => {
		const host = new FakeHost(60);
		const steps: number[] = [];
		const scheduler = new FrameScheduler((dt) => steps.push(dt), host);
		scheduler.setLane('demo', true);
		host.run(1);
		host.isHidden = true;
		scheduler.visibilityChanged();
		const before = scheduler.frames;
		host.run(30);
		expect(scheduler.frames).toBe(before);
		expect(scheduler.limit).toBe(0);
		host.isHidden = false;
		scheduler.visibilityChanged();
		host.run(1);
		expect(scheduler.frames).toBeGreaterThan(before);
		expect(Math.max(...steps)).toBeLessThanOrEqual(0.1);
	});
	it('never runs two loops at once', () => {
		const host = new FakeHost(60);
		const scheduler = new FrameScheduler(() => {}, host);
		for (let i = 0; i < 20; i++) {
			scheduler.setLane('demo', i % 2 === 0);
			scheduler.setLane('transition', true);
			scheduler.setLane('passive', true);
			scheduler.invalidate();
		}
		expect(host.frames.size + host.timers.size).toBe(1);
		host.run(2);
		expect(host.frames.size + host.timers.size).toBe(1);
		expect(scheduler.frames / 2).toBeLessThanOrEqual(61);
		scheduler.dispose();
		expect(host.frames.size + host.timers.size).toBe(0);
	});
	it('speeds up at once when a faster lane starts', () => {
		const host = new FakeHost(60);
		const scheduler = new FrameScheduler(() => {}, host);
		scheduler.setLane('decorative', true);
		host.run(1);
		const before = scheduler.frames;
		scheduler.setLane('interaction', true);
		host.run(1);
		expect(scheduler.frames - before).toBeGreaterThan(50);
	});
});
