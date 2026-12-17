/**
 * The words and numbers of the Internet Atlas of the Earth home (`earth/atlas.ts`): names of countries,
 * values with their units, and the years and periods that they are of.
 */
import type { Reading } from '../earth/atlas';
import type { Regions } from '../divide/atlas';
import type { UiKey } from '../i18n/types';
import type { Translator } from '../i18n/translator';

type Region = Regions['regions'][number];

/**
 * Name of a region in the language of the page. Regions without an ISO code keep Natural Earth's
 * English name. Taiwan is named "Taiwan" in every language that names it so.
 */
export const regionName = (t: Translator, region: Region): string =>
	region.iso2 ? t.format.region(region.iso2) : region.name;

/** A value with its unit, short. */
export function valueText(t: Translator, reading: Pick<Reading, 'value' | 'unit'>): string {
	const f = t.format;
	const v = reading.value;
	if (v === null) return '';
	switch (reading.unit) {
		case 'people':
			return f.large(v, 3);
		case 'percent':
			return t.ui('atlas.percent', { value: f.decimal(v, v >= 99.95 || v < 0.05 ? 0 : 1) });
		case 'megabits':
			return t.ui('unit.megabits', { value: f.decimal(v, v < 10 ? 1 : 0) });
		case 'milliseconds':
			return t.ui('unit.milliseconds', { value: f.decimal(v, v < 10 ? 1 : 0) });
		case 'addresses':
			return f.number(v);
		case 'per-person':
			return f.decimal(v, v < 0.1 ? 3 : 2);
		case 'minutes':
			return v < 120 ? f.unit(v, 'minute') : f.unit(v / 60, 'hour', 'short', 1);
	}
}

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH = /^(\d{4})-(\d{2})$/;

/** A year, a quarter, a day or a span of them, as the locale writes it. */
export function whenText(t: Translator, when: Reading['when']): string {
	const f = t.format;
	if (when === null) return '';
	if (typeof when === 'number') return f.year(when);
	const quarter = /^(\d{4})-Q(\d)$/.exec(when);
	if (quarter) return t.ui('atlas.quarter', { quarter: f.year(quarter[2]!), year: f.year(quarter[1]!) });
	if (DAY.test(when)) return f.date(when);
	const [a, b] = when.split('/');
	if (a && b && DAY.test(a) && DAY.test(b))
		return new Intl.DateTimeFormat(t.locale, { dateStyle: 'medium', timeZone: 'UTC' }).formatRange(
			new Date(a),
			new Date(b)
		);
	if (a && b && /^\d{4}$/.test(a) && /^\d{4}$/.test(b)) return `${f.year(a)}–${f.year(b)}`;
	if (a && b && MONTH.test(a) && MONTH.test(b)) {
		const months = new Intl.DateTimeFormat(t.locale, { year: 'numeric', month: 'short', timeZone: 'UTC' });
		return months.formatRange(new Date(`${a}-15`), new Date(`${b}-15`));
	}
	return f.year(when);
}

/** The year or period of a reading, said in full where it needs words. */
export function whenOf(t: Translator, reading: Reading): string {
	if (reading.value === null) return '';
	if (reading.metric === 'population' && typeof reading.when === 'number')
		return t.ui('atlas.population.when', { year: t.format.year(reading.when) });
	return whenText(t, reading.when);
}

/** Why a value is missing, in words. */
export const missingText = (t: Translator, reading: Reading): string =>
	reading.missing ? t.ui(reading.missing as UiKey) : '';

/**
 * A search of names that ignores case and accents, and also finds the ISO codes and Natural Earth's
 * English name.
 */
export function searchRegions<T extends { name: string; region: Region }>(
	rows: readonly T[],
	query: string,
	locale: string
): T[] {
	const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase(locale);
	const q = fold(query.trim());
	if (!q) return [...rows];
	const scored = rows.flatMap((row) => {
		const names = [row.name, row.region.name].map(fold);
		const codes = [row.region.key, row.region.iso2 ?? ''].map(fold);
		const rank = names.some((n) => n.startsWith(q))
			? 0
			: codes.includes(q)
				? 1
				: names.some((n) => n.includes(` ${q}`) || n.includes(q))
					? 2
					: -1;
		return rank < 0 ? [] : [{ row, rank }];
	});
	return scored.sort((a, b) => a.rank - b.rank).map(({ row }) => row);
}
