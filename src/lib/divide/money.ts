/**
 * What the same money buys, and the share of an income that a plan takes. Scene 03.
 *
 * A state of Part 08: numbers with a resting value at which nothing of it is there. The steps say
 * what it is at each moment; `actors/divide-money.ts` draws it.
 *
 * Three drawings. On the globe, at each country of the USD 10 test, the gigabytes that the budget
 * buys stand as cubes, or an empty place where it buys no plan. On the floor beside the drives of the
 * first part, a month of average income lies as a thousand blocks, and the price of a plan takes some
 * of them. Beside it, eight clocks wind up the minutes of work that pay for one month of mobile data.
 */
import { blendPlain } from './blend';

export interface Money {
	/** 0 when nothing of it is there. */
	presence: number;
	/** The cubes and empty places on the globe: 0 none, 1 all that have grown. */
	globe: number;
	/** Gigabytes grown so far in each place of one region, the same count for every place there. */
	europe: number;
	americas: number;
	asia: number;
	/** The thousand blocks: 0 none, 1 all of them standing. */
	field: number;
	/** Blocks that the price takes, counted from the near edge; a fraction is a block on its way. */
	taken: number;
	/** The line at the target share of income: 0 none, 1 drawn across. */
	target: number;
	/** The clocks of working time: 0 none, 1 all there with their empty hour. */
	clocks: number;
	/** Minutes of work wound so far, the same for every clock; each stops at its own. */
	minutes: number;
}

export const MONEY_STILL: Money = {
	presence: 0,
	globe: 0,
	europe: 0,
	americas: 0,
	asia: 0,
	field: 0,
	taken: 0,
	target: 0,
	clocks: 0,
	minutes: 0
};

export const blendMoney = (a: Money, b: Money, t: number, out: Money): Money => blendPlain(a, b, t, out);
