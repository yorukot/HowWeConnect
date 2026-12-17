/**
 * What a step of the guided tour is.
 *
 * Each step states when things happen and what the world looks like at any moment of its
 * own local time. Nothing in a step draws, and no sentence is written there: text lives in
 * the narrative files, keyed by the cue ids.
 */
import type { Pack } from '../engine/stage';
import type { Act } from '../stats/choreography';
import type { LabelCue } from '../stats/plate';
import type { Triple } from '../travel/path';
import type { Layers } from '../world/layers';
import type { Pose } from '../world/pose';
import type { World } from '../world/state';
import type { Measures } from './figures';
import type { Frame } from './frame';
import type { StepTiming } from './machine';

export type SubjectId =
	'earth' | 'drive' | 'craft' | 'system' | 'blocks' | 'plates' | 'quarter' | 'cable' | 'place';

/** The parts of the tour, in order. Each can be started on its own. */
export type ChapterId =
	'scale' | 'online' | 'users' | 'travel' | 'ocean' | 'remote' | 'space' | 'divide' | 'networks' | 'ending';

/** A piece of text and the local times between which it is shown. */
export interface Cue {
	id: string;
	from: number;
	to?: number;
}

/** A choreography of the hundred drives, with the names of its groups. */
export interface Scene {
	readonly act: Act;
	readonly labels: readonly LabelCue[];
}

/**
 * Where a name belongs: metres in the neighbourhood, a place on the Earth, or a part of something
 * that moves, as `thing:part`; `Stage.anchor` knows where that is.
 */
export type Where = Triple | { readonly lat: number; readonly lon: number; readonly up?: number } | string;

export type Flat = 'plain' | 'tag';
export type Side = 'left' | 'right' | 'below';

/** The name of a thing in the picture, and when it stands beside it. */
export interface Mark {
	id: string;
	at: Where;
	from: number;
	to: number;
	/** It stands on the thing itself instead of on a pole above it; a tag has paper behind it. */
	flat?: Flat;
	/**
	 * It stands beside the thing, at the end of a line to this side, where a pole would cross its neighbours.
	 * Below means that its pole hangs if there is room, where above the thing something must stay free.
	 */
	side?: Side;
	/** How long that line or the pole is, in lengths of the usual one. */
	reach?: number;
	/** It belongs only to windows that are wider than tall, or only to the others. */
	on?: 'wide' | 'tall';
}

export interface Step extends StepTiming {
	chapter: ChapterId;
	/** Information panel section that explains this scene. */
	topic: string;
	packs: readonly Pack[];
	cues: readonly Cue[];
	/**
	 * Progress of the camera on its way into the step, from the share of `enter` that has passed,
	 * where a part of the way has nothing to show and is travelled faster.
	 */
	pace?(share: number): number;
	/** What the visitor turns around when they take the camera. */
	subject(time: number): SubjectId;
	/** Live figures shown next to the scene, and when they appear. */
	readout?: { from: number };
	/** Numbers that belong to a moment of the step. */
	measures?(time: number): Measures;
	/** What the hundred drives do during this step; worked out when it is first needed. */
	scene?: () => Scene;
	marks?: readonly Mark[];
	/**
	 * Id of the view in free exploration that shows what is in the picture at a moment. It is open
	 * when the tour is left there.
	 */
	view?(time: number): string | undefined;
	/** What a step does not name is not there. */
	compose(time: number, frame: Frame): { pose: Pose; world: World } & Partial<Layers>;
}
