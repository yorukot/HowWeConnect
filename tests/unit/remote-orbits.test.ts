import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { EARTH_RADIUS, ORBITS } from '#lib/physics/facts.ts';
import {
	choose,
	clearance,
	CLEAR,
	CONNECTIONS,
	CONSTELLATION,
	EARTH_SPIN,
	elevationOf,
	handovers,
	inertial,
	intoEarthAxes,
	isRelayed,
	LIMIT,
	LOW_ORBIT,
	type LowPlace,
	MARGIN,
	periodOf,
	satelliteAt,
	SCENE,
	servedBy,
	serviceOver,
	SHELLS,
	shellOf,
	speedOf,
	visible,
	walker,
	wayOf
} from '#lib/remote/orbits.ts';
import { atSpot, HIGH, positionOf, SITES, spotOf } from '#lib/remote/places.ts';
import { DEG } from '#lib/world/math.ts';

const R = EARTH_RADIUS;
const LOW: readonly LowPlace[] = ['second', 'home', 'station'];
const at = (i: number, t: number) => satelliteAt(CONSTELLATION[i]!, t);

describe('circular orbits', () => {
	it('have the periods that Kepler gives', () => {
		// r = 6,851 km: 2π · √(6.851e6³ / 3.986004418e14) = 5,643.4 s = 94.1 min, 7.628 km/s.
		expect(periodOf(R + LOW_ORBIT)).toBeCloseTo(5643.4, 0);
		expect(speedOf(R + LOW_ORBIT)).toBeCloseTo(7627.7, 0);
		// The stationary orbit turns once in a sidereal day of 86,164.1 s. Our radius is 7 km too
		// small, because the height counts from the equator and our sphere is the mean Earth.
		expect(periodOf(6_378_137 + ORBITS.geo) / 86_164.1).toBeCloseTo(1, 5);
		expect(Math.abs(periodOf(R + HIGH.up) / 86_164.1 - 1)).toBeLessThan(3e-4);
		expect((2 * Math.PI) / EARTH_SPIN).toBeCloseTo(86_164.1, 1);
	});

	it('keep height, speed and plane', () => {
		for (const s of [CONSTELLATION[0]!, CONSTELLATION[333]!, CONSTELLATION.at(-1)!]) {
			const normal = s.p.clone().cross(s.q);
			for (const t of [0, 100, 2000, 9000]) {
				const p = inertial(s, t);
				expect(p.length()).toBeCloseTo(s.radius, 3);
				expect(Math.abs(p.dot(normal))).toBeLessThan(0.01);
				expect(inertial(s, t + 1).distanceTo(p)).toBeCloseTo(speedOf(s.radius), 1);
			}
			// The plane is tilted as its shell says, and passed in the direction of the Earth's turning or against it.
			expect(Math.acos(normal.y) / DEG).toBeCloseTo(SHELLS[s.shell].inclination, 6);
			expect(inertial(s, periodOf(s.radius)).distanceTo(inertial(s, 0))).toBeLessThan(0.01);
		}
	});

	it('drift west over the turning Earth', () => {
		// In axes that keep still, a place moves east with the Earth; in ours it stays and the stars move west.
		const star = new Vector3(R, 0, 0);
		const later = spotOf(intoEarthAxes(star, 3600));
		expect(later.lon).toBeCloseTo(-15.041, 2);
		expect(later.lat).toBeCloseTo(0, 9);
		// Once around, a satellite crosses the equator 94.06 min · 0.25068°/min = 23.58° further west.
		const s = CONSTELLATION[0]!;
		const [a, b] = [spotOf(satelliteAt(s, 0)), spotOf(satelliteAt(s, periodOf(s.radius)))];
		expect(a.lon - b.lon).toBeCloseTo(23.58, 1);
		expect(b.lat).toBeCloseTo(a.lat, 6);
	});

	it('never reach beyond the latitude of their inclination', () => {
		for (const s of CONSTELLATION)
			for (const t of [0, 777, 3333]) {
				const most = s.shell === 'inclined' ? 53 : 180 - 97.4;
				expect(Math.abs(spotOf(satelliteAt(s, t)).lat)).toBeLessThanOrEqual(most + 1e-6);
			}
	});
});

