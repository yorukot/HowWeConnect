/**
 * The numbers in the words of Scene 03, "How much does the Internet cost?": the placeholders of its
 * sentences, of the names in its pictures and of its notes, all from `data/divide-cost.json`.
 *
 * `ui/values.ts` asks here: `costCueParams` for each sentence, `costNameParams` and `costInfoParams`
 * as part of all names and notes. Where each sentence stands in the column of text is in
 * `ui/layouts/divide-cost.ts`.
 */
import data from '../data/divide-cost.json';
import type { Params, Translator } from '../i18n/translator';
import { HOME, WORK } from './money-layout';

type Offer = NonNullable<(typeof data.ten)[number]['headline']>;

/** A price in its currency, with as many decimals as it has; US dollars as "USD 10.78". */
export function money(t: Translator, value: number, currency: string, code = false): string {
	const whole = Number.isInteger(value);
	return new Intl.NumberFormat(t.locale, {
		style: 'currency',
		currency,
		currencyDisplay: code ? 'code' : 'narrowSymbol',
		minimumFractionDigits: whole ? 0 : 2,
		maximumFractionDigits: whole ? 0 : 2
	}).format(value);
}

const usd = (t: Translator, value: number) => money(t, value, 'USD', true);
const gb = (t: Translator, value: number) => t.format.unit(value, 'gigabyte');
const days = (t: Translator, value: number) => t.format.unit(value, 'day', 'long');
/** A share given in percent, such as 0.4 for 0.4%, with its one decimal where it has one. */
const percent = (t: Translator, value: number) =>
	t.format.percent(value / 100, Number.isInteger(value) ? 0 : 1);
const blocks = (t: Translator, count: number) =>
	t.ui('cost.blocks', { count: t.format.number(count) }, count);

/** Minutes of work as the scene says them: minutes, hours and minutes, or hours. */
export function duration(t: Translator, minutes: number): string {
	const f = t.format;
	if (minutes < 60) return f.unit(minutes, 'minute');
	const hours = Math.floor(minutes / 60);
	const rest = minutes - 60 * hours;
	if (rest === 0) return f.unit(hours, 'hour', 'long');
	return t.ui('cost.hours-minutes', { hours: f.unit(hours, 'hour'), minutes: f.unit(rest, 'minute') });
}

const budget = (t: Translator) => usd(t, data.budget.usd);
/** What an offer gives: an amount for some days, or so much a day and what comes once, never one sum. */
const amount = (t: Translator, o: Offer) =>
	o.daily
		? [
				t.ui('cost.daily', { gb: gb(t, o.daily.gb), days: days(t, o.daily.days) }),
				...(o.daily.once ? [t.ui('cost.once', { gb: gb(t, o.daily.once) })] : [])
			].join('\n')
		: t.ui('cost.amount', { gb: gb(t, o.gb), days: days(t, o.days) });
const next = (t: Translator, o: Offer) => t.ui('cost.next', { price: usd(t, o.usd), gb: gb(t, o.gb) });

/** The name of one country of the test: what the budget buys there, and the next step above it. */
function tenLines(t: Translator, c: (typeof data.ten)[number]): string {
	const lines = [c.headline ? amount(t, c.headline) : t.ui('cost.nothing', { budget: budget(t) })];
	if (c.next) lines.push(next(t, c.next));
	return lines.join('\n');
}

const homeLine = (t: Translator, h: (typeof data.home)[number]) =>
	t.ui('cost.monthly', {
		price: usd(t, h.usd),
		speed: t.ui('unit.megabits', { value: t.format.number(h.mbps) })
	});

const GROUP_KEY = {
	high: 'High',
	upperMiddle: 'UpperMiddle',
	lowerMiddle: 'LowerMiddle',
	low: 'Low'
} as const;
const groupKey = (id: string) => GROUP_KEY[id as keyof typeof GROUP_KEY];

/** The fixed plans of the group that the scene compares: cheapest and dearest. */
const homeRange = () => {
	const sorted = [...HOME].sort((a, b) => a.usd - b.usd);
	return { low: sorted[0]!, high: sorted.at(-1)! };
};

/** Countries whose English name takes an article in a sentence. Other languages may leave it out. */
const ARTICLE = new Set(['GB', 'US']);
/** A country's name as a sentence says it. */
export const placeName = (t: Translator, code: string) =>
	ARTICLE.has(code) ? t.ui('cost.the', { place: t.format.region(code) }) : t.format.region(code);

const shortest = WORK[0]!;
const longest = WORK.at(-1)!;
const income = data.income;

/** Placeholders of the sentences of the scene. */
export function costCueParams(t: Translator, key: string): { params: Params; count?: number } | null {
	const f = t.format;
	switch (key) {
		case 'cost.budget':
		case 'cost.worth':
			return { params: { budget: budget(t) } };
		case 'cost.cube':
			return { params: { days: days(t, data.rule.minDays) } };
		case 'cost.home-range': {
			const { low, high } = homeRange();
			const tier = low.tier!;
			return {
				params: {
					tier: t.ui('cost.tier', {
						from: f.number(tier.from),
						to: t.ui('unit.megabits', { value: f.number(tier.to ?? tier.from) })
					}),
					low: usd(t, low.usd),
					lowPlace: placeName(t, low.code),
					high: usd(t, high.usd),
					highPlace: placeName(t, high.code)
				}
			};
		}
		case 'cost.units':
			return { params: { units: f.number(income.units) }, count: income.units };
		case 'cost.basket':
			return { params: { gb: gb(t, income.basketGb) } };
		case 'cost.twenty':
			return { params: { ratio: f.number(income.ratio.value) } };
		case 'cost.employee':
			return {
				params: {
					shortPlace: placeName(t, shortest.code),
					short: duration(t, shortest.shown),
					longPlace: placeName(t, longest.code),
					long: duration(t, longest.shown)
				}
			};
		default:
			return key.startsWith('cost.') ? { params: {} } : null;
	}
}

