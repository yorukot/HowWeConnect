/**
 * The menu of free exploration (ui/Menu.svelte): every place a visitor can go to outside the tour.
 * The data to explore come first, each with one sentence on what can be done there; the places that
 * were made for the tour follow, smaller.
 *
 * A new place is one line here, and its texts in `i18n/locales/en/ui.ts`. An entry whose way is not
 * built yet has `go: null`: it is listed, but not shown.
 */
import { COUNTRY_SET } from '../earth/atlas';
import { HOME } from '../earth/home';
import { readChoices } from '../earth/layers';
import type { Place } from '../engine/director';
import type { Experience, Status } from '../engine/experience';
import type { UiKey } from '../i18n/types';
import { isUsers } from '../tour/looks';

export type MenuGroup = 'data' | 'tour';

export interface MenuEntry {
	/** Also its `data-place` in the page. */
	readonly id: string;
	readonly group: MenuGroup;
	readonly name: UiKey;
	/** One short sentence on what can be done there. The places of the tour have none. */
	readonly about?: UiKey;
	/** Takes the visitor there; null while that way is not built. */
	readonly go: ((tour: Experience) => void) | null;
	/**
	 * Whether the visitor is there, where its id alone cannot tell: it then comes before the place
	 * whose id matches (`hereIn`).
	 */
	readonly here?: (status: Status) => boolean;
}

/** The groups in the order of the menu, and the text key of each heading. */
export const MENU_GROUPS: readonly { readonly id: MenuGroup; readonly name: UiKey }[] = [
	{ id: 'data', name: 'menu.data' },
	{ id: 'tour', name: 'menu.tour' }
];

const visit = (place: Place) => (tour: Experience) => tour.visit(place);

/** The Earth home with one of the colourings of the countries on (earth/atlas.ts). */
const countriesOn = (status: Status) =>
	status.view === HOME && (readChoices(status.choices)[COUNTRY_SET.id] ?? 0) > 0;

export const MENU: readonly MenuEntry[] = [
	{ id: 'earth', group: 'data', name: 'explore.earth', about: 'menu.earth.about', go: visit('earth') },
	{
		id: 'countries',
		group: 'data',
		name: 'menu.countries',
		about: 'menu.countries.about',
		go: (tour) => tour.exploreCountries(),
		here: countriesOn
	},
	{
		id: 'networks',
		group: 'data',
		name: 'explore.networks',
		about: 'menu.networks.about',
		go: (tour) => tour.exploreNetwork()
	},
	{ id: 'addresses', group: 'data', name: 'menu.addresses', about: 'menu.addresses.about', go: null },
	{ id: 'users', group: 'data', name: 'explore.users', about: 'menu.users.about', go: visit('users') },
	{ id: 'plates', group: 'data', name: 'explore.plates', about: 'menu.plates.about', go: visit('plates') },
	{ id: 'travel', group: 'tour', name: 'explore.travel', go: visit('travel') },
	{ id: 'ocean', group: 'tour', name: 'explore.ocean', go: visit('ocean') },
	{ id: 'remote', group: 'tour', name: 'explore.remote', go: visit('remote') },
	{ id: 'space', group: 'tour', name: 'explore.space', go: visit('space') },
	{ id: 'system', group: 'tour', name: 'explore.system', go: visit('system') },
	{ id: 'drive', group: 'tour', name: 'explore.drive', go: visit('drive') }
];

/** The entries that can be chosen. */
export const ready = (entries: readonly MenuEntry[] = MENU): MenuEntry[] =>
	entries.filter((entry) => entry.go !== null);

/** Where the visitor is, as the ids of the places say it: the topic, the tables of people, or the subject. */
export const whereIs = (status: Status): string =>
	status.topic ?? (status.look && isUsers(status.look) ? 'users' : status.subject);

/** The id of the entry that the visitor is at, or null where none of them is. */
export function hereIn(status: Status, entries: readonly MenuEntry[] = MENU): string | null {
	const shown = ready(entries);
	const own = shown.find((entry) => entry.here?.(status));
	if (own) return own.id;
	const at = whereIs(status);
	return shown.find((entry) => entry.id === at)?.id ?? null;
}
