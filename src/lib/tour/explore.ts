/**
 * What can be looked at on its own in the later parts, outside the tour.
 *
 * A topic is a list of views in a few groups. A view says where the camera goes, what the
 * world looks like there, which other views can be entered from it through names in the
 * picture, and which switches make a difference. Nothing here draws, and texts are keyed by
 * the ids: `view.<id>` is the name, `view.<id>.about` one sentence about it, which may depend on
 * what the visitor has chosen (`View.about`).
 */
import type { Pack } from '../engine/stage';

import type { Layers } from '../world/layers';
import type { Pose } from '../world/pose';
import type { World } from '../world/state';
import type { Measures } from './figures';
import type { Frame } from './frame';
import type { Mark, SubjectId, Where } from './step';
import { NETWORKS_TOPIC } from './network-explore';
import { OCEAN_TOPIC } from './ocean-explore';
import { REMOTE_TOPIC } from './remote-explore';
import { SPACE_TOPIC } from './space-explore';
import { TRAVEL_TOPIC } from './travel-explore';

export type TopicId = 'travel' | 'ocean' | 'remote' | 'space' | 'networks';

/** Switches and other choices of the visitor, by name. */
export type Choices = Readonly<Record<string, number>>;

/** Something the visitor can change in a view: one of a few values. */
export interface Choice {
	id: string;
	values: readonly number[];
	initial: number;
	/** Stays as it was chosen when another view of the topic is opened. */
	readonly lasting?: boolean;
	/** Another value is seen best from another place, so the camera goes there. */
	readonly moves?: boolean;
}

/** A name in the picture that leads to another view. */
export interface Door {
	/** Id of the view behind it. */
	to: string;
	at: Where;
	/** It is behind a wall, and has a name only while that is open: the choice `open` is not 0. */
	inside?: true;
}

export type Name = Omit<Mark, 'from' | 'to'>;

export interface View {
	id: string;
	packs: readonly Pack[];
	/** What the visitor turns around. */
	subject: SubjectId;
	/** The same, where it depends on what has been chosen. */
	turns?(choices: Choices): SubjectId;
	/** Seconds during which something happens once, after the camera has arrived. The longest, if it depends. */
	plays?: number;
	/** The seconds that it takes with what has been chosen, where that makes it shorter than `plays`. */
	lasts?(choices: Choices): number;
	/**
	 * Seconds for which the view goes on by itself with what has been chosen, where nothing comes to an
	 * end that one would wait for or play again. Then it stands still, so that a page that is left alone
	 * stops drawing; what the view says has to hold after that too. Not together with `plays`.
	 */
	runs?(choices: Choices): number;
	choices?: readonly Choice[];
	doors?: readonly Door[];
	/** Names in the picture that lead nowhere. */
	names?: readonly Name[] | ((choices: Choices) => readonly Name[]);
	/** The points are the satellites of the catalogue: they can be searched, chosen and followed. */
	catalog?: true;
	/**
	 * One of very many things in the picture can be chosen by its index, such as one network of the
	 * graph: a choice of the visitor without buttons, −1 while none is chosen.
	 */
	pick?: { readonly id: string; readonly count: number };
	/** The rest of the key of the sentence about it, where a choice has one of its own: `laid.0`. */
	about?(choices: Choices): string;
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

/** The views of Part 07 say which models they need besides the satellites themselves. */
const SPACE: Topic = {
	...SPACE_TOPIC,
	groups: SPACE_TOPIC.groups.map(({ id, views }) => ({
		id,
		views: views.map((view): View => ({ ...view, packs: view.needs ? ['space', view.needs] : ['space'] }))
	}))
};

/** Those of Part 06 name their models, of which one is called as a pack of Part 07. */
const REMOTE: Topic = {
	...REMOTE_TOPIC,
	groups: REMOTE_TOPIC.groups.map(({ id, views }) => ({
		id,
		views: views.map(({ models, cables, ...view }): View => ({
			...view,
			packs: [
				'remote',
				...models.map((model): Pack => (model === 'space' ? 'relays' : model)),
				...(cables ? (['cables'] as const) : [])
			]
		}))
	}))
};

export const TOPICS: Record<TopicId, Topic> = {
	travel: TRAVEL_TOPIC,
	ocean: OCEAN_TOPIC,
	remote: REMOTE,
	space: SPACE,
	networks: NETWORKS_TOPIC
};

const VIEWS = new Map(
	Object.values(TOPICS).flatMap((topic) =>
		topic.groups.flatMap(({ views }) => views.map((view) => [view.id, { topic, view }] as const))
	)
);

export const viewOfId = (id: string): { topic: Topic; view: View } | undefined => VIEWS.get(id);
export const firstView = (id: TopicId): View => TOPICS[id].groups[0]!.views[0]!;
export const isTopic = (id: string | undefined): id is TopicId => id !== undefined && id in TOPICS;

/** Key of the sentence about a view, with what has been chosen in it. */
export const aboutKey = (view: View, made: Choices): string => {
	const rest = view.about?.(choicesFor(view, made));
	return `view.${view.id}.about${rest ? `.${rest}` : ''}`;
};

/** The names in the picture of a view, for what has been chosen in it. */
export const namesOf = ({ names }: View, choices: Choices): readonly Name[] =>
	(typeof names === 'function' ? names(choices) : names) ?? [];

/** The choices of a view: what the visitor chose before, or what it starts with. */
export const choicesFor = (view: View, made: Choices): Choices => {
	const chosen = Object.fromEntries(
		(view.choices ?? []).map(({ id, values, initial }) => {
			const before = made[id];
			return [id, before !== undefined && values.includes(before) ? before : initial];
		})
	);
	if (!view.pick) return chosen;
	const { id, count } = view.pick;
	const before = made[id];
	const picked = before !== undefined && Number.isInteger(before) && before >= 0 && before < count ? before : -1;
	return { ...chosen, [id]: picked };
};
