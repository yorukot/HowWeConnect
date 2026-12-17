import type { CueKey } from '../../i18n/types';
import type { Layout } from './layout';

/** Rows of the cues of Scene 07, the end of the tour. */
export const ENDING_LAYOUT = {
	'ending.you': { row: 1 },
	'ending.since': { row: 1, live: true },
	'ending.all': { row: 1 },
	'ending.time': { row: 2, figure: 'medium', live: true, wrap: true },
	'ending.transferred': { row: 3 },
	'ending.amount': { row: 4, figure: 'large', wide: true, live: true },
	'ending.message': { row: 1 },
	'ending.photograph': { row: 2 },
	'ending.idea': { row: 3 },
	'ending.together': { row: 1, span: 3 },
	'ending.internet': { row: 1, span: 3, figure: 'title' }
} as const satisfies Partial<Record<CueKey, Layout>>;
