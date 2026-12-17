/**
 * What a visitor does with the satellites of the catalogue in free exploration: pick one out, go with
 * it, and run through the hours around the moment of the data.
 *
 * Nothing here is live. The clock shows calculated moments, and it stops at the end of the span of
 * time within which the calculation is as good as the notes say.
 */
import { clamp, saturate } from '../world/math';
import type { Space } from './state';

/** Simulated seconds for one second: standing still, as it really goes, one minute, ten minutes. */
export const PACES = [0, 1, 60, 600] as const;
export type Pace = (typeof PACES)[number];

/** Seconds for the orbit of a chosen satellite to come and go. */
const FADE_S = 0.45;

export class Watch {
	/** Place in the catalogue, or −1. */
	chosen = -1;
	/** The camera goes with the chosen one. */
	following = false;
	/** The one beside which the camera is, −1 above the Earth, and how far it has come down to it, 0 to 1. */
	guest = -1;
	beside = 0;
	pace: Pace = 0;
	/** Seconds after the epoch of the catalogue, and how far it may go to both sides. */
	#clock = 0;
	#span = Infinity;
	/** The one that is drawn, which is still there for a moment after it has been let go. */
	#drawn = -1;
	#strength = 0;

	get clock(): number {
		return this.#clock;
	}

	set span(seconds: number) {
		this.#span = seconds;
		this.seek(this.#clock);
	}

	/** Takes over the time that is on show. */
	open(clock: number, pace: Pace): void {
		Object.assign(this, { chosen: -1, following: false, guest: -1, beside: 0, pace });
		this.#drawn = -1;
		this.#strength = 0;
		this.seek(clock);
	}

	choose(index: number): void {
		this.chosen = index;
		this.following = index >= 0;
	}

	seek(clock: number): void {
		this.#clock = clamp(clock, -this.#span, this.#span);
	}

	/** Sets the speed. Started again at the end of the span, time begins again at its start. */
	run(pace: Pace): void {
		if (pace && this.#clock >= this.#span) this.#clock = -this.#span;
		this.pace = pace;
	}

	/** Something has not come or gone completely. */
	get fading(): boolean {
		return this.#drawn !== this.chosen || (this.chosen >= 0 && this.#strength < 1);
	}

	advance(dt: number, immediate = false): void {
		if (this.pace) {
			this.seek(this.#clock + dt * this.pace);
			if (this.#clock >= this.#span) this.pace = 0;
		}
		const step = immediate ? 1 : dt / FADE_S;
		if (this.#drawn === this.chosen)
			this.#strength = saturate(this.#strength + (this.chosen < 0 ? -step : step));
		else {
			this.#strength = this.#drawn < 0 ? 0 : saturate(this.#strength - step);
			if (this.#strength === 0) this.#drawn = this.chosen;
			if (immediate && this.chosen >= 0) this.#strength = 1;
		}
	}

	/** Puts the time and the chosen satellite into a state; `space` is changed. */
	dress(space: Space): Space {
		space.clock = this.#clock;
		space.sky.chosen = this.#drawn;
		space.sky.path = space.sky.track = this.#strength;
		space.sky.guest = this.guest;
		space.sky.beside = this.beside;
		return space;
	}
}
