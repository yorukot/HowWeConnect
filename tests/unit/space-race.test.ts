import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { GIVEN, SPEED_OF_LIGHT_KM_S } from '#lib/ocean/given.ts';
import { PACIFIC_LINE } from '#lib/ocean/pacific.ts';
import { EARTH_RADIUS } from '#lib/physics/facts.ts';
import { LIGHT as LIGHT_OF_PART_06 } from '#lib/remote/propagation.ts';
import { TEACHING } from '#lib/space/constellation.ts';
import { orbitOf, periodOf, positionsAt } from '#lib/space/orbit.ts';
import { arrivalOf, type Paths, raceAt, raceDuration, resultOf, signalAt, SLOWED } from '#lib/space/race.ts';
import {
	breakEven,
	DEPARTURE,
	fiberBetween,
	greatCircle,
	GROUP_INDEX,
	idealFiber,
	LICENSED,
	LIGHT,
	LIMITS,
	LOS_ANGELES,
	type Network,
	networkOf,
	onGround,
	overTime,
	pacificCable,
	type Path,
	type Place,
	PLACES,
	plannedLength,
	SEA,
	SPEED,
	TAIPEI,
	throughSpace
} from '#lib/space/route.ts';
import { clearanceOf, elevationOf } from '#lib/space/visibility.ts';

/** What scripts/part-07/calculate_propagation.py finds without sharing any code with this. */
const { facts, results } = JSON.parse(
	readFileSync(new URL('../../data/raw/space/propagation.json', import.meta.url), 'utf8')
);
interface PairResult {
	shortestFiberMs: number;
	plannedFiberMs: number;
	space: { medianMs: number; mostMs: number } | null;
}
const fact = (id: string) => facts.find((f: { id: string }) => f.id === id).value;

const ms = (seconds: number) => seconds * 1000;
const km = (metres: number) => metres / 1000;
const city = (name: string): Place => PLACES.find((p) => p.city === name)!;

const shell = networkOf(LICENSED);
const period = periodOf(EARTH_RADIUS + LICENSED.altitude);
const spaceAt = (t: number, network = shell) => throughSpace(network, TAIPEI, LOS_ANGELES, t).path!;
const space = spaceAt(DEPARTURE);
const glass = pacificCable();
const paths: Paths = { glass, space };

describe('light', () => {
	it('has one speed in empty space everywhere on this site', () => {
		expect(LIGHT).toBe(fact('speed-of-light'));
		expect(LIGHT).toBe(LIGHT_OF_PART_06);
		expect(SPEED_OF_LIGHT_KM_S * 1000).toBeCloseTo(LIGHT, 6);
	});

	it('goes through glass at the speed that the group index gives', () => {
		expect(GROUP_INDEX).toBe(fact('group-index'));
		expect(km(SPEED.glass)).toBeCloseTo(204_636.49, 2);
		// The round figure of Part 05 is the same number to one digit, and 2.3 % lower.
		expect(Number(km(SPEED.glass).toPrecision(1))).toBe(GIVEN.fiberSpeed.value);
		expect(km(SPEED.glass) / GIVEN.fiberSpeed.value).toBeCloseTo(1.023, 3);
	});
});

