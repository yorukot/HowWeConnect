/**
 * Where the visitor is in the guided tour.
 *
 * Pure state with no rendering: the director feeds it time and reads back which step is
 * current, how far into it we are, and how far the hand-over from the previous state has
 * progressed. Every step is a function of its own local time, so any position can be
 * rebuilt directly: forwards, backwards, or after a resize.
 */
export interface StepTiming {
	id: string;
	/** Seconds taken to arrive from wherever the visitor was. */
	enter: number;
	/** Seconds until the step's own demonstration has fully played. */
	duration: number;
	/** Extra seconds to rest on the finished composition during automatic playback. */
	hold: number;
}

export type Mode = 'explore' | 'tour';

export interface TourState {
	mode: Mode;
	/** Current step, or −1 before the tour has ever started. */
	index: number;
	/** Seconds into the current step. */
	time: number;
	/** Seconds since the last hand-over began, and how long it lasts. */
	blendTime: number;
	blendDuration: number;
	paused: boolean;
	autoplay: boolean;
	/** True once the last step has been reached and has settled. */
	finished: boolean;
}

/** Arriving backwards or resuming is a short move, not a replay. */
const REVISIT_S = 2.2;

export class TourMachine {
	readonly state: TourState = {
		mode: 'explore',
		index: -1,
		time: 0,
		blendTime: 0,
		blendDuration: 0,
		paused: false,
		autoplay: false,
		finished: false
	};

	/** Called whenever the target changes, so the director can snapshot what is on screen. */
	onHandover: () => void = () => {};

	constructor(public steps: readonly StepTiming[]) {}

	get step(): StepTiming | null {
		return this.steps[this.state.index] ?? null;
	}

	get blend(): number {
		const { blendTime, blendDuration } = this.state;
		return blendDuration <= 0 ? 1 : Math.min(1, blendTime / blendDuration);
	}

	/** Something still has to move: either the hand-over or the step itself. */
	get animating(): boolean {
		const s = this.state;
		if (s.mode !== 'tour' || s.paused) return false;
		return this.blend < 1 || s.time < (this.step?.duration ?? 0);
	}

	start(): void {
		this.#go(0, false);
	}

	next(): void {
		const s = this.state;
		if (s.mode === 'explore') {
			this.resume();
			return;
		}
		if (s.index < this.steps.length - 1) this.#go(s.index + 1, false);
	}

	previous(): void {
		const s = this.state;
		if (s.mode === 'explore') this.resume();
		else if (s.index > 0) this.#go(s.index - 1, true);
	}

	/** Plays the current step again from its beginning. */
	replay(): void {
		if (this.state.index >= 0) this.#go(this.state.index, false);
	}

	/** Leaves the tour. The world keeps whatever state it was showing. */
	exit(): void {
		this.state.mode = 'explore';
		this.state.autoplay = false;
		this.state.paused = false;
	}

	/** Returns to the composition the visitor left, at the moment they left it. */
	resume(): void {
		const s = this.state;
		if (s.index < 0) return this.start();
		if (s.mode === 'tour') return;
		s.mode = 'tour';
		s.paused = false;
		s.blendTime = 0;
		s.blendDuration = REVISIT_S;
		this.onHandover();
	}

	togglePause(): void {
		if (this.state.mode === 'tour') this.state.paused = !this.state.paused;
	}

	setAutoplay(on: boolean): void {
		this.state.autoplay = on;
		if (on) this.state.paused = false;
	}

	advance(dt: number): void {
		const s = this.state;
		const step = this.step;
		if (s.mode !== 'tour' || s.paused || !step) return;
		s.blendTime = Math.min(s.blendDuration, s.blendTime + dt);
		s.time += dt;
		const last = s.index === this.steps.length - 1;
		s.finished = last && s.time >= step.duration;
		if (s.autoplay && s.time >= step.duration + step.hold) {
			if (last) s.autoplay = false;
			else this.next();
		}
		// Steps stay put once played, so time cannot run away while someone reads.
		if (!s.autoplay) s.time = Math.min(s.time, Math.max(step.duration, step.enter));
	}

	#go(index: number, settled: boolean): void {
		const s = this.state;
		const step = this.steps[index]!;
		s.mode = 'tour';
		s.index = index;
		s.time = settled ? step.duration : 0;
		s.blendTime = 0;
		s.blendDuration = settled ? REVISIT_S : step.enter;
		s.paused = false;
		s.finished = false;
		this.onHandover();
	}
}