describe('the constellation', () => {
	it('is spread evenly: planes around the equator, satellites along each plane', () => {
		for (const id of ['inclined', 'polar'] as const) {
			const shell = SHELLS[id];
			const all = shellOf(id);
			expect(all).toHaveLength(shell.planes * shell.perPlane);
			const angle = (a: Vector3, b: Vector3) => a.angleTo(b) / DEG;
			for (let i = 0; i < all.length; i++) {
				const [s, next] = [all[i]!, all[i + 1]];
				if (!next) continue;
				if (next.plane === s.plane)
					expect(angle(inertial(s, 50), inertial(next, 50))).toBeCloseTo(360 / shell.perPlane, 6);
				else expect(angle(s.p, next.p)).toBeCloseTo(shell.spread / shell.planes, 6);
			}
		}
		CONSTELLATION.forEach((s, i) => expect(s.index).toBe(i));
	});

	it('has a satellite where it was asked to have one', () => {
		for (const id of ['inclined', 'polar'] as const) {
			const { over, north, planes, perPlane, altitude } = SHELLS[id];
			const s = walker(id)[Math.floor(planes / 2) * perPlane]!;
			const here = spotOf(satelliteAt(s, 0));
			expect(here.lat).toBeCloseTo(over.lat, 6);
			expect(here.lon).toBeCloseTo(over.lon, 6);
			expect(here.up).toBeCloseTo(altitude, 3);
			expect(spotOf(satelliteAt(s, 1)).lat > here.lat).toBe(north);
		}
	});

	it('keeps its satellites apart', () => {
		// Looking at moments is not enough: between two looks satellites move by many kilometres. For
		// two circles of one size, u₁ · u₂ = A + B cos 2φ + C sin 2φ, and its largest value is A + √(B² + C²).
		for (const id of ['inclined', 'polar'] as const) {
			const all = shellOf(id);
			let most = -1;
			// The planes differ only by a turn, so all pairs with one satellite of every plane are enough.
			for (const s of all.filter((_, i) => i % SHELLS[id].perPlane === 0))
				for (const o of all) {
					if (o === s) continue;
					const a = o.phase - s.phase;
					const [pp, qq, pq, qp] = [s.p.dot(o.p), s.q.dot(o.q), s.p.dot(o.q), s.q.dot(o.p)];
					const middle = Math.cos(a) * (pp + qq) + Math.sin(a) * (pq - qp);
					most = Math.max(most, (middle + Math.hypot(pp - qq, pq + qp)) / 2);
				}
			expect(all[0]!.radius * Math.sqrt(2 - 2 * most), id).toBeGreaterThan(70_000);
		}
	});
});

describe('what a place sees', () => {
	it('stands where plane trigonometry says', () => {
		// The ship at 38° N, 148° W and the satellite above 0°, 150° W:
		// cos γ = cos 38° · cos 2° = 0.787531, γ = 38.0447°
		// d² = 6,371² + 42,157² − 2 · 6,371 · 42,157 · cos γ, d = 37,346.6 km
		// tan e = (cos γ − 6,371 / 42,157) / sin γ = 1.03266, e = 45.92°
		const [ship, high] = [positionOf('ship'), atSpot(HIGH)];
		expect(ship.distanceTo(high) / 1000).toBeCloseTo(37346.6, 1);
		expect(elevationOf(ship, high)).toBeCloseTo(45.92, 2);
		// Straight above, and on the horizon of a place at the surface.
		expect(elevationOf(new Vector3(R, 0, 0), new Vector3(2 * R, 0, 0))).toBeCloseTo(90, 5);
		expect(elevationOf(new Vector3(R, 0, 0), new Vector3(R, 5e6, 0))).toBeCloseTo(0, 9);
		// On its own meridian it sinks to the horizon at acos(6,371 / 42,157) = 81.3°.
		expect(elevationOf(atSpot({ lat: 81.3, lon: -150, up: 0 }), high)).toBeCloseTo(0, 1);
	});

	it('rules out the high satellite for the station in the ice, and the inclined ones', () => {
		expect(elevationOf(positionOf('station'), atSpot(HIGH))).toBeLessThan(10);
		for (let t = 0; t < 6000; t += 200)
			expect(visible(positionOf('station'), t, LIMIT, shellOf('inclined'))).toEqual([]);
	});

	it('lists the satellites above a limit, the highest first', () => {
		const from = positionOf('home');
		const seen = visible(from, 40);
		expect(seen.length).toBeGreaterThan(1);
		seen.forEach((s, i) => {
			const p = at(s.satellite, 40);
			expect(s.elevation).toBeGreaterThanOrEqual(LIMIT);
			expect(s.distance).toBeCloseTo(p.distanceTo(from), 3);
			if (i) expect(s.elevation).toBeLessThanOrEqual(seen[i - 1]!.elevation);
			// Never nearer than its height, never farther than the 995 km at which it stands at 25°.
			expect(s.distance).toBeGreaterThanOrEqual(LOW_ORBIT - SITES.home.up - 1);
			expect(s.distance).toBeLessThan(995_000);
		});
	});
});

