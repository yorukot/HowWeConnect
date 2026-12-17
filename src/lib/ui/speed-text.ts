/**
 * Values for the placeholders of Part 08, Scene 02 "How fast is your Internet?": its sentences, the
 * names in its pictures and its notes. Every number comes from `src/lib/data/divide-speed.json`
 * (`scripts/part-08/build_speed_atlas.py`), where each carries its sources; the times of the download
 * are worked out from it by the formula of `divide/downloads.ts`.
 */
import speed from '../data/divide-speed.json';
import { FIRST, FILE_BYTES, idealSeconds, RACERS, received } from '../divide/downloads';
import type { CueKey, UiKey } from '../i18n/types';
import type { Params, Translator } from '../i18n/translator';

/** Countries with names and numbers in the scene, and their ISO 3166-1 alpha-2 codes for their names. */
export const SPEED_COUNTRIES = {
	TWN: 'TW',
	USA: 'US',
	BRA: 'BR',
	IND: 'IN',
	NGA: 'NG',
	DEU: 'DE',
	JPN: 'JP',
	KOR: 'KR',
	SGP: 'SG',
	AFG: 'AF'
} as const;
export type SpeedCountry = keyof typeof SPEED_COUNTRIES;

type Entry = { value: number };
type CountryRecord = Partial<Record<'fixedDownload' | 'mobileDownload' | 'fixedUpload' | 'fixedLatency', Entry>>;
const countries = speed.countries as Record<string, CountryRecord>;

/** A speed in the words of the interface, such as "260 Mbps", to whole megabits or to `digits`. */
export const mbps = (t: Translator, value: number, digits = 0) =>
	t.ui('unit.megabits' as UiKey, { value: t.format.number(value, digits) });

/**
 * A length of time in days, hours, minutes and seconds, such as "2 hours, 26 minutes, 52 seconds", without
 * the parts that are zero. `to` rounds it first: to the second, or to the minute.
 */
export function duration(t: Translator, seconds: number, display: 'short' | 'long', to: 'second' | 'minute' = 'second') {
	const step = to === 'minute' ? 60 : 1;
	const whole = Math.round(seconds / step) * step;
	const parts = [
		[Math.floor(whole / 86400), 'day'],
		[Math.floor((whole % 86400) / 3600), 'hour'],
		[Math.floor((whole % 3600) / 60), 'minute'],
		[whole % 60, 'second']
	] as const;
	const words = parts.filter(([n]) => n > 0).map(([n, unit]) => t.format.unit(n, unit, display));
	if (!words.length) return t.format.unit(0, to, display);
	return new Intl.ListFormat(t.format.locale, { type: 'unit', style: display === 'long' ? 'long' : 'narrow' }).format(
		words
	);
}

const racer = (iso3: string) => RACERS.find((r) => r.iso3 === iso3)!;
const name = (t: Translator, iso3: SpeedCountry) => t.format.region(SPEED_COUNTRIES[iso3]);

/** Values for the sentences of the scene, or null for a sentence of another part. */
export function speedCueParams(t: Translator, key: CueKey): { params: Params; count?: number } | null {
	const f = t.format;
	switch (key as string) {
		case 'speed.fixed':
			return { params: { year: f.year(speed.periodDates[0]!.slice(0, 4)) } };
		case 'speed.half':
			return {
				params: {
					count: f.number(speed.medianOfCountries.fixed.countries),
					median: mbps(t, speed.medianOfCountries.fixed.value)
				}
			};
		case 'speed.faster':
			return { params: { count: f.number(speed.mobileFaster.value), of: f.number(speed.mobileFaster.of) } };
		case 'speed.upload':
			return { params: { share: f.percent(speed.uploadShare.fixed.value) } };
		case 'speed.game':
			return { params: { size: f.unit(FILE_BYTES / 1e9, 'gigabyte') } };
		case 'speed.first':
			return { params: { country: name(t, 'USA'), time: duration(t, FIRST, 'long', 'minute') } };
		case 'speed.last': {
			const last = RACERS.reduce((a, b) => (b.seconds > a.seconds ? b : a));
			return {
				params: { country: name(t, last.iso3 as SpeedCountry), time: duration(t, last.seconds, 'long', 'minute') }
			};
		}
		default:
			return key.startsWith('speed.') ? { params: {} } : null;
	}
}

