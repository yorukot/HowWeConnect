import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import shape from '#lib/data/divide-shape.json';
import { GRAPH_STILL } from '#lib/divide/graph.ts';
import { shapeCueParams, shapeInfoParams, shapeNameParams } from '#lib/divide/shape-text.ts';
import { en } from '#lib/i18n/locales/en/index.ts';
import * as text from '#lib/i18n/locales/en/divide/shape.ts';
import { interpolate, Translator } from '#lib/i18n/translator.ts';
import type { InfoBlock } from '#lib/i18n/types.ts';
import { hub } from '#lib/tour/divide-common.ts';
import { SHAPE, SHAPE_TIMES } from '#lib/tour/divide-shape.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { SEQUENCE } from '#lib/tour/sequence.ts';
import { SHAPE_LAYOUT } from '#lib/ui/layouts/divide-shape.ts';
import { cueParams, infoParams, nameParams } from '#lib/ui/values.ts';
import type { Pose } from '#lib/world/pose.ts';

vi.setConfig({ testTimeout: 60_000 });

const t = new Translator('en', 'ltr', en);
const frames = [makeFrame(1440, 900), makeFrame(390, 844), makeFrame(844, 390), makeFrame(768, 1024)];
const records = new Set(
	readdirSync('data/sources')
		.filter((f) => f.endsWith('.json') && f !== 'manifest.json')
		.flatMap((f) =>
			(JSON.parse(readFileSync(`data/sources/${f}`, 'utf8')) as { id: string }[]).map((r) => r.id)
		)
);
const filled = (s: string) => expect(s, s).not.toMatch(/\{\w+\}|undefined|NaN/);

const samePose = (a: Pose, b: Pose, what: string) => {
	expect(a.focus.distanceTo(b.focus), what).toBeLessThan(1);
	expect(a.dist / b.dist, what).toBeCloseTo(1, 9);
	expect(a.quat.angleTo(b.quat), what).toBeLessThan(1e-6);
	expect(a.shiftX, what).toBeCloseTo(b.shiftX, 9);
	expect(a.shiftY, what).toBeCloseTo(b.shiftY, 9);
};

