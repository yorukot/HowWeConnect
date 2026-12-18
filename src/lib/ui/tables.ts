/**
 * What the panel beside the hundred drives says, for any table that can be chosen there.
 * The component only lays this out.
 */
import usage from '../data/users.json';
import type { Translator } from '../i18n/translator';
import type { UiKey } from '../i18n/types';
import type { UnitGroup } from '../stats/plate';
import type { UsersLook } from '../stats/users';
import { canPick, type Look } from '../tour/looks';

/** A button that leads to another table. */
export interface Option {
	readonly label: UiKey;
	readonly on: boolean;
	readonly look: Look;
}

export interface Row {
	readonly id: string;
	readonly name: string;
	/** Percent in each column. Both columns in the comparison count people and bots. */
	readonly shares: readonly number[];
	readonly printed: readonly string[];
	/** What can be said about the group once it is chosen. */
	readonly notes: readonly string[];
}

export interface Panel {
	readonly title: UiKey;
	/** What the tables divide, and the tables themselves. */
	readonly asks: UiKey;
	readonly tables: readonly Option[];
	/** Other counts of the same kind, and what tells them apart. */
	readonly differ: UiKey;
	readonly variants: readonly Option[];
	/** What is counted, where and when, if every table counts something else. */
	readonly about: string;
	readonly caption: UiKey;
	readonly columns: readonly { readonly id: string; readonly label: UiKey }[];
	readonly rows: readonly Row[];
	/** Groups can be picked out, and formed again. */
	readonly pick: boolean;
	/** Words of the button that brings the whole picture back. */
	readonly whole: UiKey;
}

export const groupName = (t: Translator, id: string): string => t.ui(`users.${id}` as UiKey);

/**
 * The share that stands beside a group of drives: as the source gives it, or in whole
 * percentages, but not for small groups, where a hundredth would be a guess.
 */
export const shareOf = (t: Translator, { share, digits }: Pick<UnitGroup, 'share' | 'digits'>): string =>
	t.format.percent(share / 100, digits ?? (share < 2.95 ? 1 : 0));

type UsersTable = Exclude<UsersLook['by'], 'plain' | 'both'>;

const SOURCE = {
	people: 'people-online',
	connections: 'mobile-connections',
	sims: 'belgium-sims',
	data: 'belgium-data',
	pages: 'page-requests',
	files: 'all-requests',
	crawlers: 'crawler-purpose'
} as const satisfies Record<UsersTable, keyof typeof usage.distributions>;

export const FAMILIES: readonly { readonly id: string; readonly members: readonly UsersLook['by'][] }[] = [
	{ id: 'people', members: ['people'] },
	{ id: 'connections', members: ['connections', 'sims', 'data'] },
	{ id: 'requests', members: ['pages', 'files', 'both'] },
	{ id: 'crawlers', members: ['crawlers'] }
];

interface Amount {
	readonly value: number;
	readonly scale: number;
	readonly digits: number;
}

export function panelOf(t: Translator, look: Look): Panel {
	const f = t.format;
	const by = look.by === 'plain' ? 'people' : look.by;
	const columns: readonly UsersTable[] = by === 'both' ? ['pages', 'files'] : [by];
	const family = FAMILIES.find(({ members }) => members.includes(by))!;
	const tables = columns.map((id) => usage.distributions[SOURCE[id]]);
	const year = (id: UsersTable) => usage.distributions[SOURCE[id]].period.slice(-4);

	/** In the order of the first table; side by side only bots and people are told apart. */
	const listed = tables.map((table, i) => {
		const shares = (table.shares as [string, number][]).map(
			([id, share]) => [columns[i] === 'files' && id === 'machines' ? 'bots' : id, share] as const
		);
		if (by !== 'both') return new Map(shares);
		const people = shares.find(([id]) => id === 'people')![1];
		const bots = shares.reduce((sum, [id, share]) => sum + (id === 'people' ? 0 : share), 0);
		return new Map([
			['bots', bots],
			['people', people]
		]);
	});
	const amount = (id: string): string => {
		if (by === 'people')
			return t.ui('table.amount.people', {
				amount: f.large(usage.figures[id === 'online' ? 'peopleOnline' : 'peopleOffline'], 2)
			});
		if (by !== 'connections' && by !== 'sims' && by !== 'data') return '';
		const { amount: a } = (tables[0]!.rows as unknown as Record<string, { amount: Amount | null }>)[id]!;
		// As many digits as were published, whatever power of ten they are written with.
		const digits = a ? String(Math.trunc(a.value / a.scale)).length + a.digits : 0;
		return a ? t.ui(`table.amount.${by}`, { amount: f.large(a.value, digits) }) : '';
	};
	const ids = [...new Set(listed.flatMap((list) => [...list.keys()]))];
	const rows = ids
		.map((id): Row => {
			const shares = listed.map((list) => list.get(id)!);
			return {
				id,
				name: groupName(t, id),
				shares,
				printed: shares.map((s, i) => f.percent(s / 100, tables[i]!.digits)),
				notes: [amount(id)].filter(Boolean)
			};
		})
		.sort((a, b) => Number(b.shares[0]) - Number(a.shares[0]));
	return {
		title: 'explore.users',
		asks: 'table.count',
		tables: FAMILIES.map(({ id, members }) => ({
			label: `table.${id}` as UiKey,
			on: family.id === id && look.by !== 'plain',
			look: { by: members[0]! }
		})),
		differ: 'table.scope',
		variants:
			family.members.length > 1
				? family.members.map((id) => ({ label: `table.of.${id}` as UiKey, on: by === id, look: { by: id } }))
				: [],
		about: t.ui(`table.about.${by}`, { year: t.format.year(year(columns[0]!)) }),
		caption: 'table.shares',
		columns: columns.map((id) => ({ id, label: `table.of.${id}` as UiKey })),
		rows,
		pick: canPick(look),
		whole: by === 'people' ? 'table.whole.people' : 'table.whole'
	};
}
