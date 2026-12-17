import { readFileSync } from 'node:fs';
import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import DETAILS from '#lib/data/cables.json' with { type: 'json' };
import OCEAN from '#lib/data/ocean.json' with { type: 'json' };
import { OTHERS } from '#lib/engine/actors/fiber.ts';
import { CABLES, type Cable, enclosingCap } from '#lib/engine/cables.ts';
import { View } from '#lib/engine/view.ts';
import { atlasOf, BROKEN, pack, systemOf } from '#lib/ocean/atlas.ts';
import { CLOSE, closePose, risePose, rising } from '#lib/ocean/cable-views.ts';
import * as capacity from '#lib/ocean/capacity.ts';
import { courseOf, distanceAt, distances, Line } from '#lib/ocean/course.ts';
import { EQUATOR_KM, GIVEN } from '#lib/ocean/given.ts';
import * as views from '#lib/ocean/globe-views.ts';
import { loopsOf, sum, timesEquator, TOTAL, TOTAL_LOOPS } from '#lib/ocean/lengths.ts';
import { LOS_ANGELES, PACIFIC_CABLE, PACIFIC_COURSE, PACIFIC_LINE, TOUCHENG } from '#lib/ocean/pacific.ts';
import * as light from '#lib/ocean/propagation.ts';
import {
	countriesAlong,
	countriesReached,
	countryOf,
	GROWTH,
	longest,
	mostConnected,
	reached,
	standingOf,
	type SystemFacts,
	type Told,
	wholeOf
} from '#lib/ocean/records.ts';
import { regionOf, REGIONS } from '#lib/ocean/regions.ts';
import {
	axisAt,
	brightAt,
	ENDS,
	outside,
	PACES,
	PATTERNS,
	reaches,
	RHYTHMS,
	SIGNALS
} from '#lib/ocean/signals.ts';
import { blendOcean, CALM, cloneOcean, copyOcean, type Ocean } from '#lib/ocean/state.ts';
import {
	arrivalOf,
	laidKm,
	laidLoops,
	laidShare,
	laidTrips,
	layOut,
	placeOnLoops
} from '#lib/ocean/winding.ts';
import { EARTH_RADIUS } from '#lib/physics/facts.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { pacificPose } from '#lib/tour/travel.ts';
import { roomBeside } from '#lib/travel/camera.ts';
import { DEG, geoToUnit } from '#lib/world/math.ts';
import { cameraPosition } from '#lib/world/pose.ts';

/** Figures of the research, if they are there. */
const published = (file: string, id: string): number | null => {
	try {
		const { facts } = JSON.parse(readFileSync(`data/raw/ocean/${file}.json`, 'utf8'));
		return facts.find((f: { id: string }) => f.id === id)?.value ?? null;
	} catch {
		return null;
	}
};

const FRAMES = [
	[1920, 1080],
	[1440, 900],
	[1280, 800],
	[768, 1024],
	[390, 844],
	[375, 812]
].map(([w, h]) => makeFrame(w!, h!));

/** A cable from lists of places, latitude and longitude. */
function made(...legs: [number, number][][]): Cable {
	const lines = legs.map((l) => new Float32Array(l.flatMap(([lat, lon]) => geoToUnit(lat, lon).toArray())));
	return { index: 0, id: 'made', name: 'Made', year: 2000, legs: lines, ...enclosingCap(lines) };
}

describe('light in a fiber', () => {
	it('needs 60 ms for 12,000 km, and 120 ms both ways', () => {
		expect(light.FIBER_SPEED_KM_S).toBe(200_000);
		expect(light.oneWay(12_000)).toBeCloseTo(0.06, 12);
		expect(light.bothWays(12_000)).toBeCloseTo(0.12, 12);
		expect(light.milliseconds(light.oneWay(light.EXAMPLE_KM))).toBeCloseTo(60, 9);
	});
	it('is about two thirds as fast as in a vacuum', () => {
		expect(light.speedInGlass(1.468)).toBeGreaterThan(204_000);
		expect(light.speedInGlass(1.468)).toBeLessThan(204_500);
		expect(light.FIBER_SPEED_KM_S / light.speedInGlass(1)).toBeCloseTo(0.667, 3);
	});
	it('shows the same physical time at any playing speed', () => {
		const real = { start: 2, km: 12_000, slower: 1 };
		const slow = { ...real, slower: light.SLOWER };
		expect(light.playingTime(real)).toBeCloseTo(0.06, 12);
		expect(light.playingTime(slow)).toBeCloseTo(6, 9);
		for (const share of [0, 0.25, 0.5, 0.75, 1]) {
			const a = light.pulseAt(2 + 0.06 * share, real);
			const b = light.pulseAt(2 + 6 * share, slow);
			expect(a.seconds).toBeCloseTo(0.06 * share, 9);
			expect(b.seconds).toBeCloseTo(0.06 * share, 9);
			expect(b.at).toBeCloseTo(share, 9);
		}
	});
	it('waits before its start and stays at the end', () => {
		const showing = { start: 1, km: 12_000, slower: 100 };
		expect(light.pulseAt(0.5, showing)).toMatchObject({ at: 0, seconds: 0, started: false, arrived: false });
		expect(light.pulseAt(99, showing)).toMatchObject({ at: 1, heading: 1, arrived: true });
		expect(light.pulseAt(99, showing).seconds).toBeCloseTo(0.06, 12);
	});
	it('comes back if asked to', () => {
		const showing = { start: 0, km: 12_000, slower: 100, returns: true };
		expect(light.playingTime(showing)).toBeCloseTo(12, 9);
		expect(light.pulseAt(6, showing).at).toBeCloseTo(1, 9);
		expect(light.pulseAt(9, showing)).toMatchObject({ heading: -1, arrived: false });
		expect(light.pulseAt(9, showing).at).toBeCloseTo(0.5, 9);
		expect(light.pulseAt(12, showing).at).toBeCloseTo(0, 9);
	});
	it('leaves a long streak in real time and a short one in slow motion', () => {
		expect(light.streak({ km: 12_000, slower: 1 })).toBeGreaterThan(0.5);
		expect(light.streak({ km: 12_000, slower: 100 })).toBeLessThan(0.07);
	});
});

