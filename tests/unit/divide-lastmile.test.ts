import { afterEach, describe, expect, it } from 'vitest';
import people from '#lib/data/divide-people.json';
import { setPointValue } from '#lib/divide/humanity.ts';
import { en } from '#lib/i18n/locales/en/index.ts';
import { interpolate, Translator } from '#lib/i18n/translator.ts';
import type { CueKey } from '#lib/i18n/types.ts';
import { hub } from '#lib/tour/divide-common.ts';
import { LAST_MILE } from '#lib/tour/divide-lastmile.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { cueParams, infoParams } from '#lib/ui/values.ts';
import { expectChain, expectSame, expectSteps } from '../support/divide-steps';

const english = new Translator('en', 'ltr', en);
const frames = [makeFrame(1440, 900), makeFrame(390, 844), makeFrame(844, 390), makeFrame(768, 1024)];
const step = (id: string) => LAST_MILE.find((s) => s.id === id)!;
const said = (key: string) => {
	const { params, count } = cueParams(english, key as CueKey);
	return english.cue(key as CueKey, params, count);
};
/** Every moment of a step, a tenth of a second apart. */
const moments = (duration: number) =>
	Array.from({ length: Math.floor(duration * 10) + 1 }, (_, i) => Math.min(duration, i / 10));

afterEach(() => setPointValue(0));

describe('Scene 06, the last mile', () => {
	it('has pictures in order, and shows every sentence whole and long enough in one of them', () => {
		expectSteps(LAST_MILE);
	});
	it('begins and ends at the picture between scenes, and its steps go on into each other', () => {
		const last = LAST_MILE.at(-1)!;
		for (const frame of frames) {
			expectSame(hub(frame), LAST_MILE[0]!.compose(0, frame), `start ${frame.width}`);
			expectSame(last.compose(last.duration, frame), hub(frame), `end ${frame.width}`);
		}
		expectChain(LAST_MILE, frames);
	});
	it('shows the satellites only within six hours of the moment of their catalogue', () => {
		for (const s of LAST_MILE)
			for (const t of moments(s.duration)) {
				const { space } = s.compose(t, frames[0]!);
				if (space!.sky.presence > 0)
					expect(Math.abs(space!.clock), `${s.id} ${t}`).toBeLessThanOrEqual(21_600);
			}
	});
	it('shows cables, satellites and network together at its first picture, and the question at its second', () => {
		const means = step('lastmile');
		const at = means.compose(means.stops[0]!, frames[0]!);
		expect(at.ocean!.globe.atlas).toBeGreaterThan(0.3);
		expect(at.space!.sky.presence).toBeCloseTo(1, 6);
		expect(at.world.activity).toBeGreaterThan(0);
		expect(at.divide!.humanity).toMatchObject({ presence: 1, divided: 1, reach: 0, within: 0 });
	});
	it('shows those beyond reach first, then keeps them while those within reach are added', () => {
		const gaps = step('lastmile-gaps');
		const [beyond, within] = gaps.stops.map((t) => gaps.compose(t, frames[0]!).divide!.humanity);
		expect(beyond).toMatchObject({ reach: 1, within: 0 });
		expect(within).toMatchObject({ reach: 1, within: 1 });
		const end = gaps.compose(gaps.duration, frames[0]!);
		expect(end.ocean!.globe.atlas).toBe(0);
		expect(end.space!.sky.presence).toBe(0);
		expect(end.world.activity).toBe(0);
	});
	it('names the barriers without drawing any of them as a part of the people offline', () => {
		const barriers = step('lastmile-barriers');
		// The colours of reach have gone before the first barrier is named; the points stay, stepped back.
		const first = Math.min(...barriers.cues.map((c) => c.from));
		for (const t of moments(barriers.duration)) {
			const { humanity } = barriers.compose(t, frames[0]!).divide!;
			expect(humanity).toMatchObject({ presence: 1, divided: 1 });
			if (t >= first + 0.2) expect(humanity).toMatchObject({ reach: 0, within: 0 });
		}
		expect(barriers.stops).toHaveLength(3);
	});
	it('says the figures of ITU and the other sources, from the data', () => {
		const f = english.format;
		const fig = people.figures;
		expect(said('lastmile.question')).toBe('So why are about 2 billion people still offline?');
		expect(said('lastmile.beyond-count')).toBe(
			`about ${f.large(fig.beyond.value, 3)} people, ${f.percent(fig.beyond.share)} of the world, ${f.percent(fig.beyondAfrica.share)} of them in Africa.`
		);
		expect(said('lastmile.beyond-count')).toBe(
			'about 282 million people, 3% of the world, 52% of them in Africa.'
		);
		expect(said('lastmile.within-count')).toBe('at least 1.7 billion.');
		expect(said('lastmile.price')).toContain(`5 GB`);
		expect(said('lastmile.price')).toContain(f.percent(fig.priceLowIncome.value));
		expect(said('lastmile.phone')).toContain(f.percent(fig.handsetPoorest.value));
		expect(said('lastmile.power')).toBe(
			`${f.large(fig.electricity.value, 3)} people have no electricity at home.`
		);
		expect(said('lastmile.access')).toBe(
			`${f.large(fig.disability.value, 2)} people live with a significant disability.`
		);
		for (const s of LAST_MILE)
			for (const cue of s.cues) expect(said(cue.id), cue.id).not.toMatch(/[{}]|undefined|NaN/);
	});
	it('never says that infrastructure is the main reason, or that people do not want the Internet', () => {
		const texts = [
			...LAST_MILE.flatMap((s) => s.cues.map((c) => said(c.id))),
			...LAST_MILE.map((s) => en.narrative.scenes[s.id as keyof typeof en.narrative.scenes]),
			JSON.stringify(en.info.find((s) => s.id === 'divide-lastmile')!.blocks)
		];
		// Sentences that say what something does not mean may name it.
		const sentences = texts
			.flatMap((text) => text.split(/(?<=[.?!;])\s/))
			.filter((s) => !/does not mean/.test(s));
		for (const sentence of sentences) {
			expect(sentence).not.toMatch(/main reason|don’t want|do not want|don't want/i);
			expect(sentence).not.toMatch(/of the (two|2) billion/i);
		}
		// GSMA's usage gap stands only in the notes, and with its own definition.
		const notes = JSON.stringify(en.info.find((s) => s.id === 'divide-lastmile')!.blocks);
		expect(notes).toContain('did not use mobile internet');
		for (const s of LAST_MILE)
			for (const cue of s.cues) expect(said(cue.id)).not.toMatch(/3\.1 billion|GSMA/);
	});
	it('fills every placeholder of its notes', () => {
		const texts = JSON.stringify(en.info.find((s) => s.id === 'divide-lastmile')!.blocks)
			.split('"')
			.filter((s) => s.includes('{'));
		for (const value of [0, 10_000, 100_000]) {
			setPointValue(value);
			const params = infoParams(english);
			for (const text of texts) expect(interpolate(text, params), text).not.toMatch(/\{\w+\}/);
		}
		const params = infoParams(english);
		expect(params.lastmileBeyond).toBe('282 million');
		expect(params.lastmileWithin).toBe('1.7 billion');
		expect(params.lastmileGsma).toBe('3.1 billion');
	});
	it('describes every step for those who cannot see it', () => {
		for (const s of LAST_MILE) expect(en.narrative.scenes, s.id).toHaveProperty([s.id]);
	});
});
