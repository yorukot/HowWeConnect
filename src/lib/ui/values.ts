import {
	DRIVES_PER_SECOND,
	BYTES_PER_SECOND,
	HDD,
	HDD_COUNT,
	HDD_STACK,
	MOON_DISTANCE,
	ORBITS,
	TRAFFIC_ZB,
	UPDATED,
	YEAR,
	ZETTABYTES
} from '../physics/facts';
import cables from '../data/cable-facts.json';
import facts from '../data/facts.json';
import mix from '../data/traffic-mix.json';
import ocean from '../data/ocean.json';
import remote from '../data/remote.json';
import space from '../data/space.json';
import journey from '../data/travel.json';
import usage from '../data/users.json';
import { MIX, STREAMING, together } from '../tour/mix';
import { users } from '../tour/users';
import { PAIR_DESIGN } from '../ocean/capacity';
import { LONGEST_MORE_KM, TOTAL, TOTAL_LOOPS } from '../ocean/lengths';
import { EXAMPLE_KM, FIBER_SPEED_KM_S, milliseconds, oneWay } from '../ocean/propagation';
import { STEEPER } from '../ocean/way';
import { STOPS } from '../space/height-views';
import { footprintShare } from '../space/visibility';
import { raceResult } from '../space/link-views';
import type { CueKey } from '../i18n/types';
import { journeyParams } from './journey-text';
import { humanityCueParams, humanityInfoParams, humanityNameParams } from './humanity-text';
import { addressCueParams, addressParams } from '../divide/address-values';
import { speedCueParams, speedInfoParams, speedNameParams } from './speed-text';
import { costCueParams, costInfoParams, costNameParams } from '../divide/cost-values';
import { shapeCueParams, shapeInfoParams, shapeNameParams } from '../divide/shape-text';
import type { Params, Translator } from '../i18n/translator';

const derived = (key: keyof typeof facts.derived) => Number(facts.derived[key]);
const milestone = (id: string) => facts.milestones.find((m) => m.id === id)!.drives;

/** Share of a group in one of the tables about people and machines, of one. */
const part = (table: keyof typeof usage.distributions, id: string): number =>
	Number((usage.distributions[table].shares as [string, number][]).find(([name]) => name === id)![1]) / 100;