describe('capacity', () => {
	it('turns terabits into terabytes and drives', () => {
		const pair = capacity.PAIR_DESIGN;
		expect(pair).toMatchObject({ tbps: 24, scope: 'pair', meaning: 'design' });
		expect(capacity.terabytesPerSecond(pair)).toBe(3);
		expect(capacity.terabytesIn(pair, 60)).toBe(180);
		expect(capacity.terabytesIn(pair, 3600)).toBe(10_800);
		expect(capacity.terabytesIn(pair, 86_400)).toBe(259_200);
		expect(capacity.drivesIn(pair, 1)).toBe(3);
		expect(capacity.drivesIn(pair, 0.5)).toBe(1.5);
		expect(capacity.drivesIn(pair, -1)).toBe(0);
	});
	it('fills drives together or in turn', () => {
		expect(capacity.levels(1.5, 3)).toEqual([0.5, 0.5, 0.5]);
		expect(capacity.levels(1.5, 3, 'in turn')).toEqual([1, 0.5, 0]);
		expect(capacity.levels(9, 3)).toEqual([1, 1, 1]);
	});
	it('keeps a fiber, a pair and a system apart', () => {
		const pair = capacity.perPair(24, 'design');
		expect(capacity.systemOf(pair, 6)).toMatchObject({ tbps: 144, scope: 'system', meaning: 'design' });
		expect(capacity.oneFiberOf(pair)).toMatchObject({ tbps: 24, scope: 'fiber' });
		expect(() => capacity.systemOf(pair, 1.5)).toThrow(RangeError);
		expect(() => capacity.perPair(-1, 'used')).toThrow(RangeError);
		// @ts-expect-error The rate of a system is not that of a pair.
		expect(capacity.oneFiberOf(capacity.perSystem(144, 'design')).scope).toBe('fiber');
		// @ts-expect-error What is in use is not what was designed.
		const design: capacity.Rate<'pair', 'design'> = capacity.perPair(5, 'used');
		expect(design.meaning).toBe('used');
	});
});

describe('signals in one fiber', () => {
	it('have a rhythm each, and all are as often bright', () => {
		expect(new Set(RHYTHMS).size).toBe(SIGNALS);
		expect(PACES).toHaveLength(SIGNALS);
		RHYTHMS.forEach((rhythm, k) => {
			expect(rhythm).toHaveLength(16);
			expect([...rhythm].filter((bit) => bit === '1')).toHaveLength(k === 0 ? 9 : 8);
			expect(PATTERNS[k]!.toString(2).padStart(16, '0')).toBe([...rhythm].reverse().join(''));
		});
	});
	it('set out together: at the front of the light all are bright', () => {
		for (let k = 0; k < SIGNALS; k++) {
			expect(brightAt(k, -1)).toBe(false);
			expect(brightAt(k, 1)).toBe(true);
		}
	});
	it('need the same time to the fiber, whichever way they come', () => {
		const ways = RHYTHMS.map((_, k) => Math.hypot(outside(k).x - ENDS[0], outside(k).y));
		for (const way of ways) expect(way).toBeCloseTo(ways[0]!, 6);
		expect(reaches(ENDS[0] - ways[0]!)).toBeCloseTo(0, 6);
		expect(reaches(ENDS[1])).toBeGreaterThan(reaches(ENDS[0]));
	});
	it('follow a bend that has no corner and keeps its length', () => {
		for (const bend of [0, 0.4, 1]) {
			let last = axisAt(-800, bend);
			for (let s = -799; s <= 60; s++) {
				const p = axisAt(s, bend);
				expect(Math.hypot(p.x - last.x, p.y - last.y)).toBeCloseTo(1, 4);
				expect(Math.abs(p.turn - last.turn)).toBeLessThan(0.002);
				last = p;
			}
		}
		expect(axisAt(-300, 0)).toEqual({ x: -300, y: 0, turn: 0 });
	});
	it('show one pair and as many more as the cable has', () => {
		expect(1 + OTHERS.pairs).toBe(OCEAN.figures['pairs-built'].value);
	});
});

