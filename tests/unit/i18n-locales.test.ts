/**
 * Every published language against the English text: the same placeholders, emphasis, links,
 * sections and plural forms its own rules know. Text that is not translated yet falls back to
 * English on the site; here it is only listed, because new English text arrives before its
 * translations do.
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { en } from '#lib/i18n/locales/en/index.ts';
import { DEFAULT_LOCALE, LOCALES } from '#lib/i18n/registry.ts';
import { Translator } from '#lib/i18n/translator.ts';
import { cueParams, infoParams } from '#lib/ui/values.ts';
import type { Catalog, InfoSection, Plural } from '#lib/i18n/types.ts';
import { pseudoCatalog, pseudoLocale } from '../support/pseudo.ts';

type Entry = string | Plural;

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).sort();
/** What stands between [[ and ]]: a placeholder is kept, a word may be translated. */
const emphasis = (text: string) =>
	[...text.matchAll(/\[\[(.*?)\]\]/gs)].map((m) => placeholders(m[1]!).join(',') || 'word');
const links = (text: string) => [...text.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]!).sort();
const forms = (entry: Entry) => (typeof entry === 'string' ? [entry] : Object.values(entry));
const union = (entry: Entry) => [...new Set(forms(entry).flatMap(placeholders))].sort();

/** Every value the text of the notes can be given, in English. */
const filled = infoParams(new Translator('en', 'ltr', en));
/**
 * The name of a placeholder as English has it. A number published in millions or billions also comes
 * whole, in the words of the language (`{usersPeopleOnlineCount}` for "{usersPeopleOnline} billion"):
 * a translation may use either.
 */
function english(name: string, wanted: readonly string[]): string {
	if (wanted.includes(name) || !name.endsWith('Count') || !(name in filled)) return name;
	const base = name.slice(0, -'Count'.length);
	return [`${base}Amount`, base].find((n) => wanted.includes(n)) ?? name;
}
const named = (names: readonly string[], wanted: readonly string[]) =>
	[...new Set(names.map((n) => english(n, wanted)))].sort();

/** Problems of one entry, compared with the English one; nothing for a good one. */
function compare(key: string, own: Entry, theirs: Entry, rules: Intl.PluralRules): string[] {
	const problems: string[] = [];
	if (typeof theirs === 'string' && typeof own !== 'string')
		problems.push(`${key}: plural forms for a plain text`);
	if (typeof own !== 'string') {
		const valid = new Set<string>(rules.resolvedOptions().pluralCategories);
		for (const form of Object.keys(own))
			if (!valid.has(form)) problems.push(`${key}: no plural form "${form}"`);
		if (!('other' in own)) problems.push(`${key}: no form "other"`);
	}
	const wanted = union(theirs);
	const mine = named(union(own), wanted);
	if (mine.join() !== wanted.join()) problems.push(`${key}: placeholders ${mine} ≠ ${wanted}`);
	const model = typeof theirs === 'string' ? theirs : theirs.other;
	for (const form of forms(own)) {
		const stray = named(placeholders(form), wanted).filter((name) => !wanted.includes(name));
		if (stray.length) problems.push(`${key}: unknown placeholder ${stray}`);
		if (emphasis(form).join() !== emphasis(model).join())
			problems.push(`${key}: emphasis [[…]] ${emphasis(form)} ≠ ${emphasis(model)}`);
		if ((form.match(/\[\[/g) ?? []).length !== (form.match(/\]\]/g) ?? []).length)
			problems.push(`${key}: unpaired [[ ]]`);
		if (links(form).join() !== links(model).join()) problems.push(`${key}: link targets differ`);
		if (!form.trim()) problems.push(`${key}: empty`);
	}
	return problems;
}

function compareSection(own: InfoSection, english: InfoSection): string[] {
	const text = (s: InfoSection) =>
		s.blocks.flatMap((b) =>
			'p' in b ? [b.p] : 'list' in b ? b.list : 'table' in b ? b.table.flat() : 'h' in b ? [b.h] : []
		);
	const headings = (s: InfoSection) => s.blocks.flatMap((b) => ('h' in b && b.id ? [b.id] : []));
	const sources = (s: InfoSection) => s.blocks.flatMap((b) => ('sources' in b ? b.sources : []));
	const targets = (s: InfoSection) => text(s).flatMap(links).sort().join();
	const names = (s: InfoSection) => [...new Set(text(s).flatMap(placeholders))].sort();
	const at = `info ${own.id}`;
	const problems: string[] = [];
	if (!own.title.trim()) problems.push(`${at}: no title`);
	if (headings(own).join() !== headings(english).join()) problems.push(`${at}: heading ids differ`);
	if (sources(own).join() !== sources(english).join()) problems.push(`${at}: sources differ`);
	if (targets(own) !== targets(english)) problems.push(`${at}: link targets differ`);
	const wanted = names(english);
	const mine = named(names(own), wanted);
	if (mine.join() !== wanted.join()) problems.push(`${at}: placeholders ${mine} ≠ ${wanted}`);
	return problems;
}

