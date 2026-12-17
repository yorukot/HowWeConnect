import { Vector3 } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Director } from '#lib/engine/director.ts';
import { en } from '#lib/i18n/locales/en/index.ts';
import { Translator } from '#lib/i18n/translator.ts';
import { BYTES_PER_SECOND, EARTH_RADIUS, TRAFFIC_ZB, YEAR } from '#lib/physics/facts.ts';
import {
	amountOf,
	clockOf,
	drivesFor,
	Journey,
	JOURNEY_KEY,
	type Keeper,
	parseKept,
	transferredBytes
} from '#lib/physics/journey.ts';
import { transferredGigabytes } from '#lib/physics/session.ts';
import {
	BEFORE,
	ENDING,
	ENDING_TIMES,
	grown,
	journeyLogDrives,
	measureJourney
} from '#lib/tour/divide-ending.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { TourMachine } from '#lib/tour/machine.ts';
import { SCALE } from '#lib/tour/scale.ts';
import { SEQUENCE } from '#lib/tour/sequence.ts';
import { durationText, journeyCue } from '#lib/ui/journey-text.ts';
import { cueParams, infoParams } from '#lib/ui/values.ts';
import type { CueKey } from '#lib/i18n/types.ts';
import { restingLayers } from '#lib/world/layers.ts';
import { cameraPosition, clonePose, type Pose } from '#lib/world/pose.ts';

vi.setConfig({ testTimeout: 60_000 });

const english = new Translator('en', 'ltr', en);
const frames = [makeFrame(1440, 900), makeFrame(390, 844), makeFrame(844, 390), makeFrame(768, 1024)];

/** A monotonic clock that the test moves by hand, in milliseconds. */
const clock = () => {
	const c = { ms: 0, now: () => c.ms, pass: (seconds: number) => (c.ms += seconds * 1000) };
	return c;
};
/** sessionStorage of one tab, in memory. */
const tab = () => {
	const k = {
		value: null as string | null,
		get: () => k.value,
		set: (v: string) => void (k.value = v),
		remove: () => void (k.value = null)
	};
	return k;
};

afterEach(() => measureJourney(() => 0));

