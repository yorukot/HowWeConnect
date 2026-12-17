/**
 * Rows of the text column for the cues of Part 08, one file for each scene, so that the scenes can
 * be written side by side. `Captions.svelte` joins them with those of the parts before.
 */
import { WHO_LAYOUT } from './divide-who';
import { SPEED_LAYOUT } from './divide-speed';
import { COST_LAYOUT } from './divide-cost';
import { SHAPE_LAYOUT } from './divide-shape';
import { ADDRESSES_LAYOUT } from './divide-addresses';
import { LAST_MILE_LAYOUT } from './divide-lastmile';
import { ENDING_LAYOUT } from './divide-ending';

export type { Layout } from './layout';

export const DIVIDE_LAYOUT = {
	...WHO_LAYOUT,
	...SPEED_LAYOUT,
	...COST_LAYOUT,
	...SHAPE_LAYOUT,
	...ADDRESSES_LAYOUT,
	...LAST_MILE_LAYOUT,
	...ENDING_LAYOUT
};
