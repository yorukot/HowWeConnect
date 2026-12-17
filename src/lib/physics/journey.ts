/**
 * How long the visitor has been on their journey, for the end of the tour.
 *
 * What is measured: active viewing time, in seconds. Time runs only while the page is visible; a
 * hidden tab, a minimised window and a sleeping device add nothing. Each stretch of visible time is
 * measured with the monotonic clock (`performance.now()`), never with the wall clock, so changes of
 * the system time cannot move it.
 *
 * Two durations are kept:
 * - `site`: since the site was first opened in this tab.
 * - `journey`: since the visitor started the guided tour in its first part. It does not exist for
 *   somebody who came straight to a later part; the ending then speaks of the time since they
 *   arrived instead (`reading`). It is never guessed.
 *
 * Where it is kept: in memory, and in `sessionStorage` under one key, so that it survives a reload
 * of the page and navigation within the tab, and is gone when the tab is closed. It holds two
 * numbers of milliseconds and nothing else: no identifier, no date, no cookie, nothing sent anywhere.
 * What was stored while the page was being left is all that a reload can know, so the moment of the
 * reload itself is not counted. A stored value that cannot be read, or that makes no sense, is
 * thrown away and counting begins again from the moment the page was opened.
 */
import { BYTES_PER_SECOND } from './facts';

/** Milliseconds from a clock that never goes back. */
export type Monotonic = () => number;

/** Where the durations are kept between page loads; any of its calls may throw (private mode, quota). */
export interface Keeper {
	get(): string | null;
	set(value: string): void;
	remove(): void;
}

export const JOURNEY_KEY = 'hwc.journey';
/** More than this is not a visit to a web page, and the stored value is not believed. */
const LONGEST_MS = 30 * 24 * 3600 * 1000;
/** Milliseconds between two writes while time is only running on. */
const WRITE_MS = 5000;

interface Kept {
	v: 1;
	site: number;
	journey: number | null;
}

/** What the ending says: how long, and since when. */
export interface Reading {
	seconds: number;
	/** `journey`: since the tour was started in its first part. `arrival`: since the site was opened. */
	since: 'journey' | 'arrival';
}

const valid = (ms: unknown): ms is number =>
	typeof ms === 'number' && Number.isFinite(ms) && ms >= 0 && ms <= LONGEST_MS;

/** Reads what was kept; null where there is nothing or it cannot be believed. */
export function parseKept(text: string | null): Kept | null {
	if (!text) return null;
	try {
		const kept = JSON.parse(text) as Partial<Kept>;
		if (kept?.v !== 1 || !valid(kept.site)) return null;
		if (kept.journey !== null && !valid(kept.journey)) return null;
		// The journey is part of the time on the site.
		if (kept.journey !== null && kept.journey > kept.site + 1000) return null;
		return { v: 1, site: kept.site, journey: kept.journey };
	} catch {
		return null;
	}
}

export class Journey {
	readonly #now: Monotonic;
	readonly #keeper: Keeper | null;
	/** Milliseconds counted before the stretch that is running now. */
	#site = 0;
	#journey: number | null = null;
	/** Where the running stretch began on the monotonic clock, or null while the page is hidden. */
	#since: number | null = null;
	#written = -Infinity;

