import { describe, expect, it } from 'vitest';
import { COUNTRY_SET } from '#lib/earth/atlas.ts';
import { HOME } from '#lib/earth/home.ts';
import type { Experience, Status } from '#lib/engine/experience.ts';
import { en } from '#lib/i18n/locales/en/index.ts';
import { firstView, TOPICS } from '#lib/tour/explore.ts';
import { CHAPTERS } from '#lib/tour/sequence.ts';
import { hereIn, MENU, ready, TOUR_PARTS, whereIs } from '#lib/ui/menu.ts';

const ui: Record<string, unknown> = en.ui;

/** What the status says of where the visitor is; the rest does not matter here. */
const at = (where: Partial<Status>): Status =>
	({ subject: 'earth', topic: null, look: null, view: HOME, choices: '', ...where }) as Status;

/** A tour that writes down what it is asked to do. */
function recorder(): { tour: Experience; calls: string[] } {
	const calls: string[] = [];
	const tour = {
		visit: (place: string) => calls.push(`visit ${place}`),
		open: (view: string) => calls.push(`open ${view}`),
		look: (look: { by: string; network?: string }) =>
			calls.push(`look ${look.by} ${look.network ?? ''}`.trim()),
		exploreCountries: () => calls.push('countries'),
		exploreNetwork: () => calls.push('networks')
	} as unknown as Experience;
	return { tour, calls };
}

describe('the data in the menu of Explore', () => {
	it('come in their order, with the Earth first', () => {
		expect(MENU.map((entry) => entry.id)).toEqual([
			'earth',
			'countries',
			'networks',
			'addresses',
			'users',
			'plates'
		]);
		expect(new Set(MENU.map((entry) => entry.id)).size).toBe(MENU.length);
	});

	it('each have a name and one short sentence', () => {
		for (const key of [
			'menu.title',
			'menu.close',
			'menu.data',
			'menu.tour',
			'menu.tour.about',
			'explore.places'
		])
			expect(ui[key], key).toMatch(/\S/);
		for (const entry of MENU) {
			expect(ui[entry.name], entry.id).toEqual(expect.stringMatching(/\S/));
			const about = ui[entry.about];
			expect(about, entry.id).toEqual(expect.stringMatching(/^\S.*\.$/));
			expect((about as string).length, entry.id).toBeLessThanOrEqual(110);
			// The menu fills in nothing.
			expect(about, entry.id).not.toMatch(/[{}]/);
		}
	});

	it('show only what can be reached', () => {
		expect(MENU.filter((entry) => !entry.go).map((entry) => entry.id)).toEqual(['addresses']);
		expect(ready().map((entry) => entry.id)).toEqual(['earth', 'countries', 'networks', 'users', 'plates']);
	});

	it('take the visitor where each says', () => {
		const { tour, calls } = recorder();
		for (const entry of ready()) entry.go!(tour);
		expect(calls).toEqual(['visit earth', 'countries', 'networks', 'visit users', 'visit plates']);
	});

	it('know where the visitor is', () => {
		expect(hereIn(at({}))).toBe('earth');
		// The Earth home with the countries coloured is the place of the countries.
		expect(hereIn(at({ choices: `cables:1 ${COUNTRY_SET.id}:1` }))).toBe('countries');
		expect(hereIn(at({ choices: `cables:1 ${COUNTRY_SET.id}:0` }))).toBe('earth');
		expect(hereIn(at({ topic: 'networks', view: 'network-map' }))).toBe('networks');
		expect(hereIn(at({ subject: 'plates', look: { by: 'people' } }))).toBe('users');
		expect(hereIn(at({ subject: 'plates', look: { by: 'content', network: 'mobile' } }))).toBe('plates');
		// The places of the tour are not among the data.
		expect(hereIn(at({ topic: 'ocean', view: 'cable' }))).toBeNull();
		expect(whereIs(at({ subject: 'drive', view: '' }))).toBe('drive');
		expect(hereIn(at({ subject: 'drive', view: '' }))).toBeNull();
		// An entry that is not shown is never where the visitor is.
		expect(
			hereIn(
				at({}),
				MENU.filter((entry) => entry.id !== 'earth')
			)
		).toBeNull();
	});
});

