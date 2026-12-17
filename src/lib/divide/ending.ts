/**
 * The way home, the journey counter and the drives of the visitor's own time. Scene 07.
 *
 * A state of Part 08: numbers with a resting value at which nothing of it is there. The steps say
 * what it is at each moment; `actors/divide-ending.ts` draws it. The drives and everything else that
 * comes back from earlier parts are drawn by their own layers; this part only adds the picture on the
 * screen of the computer at home.
 */
import { blendPlain } from './blend';

export interface Ending {
	/** 0 when nothing of it is there. */
	presence: number;
	/**
	 * The screen of the computer in the flat of Part 04: 0 as it was there, 1 it shows a drawing of the
	 * opening of this site. A drawing, not the page itself: nothing of the visitor's own screen.
	 */
	screen: number;
}

export const ENDING_STILL: Ending = { presence: 0, screen: 0 };

export const blendEnding = (a: Ending, b: Ending, t: number, out: Ending): Ending => blendPlain(a, b, t, out);