describe('the way through glass', () => {
	it('begins and ends in the two cities and has no gaps', () => {
		expect(glass.segments.map((s) => s.kind)).toEqual(['land', 'sea', 'land']);
		expect(glass.segments[0]!.from.distanceTo(onGround(TAIPEI))).toBeLessThan(1);
		expect(glass.segments.at(-1)!.to.distanceTo(onGround(LOS_ANGELES))).toBeLessThan(1);
		for (const [i, s] of glass.segments.entries()) {
			expect(s.point(0).distanceTo(s.from)).toBeLessThan(1);
			expect(s.point(1).distanceTo(s.to)).toBeLessThan(1);
			if (i) expect(s.from.distanceTo(glass.segments[i - 1]!.to)).toBeLessThan(1);
		}
	});

	it('has the example length of Part 05, between the two limits for the real cable', () => {
		expect(km(SEA.example)).toBe(GIVEN.exampleFiber.value);
		expect(km(SEA.least)).toBe(results.cable.least.seaKm);
		expect(km(SEA.most)).toBe(fact('trunk') + fact('branch'));
		// No cable is shorter than the shortest line between the cities.
		expect(pacificCable(SEA.least).length).toBeGreaterThan(
			greatCircle(onGround(TAIPEI), onGround(LOS_ANGELES))
		);
	});

	it('takes as long as the script finds', () => {
		for (const name of ['least', 'example', 'most'] as const) {
			const path = pacificCable(SEA[name]);
			expect(km(path.length)).toBeCloseTo(results.cable[name].km, 2);
			expect(ms(path.delay)).toBeCloseTo(results.cable[name].ms, 3);
		}
		expect(ms(glass.delay)).toBeCloseTo(59.04, 2);
	});

	it('is not as long as the line that is drawn', () => {
		const drawn = km(PACIFIC_LINE.length * EARTH_RADIUS);
		expect(Math.abs(drawn - km(SEA.example))).toBeGreaterThan(50);
		expect(glass.segments[1]!.length).toBe(SEA.example);
	});
});

describe('the satellites', () => {
	it('are the licensed shell', () => {
		expect([LICENSED.altitude / 1000, LICENSED.inclination, LICENSED.planes, LICENSED.perPlane]).toEqual([
			fact('shell-altitude'),
			fact('shell-inclination'),
			fact('shell-planes'),
			fact('shell-per-plane')
		]);
		expect(LICENSED.step).toBe(fact('shell-step'));
		expect(shell.count).toBe(1584);
		expect(LIMITS).toEqual({ elevation: fact('lowest-elevation'), clear: 1000 * fact('clearance') });
	});

	it('have four links each, and every link has two ends', () => {
		for (const pattern of [LICENSED, { ...LICENSED, step: 39 }, { ...LICENSED, step: 0 }, TEACHING]) {
			const { neighbours, count } = networkOf(pattern);
			for (let i = 0; i < count; i++) {
				expect(new Set(neighbours[i]).size).toBe(4);
				for (const j of neighbours[i]!) expect(neighbours[j]).toContain(i);
			}
		}
	});

	it('are linked to the nearest one in the plane beside them', () => {
		const p = new Float64Array(3 * shell.count);
		shell.positions(1234, p);
		const at = (i: number) => new Vector3().fromArray(p, 3 * i);
		for (const i of [0, 21, 500, 1583]) {
			// Compared along the orbit: at the equator, where neighbours are farthest apart, or near it.
			const plane = Math.floor(i / 22);
			const beside = (plane + 1) % 72;
			const linked = shell.neighbours[i]!.filter((j) => Math.floor(j / 22) === beside);
			expect(linked).toHaveLength(1);
			const far = Array.from({ length: 22 }, (_, k) => at(i).distanceTo(at(beside * 22 + k)));
			expect(at(i).distanceTo(at(linked[0]!))).toBeLessThan(Math.min(...far) + 250_000);
		}
	});

	it('are not asked for if the planes do not close', () => {
		expect(() => networkOf({ ...LICENSED, spread: 180 })).toThrow(RangeError);
	});
});