describe('the way between the fiber and the globe', () => {
	const place = { origin: geoToUnit(24.5, 126).multiplyScalar(EARTH_RADIUS), quat: new Quaternion() };
	place.quat.setFromUnitVectors(new Vector3(0, 1, 0), place.origin.clone().normalize());
	it('is one move: it only rises, and never stops for long', () => {
		for (const frame of FRAMES) {
			const inside = closePose(place, frame, CLOSE.fiber);
			const globe = views.pacificView(frame);
			const seconds = 3.4;
			const steps = Math.round(seconds * 60);
			let last = inside;
			for (let i = 1; i <= steps; i++) {
				const pose = risePose(place, frame, inside, globe, rising(i / steps));
				expect(pose.dist).toBeGreaterThan(last.dist * 0.9999);
				expect(Math.log(pose.dist / last.dist) * 2).toBeLessThan(0.5);
				expect(pose.quat.angleTo(last.quat) * 2).toBeLessThan(0.12);
				last = pose;
			}
			expect(last.dist).toBeCloseTo(globe.dist, -2);
		}
	});
	it('shares its time without a jump', () => {
		let last = 0;
		for (let i = 0; i <= 500; i++) {
			const k = rising(i / 500);
			expect(k - last).toBeGreaterThanOrEqual(0);
			expect(k - last).toBeLessThan(0.004);
			last = k;
		}
		expect(last).toBe(1);
	});
});

describe('length of all cables', () => {
	it('goes round the equator more than 37 times', () => {
		expect(EQUATOR_KM).toBeCloseTo(40_075.017, 3);
		expect(TOTAL).toEqual({ km: 1_500_000, bound: 'at least' });
		expect(TOTAL_LOOPS.whole).toBe(37);
		expect(TOTAL_LOOPS.exact).toBeCloseTo(37.4298, 4);
		expect(TOTAL_LOOPS.rest).toBeCloseTo(0.4298, 4);
		expect(TOTAL_LOOPS.restKm).toBeCloseTo(17_224.4, 1);
		expect(TOTAL_LOOPS.whole * EQUATOR_KM + TOTAL_LOOPS.restKm).toBeCloseTo(1_500_000, 6);
		expect(TOTAL_LOOPS.bound).toBe('at least');
	});
	it('agrees with the research files', () => {
		const check = (value: number, file: string, id: string) => {
			const other = published(file, id);
			if (other !== null) expect(value, id).toBe(other);
		};
		check(GIVEN.totalLength.value, 'statistics', 'tg-length-in-service');
		check(GIVEN.pairDesign.value, 'pacific-light', 'plcn-trunk-pair-capacity');
	});
	it('keeps lower bounds when adding', () => {
		expect(
			sum([
				{ km: 1, bound: 'exact' },
				{ km: 2, bound: 'exact' }
			])
		).toEqual({ km: 3, bound: 'exact' });
		expect(
			sum([
				{ km: 1, bound: 'about' },
				{ km: 2, bound: 'exact' }
			]).bound
		).toBe('about');
		expect(
			sum([
				{ km: 1, bound: 'about' },
				{ km: 2, bound: 'at least' }
			]).bound
		).toBe('at least');
		expect(sum([{ km: 1, bound: 'exact' }, null])).toEqual({ km: 1, bound: 'at least' });
	});
	it('handles whole trips and nothing at all', () => {
		expect(loopsOf(0)).toMatchObject({ exact: 0, whole: 0, rest: 0, restKm: 0 });
		expect(loopsOf(3 * EQUATOR_KM).whole).toBe(3);
		expect(() => loopsOf(-1)).toThrow(RangeError);
		expect(timesEquator(45_000)).toBeCloseTo(1.1229, 4);
	});
});

