import type { CueKey } from '../../i18n/types';
import type { Layout } from './layout';

/** Rows of the cues of the scene `shape` of Part 08: one entry for each of its cues. */
export const SHAPE_LAYOUT = {
	// Google, and what a network is
	'shape.website': { row: 1 },
	'shape.network': { row: 2 },
	'shape.as': { row: 1 },
	'shape.many': { row: 2 },
	// Its neighbours
	'shape.link': { row: 1 },
	'shape.anchor': { row: 2 },
	'shape.neighbors': { row: 1 },
	'shape.not-cable': { row: 2 },
	// Two links and more
	'shape.two': { row: 1 },
	'shape.unseen': { row: 2 },
	'shape.ring': { row: 1 },
	'shape.all': { row: 1 },
	'shape.registered': { row: 2 },
	// Without geography
	'shape.question': { row: 1 },
	'shape.answer': { row: 2 },
	'shape.layout': { row: 1 },
	'shape.google': { row: 2 }
} as const satisfies Partial<Record<CueKey, Layout>>;
