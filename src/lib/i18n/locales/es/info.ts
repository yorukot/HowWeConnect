/**
 * Text of the notes panel in Spanish, in parts of up to about twenty headed sections each. Ids,
 * link targets and {placeholders} are those of the English text.
 */
import type { InfoSection } from '../../types';
import { DIVIDE_INFO } from './divide';
import { info1 } from './info-1';
import { info2 } from './info-2';
import { info3 } from './info-3';
import { info4 } from './info-4';
import { info5 } from './info-5';
import { info6 } from './info-6';
import { info7 } from './info-7';

export const info: readonly InfoSection[] = [
	...info1,
	...info2,
	...info3,
	...info4,
	...info5,
	...info6,
	...info7,
	// Part 08, one file for each scene.
	...DIVIDE_INFO
];
