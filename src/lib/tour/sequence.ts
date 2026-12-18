/**
 * The whole guided tour: its parts one after another.
 *
 * Another part is another list of steps; add it here, and its id to `ChapterId`.
 */
import type { Pack } from '../engine/stage';
import { DIVIDE, FINALE, NETWORKS } from './divide';
import { OCEAN, type OceanStepId } from './ocean';
import { ABOUT_REMOTE, REMOTE, type RemotePack } from './remote';
import { SCALE } from './scale';
import { ABOUT_SPACE, SPACE } from './space';
import type { ChapterId, Step } from './step';
import { TRAVEL, type TravelStepId } from './travel';
import { USERS } from './users';

export type { ChapterId, Cue, Mark, Step, SubjectId } from './step';
export { COUNTER_AT } from './scale';

/** What the steps of the journey need and where the panel explains them. */
const ABOUT: Record<TravelStepId, Pick<Step, 'topic' | 'packs'>> = {
	connect: { topic: 'travel', packs: ['maps', 'town', 'home'] },
	local: { topic: 'travel-ethernet', packs: ['home', 'town'] },
	cellular: { topic: 'travel-cellular', packs: ['home', 'town'] },
	provider: { topic: 'travel-provider', packs: ['maps', 'home', 'town', 'exchange'] },
	internet: { topic: 'travel-internet', packs: ['maps'] },
	coast: { topic: 'travel-backbone', packs: ['maps'] }
};

const BENEATH: Record<OceanStepId, Pick<Step, 'topic' | 'packs'>> = {
	crossing: { topic: 'ocean-crossing', packs: ['cables', 'maps', 'sea', 'landing'] },
	descent: { topic: 'ocean-descent', packs: ['cables', 'sea', 'deep'] },
	light: { topic: 'ocean-light', packs: ['cables', 'sea', 'deep'] },
	capacity: { topic: 'ocean-capacity', packs: ['cables', 'sea', 'deep', 'site'] },
	planet: { topic: 'ocean-planet', packs: ['cables'] },
	records: { topic: 'ocean-records', packs: ['cables'] },
	above: { topic: 'ocean-above', packs: ['cables'] }
};

/** The remote locations and their models under the names of their packs. */
export const packOf = (model: RemotePack): Pack => (model === 'space' ? 'relays' : model);

export const SEQUENCE: readonly Step[] = [
	...SCALE,
	...USERS,
	...TRAVEL.map((step) => ({ ...step, ...ABOUT[step.id] })),
	...OCEAN.map((step) => ({ ...step, ...BENEATH[step.id] })),
	...REMOTE.map((step): Step => {
		const { topic, models, cables } = ABOUT_REMOTE[step.id];
		return {
			...step,
			topic,
			packs: ['remote', ...models.map(packOf), ...(cables ? (['cables'] as const) : [])]
		};
	}),
	...SPACE.map((step): Step => {
		const { topic, craft, orbiters, cables, remote } = ABOUT_SPACE[step.id];
		const packs: Pack[] = ['space'];
		if (orbiters) packs.push('orbiters');
		if (craft) packs.push('craft');
		if (cables) packs.push('cables');
		if (remote) packs.push('remote');
		return { ...step, topic, packs };
	}),
	...DIVIDE,
	...NETWORKS,
	...FINALE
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

/** Links to retired download scenes continue at the first scene after them. */
const retired = new Set(['sample', 'streaming', 'remaining', 'apps', 'companies', 'networks', 'asking']);

export function stepIndex(id: string | null): number {
	if (!id) return -1;
	const target = retired.has(id) ? 'people' : id;
	return SEQUENCE.findIndex((step) => step.id === target);
}
