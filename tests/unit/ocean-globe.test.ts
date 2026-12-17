import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import DETAILS from '#lib/data/cables.json' with { type: 'json' };
import { en } from '#lib/i18n/locales/en/index.ts';
import { Translator } from '#lib/i18n/translator.ts';
import { drawnLength } from '#lib/ocean/regions.ts';
import { pack, systemOf } from '#lib/ocean/atlas.ts';
import { EQUATOR_KM, GIVEN } from '#lib/ocean/given.ts';
import { shownOnTurn, turnView } from '#lib/ocean/globe-views.ts';
import { LONGEST_MORE_KM, LONGEST_TRIPS } from '#lib/ocean/lengths.ts';
import { type Told, wholeLength } from '#lib/ocean/records.ts';
import { REGIONS } from '#lib/ocean/regions.ts';
import { ALONE, placeOnLoops } from '#lib/ocean/winding.ts';
import { learn, LONGEST, NAMED, systemCalled, worldAtlas } from '#lib/ocean/world.ts';
import { EARTH_RADIUS } from '#lib/physics/facts.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { OCEAN } from '#lib/tour/ocean.ts';
import { OCEAN_TOPIC } from '#lib/tour/ocean-explore.ts';
import { readingTime } from '#lib/ui/sentences.ts';
import { cueParams, nameParams } from '#lib/ui/values.ts';
import { DEG } from '#lib/world/math.ts';
import { cameraPosition } from '#lib/world/pose.ts';

learn(DETAILS as unknown as Told[]);
const FRAME = makeFrame(1440, 900);
const step = (id: string) => OCEAN.find((s) => s.id === id)!;

describe('the longest system beside the equator', () => {
	const system = systemCalled(LONGEST)!;

	it('is laid with the published length of the complete project', () => {
		const detail = (DETAILS as unknown as (Told & { name: string })[]).find((c) => c.projectLengthKm)!;
		expect(detail.name).toContain('2Africa');
		expect(detail.projectLengthKm).toBe(GIVEN.longestSystem.value);
		// The lines on the map are shorter than the equator. They must never be what is laid.
		expect(drawnLength(system.course) * 6371).toBeLessThan(EQUATOR_KM);
		expect(system.trips).toBe(LONGEST_TRIPS);
		expect(system.trips).toBeCloseTo(45_000 / 40_075.017, 6);
	});
	it('goes round once and then on beside its own beginning, by the right share', () => {
		const { course, trips, planned } = system;
		const { wind } = pack(systemOf(course, trips, planned), 0, 1 * DEG, trips);
		const runs = [...wind].filter((_, i) => i % 4 < 2);
		const longest = Math.max(...runs) - Math.min(...runs);
		expect(longest).toBeGreaterThan(1);
		expect(longest).toBeCloseTo(1.1229, 4);
		expect((longest - 1) * EQUATOR_KM).toBeCloseTo(LONGEST_MORE_KM, -1);
		// Without a gap on the way.
		const pieces = Array.from({ length: wind.length / 4 }, (_, i) =>
			[wind[i * 4]!, wind[i * 4 + 1]!].sort((a, b) => a - b)
		).sort((a, b) => a[0]! - b[0]!);
		let at = 0;
		for (const [from, to] of pieces) {
			expect(from).toBeCloseTo(at, 5);
			at = to!;
		}
		const [first, again, end] = [0, 1, trips].map((run) =>
			placeOnLoops(run, ALONE.start, ALONE.pitch, trips)
		) as [ReturnType<typeof placeOnLoops>, ReturnType<typeof placeOnLoops>, ReturnType<typeof placeOnLoops>];
		expect(again.lon).toBeCloseTo(first.lon, 9);
		expect(again.lat - first.lat).toBeCloseTo(ALONE.pitch, 9);
		expect(end.lon - first.lon).toBeCloseTo(44.2, 1);
	});
	it('says by how much, from the two published numbers', () => {
		const t = new Translator('en', 'ltr', en);
		expect(LONGEST_MORE_KM).toBe(GIVEN.longestSystem.value - EQUATOR_KM);
		expect(t.ui('ocean.beyond', nameParams(t))).toBe('4,925 km more');
		// It is what the two figures beside it differ by.
		const compare = step('records').stops[0]!;
		const [a, b] = step('records').measures!(compare).figures!.map((f) => f.value);
		expect(a! - b!).toBe(Math.round(LONGEST_MORE_KM));
	});
	it('takes the length of a whole project before that of a part, and the drawing last', () => {
		const told = (more: object): Told => ({ landings: [], ...more });
		expect(wholeLength(told({ lengthKm: 37_000, projectLengthKm: 45_000 }), 30_000)).toBe(45_000);
		expect(wholeLength(told({ lengthKm: 37_000 }), 30_000)).toBe(37_000);
		expect(wholeLength(told({ lengthKm: null }), 30_000)).toBe(30_000);
		expect(wholeLength(undefined, 30_000)).toBe(30_000);
	});
	it('names countries that are in the data, one after another', () => {
		const at = NAMED.map(([, name]) => system.marks.find((m) => m.name === name)!.at);
		expect(at).toEqual([...at].sort((a, b) => a - b));
		for (const [id, name] of NAMED) expect(en.ui).toHaveProperty([`ocean.${id}`], name);
	});
});

