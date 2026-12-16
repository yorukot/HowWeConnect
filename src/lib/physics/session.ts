/**
 * Time since the visitor arrived.
 *
 * The counter is always derived from elapsed time, never accumulated per frame,
 * so throttled tabs and suspended rendering cannot make it drift.
 *
 * performance.now() is monotonic but some platforms freeze it while the device
 * sleeps; Date.now() keeps running but can jump when the clock is corrected.
 * The wall clock is therefore only trusted for going further ahead, and never
 * by more than a day.
 */
export interface Clock {
	monotonic(): number;
	wall(): number;
}

const systemClock: Clock = {
	monotonic: () => performance.now(),
	wall: () => Date.now()
};

const MAX_WALL_LEAD_MS = 24 * 60 * 60 * 1000;

export class SessionClock {
	readonly #clock: Clock;
	readonly #monotonicStart: number;
	readonly #wallStart: number;
	#latest = 0;

	constructor(clock: Clock = systemClock) {
		this.#clock = clock;
		this.#monotonicStart = clock.monotonic();
		this.#wallStart = clock.wall();
	}

	/** Seconds since construction. Never decreases. */
	elapsed(): number {
		const monotonic = this.#clock.monotonic() - this.#monotonicStart;
		const wall = this.#clock.wall() - this.#wallStart;
		const lead = wall - monotonic;
		const best = lead > 0 && lead < MAX_WALL_LEAD_MS ? wall : monotonic;
		this.#latest = Math.max(this.#latest, best);
		return this.#latest / 1000;
	}
}

/** Gigabytes transferred worldwide in `seconds` at a constant mean rate. */
export function transferredGigabytes(seconds: number, bytesPerSecond: number): number {
	return (seconds * bytesPerSecond) / 1e9;
}
