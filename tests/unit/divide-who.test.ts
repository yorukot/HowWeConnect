import { afterEach, describe, expect, it } from 'vitest';
import people from '#lib/data/divide-people.json';
import { momentOf, PRESENT, setPointValue, YEARS } from '#lib/divide/humanity.ts';
import { en } from '#lib/i18n/locales/en/index.ts';
import { Translator } from '#lib/i18n/translator.ts';
import type { CueKey, UiKey } from '#lib/i18n/types.ts';
import { hub, part07End } from '#lib/tour/divide-common.ts';
import { WHO, WHO_TIMES } from '#lib/tour/divide-who.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { SEQUENCE } from '#lib/tour/sequence.ts';
import { SPACE } from '#lib/tour/space.ts';
import { cueParams, infoParams, nameParams } from '#lib/ui/values.ts';
import { interpolate } from '#lib/i18n/translator.ts';
import { expectChain, expectSame, expectSteps } from '../support/divide-steps';

const english = new Translator('en', 'ltr', en);
const frames = [makeFrame(1440, 900), makeFrame(390, 844), makeFrame(844, 390), makeFrame(768, 1024)];
const step = (id: string) => WHO.find((s) => s.id === id)!;
const said = (key: string) => {
	const { params, count } = cueParams(english, key as CueKey);
	return english.cue(key as CueKey, params, count);
};

afterEach(() => setPointValue(0));

describe('Scene 01, who is online', () => {
	it('follows Part 07 directly in the tour, with all its steps', () => {
		const at = SEQUENCE.findIndex((s) => s.id === WHO[0]!.id);
		expect(SEQUENCE[at - 1]!.id).toBe(SPACE.at(-1)!.id);
		expect(SEQUENCE.slice(at, at + WHO.length).map((s) => s.id)).toEqual(WHO.map((s) => s.id));
	});
	it('has pictures in order, and shows every sentence whole and long enough in one of them', () => {
		expectSteps(WHO);
	});
	it('begins exactly where Part 07 ends, and its steps go on into each other', () => {
		for (const frame of frames)
			expectSame(part07End(frame), WHO[0]!.compose(0, frame), `start ${frame.width}`);
		expectChain(WHO, frames);
	});
	it('ends at the picture between scenes: the people of the present, online and offline', () => {
		const last = WHO.at(-1)!;
		for (const frame of frames)
			expectSame(last.compose(last.duration, frame), hub(frame), `end ${frame.width}`);
		const { divide, space, ocean } = hub(frames[0]!);
		expect(divide!.humanity).toMatchObject({ presence: 1, divided: 1, moment: PRESENT, reach: 0, within: 0 });
		expect(space!.people.presence).toBe(0);
		expect(ocean!.globe.atlas).toBe(0);
	});
	it('takes the points of Part 07 away before its own are divided', () => {
		const who = step('who');
		expect(who.stops).toEqual([who.duration]);
		const at = who.compose(WHO_TIMES.divideAt, frames[0]!);
		expect(at.space!.people.presence).toBe(0);
		expect(at.divide!.humanity.presence).toBe(1);
		expect(at.divide!.humanity.divided).toBe(0);
		expect(who.compose(who.duration, frames[0]!).divide!.humanity.divided).toBe(1);
	});
	it('stops at the first year with values, then plays forward to the present without stopping', () => {
		const past = step('who-history');
		const [first, end] = past.stops;
		expect(past.stops).toHaveLength(2);
		expect(past.compose(first!, frames[0]!).divide!.humanity.moment).toBe(0);
		expect(past.compose(end!, frames[0]!).divide!.humanity.moment).toBe(PRESENT);
		expect(YEARS[0]).toBe(1990);
		let last = -1;
		for (let t = first!; t <= end!; t += 0.05) {
			const moment = WHO_TIMES.momentAt(t);
			expect(moment).toBeGreaterThanOrEqual(last - 1e-9);
			last = moment;
		}
		// From the last published year straight to the estimate of the present.
		const published = YEARS.indexOf(2024);
		expect(published).toBe(PRESENT - 1);
		expect(momentOf(2024)).toBe(published);
	});
	it('shows the year beside the picture, and says when values are interpolated or an estimate', () => {
		setPointValue(10_000);
		const past = step('who-history');
		const year = (t: number) => past.measures!(t).figures!.find((f) => f.unit === 'year')!;
		expect(year(past.stops[0]!).value).toBe(1990);
		expect(year(past.stops[0]!).note).toBeUndefined();
		expect(year(past.duration).value).toBe(2026);
		expect(year(past.duration).note).toBe('who.figure.year.estimate');
		const t1992 = [...Array(600).keys()]
			.map((i) => past.stops[0]! + i / 20)
			.find((t) => year(t).value === 1992)!;
		expect(year(t1992).note).toBe('who.figure.year.interpolated');
		for (const key of ['who.figure.year', 'who.figure.year.estimate', 'who.figure.year.interpolated'])
			expect(en.ui, key).toHaveProperty([key]);
	});
	it('says what a point is worth only once the points are there, and then the value of the file on show', () => {
		const who = step('who');
		const legend = (t: number) => who.measures!(t).figures?.find((f) => f.label === 'figure.people');
		expect(legend(0)!.value).toBe(1e6);
		expect(legend(who.duration)).toBeUndefined();
		setPointValue(100_000);
		expect(legend(who.duration)!.value).toBe(100_000);
		setPointValue(10_000);
		expect(legend(who.duration)!.value).toBe(10_000);
		expect(legend(who.duration)!.note).toBe('who.figure.point.note');
	});
	it('says the figures of ITU for the present, from the data', () => {
		const f = english.format;
		expect(said('who.online')).toBe(
			`${f.percent(people.figures.online.share)} of humanity use the Internet: about ${f.large(people.figures.online.value, 2)} people.`
		);
		expect(said('who.online')).toBe('76% of humanity use the Internet: about 6.3 billion people.');
		expect(said('who.offline')).toBe('About 2 billion have not used it in the last three months.');
		expect(said('who.start')).toBe('In 1990, hardly anyone was online.');
		for (const s of WHO)
			for (const cue of s.cues) expect(said(cue.id), cue.id).not.toMatch(/[{}]|undefined|NaN/);
	});
	it('names the regions with ITU’s shares, and Taiwan as a national survey', () => {
		const params = nameParams(english);
		const name = (id: string) => english.ui(`divide.${id}` as UiKey, params);
		for (const s of WHO) for (const mark of s.marks ?? []) expect(name(mark.id), mark.id).not.toMatch(/[{}]/);
		expect(name('who-africa')).toBe(`Africa: ${english.format.percent(people.regions.Africa.value)} online`);
		expect(name('who-europe')).toBe('Europe: 93% online');
		expect(name('who-taiwan')).toBe('Taiwan: national survey, not ITU');
	});
	it('fills every placeholder of its notes, and states the value of a point for the quality on show', () => {
		const texts = (section: string) =>
			JSON.stringify(en.info.find((s) => s.id === section)!.blocks)
				.split('"')
				.filter((s) => s.includes('{'));
		for (const value of [0, 10_000, 100_000]) {
			setPointValue(value);
			const params = infoParams(english);
			for (const text of texts('divide-who')) expect(interpolate(text, params), text).not.toMatch(/\{\w+\}/);
			if (value) expect(params.whoEachNow).toBe(english.format.number(value));
			else expect(params.whoEachNow).toBe('10,000 or 100,000, by quality');
		}
	});
	it('describes every step for those who cannot see it', () => {
		for (const s of WHO) expect(en.narrative.scenes, s.id).toHaveProperty([s.id]);
	});
});
