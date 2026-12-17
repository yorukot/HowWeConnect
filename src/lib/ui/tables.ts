/**
 * What the panel beside the hundred drives says, for any table that can be chosen there.
 * The component only lays this out.
 */
import mix from '../data/traffic-mix.json';
import usage from '../data/users.json';
import type { Translator } from '../i18n/translator';
import type { UiKey } from '../i18n/types';
import type { UnitGroup } from '../stats/plate';
import { NETWORKS, type Look as OnlineLook, onOffer } from '../stats/show';
import type { UsersLook } from '../stats/users';
import { canPick, isUsers, type Look } from '../tour/looks';
import { byOwner, MIX } from '../tour/mix';

/** A button that leads to another table. */
export interface Option {
	readonly label: UiKey;
	readonly on: boolean;
	readonly look: Look;
}

export interface Row {
	readonly id: string;
	readonly name: string;
	/** Listed applications behind an owner, visible before the row is opened. */
	readonly apps?: string;
	/** Percent in each column; null if the source does not list it there. */
	readonly shares: readonly (number | null)[];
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
	readonly unlisted: UiKey;
	/** Groups can be picked out, and formed again. */
	readonly pick: boolean;
	/** Words of the button that brings the whole picture back. */
	readonly whole: UiKey;
}

const NONE = '–';

export const panelOf = (t: Translator, look: Look): Panel =>
	isUsers(look) ? usersPanel(t, look) : onlinePanel(t, look);

/** Name of a group of drives: those of the third part mean something else than those of the second. */
export const groupName = (t: Translator, id: string, ofUsers: boolean, look: Look | null = null): string =>
	t.ui(`${ofUsers ? 'users' : 'mix'}.${id}${id === MIX.residual && ofApps(look) ? '-apps' : ''}` as UiKey);

/** Grouping drives by owner never makes a single app a measurement of the entire company. */
export function tagName(t: Translator, group: UnitGroup, users: boolean, look: Look | null): string {
	const { id, parts } = group;
	const name = (key: string) => groupName(t, key, users, look);
	if (users || !parts?.length || MIX.owners[parts[0]!] !== id) return name(id);
	if (parts.length === 1) return name(parts[0]!);
	return t.ui('mix.listed-apps', { company: name(id), n: t.format.number(parts.length) });
}

/** What the source lists by application has the other applications at its end, and not everything else. */
const ofApps = (look: Look | null) => look !== null && (look.by === 'apps' || look.by === 'owners');

/**
 * The share that stands beside a group of drives: as the source gives it, or in whole
 * percentages, but not for small groups, where a hundredth would be a guess.
 */
export const shareOf = (t: Translator, { share, digits }: Pick<UnitGroup, 'share' | 'digits'>): string =>
	t.format.percent(share / 100, digits ?? (share < 2.95 ? 1 : 0));

// ── What we do online ────────────────────────────────────────────────────────

type OnlineTable = Exclude<OnlineLook['by'], 'plain'>;
type Single = 'mobile' | 'fixed';

function onlinePanel(t: Translator, look: OnlineLook): Panel {
	const f = t.format;
	const tables = (['content', 'apps', 'owners'] as const).map((id) => ({
		label: `table.${id}` as const,
		on: look.by === id,
		look: { by: id, network: onOffer(id, look.network) }
	}));
	const words = {
		title: 'explore.plates',
		asks: 'table.by',
		tables,
		differ: 'table.network',
		caption: 'table.caption',
		unlisted: 'table.unlisted',
		whole: 'table.whole'
	} as const;
	// Closed drives without groups stand for no table, and so nothing is listed beside them.
	if (look.by === 'plain')
		return { ...words, variants: [], about: t.ui('table.plain'), columns: [], rows: [], pick: false };
	const by: OnlineTable = look.by;
	/** Only networks for which the source has this table. */
	const network = onOffer(by, look.network);
	const pair = network === 'both';
	const columns: readonly Single[] = network === 'both' ? ['mobile', 'fixed'] : [network];
	const sources = columns.map(
		(id) => mix.distributions[by === 'content' ? 'content-mobile' : (`apps-${id}` as const)]
	);
	const name = (id: string) => groupName(t, id, false, look);
	/** With as many digits as the volumes in the report allow. */
	const percent = (share: number | null, column = 0) =>
		share === null ? NONE : f.percent(share / 100, sources[column]!.digits);
	const shown = columns.map((network) =>
		by === 'content'
			? MIX.content
			: by === 'apps'
				? MIX[network]
				: [...byOwner(MIX[network]), MIX[network].find((s) => s.id === MIX.residual)!]
	);
	/** Applications behind a company, or the company behind an application. */
	const listed = (id: string) => MIX[columns[0]!].filter((s) => MIX.owners[s.id] === id);
	const relation = (id: string): string => {
		if (id === MIX.residual) return t.ui('table.residual');
		if (by === 'owners') {
			return f.list(listed(id).map((s) => `${name(s.id)} ${percent(s.share ?? null)}`));
		}
		const owner = by === 'apps' ? MIX.owners[id] : undefined;
		return owner && name(owner) !== name(id) ? t.ui('table.owner', { company: name(owner) }) : '';
	};
	const amount = (id: string): string => {
		if (by === 'owners' || pair) return '';
		const { volumes, total } = sources[0]!;
		const volume = (volumes as Record<string, { value: number; unit: string; digits: number }>)[id];
		if (!volume) return '';
		return t.ui('table.volume', {
			part: f.unit(volume.value, volume.unit, 'short', volume.digits),
			whole: f.unit(total.value, total.unit, 'short', total.digits)
		});
	};
	const last = (row: Row) => Number(row.id === MIX.residual);
	const largest = (row: Row) => Math.max(...row.shares.map(Number));
	const rows = [...new Set(shown.flatMap((list) => list.map((s) => s.id)))]
		.map((id): Row => {
			const shares = shown.map((list) => list.find((s) => s.id === id)?.share ?? null);
			return {
				id,
				name: name(id),
				apps: by === 'owners' ? f.list(listed(id).map((app) => name(app.id))) : undefined,
				shares,
				printed: shares.map((share, i) => percent(share, i)),
				notes: [relation(id), amount(id)].filter(Boolean)
			};
		})
		.sort((a, b) => last(a) - last(b) || largest(b) - largest(a));
	return {
		...words,
		variants: NETWORKS[by].map((id) => ({
			label: `table.${id}`,
			on: id === network,
			look: { by, network: id }
		})),
		about:
			by === 'owners'
				? t.ui('table.about.owners', { network: t.ui(`table.${columns[0]!}`), year: f.year(mix.period) })
				: t.ui(`table.about.${network === 'both' ? 'pair' : network}`, { year: f.year(mix.period) }),
		columns: columns.map((id) => ({ id, label: `table.${id}` })),
		rows,
		pick: true
	};
}

// ── Who is using it ──────────────────────────────────────────────────────────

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

function usersPanel(t: Translator, look: UsersLook): Panel {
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
			const shares = listed.map((list) => list.get(id) ?? null);
			return {
				id,
				name: groupName(t, id, true),
				shares,
				printed: shares.map((s, i) => (s === null ? NONE : f.percent(s / 100, tables[i]!.digits))),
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
		unlisted: 'table.unlisted',
		pick: canPick(look),
		whole: by === 'people' ? 'table.whole.people' : 'table.whole'
	};
}