/** Values for the placeholders of each tour text. */
export function cueParams(t: Translator, key: CueKey): { params: Params; count?: number } {
	const f = t.format;
	const annual = f.decimal(Number(TRAFFIC_ZB), 1);
	switch (key) {
		case 'traffic.lead':
		case 'multiply.year':
			return { params: { year: f.year(YEAR) } };
		case 'traffic.figure':
			return { params: { value: annual }, count: ZETTABYTES };
		case 'stack.count':
			return { params: { count: f.number(HDD_COUNT) } };
		case 'stack.result':
			return { params: { distance: f.unit(Math.ceil(HDD_STACK / 1e6) * 1000, 'kilometer', 'long') } };
		case 'multiply.by':
			return { params: { value: annual } };
		case 'second.figure':
			return { params: { value: f.number(Math.ceil(DRIVES_PER_SECOND)) } };
		case 'sample.imagine':
			return { params: { amount: f.unit(100, 'gigabyte'), year: f.year(mix.period) } };
		case 'sample.unit':
			return { params: { share: f.percent(0.01) } };
		case 'streaming.share':
			return { params: { share: f.percent(together(MIX.content, STREAMING)) } };
		case 'remaining.question':
			return {
				params: { amount: f.unit(100 - Math.round(100 * together(MIX.content, STREAMING)), 'gigabyte') }
			};
		case 'remaining.messaging':
			return { params: { share: f.percent(together(MIX.content, ['messaging'])) } };
		case 'apps.share':
		case 'companies.share': {
			const figure = mix.figures[key === 'apps.share' ? 'top-apps' : 'top-companies'];
			const { total } = mix.distributions['apps-mobile'];
			return {
				params: {
					share: f.percent(figure.share / 100),
					part: f.unit(figure.volume.value, figure.volume.unit, 'short', figure.volume.digits),
					whole: f.unit(total.value, total.unit, 'short', total.digits),
					year: f.year(mix.period)
				}
			};
		}
		case 'people.online':
			return { params: { count: f.number(users().online) } };
		case 'people.offline':
			return {
				params: {
					rest: f.number(100 - users().online),
					count: f.large(usage.figures.peopleOffline, 1)
				}
			};
		case 'connections.unit':
		case 'pages.unit':
			return { params: { share: f.percent(0.01) } };
		case 'connections.machines':
			return { params: { share: f.percent(part('mobile-connections', 'machines')) } };
		case 'quiet.cards':
			return {
				params: {
					share: f.percent(part('belgium-sims', 'machines'), 0),
					year: f.year(usage.distributions['belgium-sims'].period)
				}
			};
		case 'quiet.thousand':
			return { params: { amount: f.unit(1000, 'gigabyte', 'long') } };
		case 'quiet.data':
			return { params: { count: f.number(users().lit.length) } };
		case 'pages.bots':
			return { params: { year: f.year(usage.distributions['page-requests'].period) } };
		case 'pages.share':
			return { params: { share: f.percent(1 - part('page-requests', 'people')) } };
		case 'counting.files':
			return { params: { share: f.percent(part('all-requests', 'machines')) } };
		case 'crawlers.training':
			return { params: { whole: f.number(100), count: f.number(100 * part('crawler-purpose', 'training')) } };
		case 'crawlers.asked':
			return { params: { count: f.number(100 * part('crawler-purpose', 'user-action')) } };
		case 'light.speed':
			return { params: { speed: f.unit(FIBER_SPEED_KM_S, 'kilometer', 'long') } };
		case 'light.example':
			return {
				params: {
					distance: f.unit(EXAMPLE_KM, 'kilometer', 'long'),
					time: f.unit(milliseconds(oneWay(EXAMPLE_KM)), 'millisecond', 'long')
				}
			};
		case 'capacity.pair':
			return { params: { rate: f.unit(PAIR_DESIGN.tbps, 'terabit', 'long') } };
		case 'planet.length':
			return { params: { distance: f.largeUnit(TOTAL.km, 'kilometer', 2) } };
		case 'planet.circle':
			return { params: { trips: f.number(TOTAL_LOOPS.whole) } };
		case 'distance.high':
			return { params: { height: f.unit(Math.ceil(ORBITS.geo / 1e6) * 1000, 'kilometer', 'long') } };
		case 'both.requests': {
			const { whole, count, year } = space.requests;
			return { params: { whole: f.number(whole), count: f.number(count), year: f.year(year) } };
		}
		case 'ending.time':
		case 'ending.amount': {
			// While they are on show they change (`journey-text.ts`); here as at the start of a journey.
			const { params, count } = journeyParams(t, key, { seconds: 0, since: 'journey' });
			return { params, count };
		}
		default:
			return (
				humanityCueParams(t, key) ??
				addressCueParams(t, key) ??
				speedCueParams(t, key) ??
				costCueParams(t, key) ??
				shapeCueParams(t, key) ?? { params: {} }
			);
	}
}

/** How long a way of the race is, to a hundred kilometers, and how long light takes for it. */
const roughly = (t: Translator, way: 'glass' | 'space') =>
	t.format.unit(Math.round(raceResult().length[way] / 1e5) * 100, 'kilometer');
const lightTime = (t: Translator, way: 'glass' | 'space') =>
	t.format.unit(Math.round(raceResult().delay[way] * 1000), 'millisecond');
/** Values for the names in the picture that say a number. */
export const nameParams = (t: Translator): Params => ({
	...humanityNameParams(t),
	...addressParams(t),
	...speedNameParams(t),
	...costNameParams(t),
	...shapeNameParams(t),
	lowShare: t.format.percent(footprintShare(STOPS.broadband), 1),
	mediumShare: t.format.percent(footprintShare(STOPS.navigation)),
	geoShare: t.format.percent(footprintShare(STOPS.geostationary)),
	beyond: t.format.unit(Math.round(LONGEST_MORE_KM), 'kilometer'),
	steeper: t.format.number(Math.round(STEEPER)),
	amplifierFrom: t.format.number(ocean.figures['amplifier-from'].value),
	amplifierTo: t.format.number(ocean.figures['amplifier-to'].value),
	pairRate: t.ui('unit.terabits', { value: t.format.number(PAIR_DESIGN.tbps) }),
	pairs: t.format.number(ocean.figures['pairs-built'].value),
	otherPairs: t.format.number(ocean.figures['pairs-built'].value - 1),
	// Worked out when a name asks for them, and then kept: the ways of the race need a moment.
	get raceCable() {
		return roughly(t, 'glass');
	},
	get raceSpace() {
		return roughly(t, 'space');
	},
	get raceCableTime() {
		return lightTime(t, 'glass');
	},
	get raceSpaceTime() {
		return lightTime(t, 'space');
	}
});