/** Placeholders of the names in the pictures: `costTenIND`, `costHomeIND`, `costGroupLow`, `costWorkGBR`… */
export function costNameParams(t: Translator): Params {
	const params: Params = {};
	for (const c of data.ten) params[`costTen${c.iso3}`] = tenLines(t, c);
	for (const h of HOME) params[`costHome${h.iso3}`] = homeLine(t, h);
	for (const g of income.groups)
		params[`costGroup${groupKey(g.id)}`] = t.ui('cost.share', {
			share: percent(t, g.pct),
			blocks: blocks(t, g.units)
		});
	params.costTarget = percent(t, income.target.pct);
	for (const w of WORK) params[`costWork${w.iso3}`] = duration(t, w.shown);
	return params;
}

/** Placeholders of the notes of the scene. */
export function costInfoParams(t: Translator): Params {
	const f = t.format;
	const params: Params = {
		costBudget: budget(t),
		costMinDays: days(t, data.rule.minDays),
		costRateDate: f.date(data.budget.rateDate),
		costChecked: f.date(data.checked),
		costWorldMedian: usd(t, data.worldMedian.usd),
		costWorldMedianYear: f.year(data.worldMedian.year),
		costPriced: f.number(data.worldMedian.economies),
		costBelow: f.number(data.worldMedian.below),
		costAtMedian: f.number(data.worldMedian.at),
		costAbove: f.number(data.worldMedian.above),
		costUnits: f.number(income.units),
		costUnit: percent(t, 100 / income.units),
		costBasketGb: gb(t, income.basketGb),
		costFixedGb: gb(t, income.fixedBasketGb),
		costIncomeYear: f.year(income.year),
		costEconomies: f.number(income.economies),
		costRatio: f.number(income.ratio.value),
		costRatioMin: f.decimal(income.ratio.min, 1),
		costRatioMax: f.decimal(income.ratio.max, 1),
		costTarget: percent(t, income.target.pct),
		costTargetUnits: blocks(t, income.target.units),
		costMeets: f.number(income.target.meets),
		costOf: f.number(income.target.of),
		costMeetsFixed: f.number(income.target.meetsFixed),
		costOfFixed: f.number(income.target.ofFixed),
		costWorld: percent(t, income.world.pct)
	};
	for (const g of income.groups) {
		const key = groupKey(g.id);
		params[`costIncome${key}`] = t.ui('cost.share', { share: percent(t, g.pct), blocks: blocks(t, g.units) });
		params[`costFixed${key}`] = t.ui('cost.share', {
			share: percent(t, g.fixedPct),
			blocks: blocks(t, g.fixedUnits)
		});
	}
	for (const c of data.ten) {
		const offer = (o: Offer) => {
			const price = { price: money(t, o.price, o.currency), usd: usd(t, o.usd) };
			return o.daily
				? t.ui('cost.offer-daily', {
						...price,
						gb: gb(t, o.daily.gb),
						days: days(t, o.daily.days),
						once: gb(t, o.daily.once)
					})
				: t.ui('cost.offer', { ...price, gb: gb(t, o.gb), days: days(t, o.days) });
		};
		// Each offer is a sentence of its own; where the budget buys nothing, one sentence says so and the next step.
		const next = c.next ? offer(c.next) : '';
		const rows = c.headline
			? [offer(c.headline), ...(c.next ? [t.ui('cost.offer-next', { offer: next })] : [])]
			: [t.ui('cost.offer-none', { budget: budget(t), offer: next })];
		params[`costTable${c.iso3}`] = rows.join(' ');
		if (c.short) {
			params[`costShort${c.iso3}`] = offer(c.short);
			params[`costShortDays${c.iso3}`] = days(t, c.short.days);
		}
		if (c.headline) params[`costDays${c.iso3}`] = days(t, c.headline.days);
	}
	for (const h of data.home) {
		if (h.cap) params[`costCap${h.iso3}`] = gb(t, h.cap);
		params[`costHomeTable${h.iso3}`] = t.ui(h.installPct > 0 ? 'cost.fixed-install' : 'cost.fixed-free', {
			price: usd(t, h.usd),
			speed: t.ui('unit.megabits', { value: f.number(h.mbps) }),
			install: f.percent(h.installPct / 100)
		});
	}
	const tiers = [...new Set(data.home.filter((h) => h.tier).map((h) => h.tier!.from))].sort((a, b) => a - b);
	params.costTierLow = t.ui('cost.tier', {
		from: f.number(tiers[0]!),
		to: t.ui('unit.megabits', { value: f.number(tiers[1]! - 1) })
	});
	params.costTierHigh = t.ui('cost.tier-up', { from: t.ui('unit.megabits', { value: f.number(tiers[1]!) }) });
	for (const w of WORK) {
		params[`costWorkTable${w.iso3}`] = t.ui('cost.work-row', {
			price: money(t, w.price, w.currency, true),
			gb: gb(t, w.gb),
			wage: money(t, w.wage, w.currency, true),
			year: f.year(w.wageYear),
			time: duration(t, w.shown)
		});
		params[`costEmployees${w.iso3}`] = percent(t, Math.round(w.employeesPct));
	}
	return params;
}
