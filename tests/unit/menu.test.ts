import { describe, expect, it } from 'vitest';
import { COUNTRY_SET } from '#lib/earth/atlas.ts';
import { HOME } from '#lib/earth/home.ts';
import type { Experience, Status } from '#lib/engine/experience.ts';
import { en } from '#lib/i18n/locales/en/index.ts';
import { TOPICS } from '#lib/tour/explore.ts';
import { hereIn, MENU, MENU_GROUPS, ready, whereIs } from '#lib/ui/menu.ts';

const ui: Record<string, unknown> = en.ui;
const ids = (group: string) => MENU.filter((entry) => entry.group === group).map((entry) => entry.id);

/** What the status says of where the visitor is; the rest does not matter here. */
const at = (where: Partial<Status>): Status =>
	({ subject: 'earth', topic: null, look: null, view: HOME, choices: '', ...where }) as Status;

describe('the menu of Explore', () => {
	it('lists the data to explore first, and the places of the tour after them', () => {
		expect(MENU_GROUPS.map((group) => group.id)).toEqual(['data', 'tour']);
		expect(ids('data')).toEqual(['earth', 'countries', 'networks', 'addresses', 'users', 'plates']);
		expect(ids('tour')).toEqual(['travel', 'ocean', 'remote', 'space', 'system', 'drive']);
		// In one block each, in the order of the groups.
		expect(MENU.map((entry) => entry.group)).toEqual([
			...ids('data').map(() => 'data'),
			...ids('tour').map(() => 'tour')
		]);
		expect(new Set(MENU.map((entry) => entry.id)).size).toBe(MENU.length);
	});

	it('has a name for every entry and its heading, and one short sentence for the data', () => {
		for (const { name } of MENU_GROUPS) expect(ui[name], name).toMatch(/\S/);
		for (const entry of MENU) {
			expect(ui[entry.name], entry.id).toEqual(expect.stringMatching(/\S/));
			if (entry.group === 'data') {
				const about = ui[entry.about!];
				expect(about, entry.id).toEqual(expect.stringMatching(/^\S.*\.$/));
				expect((about as string).length, entry.id).toBeLessThanOrEqual(110);
				// The menu fills in nothing.
				expect(about, entry.id).not.toMatch(/[{}]/);
			} else expect(entry.about, entry.id).toBeUndefined();
		}
		for (const key of ['menu.title', 'menu.close', 'explore.places']) expect(ui[key], key).toMatch(/\S/);
	});

	it('shows only the places whose way is built', () => {
		expect(MENU.filter((entry) => !entry.go).map((entry) => entry.id)).toEqual(['addresses']);
		expect(ready().map((entry) => entry.id)).toEqual(
			MENU.map((e) => e.id).filter((id) => id !== 'addresses')
		);
	});

	it('leads to every topic of Explore', () => {
		for (const topic of Object.keys(TOPICS)) expect(ready().map((entry) => entry.id)).toContain(topic);
	});

	it('takes the visitor where each entry says', () => {
		const calls: string[] = [];
		const tour = {
			visit: (place: string) => calls.push(`visit ${place}`),
			exploreCountries: () => calls.push('countries'),
			exploreNetwork: () => calls.push('networks')
		} as unknown as Experience;
		for (const entry of ready()) entry.go!(tour);
		expect(calls).toEqual([
			'visit earth',
			'countries',
			'networks',
			'visit users',
			'visit plates',
			'visit travel',
			'visit ocean',
			'visit remote',
			'visit space',
			'visit system',
			'visit drive'
		]);
	});

	it('knows where the visitor is', () => {
		expect(hereIn(at({}))).toBe('earth');
		// The Earth home with the countries coloured is the place of the countries.
		expect(hereIn(at({ choices: `cables:1 ${COUNTRY_SET.id}:1` }))).toBe('countries');
		expect(hereIn(at({ choices: `cables:1 ${COUNTRY_SET.id}:0` }))).toBe('earth');
		expect(hereIn(at({ topic: 'networks', view: 'network-map' }))).toBe('networks');
		expect(hereIn(at({ topic: 'ocean', view: 'ocean-x' }))).toBe('ocean');
		expect(hereIn(at({ subject: 'plates', look: { by: 'people' } }))).toBe('users');
		expect(hereIn(at({ subject: 'plates', look: { by: 'content', network: 'mobile' } }))).toBe('plates');
		expect(hereIn(at({ subject: 'system', view: '' }))).toBe('system');
		expect(hereIn(at({ subject: 'drive', view: '' }))).toBe('drive');
		// Somewhere no entry stands for, such as a craft of the tour.
		expect(whereIs(at({ subject: 'craft', view: '' }))).toBe('craft');
		expect(hereIn(at({ subject: 'craft', view: '' }))).toBeNull();
		// An entry that is not shown is never where the visitor is.
		expect(
			hereIn(
				at({}),
				MENU.filter((entry) => entry.id !== 'earth')
			)
		).toBeNull();
	});
});