describe('the tour in the menu of Explore', () => {
	const links = TOUR_PARTS.flatMap((part) => part.links);

	it('lists every part in the order of the tour, from its first step', () => {
		expect(TOUR_PARTS.map((part) => part.id)).toEqual(CHAPTERS.map((chapter) => chapter.id));
		expect(TOUR_PARTS.map((part) => part.n)).toEqual(CHAPTERS.map((_, i) => i + 1));
		expect(TOUR_PARTS.map((part) => part.start)).toEqual(CHAPTERS.map((chapter) => chapter.start));
		for (const part of TOUR_PARTS) expect(ui[`chapter.${part.id}`], part.id).toMatch(/\S/);
	});

	it('gives each part the ways into Explore that it made, each with a name', () => {
		const ids = (id: string) => TOUR_PARTS.find((part) => part.id === id)?.links.map((link) => link.id);
		expect(ids('scale')).toEqual(['drive', 'system']);
		expect(ids('online')).toEqual(['table-content', 'table-apps', 'table-owners']);
		expect(ids('users')).toEqual(['table-people', 'table-connections', 'table-requests', 'table-crawlers']);
		// Every view of every topic, under the part of the same name.
		for (const [topic, { groups }] of Object.entries(TOPICS))
			expect(ids(topic), topic).toEqual(groups.flatMap(({ views }) => views.map((view) => view.id)));
		for (const link of links) expect(ui[link.name], link.id).toEqual(expect.stringMatching(/\S/));
		// No two ways have the same id, nor the same name as one of the data.
		expect(new Set(links.map((link) => link.id)).size).toBe(links.length);
		const names = new Set(MENU.map((entry) => ui[entry.name]));
		for (const link of links) expect(names.has(ui[link.name]), link.id).toBe(false);
	});

	it('marks the ways into whole places of Explore, once each', () => {
		const places = links.flatMap((link) => (link.place ? [link.place] : []));
		expect(places).toEqual(['drive', 'system', 'travel', 'ocean', 'remote', 'space']);
		for (const topic of ['travel', 'ocean', 'remote', 'space'] as const)
			expect(links.find((link) => link.place === topic)!.id).toBe(firstView(topic).id);
		// Every topic of Explore can be reached, from the data or from the tour.
		const reached = new Set([...ready().map((entry) => entry.id), ...places]);
		for (const topic of Object.keys(TOPICS)) expect(reached, topic).toContain(topic);
	});

	it('take the visitor to each place, table and view', () => {
		const { tour, calls } = recorder();
		const go = (id: string) => {
			calls.length = 0;
			links.find((link) => link.id === id)!.go(tour);
			return calls[0];
		};
		expect(go('drive')).toBe('visit drive');
		expect(go('system')).toBe('visit system');
		expect(go('table-owners')).toBe('look owners mobile');
		expect(go('table-requests')).toBe('look pages');
		expect(go(firstView('ocean').id)).toBe('visit ocean');
		expect(go('longest')).toBe('open longest');
		expect(go('network-map')).toBe('visit networks');
	});

	it('knows which of them the visitor is at', () => {
		const here = (status: Status) => links.filter((link) => link.here(status)).map((link) => link.id);
		expect(here(at({}))).toEqual([]);
		expect(here(at({ subject: 'drive', view: '' }))).toEqual(['drive']);
		expect(here(at({ subject: 'system', view: '' }))).toEqual(['system']);
		expect(here(at({ topic: 'ocean', view: 'longest', subject: 'cable' }))).toEqual(['longest']);
		expect(here(at({ subject: 'plates', look: { by: 'apps', network: 'fixed' } }))).toEqual(['table-apps']);
		expect(here(at({ subject: 'plates', look: { by: 'sims' } }))).toEqual(['table-connections']);
		expect(here(at({ subject: 'plates', look: { by: 'plain', network: 'both' } }))).toEqual([]);
	});
});
