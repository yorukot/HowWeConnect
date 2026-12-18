/**
 * Second part of the tour: who is using it.
 *
 * The same hundred drives stand for something else in every scene, and once a hundred people
 * take their place. `Users` decides where everything is at any moment; this file says which
 * scene belongs to which step and when its sentences appear.
 */
import data from '../data/users.json';
import { QUIET, Users, usersData, type UsersSceneId, usersWorld } from '../stats/users';
import { smoothstep, track } from '../world/math';
import { openingPose } from './frame';
import { PAPER } from '../world/state';
import type { Cue, Mark, Scene, Step } from './step';
import { usersPose } from './users-poses';

let made: Users | null = null;
/** The compositions, worked out once when they are first needed. */
export const users = (): Users =>
	(made ??= new Users(usersData(data.distributions as unknown as Parameters<typeof usersData>[0])));

interface Outline {
	id: UsersSceneId;
	topic: string;
	enter?: number;
	pace?: Step['pace'];
	/** Seconds until everything has come to rest; a test compares it with the choreography. */
	duration: number;
	hold: number;
	stops: readonly number[];
	cues: readonly Cue[];
	marks?: readonly Mark[];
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
		world: { ...PAPER, ...usersWorld(id, time) }
	})
});

export const USERS: readonly Step[] = [
	step({
		id: 'people',
		topic: 'users-people',
		// Pull back from the traffic blocks as the rows fill, settling before the answer.
		enter: 3.3,
		pace: (t) => smoothstep(0, 1, t),
		duration: 7,
		hold: 2.5,
		stops: [3.5, 7],
		cues: [
			{ id: 'people.question', from: 0.3 },
			{ id: 'people.online', from: 3.6 },
			{ id: 'people.offline', from: 5.4 }
		],
		marks: [
			{ id: 'online', at: 'people:online', from: 4.2, to: 99, flat: 'tag' },
			{ id: 'offline', at: 'people:offline', from: 6, to: 99, flat: 'tag' }
		]
	}),
	step({
		id: 'connections',
		topic: 'users-connections',
		duration: 8.6,
		hold: 3,
		stops: [0.6, 5.5, 8.6],
		cues: [
			{ id: 'connections.alone', from: 0.3, to: 3.6 },
			{ id: 'connections.unit', from: 4 },
			{ id: 'connections.machines', from: 6.8 }
		]
	}),
	step({
		id: 'quiet',
		topic: 'users-connections',
		duration: 14.6,
		hold: 3.5,
		stops: [3.4, 6.5, 10.7, 14.6],
		cues: [
			{ id: 'quiet.question', from: 0.2, to: QUIET.cut + 0.6 },
			{ id: 'quiet.cards', from: QUIET.cut + 0.9, to: QUIET.loosen + 0.3 },
			{ id: 'quiet.thousand', from: QUIET.loosen + 0.6 },
			{ id: 'quiet.data', from: QUIET.lit }
		]
	}),
	step({
		id: 'pages',
		topic: 'users-pages',
		duration: 10.4,
		hold: 3.5,
		stops: [2.5, 8.4, 10.4],
		cues: [
			{ id: 'pages.another', from: 0.2, to: 3.3 },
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
		stops: [4.7, 8],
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
		stops: [0.6, 7.7, 9.6],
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
		enter: 4.6,
		// The ground below the drives is bare until the hills of Taipei come into view.
		pace: track([
			[0, 0],
			[0.12, 0.07],
			[0.3, 0.42],
			[0.45, 0.66],
			[0.7, 0.9],
			[1, 1]
		]),
		duration: 6.2,
		hold: 3,
		packs: [],
		stops: [6.2],
		cues: [{ id: 'return.how', from: 3.8 }],
		subject: () => 'earth',
		compose: (_t, frame) => ({
			pose: { ...openingPose(frame), shiftX: frame.short ? 0.1 : 0 },
			world: { ...PAPER, activity: 0.62, satellites: 1 }
		})
	}
];