describe('the way through space', () => {
	const moments = [0, 700, 1400, 2100, DEPARTURE, 4200, 4900, 5600];

	it('is possible at every moment: high enough above both ends, clear of the Earth, along links', () => {
		for (const t of moments) {
			const { segments, satellites } = spaceAt(t);
			const [up, down] = [segments[0]!, segments.at(-1)!];
			expect([up.kind, down.kind]).toEqual(['up', 'down']);
			expect(elevationOf(up.from, up.to)).toBeGreaterThanOrEqual(LIMITS.elevation - 1e-9);
			expect(elevationOf(down.to, down.from)).toBeGreaterThanOrEqual(LIMITS.elevation - 1e-9);
			const links = segments.slice(1, -1);
			expect(links).toHaveLength(satellites.length - 1);
			links.forEach((s, i) => {
				expect(s.kind).toBe('between');
				expect(s.satellites).toEqual([satellites[i], satellites[i + 1]]);
				expect(shell.neighbours[satellites[i]!]).toContain(satellites[i + 1]);
				expect(clearanceOf(s.from, s.to)).toBeGreaterThanOrEqual(LIMITS.clear);
				for (const end of [s.from, s.to])
					expect(end.length()).toBeCloseTo(EARTH_RADIUS + LICENSED.altitude, 2);
			});
		}
	});

	it('begins and ends where the way through glass does', () => {
		expect(space.segments[0]!.from.equals(glass.segments[0]!.from)).toBe(true);
		expect(space.segments.at(-1)!.to.equals(glass.segments.at(-1)!.to)).toBe(true);
	});

	it('is the sum of straight lines, not of arcs', () => {
		const straight = space.segments.reduce((sum, s) => sum + s.from.distanceTo(s.to), 0);
		expect(space.length).toBeCloseTo(straight, 3);
		expect(space.delay).toBeCloseTo(straight / LIGHT, 12);
		// It cannot be shorter than the shortest line around the Earth.
		expect(space.length).toBeGreaterThan(greatCircle(onGround(TAIPEI), onGround(LOS_ANGELES)));
	});

	it('is the quickest one: the same as a search that tries every link again and again', () => {
		const p = new Float64Array(3 * shell.count);
		shell.positions(DEPARTURE, p);
		const at = Array.from({ length: shell.count }, (_, i) => new Vector3().fromArray(p, 3 * i));
		const [a, b] = [onGround(TAIPEI), onGround(LOS_ANGELES)];
		const reach = (g: Vector3) => at.map((s) => (elevationOf(g, s) >= 25 ? g.distanceTo(s) : Infinity));
		const [far, down] = [reach(a), reach(b)];
		for (let changed = true; changed;) {
			changed = false;
			for (let i = 0; i < at.length; i++)
				for (const j of shell.neighbours[i]!) {
					const d = far[i]! + at[i]!.distanceTo(at[j]!);
					if (d < far[j]! - 1e-6) [far[j], changed] = [d, true];
				}
		}
		expect(Math.min(...far.map((d, i) => d + down[i]!))).toBeCloseTo(space.length, 2);
	});

	it('takes as long as the script finds, at the middle moment and over a whole orbit', () => {
		expect(DEPARTURE).toBe(results.typicalMoment.t);
		expect(km(space.length)).toBeCloseTo(results.typicalMoment.km, 2);
		expect(ms(space.delay)).toBeCloseTo(results.typicalMoment.ms, 3);
		expect(space.satellites).toHaveLength(results.typicalMoment.satellites);

		const spread = overTime(shell, TAIPEI, LOS_ANGELES, { duration: period, step: 20 })!;
		expect(ms(spread.least)).toBeCloseTo(results.space.leastMs, 3);
		expect(ms(spread.median)).toBeCloseTo(results.space.medianMs, 3);
		expect(ms(spread.most)).toBeCloseTo(results.space.mostMs, 3);
		expect(spread.reach).toBe(1);
		expect(spread.typical).toBe(DEPARTURE);
	});

	it('changes with the height of the satellites as the script finds', () => {
		for (const h of ['340', '1200'] as const) {
			const pattern = { ...LICENSED, altitude: 1000 * Number(h) };
			const spread = overTime(networkOf(pattern), TAIPEI, LOS_ANGELES, {
				duration: periodOf(EARTH_RADIUS + pattern.altitude),
				step: 20
			})!;
			expect(ms(spread.median)).toBeCloseTo(results.altitudes[h].medianMs, 3);
			expect(ms(spread.most)).toBeCloseTo(results.altitudes[h].mostMs, 3);
			expect(spread.reach).toBeCloseTo(results.altitudes[h].reach, 4);
		}
	});

	it('hardly differs over the constellation that explains coverage', () => {
		const spread = overTime(networkOf(TEACHING), TAIPEI, LOS_ANGELES, {
			duration: periodOf(EARTH_RADIUS + TEACHING.altitude),
			step: 20
		})!;
		expect(ms(spread.least)).toBeCloseTo(results.teaching.leastMs, 3);
		expect(ms(spread.median)).toBeCloseTo(results.teaching.medianMs, 3);
		expect(ms(spread.most)).toBeCloseTo(results.teaching.mostMs, 3);
	});

	it('depends on nothing but its arguments', () => {
		const again = spaceAt(DEPARTURE);
		spaceAt(17);
		expect(spaceAt(DEPARTURE).satellites).toEqual(again.satellites);
		expect(again.delay).toBe(space.delay);
	});

	it('says why there is none', () => {
		// 64° N is beyond the reach of satellites that turn back at 53°.
		expect(throughSpace(shell, TAIPEI, city('Reykjavík'), 0)).toEqual({ path: null, missing: 'end' });
		expect(throughSpace(shell, city('Reykjavík'), TAIPEI, 0)).toEqual({ path: null, missing: 'start' });
		const alone: Network = { ...shell, neighbours: shell.neighbours.map(() => []) };
		expect(throughSpace(alone, TAIPEI, LOS_ANGELES, 0)).toEqual({ path: null, missing: 'between' });
		expect(overTime(shell, TAIPEI, city('Reykjavík'), { duration: 60, step: 20 })).toBeNull();
	});

	it('can go over a single satellite', () => {
		const { path } = throughSpace(shell, city('London'), city('Paris'), 0);
		expect(path!.segments.map((s) => s.kind)).toEqual(['up', 'down']);
		expect(path!.satellites).toHaveLength(1);
	});
});

