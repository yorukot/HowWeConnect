import { finish } from '../stats/choreography';
import { type Arrangement } from '../stats/plate';
import type { UsersLook } from '../stats/users';
import type { World } from '../world/state';
import { PAPER } from '../world/state';
import { users } from './users';

/** What can be looked at in free exploration. */
export type Look = UsersLook;

/** Two squares of drives side by side. */
export const isPair = ({ by }: Look): boolean => by === 'both';

/** Groups can be picked out of most tables, but people and blocks only show the whole. */
export const canPick = ({ by }: Look): boolean => by !== 'people' && by !== 'data' && by !== 'plain';

export const tableOf = (look: Look): Arrangement => users().arrange(look);

/** Where the drives are before they part into the groups of a table. */
export function origin(look: Look): Arrangement {
	if (look.by === 'data') return { field: finish(users().act('connections')), groups: [] };
	return plain(look);
}

/** The same squares of drives, closed and without colour. */
export const plain = (look: Look): Arrangement => users().plain(isPair(look));

/** Whether two tables count different things, so that no drive of one is a drive of the other. */
export function unrelated(a: Look, b: Look): boolean {
	return canPick(a) && canPick(b) && a.by !== b.by;
}

/** The world around a table: nothing but the ground, and what some tables show beside the drives. */
export const worldOf = ({ by }: Look): World => ({
	...PAPER,
	crowd: by === 'people' ? 1 : 0,
	split: by === 'data' ? 1 : 0,
	lit: by === 'data' ? 1 : 0
});
