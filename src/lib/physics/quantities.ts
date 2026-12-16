/**
 * Exact storage and traffic arithmetic.
 *
 * Byte counts are integers far beyond Number.MAX_SAFE_INTEGER, so they are kept
 * as BigInt and only converted to Number once a result is small enough, or once
 * it is about to be drawn rather than reported.
 */

export const BYTES = {
	GB: 10n ** 9n,
	TB: 10n ** 12n,
	ZB: 10n ** 21n
} as const;

/** Whole devices needed to hold `bytes`; a partly filled device still counts as one. */
export function devicesFor(bytes: bigint, capacity: bigint): bigint {
	if (capacity <= 0n) throw new RangeError('capacity must be positive');
	return (bytes + capacity - 1n) / capacity;
}

/** Parses a decimal literal such as "9.2" into an exact number of zettabytes in bytes. */
export function zettabytes(decimal: string): bigint {
	const match = /^(\d+)(?:\.(\d+))?$/.exec(decimal);
	if (!match) throw new RangeError(`not a plain decimal: ${decimal}`);
	const fraction = match[2] ?? '';
	return (BigInt(match[1]! + fraction) * BYTES.ZB) / 10n ** BigInt(fraction.length);
}

/** Length in metres of `count` items laid in a row, from an item size in micrometres. */
export function rowLength(count: bigint, itemMicrometres: bigint): number {
	const micrometres = count * itemMicrometres;
	return Number(micrometres / 1_000_000n) + Number(micrometres % 1_000_000n) / 1e6;
}

/** Number of items of `itemMetres` needed to reach `metres`, rounded up. */
export function countToReach(metres: number, itemMicrometres: bigint): number {
	return Number(devicesFor(BigInt(Math.round(metres * 1e6)), itemMicrometres));
}

export const SECONDS_PER_DAY = 86_400;

export function secondsInYear(year: number): number {
	const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
	return (leap ? 366 : 365) * SECONDS_PER_DAY;
}

/** Mean rate in bytes per second for an annual total. */
export function meanBytesPerSecond(annualBytes: bigint, year: number): number {
	const seconds = BigInt(secondsInYear(year));
	return Number(annualBytes / seconds) + Number(annualBytes % seconds) / Number(seconds);
}