describe('the numbers of "The shape of the Internet"', () => {
	it('includes exchange-only peers in the breakdown of all links', () => {
		const { links, linksCustomer, linksPeer, linksExchange } = shape.figures;
		const peers = linksPeer.value + linksExchange.value;
		expect(linksCustomer.value + peers).toBe(links.value);
		expect(shapeInfoParams(t)).toMatchObject({
			shapeLinksPeer: t.format.number(peers),
			shapeLinksExchange: t.format.number(linksExchange.value)
		});
	});
	it('give every value its sources', () => {
		for (const [id, figure] of Object.entries(shape.figures)) {
			expect(figure.sources.length, id).toBeGreaterThan(0);
			for (const source of figure.sources) expect(records, `${id}: ${source}`).toContain(source);
		}
	});
	it('are those of the research', () => {
		const f = shape.figures;
		expect([f.networks.value, f.links.value]).toEqual([81_994, 745_427]);
		expect([
			f.googleLinks.value,
			f.googlePeers.value,
			f.googleCustomers.value,
			f.googleProviders.value
		]).toEqual([318, 292, 19, 7]);
		expect([f.ring1.value, f.ring2.value, f.ring3.value, f.withinTwo.value]).toEqual([
			318, 33_745, 42_678, 34_064
		]);
		expect(f.withinTwoShare.value).toBeCloseTo(0.415, 3);
		expect(shape.paths.map((p) => [p.asns[2], p.twoLinkPaths])).toEqual([
			[13335, 272],
			[16509, 269],
			[8075, 243],
			[32934, 257]
		]);
		// Two datasets are never mixed: AS Rank counts other neighbours.
		expect(Object.values(f).map((x) => x.value)).not.toContain(327);
		for (const citation of shape.citations)
			expect(citation).toMatch(/^The CAIDA UCSD .+ - 2026-12-01, https:\/\/catalog\.caida\.org\/dataset\//);
	});
});

describe('the steps of "The shape of the Internet"', () => {
	const ids = SHAPE.map((s) => s.id);
	it('are in the tour, one after the other, with what they need', () => {
		const at = SEQUENCE.findIndex((s) => s.id === ids[0]);
		expect(at).toBeGreaterThan(0);
		expect(SEQUENCE.slice(at, at + SHAPE.length).map((s) => s.id)).toEqual(ids);
		for (const step of SHAPE) {
			expect(step.packs, step.id).toContain('divide-graph');
			expect(step.packs, step.id).toContain('divide-humanity');
		}
	});
	it('stop at finished pictures in order, the last at the end', () => {
		for (const step of SHAPE) {
			expect(
				[...step.stops].sort((a, b) => a - b),
				step.id
			).toEqual(step.stops);
			expect(new Set(step.stops).size).toBe(step.stops.length);
			expect(step.stops[0]!).toBeGreaterThan(0);
			expect(step.stops.at(-1), step.id).toBe(step.duration);
		}
	});
	it('begin and end at the picture between scenes, and join without a jump', () => {
		for (const frame of frames) {
			const first = SHAPE[0]!.compose(0, frame);
			const last = SHAPE.at(-1)!.compose(SHAPE.at(-1)!.duration, frame);
			for (const [picture, what] of [
				[first, 'start'],
				[last, 'end']
			] as const) {
				const between = hub(frame);
				samePose(picture.pose, between.pose, what);
				expect(picture.divide, what).toEqual(between.divide);
				expect(picture.world, what).toEqual(between.world);
				expect(picture.space, what).toEqual(between.space);
			}
			for (let i = 1; i < SHAPE.length; i++) {
				const [a, b] = [SHAPE[i - 1]!, SHAPE[i]!];
				const end = a.compose(a.duration, frame);
				const start = b.compose(0, frame);
				samePose(end.pose, start.pose, `${a.id} → ${b.id}`);
				for (const [k, v] of Object.entries(end.divide!.graph))
					expect(start.divide!.graph[k as keyof typeof GRAPH_STILL], `${b.id}: ${k}`).toBeCloseTo(v, 9);
				expect(start.divide!.humanity.presence).toBeCloseTo(end.divide!.humanity.presence, 9);
			}
		}
	});
	it('reveal one neighbour, then 10, 50 and all 318, then every network', () => {
		const [, neighbours, wider, topology] = SHAPE as [
			unknown,
			(typeof SHAPE)[number],
			(typeof SHAPE)[number],
			(typeof SHAPE)[number]
		];
		const { N, W } = SHAPE_TIMES;
		const frame = frames[0]!;
		const reveal = (step: (typeof SHAPE)[number], time: number) =>
			step.compose(time, frame).divide!.graph.reveal;
		// `reveal` counts rows, AS15169 among them.
		expect(reveal(SHAPE[0]!, SHAPE[0]!.duration)).toBe(1);
		expect(reveal(neighbours, N.asked)).toBeCloseTo(1 + 1, 9);
		expect(reveal(neighbours, N.ten[1] + 0.3)).toBeCloseTo(1 + 10, 9);
		expect(reveal(neighbours, N.fifty[1] + 0.3)).toBeCloseTo(1 + 50, 9);
		expect(reveal(neighbours, N.end)).toBeCloseTo(1 + 318, 9);
		expect(reveal(wider, W.ringed)).toBeCloseTo(shape.figures.withinTwo.value, 6);
		expect(reveal(wider, W.end)).toBeCloseTo(shape.figures.networks.value, 6);
		expect(reveal(topology, 0)).toBe(shape.figures.networks.value);
		// Counts never run backwards.
		for (const step of [neighbours, wider]) {
			let last = 0;
			for (let s = 0; s <= step.duration; s += 0.05) {
				const now = reveal(step, s);
				expect(now, `${step.id} at ${s}`).toBeGreaterThanOrEqual(last - 1e-9);
				last = now;
			}
		}
		// The figure beside the picture says the same.
		expect(neighbours.measures!(N.end).figures![0]!.value).toBe(318);
		expect(wider.measures!(W.end).figures![0]!.value).toBe(shape.figures.networks.value);
	});
	it('take geography away only after the globe has been seen, and bring it back', () => {
		const frame = frames[0]!;
		const [, , wider, topology, back] = SHAPE as unknown as (typeof SHAPE)[number][];
		for (let s = 0; s <= wider!.duration; s += 0.25)
			expect(wider!.compose(s, frame).divide!.graph.morph).toBe(0);
		const settled = topology!.compose(SHAPE_TIMES.T.settled, frame).divide!.graph;
		expect(settled).toMatchObject({ morph: 1, veil: 1, web: 1 });
		expect(back!.flows).toBe(true);
	});
	it('show every sentence at a stop, with its text, place and numbers', () => {
		for (const step of SHAPE)
			for (const cue of step.cues) {
				const seen = step.stops.some((s) => s >= cue.from && s < (cue.to ?? Infinity));
				expect(seen, cue.id).toBe(true);
				expect(en.narrative.cues).toHaveProperty([cue.id]);
				expect(SHAPE_LAYOUT).toHaveProperty([cue.id]);
				const { params, count } = shapeCueParams(t, cue.id as keyof typeof en.narrative.cues)!;
				// The interface asks `values.ts`, which must hand over the same.
				expect(cueParams(t, cue.id as keyof typeof en.narrative.cues), cue.id).toEqual({ params, count });
				filled(t.cue(cue.id as keyof typeof en.narrative.cues, params, count));
			}
		const cues = SHAPE.flatMap((s) => s.cues.map((c) => c.id));
		expect(Object.keys(SHAPE_LAYOUT).sort()).toEqual([...cues].sort());
		expect(Object.keys(text.cues).sort()).toEqual([...cues].sort());
		expect(shapeCueParams(t, 'who.online' as keyof typeof en.narrative.cues)).toBeNull();
	});
	it('type no number into a sentence', () => {
		for (const [id, cue] of Object.entries(text.cues))
			for (const form of typeof cue === 'string' ? [cue] : Object.values(cue))
				expect(form, id).not.toMatch(/\d/);
		for (const [id, label] of Object.entries(text.ui))
			for (const form of typeof label === 'string' ? [label] : Object.values(label))
				expect(form, id).not.toMatch(/\d/);
		const section = text.info[0]!;
		const citation = section.blocks.findIndex((b) => 'h' in b && b.id === 'divide-shape-citation');
		section.blocks.slice(0, citation).forEach((b: InfoBlock) => {
			const words = 'p' in b ? [b.p] : 'list' in b ? [...b.list] : 'h' in b ? [b.h] : [];
			for (const w of words) expect(w.replace(/\]\([^)]*\)|\{\w+\}/g, ''), w).not.toMatch(/\d/);
		});
	});
	it('say nothing that the data cannot carry', () => {
		const all = JSON.stringify(text).toLowerCase();
		expect(all).not.toMatch(/google['’]s providers|centre of the internet|center of the internet/);
		expect(all).toContain('not observed does not mean not connected');
		expect(all).toContain('inferred');
		for (const step of text.info[0]!.blocks)
			if ('p' in step && /provider/.test(step.p)) expect(step.p).toMatch(/infer/);
	});
	it('name things with the numbers of the data', () => {
		const names = shapeNameParams(t);
		expect(nameParams(t)).toMatchObject(names);
		expect(names.shapeAsGoogle).toBe('AS15169');
		for (const step of SHAPE)
			for (const mark of step.marks ?? []) {
				const key = `networks.${mark.id}` as keyof typeof en.ui;
				expect(en.ui, mark.id).toHaveProperty([key]);
				filled(interpolate(en.ui[key] as string, names));
				expect(mark.from).toBeLessThan(mark.to);
				// Every name is in a finished picture, or one that goes on from the step before.
				expect(mark.from === 0 || step.stops.some((s) => s >= mark.from && s < mark.to), mark.id).toBe(true);
			}
		expect(interpolate(en.ui['networks.shape-google' as keyof typeof en.ui] as string, names)).toBe(
			'Google · AS15169'
		);
	});
	it('fill every placeholder of the notes and cite CAIDA as its agreement asks', () => {
		const params = shapeInfoParams(t);
		expect(infoParams(t)).toMatchObject(params);
		const section = t.info.find((s) => s.id === 'divide-shape')!;
		const texts = section.blocks.flatMap((b: InfoBlock) =>
			'p' in b ? [b.p] : 'list' in b ? [...b.list] : 'table' in b ? b.table.flat() : 'h' in b ? [b.h] : []
		);
		for (const s of texts) filled(interpolate(s, params));
		const anchors = [
			section.id,
			...section.blocks.flatMap((b: InfoBlock) => ('h' in b && b.id ? [b.id] : []))
		];
		for (const step of SHAPE) expect(anchors).toContain(step.topic);
		const joined = texts.join('\n');
		for (const citation of shape.citations) {
			const [, url] = citation.split(', https://');
			expect(joined).toContain(`[${citation}](https://${url})`);
		}
		expect(joined).toContain('RouteViews');
		expect(joined).toContain('RIPE RIS');
	});
	it('describe every step for those who cannot see it', () => {
		for (const id of ids) expect(en.narrative.scenes, id).toHaveProperty([id]);
	});
	it('keep the camera clear of the Moon and its name', () => {
		for (const frame of frames)
			for (const step of SHAPE)
				for (let s = 0; s <= step.duration; s += 0.5) {
					const { pose } = step.compose(s, frame);
					expect(pose.dist, `${step.id} at ${s}`).toBeLessThan(1.4e8);
				}
	});
});
