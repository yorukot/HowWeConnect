import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import speed from '#lib/data/divide-speed.json';
import {
	FILE_BYTES,
	FIRST,
	groundOf,
	idealSeconds,
	LAST,
	pathPoint,
	PLATE,
	plateHome,
	plateSize,
	RACERS,
	received,
	TILT
} from '#lib/divide/downloads.ts';
import { en } from '#lib/i18n/locales/en/index.ts';
import { cues as speedCues, ui as speedUi } from '#lib/i18n/locales/en/divide/speed.ts';
import { interpolate, Translator } from '#lib/i18n/translator.ts';
import type { CueKey } from '#lib/i18n/types.ts';
import { EARTH_RADIUS, MOON_RADIUS } from '#lib/physics/facts.ts';
import { hub } from '#lib/tour/divide-common.ts';
import { SPEED, SPEED_TIMES } from '#lib/tour/divide-speed.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { SEQUENCE } from '#lib/tour/sequence.ts';
import { duration, SPEED_LAYOUT, speedCueParams } from '#lib/ui/speed-text.ts';
import { cueParams, infoParams, nameParams } from '#lib/ui/values.ts';
import { MOON_POSITION } from '#lib/world/layout.ts';
import { cameraPosition, type Pose } from '#lib/world/pose.ts';
import { expectChain, expectSame, expectSteps } from '../support/divide-steps';

const english = new Translator('en', 'ltr', en);
const frames = [makeFrame(1440, 900), makeFrame(390, 844), makeFrame(844, 390), makeFrame(768, 1024)];
const HALF_TAN = Math.tan((14 * Math.PI) / 180);

/** Where a point given in metres stands in the window, in pixels, and how far it is from the camera. */
function projector(pose: Pose, frame: ReturnType<typeof makeFrame>) {
	const camera = cameraPosition(pose, new Vector3());
	const right = new Vector3(1, 0, 0).applyQuaternion(pose.quat);
	const up = new Vector3(0, 1, 0).applyQuaternion(pose.quat);
	const back = new Vector3(0, 0, 1).applyQuaternion(pose.quat);
	const f = (frame.height / 2 / HALF_TAN) * (pose.lens ?? 1);
	const project = (point: Vector3): [number, number] => {
		const p = point.clone().sub(camera);
		const z = -p.dot(back);
		return [
			frame.width * (0.5 + pose.shiftX) + (p.dot(right) / z) * f,
			frame.height * (0.5 - pose.shiftY) - (p.dot(up) / z) * f
		];
	};
	return { camera, right, up, back, f, project };
}

/** The table of the research for the experiment. */
const table = (() => {
	const [head, ...lines] = readFileSync('data/processed/part-08/performance/download-100gb.csv', 'utf8')
		.trim()
		.split('\n');
	const names = head!.split(',');
	return lines.map((l) => Object.fromEntries(l.split(',').map((c, i) => [names[i]!, c])) as Record<string, string>);
})();

