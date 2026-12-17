import type { CueKey } from '../../i18n/types';
import type { Layout } from './layout';

/** Rows of the cues of the scene `lastmile` of Part 08: one entry for each of its cues. */
export const LAST_MILE_LAYOUT = {
	'lastmile.beyond': { row: 1 },
	'lastmile.beyond-count': { row: 2 },
	'lastmile.within': { row: 1 },
	'lastmile.within-count': { row: 2 },
	'lastmile.phone': { row: 1 },
	'lastmile.reasons': { row: 1 },
	'lastmile.signal': { row: 1 }
} as const satisfies Partial<Record<CueKey, Layout>>;
