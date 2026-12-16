/**
 * The only animation loop in the application.
 *
 * Work is requested in lanes, each with its own frame-rate ceiling. The loop runs at
 * the rate of the fastest active lane and stops completely when none is active, so a
 * settled scene costs nothing. Slow lanes sleep on a timer rather than waking on every
 * display refresh.
 */
export type Lane = 'interaction' | 'transition' | 'demo' | 'passive' | 'decorative';

export const FRAME_LIMITS: Record<'desktop' | 'mobile', Record<Lane, number>> = {
	desktop: { interaction: 60, transition: 60, demo: 60, passive: 24, decorative: 15 },
	mobile: { interaction: 30, transition: 30, demo: 30, passive: 20, decorative: 12 }
};

export interface SchedulerHost {
	now(): number;
	requestFrame(cb: (now: number) => void): number;
	cancelFrame(id: number): void;
	setTimer(cb: () => void, ms: number): number;
	clearTimer(id: number): void;
	hidden(): boolean;
}

const browserHost = (): SchedulerHost => ({
	now: () => performance.now(),
	requestFrame: (cb) => requestAnimationFrame(cb),
	cancelFrame: (id) => cancelAnimationFrame(id),
	setTimer: (cb, ms) => window.setTimeout(cb, ms),
	clearTimer: (id) => window.clearTimeout(id),
	hidden: () => document.hidden
});

/** Longest step a frame may report, so a stall never makes the animation leap. */
const MAX_STEP_S = 0.1;

export class FrameScheduler {
	readonly #host: SchedulerHost;
	readonly #onFrame: (dt: number, now: number) => void;
	readonly #lanes = new Set<Lane>();
	#limits = FRAME_LIMITS.desktop;
	#frame = 0;
	#timer = 0;
	#last = -Infinity;
	#running = false;
	#dirty = false;
	#disposed = false;
	#frames = 0;

	constructor(onFrame: (dt: number, now: number) => void, host: SchedulerHost = browserHost()) {
		this.#onFrame = onFrame;
		this.#host = host;
	}

	set device(kind: 'desktop' | 'mobile') {
		this.#limits = FRAME_LIMITS[kind];
	}

	/** Frames rendered since creation. */
	get frames(): number {
		return this.#frames;
	}

	/** Frame-rate ceiling in force now; 0 when idle. */
	get limit(): number {
		if (this.#host.hidden()) return 0;
		let fps = 0;
		for (const lane of this.#lanes) fps = Math.max(fps, this.#limits[lane]);
		return fps;
	}

	setLane(lane: Lane, active: boolean): void {
		if (active === this.#lanes.has(lane)) return;
		if (active) this.#lanes.add(lane);
		else this.#lanes.delete(lane);
		if (active) this.#reschedule();
	}

	/** Renders one frame soon even when no lane is active. */
	invalidate(): void {
		this.#dirty = true;
		this.#schedule();
	}

	/** Call when page visibility changes. */
	visibilityChanged(): void {
		if (this.#host.hidden()) this.#cancel();
		else {
			this.#last = -Infinity;
			this.#dirty = true;
			this.#schedule();
		}
	}

	dispose(): void {
		this.#disposed = true;
		this.#lanes.clear();
		this.#cancel();
	}

	#cancel(): void {
		if (this.#frame) this.#host.cancelFrame(this.#frame);
		if (this.#timer) this.#host.clearTimer(this.#timer);
		this.#frame = 0;
		this.#timer = 0;
		this.#running = false;
	}

	/** A faster lane may have started while the loop sleeps at a slower rate. */
	#reschedule(): void {
		if (this.#timer) this.#cancel();
		this.#schedule();
	}

	#schedule(): void {
		if (this.#running || this.#disposed || this.#host.hidden()) return;
		const limit = this.limit;
		if (!limit && !this.#dirty) return;
		this.#running = true;
		const interval = 1000 / (limit || this.#limits.interaction);
		const wait = this.#last + interval - this.#host.now();
		// Displays refresh every 4–17 ms; only sleep when at least one refresh can be skipped.
		if (wait > 18) {
			this.#timer = this.#host.setTimer(() => {
				this.#timer = 0;
				this.#frame = this.#host.requestFrame(this.#tick);
			}, wait - 9);
		} else this.#frame = this.#host.requestFrame(this.#tick);
	}

	readonly #tick = (now: number): void => {
		this.#frame = 0;
		this.#running = false;
		const limit = this.limit || this.#limits.interaction;
		const interval = 1000 / limit;
		const since = now - this.#last;
		// Accept a frame slightly early: refreshes never align exactly with the target.
		if (since < interval - 2.5) {
			this.#schedule();
			return;
		}
		const dt = Number.isFinite(since) ? Math.min(since / 1000, MAX_STEP_S) : 0;
		// Keep phase with the target rate instead of drifting by one refresh per frame.
		this.#last = since < interval * 2 ? Math.max(this.#last + interval, now - interval) : now;
		this.#dirty = false;
		this.#frames++;
		this.#onFrame(dt, now);
		this.#schedule();
	};
}
