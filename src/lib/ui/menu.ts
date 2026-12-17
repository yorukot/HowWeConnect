/**
 * The menu of free exploration (ui/Menu.svelte). The data to explore come first, each with one
 * sentence on what can be done there. The tour follows, part by part: a part plays the tour from its
 * beginning, and under it are the ways into Explore that it made, such as the views of its topic.
 *
 * A new place to explore is one line in `MENU`, and its texts in `i18n/locales/en/ui.ts`. One whose way
 * is not built yet has `go: null`: it is listed, but not shown. The parts follow `CHAPTERS` by
 * themselves, and a part that is a topic of Explore lists its views by itself.
 */
import { COUNTRY_SET } from '../earth/atlas';
import { HOME } from '../earth/home';
import { readChoices } from '../earth/layers';
import type { Place } from '../engine/director';
import type { Experience, Status } from '../engine/experience';
import type { UiKey } from '../i18n/types';
import { isTopic, TOPICS, type TopicId } from '../tour/explore';
import { isUsers, type Look } from '../tour/looks';
import { CHAPTERS, type ChapterId } from '../tour/sequence';
import { FAMILIES } from './tables';

export interface MenuEntry {
	/** Also its `data-place` in the page. */
	readonly id: string;
	readonly name: UiKey;
	/** One short sentence on what can be done there. */
	readonly about: UiKey;
	/** Takes the visitor there; null while that way is not built. */
	readonly go: ((tour: Experience) => void) | null;
	/**
	 * Whether the visitor is there, where its id alone cannot tell: it then comes before the place
	 * whose id matches (`hereIn`).
	 */
	readonly here?: (status: Status) => boolean;
}

const visit = (place: Place) => (tour: Experience) => tour.visit(place);

/** The Earth home with one of the colourings of the countries on (earth/atlas.ts). */
const countriesOn = (status: Status) =>
	status.view === HOME && (readChoices(status.choices)[COUNTRY_SET.id] ?? 0) > 0;

/** The data to explore, in the order of the menu. */
export const MENU: readonly MenuEntry[] = [
	{ id: 'earth', name: 'explore.earth', about: 'menu.earth.about', go: visit('earth') },
	{
		id: 'countries',
		name: 'menu.countries',
		about: 'menu.countries.about',
		go: (tour) => tour.exploreCountries(),
		here: countriesOn
	},
	{
		id: 'networks',
		name: 'explore.networks',
		about: 'menu.networks.about',
		go: (tour) => tour.exploreNetwork()
	},
	{ id: 'addresses', name: 'menu.addresses', about: 'menu.addresses.about', go: null },
	{ id: 'users', name: 'explore.users', about: 'menu.users.about', go: visit('users') },
	{ id: 'plates', name: 'explore.plates', about: 'menu.plates.about', go: visit('plates') }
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

// ── The tour ─────────────────────────────────────────────────────────────────

/** A way into Explore that a part of the tour made: a place, one of its tables, or a view of its topic. */
export interface MenuLink {
	/** Also its `data-view` in the page. */
	readonly id: string;
	readonly name: UiKey;
	readonly go: (tour: Experience) => void;
	readonly here: (status: Status) => boolean;
	/** Where it is the way into a whole place of Explore: the id of that place, its `data-place`. */
	readonly place?: string;
}

export interface TourPart {
	readonly id: ChapterId;
	/** Its number, from 1. */
	readonly n: number;
	/** The index of its first step, where the tour plays it from. */
	readonly start: number;
	readonly links: readonly MenuLink[];
}

/** A place of its own, which the tour shows and Explore keeps. */
const placeLink = (id: 'drive' | 'system'): MenuLink => ({
	id,
	name: `explore.${id}`,
	go: visit(id),
	here: (status) => whereIs(status) === id,
	place: id
});

/** One table of the hundred drives; `kinds` are the looks that count as this table. */
const tableLink = (id: string, look: Look, kinds: readonly string[] = [look.by]): MenuLink => ({
	id: `table-${id}`,
	name: `table.${id}` as UiKey,
	go: (tour) => tour.look(look),
	here: (status) =>
		status.subject === 'plates' &&
		!!status.look &&
		isUsers(status.look) === isUsers(look) &&
		kinds.includes(status.look.by)
});

/** Every view of a topic; with `place`, its first view is also the way into the whole topic. */
const viewLinks = (topic: TopicId, place = false): MenuLink[] =>
	TOPICS[topic].groups
		.flatMap(({ views }) => views)
		.map(({ id }, i) => ({
			id,
			name: `view.${id}` as UiKey,
			go: (tour: Experience) => (i === 0 ? tour.visit(topic) : tour.open(id)),
			here: (status: Status) => status.topic === topic && status.view === id,
			...(place && i === 0 && { place: topic })
		}));

/**
 * What each part leads to in Explore, where it is not simply the views of the topic of the same name.
 * The digital divide has the countries and the end has the Earth: both are among the data above.
 */
const LINKS: Partial<Record<ChapterId, () => MenuLink[]>> = {
	scale: () => [placeLink('drive'), placeLink('system')],
	online: () =>
		(['content', 'apps', 'owners'] as const).map((by) => tableLink(by, { by, network: 'mobile' })),
	users: () => FAMILIES.map(({ id, members }) => tableLink(id, { by: members[0]! }, members)),
	travel: () => viewLinks('travel', true),
	ocean: () => viewLinks('ocean', true),
	remote: () => viewLinks('remote', true),
	space: () => viewLinks('space', true),
	// The map of networks is among the data; here it is its view.
	networks: () => viewLinks('networks')
};

export const TOUR_PARTS: readonly TourPart[] = CHAPTERS.map(({ id, start }, i) => ({
	id,
	n: i + 1,
	start,
	links: LINKS[id]?.() ?? (isTopic(id) ? viewLinks(id) : [])
}));