describe('the journey timer', () => {
	it('counts only while the page is visible', () => {
		const c = clock();
		const j = new Journey({ now: c.now, keeper: tab() });
		j.begin();
		c.pass(10);
		j.setVisible(false);
		c.pass(600);
		expect(j.journeySeconds()).toBeCloseTo(10, 9);
		j.setVisible(true);
		c.pass(5);
		expect(j.journeySeconds()).toBeCloseTo(15, 9);
		expect(j.siteSeconds()).toBeCloseTo(15, 9);
	});
	it('begins on a hidden page only when it is seen', () => {
		const c = clock();
		const j = new Journey({ now: c.now, keeper: tab(), visible: false });
		j.begin();
		c.pass(30);
		expect(j.journeySeconds()).toBe(0);
		j.setVisible(true);
		c.pass(2);
		expect(j.journeySeconds()).toBeCloseTo(2, 9);
	});
	it('goes on after a reload in the same tab, without the moment of the reload', () => {
		const storage = tab();
		const first = clock();
		const before = new Journey({ now: first.now, keeper: storage });
		first.pass(4);
		before.begin();
		first.pass(20);
		// What the page does when it is left.
		before.setVisible(false);
		const second = clock();
		const after = new Journey({ now: second.now, keeper: storage });
		expect(after.started).toBe(true);
		expect(after.journeySeconds()).toBeCloseTo(20, 9);
		expect(after.siteSeconds()).toBeCloseTo(24, 9);
		second.pass(3);
		expect(after.reading()).toEqual({ seconds: 23, since: 'journey' });
	});
	it('writes down what it has counted while it runs, but not on every frame', () => {
		const storage = tab();
		const c = clock();
		const j = new Journey({ now: c.now, keeper: storage });
		j.begin();
		c.pass(6);
		j.reading();
		expect(parseKept(storage.value)).toEqual({ v: 1, site: 6000, journey: 6000 });
		c.pass(1);
		j.reading();
		expect(parseKept(storage.value)!.journey).toBe(6000);
		expect(JSON.parse(storage.value!)).toEqual({ v: 1, site: 6000, journey: 6000 });
	});
	it('throws away what it cannot believe, and begins again', () => {
		for (const text of [
			'nonsense',
			'null',
			'{"v":2,"site":1000,"journey":1000}',
			'{"v":1,"site":-5,"journey":null}',
			'{"v":1,"site":"5","journey":null}',
			'{"v":1,"site":1000,"journey":999999}',
			'{"v":1,"site":1e15,"journey":null}',
			'{"v":1,"site":1000}'
		]) {
			const storage = tab();
			storage.value = text;
			const c = clock();
			const j = new Journey({ now: c.now, keeper: storage });
			expect(j.started, text).toBe(false);
			expect(j.journeySeconds(), text).toBeNull();
			expect(j.siteSeconds(), text).toBe(0);
			expect(storage.value, text).toBeNull();
		}
	});
	it('speaks of the time since arrival to a visitor who did not begin with the first part', () => {
		const c = clock();
		const j = new Journey({ now: c.now, keeper: tab() });
		c.pass(42);
		expect(j.reading()).toEqual({ seconds: 42, since: 'arrival' });
		expect(journeyCue(english, 'ending.since', j.reading())).toBe(en.ui['ending.arrived']);
		// Beginning later counts from then on, and never guesses the time before.
		j.begin();
		c.pass(8);
		expect(j.reading()).toEqual({ seconds: 8, since: 'journey' });
		expect(journeyCue(english, 'ending.since', j.reading())).toBe(en.narrative.cues['ending.since']);
	});
	it('goes on with a journey under way, and begins it anew with Start Again', () => {
		const c = clock();
		const j = new Journey({ now: c.now, keeper: tab() });
		j.begin();
		c.pass(100);
		j.begin();
		expect(j.journeySeconds()).toBeCloseTo(100, 9);
		j.restart();
		expect(j.journeySeconds()).toBe(0);
		expect(j.siteSeconds()).toBeCloseTo(100, 9);
		c.pass(5);
		expect(j.journeySeconds()).toBeCloseTo(5, 9);
	});
	it('works in memory where the browser keeps nothing', () => {
		const refusing: Keeper = {
			get: () => {
				throw new Error('denied');
			},
			set: () => {
				throw new Error('quota');
			},
			remove: () => {
				throw new Error('denied');
			}
		};
		const c = clock();
		const j = new Journey({ now: c.now, keeper: refusing });
		j.begin();
		c.pass(12);
		expect(j.reading()).toEqual({ seconds: 12, since: 'journey' });
		expect(JOURNEY_KEY).toBe('hwc.journey');
	});
});

