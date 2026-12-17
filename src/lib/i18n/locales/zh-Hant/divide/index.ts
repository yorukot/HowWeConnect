/**
 * Part 08 in Traditional Chinese, joined from one file per scene in the English order. The atlas of
 * the Earth home (`../../en/divide/atlas.ts`) is not translated yet, so it shows in English.
 */
import type { Catalog, InfoSection } from '../../../types';
import * as who from './who';
import * as speed from './speed';
import * as cost from './cost';
import * as shape from './shape';
import * as addresses from './addresses';
import * as lastmile from './lastmile';
import * as ending from './ending';

export const DIVIDE_UI: Catalog['ui'] = {
	...who.ui,
	...speed.ui,
	...cost.ui,
	...shape.ui,
	...addresses.ui,
	...lastmile.ui,
	...ending.ui
};
export const DIVIDE_CUES: Catalog['narrative']['cues'] = {
	...who.cues,
	...speed.cues,
	...cost.cues,
	...shape.cues,
	...addresses.cues,
	...lastmile.cues,
	...ending.cues
};
export const DIVIDE_SCENES: Catalog['narrative']['scenes'] = {
	...who.scenes,
	...speed.scenes,
	...cost.scenes,
	...shape.scenes,
	...addresses.scenes,
	...lastmile.scenes,
	...ending.scenes
};
export const DIVIDE_INFO: readonly InfoSection[] = [
	...who.info,
	...speed.info,
	...cost.info,
	...lastmile.info,
	...shape.info,
	...addresses.info,
	...ending.info
];
