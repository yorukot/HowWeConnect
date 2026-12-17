import { type Act, passage, play } from '../stats/choreography';
import { CAPACITY, copyField, DYE, type Field, makeField } from '../stats/field';
import { passageTo, type UnitGroup } from '../stats/plate';
import { type Look, offered, origin, plain, tableOf, unrelated } from '../tour/looks';
import type { Scene, Step } from '../tour/step';
import { saturate, smoothstep } from '../world/math';

/** Seconds for taking the drives to where the next scene expects them. */
const TIDY_S = 1.3;
const REVISIT_S = 1.8;
const REGROUP_S = 2.1;
const LEAVE_S = 1.8;
/** For drives whose entrance or exit was interrupted to become whole again. */
const RECOVER_S = 0.8;

/**
 * The hundred drives as statistics: where each of them is now, whatever was asked for
 * before. In the tour they follow the scene of the step; in free exploration they go from
 * one settled table to another.
 */
export class Exhibit {
	readonly field: Field = makeField();
	/** 0 nothing there, 1 all there. */
	opacity = 0;
	/** The table chosen in free exploration. */
	look: Look | null = null;
	readonly #from: Field = makeField();
	readonly #goal: Field = makeField();
	#scene: Scene | null = null;
	#moves: Act[] = [];
	#clock = 0;
	#arriving = 0;
	#leaving = false;
	#groups: readonly UnitGroup[] = [];
	#time = 0;

	/** Drives are on their way somewhere, apart from what a scene makes them do. */
	get moving(): boolean {
		return this.#clock < this.#busy || this.#faint;
	}

