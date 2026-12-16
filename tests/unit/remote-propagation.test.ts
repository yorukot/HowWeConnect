import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { elevationOf, LOW_ORBIT, SCENE, servedBy, wayOf } from '#lib/remote/orbits.ts';
import { atSpot, HIGH, positionOf, spotOf } from '#lib/remote/places.ts';
import {
	LIGHT,
	race,
	RACE,
	RACE_LEGS,
	type RacerId,
	raceDuration,
	roundsIn,
	roundTrip,
	runner,
	SLOWED,
	verticalRoundTrip
} from '#lib/remote/propagation.ts';

const RACERS: readonly RacerId[] = ['high', 'low'];
const ms = (seconds: number) => seconds * 1000;

describe('the ways of the race', () => {
	it('have the lengths that spherical trigonometry gives', () => {
		// Aircraft at 38.05° N, 148.42° W and 10.668 km, satellite above 0°, 150° W at 35,786 km:
		// cos γ = cos 38.05° · cos 1.58° = 0.787174
		// d = √(6,381.668² + 42,157² − 2 · 6,381.668 · 42,157 · cos γ) = 37,341.5 km
		// Ground station at 39° N, 119° W: cos γ = cos 39° · cos 31° = 0.666144, d = 38,209.6 km
		const [up, down, up2, down2] = RACE.high.legs.map((l) => l.length / 1000);
		expect(up).toBeCloseTo(37341.5, 1);
		expect(down).toBeCloseTo(38209.6, 1);
		expect(up2).toBe(down);
		expect(down2).toBe(up);
		// 2 · (37,341.5 + 38,209.6) km / 299,792.458 km/s = 504.02 ms
		expect(ms(RACE.high.seconds)).toBeCloseTo(504.02, 2);
	});

	it('follow from the elevation of the low satellite as well', () => {
		// From the elevation e alone: d = √((R + h)² − (R + a)² cos² e) − (R + a) sin e
		const slant = (from: number, to: number, elevation: number) => {
			const [a, e] = [6371 + from, (elevation * Math.PI) / 180];
			return Math.sqrt((6371 + to) ** 2 - (a * Math.cos(e)) ** 2) - a * Math.sin(e);
		};
		const [aircraft, satellite, gateway] = wayOf('second', SCENE.race);
		const [up, down] = RACE.low.legs;
		expect(up!.length / 1000).toBeCloseTo(slant(10.668, 480, elevationOf(aircraft!, satellite!)), 3);
		expect(down!.length / 1000).toBeCloseTo(slant(0, 480, elevationOf(gateway!, satellite!)), 3);
	});

	it('are longer than straight up and down, and of the same order', () => {
		// 4 · 35,786 km / c = 477.5 ms, 4 · 480 km / c = 6.40 ms
		expect(ms(verticalRoundTrip(HIGH.up))).toBeCloseTo(477.5, 1);
		expect(ms(verticalRoundTrip(LOW_ORBIT))).toBeCloseTo(6.4, 2);
		// The aircraft is 11 km nearer to the satellite, which is far less than what the slant adds.
		expect(RACE.high.seconds / verticalRoundTrip(HIGH.up)).toBeGreaterThan(1);
		expect(RACE.high.seconds / verticalRoundTrip(HIGH.up)).toBeLessThan(1.1);
		expect(RACE.low.seconds / verticalRoundTrip(LOW_ORBIT)).toBeGreaterThan(1);
		expect(RACE.low.seconds / verticalRoundTrip(LOW_ORBIT)).toBeLessThan(2);
	});

	it('go up, down, up and down between the same three points', () => {
		for (const id of RACERS) {
			const { legs } = RACE[id];
			expect(legs).toHaveLength(RACE_LEGS);
			legs.forEach((l, i) => i && expect(l.from.distanceTo(legs[i - 1]!.to)).toBe(0));
			expect(legs.at(-1)!.to.distanceTo(legs[0]!.from)).toBe(0);
		}
		expect(servedBy('second', SCENE.race)).toHaveLength(1);
		expect(RACE.high.legs[0]!.from.distanceTo(positionOf('first'))).toBe(0);
		expect(RACE.high.legs[0]!.to.distanceTo(atSpot(HIGH))).toBe(0);
	});
});

