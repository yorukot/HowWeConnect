/**
 * Third part of the tour: who is using it.
 *
 * The same hundred drives stand for something else in every scene, and once a hundred people
 * take their place. `Users` decides where everything is at any moment; this file says which
 * scene belongs to which step and when its sentences appear.
 */
import data from '../data/users.json';
import { finish } from '../stats/choreography';
import { QUIET, Users, usersData, type UsersSceneId, usersWorld } from '../stats/users';
import { openingPose } from './frame';
import { gone, PAPER, show } from './online';
import type { Cue, Scene, Step } from './step';
import { usersPose } from './users-poses';

let made: Users | null = null;
/** The compositions, worked out once when they are first needed. */
export const users = (): Users =>
	(made ??= new Users(
		usersData(data.distributions as unknown as Parameters<typeof usersData>[0]),
		finish(show().act('closing'))
	));

interface Outline {
	id: UsersSceneId;
	topic: string;
	enter?: number;
	/** Seconds until everything has come to rest; a test compares it with the choreography. */
	duration: number;
	hold: number;
	stills: readonly number[];
	cues: readonly Cue[];
}

const step = ({ id, enter = 1.6, ...rest }: Outline): Step => ({
	...rest,
	id,
	enter,
	chapter: 'users',
	packs: ['site', 'units', 'users'],
	subject: () => 'plates',
	scene: (): Scene => ({ act: users().act(id), labels: users().labels(id) }),
	compose: (time, frame) => ({
		pose: usersPose(users(), id, time, frame),
		world: { ...gone(), ...usersWorld(id, time) }
	})
});

export const USERS: readonly Step[] = [
	step({
		id: 'people',
		topic: 'users-people',
		duration: 11.2,
		hold: 2.5,
		stills: [7.2, 11.2],
		cues: [
			{ id: 'people.imagine', from: 1.2 },
			{ id: 'people.online', from: 7.8 },
			{ id: 'people.offline', from: 9.6 }
		]
	}),
	step({
		id: 'connections',
		topic: 'users-connections',
		duration: 8.6,
		hold: 3,
		stills: [2.9, 5.2, 8.6],
		cues: [
			{ id: 'connections.alone', from: 0.3, to: 3.6 },
			{ id: 'connections.unit', from: 4 },
			{ id: 'connections.machines', from: 6.8 }
		]
	}),
	step({
		id: 'quiet',
		topic: 'users-connections',
		duration: 18.6,
		hold: 3.5,
		stills: [2.4, 5.8, 12.8, 18.6],
		cues: [
			{ id: 'quiet.question', from: 0.3, to: QUIET.cut + 0.2 },
			{ id: 'quiet.cards', from: QUIET.cut + 0.6, to: QUIET.loosen },
			{ id: 'quiet.thousand', from: QUIET.loosen + 0.4 },
			{ id: 'quiet.data', from: QUIET.lit }
		]
	}),
	step({
		id: 'pages',
		topic: 'users-pages',
		duration: 10.4,
		hold: 3.5,
		stills: [3.1, 8.2, 10.4],
		cues: [
			{ id: 'pages.another', from: 0.3, to: 3.2 },
			{ id: 'pages.unit', from: 3.6 },
			{ id: 'pages.bots', from: 6.4 },
			{ id: 'pages.share', from: 6.8 }
		]
	}),
	step({
		id: 'counting',
		topic: 'users-pages',
		duration: 8,
		hold: 3.5,
		stills: [4.4, 8],
		cues: [
			{ id: 'counting.depends', from: 0.3 },
			{ id: 'counting.files', from: 4.8 }
		]
	}),
	step({
		id: 'crawlers',
		topic: 'users-crawlers',
		duration: 9.6,
		hold: 3.5,
		stills: [4.2, 7.6, 9.6],
		cues: [
			{ id: 'crawlers.question', from: 0.3, to: 4.4 },
			{ id: 'crawlers.training', from: 4.8 },
			{ id: 'crawlers.asked', from: 8 }
		]
	}),
	{
		// Back to the Earth, for the question that the next part answers.
		id: 'return',
		chapter: 'users',
		topic: 'users',
		enter: 5.4,
		duration: 6.8,
		hold: 3,
		packs: [],
		stills: [6.8],
		cues: [{ id: 'return.how', from: 4.8 }],
		subject: () => 'earth',
		compose: (_t, frame) => ({
			pose: { ...openingPose(frame), shiftX: frame.short ? 0.1 : 0 },
			world: { ...PAPER, activity: 0.62, satellites: 1 }
		})
	}
];
