/**
 * Notes in Traditional Chinese (Taiwan), with the section order, ids, link targets
 * and {placeholders} of `../en/info.ts`.
 */
import type { InfoSection } from '../../types';
import { info1 } from './info-1';
import { info2 } from './info-2';
import { info3 } from './info-3';
import { info4 } from './info-4';
import { info5 } from './info-5';
import { info6 } from './info-6';
import { info7 } from './info-7';
import { DIVIDE_INFO } from './divide';

export const info: readonly InfoSection[] = [
	...info1,
	...info2,
	...info3,
	...info4,
	...info5,
	...info6,
	...info7,
	// Part 08, including the Internet Atlas.
	...DIVIDE_INFO
];