	get #faint(): boolean {
		return !this.#leaving && this.opacity > 0 && this.opacity < 1;
	}

	get #busy(): number {
		if (this.#leaving) return this.opacity > 0 ? LEAVE_S : 0;
		return Math.max(
			this.#arriving,
			this.#moves.reduce((sum, act) => sum + act.duration, 0)
		);
	}

	/** Names of the groups that can be told apart at this moment. */
	get tags(): readonly UnitGroup[] {
		if (this.opacity < 0.5 || this.#leaving) return [];
		if (this.look) return this.moving ? [] : this.#groups;
		if (!this.#scene || this.moving) return [];
		const t = this.#time;
		return this.#scene.labels
			.filter((l) => t >= l.from && (l.to === undefined || t < l.to))
			.map((l) => l.group);
	}

	/** All groups of the chosen table, whether named at the moment or not. */
	get groups(): readonly UnitGroup[] {
		return this.look ? this.#groups : [];
	}

	#depart(): void {
		copyField(this.field, this.#from);
		this.#clock = 0;
		this.#moves = [];
		this.#arriving = 0;
		this.#leaving = false;
	}

	/**
	 * The tour goes to another step.
	 * @param finished it goes directly to a picture that is finished, by going back
	 * @param placed the drives are already there under another name, so they need no entrance
	 * @param time of the scene at which it goes on, if it is not played from its beginning
	 * @param delay seconds that the step has to wait for something else in any case
	 * @returns seconds the step has to wait until the drives are where it starts
	 */
	follow(step: Step, finished: boolean, reduced: boolean, placed: boolean, time = 0, delay = 0): number {
		const shown = this.opacity > 0.01;
		this.#depart();
		this.look = null;
		this.#scene = step.scene?.() ?? null;
		if (!this.#scene) {
			this.#leaving = true;
			return 0;
		}
		// Names go by the time of the new scene from its first picture on.
		this.#time = time;
		if (reduced) {
			this.opacity = 1;
			return 0;
		}
		const { act, labels } = this.#scene;
		// While the drives are on their way, the scene already runs up to that moment.
		const onset = Math.max(0, time - Math.max(TIDY_S, delay) + TIDY_S);
		play(act, finished ? time : onset, this.#goal);
		if (!shown) {
			if (!placed) this.#arriving = REVISIT_S;
			this.opacity = placed ? 1 : 0;
			return 0;
		}
		if (alike(this.#from, this.#goal) && (finished || !delay || !onset)) return 0;
		const groupOf = new Int16Array(CAPACITY).fill(-1);
		labels.forEach(({ group }, k) => group.units.forEach((u) => (groupOf[u] = k)));
		const move = passage(this.#from, this.#goal, finished ? REVISIT_S : TIDY_S, groupOf).act;
		this.#moves = [move];
		return finished ? 0 : move.duration;
	}

	/** Shows drives that were not on show, where they belong; returns the seconds it takes. */
	#appear(field: Field, reduced: boolean): number {
		copyField(field, this.field);
		this.opacity = reduced ? 1 : 0;
		this.#arriving = reduced ? 0 : REVISIT_S;
		return this.#arriving;
	}

	/** Goes to a table of one's own choice; returns the seconds it takes. */
	arrange(choice: Look, reduced: boolean): number {
		const look = offered(choice);
		const shown = this.opacity > 0.01;
		const before = this.look;
		this.#depart();
		this.look = look;
		this.#scene = null;
		const to = tableOf(look);
		this.#groups = to.groups;
		copyField(to.field, this.#goal);
		if (reduced || !shown) return this.#appear(to.field, reduced);
		// Between tables that nobody has matched, the drives first become plain and equal again.
		if (before && unrelated(before, look)) {
			const between = plain(look);
			const there = passageTo(this.#from, between, TIDY_S);
			this.#moves = [there.act, passageTo(between.field, to, REGROUP_S).act];
		} else this.#moves = [passageTo(this.#from, to, before ? TIDY_S : REGROUP_S).act];
		return this.#busy;
	}

	/** Sets the drives back to plain hundredths and forms the groups of the chosen table again. */
	regroup(reduced = false): number {
		const { look } = this;
		if (!look || reduced) return 0;
		this.#depart();
		const start = origin(look);
		const to = tableOf(look);
		this.#moves = [passageTo(this.#from, start, TIDY_S).act, passageTo(start.field, to, REGROUP_S).act];
		return this.#busy;
	}

	leave(): void {
		this.#depart();
		this.look = null;
		this.#scene = null;
		this.#leaving = true;
	}

	/**
	 * The visitor leaves the tour. What has its names stays as it is and can be explored from
	 * here; drives on their way somewhere finish what they were about to become.
	 */
	adopt(look: Look, reduced = false): void {
		const named = this.tags.length > 0;
		this.look = offered(look);
		const to = tableOf(this.look);
		this.#groups = to.groups;
		if (named || alike(this.field, to.field)) {
			// The move that led here is over, and nothing is left of it to finish.
			this.#moves = [];
			return;
		}
		const shown = this.opacity > 0.01;
		this.#depart();
		// Their entrance had only begun, so there is nothing yet that could go on.
		if (!shown) return void this.#appear(to.field, reduced);
		copyField(to.field, reduced ? this.field : this.#goal);
		if (!reduced) this.#moves = [passageTo(this.#from, to, TIDY_S).act];
	}

	/** @param time local time of the step, if one is playing */
	advance(dt: number, time: number | null): void {
		this.#clock += dt;
		const clock = this.#clock;
		if (this.#leaving) {
			this.opacity = Math.min(this.opacity, 1 - smoothstep(0, LEAVE_S, clock));
			if (clock >= LEAVE_S) this.opacity = 0;
			if (this.opacity === 0) this.field.present.fill(0);
			return;
		}
		if (this.#arriving) this.opacity = smoothstep(0.25, 1, saturate(clock / this.#arriving));
		else if (this.#faint) this.opacity = Math.min(1, this.opacity + dt / RECOVER_S);
		let left = clock;
		for (const act of this.#moves) {
			if (left < act.duration) return void play(act, left, this.field);
			left -= act.duration;
		}
		if (this.#scene && time !== null) {
			this.#time = Math.max(0, time);
			play(this.#scene.act, this.#time, this.field);
		} else if (this.look && this.#moves.length) {
			// Drives that have left the paper are absent from now on.
			copyField(this.#goal, this.field);
			this.#moves = [];
		}
	}
}

function alike(a: Field, b: Field): boolean {
	for (let i = 0; i < a.present.length; i++) {
		if (a.present[i] !== b.present[i]) return false;
		if (a.present[i]! < 0.5) continue;
		for (let k = 0; k < 3; k++) if (Math.abs(a.at[i * 3 + k]! - b.at[i * 3 + k]!) > 1e-3) return false;
		for (let k = 0; k < DYE; k++)
			if (Math.abs(a.dye[i * DYE + k]! - b.dye[i * DYE + k]!) > 0.02) return false;
	}
	return true;
}
