/**
 * Values for the placeholders of Part 08, Scenes 01 "Who is online?" and 06 "The last mile": their
 * sentences, the names in their pictures and their notes. Every number comes from
 * `src/lib/data/divide-people.json` (scripts/part-08/build_humanity.py), where each carries its sources.
 */
import people from '../data/divide-people.json';
import { pointValue } from '../divide/humanity';
import type { CueKey } from '../i18n/types';
import type { Params, Translator } from '../i18n/translator';

const { figures: fig, regions, timeline, history, points } = people;

/** A count of people in words with a sensible number of digits, such as "6.3 billion". */
const large = (t: Translator, value: number, digits: number) => t.format.large(value, digits);
/** Shares below one percent need two decimals to say anything. */
const share = (t: Translator, value: number) =>
	t.format.percent(value, value < 0.01 ? 2 : value < 0.1 ? 1 : 0);
/** The year of a value that is dated by words, such as "end of 2025". */
const yearOf = (year: number | string) => (typeof year === 'number' ? year : Number(/\d{4}/.exec(year)![0]));
/** The file of points on show, and the fine one until the drawing has said which. */
const shown = () => (pointValue() === points['100k'].each ? points['100k'] : points['10k']);
/** The year whose values rest most on interpolation. */
const mostInterpolated = timeline.moments.reduce((a, b) => (b.interpolated > a.interpolated ? b : a));

/** Values for the sentences of both scenes, or null for a sentence of another part. */
export function humanityCueParams(t: Translator, key: CueKey): { params: Params; count?: number } | null {
	const f = t.format;
	switch (key as string) {
		case 'who.online':
			return { params: { share: f.percent(fig.online.share), count: large(t, fig.online.value, 2) } };
		case 'who.offline':
		case 'lastmile.question':
			return { params: { count: large(t, fig.offline.value, 1) } };
		case 'who.start':
			return { params: { year: f.year(timeline.years[0]!) } };
		case 'lastmile.beyond-count':
			return {
				params: {
					count: large(t, fig.beyond.value, 3),
					share: f.percent(fig.beyond.share),
					africa: f.percent(fig.beyondAfrica.share)
				}
			};
		case 'lastmile.within-count':
			return { params: { count: large(t, fig.withinReach.value, 2) } };
		case 'lastmile.price':
			return {
				params: {
					amount: f.unit(fig.priceLowIncome.gigabytes, 'gigabyte'),
					share: f.percent(fig.priceLowIncome.value)
				}
			};
		case 'lastmile.phone':
			return { params: { share: f.percent(fig.handsetPoorest.value) } };
		case 'lastmile.power':
			return { params: { count: large(t, fig.electricity.value, 3) } };
		case 'lastmile.access':
			return { params: { count: large(t, fig.disability.value, 2) } };
		default:
			return key.startsWith('who.') || key.startsWith('lastmile.') ? { params: {} } : null;
	}
}

/** Values for the names in the pictures. */
export const humanityNameParams = (t: Translator): Params => ({
	whoAfrica: t.format.percent(regions.Africa.value),
	whoEurope: t.format.percent(regions.Europe.value)
});

/** Values for the notes of both scenes. */
export function humanityInfoParams(t: Translator): Params {
	const f = t.format;
	const [fine, coarse] = [points['10k'], points['100k']];
	const each = pointValue();
	const params: Params = {
		whoEachNow: each
			? f.number(each)
			: t.ui('who.either', { fine: f.number(fine.each), coarse: f.number(coarse.each) }),
		whoEachFine: f.number(fine.each),
		whoEachCoarse: f.number(coarse.each),
		whoCountFine: f.number(fine.alive2026),
		whoCountCoarse: f.number(coarse.alive2026),
		whoOnlineCount: large(t, fig.online.value, 2),
		whoOnlineShare: f.percent(fig.online.share),
		whoOfflineCount: large(t, fig.offline.value, 1),
		whoPointsOnline: large(t, shown().online2026People, 4),
		whoOnlineExact: large(t, fig.online.value, 4),
		whoUrban: f.percent(fig.urban.value),
		whoRural: f.percent(fig.rural.value),
		whoFirst: f.year(timeline.years[0]!),
		whoLast: f.year(timeline.years.at(-2)!),
		whoNow: f.year(timeline.years.at(-1)!),
		whoWdiFrom: f.year(timeline.wdiFrom),
		whoItuFrom: f.year(timeline.ituFrom),
		whoInterpolatedLabel: t.ui('who.figure.year.interpolated'),
		whoInterpolatedYear: f.year(mostInterpolated.year),
		whoInterpolatedShare: f.percent(mostInterpolated.interpolated),
		whoRegionEurope: f.percent(regions.Europe.value),
		whoRegionCis: f.percent(regions.CIS.value),
		whoRegionAmericas: f.percent(regions.Americas.value),
		whoRegionAsiaPacific: f.percent(regions['Asia-Pacific'].value),
		whoRegionArabStates: f.percent(regions['Arab States'].value),
		whoRegionAfrica: f.percent(regions.Africa.value),
		whoTaiwan: f.percent(fig.taiwan.value, 1),
		whoTaiwanYear: f.year(fig.taiwan.year),
		whoTaiwanYears: f.list(fig.taiwan.years.map((year) => f.year(year))),
		lastmileOffline: large(t, fig.offline.value, 1),
		lastmileYear: f.year(fig.beyond.year),
		lastmileBeyond: large(t, fig.beyond.value, 3),
		lastmileBeyondShare: f.percent(fig.beyond.share, 1),
		lastmileBeyondAfrica: large(t, fig.beyondAfrica.value, 3),
		lastmileBeyond4g: large(t, fig.beyond4g.value, 3),
		lastmileLarge: large(t, timeline.large, 1),
		lastmileNear: f.unit(timeline.nearKm, 'kilometer'),
		lastmilePointsBeyond: large(t, shown().beyondPeople, 3),
		lastmileCoveredRural: f.percent(fig.coveredRural.value, 1),
		lastmileWithin: large(t, fig.withinReach.value, 2),
		// A lower bound is never rounded up: 85.7 percent is "more than 8 in 10".
		lastmileWithinTenths: f.number(Math.floor(fig.withinReach.share * 10)),
		lastmileGsma: large(t, fig.gsmaUsageGap.value, 2),
		lastmileGsmaShare: f.percent(fig.gsmaUsageGap.share),
		lastmileGsmaYear: f.year(yearOf(fig.gsmaUsageGap.year)),
		lastmileAmount: f.unit(fig.priceLowIncome.gigabytes, 'gigabyte'),
		lastmilePrice: f.percent(fig.priceLowIncome.value),
		lastmilePhone: f.percent(fig.handsetPoorest.value),
		lastmilePower: large(t, fig.electricity.value, 3),
		lastmilePowerYear: f.year(fig.electricity.year),
		lastmileLiteracy: large(t, fig.literacy.value, 3),
		lastmileLiteracyYear: f.year(fig.literacy.year),
		lastmileAccess: large(t, fig.disability.value, 2),
		lastmileAccessShare: f.percent(fig.disability.share),
		lastmileRatio: f.decimal(fig.withinPerBeyond.value, 1)
	};
	for (const [i, row] of (
		history as readonly { year: number; sumShare: number; ituShare?: number }[]
	).entries()) {
		params[`whoHistory${i}Year`] = f.year(row.year);
		const sum = share(t, row.sumShare);
		params[`whoHistory${i}`] =
			row.ituShare === undefined
				? t.ui('who.history.sum', { sum })
				: t.ui('who.history.both', { sum, itu: share(t, row.ituShare) });
	}
	return params;
}