describe('against the simulator of other authors', () => {
	it('finds their least and greatest delay between Paris and Luanda within 2 ms', () => {
		// Hypatia: the same shell, every second plane half a place ahead, links between equal numbers.
		const list = Array.from({ length: 1584 }, (_, i) =>
			orbitOf({
				altitude: 550_000,
				inclination: 53,
				node: 5 * Math.floor(i / 22) - 99.96779,
				phase: ((i % 22) + (Math.floor(i / 22) % 2) / 2) * (360 / 22)
			})
		);
		const index = (p: number, k: number) => ((p + 72) % 72) * 22 + ((k + 22) % 22);
		const network: Network = {
			count: list.length,
			positions: (t, out) => positionsAt(list, t, out),
			neighbours: list.map((_, i) => {
				const [p, k] = [Math.floor(i / 22), i % 22];
				return [index(p, k + 1), index(p, k - 1), index(p + 1, k), index(p - 1, k)];
			})
		};
		const [paris, luanda] = [
			{ city: 'Paris', lat: 48.8566, lon: 2.3522 },
			{ city: 'Luanda', lat: -8.8383, lon: 13.2344 }
		];
		const limits = { elevation: 26.17, clear: 80_000 };
		const { least, most } = overTime(network, paris, luanda, { duration: 200, step: 2 }, limits)!;
		expect(Math.abs(2 * ms(least) - fact('hypatia-rtt-least'))).toBeLessThan(2);
		expect(Math.abs(2 * ms(most) - fact('hypatia-rtt-most'))).toBeLessThan(2);
	});
});

