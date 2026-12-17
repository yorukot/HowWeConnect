import type { CueKey } from '../../i18n/types';
import type { Layout } from './layout';

/** Rows of the cues of the scene `cost` of Part 08: one entry for each of its cues. */
export const COST_LAYOUT = {
	'cost.basket': { row: 1 },
	'cost.twenty': { row: 2 },
	'cost.work': { row: 1 },
	'cost.employee': { row: 2 },
	'cost.close': { row: 1 }
} as const satisfies Partial<Record<CueKey, Layout>>;