describe('who serves', () => {
	it('stays until it is out of reach or another one is clearly better', () => {
		const rule = { limit: 25, margin: 10 };
		expect(choose([20, 30, 40], -1, rule)).toBe(2);
		expect(choose([20, 10], -1, rule)).toBe(-1);
		expect(choose([35, 44.9], 0, rule)).toBe(0);
		expect(choose([35, 45], 0, rule)).toBe(1);
		expect(choose([24.9, 26], 0, rule)).toBe(1);
		expect(choose([24.9, 24], 0, rule)).toBe(-1);
		// Two that swing around each other do not make the connection swing.
		const swinging = (t: number) => [40 + 4 * Math.sin(t), 40 - 4 * Math.sin(t)];
		expect(serviceOver(swinging, rule, 0, 100)).toHaveLength(1);
		// 60 − t against 20 + t: 10° better at t = 25.
		const [first, second] = serviceOver((t) => [60 - t, 20 + t], rule, 0, 40);
		expect(first!.to).toBeCloseTo(25, 5);
		expect(second).toMatchObject({ by: 1, to: 40 });
	});

	it.each(LOW)('%s: is always above the limit, at both ends', (place) => {
		const { gateway, shell } = CONNECTIONS[place];
		let served = 0;
		for (let t = 0; t <= 1500; t += 2.5) {
			const by = servedBy(place, t);
			if (!by.length) continue;
			served++;
			const [up, down] = [at(by[0]!, t), at(by.at(-1)!, t)];
			expect(elevationOf(positionOf(place, t), up), `${t}`).toBeGreaterThanOrEqual(LIMIT - 1e-3);
			expect(elevationOf(positionOf(gateway), down), `${t}`).toBeGreaterThanOrEqual(LIMIT - 1e-3);
			for (const i of by) expect(CONSTELLATION[i]!.shell).toBe(shell);
			if (!isRelayed(place)) expect(by).toHaveLength(1);
			else if (by.length > 1) expect(clearance(up, down)).toBeGreaterThanOrEqual(CLEAR);
		}
		expect(served).toBeGreaterThan(0);
	});

	it('is the same whatever was asked before', () => {
		const first = LOW.map((p) => [900, 10, 431.5, 77].map((t) => servedBy(p, t)));
		const again = LOW.map((p) => [77, 431.5, 10, 900].map((t) => servedBy(p, t)).reverse());
		expect(again).toEqual(first);
		expect(handovers('second', 0, 400)).toEqual(handovers('second', 0, 400));
	});

	it('changes only for a satellite that is clearly better, or because one is lost', () => {
		for (const place of LOW)
			for (const { at: t, last, next } of handovers(place, 0, 1200)) {
				if (last < 0 || next < 0) continue;
				const [here, ground] = [positionOf(place, t), positionOf(CONNECTIONS[place].gateway)];
				// As good as at the end that sees it lower; with a relay, the place alone counts.
				const worth = (i: number) =>
					Math.min(elevationOf(here, at(i, t)), isRelayed(place) ? 90 : elevationOf(ground, at(i, t)));
				const [old, fresh] = [worth(last), worth(next)];
				expect(old < LIMIT + 1e-3 || fresh - old >= MARGIN - 1e-3, `${place} at ${t}`).toBe(true);
			}
	});
});

describe('the scene of the last step', () => {
	const changes = handovers('second', SCENE.from, SCENE.to);

	it('has one handover, some seconds after it begins and some before it ends', () => {
		expect(changes).toHaveLength(1);
		const played = (changes[0]!.at - SCENE.from) / SCENE.lapse;
		expect(played).toBeGreaterThan(5);
		expect((SCENE.to - SCENE.from) / SCENE.lapse - played).toBeGreaterThan(5);
	});

	it('hands over between two good satellites', () => {
		const { at: t, last, next } = changes[0]!;
		const [here, ground] = [positionOf('second', t), positionOf('gateway-low')];
		for (const i of [last, next])
			for (const end of [here, ground]) expect(elevationOf(end, at(i, t))).toBeGreaterThan(30);
		// The one sinks for the aircraft, the other rises for the ground station.
		expect(elevationOf(here, at(last, t + 20))).toBeLessThan(elevationOf(here, at(last, t)));
		expect(elevationOf(ground, at(next, t + 20))).toBeGreaterThan(elevationOf(ground, at(next, t)));
	});

	it('keeps the new satellite high until the scene ends', () => {
		const { at: t, next } = changes[0]!;
		for (let u = t; u <= SCENE.to; u += 1) {
			expect(servedBy('second', u + 1e-6)).toEqual([next]);
			expect(elevationOf(positionOf('second', u), at(next, u))).toBeGreaterThanOrEqual(30);
			expect(elevationOf(positionOf('gateway-low'), at(next, u))).toBeGreaterThan(LIMIT);
		}
	});

	it('keeps the house and the station connected as long', () => {
		for (const place of ['home', 'station'] as const)
			for (let t = 0; t <= SCENE.to; t += 1)
				expect(servedBy(place, t).length, `${place} ${t}`).toBeGreaterThan(0);
		// Long enough to look at the station without a change.
		expect(handovers('station', 0, 300)[0]!.at).toBeGreaterThan(60);
	});

	it('moves everything without a jump', () => {
		for (const place of LOW) {
			let before = wayOf(place, 0);
			for (let t = 0.1; t < SCENE.to; t += 0.1) {
				const way = wayOf(place, t);
				const same = servedBy(place, t).join() === servedBy(place, t - 0.1).join();
				if (same) way.forEach((p, i) => expect(p.distanceTo(before[i]!)).toBeLessThan(0.1 * 8100));
				before = way;
			}
		}
	});
});
