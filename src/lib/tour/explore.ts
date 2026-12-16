/**
 * What can be looked at on its own in the later parts, outside the tour.
 *
 * A topic is a list of views in a few groups. A view says where the camera goes, what the
 * world looks like there, which other views can be entered from it through names in the
 * picture, and which switches make a difference. Nothing here draws, and texts are keyed by
 * the ids: `view.<id>` is the name, `view.<id>.about` one sentence about it.
 */
import type { Pack } from '../engine/stage';

import type { Layers } from '../world/layers';
import type { Pose } from '../world/pose';
import type { World } from '../world/state';
import type { Measures } from './figures';
import type { Frame } from './frame';
import type { SubjectId, Where } from './step';
import { OCEAN_TOPIC } from './ocean-explore';
import { TRAVEL_TOPIC } from './travel-explore';

export type TopicId = 'travel' | 'ocean';

/** Switches and other choices of the visitor, by name. */
export type Choices = Readonly<Record<string, number>>;

/** Something the visitor can change in a view: one of a few values. */
export interface Choice {
	id: string;
	values: readonly number[];
	initial: number;
	/** Stays as it was chosen when another view of the topic is opened. */
	readonly lasting?: boolean;
}

/** A name in the picture that leads to another view. */
export interface Door {
	/** Id of the view behind it. */
	to: string;
	at: Where;
}

export interface View {
	id: string;
	packs: readonly Pack[];
	/** What the visitor turns around. */
	subject: SubjectId;
	/** Seconds during which something happens once, after the camera has arrived. */
	plays?: number;
	choices?: readonly Choice[];
	doors?: readonly Door[];
	/** Numbers that belong to a moment of what happens in the view. */
	measures?(time: number, choices: Choices): Measures;
	compose(frame: Frame, time: number, choices: Choices): { pose: Pose; world: World } & Partial<Layers>;
}

export interface Topic {
	id: TopicId;
	/** Section of the information panel. */
	info: string;
	groups: readonly { id: string; views: readonly View[] }[];
}

export const TOPICS: Record<TopicId, Topic> = { travel: TRAVEL_TOPIC, ocean: OCEAN_TOPIC };

const VIEWS = new Map(
	Object.values(TOPICS).flatMap((topic) =>
		topic.groups.flatMap(({ views }) => views.map((view) => [view.id, { topic, view }] as const))
	)
);

export const viewOfId = (id: string): { topic: Topic; view: View } | undefined => VIEWS.get(id);
export const firstView = (id: TopicId): View => TOPICS[id].groups[0]!.views[0]!;
export const isTopic = (id: string | undefined): id is TopicId => id !== undefined && id in TOPICS;

/** The choices of a view: what the visitor chose before, or what it starts with. */
export const choicesFor = (view: View, made: Choices): Choices =>
	Object.fromEntries(
		(view.choices ?? []).map(({ id, values, initial }) => {
			const before = made[id];
			return [id, before !== undefined && values.includes(before) ? before : initial];
		})
	);