describe('laying the cables round the equator', () => {
	const steps = Array.from({ length: 401 }, (_, i) => i / 400);
	it('begins with nothing, ends with everything, and never goes back', () => {
		expect(laidKm(0)).toBe(0);
		expect(laidKm(1)).toBeCloseTo(1_500_000, 4);
		expect(laidLoops(1)).toBe(TOTAL_LOOPS.exact);
		for (let i = 1; i < steps.length; i++)
			expect(laidShare(steps[i]!)).toBeGreaterThanOrEqual(laidShare(steps[i - 1]!));
	});
	it('counts complete trips only, and leaves the last one open', () => {
		expect(laidTrips(0)).toBe('0');
		expect(laidTrips(arrivalOf(20.5 / TOTAL_LOOPS.exact))).toBe('20');
		expect(laidTrips(0.9999)).toBe('37');
		expect(laidTrips(1)).toBe('37+');
	});
	it('has every point arrive when the counter reaches it', () => {
		for (let share = 0.0001; share < 1; share += 0.0037)
			expect(laidShare(arrivalOf(share))).toBeCloseTo(share, 9);
	});
	it('speeds up', () => {
		const when = (loops: number) => arrivalOf(loops / TOTAL_LOOPS.exact);
		const [first, second, tenth] = [when(1) - when(0), when(2) - when(1), when(10) - when(9)];
		expect(second).toBeLessThan(first);
		expect(tenth).toBeLessThan(second / 2);
	});
	it('gives every trip the same circumference and the same distance from the next', () => {
		const a = placeOnLoops(5.25, 120, 0.6);
		const b = placeOnLoops(6.25, 120, 0.6);
		expect(a.lon).toBeCloseTo(b.lon, 9);
		expect(b.lat - a.lat).toBeCloseTo(0.6, 9);
		expect(placeOnLoops(TOTAL_LOOPS.exact / 2, 0, 0.6).lat).toBeCloseTo(0, 9);
	});
	it('lays stretches end to end, each close to where it is', () => {
		const stretches = Array.from({ length: 300 }, (_, i) => ({
			length: 1 + ((i * 7) % 13),
			middle: ((i * 137.5) % 360) - 180,
			eastwards: i % 3 > 0
		}));
		const { laid, start } = layOut(stretches, 30, 4);
		const total = stretches.reduce((s, x) => s + x.length, 0);
		const order = laid.map((l, i) => ({ ...l, size: (stretches[i]!.length / total) * 30 }));
		order.sort((a, b) => a.from - b.from);
		order.reduce((at, l) => (expect(l.from).toBeCloseTo(at, 9), at + l.size), 0);
		expect(laid[4]!.from).toBe(0);
		expect(laid.every((l, i) => l.reversed === !stretches[i]!.eastwards)).toBe(true);
		let off = 0;
		laid.forEach((l, i) => {
			const { lon } = placeOnLoops(l.from + (stretches[i]!.length / total) * 15, start, 0);
			off += Math.abs(((lon - stretches[i]!.middle + 540) % 360) - 180) / laid.length;
		});
		expect(off).toBeLessThan(25);
	});
});

describe('a cable as a whole', () => {
	// A trunk along the equator with a branch to the north in the middle, and a part on its own.
	const cable = made(
		[
			[0, 0],
			[0, 10],
			[0, 20]
		],
		[
			[0, 8],
			[6, 8]
		],
		[
			[0, 23],
			[0, 30]
		]
	);
	it('measures along the trunk and into its branches', () => {
		const course = courseOf(cable, [geoToUnit(0, 0)]);
		expect(distanceAt(course, 0, 10 * DEG) / DEG).toBeCloseTo(10, 3);
		expect(distanceAt(course, 1, 6 * DEG) / DEG).toBeCloseTo(14, 3);
		// The gap of three degrees is bridged.
		expect(course.reach / DEG).toBeCloseTo(30, 3);
	});
	it('measures from the nearest landing without a start', () => {
		const course = courseOf(cable);
		expect(distanceAt(course, 0, 19 * DEG) / DEG).toBeCloseTo(1, 3);
		// Where the branch leaves the trunk nothing comes ashore.
		expect(distanceAt(course, 1, 0) / DEG).toBeCloseTo(6, 3);
	});
	it('goes over a bridge where the way is known', () => {
		const apart = made(
			[
				[0, 0],
				[0, 40]
			],
			[
				[5, 0],
				[5, 41]
			]
		);
		const gap = courseOf(apart, [geoToUnit(0, 0)]);
		const told = courseOf(apart, [geoToUnit(0, 0)], [[geoToUnit(0, 40), geoToUnit(5, 41)]]);
		expect(distanceAt(gap, 1, 0)).toBeLessThan(6 * DEG);
		expect(distanceAt(told, 1, 0)).toBeGreaterThan(41 * DEG);
	});
	it('gives the way from one end to another', () => {
		const line = new Line(courseOf(cable, [geoToUnit(0, 0)]), geoToUnit(6, 8));
		expect(line.length / DEG).toBeCloseTo(14, 3);
		expect(line.point(0).angleTo(geoToUnit(0, 0))).toBeLessThan(1e-6);
		expect(line.point(1).angleTo(geoToUnit(6, 8))).toBeLessThan(1e-6);
		expect(line.has(0, 5 * DEG)).toBe(true);
		expect(line.has(0, 15 * DEG)).toBe(false);
	});
	it('survives a cable without lines', () => {
		expect(courseOf({ ...cable, legs: [] }).reach).toBe(0);
	});
});