	constructor({
		now = () => performance.now(),
		keeper = null,
		visible = true
	}: { now?: Monotonic; keeper?: Keeper | null; visible?: boolean } = {}) {
		this.#now = now;
		this.#keeper = keeper;
		const kept = parseKept(this.#read());
		if (kept) {
			this.#site = kept.site;
			this.#journey = kept.journey;
		} else this.#forget();
		if (visible) this.#since = now();
	}

	/** The guided tour has been started in its first part. A journey that is under way goes on. */
	begin(): void {
		if (this.#journey !== null) return;
		this.#close();
		this.#journey = 0;
		this.save();
	}

	/** Start Again: the journey begins anew, now. */
	restart(): void {
		this.#close();
		this.#journey = 0;
		this.save();
	}

	get started(): boolean {
		return this.#journey !== null;
	}

	/** The page has become visible or hidden. */
	setVisible(visible: boolean): void {
		if (visible === (this.#since !== null)) return;
		if (visible) this.#since = this.#now();
		else {
			this.#close();
			this.#since = null;
			this.save();
		}
	}

	/** Seconds of the journey so far, or null if none has begun in this tab. */
	journeySeconds(): number | null {
		return this.#journey === null ? null : (this.#journey + this.#running()) / 1000;
	}

	/** Seconds since the site was opened in this tab. */
	siteSeconds(): number {
		return (this.#site + this.#running()) / 1000;
	}

	/** What the ending shows. */
	reading(): Reading {
		const journey = this.journeySeconds();
		const reading: Reading =
			journey === null
				? { seconds: this.siteSeconds(), since: 'arrival' }
				: { seconds: journey, since: 'journey' };
		if (this.#now() - this.#written > WRITE_MS) this.save();
		return reading;
	}

	/** Writes the durations down, as they are at this moment. */
	save(): void {
		const running = this.#running();
		const kept: Kept = {
			v: 1,
			site: Math.round(this.#site + running),
			journey: this.#journey === null ? null : Math.round(this.#journey + running)
		};
		this.#written = this.#now();
		try {
			this.#keeper?.set(JSON.stringify(kept));
		} catch {
			// Without storage the time is kept in memory only.
		}
	}

	#running(): number {
		return this.#since === null ? 0 : Math.max(0, this.#now() - this.#since);
	}

	/** Adds the running stretch to what has been counted; a visible page goes on with another one. */
	#close(): void {
		const running = this.#running();
		this.#site += running;
		if (this.#journey !== null) this.#journey += running;
		if (this.#since !== null) this.#since = this.#now();
	}

	#read(): string | null {
		try {
			return this.#keeper?.get() ?? null;
		} catch {
			return null;
		}
	}

	#forget(): void {
		try {
			this.#keeper?.remove();
		} catch {
			// Nothing to forget where nothing can be kept.
		}
	}
}

/** `sessionStorage` of this tab, if the browser lets the page use it. */
export function sessionKeeper(key = JOURNEY_KEY): Keeper | null {
	try {
		const storage = window.sessionStorage;
		return {
			get: () => storage.getItem(key),
			set: (value) => storage.setItem(key, value),
			remove: () => storage.removeItem(key)
		};
	} catch {
		return null;
	}
}

/**
 * Bytes transferred worldwide in `seconds`, at the mean rate of the year of Part 01: its annual
 * traffic spread evenly over the seconds of that year (`BYTES_PER_SECOND`). An estimate from an
 * average, not a measurement.
 */
export const transferredBytes = (seconds: number, bytesPerSecond = BYTES_PER_SECOND): number =>
	seconds * bytesPerSecond;

/** Hard drives of one terabyte (10¹² bytes) that the same amount would fill; a fraction is part of one. */
export const drivesFor = (bytes: number): number => bytes / 1e12;

export type ByteUnit = 'tb' | 'pb' | 'eb' | 'zb';

/**
 * An amount of data in decimal units, with three significant digits: the unit that keeps the number
 * between 1 and 1000, the number, and the digits after its decimal point.
 */
export function amountOf(bytes: number): { unit: ByteUnit; value: number; digits: number } {
	const units: readonly [ByteUnit, number][] = [
		['tb', 1e12],
		['pb', 1e15],
		['eb', 1e18],
		['zb', 1e21]
	];
	let [unit, size] = units[0]!;
	for (const [u, s] of units) if (bytes >= s) [unit, size] = [u, s];
	const exact = bytes / size;
	// Rounded down at three significant digits: a running number never shows more than has passed.
	const digits = exact < 1 ? 2 : Math.max(0, 2 - Math.floor(Math.log10(exact)));
	const step = 10 ** -digits;
	const value = Math.floor(exact / step + 1e-9) * step;
	return { unit, value: Number(value.toFixed(digits)), digits };
}

/** Hours, minutes and seconds of a duration, in whole seconds. */
export function clockOf(seconds: number): { hours: number; minutes: number; seconds: number } {
	const whole = Math.max(0, Math.floor(seconds));
	return { hours: Math.floor(whole / 3600), minutes: Math.floor((whole % 3600) / 60), seconds: whole % 60 };
}