describe('the 100 GB download', () => {
	it('takes the idealised time of the formula, for the examples of the specification', () => {
		const time = (mbps: number) => duration(english, idealSeconds(100e9, mbps), 'long');
		expect(time(1000)).toBe('13 minutes, 20 seconds');
		expect(time(500)).toBe('26 minutes, 40 seconds');
		expect(time(100)).toBe('2 hours, 13 minutes, 20 seconds');
		expect(time(10)).toBe('22 hours, 13 minutes, 20 seconds');
		expect(time(1)).toBe('9 days, 6 hours, 13 minutes, 20 seconds');
	});
	it('runs for the five countries at the mean of their fixed tests, as in the research table', () => {
		expect(FILE_BYTES).toBe(100e9);
		expect(RACERS.map((r) => r.iso3)).toEqual(['USA', 'BRA', 'NGA', 'IND', 'TWN']);
		for (const r of RACERS) {
			const row = table.find((x) => x.iso3 === r.iso3 && x.statistic === 'mean_of_tests')!;
			expect(r.mbps, r.iso3).toBe(Number(row.fixed_download_mbps));
			expect(r.seconds).toBeCloseTo((100e9 * 8) / (r.mbps * 1e6), 9);
			expect(r.seconds).toBeCloseTo(Number(row.seconds), 1);
			expect(duration(english, r.seconds, 'long').replace(/,/g, '')).toBe(row.duration);
		}
		expect(FIRST).toBe(RACERS.find((r) => r.iso3 === 'USA')!.seconds);
		expect(LAST).toBe(RACERS.find((r) => r.iso3 === 'NGA')!.seconds);
		// The research gives the times to the second.
		const words = Object.fromEntries(RACERS.map((r) => [r.iso3, duration(english, r.seconds, 'long')]));
		expect(words).toEqual({
			USA: '33 minutes, 13 seconds',
			BRA: '45 minutes, 32 seconds',
			TWN: '51 minutes, 12 seconds',
			IND: '2 hours, 26 minutes, 52 seconds',
			NGA: '5 hours, 4 minutes, 42 seconds'
		});
	});
	it('shares one clock: every plate holds its speed times the time, until it is full', () => {
		const { clockAt, momentOf, race } = SPEED_TIMES;
		expect(clockAt(0)).toBe(0);
		expect(clockAt(race.run[0])).toBe(0);
		expect(clockAt(race.freeze)).toBeCloseTo(FIRST, 9);
		expect(clockAt(race.done)).toBeCloseTo(LAST, 9);
		let before = 0;
		for (let t = 0; t <= race.done; t += 0.05) {
			const now = clockAt(t);
			expect(now).toBeGreaterThanOrEqual(before);
			before = now;
			for (const r of RACERS) expect(received(r, now)).toBeCloseTo(Math.min(1, (now * r.mbps * 1e6) / 8 / 100e9), 12);
		}
		for (const r of RACERS) expect(clockAt(momentOf(r.seconds))).toBeCloseTo(r.seconds, 3);
		// When the first is complete, the others have what their speed gives in that time.
		const shares = RACERS.map((r) => Math.round(received(r, FIRST) * 100));
		expect(shares).toEqual([100, 73, 11, 23, 65]);
	});
	it('places the plates apart, above the Earth and inside the window, at the stops of the race', () => {
		for (const frame of frames) {
			const tall = frame.height > frame.width ? 1 : 0;
			const step = SPEED.at(-1)!;
			const { pose } = step.compose(SPEED_TIMES.race.freeze, frame);
			const { right, project } = projector(pose, frame);
			const half = (plateSize(tall) / 2) * EARTH_RADIUS;
			for (let i = 0; i < RACERS.length; i++) {
				const middle = plateHome(i, tall).multiplyScalar(EARTH_RADIUS);
				expect(middle.length() / EARTH_RADIUS).toBeGreaterThan(1.4);
				for (const side of [-1, 1]) {
					const [x, y] = project(middle.clone().addScaledVector(right, side * half));
					expect(x, `${frame.width} plate ${i}`).toBeGreaterThan(0);
					expect(x, `${frame.width} plate ${i}`).toBeLessThan(frame.width);
					expect(y, `${frame.width} plate ${i}`).toBeGreaterThan(frame.height * 0.05);
					expect(y, `${frame.width} plate ${i}`).toBeLessThan(frame.height);
				}
				for (let j = 0; j < i; j++)
					expect(middle.distanceTo(plateHome(j, tall).multiplyScalar(EARTH_RADIUS)) / EARTH_RADIUS).toBeGreaterThan(
						plateSize(tall)
					);
			}
		}
	});
	it('joins each country to its plate by a line that crosses no other line and passes by the other plates', () => {
		type Point = readonly [number, number];
		const turn = (p: Point, q: Point, r: Point) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
		const cross = (a: Point, b: Point, c: Point, d: Point) =>
			turn(a, b, c) !== turn(a, b, d) && turn(c, d, a) !== turn(c, d, b);
		for (const frame of frames) {
			const tall = frame.height > frame.width ? 1 : 0;
			const { pose } = SPEED.at(-1)!.compose(SPEED_TIMES.race.freeze, frame);
			const { right, up, back, project } = projector(pose, frame);
			const lines = RACERS.map((_, i) =>
				Array.from({ length: 81 }, (_, k) =>
					project(pathPoint(groundOf(i), plateHome(i, tall), k / 80, new Vector3()).multiplyScalar(EARTH_RADIUS))
				)
			);
			// The outline of each plate on screen, leaning back by its tilt, a few pixels wider all round.
			const lean = up
				.clone()
				.multiplyScalar(Math.cos((TILT * Math.PI) / 180))
				.addScaledVector(back, -Math.sin((TILT * Math.PI) / 180));
			const boxes = RACERS.map((_, i) => {
				const middle = plateHome(i, tall).multiplyScalar(EARTH_RADIUS);
				const [w, d] = [plateSize(tall) / 2, (plateSize(tall) * PLATE.depth) / PLATE.width / 2];
				const corners = [-1, 1].flatMap((a) =>
					[-1, 1].map((b) =>
						project(middle.clone().addScaledVector(right, a * w * EARTH_RADIUS).addScaledVector(lean, b * d * EARTH_RADIUS))
					)
				);
				const xs = corners.map((c) => c[0]);
				const ys = corners.map((c) => c[1]);
				return { left: Math.min(...xs) - 4, right: Math.max(...xs) + 4, top: Math.min(...ys) - 4, bottom: Math.max(...ys) + 4 };
			});
			const where = `${frame.width}×${frame.height}`;
			for (let i = 0; i < lines.length; i++)
				for (let j = 0; j < lines.length; j++) {
					if (i === j) continue;
					const b = boxes[j]!;
					const through = lines[i]!.filter(([x, y]) => x > b.left && x < b.right && y > b.top && y < b.bottom);
					expect(through, `${where}: the line of ${RACERS[i]!.iso3} by the plate of ${RACERS[j]!.iso3}`).toEqual([]);
					if (j < i)
						for (let a = 0; a < 80; a++)
							for (let c = 0; c < 80; c++)
								expect(
									cross(lines[i]![a]!, lines[i]![a + 1]!, lines[j]![c]!, lines[j]![c + 1]!),
									`${where}: ${RACERS[i]!.iso3} crosses ${RACERS[j]!.iso3}`
								).toBe(false);
				}
		}
	});
	it('keeps the Moon out of the picture of the race', () => {
		for (const frame of frames) {
			const { pose } = SPEED.at(-1)!.compose(SPEED_TIMES.race.freeze, frame);
			const { camera, project } = projector(pose, frame);
			// It takes shape on paper only from this height (`actors/moon.ts`).
			if (camera.length() - EARTH_RADIUS < 6e7) continue;
			const [x, y] = project(MOON_POSITION.clone());
			const r = (MOON_RADIUS / camera.distanceTo(MOON_POSITION)) * (frame.height / 2 / HALF_TAN) * (pose.lens ?? 1);
			const outside = y + r < 0 || y - r > frame.height || x + r < 0 || x - r > frame.width;
			expect(outside, `${frame.width}×${frame.height}`).toBe(true);
		}
	});
});