describe('the turn in which all cables appear', () => {
	const seconds = (() => {
		const { duration, compose } = step('planet');
		return Array.from({ length: Math.floor(duration * 20) }, (_, i) => {
			const { pose, ocean } = compose(i / 20, FRAME);
			return { eye: cameraPosition(pose, new Vector3()), globe: ocean.globe };
		});
	})();
	const lon = (p: Vector3) => Math.atan2(-p.z, p.x) / DEG;

	it('goes westwards only, and never faster than 30 degrees in a second', () => {
		let turned = 0;
		for (let i = 1; i < seconds.length; i++) {
			if (seconds[i]!.globe.wound > 0) break;
			const by = ((((lon(seconds[i]!.eye) - lon(seconds[i - 1]!.eye) + 180) % 360) + 360) % 360) - 180;
			expect(by).toBeLessThan(1e-6);
			expect(-by * 20).toBeLessThan(30);
			turned -= by;
		}
		expect(turned).toBeGreaterThan(210);
		expect(turned).toBeLessThan(240);
	});
	it('shows every group while most of its lines are in the half that can be seen', () => {
		const { count, a, b, grow, info } = pack(worldAtlas().strands, 14 / 6371, 3.5 * DEG);
		const [p, q] = [new Vector3(), new Vector3()];
		const all = REGIONS.map(() => 0);
		const seen = REGIONS.map(() => 0);
		for (let k = 0; k <= 400; k++) {
			const before = shownOnTurn((k - 1) / 400);
			const now = shownOnTurn(k / 400);
			const eye = cameraPosition(turnView(FRAME, k / 400), new Vector3());
			const horizon = EARTH_RADIUS / eye.length();
			eye.normalize();
			for (let i = 0; i < count; i++) {
				const group = info[i * 4 + 1]!;
				const at = group + (grow[i * 4]! + grow[i * 4 + 1]!) / 2;
				if (at < before || at >= now) continue;
				p.fromArray(a, i * 3);
				q.fromArray(b, i * 3);
				const length = p.angleTo(q);
				all[group]! += length;
				if (p.add(q).normalize().dot(eye) > horizon) seen[group]! += length;
			}
		}
		REGIONS.forEach((id, i) => expect(seen[i]! / all[i]!, id).toBeGreaterThan(0.8));
		expect(shownOnTurn(0)).toBe(0);
		expect(shownOnTurn(1)).toBe(REGIONS.length);
	});
	it('ends where it began to wind, with all cables back and the numbers still there', () => {
		const { duration, measures, compose, cues } = step('planet');
		const end = compose(duration, FRAME);
		expect(end.ocean.globe).toMatchObject({ wound: 0, regions: REGIONS.length });
		expect(
			cameraPosition(end.pose, new Vector3()).angleTo(cameraPosition(turnView(FRAME, 1), new Vector3()))
		).toBeLessThan(1e-6);
		expect(measures!(duration).figures!.map((f) => f.value)).toEqual([1_500_000, 37]);
		expect(cues.some(({ from, to }) => from < duration && to === undefined)).toBe(true);
	});
	it('changes the number with the sentence', () => {
		const { cues, measures } = step('planet');
		const said = (id: string) => cues.find((c) => c.id === `planet.${id}`)!;
		const middle = ({ from, to = 99 }: { from: number; to?: number }) => Math.min((from + to) / 2, to - 0.6);
		const label = (t: number) => measures!(t).figures?.[0]?.label;
		expect(label(said('hundreds').to! - 0.2)).toBe('figure.systems');
		expect(label(middle(said('length')))).toBe('figure.total');
		expect(label(said('circle').from + 1)).toBe('figure.laid');
	});
});

describe('sentences over the globe', () => {
	const t = new Translator('en', 'ltr', en);
	it.each(['planet', 'records', 'above'])('%s leaves time to read each of them, also in stops', (which) => {
		const { cues, duration, hold, stops } = step(which);
		for (const { id, from, to = duration + hold } of cues) {
			const { params, count } = cueParams(t, id as never);
			const words = t.cue(id as never, params, count).split(/\s+/).length;
			expect(to - from, id).toBeGreaterThanOrEqual(1.2 + words * 0.26);
			// Without motion, a picture that plays on by itself stays at least three seconds, as long as its
			// sentences take to read, and the last one as long as the step holds.
			const shown = stops
				.map((s, k) => [s, k] as const)
				.filter(([s]) => s >= from && s < to)
				.reduce(
					(sum, [s, k]) => sum + Math.max(3, readingTime(t, step(which), k), s === duration ? hold : 0),
					0
				);
			expect(shown, `${id} in stops`).toBeGreaterThanOrEqual(1.2 + words * 0.26);
		}
		expect(stops.at(-1)).toBe(duration);
		expect([...stops].sort((a, b) => a - b)).toEqual(stops);
	});
	it('keep to the lengths that were asked for', () => {
		for (const [id, seconds] of [
			['planet', 31],
			['records', 18],
			['above', 8]
		] as const)
			expect(step(id).duration, id).toBeLessThanOrEqual(seconds);
	});
});

describe('the globe in Explore', () => {
	const views = OCEAN_TOPIC.groups.flatMap((g) => g.views);
	it('stands between the numbers and the list on narrow pages', () => {
		for (const [width, height] of [
			[390, 844],
			[375, 812],
			[768, 1024]
		]) {
			const frame = makeFrame(width!, height!);
			for (const id of ['light-path', 'length', 'longest']) {
				const { pose } = views.find((v) => v.id === id)!.compose(frame, 0, {});
				const radius = Math.tan(Math.asin(EARTH_RADIUS / pose.dist)) / (2 * Math.tan(14 * DEG));
				const middle = 0.5 - pose.shiftY;
				// Pixels from the top. The numbers of `length` have no third line.
				const numbers = id === 'length' ? 132 : 150;
				expect((middle + radius) * height!, `${id} ${width}`).toBeLessThan(0.64 * height!);
				expect((middle - radius) * height!, `${id} ${width}`).toBeGreaterThan(numbers);
			}
		}
	});
});
