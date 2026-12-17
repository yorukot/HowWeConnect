import type { CueKey } from '../../i18n/types';
import type { Layout } from './layout';

/** Rows of the cues of the scene `who` of Part 08: one entry for each of its cues. */
export const WHO_LAYOUT = {
	'who.question': { row: 1 },
	'who.online': { row: 1 },
	'who.offline': { row: 2 },
	'who.past': { row: 1 },
	'who.start': { row: 2 },
	'who.spread': { row: 1, span: 2 },
	'who.today': { row: 1 }
} as const satisfies Partial<Record<CueKey, Layout>>;
