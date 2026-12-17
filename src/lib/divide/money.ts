/** The income comparison and the clocks share the same floor. */
import { blendPlain } from './blend';

export interface Money {
	presence: number;
	/** Fraction of each group's bar drawn, from a common zero. */
	bars: number;
	/** Fraction of the vertical target line drawn. */
	target: number;
	/** The clocks of working time: 0 none, 1 all there with their empty hour. */
	clocks: number;
	/** Minutes of work wound so far, the same for every clock; each stops at its own. */
	minutes: number;
}

export const MONEY_STILL: Money = { presence: 0, bars: 0, target: 0, clocks: 0, minutes: 0 };

export const blendMoney = (a: Money, b: Money, t: number, out: Money): Money => blendPlain(a, b, t, out);
