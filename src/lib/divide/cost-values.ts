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
import { WORK } from './money-layout';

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
const GROUP_KEY = {
	high: 'High',
	upperMiddle: 'UpperMiddle',
	lowerMiddle: 'LowerMiddle',
	low: 'Low'
} as const;
const groupKey = (id: string) => GROUP_KEY[id as keyof typeof GROUP_KEY];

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

/** Percentages in the chart and times beside the clocks. */
export function costNameParams(t: Translator): Params {
	const params: Params = {};
	for (const g of income.groups) params[`costGroup${groupKey(g.id)}`] = percent(t, g.pct);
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
		costBasketGb: gb(t, income.basketGb),
		costFixedGb: gb(t, income.fixedBasketGb),
		costIncomeYear: f.year(income.year),
		costEconomies: f.number(income.economies),
		costRatio: f.number(income.ratio.value),
		costRatioMin: f.decimal(income.ratio.min, 1),
		costRatioMax: f.decimal(income.ratio.max, 1),
		costTarget: percent(t, income.target.pct),
		costMeets: f.number(income.target.meets),
		costOf: f.number(income.target.of),
		costMeetsFixed: f.number(income.target.meetsFixed),
		costOfFixed: f.number(income.target.ofFixed),
		costWorld: percent(t, income.world.pct)
	};
	for (const g of income.groups) {
		const key = groupKey(g.id);
		params[`costIncome${key}`] = percent(t, g.pct);
		params[`costFixed${key}`] = percent(t, g.fixedPct);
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
		// Two sentences in one cell follow each other as the locale writes them, with or without a space.
		const next = c.next ? offer(c.next) : '';
		params[`costTable${c.iso3}`] = !c.headline
			? t.ui('cost.offer-none', { budget: budget(t), offer: next })
			: c.next
				? t.ui('cost.cell', { first: offer(c.headline), second: t.ui('cost.offer-next', { offer: next }) })
				: offer(c.headline);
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
		params[`costTime${w.iso3}`] = duration(t, w.shown);
		if (w.shownYearBefore !== null) params[`costTimeYearBefore${w.iso3}`] = duration(t, w.shownYearBefore);
	}
	return params;
}