describe('the traffic of the journey', () => {
	it('is that of the first part: its yearly estimate spread over the seconds of its year', () => {
		const seconds = (Date.UTC(YEAR + 1, 0, 1) - Date.UTC(YEAR, 0, 1)) / 1000;
		expect(BYTES_PER_SECOND / ((Number(TRAFFIC_ZB) * 1e21) / seconds)).toBeCloseTo(1, 12);
		expect(transferredBytes(1)).toBe(BYTES_PER_SECOND);
		// The counter of the first part says the same.
		for (const s of [1, 60, 1234.5, 7200])
			expect(transferredBytes(s) / (transferredGigabytes(s, BYTES_PER_SECOND) * 1e9)).toBeCloseTo(1, 12);
	});
	it('is written in decimal units with three significant digits, never rounded up', () => {
		expect(amountOf(BYTES_PER_SECOND)).toEqual({ unit: 'tb', value: 291, digits: 0 });
		expect(amountOf(transferredBytes(600))).toEqual({ unit: 'pb', value: 175, digits: 0 });
		expect(amountOf(5e15)).toEqual({ unit: 'pb', value: 5, digits: 2 });
		expect(amountOf(1.2399e18)).toEqual({ unit: 'eb', value: 1.23, digits: 2 });
		expect(amountOf(2.5e21)).toEqual({ unit: 'zb', value: 2.5, digits: 2 });
		expect(journeyCue(english, 'ending.amount', { seconds: 600, since: 'journey' })).toBe(
			'[[175]] petabytes.'
		);
		expect(journeyCue(english, 'ending.amount', { seconds: 1, since: 'journey' })).toBe('[[291]] terabytes.');
		expect(journeyCue(english, 'ending.amount', { seconds: 3.429, since: 'journey' })).toBe(
			'[[1.00]] petabyte.'
		);
	});
	it('leaves no placeholder of its texts unfilled', () => {
		const keys = Object.keys(en.narrative.cues).filter((k) => k.startsWith('ending.')) as CueKey[];
		expect(keys.length).toBeGreaterThan(8);
		for (const key of keys) {
			const { params, count } = cueParams(english, key);
			expect(english.cue(key, params, count), key).not.toMatch(/\{\w+\}/);
			expect(journeyCue(english, key, { seconds: 1234, since: 'journey' }), key).not.toMatch(/\{\w+\}/);
		}
		const params = infoParams(english);
		const text = JSON.stringify(en.info.find((s) => s.id === 'divide-ending'));
		for (const [, name] of text.matchAll(/\{(\w+)\}/g)) expect(params, name).toHaveProperty(name!);
	});
	it('gives the time in words', () => {
		expect(durationText(english, 1112.7)).toBe('18 minutes, 32 seconds');
		expect(durationText(english, 45)).toBe('45 seconds');
		expect(durationText(english, 0.4)).toBe('0 seconds');
		expect(durationText(english, 3605)).toBe('1 hour, 5 seconds');
		expect(clockOf(7322)).toEqual({ hours: 2, minutes: 2, seconds: 2 });
	});
	it('fills as many 1 TB drives as it has terabytes, parts of one included', () => {
		expect(drivesFor(transferredBytes(1))).toBeCloseTo(BYTES_PER_SECOND / 1e12, 9);
		expect(drivesFor(2.5e12)).toBe(2.5);
		measureJourney(() => 600);
		expect(10 ** journeyLogDrives()).toBeCloseTo(drivesFor(transferredBytes(600)), 3);
		measureJourney(() => 0);
		expect(journeyLogDrives()).toBe(0);
	});
});