describe('the cable across the Pacific', () => {
	it('runs from Toucheng to the Los Angeles area, over the date line', () => {
		expect(PACIFIC_LINE.point(0).angleTo(TOUCHENG) * 6371).toBeLessThan(30);
		expect(PACIFIC_LINE.point(1).angleTo(LOS_ANGELES) * 6371).toBeLessThan(30);
		// Not shorter than the geodesic, not longer than branch and trunk together.
		expect(PACIFIC_LINE.length * 6371).toBeGreaterThan(10_850);
		expect(PACIFIC_LINE.length * 6371).toBeLessThan(12_499);
	});
	it('has no jump at the date line or anywhere else', () => {
		const p = new Vector3();
		const q = new Vector3();
		for (let i = 1; i <= 2000; i++) {
			PACIFIC_LINE.point((i - 1) / 2000, p);
			PACIFIC_LINE.point(i / 2000, q);
			expect(p.angleTo(q)).toBeLessThan((1.2 * PACIFIC_LINE.length) / 2000);
		}
	});
});

describe('the atlas', () => {
	const one = { cable: PACIFIC_CABLE, course: PACIFIC_COURSE, line: PACIFIC_LINE };
	const atlas = atlasOf(CABLES, one);
	const all = [...atlas.one, ...atlas.strands];
	const pieces = pack(atlas.strands, 14 / 6371, 3.5 * DEG);

	it('holds every line of every cable once', () => {
		// But those that are so short that the stored coordinates of both ends are the same.
		const real = CABLES.flatMap((c) => c.legs).filter((leg) => distances(leg).at(-1)! > 0);
		expect(all).toHaveLength(real.length);
		expect(new Set(all.map((s) => s.leg)).size).toBe(all.length);
		expect(atlas.one.every((s) => PACIFIC_CABLE.legs.includes(s.leg))).toBe(true);
	});
	it('stays small on every tier', () => {
		expect(pieces.count * 2).toBeLessThan(40_000);
		expect(pack(atlas.strands, 6 / 6371, 3.5 * DEG).count * 2).toBeLessThan(60_000);
	});
	it('fills exactly the loops of the total', () => {
		const ends = all.map((s) => {
			const length = courseOf({ ...PACIFIC_CABLE, legs: [s.leg] }).lengths[0]!;
			return { from: s.laid!.from, to: s.laid!.from + length * s.stretch };
		});
		ends.sort((a, b) => a.from - b.from);
		ends.reduce((at, e) => (expect(e.from).toBeCloseTo(at, 6), e.to), 0);
		expect(ends.at(-1)!.to).toBeCloseTo(TOTAL_LOOPS.exact, 6);
		expect(Math.min(...atlas.one.map((s) => s.laid!.from))).toBe(0);
	});
	it('joins pieces without a gap, in their place and round the equator', () => {
		const { a, b, grow, wind, smoothA, smoothB, count } = pieces;
		let joined = 0;
		for (let i = 1; i < count; i++) {
			// The next piece of the same leg begins at the distance where this one ends.
			if (grow[i * 4 + 2] === 0 || grow[i * 4 + 2] !== grow[i * 4 - 1]) continue;
			joined++;
			for (let k = 0; k < 3; k++) {
				expect(a[i * 3 + k]).toBeCloseTo(b[i * 3 - 3 + k]!, 6);
				expect(Math.abs(smoothA[i * 4 + k]! - smoothB[i * 4 - 4 + k]!)).toBeLessThanOrEqual(1);
			}
			expect(wind[i * 4]).toBe(wind[i * 4 - 3]);
			expect(wind[i * 4 + 2]).toBe(wind[i * 4 - 1]);
			expect(grow[i * 4]).toBe(grow[i * 4 - 3]);
		}
		expect(joined).toBeGreaterThan(count / 2);
	});
	it('has every line grown when its group is complete', () => {
		for (const x of pieces.grow.filter((_, i) => i % 4 < 2)) {
			expect(x).toBeGreaterThanOrEqual(0);
			expect(x).toBeLessThanOrEqual(1);
		}
		const groups = new Set(pieces.info.filter((_, i) => i % 4 === 1));
		expect([...groups].every((g) => g < REGIONS.length)).toBe(true);
		expect(groups.size).toBeGreaterThan(4);
	});
	it('leaves what is not in service out of the length', () => {
		const drawn = atlas.drawnKm;
		const planned = CABLES[0]!;
		const less = atlasOf(CABLES, one, (c) => (c === planned ? { planned: () => true } : {}));
		const length = planned.legs.reduce((s, _, i) => s + courseOf(planned).lengths[i]!, 0) * 6371;
		expect(less.drawnKm).toBeCloseTo(drawn - length, 1);
		const its = less.strands.filter((s) => planned.legs.includes(s.leg));
		expect(its.every((s) => s.laid === null && s.kind === BROKEN)).toBe(true);
	});
	it('lets a system grow from its start, with sections apart that are not in service', () => {
		const cable = CABLES.find((c) => c.legs.length > 3)!;
		const course = courseOf(cable, [new Vector3().fromArray(cable.legs[0]!, 0)]);
		const strands = systemOf(course, 1.12, (leg) => leg === 1);
		expect(strands.filter((s) => s.kind === BROKEN)).toHaveLength(1);
		const p = pack(strands, 0, DEG, 1.12);
		expect(Math.min(...p.grow.filter((_, i) => i % 4 < 2))).toBeCloseTo(0, 6);
		expect(Math.max(...p.grow.filter((_, i) => i % 4 < 2))).toBeCloseTo(1, 2);
		expect(Math.max(...p.wind.filter((_, i) => i % 4 < 2))).toBeCloseTo(1.12, 3);
	});
});