describe('the race', () => {
	const clocks = Array.from({ length: 2000 }, (_, i) => (i / 1999) * raceDuration() * 1.05);

	it('never has a signal faster than light, and both at the same speed', () => {
		let before = race(0);
		for (const clock of clocks.slice(1)) {
			const now = race(clock);
			const elapsed = now.elapsed - before.elapsed;
			for (const id of RACERS) {
				const [a, b] = [before[id], now[id]];
				// 1e-5 m for rounding: positions are doubles of 4e7 m.
				expect(a.position.distanceTo(b.position)).toBeLessThanOrEqual(LIGHT * elapsed + 1e-5);
				expect(b.travelled).toBeCloseTo(Math.min(LIGHT * now.elapsed, RACE[id].length), 4);
			}
			before = now;
		}
	});

	it('ends in the right order, at the calculated moments', () => {
		const end = (id: RacerId) => clocks.find((c) => race(c)[id].arrived)!;
		expect(end('low')).toBeLessThan(end('high'));
		expect(end('high') / SLOWED).toBeCloseTo(RACE.high.seconds, 2);
		expect(end('low') / SLOWED).toBeCloseTo(RACE.low.seconds, 2);
		// When the near one is back, the far one has not come a tenth of its way to the satellite.
		const { high, low } = race(RACE.low.seconds * SLOWED * 1.0001);
		expect(low.arrived).toBe(true);
		expect(high.leg).toBe(0);
		expect(high.along / RACE.high.legs[0]!.length).toBeLessThan(0.1);
		expect(roundsIn(RACE.low, RACE.high.seconds)).toBe(51);
	});

	it('has both legs and metres right at the turning points', () => {
		for (const id of RACERS)
			for (const { start, length, from, to } of RACE[id].legs) {
				const middle = runner(RACE[id], (start + length / 2) / LIGHT);
				expect(middle.along).toBeCloseTo(length / 2, 4);
				expect(middle.position.distanceTo(from)).toBeCloseTo(middle.position.distanceTo(to), 3);
				const early = runner(RACE[id], (start + length - 1) / LIGHT);
				expect(early.position.distanceTo(to)).toBeCloseTo(1, 3);
				expect(early.arrived).toBe(false);
			}
	});

	it('depends on the clock alone, and one factor slows both', () => {
		const first = JSON.stringify(race(3.21));
		race(0);
		race(100);
		expect(JSON.stringify(race(3.21))).toBe(first);
		for (const slowed of [10, 30, 300]) {
			const now = race(2, slowed);
			expect(now.elapsed).toBeCloseTo(Math.min(2 / slowed, RACE.high.seconds), 12);
		}
		expect(race(-5).elapsed).toBe(0);
		expect(race(-5).high.travelled).toBe(0);
		expect(race(1e6).elapsed).toBe(RACE.high.seconds);
		expect(race(1e6).high.position.distanceTo(positionOf('first'))).toBeLessThan(1e-6);
	});
});

// Written by somebody else, in another language, without a look at this code.
const script = fileURLToPath(new URL('../../scripts/part-06/check_propagation.py', import.meta.url));

describe.skipIf(!existsSync(script))('the independent check', () => {
	interface Checked {
		userSlantKm: number;
		stationSlantKm: number;
		userElevationDeg: number;
		stationElevationDeg: number;
		thereAndBackMs: number;
	}
	type Model = 'sphere' | 'ellipsoid';
	// The places and satellites of the site at the moments that are shown, in the order place,
	// satellite, ground station. What it writes: the name of the model and its numbers, twice.
	const WAYS = {
		first: wayOf('first', 0),
		ship: wayOf('ship', 0),
		race: wayOf('second', SCENE.race),
		'last scene': wayOf('second', SCENE.to),
		house: wayOf('home', 0)
	};
	type Way = keyof typeof WAYS;
	const IDS = Object.keys(WAYS) as Way[];
	const checked = (id: Way): Record<Model, Checked> => {
		const places = WAYS[id].map(spotOf).flatMap(({ lat, lon, up }) => [lat, lon, up / 1000]);
		const text = execFileSync('python3', [script, '--route', ...places.map(String)], { encoding: 'utf8' });
		const [sphere, ellipsoid] = text.split(/^(?:sphere|ellipsoid) /m).slice(1);
		return { sphere: JSON.parse(sphere!) as Checked, ellipsoid: JSON.parse(ellipsoid!) as Checked };
	};
	const ours = (id: Way): Checked => {
		const [user, satellite, station] = WAYS[id];
		const trip = roundTrip(WAYS[id]);
		return {
			userSlantKm: trip.legs[0]!.length / 1000,
			stationSlantKm: trip.legs[1]!.length / 1000,
			thereAndBackMs: ms(trip.seconds),
			userElevationDeg: elevationOf(user!, satellite!),
			stationElevationDeg: elevationOf(station!, satellite!)
		};
	};
	const LENGTHS = ['userSlantKm', 'stationSlantKm', 'thereAndBackMs'] as const;
	const ANGLES = ['userElevationDeg', 'stationElevationDeg'] as const;

	it.each(IDS)('%s: agrees on a sphere', (id) => {
		const [mine, theirs] = [ours(id), checked(id).sphere];
		for (const key of LENGTHS) expect(Math.abs(mine[key] / theirs[key] - 1), key).toBeLessThan(1e-4);
		for (const key of ANGLES) expect(mine[key], key).toBeCloseTo(theirs[key], 2);
	});

	// What it costs that our Earth is a sphere: WGS 84 is the reference.
	it.each(IDS)('%s: differs little on the ellipsoid', (id) => {
		const most = id === 'first' || id === 'ship' ? 0.0003 : 0.003;
		const [mine, theirs] = [ours(id), checked(id).ellipsoid];
		for (const key of LENGTHS) expect(Math.abs(mine[key] / theirs[key] - 1), key).toBeLessThan(most);
		for (const key of ANGLES) expect(Math.abs(mine[key] - theirs[key]), key).toBeLessThan(0.2);
	});
});
