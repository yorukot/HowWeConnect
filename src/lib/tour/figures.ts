/**
 * Numbers that run beside a scene while something in it is counted or measured.
 *
 * A step says which numbers belong to a moment. They carry a meaning and a value, never a text:
 * the interface adds the label and the unit in the language of the visitor.
 */
import type { UiKey } from '../i18n/types';

/**
 * Names of units as `Intl` knows them, a plain count, a rate with the abbreviation that people read, or a
 * year, which is written without the separator of thousands.
 */
export type FigureUnit =
	| 'count'
	| 'degree'
	| 'percent'
	| 'kilometer'
	| 'millisecond'
	| 'second'
	| 'minute'
	| 'terabits'
	| 'megabits'
	| 'year';

export interface Figure {
	label: UiKey;
	value: number;
	unit: FigureUnit;
	digits?: number;
	/** The value is a lower bound and stands at it: a plus follows it. */
	atLeast?: boolean;
	/** A short remark below the number, such as the rate at which time passes. */
	note?: UiKey;
	/** Says what kind of picture stands beside the number, on a line of its own below the note. */
	remark?: UiKey;
}

/** What a step shows beside its scene at one moment. */
export interface Measures {
	figures?: readonly Figure[];
	/** Depth of the camera below the sea in metres, on a scale beside the picture. */
	depth?: number | null;
}