/** Problems of a whole catalog, and what is not translated yet. */
function audit(code: string, catalog: Catalog) {
	const rules = new Intl.PluralRules(code);
	const problems: string[] = [];
	const missing: string[] = [];
	const groups: [string, Record<string, Entry>, Partial<Record<string, Entry>>][] = [
		['ui', en.ui, catalog.ui],
		['cue', en.narrative.cues, catalog.narrative.cues],
		['scene', en.narrative.scenes, catalog.narrative.scenes]
	];
	for (const [group, english, own] of groups) {
		for (const key of Object.keys(own))
			if (!(key in english)) problems.push(`${group} ${key}: not in the English text`);
		for (const [key, entry] of Object.entries(english)) {
			const mine = own[key];
			if (mine === undefined) missing.push(`${group} ${key}`);
			else problems.push(...compare(`${group} ${key}`, mine, entry, rules));
		}
	}
	const sections = catalog.info ?? [];
	const englishIds = en.info.map((s) => s.id);
	const ids = sections.map((s) => s.id);
	if (new Set(ids).size !== ids.length) problems.push('info: a section id twice');
	for (const id of ids) if (!englishIds.includes(id)) problems.push(`info ${id}: not in the English text`);
	const known = ids.filter((id) => englishIds.includes(id));
	if (known.join() !== englishIds.filter((id) => known.includes(id)).join())
		problems.push('info: sections in another order than the English ones');
	for (const english of en.info) {
		const own = sections.find((s) => s.id === english.id);
		if (!own) missing.push(`info ${english.id}`);
		else problems.push(...compareSection(own, english));
	}
	return { problems, missing };
}

/**
 * The script each language brings its own fonts for, and the punctuation that goes with it. Words
 * in other scripts, such as a title quoted as published, are drawn by the fonts of the device, as
 * they are in English.
 */
const SCRIPT: Record<string, RegExp> = {
	'zh-Hant': /[\p{scx=Han}\u3000-\u303f\uff00-\uffef]/u,
	ja: /[\p{scx=Han}\p{scx=Hiragana}\p{scx=Katakana}\u3000-\u303f\uff00-\uffef]/u
};

/** Characters of its own script in a catalog. */
function letters(code: string, catalog: Catalog): Set<string> {
	const strings: string[] = [];
	const walk = (value: unknown) => {
		if (typeof value === 'string') strings.push(value);
		else if (value && typeof value === 'object') Object.values(value).forEach(walk);
	};
	walk(catalog);
	return new Set([...strings.join('')].filter((c) => SCRIPT[code]!.test(c)));
}

/** Code points of the unicode-range lines of a stylesheet. */
function ranges(css: string): [number, number][] {
	return [...css.matchAll(/unicode-range:([^;]+);/g)].flatMap((m) =>
		m[1]!.split(',').map((part) => {
			const [from, to = from] = part.trim().replace(/^U\+/i, '').split('-');
			return [parseInt(from!, 16), parseInt(to!, 16)] as [number, number];
		})
	);
}

describe('registry', () => {
	it('publishes English first, then Traditional Chinese, Spanish and Japanese', () => {
		expect(LOCALES.map((l) => l.code)).toEqual(['en', 'zh-Hant', 'es', 'ja']);
		expect(LOCALES[0]!.code).toBe(DEFAULT_LOCALE);
		expect(new Set(LOCALES.map((l) => l.name)).size).toBe(LOCALES.length);
		for (const l of LOCALES) expect(Intl.getCanonicalLocales(l.code)[0], l.code).toBe(l.code);
	});
	it('has fonts for every script that Instrument Sans and Newsreader lack, and only there', () => {
		for (const l of LOCALES) {
			const sheet = `static/fonts/${l.code}/fonts.css`;
			expect(existsSync(sheet), sheet).toBe(l.fonts);
		}
	});
});

