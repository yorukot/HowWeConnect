/**
 * Where the visitor is in the guided tour.
 *
 * A step plays from one finished picture to the next and waits at each of them: its stops. Next
 * and Previous go from stop to stop, through all steps. Only automatic playback doesn't wait.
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
	/** Moments at which a picture is finished, in order. The last one is the end of the step. */
	stops: readonly number[];
	/**
	 * Once begun, it plays on through its stops, and after its `hold` into the next step, without
	 * waiting for Next, as automatic playback does. A stop that the visitor went back to waits as
	 * usual; Next goes on from there. Without motion only the stops are shown, as everywhere.
	 */
	flows?: boolean;
}

export type Mode = 'explore' | 'tour';

export interface TourState {
	mode: Mode;
	/** Current step, or −1 before the tour has ever started. */
	index: number;
	/** The stop of this step that the visitor is at or on the way to. */
	stop: number;
	/** Seconds into the current step. */
	time: number;
	/** The stop was not played but gone to directly, by going back. */
	returned: boolean;
	/** Seconds since the last hand-over began, and how long it lasts. */
	blendTime: number;
	blendDuration: number;
	/** The step doesn't go on from the rest of the one before it, so the picture has a way to go first. */
	abrupt: boolean;
	paused: boolean;
	autoplay: boolean;
	/** True once the last step has been reached and has settled. */
	finished: boolean;
}

/** Arriving backwards or resuming is a short move, not a replay. */
const REVISIT_S = 2.2;
/** So is leaving out the rest of the way to a stop. */
const SKIP_S = 1.4;
/** Seconds for getting under way from a stop within a step, and of its time for coming to rest at one. */
const START_S = 0.4;
const BRAKE_S = 0.5;
/** Seconds for which automatic playback shows a picture that the visitor has gone back to. */
const LINGER_S = 5;
/** Seconds that a finished picture stays during automatic playback if nothing moves. */
const STILL_S = 3;
/** Seconds after which even a long flight shows its sentence, so that nobody waits for words. */
const ARRIVAL_S = 1.2;

export class TourMachine {
	readonly state: TourState = {
		mode: 'explore',
		index: -1,
		stop: 0,
		time: 0,
		returned: false,
		blendTime: 0,
		blendDuration: 0,
		abrupt: false,
		paused: false,
		autoplay: false,
		finished: false
	};

	/** Called whenever the target changes, so the director can snapshot what is on screen. */
	onHandover: () => void = () => {};

	/** Only finished pictures are shown, one after another, without the ways between them. */
	still = false;
	/**
	 * The visitor wants the tour to play on by itself. Kept while they explore, and taken up again
	 * whenever the tour begins or is taken up again; the end of the tour stops the playing, not the wish.
	 */
	wantsAutoplay = false;
	/** Seconds that the sentences on show at a stop take to read, in the visitor's language. */
	reading: (index: number, stop: number) => number = () => 0;
	/** Share of its usual speed at which the time of the step passes. */
	#pace = 1;
	/** Seconds at the stop that the visitor went back to, or at a still. */
	#rested = 0;
	/** The picture before is being shown again, and then the way from it plays once more. */
	#again = false;

	constructor(readonly steps: readonly StepTiming[]) {}

	get step(): StepTiming | null {
		return this.steps[this.state.index] ?? null;
	}

	get blend(): number {
		const { blendTime, blendDuration } = this.state;
		return blendDuration <= 0 ? 1 : Math.min(1, blendTime / blendDuration);
	}

	/** What is on the screen still belongs to another step, and no sentence should speak of it. */
	get arriving(): boolean {
		const { mode, abrupt, blendTime, blendDuration } = this.state;
		return mode === 'tour' && abrupt && blendTime < Math.min(ARRIVAL_S, blendDuration / 2);
	}

	/** Local time of the stop that the visitor is at or on the way to. */
	get goal(): number {
		return this.step?.stops[this.state.stop] ?? 0;
	}

	/** Something still has to move: either the hand-over or the step itself. */
	get animating(): boolean {
		const s = this.state;
		if (s.mode !== 'tour' || s.paused) return false;
		return this.blend < 1 || s.time < this.goal || this.#flowsOn;
	}

