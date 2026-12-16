/** The tables of both parts that are told with the hundred drives, as one thing to choose from. */
import { finish } from '../stats/choreography';
import { type Arrangement } from '../stats/plate';
import { type Look as OnlineLook, onOffer } from '../stats/show';
import type { UsersLook } from '../stats/users';
import type { World } from '../world/state';
import { PAPER, show } from './online';
import { users } from './users';

/** What can be looked at in free exploration. */
export type Look = OnlineLook | UsersLook;

/** Only the tables about downloads tell networks apart. */
export const isUsers = (look: Look): look is UsersLook => !('network' in look);

/** Two squares of drives side by side. */
export const isPair = (look: Look): boolean => (isUsers(look) ? look.by === 'both' : look.network === 'both');

/** Groups can be picked out of most tables, but people and blocks only show the whole. */
export const canPick = ({ by }: Look): boolean => by !== 'people' && by !== 'data' && by !== 'plain';

/** The same choice, on a network that the source has for it. */
export function offered(look: Look): Look {
	if (isUsers(look)) return look;
	const network = onOffer(look.by, look.network);
	return network === look.network ? look : { ...look, network };
}

export const tableOf = (look: Look): Arrangement =>
	isUsers(look) ? users().arrange(look) : show().arrange(look);

/** Where the drives are before they part into the groups of a table. */
export function origin(look: Look): Arrangement {
	// The applications of a company are a real relation, so that table starts from them.
	if (look.by === 'owners') return show().arrange({ by: 'apps', network: look.network });
	if (look.by === 'data') return { field: finish(users().act('connections')), groups: [] };
	return plain(look);
}

/** The same squares of drives, closed and without colour. */
export const plain = (look: Look): Arrangement =>
	show().arrange({ by: 'plain', network: isPair(look) ? 'both' : 'mobile' });

/** Whether two tables count different things, so that no drive of one is a drive of the other. */
export function unrelated(a: Look, b: Look): boolean {
	if (!canPick(a) || !canPick(b)) return false;
	if (isUsers(a) || isUsers(b)) return a.by !== b.by;
	if ((a.by === 'content') !== (b.by === 'content')) return true;
	return a.network !== b.network && a.network !== 'both' && b.network !== 'both';
}

/** The world around a table: nothing but the ground, and what some tables show beside the drives. */
export const worldOf = ({ by }: Look): World => ({
	...PAPER,
	crowd: by === 'people' ? 1 : 0,
	split: by === 'data' ? 1 : 0,
	lit: by === 'data' ? 1 : 0
});
