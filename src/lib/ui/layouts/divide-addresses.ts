import type { CueKey } from '../../i18n/types';
import type { Layout } from './layout';

/** Rows of the cues of the scene `addresses` of Part 08: one entry for each of its cues. */
export const ADDRESSES_LAYOUT = {
	'addresses.need': { row: 1 },
	'addresses.count': { row: 2, figure: 'title', wide: true },
	'addresses.exist': { row: 3 },
	'addresses.curve': { row: 1 },
	'addresses.public': { row: 1 },
	'addresses.reserved': { row: 2 },
	'addresses.history': { row: 1 },
	'addresses.registries': { row: 1 },
	'addresses.uneven': { row: 1 },
	'addresses.us': { row: 2 },
	'addresses.dod': { row: 2 },
	'addresses.question': { row: 1 },
	'addresses.apple': { row: 2 },
	'addresses.four': { row: 2 },
	'addresses.amazon': { row: 1 },
	'addresses.out': { row: 1 },
	'addresses.pools': { row: 2 },
	'addresses.sharing': { row: 1 },
	'addresses.nat': { row: 2 },
	'addresses.v6': { row: 1 },
	'addresses.v6-96': { row: 2 },
	'addresses.v6-80': { row: 2 },
	'addresses.v6-64': { row: 2 },
	'addresses.v6-all': { row: 1 },
	'addresses.v6-handed': { row: 2 },
	'addresses.v6-imagine': { row: 3 },
	'addresses.transition': { row: 1 },
	'addresses.capable': { row: 2 },
	'addresses.nobody': { row: 1 }
} as const satisfies Partial<Record<CueKey, Layout>>;