	/** The step plays on by itself, see `StepTiming.flows`. */
	get #flowing(): boolean {
		const s = this.state;
		return !this.still && !s.returned && !!this.step?.flows;
	}

	/** It still plays, or rests at its end before the next step begins; the last step of all just ends. */
	get #flowsOn(): boolean {
		const step = this.step;
		const s = this.state;
		const end = s.index === this.steps.length - 1;
		return this.#flowing && s.time < step!.duration + (end ? 0 : step!.hold);
	}

	start(): void {
		this.#enter(0);
		this.state.autoplay = this.wantsAutoplay;
	}

	/** Begins a step, or shows one of its stops at once. */
	go(index: number, stop?: number): void {
		const step = this.steps[index];
		if (!step) return;
		if (stop === undefined) this.#enter(index);
		else this.#settle(index, Math.min(stop, step.stops.length - 1));
	}

	/** On to the next stop. Whoever doesn't wait for the one on the way leaves out the rest of that way. */
	next(): void {
		const s = this.state;
		if (s.mode === 'explore') return this.resume();
		const step = this.step!;
		if (s.stop >= step.stops.length - 1) {
			if (s.index < this.steps.length - 1) this.#enter(s.index + 1);
			return;
		}
		this.#again = false;
		const goal = this.goal;
		const skips = s.time < goal;
		// What was on its way from another step still is.
		s.abrupt = this.arriving;
		s.stop++;
		s.paused = false;
		s.returned = false;
		this.#rested = 0;
		if (this.still) this.#arrive(this.goal, REVISIT_S);
		else if (skips) this.#arrive(goal, SKIP_S);
		else this.#pace = 0;
	}

	/** Back to the stop before, as it was when it was finished. */
	previous(): void {
		const s = this.state;
		if (s.mode === 'explore') this.resume();
		else if (s.stop > 0) this.#settle(s.index, s.stop - 1);
		else if (s.index > 0) this.#settle(s.index - 1, this.steps[s.index - 1]!.stops.length - 1);
	}

	/** Plays the way to this stop again: back to the picture before, as Previous goes, and on from there. */
	replay(): void {
		const { index, stop } = this.state;
		if (index < 0) return;
		if (stop === 0 || this.still) return this.#enter(index, stop);
		this.#settle(index, stop - 1);
		this.#again = true;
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
		s.autoplay = this.wantsAutoplay;
		s.paused = false;
		s.blendTime = 0;
		s.blendDuration = REVISIT_S;
		s.abrupt = true;
		s.returned = s.time >= this.goal;
		this.#pace = 1;
		this.onHandover();
	}

	togglePause(): void {
		if (this.state.mode === 'tour') this.state.paused = !this.state.paused;
	}

	/** With reduced motion nothing plays; a way that has begun is already over. */
	setStill(on: boolean): void {
		this.still = on;
		const s = this.state;
		if (!on || s.mode !== 'tour') return;
		s.time = this.goal;
		s.returned = true;
		s.blendTime = s.blendDuration;
	}

	setAutoplay(on: boolean): void {
		this.wantsAutoplay = on;
		this.state.autoplay = on;
		if (on) this.state.paused = false;
		this.#pace = 1;
		this.#rested = 0;
	}

	advance(dt: number): void {
		const s = this.state;
		const step = this.step;
		if (s.mode !== 'tour' || s.paused || !step) return;
		s.blendTime = Math.min(s.blendDuration, s.blendTime + dt);
		if (this.#again && this.blend >= 1) this.next();
		const last = s.stop === step.stops.length - 1;
		const waits = this.still
			? Math.max(STILL_S, this.reading(s.index, s.stop), last ? step.hold : 0)
			: Math.max(LINGER_S, this.reading(s.index, s.stop));
		if (this.still || (s.autoplay && s.returned)) {
			this.#rested += dt;
			s.finished = last && s.index === this.steps.length - 1;
			if (s.autoplay && this.#rested >= waits) this.#onward(this.#rested - waits);
			return;
		}
		if (!s.autoplay && !this.#flowing) {
			s.time = this.#towards(this.goal, dt, last);
			s.finished = last && s.index === this.steps.length - 1 && s.time >= step.duration;
			return;
		}
		s.time += dt;
		// What flows comes to rest at the end of the tour.
		if (!s.autoplay && s.index === this.steps.length - 1) s.time = Math.min(s.time, step.duration);
		while (s.stop < step.stops.length - 1 && s.time > this.goal) s.stop++;
		s.finished = s.index === this.steps.length - 1 && s.time >= step.duration;
		if (s.time >= step.duration + step.hold) this.#onward(0);
	}

	/** Automatic playback goes on from where it has rested. */
	#onward(late: number): void {
		const s = this.state;
		const step = this.step!;
		if (s.stop === step.stops.length - 1 && s.index === this.steps.length - 1) s.autoplay = false;
		else if (this.still || s.stop === step.stops.length - 1) this.next();
		else {
			s.returned = false;
			s.time += late;
		}
	}

	/** The time after `dt` more seconds. At a stop in the middle of a step the movement comes to rest. */
	#towards(goal: number, dt: number, last: boolean): number {
		const { time } = this.state;
		if (time >= goal) return goal;
		this.#pace = Math.min(1, this.#pace + dt / START_S);
		const braked = last ? 1 : Math.max(0.1, Math.sqrt((goal - time) / BRAKE_S));
		return Math.min(goal, time + dt * Math.min(this.#pace, braked));
	}

	/** The step begins, or its still is shown. */
	#enter(index: number, stop = 0): void {
		if (this.still) return this.#settle(index, stop);
		this.#turnTo(index, stop);
		this.#pace = 1;
		this.#arrive(0, this.steps[index]!.enter);
	}

	/** Shows a stop as it is when it has been reached. */
	#settle(index: number, stop: number): void {
		this.#turnTo(index, stop);
		this.state.returned = true;
		this.#arrive(this.steps[index]!.stops[stop]!, REVISIT_S);
	}

	#turnTo(index: number, stop: number): void {
		const s = this.state;
		const rested = s.mode === 'tour' && this.blend === 1 && s.time >= (this.step?.duration ?? 0);
		const same = s.mode === 'tour' && index === s.index;
		this.#again = false;
		s.abrupt = !same && (index !== s.index + 1 || (index > 0 && !rested));
		if (s.mode !== 'tour') s.autoplay = this.wantsAutoplay;
		Object.assign(s, { mode: 'tour', index, stop, returned: false, finished: false });
	}

	/** The picture goes to a moment of the step from wherever it is. */
	#arrive(time: number, seconds: number): void {
		const s = this.state;
		s.time = time;
		s.blendTime = 0;
		s.blendDuration = this.still ? 0.01 : seconds;
		s.paused = false;
		this.#rested = 0;
		this.onHandover();
	}
}
