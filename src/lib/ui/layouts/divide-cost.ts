import type { CueKey } from '../../i18n/types';
import type { Layout } from './layout';

/** Rows of the cues of the scene `cost` of Part 08: one entry for each of its cues. */
export const COST_LAYOUT = {
	'cost.question': { row: 1 },
	'cost.budget': { row: 2, figure: 'large' },
	'cost.cube': { row: 1 },
	'cost.empty': { row: 2 },
	'cost.cents': { row: 1 },
	'cost.same': { row: 1 },
	'cost.home': { row: 1 },
	'cost.home-range': { row: 2 },
	'cost.worth': { row: 1 },
	'cost.income': { row: 1 },
	'cost.units': { row: 2, figure: 'medium' },
	'cost.basket': { row: 2 },
	'cost.twenty': { row: 3 },
	'cost.work': { row: 1 },
	'cost.employee': { row: 2 },
	'cost.close': { row: 1 }
} as const satisfies Partial<Record<CueKey, Layout>>;