describe('the race', () => {
	const sample = (path: Path, n: number) =>
		Array.from({ length: n + 1 }, (_, i) => signalAt(path, (path.delay * i) / n));

	it('starts for both at the same place and moment', () => {
		const start = raceAt(paths, 0);
		expect(start.glass.position.distanceTo(start.space.position)).toBeLessThan(1);
		expect([start.glass.travelled, start.space.travelled]).toEqual([0, 0]);
		expect(raceAt(paths, -5)).toEqual(start);
	});

	it('moves each signal at the speed of its medium, whatever the segment', () => {
		for (const path of [glass, space]) {
			const speed = path === glass ? SPEED.glass : SPEED.vacuum;
			for (const s of sample(path, 200)) expect(s.travelled).toBeCloseTo(speed * s.seconds, 2);
		}
	});

	it('puts a signal where the delay of the segments behind it says', () => {
		for (const path of [glass, space])
			for (const s of sample(path, 97)) {
				const segment = path.segments[s.segment]!;
				expect(segment.start + s.share * segment.delay).toBeCloseTo(s.seconds, 12);
				expect(s.position.distanceTo(segment.point(s.share))).toBeLessThan(1e-6);
			}
	});

	it('moves the space signal by true lengths, and the glass signal evenly along its line', () => {
		const step = space.delay / 2000;
		const a = signalAt(space, 0.02);
		const b = signalAt(space, 0.02 + step);
		if (a.segment === b.segment) expect(a.position.distanceTo(b.position)).toBeCloseTo(LIGHT * step, 0);
		const { start, delay } = glass.segments[1]!;
		const middle = signalAt(glass, start + delay / 2).position;
		expect(middle.distanceTo(PACIFIC_LINE.point(0.5).multiplyScalar(EARTH_RADIUS))).toBeLessThan(1);
	});

	it('has no jumps', () => {
		for (const path of [glass, space]) {
			const all = sample(path, 3000);
			const longest = (1.35 * path.length) / 3000;
			for (let i = 1; i < all.length; i++)
				expect(all[i]!.position.distanceTo(all[i - 1]!.position)).toBeLessThan(longest);
		}
	});

	it('runs on one clock with one slow motion', () => {
		for (const slowed of [50, SLOWED, 1000])
			for (const clock of [0.4, 3, 7.7]) {
				const race = raceAt(paths, clock, slowed);
				expect(race.elapsed).toBeCloseTo(Math.min(glass.delay, clock / slowed), 12);
				expect(race.space.seconds).toBeCloseTo(Math.min(space.delay, race.elapsed), 12);
				expect(race.glass.seconds).toBeCloseTo(race.elapsed, 12);
			}
	});

	it('lets the second go on after the first has arrived', () => {
		const first = arrivalOf(space);
		const race = raceAt(paths, first + 0.01);
		expect(race.space.arrived).toBe(true);
		expect(race.space.position.distanceTo(onGround(LOS_ANGELES))).toBeLessThan(1);
		expect(race.glass.arrived).toBe(false);
		const end = raceAt(paths, raceDuration(paths) + 1);
		expect(end.glass.arrived && end.space.arrived).toBe(true);
		expect(end.glass.position.distanceTo(end.space.position)).toBeLessThan(1);
		expect(end.elapsed).toBe(Math.max(glass.delay, space.delay));
	});

	it('is decided by lengths and speeds alone', () => {
		const result = resultOf(paths);
		expect(result.first).toBe('space');
		expect(result.longer).toBeGreaterThan(0);
		expect(ms(result.difference)).toBeCloseTo(results.typicalMoment.differenceMs, 3);
		expect(ms(result.sparePerSatellite)).toBeCloseTo(results.typicalMoment.sparePerSatelliteMs, 3);

		// The same functions find glass quicker where it is.
		const near = [city('London'), city('Paris')] as const;
		const short = resultOf({
			glass: idealFiber(...near),
			space: throughSpace(shell, ...near, 0).path!
		});
		expect(short.first).toBe('glass');
		expect(short.sparePerSatellite).toBe(0);
		expect(resultOf({ glass, space: glass }).first).toBeNull();
	});

	it('gives space the lead at every moment, even against the shortest cable that could exist', () => {
		expect(results.space.mostMs).toBeLessThan(results.cable.least.ms);
		expect(results.space.mostMs).toBeLessThan(results.greatCircleInGlassMs);
		// And the way through space is the longer one against the example at every moment.
		expect(results.space.leastKm).toBeGreaterThan(results.cable.example.km);
	});

	it('gives the numbers that stand on the screen', () => {
		expect(Math.round(ms(glass.delay))).toBe(59);
		expect(Math.round(ms(space.delay))).toBe(42);
		expect(Math.round(ms(resultOf(paths).difference))).toBe(17);
		expect(Math.round(km(glass.length) / 100) * 100).toBe(12_100);
		expect(Math.round(km(space.length) / 100) * 100).toBe(12_600);
	});
});