describe('the steps of the scene', () => {
	it('follow the scene before them in the tour', () => {
		const at = SEQUENCE.findIndex((s) => s.id === SPEED[0]!.id);
		expect(SEQUENCE.slice(at, at + SPEED.length).map((s) => s.id)).toEqual(SPEED.map((s) => s.id));
		expect(SEQUENCE[at - 1]!.id).toBe('who-today');
	});
	it('stop at finished pictures, in order, with every sentence whole in one of them', () => {
		expectSteps(SPEED);
		for (const step of SPEED) expect(step.packs).toContain('divide-atlas');
		expect(SPEED.at(-1)!.packs).toContain('divide-downloads');
	});
	it('begin and end at the picture between scenes, and meet one another', () => {
		for (const frame of frames) {
			expectSame(SPEED[0]!.compose(0, frame), hub(frame), `start ${frame.width}`);
			const last = SPEED.at(-1)!;
			expectSame(last.compose(last.duration, frame), hub(frame), `end ${frame.width}`);
		}
		expectChain(SPEED, frames);
	});
	it('fill every placeholder of their sentences, names and notes with numbers of the data', () => {
		for (const step of SPEED)
			for (const cue of step.cues) {
				expect(SPEED_LAYOUT, cue.id).toHaveProperty([cue.id]);
				const { params, count } = cueParams(english, cue.id as CueKey);
				expect(english.cue(cue.id as CueKey, params, count), cue.id).not.toMatch(/\{\w+\}|undefined|NaN/);
			}
		expect(Object.keys(SPEED_LAYOUT).sort()).toEqual(Object.keys(speedCues).sort());
		const names = nameParams(english);
		for (const step of SPEED)
			for (const mark of step.marks ?? []) {
				const text = (speedUi as Record<string, string>)[`divide.${mark.id}`];
				expect(text, mark.id).toBeTypeOf('string');
				expect(interpolate(text!, names), mark.id).not.toMatch(/\{\w+\}|undefined|NaN/);
			}
		const params = infoParams(english);
		const notes = JSON.stringify(en.info.filter((s) => s.id.startsWith('divide-speed')));
		for (const [, name] of notes.matchAll(/\{(\w+)\}/g)) expect(params, name).toHaveProperty(name!);
		// The attribution that the licence asks for stands in the notes word for word.
		expect(interpolate(notes, params)).toContain(speed.attribution.replace(/"/g, '\\"'));
	});
	it('say the numbers of the data', () => {
		const say = (key: string) => {
			const { params } = speedCueParams(english, key as CueKey)!;
			return interpolate((speedCues as Record<string, string>)[key]!, params);
		};
		expect(say('speed.half')).toBe('Half of the 205 countries with enough tests average more than 161 Mbps.');
		expect(say('speed.faster')).toContain('In 48 of 164 countries');
		expect(say('speed.upload')).toContain('55%');
		expect(say('speed.game')).toContain('100 GB');
		expect(say('speed.first')).toContain('33 minutes');
		expect(say('speed.last')).toContain('5 hours, 5 minutes');
		const names = nameParams(english);
		expect(interpolate(speedUi['divide.speed-twn'], names)).toBe('Taiwan\n260 Mbps');
		expect(interpolate(speedUi['divide.speed-share-bra'], names)).toBe('Brazil\n73%');
		expect(interpolate(speedUi['divide.speed-time-nga'], names)).toBe('Nigeria\n5 hr 5 min');
		expect(interpolate(speedUi['divide.speed-twn-latency'], names)).toBe('Taiwan\n260 Mbps · 6 ms');
	});
	it('never write a digit into what a screen reader says of a picture', () => {
		for (const step of SPEED) {
			const text = (en.narrative.scenes as Record<string, string>)[step.id];
			expect(text, step.id).toBeTypeOf('string');
			expect(text, step.id).not.toMatch(/\d/);
		}
		for (const text of Object.values(speedCues)) expect(text).not.toMatch(/\d/);
	});
});