interface Volume {
	value: number;
	unit: string;
	digits: number;
	printedShare?: string | null;
}

/** "disney-plus" as part of a placeholder: "DisneyPlus". */
const pascal = (id: string) => id.replace(/(?:^|-)(\w)/g, (_, first: string) => first.toUpperCase());

/**
 * Names, volumes and shares of the traffic tables. Every row of a table has three values,
 * such as {mobileYoutube}, {mobileYoutubeVolume} and {mobileYoutubePrinted}; figures that
 * the story states have two, such as {figureTopApps} and {figureTopAppsVolume}.
 */
function mixParams({ format: f }: Translator): Params {
	const volume = (v: Volume) => f.unit(v.value, v.unit, 'short', v.digits);
	const params: Params = {};
	for (const [id, name] of Object.entries(mix.names)) params[`name${pascal(id)}`] = name;
	for (const table of Object.values(mix.distributions)) {
		const group = table.dimension === 'content' ? 'content' : table.network;
		const volumes: Record<string, Volume> = table.volumes;
		params[`${group}Total`] = volume(table.total);
		for (const [id, share] of table.shares as [string, number][]) {
			const key = group + pascal(id);
			const { printedShare } = volumes[id]!;
			params[key] = f.percent(share / 100, table.digits);
			params[`${key}Rounded`] = f.percent(share / 100);
			params[`${key}Volume`] = volume(volumes[id]!);
			if (printedShare) params[`${key}Printed`] = f.percent(Number(printedShare) / 100);
		}
	}
	for (const [id, figure] of Object.entries(mix.figures)) {
		params[`figure${pascal(id)}`] = f.percent(figure.share / 100, figure.digits);
		params[`figure${pascal(id)}Volume`] = volume(figure.volume);
	}
	return params;
}

interface Amount {
	value: number;
	scale: number;
	digits: number;
}

/**
 * An amount published in thousands, millions or billions as a whole number in words, with as many
 * digits as it was published with. Beside {usersBelgiumSimsMachinesAmount}, whose text names the
 * unit, comes {usersBelgiumSimsMachinesCount}, which needs none: the languages that count in lakh
 * and crore, or in 万 and 亿, write it their own way.
 */
const whole = (f: Translator['format'], { value, scale, digits }: Amount) =>
	f.large(value, Math.max(1, Math.floor(Math.log10(Math.abs(value / scale))) + 1 + Math.max(0, digits)));

/**
 * Shares and amounts of "Who is using it?", such as {usersBelgiumSimsMachines} and
 * {usersBelgiumSimsMachinesAmount}. Amounts are given in the thousands, millions or billions
 * they are published in; the text names the unit. Numbers that only the notes use follow the
 * same pattern, such as {usersDataPerMachine}.
 */
function usersParams({ format: f }: Translator): Params {
	const amount = (a: Amount) => f.number(a.value / a.scale, a.digits);
	const params: Params = {
		usersPeopleOnline: f.decimal(usage.figures.peopleOnline / 1e9, 1),
		usersPeopleOffline: f.decimal(usage.figures.peopleOffline / 1e9, 1),
		usersPeopleOnlineCount: f.large(usage.figures.peopleOnline, 2),
		usersPeopleOfflineCount: f.large(usage.figures.peopleOffline, 2)
	};
	for (const [id, table] of Object.entries(usage.distributions)) {
		const rows: Record<string, { amount: Amount | null }> = table.rows;
		for (const [group, share] of table.shares as [string, number][]) {
			const key = `users${pascal(id)}${pascal(group)}`;
			const published = rows[group]!.amount;
			params[key] = f.percent(share / 100, table.digits);
			if (published) params[`${key}Amount`] = amount(published);
			if (published) params[`${key}Count`] = whole(f, published);
		}
	}
	for (const [id, v] of Object.entries(usage.context))
		params[`users${pascal(id)}`] =
			v.unit === 'percent'
				? f.percent(v.value / 100, v.digits)
				: v.unit === 'count'
					? amount(v)
					: f.unit(v.value, v.unit, 'short', v.digits);
	for (const [id, v] of Object.entries(usage.context))
		if (v.unit === 'count' && v.scale > 1) params[`users${pascal(id)}Count`] = whole(f, v);
	return params;
}

interface Figure {
	value: number;
	unit: string;
	digits: number;
	scale: number;
	part?: number;
	whole?: number;
}