describe('the laboratory', () => {
	it('plans fibers after the rule of the ITU', () => {
		expect(plannedLength(400e3)).toBe(600e3);
		expect(plannedLength(1_100e3)).toBe(1_500e3);
		expect(plannedLength(2_000e3)).toBe(2_500e3);
	});

	it('marks a fiber that is installed nowhere', () => {
		const pair = [city('London'), city('New York')] as const;
		for (const path of [idealFiber(...pair), idealFiber(...pair, 'shortest'), fiberBetween(...pair)])
			expect(path.segments.map((s) => s.kind)).toEqual(['ideal']);
		expect(idealFiber(...pair, 'shortest').length).toBeCloseTo(
			greatCircle(...(pair.map(onGround) as [Vector3, Vector3])),
			3
		);
	});

	it('agrees with the story between Taipei and Los Angeles, both ways', () => {
		expect(fiberBetween(TAIPEI, LOS_ANGELES).delay).toBe(glass.delay);
		const back = fiberBetween(LOS_ANGELES, TAIPEI);
		expect(back.delay).toBeCloseTo(glass.delay, 12);
		expect(signalAt(back, 0).position.distanceTo(onGround(LOS_ANGELES))).toBeLessThan(1);
		expect(signalAt(back, 1).position.distanceTo(onGround(TAIPEI))).toBeLessThan(1);
	});

	it('finds what the script finds for other places', () => {
		for (const [name, found] of Object.entries<PairResult>(results.pairs)) {
			const [a, b] = name.split(' - ').map(city) as [Place, Place];
			expect(ms(idealFiber(a, b, 'shortest').delay)).toBeCloseTo(found.shortestFiberMs, 3);
			expect(ms(idealFiber(a, b).delay)).toBeCloseTo(found.plannedFiberMs, 3);
			const spread = overTime(shell, a, b, { duration: period, step: 30 });
			const expected = found.space;
			if (!expected) expect(spread).toBeNull();
			else {
				expect(ms(spread!.median)).toBeCloseTo(expected.medianMs, 3);
				expect(ms(spread!.most)).toBeCloseTo(expected.mostMs, 3);
			}
		}
	});

	it('knows the distance below which glass always wins', () => {
		for (const h of ['340', '480', '550', '1150'] as const) {
			expect(km(breakEven(1000 * Number(h)))).toBeCloseTo(results.breakEvenKm[h][0], 1);
			expect(km(breakEven(1000 * Number(h), 1.5))).toBeCloseTo(results.breakEvenKm[h][1], 1);
		}
		// No pair of cities closer than that has a quicker way through space at any of these moments.
		const limit = breakEven(LICENSED.altitude);
		for (const [i, a] of PLACES.entries())
			for (const b of PLACES.slice(i + 1)) {
				if (greatCircle(onGround(a), onGround(b)) > limit) continue;
				for (const t of [0, 2000, 4000]) {
					const { path } = throughSpace(shell, a, b, t);
					if (path) expect(path.delay).toBeGreaterThan(idealFiber(a, b, 'shortest').delay);
				}
			}
	});
});
