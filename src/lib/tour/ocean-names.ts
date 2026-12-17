/** Names around one fiber and its light, for the tour and for free exploration. */
import type { Mark } from './step';

type Name = Omit<Mark, 'from' | 'to'>;

/** The name of the core stands outside the glass. On tall windows the fiber runs down the page. */
export const FIBER_NAMES: readonly Name[] = [
	{ id: 'core', at: 'fiber:core', on: 'wide', reach: 4.2 },
	{ id: 'core', at: 'fiber:core', on: 'tall', side: 'left', reach: 3.6 },
	{ id: 'cladding', at: 'fiber:cladding' },
	{ id: 'coating', at: 'fiber:coating' }
];

/**
 * Each of the three stands twice, for wide and for tall windows: there the light runs down the page, so
 * names go to the right of it.
 */
export const SIGNAL_NAMES: readonly Name[] = [
	{ id: 'signals', at: 'fiber:signals', on: 'wide' },
	{ id: 'signals', at: 'fiber:signals', on: 'tall', side: 'right' },
	{ id: 'one-fiber', at: 'fiber:one', on: 'wide' },
	{ id: 'one-fiber', at: 'fiber:one', on: 'tall', side: 'right' },
	{ id: 'illustrative-light', at: 'fiber:below', on: 'wide', flat: 'plain' },
	{ id: 'illustrative-light', at: 'fiber:after', on: 'tall', flat: 'plain' }
];
