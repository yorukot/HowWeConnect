/**
 * The whole guided tour: its parts one after another.
 *
 * Another part is another list of steps; add it here, and its id to `ChapterId`.
 */
import { OCEAN, type OceanStepId } from './ocean';
import { ONLINE } from './online';
import { SCALE } from './scale';
import { SOON } from './soon';
import type { ChapterId, Step } from './step';
import { TRAVEL, type TravelStepId } from './travel';
import { USERS } from './users';

export type { ChapterId, Cue, Mark, Step, SubjectId } from './step';
export { COUNTER_AT } from './scale';

/** What the steps of the fourth part need and where the panel explains them. */
const ABOUT: Record<TravelStepId, Pick<Step, 'topic' | 'packs'>> = {
	connect: { topic: 'travel', packs: ['maps', 'town', 'home'] },
	local: { topic: 'travel-ethernet', packs: ['home', 'town'] },
	cellular: { topic: 'travel-cellular', packs: ['home', 'town'] },
	provider: { topic: 'travel-provider', packs: ['maps', 'home', 'town', 'exchange'] },
	internet: { topic: 'travel-internet', packs: ['maps'] },
	coast: { topic: 'travel-backbone', packs: ['maps'] }
};

const BENEATH: Record<OceanStepId, Pick<Step, 'topic' | 'packs'>> = {
	crossing: { topic: 'ocean-crossing', packs: ['cables', 'maps', 'sea'] },
	descent: { topic: 'ocean-descent', packs: ['cables', 'sea', 'deep'] },
	light: { topic: 'ocean-light', packs: ['cables', 'sea', 'deep', 'site'] },
	planet: { topic: 'ocean-planet', packs: ['cables'] },
	records: { topic: 'ocean-records', packs: ['cables'] },
	above: { topic: 'ocean-above', packs: ['cables'] }
};

export const SEQUENCE: readonly Step[] = [
	...SCALE,
	...ONLINE,
	...USERS,
	...TRAVEL.map((step) => ({ ...step, ...ABOUT[step.id] })),
	...(SOON ? OCEAN.map((step) => ({ ...step, ...BENEATH[step.id] })) : [])
];

/** Where each part starts and how many steps it has. */
export const CHAPTERS: readonly { id: ChapterId; start: number; count: number }[] = SEQUENCE.reduce<
	{ id: ChapterId; start: number; count: number }[]
>((list, { chapter }, i) => {
	const last = list.at(-1);
	if (last?.id === chapter) last.count++;
	else list.push({ id: chapter, start: i, count: 1 });
	return list;
}, []);