/**
 * Numbers of one part of the notes, such as {travelNetworks} for the figure "networks" of the part
 * "travel". Another part only needs its own file of figures and its own prefix. Lengths come with their unit, a share
 * with its sign; for a plain count and for millionths of a second the text names the unit.
 * Negative digits round to tens, hundreds or thousands. A share also has the two counts it was
 * made from, such as {travelLinesFttxPart} and {travelLinesFttxWhole}.
 */
function figureParams(prefix: string, figures: Record<string, Figure>, { format: f }: Translator): Params {
	const params: Params = {};
	for (const [id, figure] of Object.entries(figures)) {
		const key = prefix + pascal(id);
		const { unit, scale } = figure;
		const digits = Math.max(0, figure.digits);
		const step = 10 ** Math.max(0, -figure.digits);
		const value = figure.value / scale;
		const shown = step > 1 ? Math.round(value / step) * step : value;
		params[key] =
			unit === 'percent'
				? f.percent(shown / 100, digits)
				: unit === 'count' || unit === 'microsecond'
					? f.number(shown, digits)
					: f.unit(shown, unit, 'short', digits);
		// The same count in words of the language, such as "7.47 million" or "74.7 लाख".
		if (unit === 'count' && scale > 1)
			params[`${key}Count`] = whole(f, { value: figure.value, scale, digits });
		if (figure.part && figure.whole) {
			params[`${key}Part`] = f.number(figure.part);
			params[`${key}Whole`] = f.number(figure.whole);
		}
	}
	return params;
}

/** How many cables are shown, and how much of their course comes from which chart. */
function cableParams({ format: f }: Translator): Params {
	const charted: Record<string, number> = cables.chartedKm;
	const from = (source: string) =>
		f.percent(
			Object.entries(charted).reduce((sum, [id, km]) => sum + (id.startsWith(source) ? km : 0), 0) /
				cables.km,
			1
		);
	return {
		cables: f.number(cables.cables),
		cableLandings: f.number(cables.landings),
		cableLandingsExact: f.number(cables.landingsExact),
		cableLandingsTown: f.number(cables.landings - cables.landingsExact),
		cableYearUnknown: f.number(cables.yearUnknown),
		cableOpen: f.number(cables.open),
		cableLength: f.large(cables.km, 2),
		cableCharted: f.percent(cables.charted, 1),
		cableComputed: f.percent(1 - cables.charted, 1),
		cableFromNoaa: from('noaa'),
		cableFromAcma: from('acma'),
		cableFromOsm: from('osm'),
		cableFromEmodnet: from('emodnet'),
		cableFromBritishColumbia: from('bc-')
	};
}

/** Values for the placeholders of the notes panel. */
export function infoParams(t: Translator): Params {
	const f = t.format;
	const km = (metres: number) => f.unit(metres / 1000, 'kilometer');
	const zb = (value: number) => `${f.decimal(value, 1)} ZB`;
	return {
		...mixParams(t),
		...usersParams(t),
		...figureParams('travel', journey.figures, t),
		...cableParams(t),
		...figureParams('ocean', ocean.figures, t),
		...figureParams('remote', remote.figures, t),
		...humanityInfoParams(t),
		...addressParams(t),
		...speedInfoParams(t),
		...costInfoParams(t),
		...shapeInfoParams(t),
		year: f.year(YEAR),
		annual: zb(Number(TRAFFIC_ZB)),
		fixed: zb(facts.measurements['traffic.fixed'].value),
		mobile: zb(facts.measurements['traffic.mobile'].value),
		hddCount: f.number(HDD_COUNT),
		stack: km(HDD_STACK),
		stackEarths: f.number(derived('hdd.stackEarthDiameters'), 2),
		tower: f.number(milestone('taipei101')),
		airliner: f.number(milestone('airliner')),
		station: f.number(milestone('iss')),
		orbit: f.number(milestone('orbit')),
		moon: km(MOON_DISTANCE),
		moonSurface: km(derived('moon.surfaceDistance')),
		hddYear: f.number(derived('hdd.countYear')),
		stackYear: km(derived('hdd.stackYear')),
		seconds: f.number(derived('traffic.secondsInYear')),
		rate: f.number(BYTES_PER_SECOND / 1e12, 2),
		rateGb: f.number(Math.floor(BYTES_PER_SECOND / 1e9)),
		hddHeight: f.unit(HDD.height * 1000, 'millimeter', 'short', 2),
		updated: f.date(UPDATED)
	};
}
