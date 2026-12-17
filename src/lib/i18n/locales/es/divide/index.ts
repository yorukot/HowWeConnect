/** Spanish text of Part 08, joined from one file per scene and the atlas, in English catalog order. */
import * as who from './who';
import * as speed from './speed';
import * as cost from './cost';
import * as shape from './shape';
import * as addresses from './addresses';
import * as lastmile from './lastmile';
import * as ending from './ending';
import * as atlas from './atlas';

export const DIVIDE_UI = {
	...who.ui,
	...speed.ui,
	...cost.ui,
	...shape.ui,
	...addresses.ui,
	...lastmile.ui,
	...ending.ui,
	...atlas.ui
} as const;
export const DIVIDE_CUES = {
	...who.cues,
	...speed.cues,
	...cost.cues,
	...shape.cues,
	...addresses.cues,
	...lastmile.cues,
	...ending.cues,
	...atlas.cues
} as const;
export const DIVIDE_SCENES = {
	...who.scenes,
	...speed.scenes,
	...cost.scenes,
	...shape.scenes,
	...addresses.scenes,
	...lastmile.scenes,
	...ending.scenes,
	...atlas.scenes
} as const;
export const DIVIDE_INFO = [
	...who.info,
	...speed.info,
	...cost.info,
	...lastmile.info,
	...shape.info,
	...addresses.info,
	...ending.info,
	...atlas.info
];