describe('groups of cables', () => {
	const at = (...places: [number, number][]) => places.map(([lat, lon]) => ({ lat, lon }));
	it.each([
		['trans-pacific', at([35, 140], [45, -124])],
		['trans-pacific', at([-34, 151], [21, -158], [34, -118])],
		['west-pacific', at([22, 114], [35, 140], [1, 104])],
		['west-pacific', at([25, 121], [26, 120])],
		['asia', at([1, 104], [-6, 107])],
		['indian-ocean', at([43, 5], [12, 43], [19, 73], [1, 104])],
		['indian-ocean', at([-4, 40], [12, 43])],
		['europe-africa', at([50, -5], [6, 3], [-33, 18], [-4, 40])],
		['europe-africa', at([56, 12], [57, 10])],
		['trans-atlantic', at([40, -74], [50, -5])],
		['trans-atlantic', at([-4, -38], [-9, 13])],
		['americas', at([-33, -71], [34, -118])],
		['americas', at([61, -150], [47, -122])],
		['oceania', at([-21, -175], [-18, 178])],
		['oceania', at([-37, 175], [-34, 151])]
	] as const)('%s', (region, landings) => {
		expect(regionOf(landings)).toBe(region);
	});
});

describe('records', () => {
	const system = (id: string, km: number | null, places: string[], scope = 'in service'): SystemFacts => ({
		id,
		km,
		bound: 'about',
		scope: scope as SystemFacts['scope'],
		places
	});
	it('counts a country once, and territories on their own', () => {
		expect(reached(['Sines, Portugal', 'Seixal, Portugal', 'Tumon, Guam', 'Praia, Cape Verde'])).toEqual({
			countries: ['Portugal', 'Cape Verde'],
			territories: ['Guam']
		});
		expect(countryOf('Telde (Melenara), Gran Canaria, Spain')).toBe('Spain');
		expect(countryOf('Kinshasa, DR Congo')).toBe('Democratic Republic of the Congo');
	});
	it('compares lengths of one scope only', () => {
		const systems = [
			system('a', 39_000, []),
			system('b', 45_000, [], 'whole project'),
			system('c', null, [])
		];
		expect(longest(systems, 'in service')?.id).toBe('a');
		expect(longest(systems, 'whole project')?.id).toBe('b');
		expect(longest([], 'in service')).toBeNull();
	});
	it('finds the system with the most countries', () => {
		const a = system('a', 10, ['X, France', 'Y, Italy', 'Z, Italy']);
		const b = system('b', 5, ['X, France', 'Y, Italy', 'Z, Guam']);
		expect(mostConnected([a, b])?.id).toBe('b');
		expect(mostConnected([b, system('c', 1, ['X, France', 'Y, Italy', 'Z, Spain'])])?.id).toBe('c');
	});
	it('lights countries in the order of the course', () => {
		const cable = made([
			[0, 0],
			[0, 20],
			[0, 40]
		]);
		const marks = countriesAlong(courseOf(cable, [geoToUnit(0, 0)]), [
			['C, Kenya', 0, 40],
			['A, Gabon', 0, 0],
			['B, Uganda', 0, 39]
		]);
		expect(marks.map((m) => m.name)).toEqual(['Gabon', 'Kenya', 'Uganda']);
		expect(marks.map((m) => m.territory)).toEqual([false, false, false]);
		expect(countriesReached(marks, 0)).toBe(1);
		expect(countriesReached(marks, 1)).toBe(3);
	});
	it('reads what the details say, and nothing where they are silent', () => {
		const told = (more: object) => ({ landings: [], ...more });
		expect(standingOf(undefined)).toEqual({});
		expect(standingOf(told({ status: 'in service', region: 'oceania' }))).toEqual({ region: 'oceania' });
		expect(standingOf(told({ status: 'planned', region: 'elsewhere' })).planned?.(3)).toBe(true);
		const parts = standingOf(
			told({
				status: 'in service',
				sections: [
					{ status: 'in service', legs: [0, 1] },
					{ status: 'unknown', legs: [2] }
				]
			})
		);
		expect([0, 1, 2].map((leg) => parts.planned?.(leg))).toEqual([false, false, true]);
	});
});

