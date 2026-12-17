/**
 * What the scenes of Part 08 share. They are made one beside the other, so each starts from the
 * same picture and comes back to it at its end, unless the scenes on both sides of a boundary
 * agree on another picture there.
 */
import { HUMANITY_NOW } from '../divide/humanity';
import { DIVIDE_STILL } from '../divide/state';
import type { Frame } from './frame';
import { cables, SPACE } from './space';

const last = SPACE.at(-1)!;

/** The last picture of Part 07: the Earth with its people as points of a million, the cables faint. */
export const part07End = (frame: Frame) => last.compose(last.duration, frame);

/**
 * The picture between scenes: the Earth where Part 07 leaves it, without cables, and on it the people
 * of the present as `divide.humanity` draws them, those online told apart from those offline. Scene 01
 * ends here; every scene that starts here needs the pack `divide-humanity`.
 */
export const hub = (frame: Frame) => {
	const end = part07End(frame);
	return {
		...end,
		ocean: cables(0),
		space: { ...end.space, people: { presence: 0, divided: 0 } },
		divide: { ...DIVIDE_STILL, humanity: HUMANITY_NOW }
	};
};
