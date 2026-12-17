/** The published tables behind "What we do online", in the form the drives are dealt out from. */
import mix from '../data/traffic-mix.json';
import type { Share } from '../stats/apportion';
import type { MixData } from '../stats/show';

type Table = keyof typeof mix.distributions;
const shares = (table: Table): Share[] =>
	mix.distributions[table].shares.map(([id, share]) => ({ id: id as string, share: share as number }));

/** Applications whose shares are added up as "social media" in the comparison. */
export const SOCIAL = ['facebook', 'tiktok', 'instagram', 'snapchat'] as const;
export const STREAMING = ['on-demand-streaming', 'live-streaming'] as const;

export const MIX: MixData = {
	content: shares('content-mobile'),
	lead: { id: 'streaming', members: STREAMING },
	mobile: shares('apps-mobile'),
	fixed: shares('apps-fixed'),
	owners: mix.owners,
	residual: mix.residual,
	precision: 0.1,
	// Every kind of content fills as many drives as its share in whole percent. For apps on fixed
	// broadband the report gives no more than that.
	digits: { content: 0, fixed: mix.distributions['apps-fixed'].digits },
	compared: [
		{ id: 'netflix', members: ['netflix'] },
		{ id: 'social', members: SOCIAL }
	]
};

/** What the given groups have together, as a share of one. */
export const together = (table: readonly Share[], ids: readonly string[]): number =>
	table.reduce((total, { id, share }) => total + (ids.includes(id) ? (share ?? 0) : 0), 0) / 100;

/** Shares of the companies behind the named applications of a table, in percent. */
export function byOwner(table: readonly Share[]): Share[] {
	const totals = new Map<string, number>();
	for (const { id, share } of table) {
		if (id === MIX.residual) continue;
		const owner = MIX.owners[id] ?? id;
		totals.set(owner, (totals.get(owner) ?? 0) + (share ?? 0));
	}
	return [...totals].map(([id, share]) => ({ id, share }));
}

/** What the largest named groups of a table have together, as a share of one. */
export const largest = (table: readonly Share[], count = 3): number =>
	table
		.filter(({ id }) => id !== MIX.residual)
		.map(({ share }) => share ?? 0)
		.sort((a, b) => b - a)
		.slice(0, count)
		.reduce((sum, share) => sum + share, 0) / 100;