describe('the longest system', () => {
	const cable = CABLES.find((c) => c.id === '2africa')!;
	const landings = (DETAILS as unknown as Told[])[cable.index]!.landings;
	const whole = wholeOf(cable, { landings });
	const { course, marks } = whole;

	it('has its figures from the research', () => {
		expect(GIVEN.longestSystem.value).toBe(45_000);
		expect(timesEquator(GIVEN.longestSystem.value)).toBeCloseTo(1.123, 3);
		const records = JSON.parse(readFileSync('data/raw/ocean/records.json', 'utf8'));
		expect(GIVEN.countriesReached.value).toBe(records.counts2Africa.landed);
		// The words on screen name three continents.
		const byContinent = Object.entries<number>(records.counts2Africa.landedByContinent);
		expect(byContinent.map(([name]) => name)).toEqual(['Africa', 'Europe', 'Asia']);
		expect(byContinent.reduce((sum, [, n]) => sum + n, 0)).toBe(records.counts2Africa.landed);
	});
	it('is in one piece, with every sketch joined to the rest', () => {
		// All that is bridged is the land of Egypt and what the data leave open.
		GROWTH['2africa']!.sketches.forEach((_, k) => {
			const leg = cable.legs.length + k;
			const start = distanceAt(course, leg, 0);
			const p = new Vector3().fromArray(course.cable.legs[leg]!, 0);
			const others = course.nodes.filter((n) => n.leg !== leg && n.dir.angleTo(p) < 1e-3);
			expect(others.length, `sketch ${k}`).toBeGreaterThan(0);
			expect(start, `sketch ${k}`).toBeLessThan(course.reach);
		});
	});
	it('draws what is not finished as broken', () => {
		expect(cable.legs.map((_, i) => i).filter(whole.planned).length).toBeLessThan(cable.legs.length / 3);
		for (let i = cable.legs.length; i < course.cable.legs.length; i++) expect(whole.planned(i)).toBe(true);
	});
	it('lights every country with a documented landing once, in the order of the cable', () => {
		const records = JSON.parse(readFileSync('data/raw/ocean/records.json', 'utf8'));
		type Row = { country: string; state: string };
		const landed = (records.countries2Africa as Row[]).filter((c) => c.state === 'landed');
		const known = new Set(landed.map((c) => countryOf(c.country)));
		expect(marks.every((m) => m.territory || known.has(m.name))).toBe(true);
		expect(marks.map((m) => m.at)).toEqual(marks.map((m) => m.at).sort((a, b) => a - b));
		expect(marks[0]!.name).toBe('United Kingdom');
		expect(marks.every((m) => m.at >= 0 && m.at <= 1)).toBe(true);
		expect(countriesReached(marks, 1)).toBe(new Set(marks.map((m) => m.name)).size);
		const order = ['Portugal', 'Nigeria', 'South Africa', 'Kenya', 'Kuwait', 'Italy'];
		const at = order.map((name) => marks.find((m) => m.name === name)!.at);
		expect(at).toEqual([...at].sort((a, b) => a - b));
		// The whole list, as soon as the collection of cables has all landings of the core.
		if (landings.length > 30) expect(countriesReached(marks, 1)).toBe(GIVEN.countriesReached.value);
	});
});

