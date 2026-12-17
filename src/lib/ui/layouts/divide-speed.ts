import type { CueKey } from '../../i18n/types';
import type { Layout } from './layout';

/**
 * Rows of the cues of the scene `speed` of Part 08: one entry for each of its cues. A sentence that
 * follows another in the same picture stands under it; the next picture starts again at the top.
 *
 * All sentences of a step share one grid, and a hidden sentence keeps its room. So that the second
 * sentence of a picture follows the first without a gap whatever their lengths, only one first
 * sentence sets the height of row 1: the first sentences of the other pictures span into the rows
 * below it, and the second sentences span the rows that those may need. A grid gives the extra height
 * of a spanning sentence to the rows without a sentence of their own first, so row 2 takes it.
 *
 * In the steps with two pictures of two sentences (`speed-fixed`, the first and third pictures of
 * `speed-race`): row 1 holds the first sentence of the first picture; row 2, spanning into row 3, the
 * second; the first sentence of the other picture spans rows 1 and 2, and its second stands in row 3.
 * Single sentences span all three rows and set none of them.
 */
export const SPEED_LAYOUT = {
	'speed.question': { row: 1 },
	'speed.fixed': { row: 2, span: 2 },
	'speed.tests': { row: 1, span: 2 },
	'speed.half': { row: 3 },
	'speed.mobile': { row: 1 },
	'speed.faster': { row: 2 },
	'speed.upload': { row: 1 },
	'speed.latency': { row: 1 },
	'speed.game': { row: 1 },
	'speed.same': { row: 2, span: 2 },
	'speed.first': { row: 1, span: 3 },
	'speed.last': { row: 1, span: 2 },
	'speed.ideal': { row: 3 },
	'speed.pay': { row: 1, span: 3 }
} as const satisfies Partial<Record<CueKey, Layout>>;
