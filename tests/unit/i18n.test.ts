import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import sources from '#lib/data/sources.json';
import { en } from '#lib/i18n/locales/en/index.ts';
import { LOCALES } from '#lib/i18n/registry.ts';
import { interpolate, Translator } from '#lib/i18n/translator.ts';
import { cueParams, infoParams } from '#lib/ui/values.ts';
import type { CueKey, UiKey } from '#lib/i18n/types.ts';
import { pseudoCatalog, pseudoLocale } from '../support/pseudo.ts';

const english = new Translator('en', 'ltr', en);

describe('formats', () => {
	it('writes numbers the way the locale does', () => {
		expect(english.format.number(1_000_000_000)).toBe('1,000,000,000');
		expect(
			new Translator('de', 'ltr', { ui: {}, narrative: { cues: {}, scenes: {} } }).format.number(1_000_000)
		).toBe('1.000.000');
		expect(english.format.number(291_730)).toBe('291,730');
	});
	it('picks the unit that suits the length', () => {
		const f = english.format;
		expect(f.length(0.01999)).toBe('19.99 mm');
		expect(f.length(0.1999)).toBe('20.0 cm');
		expect(f.length(1.999)).toBe('2.00 m');
		expect(f.length(19.99)).toBe('19.99 m');
		expect(f.length(508.006)).toBe('508.0 m');
		expect(f.length(11_000)).toBe('11.00 km');
		expect(f.length(19_990_000)).toBe('19,990 km');
	});
	it('spells units out where a sentence needs it', () => {
		expect(english.format.unit(20_000, 'kilometer', 'long')).toBe('20,000 kilometers');
		expect(new Translator('de', 'ltr', en).format.unit(20_000, 'kilometer', 'long')).toBe('20.000 Kilometer');
	});
	it('begins a line with a capital and leaves the rest alone', () => {
		expect(english.format.opening('weather and science')).toBe('Weather and science');
		expect(english.format.opening('Earth observation')).toBe('Earth observation');
		expect(english.format.opening('')).toBe('');
	});
	it('writes dates without shifting them by a time zone', () => {
		expect(english.format.date('2026-12-16')).toBe('December 16, 2026');
	});
});

describe('texts', () => {
	it('fills placeholders and leaves unknown ones visible', () => {
		expect(interpolate('{a} and {b}', { a: 1 })).toBe('1 and {b}');
	});
	it('chooses the plural form', () => {
		expect(english.cue('traffic.figure', { value: '1' }, 1)).toMatch(/1\]\] zettabyte\.$/);
		const annual = cueParams(english, 'traffic.figure');
		expect(english.cue('traffic.figure', annual.params, annual.count)).toMatch(/9\.2\]\] zettabytes\.$/);
	});
	it('leaves no placeholder unfilled anywhere', () => {
		for (const key of Object.keys(en.narrative.cues) as CueKey[]) {
			const { params, count } = cueParams(english, key);
			expect(english.cue(key, params, count), key).not.toMatch(/\{\w+\}/);
		}
		const params = infoParams(english);
		const text = JSON.stringify(en.info);
		for (const [, name] of text.matchAll(/\{(\w+)\}/g)) expect(params, name).toHaveProperty(name!);
	});
	it('falls back to English for whatever a locale leaves out', () => {
		const partial = new Translator('fr', 'ltr', {
			ui: { 'tour.next': 'Suivant' },
			narrative: { cues: {}, scenes: {} }
		});
		expect(partial.ui('tour.next')).toBe('Suivant');
		expect(partial.ui('tour.previous')).toBe(en.ui['tour.previous']);
		expect(partial.cue('stack.this')).toBe(en.narrative.cues['stack.this']);
		expect(partial.info).toBe(en.info);
	});
	it('cites only sources that are on record', () => {
		const cited = [...JSON.stringify(en.info).matchAll(/\]\(source:([a-z0-9-]+)\)/g)].map((m) => m[1]!);
		expect(cited.length).toBeGreaterThan(0);
		for (const id of cited) expect(sources, id).toHaveProperty(id);
	});
});

describe('pseudo-locale', () => {
	const pseudo = new Translator(pseudoLocale.code, 'ltr', pseudoCatalog);
	it('covers every interface text, and keeps placeholders working', () => {
		for (const key of Object.keys(en.ui) as UiKey[]) expect(pseudo.ui(key), key).toMatch(/^⟦.*⟧$/s);
		const { params } = cueParams(pseudo, 'traffic.lead');
		expect(pseudo.cue('traffic.lead', params)).toContain('2026');
	});
	it('is not part of the site', () => {
		expect(LOCALES.map((l) => l.code)).not.toContain(pseudoLocale.code);
		const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) =>
			/\.(ts|svelte)$/.test(f)
		);
		for (const f of files)
			expect(readFileSync(join('src', f), 'utf8'), f).not.toMatch(/en-XA|tests\/support/);
	});
});
