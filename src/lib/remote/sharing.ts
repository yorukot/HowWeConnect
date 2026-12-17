/**
 * One connection shared by many passengers.
 *
 * A teaching model: everybody who is active always wants more data than there is, and all get
 * the same. The line into the aircraft carries a fixed number of units of data a second,
 * whatever happens on board. They are dealt out in turn to the active devices. With more
 * devices each one waits longer for its next unit; no unit ever moves more slowly.
 *
 * Seats are known by their rank, the order in which they become active. Everything is a
 * function of time: the whole deal can be worked out again from the beginning.
 */
import { clamp, saturate } from '../world/math';

/** Megabits per second into the aircraft. Chosen for the example; no measured or promised value. */
export const CAPACITY = 200;
/** Units of data that enter the aircraft each second, and what one of them stands for. */
export const UNITS_PER_SECOND = 40;
export const MEGABITS_PER_UNIT = CAPACITY / UNITS_PER_SECOND;
/** Numbers of active passengers that one can choose. */
export const STATES = [1, 10, 50, 100, 200] as const;

/** Megabits per second for each of `n` active passengers. */
export const shareOf = (n: number): number => CAPACITY / Math.max(1, n);

// ── Who is active ───────────────────────────────────────────────────────────

/** A seat by its place on the floor of the cabin in metres: x forward, z to starboard. */
export interface Seat {
	readonly x: number;
	readonly z: number;
}

/**
 * The order in which seats become active, as indices into the list. Each next one is the seat
 * that is least crowded by those before it, so that every first part of the order is spread
 * over the whole cabin and contains all the smaller ones.
 * @param first index of the seat that begins
 */
export function orderOf(seats: readonly Seat[], first: number): number[] {
	const order = [first];
	const crowded = seats.map(() => 0);
	const taken = new Set(order);
	while (order.length < seats.length) {
		const last = seats[order.at(-1)!]!;
		let best = -1;
		seats.forEach((s, i) => {
			if (taken.has(i)) return;
			crowded[i]! += 1 / ((s.x - last.x) ** 2 + (s.z - last.z) ** 2);
			if (best < 0 || crowded[i]! < crowded[best]! - 1e-12) best = i;
		});
		order.push(best);
		taken.add(best);
	}
	return order;
}

/** How brightly the device of a rank glows when `active` are; a fraction is one on its way. */
export const glowOf = (rank: number, active: number): number => saturate(active - rank);

// ── The flow ────────────────────────────────────────────────────────────────

/** Metres per second at which units are shown, the same for all of them. */
export const UNIT_SPEED = 9;

export interface Unit {
	/** Counted from the first one that entered. */
	readonly number: number;
	/** Rank of the device it is for. */
	readonly rank: number;
	/** Metres from the beginning of the line. */
	readonly at: number;
}

/** Units of data on their way from the antenna to the devices. */
export class Flow {
	/** Devices that are active, and metres from the beginning of the line to the device of each rank. */
	readonly active: number;
	readonly reach: readonly number[];
	readonly #longest: number;

	constructor(active: number, reach: readonly number[]) {
		this.active = clamp(Math.floor(active), 1, reach.length);
		this.reach = reach;
		this.#longest = Math.max(...reach);
	}

	/** The device that a unit is for: everybody in turn. */
	rankOf(unit: number): number {
		return unit % this.active;
	}

	/** Units that have entered the aircraft by a moment. The first one enters at 0. */
	entered(t: number): number {
		return t < 0 ? 0 : Math.floor(t * UNITS_PER_SECOND + 1e-9) + 1;
	}

	#travelled(unit: number, t: number): number {
		return Math.max(0, t - unit / UNITS_PER_SECOND) * UNIT_SPEED;
	}

	/** Units between the beginning of the line and a device, the latest first. */
	underway(t: number): Unit[] {
		const out: Unit[] = [];
		for (let unit = this.entered(t) - 1; unit >= 0; unit--) {
			const at = this.#travelled(unit, t);
			if (at >= this.#longest) break;
			const rank = this.rankOf(unit);
			if (at < this.reach[rank]!) out.push({ number: unit, rank, at });
		}
		return out;
	}

	/** Units that each device has received by a moment, by rank. */
	received(t: number): number[] {
		const out = this.reach.map(() => 0);
		for (let unit = 0; unit < this.entered(t); unit++) {
			const rank = this.rankOf(unit);
			if (this.#travelled(unit, t) >= this.reach[rank]!) out[rank]!++;
		}
		return out;
	}

	/** How recently a device has received a unit: 1 at that moment, then fading over `fade` seconds. */
	pulse(rank: number, t: number, fade = 0.5): number {
		const delay = this.reach[rank]! / UNIT_SPEED;
		for (let unit = this.entered(t - delay) - 1; unit >= 0; unit--) {
			const ago = t - delay - unit / UNITS_PER_SECOND;
			if (ago > fade) break;
			if (this.rankOf(unit) === rank) return 1 - saturate(ago / fade);
		}
		return 0;
	}
}
