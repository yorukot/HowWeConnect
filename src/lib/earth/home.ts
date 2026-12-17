/**
 * The Earth as the home of free exploration: the globe of the opening view, with the layers that the
 * visitor has switched on.
 *
 * To the director it is a view, as those of a topic are (`View` in explore.ts), but of no topic: its
 * cables can be chosen as before, and its satellites as in Part 07. Its choices are the switches of
 * layers.ts.
 */
import type { Choices, View } from '../tour/explore';
import { type Frame, globePose, OPENING, openingPose } from '../tour/frame';
import type { Pose } from '../world/pose';
import { EPOCH } from '../tour/space';
import { REST, type World } from '../world/state';
import { catalogOf, layerChoices, layersOn, packsOf, paintLayers } from './layers';

/** The id of its view, and the name of its place in the line at the bottom. */
export const HOME = 'earth';

export const isHome = (view: Pick<View, 'id'> | null | undefined): boolean => view?.id === HOME;

/** The world under the layers: neither the network nor the satellites of the first part. */
export const BARE: World = { ...REST, drivesOpacity: 1, activity: 0, satellites: 0 };

/** Where the time comes from while the satellites are off: the clock of the visitor's computer. */
export const wallClock = { now: (): number => Date.now() };

/** Seconds for which a picture that follows that clock is drawn again; after that it stands still. */
const LIVE_S = 6 * 3600;

/** The moment on show, after the epoch of the catalogue: now, or that of the satellites, which the watch sets. */
export const clockFor = (state: Choices): number => (catalogOf(state) ? 0 : (wallClock.now() - EPOCH) / 1000);

/**
 * The globe of the opening view. On a tall screen it is smaller while the satellites are on, so that
 * their cloud fits between the notes above it and the clock and switches below it, and while the
 * countries are colored, whose legend stands above it and whose controls below.
 */
export const homePose = (frame: Frame, state: Choices): Pose =>
	frame.portrait && (catalogOf(state) || layersOn(state).some(({ kind }) => kind === 'colouring'))
		? globePose(frame, OPENING.lat, OPENING.lon, 0.6)
		: openingPose(frame);

/** The Earth with what is switched on. */
export function composeHome(frame: Frame, state: Choices): ReturnType<View['compose']> {
	const { world, layers } = paintLayers({ world: { ...BARE }, layers: {} }, state, clockFor(state));
	return { pose: homePose(frame, state), world, ...layers };
}

const CHOICES = layerChoices();
const VIEWS = new Map<string, View>();

/**
 * The view for what is switched on. It is the same object as long as its packs and catalogue stay the
 * same, so that switching a layer does not start the time of the satellites again.
 */
export function homeView(state: Choices): View {
	const packs = packsOf(state);
	const catalog = catalogOf(state);
	const key = `${catalog} ${packs.join()}`;
	let view = VIEWS.get(key);
	if (!view)
		VIEWS.set(
			key,
			(view = {
				id: HOME,
				packs,
				subject: 'earth',
				choices: CHOICES,
				...(catalog && { catalog: true as const }),
				// The light of now changes with now. With the satellites, the watch keeps the time.
				runs: (choices) => (!catalogOf(choices) && layersOn(choices).some((l) => l.live) ? LIVE_S : 0),
				compose: (frame, _, choices) => composeHome(frame, choices)
			})
		);
	return view;
}
