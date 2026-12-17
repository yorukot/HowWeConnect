import type { CueKey } from '../../i18n/types';
import type { Layout } from './layout';

/** Rows of the cues of the scene `lastmile` of Part 08: one entry for each of its cues. */
export const LAST_MILE_LAYOUT = {
	'lastmile.cables': { row: 1 },
	'lastmile.satellites': { row: 2 },
	'lastmile.networks': { row: 3 },
	// The question takes the place of the three lines before it.
	'lastmile.question': { row: 1, span: 3 },
	'lastmile.beyond': { row: 1 },
	'lastmile.beyond-count': { row: 2 },
	'lastmile.within': { row: 1 },
	'lastmile.within-count': { row: 2 },
	'lastmile.price': { row: 1 },
	'lastmile.phone': { row: 2 },
	'lastmile.power': { row: 1 },
	'lastmile.reasons': { row: 2 },
	'lastmile.access': { row: 1, span: 2 },
	'lastmile.signal': { row: 1 }
} as const satisfies Partial<Record<CueKey, Layout>>;