/** Values for the names in the pictures: `speedName…`, `speedFixed…` and so on for each country. */
export function speedNameParams(t: Translator): Params {
	const f = t.format;
	const params: Params = {};
	for (const iso3 of Object.keys(SPEED_COUNTRIES) as SpeedCountry[]) {
		const c = countries[iso3] ?? {};
		params[`speedName${iso3}`] = name(t, iso3);
		if (c.fixedDownload) params[`speedFixed${iso3}`] = mbps(t, c.fixedDownload.value);
		if (c.mobileDownload) params[`speedMobile${iso3}`] = mbps(t, c.mobileDownload.value);
		if (c.fixedUpload) params[`speedUpload${iso3}`] = mbps(t, c.fixedUpload.value);
		if (c.fixedLatency) params[`speedLatency${iso3}`] = f.unit(c.fixedLatency.value, 'millisecond');
	}
	for (const r of RACERS) {
		params[`speedShare${r.iso3}`] = f.percent(received(r, FIRST));
		params[`speedTime${r.iso3}`] = duration(t, r.seconds, 'short', 'minute');
	}
	return params;
}

/** Values for the notes of the scene. */
export function speedInfoParams(t: Translator): Params {
	const f = t.format;
	const { coverage, medianOfCountries: median } = speed;
	const n = (v: number) => f.number(v);
	const rows: Params = {};
	for (const r of RACERS) {
		const row = speed.race.rows.find((x) => x.iso3 === r.iso3)!;
		rows[`speedRow${r.iso3}`] = t.ui('speed.info.row' as UiKey, {
			speed: mbps(t, r.mbps, 2),
			tests: n(row.tests),
			time: duration(t, r.seconds, 'long')
		});
	}
	const reference = (mbpsValue: number) => duration(t, idealSeconds(FILE_BYTES, mbpsValue), 'long');
	return {
		...speedNameParams(t),
		...rows,
		speedAttribution: speed.attribution,
		speedYear: f.year(speed.periodDates[0]!.slice(0, 4)),
		speedFrom: f.date(speed.periodDates[0]!),
		speedTo: f.date(speed.periodDates[1]!),
		speedTestsFixed: f.large(speed.tests.fixed.value, 3),
		speedTestsMobile: f.large(speed.tests.mobile.value, 3),
		speedMinimum: n(speed.minimumTests),
		speedMeasuredFixed: n(coverage.fixed.measured),
		speedFewFixed: n(coverage.fixed.few),
		speedNotCoveredFixed: n(coverage.fixed.notCovered),
		speedNoDataFixed: n(coverage.fixed.noData),
		speedMeasuredMobile: n(coverage.mobile.measured),
		speedFewMobile: n(coverage.mobile.few),
		speedNotCoveredMobile: n(coverage.mobile.notCovered),
		speedNoDataMobile: n(coverage.mobile.noData),
		speedNotCovered: f.list(speed.notCovered.map((iso3) => f.region(regionCode(iso3)))),
		speedMedianFixed: mbps(t, median.fixed.value),
		speedMedianMobile: mbps(t, median.mobile.value),
		speedMedianCountriesFixed: n(median.fixed.countries),
		speedMedianCountriesMobile: n(median.mobile.countries),
		speedLowest: mbps(t, speed.spread.fixed.value[0]!, 1),
		speedHighest: mbps(t, speed.spread.fixed.value[1]!),
		speedStops: f.list(speed.stops.map((s) => n(s))),
		speedLatencyStops: f.list(speed.latencyStops.map((s) => n(s))),
		speedClassesFixed: f.list(speed.classes.fixed.map((s) => n(s))),
		speedMobileFaster: n(speed.mobileFaster.value),
		speedMobileOf: n(speed.mobileFaster.of),
		speedUploadShareFixed: f.percent(speed.uploadShare.fixed.value),
		speedUploadShareMobile: f.percent(speed.uploadShare.mobile.value),
		speedMlabCountries: n(speed.mlab.download.countries),
		speedMlabSpearman: f.decimal(speed.mlab.download.spearman, 2),
		speedMlabRatio: f.decimal(speed.mlab.download.ratio, 1),
		speedMlabUploadCountries: n(speed.mlab.upload.countries),
		speedMlabUploadSpearman: f.decimal(speed.mlab.upload.spearman, 2),
		speedFile: f.unit(FILE_BYTES / 1e9, 'gigabyte'),
		speedTile: f.unit(TILE_METRES, 'meter'),
		speedRef1000: reference(1000),
		speedRef1: reference(1),
		speedRefMbps1000: mbps(t, 1000),
		speedRefMbps1: mbps(t, 1)
	};
}

/** Side of a tile of Ookla's open data at the equator, rounded as in its description (zoom level 16). */
const TILE_METRES = 610;

/** Alpha-2 codes of the countries that the release does not cover, for their names. */
const NOT_COVERED: Record<string, string> = { BLR: 'BY', CUB: 'CU', IRN: 'IR', PRK: 'KP', RUS: 'RU', SYR: 'SY' };
const regionCode = (iso3: string) => NOT_COVERED[iso3] ?? iso3;

/** Rows of the sentences in the column of text: `layouts/divide-speed.ts`. */
export { SPEED_LAYOUT } from './layouts/divide-speed';
