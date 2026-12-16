/**
 * Second part of the tour: what we do online.
 *
 * The hundred drives carry the whole part. `Show` decides where each of them is at any
 * moment; this file says which scene belongs to which step, when its sentences appear, and
 * how the rest of the world makes room for it.
 */
import { type SceneId, Show } from '../stats/show';
import { smoothstep } from '../world/math';
import { REST, type World } from '../world/state';
import { MIX } from './mix';
import { BLOCK_SECONDS } from './scale';
import type { Cue, Scene, Step } from './step';
import { platePose } from './plates';

let made: Show | null = null;
/** The compositions, worked out once when they are first needed. */
export const show = (): Show => (made ??= new Show(MIX));

/** Nothing but the ground, for whatever stands on it. */
export const PAPER: World = { ...REST, drivesOpacity: 0, sticksOpacity: 0, activity: 0.3, satellites: 0 };

/** The blocks of the first part, with the hundred drives taken off the first one. */
export const gone = (haze = 1): World => ({ ...PAPER, blocks: BLOCK_SECONDS, taken: 100, haze });

interface Outline {
	id: string;
	topic: string;
	scene: SceneId;
	enter: number;
	/** Seconds until the drives have come to rest; a test compares it with the choreography. */
	duration: number;
	hold: number;
	stills: readonly number[];
	cues: readonly Cue[];
	haze?: (time: number) => number;
}

const step = ({ scene, haze = () => 1, ...rest }: Outline): Step => ({
	...rest,
	chapter: 'online',
	packs: ['site', 'units'],
	subject: () => 'plates',
	scene: (): Scene => ({ act: show().act(scene), labels: show().labels(scene) }),
	compose: (time, frame) => ({ pose: platePose(show(), scene, time, frame), world: gone(haze(time)) })
});

export const ONLINE: readonly Step[] = [
	step({
		id: 'sample',
		topic: 'online',
		scene: 'matrix',
		enter: 4.6,
		duration: 9.4,
		hold: 2.5,
		stills: [2, 9.4],
		cues: [
			{ id: 'sample.question', from: 0.3, to: 4.4 },
			{ id: 'sample.imagine', from: 4.9 },
			{ id: 'sample.unit', from: 7.4 }
		],
		haze: (t) => smoothstep(3.6, 6, t)
	}),
	step({
		id: 'streaming',
		topic: 'online-streaming',
		scene: 'lead',
		enter: 1.6,
		duration: 9,
		hold: 3,
		stills: [4.8, 9],
		cues: [
			{ id: 'streaming.most', from: 0.3 },
			{ id: 'streaming.share', from: 1.8 },
			{ id: 'streaming.demand', from: 7.2 }
		]
	}),
	step({
		id: 'remaining',
		topic: 'online-streaming',
		scene: 'content',
		enter: 1.6,
		duration: 7.4,
		hold: 4,
		stills: [7.4],
		cues: [
			{ id: 'remaining.question', from: 0.2 },
			{ id: 'remaining.messaging', from: 5.8 }
		]
	}),
	step({
		id: 'apps',
		topic: 'online-apps',
		scene: 'apps',
		enter: 1.6,
		duration: 12,
		hold: 3.5,
		stills: [2.9, 8.8, 12],
		cues: [
			{ id: 'apps.question', from: 0.3, to: 9.2 },
			{ id: 'apps.largest', from: 9.6 },
			{ id: 'apps.share', from: 10 }
		]
	}),
	step({
		id: 'companies',
		topic: 'online-companies',
		scene: 'owners',
		enter: 1.6,
		duration: 13.4,
		hold: 3.5,
		stills: [1.7, 7.4, 13.4],
		cues: [
			{ id: 'companies.same', from: 0.2, to: 10.6 },
			{ id: 'companies.largest', from: 11 },
			{ id: 'companies.share', from: 11.4 }
		]
	}),
	step({
		id: 'networks',
		topic: 'online-networks',
		scene: 'compare',
		enter: 1.6,
		duration: 16,
		hold: 3,
		stills: [9, 12, 16],
		cues: [
			{ id: 'networks.home', from: 0.3, to: 9.2 },
			{ id: 'networks.netflix', from: 9.6, to: 13.2 },
			{ id: 'networks.social', from: 13.5 }
		]
	}),
	step({
		id: 'asking',
		topic: 'online',
		scene: 'closing',
		enter: 1.6,
		duration: 7.2,
		hold: 2.5,
		stills: [7.2],
		cues: [
			{ id: 'asking.seen', from: 0.8 },
			{ id: 'asking.who', from: 4.2 }
		]
	})
];
