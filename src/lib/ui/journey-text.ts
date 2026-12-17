/**
 * The words of the end of the tour that change while they are on show: how long the visitor's journey
 * has lasted and how much traffic the world sent in that time (Part 08, Scene 07).
 */
import type { CueKey } from '../i18n/types';
import type { Params, Translator } from '../i18n/translator';
import { amountOf, clockOf, type ByteUnit, type Reading, transferredBytes } from '../physics/journey';

const UNITS: Record<
	ByteUnit,
	'ending.terabytes' | 'ending.petabytes' | 'ending.exabytes' | 'ending.zettabytes'
> = {
	tb: 'ending.terabytes',
	pb: 'ending.petabytes',
	eb: 'ending.exabytes',
	zb: 'ending.zettabytes'
};

/** A duration in words, such as "18 minutes, 32 seconds": the parts that are not zero. */
export function durationText(t: Translator, seconds: number): string {
	const f = t.format;
	const { hours, minutes, seconds: rest } = clockOf(seconds);
	const parts: string[] = [];
	if (hours) parts.push(f.unit(hours, 'hour', 'long'));
	if (minutes) parts.push(f.unit(minutes, 'minute', 'long'));
	if (rest || !parts.length) parts.push(f.unit(rest, 'second', 'long'));
	try {
		return new Intl.ListFormat(t.locale, { style: 'long', type: 'unit' }).format(parts);
	} catch {
		return parts.join(' ');
	}
}

/** The traffic of so many seconds as a number and its unit, in the plural form that the number needs. */
export function amountParams(t: Translator, seconds: number): { params: Params; count: number } {
	const { unit, value, digits } = amountOf(transferredBytes(seconds));
	return {
		params: { value: t.format.number(value, digits), unit: t.ui(UNITS[unit], {}, value) },
		count: value
	};
}

/** Values for the texts of the counter at the end of the tour. */
export function journeyParams(
	t: Translator,
	key: CueKey,
	reading: Reading
): { params: Params; count?: number; text?: string } {
	switch (key) {
		case 'ending.since':
			return reading.since === 'journey' ? { params: {} } : { params: {}, text: t.ui('ending.arrived') };
		case 'ending.time':
			return { params: { duration: durationText(t, reading.seconds) } };
		case 'ending.amount':
			return amountParams(t, reading.seconds);
		default:
			return { params: {} };
	}
}

/** The texts of the counter that change, for one moment of the journey. */
export const LIVE: readonly CueKey[] = ['ending.since', 'ending.time', 'ending.amount'];

/** The text of a cue of the counter as it reads at one moment. */
export function journeyCue(t: Translator, key: CueKey, reading: Reading): string {
	const { params, count, text } = journeyParams(t, key, reading);
	return text ?? t.cue(key, params, count);
}
