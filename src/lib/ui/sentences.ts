import type { Translator } from '../i18n/translator';
import type { CueKey } from '../i18n/types';
import type { Step } from '../tour/step';
import { cueParams } from './values';

/** Where the last sentence on show ends, in pixels from the top. Numbers stand below it. */
export const sentencesEnd = (): number =>
	Math.max(
		0,
		...[...document.querySelectorAll('[data-caption].on')].map((el) => {
			const range = document.createRange();
			range.selectNodeContents(el);
			return range.getBoundingClientRect().bottom;
		})
	);

/** Words of a text, also in languages that write without spaces. */
export function wordsOf(text: string, locale: string): number {
	const segments = new Intl.Segmenter(locale, { granularity: 'word' }).segment(text);
	let n = 0;
	for (const s of segments) if (s.isWordLike) n++;
	return n;
}

/** Seconds to read the sentences on show at a stop of a step: a moment to look, and a little for each word. */
export function readingTime(t: Translator, step: Pick<Step, 'stops' | 'cues'>, stop: number): number {
	const at = step.stops[stop];
	if (at === undefined) return 0;
	let words = 0;
	for (const { id, from, to = Infinity } of step.cues)
		if (at >= from && at < to) {
			const { params, count } = cueParams(t, id as CueKey);
			words += wordsOf(t.cue(id as CueKey, params, count).replace(/\[\[|\]\]/g, ''), t.locale);
		}
	return words ? 1.2 + 0.26 * words : 0;
}