describe('the steps of the ending', () => {
	const anchors = new Set(
		en.info.flatMap((s) => [s.id, ...s.blocks.flatMap((b) => ('h' in b && b.id ? [b.id] : []))])
	);
	const index = (id: string) => SEQUENCE.findIndex((s) => s.id === id);

	it('end the tour, after the step that comes before them', () => {
		expect(SEQUENCE.slice(-ENDING.length).map((s) => s.id)).toEqual(ENDING.map((s) => s.id));
		expect(SEQUENCE[index('ending-home') - 1]!.id).toBe(BEFORE.id);
	});
	it('have pictures in order, the last at their end, and flow', () => {
		for (const step of ENDING) {
			expect(step.chapter).toBe('ending');
			expect(step.flows, step.id).toBe(true);
			expect(anchors, step.id).toContain(step.topic);
			expect(step.stops.at(-1), step.id).toBe(step.duration);
			for (let i = 1; i < step.stops.length; i++) expect(step.stops[i]!).toBeGreaterThan(step.stops[i - 1]!);
			expect(step.stops[0]!).toBeGreaterThan(0);
		}
	});
	it('show every sentence whole in one of their pictures at least', () => {
		for (const step of ENDING)
			for (const cue of step.cues) {
				expect(en.narrative.cues, cue.id).toHaveProperty([cue.id]);
				expect(cue.from, cue.id).toBeLessThan(step.duration);
				const seen = step.stops.some((t) => t >= cue.from + 0.3 && (cue.to === undefined || t < cue.to));
				expect(seen, cue.id).toBe(true);
			}
	});

	/** Every number of a composition, by its path. */
	const numbers = (value: unknown, path = '', out = new Map<string, number | string>()) => {
		if (typeof value === 'number' || typeof value === 'string') out.set(path, value);
		else if (Array.isArray(value)) value.forEach((v, i) => numbers(v, `${path}[${i}]`, out));
		else if (value && typeof value === 'object')
			for (const [k, v] of Object.entries(value)) numbers(v, path ? `${path}.${k}` : k, out);
		return out;
	};
	const expectSame = (a: ReturnType<Step['compose']>, b: ReturnType<Step['compose']>, where: string) => {
		const dist = Math.min(a.pose.dist, b.pose.dist);
		expect(a.pose.focus.distanceTo(b.pose.focus) / dist, `${where}: focus`).toBeLessThan(1e-6);
		expect(Math.abs(Math.log(a.pose.dist / b.pose.dist)), `${where}: distance`).toBeLessThan(1e-6);
		expect(a.pose.quat.angleTo(b.pose.quat), `${where}: turn`).toBeLessThan(1e-5);
		expect(Math.abs(a.pose.shiftX - b.pose.shiftX) + Math.abs(a.pose.shiftY - b.pose.shiftY)).toBeLessThan(
			1e-6
		);
		expect(a.world, `${where}: world`).toEqual(b.world);
		const rest = restingLayers();
		for (const id of Object.keys(rest) as (keyof typeof rest)[]) {
			const [x, y] = [numbers(a[id] ?? rest[id]), numbers(b[id] ?? rest[id])];
			expect([...x.keys()].sort(), `${where}: ${id}`).toEqual([...y.keys()].sort());
			for (const [path, value] of x) {
				const other = y.get(path)!;
				if (typeof value === 'string') expect(other, `${where}: ${id}.${path}`).toBe(value);
				else
					expect(Math.abs(value - (other as number)), `${where}: ${id}.${path}`).toBeLessThan(
						1e-6 * Math.max(1, Math.abs(value))
					);
			}
		}
	};
	type Step = (typeof ENDING)[number];

	it('begin exactly where the step before ends, and go on into each other without a break', () => {
		for (const seconds of [0, 75, 1800])
			for (const frame of frames) {
				measureJourney(() => seconds);
				expectSame(
					BEFORE.compose(BEFORE.duration, frame),
					ENDING[0]!.compose(0, frame),
					`before ${frame.width}`
				);
				for (let i = 1; i < ENDING.length; i++) {
					const [a, b] = [ENDING[i - 1]!, ENDING[i]!];
					expectSame(
						a.compose(a.duration, frame),
						b.compose(0, frame),
						`${a.id} → ${b.id} ${frame.width} ${seconds}`
					);
				}
			}
	});
	it('come back to the first picture of the tour exactly', () => {
		const step = ENDING[1]!;
		for (const frame of frames) {
			const first = SCALE[0]!.compose(SCALE[0]!.duration, frame);
			for (const t of [ENDING_TIMES.opening, ENDING_TIMES.counted]) {
				const { pose, world } = step.compose(t, frame);
				expect(pose.focus.distanceTo(first.pose.focus) / pose.dist).toBeLessThan(1e-6);
				expect(Math.abs(Math.log(pose.dist / first.pose.dist))).toBeLessThan(1e-6);
				expect(pose.quat.angleTo(first.pose.quat)).toBeLessThan(1e-5);
				expect(world).toEqual(first.world);
			}
		}
	});
	it('grow the stack from one drive to those of the journey, and never back', () => {
		const step = ENDING[1]!;
		const frame = frames[0]!;
		for (const seconds of [0.5, 75, 1800, 4 * 3600]) {
			measureJourney(() => seconds);
			const all = Math.log10(Math.max(1, drivesFor(transferredBytes(seconds))));
			const one = step.compose(ENDING_TIMES.one, frame).world;
			expect(one.drives).toBe(0);
			expect(one.drivesOpacity).toBe(1);
			expect(step.compose(step.duration, frame).world.drives).toBeCloseTo(all, 9);
			let last = 0;
			for (let t = ENDING_TIMES.growing; t <= step.duration; t += 0.02) {
				const now = step.compose(t, frame).world.drives;
				expect(now, `${seconds} s at ${t}`).toBeGreaterThanOrEqual(last - 1e-9);
				last = now;
			}
			// Each whole power of ten stands still for a moment on the way.
			if (all > 2)
				expect(
					grown(ENDING_TIMES.growing + (ENDING_TIMES.grown - ENDING_TIMES.growing) / all, all)
				).toBeCloseTo(1, 1);
		}
	});
	it('move the camera smoothly and keep it above the ground, however long the journey', () => {
		const p = new Vector3();
		const above = ({ focus, dist }: Pose) => (focus.lengthSq() < 1 ? dist - EARTH_RADIUS : dist);
		const zoom = (a: Pose, b: Pose) =>
			Math.min(Math.abs(Math.log(a.dist / b.dist)), Math.abs(Math.log(above(a) / above(b))));
		for (const seconds of [30, 3 * 3600])
			for (const frame of frames) {
				measureJourney(() => seconds);
				for (const step of ENDING) {
					let before: Pose | null = null;
					for (let t = 0; t <= step.duration; t += 1 / 30) {
						const { pose } = step.compose(t, frame);
						expect(cameraPosition(pose, p).length(), `${step.id} at ${t}`).toBeGreaterThan(EARTH_RADIUS);
						if (before) {
							expect(zoom(pose, before), `${step.id} zoom at ${t}`).toBeLessThan(0.45);
							expect(pose.quat.angleTo(before.quat), `${step.id} turn at ${t}`).toBeLessThan(0.12);
						}
						before = clonePose(pose);
					}
				}
			}
	});
	it('show the opening of the site on the screen of the computer only at home', () => {
		const frame = frames[0]!;
		const [home, since, earth] = ENDING;
		expect(home!.compose(0, frame).divide?.ending.presence ?? 0).toBe(0);
		expect(home!.compose(home!.duration, frame).divide!.ending.screen).toBe(1);
		expect(since!.compose(ENDING_TIMES.opening, frame).divide!.ending.presence).toBe(0);
		expect(earth!.compose(earth!.duration, frame).divide?.ending.presence ?? 0).toBe(0);
	});
});

