/** What the legends of the layers of the Earth home say, with their placeholders filled. */
import type { Formats } from '../i18n/formats';
import type { Params } from '../i18n/translator';
import type { UiKey } from '../i18n/types';

/**
 * The placeholders of the sentence of a legend.
 * @param now milliseconds since 1970 of the visitor's clock
 */
export function legendParams(note: UiKey, f: Formats, now: number): Params {
	switch (note) {
		case 'layer.daylight.about':
		case 'layer.daylight.brief':
			// To the minute, as the clock of the satellites says it.
			return { moment: f.moment(Math.floor(now / 60_000) * 60_000) };
		default:
			return {};
	}
}
