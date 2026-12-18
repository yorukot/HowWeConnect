/**
 * The last three parts of the tour, scene by scene, each scene a file of its own (see
 * `docs/adding-a-sequence.md`):
 *
 * - "The digital divide": who is online, how fast, at what price, and who is still offline.
 * - "The shape of the Internet": the networks that make it up, and their addresses.
 * - The ending, "The Internet is us".
 *
 * They share one layer of the world, `divide`, and one picture between scenes, `hub`.
 */
import { WHO } from './divide-who';
import { SPEED } from './divide-speed';
import { COST } from './divide-cost';
import { SHAPE } from './divide-shape';
import { ADDRESSES } from './divide-addresses';
import { LAST_MILE } from './divide-lastmile';
import { ENDING } from './divide-ending';
import type { Step } from './step';

/**
 * Every step starts from the picture between scenes, `hub`, or passes it, and that picture holds
 * the people of the world: their points come with every step, also to a visitor who jumps in.
 */
const withPeople = (steps: readonly Step[]): readonly Step[] =>
	steps.map((step) =>
		step.packs.includes('divide-humanity') ? step : { ...step, packs: [...step.packs, 'divide-humanity'] }
	);

/** People, online and offline. */
export const DIVIDE: readonly Step[] = withPeople([...WHO, ...SPEED, ...COST, ...LAST_MILE]);
/** Networks and addresses. */
export const NETWORKS: readonly Step[] = withPeople([...SHAPE, ...ADDRESSES]);
/** The end of the tour. */
export const FINALE: readonly Step[] = withPeople(ENDING);