describe('state', () => {
	const some = (change: (o: Ocean) => void): Ocean => {
		const o = cloneOcean(CALM);
		change(o);
		return o;
	};
	it('copies without sharing', () => {
		const a = some((o) => (o.globe.line = 0.5));
		const b = copyOcean(a, cloneOcean(CALM));
		b.globe.line = 1;
		b.water.lamp = 1;
		expect(a.globe.line).toBe(0.5);
		expect(CALM.globe.line).toBe(0);
		expect(CALM.water.lamp).toBe(0);
	});
	it('blends every number, also into one of its own ends', () => {
		const a = some((o) => Object.assign(o, { shade: 0.2 }));
		const b = some((o) => {
			o.shade = 1;
			o.globe.wound = 1;
			o.store.filled = 3;
		});
		const out = blendOcean(a, b, 0.25, cloneOcean(CALM));
		expect(out.shade).toBeCloseTo(0.4);
		expect(out.globe.wound).toBeCloseTo(0.25);
		expect(out.store.filled).toBeCloseTo(0.75);
		expect(blendOcean(a, b, 0.25, a)).toEqual(out);
		expect(blendOcean(a, b, 1, cloneOcean(CALM))).toEqual(b);
	});
	it('never lets a pulse fly from one place to another', () => {
		const a = some((o) => Object.assign(o.globe, { pulse: 0.1, glow: 1 }));
		const b = some((o) => Object.assign(o.globe, { pulse: 0.9, glow: 1 }));
		for (let t = 0; t <= 1; t += 0.05) {
			const { pulse } = blendOcean(a, b, t, cloneOcean(CALM)).globe;
			expect([0.1, 0.9]).toContain(pulse);
		}
		expect(blendOcean(a, b, 0.5, cloneOcean(CALM)).globe.glow).toBeCloseTo(0);
		// One that was not to be seen appears where it is wanted.
		const none = blendOcean(CALM, b, 0.3, cloneOcean(CALM)).globe;
		expect(none).toMatchObject({ pulse: 0.9, glow: 0.3 });
	});
	it('changes the system on show only while it cannot be seen', () => {
		const a = some((o) => Object.assign(o.globe, { system: 'x', strength: 1 }));
		const b = some((o) => Object.assign(o.globe, { system: 'y', strength: 1 }));
		expect(blendOcean(a, b, 0.49, cloneOcean(CALM)).globe).toMatchObject({ system: 'x' });
		expect(blendOcean(a, b, 0.5, cloneOcean(CALM)).globe.strength).toBeCloseTo(0);
		expect(blendOcean(a, CALM, 0.9, cloneOcean(CALM)).globe.system).toBe('x');
	});
});

describe('cameras over the globe', () => {
	it('begin with the picture the part before ends with', () => {
		for (const frame of FRAMES) {
			const before = pacificPose(frame);
			const same = views.aboutEarth(before);
			const [a, b] = [cameraPosition(before, new Vector3()), cameraPosition(same, new Vector3())];
			expect(a.distanceTo(b)).toBeLessThan(1);
			expect(same.focus.length()).toBe(0);
			const view = views.pacificView(frame);
			expect(cameraPosition(view, new Vector3()).normalize().angleTo(a.normalize())).toBeLessThan(0.02);
		}
	});
	it('have both ends of the cable in sight beside the text', () => {
		for (const frame of FRAMES) {
			const view = new View();
			Object.assign(view, { width: frame.width, height: frame.height });
			const room = roomBeside(frame);
			view.update(views.pacificView(frame));
			const out = new Vector3();
			for (const end of [TOUCHENG, LOS_ANGELES]) {
				const p = end.clone().multiplyScalar(EARTH_RADIUS);
				expect(view.behindEarth(p.clone().multiplyScalar(1.0005))).toBe(false);
				view.project(p, out);
				expect(out.x / frame.width).toBeGreaterThan(room.left - 0.02);
				expect(out.x / frame.width).toBeLessThan(room.right + 0.02);
				expect(out.y / frame.height).toBeGreaterThan(room.top - 0.02);
				expect(out.y / frame.height).toBeLessThan(room.bottom + 0.02);
			}
		}
	});
	it('move without a jump and never into the ground', () => {
		const line = PACIFIC_LINE;
		const moves: [string, (frame: (typeof FRAMES)[0], k: number) => ReturnType<typeof views.lastView>][] = [
			['Taiwan', views.towardsTaiwan],
			['regions', views.turnView],
			['loops', (f, k) => views.loopsView(f, k, 119)],
			['system', (f, k) => views.systemView(f, k, line)]
		];
		for (const frame of FRAMES)
			for (const [name, move] of moves) {
				let last = cameraPosition(move(frame, 0), new Vector3());
				for (let i = 1; i <= 400; i++) {
					const p = cameraPosition(move(frame, i / 400), new Vector3());
					expect(p.angleTo(last) / DEG, name).toBeLessThan(4);
					expect(p.length() / EARTH_RADIUS, name).toBeGreaterThan(1.1);
					last = p;
				}
			}
	});
	it('continue from the regions to the loops', () => {
		for (const frame of FRAMES) {
			const a = cameraPosition(views.turnView(frame, 1), new Vector3());
			const b = cameraPosition(views.loopsView(frame, 0, 119), new Vector3());
			expect(a.distanceTo(b) / EARTH_RADIUS).toBeLessThan(0.01);
		}
	});
	it('have the open end of the last loop in sight', () => {
		const start = 119.19;
		const { lat, lon } = placeOnLoops(TOTAL_LOOPS.exact - 0.06, start, 0.62);
		for (const frame of FRAMES)
			for (const pose of [views.loopsView(frame, 1, start), views.loopsClose(frame, start)]) {
				const away = cameraPosition(pose, new Vector3()).angleTo(geoToUnit(lat, lon)) / DEG;
				expect(away).toBeLessThan(50);
			}
	});
});