describe('the end of the tour', () => {
	const run = (m: { advance(dt: number): void }, seconds: number, dt = 1 / 30) => {
		for (let t = 0; t < seconds; t += dt) m.advance(dt);
	};
	const first = SEQUENCE.findIndex((s) => s.id === 'ending-home');

	it('plays on by itself after one Next, and comes to rest at its last picture', () => {
		const m = new TourMachine(SEQUENCE);
		m.go(first - 1, SEQUENCE[first - 1]!.stops.length - 1);
		run(m, 5);
		expect(m.animating).toBe(false);
		m.next();
		const total = ENDING.reduce((sum, s) => sum + s.duration + s.hold + s.enter, 0);
		run(m, total + 5);
		expect(m.state).toMatchObject({ index: SEQUENCE.length - 1, stop: ENDING.at(-1)!.stops.length - 1 });
		expect(m.state.time).toBe(ENDING.at(-1)!.duration);
		expect(m.state.finished).toBe(true);
		expect(m.animating).toBe(false);
	});
	it('waits at a picture the visitor went back to, and plays on with Next', () => {
		const m = new TourMachine(SEQUENCE);
		m.go(first + 1, 1);
		run(m, 5);
		expect(m.state).toMatchObject({ index: first + 1, stop: 1, time: ENDING_TIMES.one });
		expect(m.animating).toBe(false);
		m.next();
		run(m, 3);
		expect(m.animating).toBe(true);
		expect(m.state.time).toBeGreaterThan(ENDING_TIMES.one + 2);
	});
	it('shows only its pictures without motion', () => {
		const m = new TourMachine(SEQUENCE);
		m.setStill(true);
		m.go(first, 0);
		run(m, 2);
		expect(m.state.time).toBe(ENDING_TIMES.pacific);
		expect(m.animating).toBe(false);
		m.next();
		run(m, 2);
		expect(m.state).toMatchObject({ index: first, stop: 1, time: ENDING[0]!.duration });
	});
	it('begins again from the first picture with Start Again, and lets the screen go', () => {
		const c = clock();
		const journey = new Journey({ now: c.now, keeper: tab() });
		journey.begin();
		c.pass(900);
		measureJourney(() => journey.reading().seconds);
		const d = new Director(1440, 900);
		for (let round = 0; round < 3; round++) {
			d.machine.go(first, 1);
			run(d, 4);
			expect(d.layers.divide.ending.screen).toBe(1);
			d.machine.go(SEQUENCE.length - 1, ENDING.at(-1)!.stops.length - 1);
			run(d, 4);
			expect(d.machine.state.finished).toBe(true);
			// What Start Again does (Scene.svelte).
			journey.restart();
			d.machine.start();
			run(d, 30);
			expect(d.machine.state).toMatchObject({ mode: 'tour', index: 0 });
			expect(d.step!.id).toBe(SCALE[0]!.id);
			expect(d.layers.divide.ending).toEqual({ presence: 0, screen: 0 });
			expect(journey.journeySeconds()).toBe(0);
			expect(d.world).toEqual(SCALE[0]!.compose(SCALE[0]!.duration, d.frame).world);
		}
	});
});