describe.each(LOCALES.filter((l) => l.code !== DEFAULT_LOCALE))('$code ($name)', (locale) => {
	it('keeps placeholders, emphasis, links, sections and plural forms', async () => {
		const catalog = await locale.load();
		const { problems, missing } = audit(locale.code, catalog);
		if (missing.length)
			console.warn(
				`${locale.code}: ${missing.length} entries not translated yet (English shows):\n  ` +
					missing.slice(0, 30).join('\n  ') +
					(missing.length > 30 ? '\n  …' : '')
			);
		expect(problems).toEqual([]);
	});
	it('reads its text with its own numbers', async () => {
		const t = new Translator(locale.code, locale.dir, await locale.load());
		expect(t.ui('site.title').length).toBeGreaterThan(0);
		expect(t.info.map((s) => s.id)).toEqual(en.info.map((s) => s.id));
		expect(t.format.year(2026)).toBe('2026');
	});
	it.runIf(locale.fonts)('has a glyph in its own fonts for every letter of its text', async () => {
		const covered = ranges(readFileSync(`static/fonts/${locale.code}/fonts.css`, 'utf8'));
		// A Chinese title quoted as published is in the English text as well, drawn by the fonts of the device.
		const quoted = letters(locale.code, en);
		const absent = [...letters(locale.code, await locale.load())].filter((c) => {
			const n = c.codePointAt(0)!;
			return !quoted.has(c) && !covered.some(([from, to]) => n >= from && n <= to);
		});
		// After the text has changed: .venv/bin/python scripts/assets/subset_fonts.py
		expect(absent.join(' ')).toBe('');
	});
});

describe('the checks themselves', () => {
	it('pass the pseudo-locale, which changes every letter and keeps everything else', () => {
		expect(audit(pseudoLocale.code, pseudoCatalog).problems).toEqual([]);
	});
	it('catch a lost placeholder, a lost emphasis, a stray plural form and a moved link', () => {
		const broken: Catalog = {
			ui: { 'tour.progress': 'Step', 'info.read': 'read {date} [x](#about)' },
			narrative: {
				cues: { 'traffic.figure': { one: '{value} ZB', other: '{value} ZB', few: '{value}' } },
				scenes: {}
			}
		};
		const { problems } = audit('en', broken);
		expect(problems.some((p) => p.startsWith('ui tour.progress: placeholders'))).toBe(true);
		expect(problems.some((p) => p.startsWith('ui info.read: link targets'))).toBe(true);
		expect(problems).toContain('cue traffic.figure: no plural form "few"');
		expect(problems.some((p) => p.startsWith('cue traffic.figure: emphasis'))).toBe(true);
	});
});

describe('a panel with fewer sections than the English one', () => {
	const [first, second] = en.info;
	const partial: Catalog = {
		ui: {},
		narrative: { cues: {}, scenes: {} },
		info: [
			{
				...second!,
				title: 'Zweiter',
				blocks: second!.blocks.map((b) => ('sources' in b ? { sources: [] } : b))
			}
		]
	};
	const t = new Translator('de', 'ltr', partial);
	it('shows the English section where its own is missing, in the English order', () => {
		expect(t.info.map((s) => s.id)).toEqual(en.info.map((s) => s.id));
		expect(t.info[0]).toBe(first);
		expect(t.info[1]!.title).toBe('Zweiter');
	});
	it('always lists the sources of the English text', () => {
		const lists = (s: InfoSection) => s.blocks.filter((b) => 'sources' in b);
		expect(lists(t.info[1]!)).toEqual(lists(second!));
	});
});

describe('changing the language in place', () => {
	it('gives every reader the new text and formats', () => {
		const t = new Translator('en', 'ltr', en);
		const before = t.format;
		t.change('ja', 'ltr', { ui: { 'tour.next': '次へ' }, narrative: { cues: {}, scenes: {} } });
		expect(t.locale).toBe('ja');
		expect(t.ui('tour.next')).toBe('次へ');
		expect(t.ui('tour.previous')).toBe(en.ui['tour.previous']);
		expect(t.format).not.toBe(before);
		expect(t.format.large(6e9, 2)).toBe('60億');
		expect(t.format.year('2024–2025')).toBe('2024–2025');
	});
});

describe('large numbers in words of the language', () => {
	const tr = (code: string) => new Translator(code, 'ltr', en);
	it('names the unit with the count, and Spanish joins them with "de"', () => {
		expect(tr('en').format.largeUnit(1_480_000, 'kilometer', 3)).toBe('1.48 million kilometers');
		expect(tr('es').format.largeUnit(1_480_000, 'kilometer', 3)).toBe('1,48 millones de kilómetros');
		expect(tr('zh-Hant').format.largeUnit(1_480_000, 'kilometer', 3)).toBe('148萬 公里');
		expect(tr('ja').format.largeUnit(1_480_000, 'kilometer', 3)).toBe('148万 キロメートル');
		expect(tr('en').format.largeUnit(950, 'kilometer', 3)).toBe('950 kilometers');
		expect(tr('es').format.largeUnit(950, 'kilometer', 3)).toBe('950 kilómetros');
	});
	it('gives every amount published in millions or billions as a count of its own', () => {
		const params = infoParams(tr('en'));
		for (const name of ['usersPeopleOnline', 'usersPeopleOffline', 'travelLines', 'oceanLengthElsewhere'])
			expect(params[`${name}Count`], name).toMatch(/\d (thousand|million|billion)$/);
		expect(cueParams(tr('en'), 'planet.length').params.distance).toMatch(/^[\d.]+ million kilometers$/);
	});
});
