import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import mechanics from '../../data/raw/space/mechanics.json';
import { EARTH_RADIUS } from '#lib/physics/facts.ts';
import { clearance, satelliteAt, walker } from '#lib/remote/orbits.ts';
import {
	capacityOf,
	deliveredTo,
	DEMO,
	demandOf,
	enoughFor,
	gainOf,
	MOST,
	ONE,
	shareOf,
	WANTED
} from '#lib/space/capacity.ts';
import {
	BAND,
	build,
	FOOTPRINT,
	PLACE,
	PLACE_AT,
	POLAR,
	SATELLITES,
	STAGES,
	TEACHING,
	type TeachingSatellite
} from '#lib/space/constellation.ts';
import {
	bandShare,
	capShare,
	circlesGlsl,
	CoverageMask,
	MASK_GLSL,
	nearest,
	writeCircle
} from '#lib/space/coverage.ts';
import {
	cameraTurn,
	comeToRest,
	earthTurn,
	fixedness,
	intoEarthAxes,
	intoInertialAxes,
	SIDEREAL_DAY,
	siderealAngle,
	skyTurn,
	turnPoint,
	turnQuaternion
} from '#lib/space/frames.ts';
import {
	EARTH_SPIN,
	elementsOver,
	EQUATOR_RADIUS,
	GEO_ALTITUDE,
	GEO_RADIUS,
	groundVelocityAt,
	inertialAt,
	orbitOf,
	periodOf,
	positionAt,
	positionsAt,
	speedOf,
	synchronous,
	velocityAt
} from '#lib/space/orbit.ts';
import {
	clearanceOf,
	elevationAt,
	elevationOf,
	footprintAngle,
	handovers,
	inView,
	longestLink,
	passDuration,
	seesEachOther,
	serving,
	shareOfTime,
	slantRange,
	streetAngle
} from '#lib/space/visibility.ts';
import { DEG, geoToUnit } from '#lib/world/math.ts';

const R = EARTH_RADIUS;
const v = () => new Vector3();
const geoOf = (p: Vector3) => ({
	lat: Math.asin(p.y / p.length()) / DEG,
	lon: Math.atan2(-p.z, p.x) / DEG
});
/** Repeatable numbers between 0 and 1. */
function dice(seed = 7) {
	let s = seed;
	return () => (s = (s * 16_807) % 2_147_483_647) / 2_147_483_647;
}

/** Satellites of the stage `band`. */
const BELT = STAGES.find((s) => s.id === 'band')!.count;

/**
 * Looks for a place and a moment without a satellite in view, without trusting a grid: pieces of the
 * belt and of time are divided until each lies as a whole within the area of some satellite, or a gap
 * is found. Time is counted in degrees that the satellites move on. Null means that there is no gap.
 */
function gap(list: readonly TeachingSatellite[], [south, north]: readonly [number, number], turn: number) {
	const { radius, rate } = list[0]!;
	const reach = footprintAngle(radius - R, 25) / DEG;
	const least = Math.cos(reach * DEG);
	const [rows, columns, moments] = [Math.ceil((north - south) / 2), 180, Math.ceil(turn)];
	// Half the size of the first pieces in degrees: latitude, longitude, movement of the satellites.
	const [high, wide, long] = [(north - south) / rows / 2, 180 / columns, turn / moments / 2];
	const p = v();
	const check = (t: number, size: number, pieces: Float64Array): number[] | null => {
		const at = Float64Array.from(
			list.flatMap((s) =>
				inertialAt(s, (t * DEG) / rate, p)
					.divideScalar(radius)
					.toArray()
			)
		);
		const open: number[] = [];
		for (let k = 0; k < pieces.length; k += 2) {
			const [lat, lon] = [pieces[k]!, pieces[k + 1]!];
			geoToUnit(lat, lon, p);
			const { x, y, z } = p;
			let best = -1;
			for (let i = 0; i < at.length; i += 3) {
				const near = at[i]! * x + at[i + 1]! * y + at[i + 2]! * z;
				if (near > best) best = near;
			}
			if (best < least) return [lat, lon, t];
			// Nothing in this piece is farther from its middle, and no satellite moves farther, than this.
			const flat = Math.cos(Math.max(0, Math.abs(lat) - high * size) * DEG);
			const within = 1.001 * Math.hypot(high * size, wide * size * flat) + long * size;
			if (Math.acos(Math.min(1, best)) / DEG + within <= reach) continue;
			for (const a of [-0.5, 0.5])
				for (const b of [-0.5, 0.5]) open.push(lat + a * high * size, lon + b * wide * size);
		}
		if (!open.length) return null;
		const next = Float64Array.from(open);
		return check(t - 0.5 * long * size, size / 2, next) ?? check(t + 0.5 * long * size, size / 2, next);
	};
	const first: number[] = [];
	for (let i = 0; i < rows; i++)
		for (let j = 0; j < columns; j++) first.push(south + (2 * i + 1) * high, (2 * j + 1) * wide);
	for (let k = 0; k < moments; k++) {
		const found = check((2 * k + 1) * long, 1, Float64Array.from(first));
		if (found) return found;
	}
	return null;
}

describe('circular orbits', () => {
	it('follow v = √(μ/r) and T = 2π√(r³/μ) at the published heights', () => {
		// Worked out by hand from μ = 398,600.4418 km³/s², radii from the middle of the Earth in km.
		for (const [radius, minutes, speed] of [
			[6_795.2, 92.91, 7.659], // the space station on 2026-12-16
			[6_840.8, 93.85, 7.633], // the largest shell of Starlink
			[7_575.9, 109.37, 7.254], // OneWeb
			[26_560.4, 717.98, 3.874] // GPS
		] as const) {
			expect(periodOf(radius * 1000) / 60).toBeCloseTo(minutes, 1);
			expect(speedOf(radius * 1000) / 1000).toBeCloseTo(speed, 2);
		}
	});

	it('move at that speed, in their plane, at their height', () => {
		const o = orbitOf({ altitude: 480_000, inclination: 53, node: 40, phase: 10 });
		const normal = o.p.clone().cross(o.q);
		expect(Math.acos(normal.y) / DEG).toBeCloseTo(53, 9);
		for (const t of [-5000, 0, 1234, 90_000]) {
			const p = inertialAt(o, t, v());
			expect(p.length()).toBeCloseTo(o.radius, 3);
			expect(Math.abs(p.dot(normal))).toBeLessThan(1e-2);
			const w = velocityAt(o, t, v());
			expect(w.length()).toBeCloseTo(speedOf(o.radius), 6);
			const step = inertialAt(o, t + 0.5, v()).sub(inertialAt(o, t - 0.5, v()));
			expect(step.distanceTo(w)).toBeLessThan(0.01);
			// Over the ground it is another speed, because the ground moves as well.
			const g = groundVelocityAt(o, t, v());
			const moved = positionAt(o, t + 0.5, v()).sub(positionAt(o, t - 0.5, v()));
			expect(moved.distanceTo(g)).toBeLessThan(0.01);
		}
	});

	it('agree with the orbits of Part 06 and with the list in a typed array', () => {
		const shell = {
			altitude: 480_000,
			inclination: 53,
			planes: 6,
			perPlane: 5,
			step: 2,
			spread: 360,
			over: PLACE,
			north: true
		} as const;
		const theirs = walker('inclined', shell);
		const at = elementsOver(PLACE, shell.altitude, shell.inclination, true);
		const ours = build({ ...TEACHING, ...at, planes: 6, perPlane: 5, step: 2 });
		expect(ours).toHaveLength(theirs.length);
		const list = new Float64Array(3 * ours.length);
		for (const t of [0, 777, 43_210]) {
			positionsAt(ours, t, list);
			for (const s of ours) {
				const p = positionAt(s, t, v());
				expect(p.distanceTo(v().fromArray(list, 3 * s.index))).toBeLessThan(1e-6);
				expect(Math.min(...theirs.map((o) => satelliteAt(o, t).distanceTo(p)))).toBeLessThan(1e-2);
			}
		}
	});

	it('stand above the place that was asked for at time 0', () => {
		for (const north of [true, false]) {
			const o = orbitOf(elementsOver(PLACE, 480_000, 53, north));
			const g = geoOf(positionAt(o, 0, v()));
			expect(g.lat).toBeCloseTo(PLACE.lat, 9);
			expect(g.lon).toBeCloseTo(PLACE.lon, 9);
			expect(Math.sign(velocityAt(o, 0, v()).y)).toBe(north ? 1 : -1);
		}
	});
});

describe('the orbit that stands still over the ground', () => {
	it('is 35,786 km above the equator and 42,164 km from the middle of the Earth', () => {
		expect(GEO_ALTITUDE / 1000).toBeCloseTo(35_786, 0);
		expect(GEO_RADIUS / 1000).toBeCloseTo(42_164.2, 0);
		expect(GEO_ALTITUDE + EQUATOR_RADIUS).toBe(GEO_RADIUS);
		expect(periodOf(GEO_RADIUS)).toBeCloseTo(86_164.1, 1);
	});

	it('keeps its longitude in the axes of the Earth for a month, and moves among the stars', () => {
		const still = synchronous(121.5);
		for (const t of [0, 3600, 86_400, 30 * 86_400]) {
			const g = geoOf(positionAt(still, t, v()));
			expect(g.lon).toBeCloseTo(121.5, 8);
			expect(g.lat).toBeCloseTo(0, 8);
			expect(groundVelocityAt(still, t, v()).length()).toBeLessThan(1e-6);
		}
		expect(velocityAt(still, 0, v()).length() / 1000).toBeCloseTo(3.07, 2);
		expect(inertialAt(still, SIDEREAL_DAY / 2, v()).distanceTo(inertialAt(still, 0, v()))).toBeCloseTo(
			2 * GEO_RADIUS,
			0
		);
	});

	it('is not any orbit of the same period: a tilted one swings north and south', () => {
		const tilted = synchronous(121.5, 10);
		const day = Array.from({ length: 97 }, (_, i) => geoOf(positionAt(tilted, (i * SIDEREAL_DAY) / 96, v())));
		expect(Math.max(...day.map((g) => g.lat))).toBeCloseTo(10, 2);
		expect(Math.min(...day.map((g) => g.lat))).toBeCloseTo(-10, 2);
		expect(day.at(-1)!.lon).toBeCloseTo(121.5, 6);
	});
});

describe('frames of reference', () => {
	it('turn once in a sidereal day', () => {
		expect(SIDEREAL_DAY).toBeCloseTo(86_164.1, 1);
		const p = new Vector3(1, 2, 3);
		expect(intoEarthAxes(p.clone(), SIDEREAL_DAY).distanceTo(p)).toBeLessThan(1e-9);
		expect(intoInertialAxes(intoEarthAxes(p.clone(), 5000), 5000).distanceTo(p)).toBeLessThan(1e-12);
		// The ground goes east: a place at 0° E is where 90° E was after a quarter of a turn.
		const ground = intoInertialAxes(geoToUnit(0, 0), SIDEREAL_DAY / 4);
		expect(ground.distanceTo(geoToUnit(0, 90))).toBeLessThan(1e-9);
		expect(turnPoint(geoToUnit(0, 0), earthTurn(SIDEREAL_DAY / 4)).distanceTo(ground)).toBeLessThan(1e-9);
	});

	it('give the sidereal time of Greenwich', () => {
		// 2000-01-01 12:00 UT: 18.697375 h (US Naval Observatory, "Computing Greenwich Apparent Sidereal Time").
		const noon = Date.UTC(2000, 0, 1, 12) / 1000;
		const hours = (t: number) => (siderealAngle(t) / (2 * Math.PI)) * 24;
		expect(hours(noon)).toBeCloseTo(18.697375, 5);
		// The short formula of the same page for another day at 0 h: 18.697375 + 24.065709824279 D.
		const day = Date.UTC(2026, 11, 16) / 1000;
		const D = (day - noon) / 86_400;
		expect(hours(day)).toBeCloseTo((18.697375 + 24.065709824279 * D) % 24, 4);
		expect(((hours(day + 3600) - hours(day) + 24) % 24) * 3600).toBeCloseTo(3609.856, 2);
	});

	it('change into each other without a jump, in either direction of time', () => {
		const keys = comeToRest(1000, 3000);
		const turn = (t: number) => cameraTurn(keys, t, 3000);
		expect(fixedness(keys, 0)).toBe(0);
		expect(fixedness(keys, 2000)).toBeCloseTo(0.5, 9);
		expect(fixedness(keys, 9000)).toBe(1);
		// Before: with the stars. After: at rest, exactly where the step has put the camera.
		expect(turn(500) - turn(400)).toBeCloseTo(skyTurn(500) - skyTurn(400), 12);
		expect(turn(3000)).toBeCloseTo(0, 12);
		expect(turn(50_000)).toBeCloseTo(0, 12);
		let before = turn(0);
		for (let t = 10; t <= 4000; t += 10) {
			const now = turn(t);
			const rate = (now - before) / 10;
			// It only ever slows down, and never swings back.
			expect(rate).toBeLessThanOrEqual(1e-12);
			expect(rate).toBeGreaterThanOrEqual(-EARTH_SPIN * (1 + 1e-9));
			expect(rate).toBeCloseTo(-EARTH_SPIN * (1 - fixedness(keys, t - 5)), 8);
			before = now;
		}
	});

	it('there and back again with several changes', () => {
		const keys = [
			{ at: 0, fixed: 1 },
			{ at: 100, fixed: 0 },
			{ at: 500, fixed: 0 },
			{ at: 700, fixed: 1 }
		];
		const turn = (t: number) => cameraTurn(keys, t, 0);
		expect(turn(-50)).toBeCloseTo(0, 12);
		expect(turn(400) - turn(200)).toBeCloseTo(-EARTH_SPIN * 200, 12);
		expect(turn(900)).toBeCloseTo(turn(700), 12);
		// Half of each change counts: 50 + 400 + 100 seconds of turning.
		expect(turn(700)).toBeCloseTo(-EARTH_SPIN * 550, 12);
	});

	it('turn points and orientations alike', () => {
		const q = new Quaternion().setFromAxisAngle(new Vector3(0.36, 0.48, 0.8), 1.1);
		const p = new Vector3(3, -1, 2);
		const turned = turnPoint(p.clone().applyQuaternion(q), 0.7);
		expect(p.clone().applyQuaternion(turnQuaternion(q.clone(), 0.7)).distanceTo(turned)).toBeLessThan(1e-12);
	});

	it('show a still satellite at rest only in the picture of the Earth', () => {
		// The place of a satellite as a camera sees it that turns around the axis.
		const still = synchronous(100);
		const seen = (t: number, fixed: 0 | 1) =>
			turnPoint(positionAt(still, t, v()), -cameraTurn([{ at: 0, fixed }], t, 0));
		expect(seen(7200, 1).distanceTo(seen(0, 1))).toBeLessThan(1);
		expect(seen(7200, 0).distanceTo(inertialAt(still, 7200, v()))).toBeLessThan(1);
	});
});

describe('who sees whom', () => {
	it('knows the area below a satellite', () => {
		// Published: radius 940 km at 550 km and 25° (Huston, APNIC, 2024).
		expect((footprintAngle(550_000, 25) * R) / 1000).toBeCloseTo(940, -1);
		expect(footprintAngle(480_000, 25) / DEG).toBeCloseTo(7.562, 3);
		// At the edge of the area the satellite stands exactly at the limit.
		for (const h of [480_000, 1_200_000, 35_786_000])
			for (const limit of [0, 10, 25, 40]) {
				expect(elevationAt(h, footprintAngle(h, limit))).toBeCloseTo(limit, 9);
				const place = geoToUnit(0, 0).multiplyScalar(R);
				const satellite = geoToUnit(0, footprintAngle(h, limit) / DEG).multiplyScalar(R + h);
				expect(elevationOf(place, satellite)).toBeCloseTo(limit, 6);
				expect(place.distanceTo(satellite)).toBeCloseTo(slantRange(h, limit), 3);
			}
		// A still satellite is never seen from beyond 81° (Soler and Eisemann, 1994: 81.3°).
		expect(footprintAngle(35_786_000, 0) / DEG).toBeCloseTo(81.3, 1);
	});

	it('finds the lowest point of a line between two satellites', () => {
		const r = R + 480_000;
		const a = geoToUnit(0, 0).multiplyScalar(r);
		for (const away of [5, 20, 43.7, 60, 179]) {
			const b = geoToUnit(0, away).multiplyScalar(r);
			expect(clearanceOf(a, b)).toBeCloseTo(r * Math.cos((away / 2) * DEG) - R, 3);
			expect(clearanceOf(a, b)).toBeCloseTo(clearance(a, b), 6);
		}
		// Where one end is the lowest point, it counts.
		expect(clearanceOf(a, a.clone().multiplyScalar(2))).toBeCloseTo(480_000, 3);
		const longest = longestLink(480_000);
		const just = 2 * Math.asin(longest / 2 / r);
		// 2 √(6,851² − 6,471²)
		expect(longest / 1000).toBeCloseTo(4499.9, 0);
		expect(seesEachOther(a, geoToUnit(0, just / DEG - 0.01).multiplyScalar(r))).toBe(true);
		expect(seesEachOther(a, geoToUnit(0, just / DEG + 0.01).multiplyScalar(r))).toBe(false);
		// Never through the Earth.
		expect(seesEachOther(a, a.clone().negate(), 0)).toBe(false);
	});

	it('knows how long a satellite stays', () => {
		const pass = handovers(PLACE_AT, SATELLITES, 1, -1000, 1000);
		expect(pass.map((h) => [h.last, h.next])).toEqual([
			[-1, 0],
			[0, -1]
		]);
		const seconds = pass[1]!.at - pass[0]!.at;
		expect(seconds).toBeCloseTo(246.5, 0);
		expect(Math.abs(seconds / passDuration(480_000) - 1)).toBeLessThan(0.07);
		expect(passDuration(480_000, 25, FOOTPRINT)).toBe(0);
		for (const { at } of pass)
			expect(elevationOf(PLACE_AT, positionAt(SATELLITES[0]!, at, v()))).toBeCloseTo(25, 2);
	});
});

describe('the constellation of the story', () => {
	it('keeps the first satellite the first in every stage', () => {
		expect(SATELLITES.map((s) => s.index)).toEqual(SATELLITES.map((_, i) => i));
		expect(elevationOf(PLACE_AT, positionAt(SATELLITES[0]!, 0, v()))).toBeGreaterThan(89.99);
		for (const { count, planes } of STAGES) {
			const there = SATELLITES.slice(0, count);
			expect(there).toHaveLength(count);
			expect(new Set(there.map((s) => `${s.group} ${s.plane}`)).size).toBe(planes);
			expect(serving(PLACE_AT, SATELLITES, count, 0)).toBe(0);
		}
	});

	it('lets the satellites of a plane follow each other, and the planes go east', () => {
		const step = periodOf(R + TEACHING.altitude) / TEACHING.perPlane;
		const a = inertialAt(SATELLITES[0]!, 0, v());
		expect(inertialAt(SATELLITES[1]!, step, v()).distanceTo(a)).toBeLessThan(0.1);
		const node = (i: number) => Math.atan2(-SATELLITES[i]!.p.z, SATELLITES[i]!.p.x) / DEG;
		expect((node(28) - node(0) + 360) % 360).toBeCloseTo(360 / 22, 9);
		expect((node(616) - node(0) + 360) % 360).toBeCloseTo(180 / 22, 9);
	});

	it('has as many in a plane as the strip below it needs', () => {
		// 24 is the first number that touches; 28 the first whose strip is half as wide as an area.
		expect(streetAngle(FOOTPRINT, 23)).toBe(0);
		expect(streetAngle(FOOTPRINT, 24)).toBeGreaterThan(0);
		expect(streetAngle(FOOTPRINT, 27)).toBeLessThan(FOOTPRINT / 2);
		expect(streetAngle(FOOTPRINT, 28)).toBeGreaterThanOrEqual(FOOTPRINT / 2);
		expect(streetAngle(FOOTPRINT, 28) / DEG).toBeCloseTo(3.99, 2);
	});

	it('hands over without a gap at the place for 52 minutes with one plane', () => {
		const all = handovers(PLACE_AT, SATELLITES, 28, -1300, 1500);
		expect(all.every((h) => h.last >= 0 && h.next >= 0)).toBe(true);
		// The place keeps moving into the area of the next one, every 210 s.
		expect(all.filter((h) => h.at > 0).map((h) => h.next)).toEqual([1, 2, 3, 4, 5, 6, 7]);
		expect(all.find((h) => h.at > 0)!.at).toBeCloseTo(104.9, 1);
		for (let i = 1; i < all.length; i++) expect(all[i]!.at - all[i - 1]!.at).toBeCloseTo(210, -0.5);
		const wide = handovers(PLACE_AT, SATELLITES, 28, -4000, 4000);
		const lost = wide.find((h) => h.at > 0 && h.next < 0)!.at;
		const found = wide.findLast((h) => h.at < 0 && h.last < 0)!.at;
		expect((lost - found) / 60).toBeCloseTo(52.4, 0);
		// Over days the place is without one most of the time.
		const day = [1, 28].map((n) => shareOfTime(PLACE_AT, SATELLITES, n, 0, 2 * SIDEREAL_DAY, 25, 20));
		expect(day[0]!).toBeGreaterThan(0.002);
		expect(day[0]!).toBeLessThan(0.006);
		expect(day[1]!).toBeCloseTo(0.114, 2);
	});

	it('leaves no gap between 58° south and 58° north at any moment', () => {
		const list = SATELLITES.slice(0, BELT);
		// After one slot every satellite is where the one before it was, so this piece of time is all time.
		const slot = 360 / TEACHING.perPlane;
		expect(gap(list, [-BAND, BAND], slot)).toBeNull();
		// The method finds gaps where there are some: beyond the belt, and with one satellite missing.
		expect(gap(list, [-BAND, 60], slot)).not.toBeNull();
		// Satellite 3 crosses the equator in that time, where nothing else is above.
		expect(
			gap(
				list.filter((s) => s.index !== 3),
				[-BAND, BAND],
				slot
			)
		).not.toBeNull();
	});

	it('needs all 22 planes: with 21 there is a gap whatever their phasing', () => {
		// One place and one moment for each phasing, found by the Python script and looked at here.
		const gaps = mechanics.belt.gaps_with_21_planes;
		expect(gaps.map((g) => g.step)).toEqual(Array.from({ length: 21 }, (_, i) => i));
		for (const { step, lat, lon, phase } of gaps) {
			expect(Math.abs(lat)).toBeLessThanOrEqual(BAND);
			const fewer = build({ ...TEACHING, planes: 21, step, node: 0, phase: 0 });
			const t = (phase * DEG) / fewer[0]!.rate;
			const place = geoToUnit(lat, lon).multiplyScalar(R);
			const highest = Math.max(...fewer.map((s) => elevationOf(place, inertialAt(s, t, v()))));
			expect(highest).toBeLessThan(25);
		}
	});

	it('closes the rest of the globe with orbits over the poles', () => {
		expect(POLAR).toHaveLength(252);
		for (const belt of [
			[57.5, 90],
			[-90, -57.5]
		] as const)
			expect(gap(POLAR, belt, 360 / 28)).toBeNull();
	});

	it('says nothing about higher latitudes', () => {
		expect(bandShare(SATELLITES, BELT, 0, { south: 60, north: 90 })).toBeLessThan(0.1);
		const all = [...SATELLITES.slice(0, BELT), ...POLAR];
		for (const t of [0, 1900, 33_333, 70_000])
			expect(bandShare(all, all.length, t)).toBeGreaterThan(0.999999);
	});

	it('keeps its satellites apart', () => {
		// cos(angle) = a + b cos 2u + c sin 2u along the orbits, so three moments give the nearest approach.
		const closest = (list: readonly TeachingSatellite[]) => {
			let most = -1;
			const quarter = Math.PI / 4 / list[0]!.rate;
			const at = [0, 1, 2].map((k) => list.map((s) => inertialAt(s, k * quarter, v()).normalize()));
			// By symmetry the first plane stands for all others of its group.
			for (let j = 1; j < list.length; j++) {
				const d = at.map((x) => x[0]!.dot(x[j]!));
				const a = (d[0]! + d[2]!) / 2;
				most = Math.max(most, a + Math.hypot((d[0]! - d[2]!) / 2, d[1]! - a));
			}
			return (Math.acos(most) * list[0]!.radius) / 1000;
		};
		expect(closest(SATELLITES.slice(0, BELT))).toBeCloseTo(74.5, 0);
		expect(closest(SATELLITES)).toBeCloseTo(74.5, 0);
	});

	it('has the shares that the stages name', () => {
		const orbit = periodOf(R + TEACHING.altitude);
		for (const { count, globe, band } of STAGES) {
			let [all, belt] = [0, 0];
			for (let k = 0; k < 24; k++) {
				const t = (k / 24) * orbit;
				all += bandShare(SATELLITES, count, t, { rows: 720 }) / 24;
				belt += bandShare(SATELLITES, count, t, { south: -BAND, north: BAND, rows: 720 }) / 24;
			}
			expect(Math.abs(all - globe)).toBeLessThan(0.001);
			expect(Math.abs(belt - band)).toBeLessThan(0.001);
		}
	});

	it('puts two to five satellites above the place, and four to eight with the second group', () => {
		for (const [count, least, most] of [
			[616, 2, 5],
			[1232, 4, 8]
		] as const) {
			const n = Array.from({ length: 720 }, (_, i) => inView(PLACE_AT, SATELLITES, count, i * 120));
			expect(Math.min(...n)).toBe(least);
			expect(Math.max(...n)).toBe(most);
		}
	});
});

describe('the painted area', () => {
	const xyz = new Float32Array(3 * SATELLITES.length);
	positionsAt(SATELLITES, 1234, xyz);

	it('is a share of the sphere that can be added up', () => {
		expect(capShare(Math.PI)).toBe(1);
		expect(capShare(FOOTPRINT)).toBeCloseTo(0.004349, 6);
		expect(bandShare(SATELLITES, 1, 0)).toBeCloseTo(capShare(FOOTPRINT), 4);
		// Two or more never reach farther than one or more.
		for (const n of [28, 196, BELT]) {
			const one = bandShare(SATELLITES, n, 500);
			const two = bandShare(SATELLITES, n, 500, { atLeast: 2 });
			expect(two).toBeLessThan(one);
			expect(one).toBeLessThanOrEqual(n * capShare(FOOTPRINT));
		}
		// The same by chance: 20,000 points spread over the sphere.
		const roll = dice();
		let hits = 0;
		for (let i = 0; i < 20_000; i++) {
			const p = geoToUnit(Math.asin(2 * roll() - 1) / DEG, 360 * roll()).multiplyScalar(R);
			if (inView(p, SATELLITES, 196, 500) >= 1) hits++;
		}
		expect(hits / 20_000).toBeCloseTo(bandShare(SATELLITES, 196, 500), 1);
	});

	it('is in the map where the geometry says, to a few kilometres at an edge', () => {
		const exact = (p: Vector3, count: number) => {
			let best = -1;
			for (let i = 0; i < count; i++)
				best = Math.max(
					best,
					p.dot(
						v()
							.fromArray(xyz, 3 * i)
							.normalize()
					)
				);
			return (best - Math.cos(FOOTPRINT)) / Math.sin(FOOTPRINT);
		};
		for (const [width, kilometres] of [
			[256, 7],
			[512, 2]
		] as const) {
			const map = new CoverageMask(width);
			map.update(xyz, 1, FOOTPRINT);
			const middle = v().fromArray(xyz, 0).normalize();
			const side = new Vector3(0, 1, 0).cross(middle).normalize();
			const up = v().crossVectors(middle, side);
			for (let a = 0; a < 360; a += 5) {
				const ahead = side
					.clone()
					.multiplyScalar(Math.cos(a * DEG))
					.addScaledVector(up, Math.sin(a * DEG));
				const edge = middle
					.clone()
					.multiplyScalar(Math.cos(FOOTPRINT))
					.addScaledVector(ahead, Math.sin(FOOTPRINT));
				expect((Math.abs(map.depth(edge)) * R) / 1000).toBeLessThan(kilometres);
			}
			map.update(xyz, BELT, FOOTPRINT);
			const roll = dice();
			let wrong = 0;
			for (let i = 0; i < 4000; i++) {
				const p = geoToUnit(Math.asin(2 * roll() - 1) / DEG, 360 * roll() - 180);
				if (map.depth(p) > 0 !== exact(p, BELT) > 0) wrong++;
			}
			expect(wrong).toBeLessThan(8);
		}
	});

	it('has no seam at the edge of the map and grows with a satellite that appears', () => {
		const map = new CoverageMask(256);
		const one = Float32Array.from(geoToUnit(10, 180).toArray());
		map.update(one, 1, FOOTPRINT);
		for (const lon of [174, 179.9, 180, -179.9, -174])
			expect(map.depth(geoToUnit(10, lon))).toBeGreaterThan(0);
		for (const lon of [171, -171]) expect(map.depth(geoToUnit(10, lon))).toBeLessThan(0);
		map.update(one, 1, FOOTPRINT, [0.5]);
		expect(map.depth(geoToUnit(10, 177))).toBeGreaterThan(0);
		expect(map.depth(geoToUnit(10, 174))).toBeLessThan(0);
		map.update(one, 1, FOOTPRINT, [0]);
		expect(map.depth(geoToUnit(10, 180))).toBeLessThan(0);
		// Over a pole as well.
		map.update(Float32Array.from(geoToUnit(88, 30).toArray()), 1, FOOTPRINT);
		for (const lon of [0, 90, 180, 270]) {
			expect(map.depth(geoToUnit(85, lon))).toBeGreaterThan(0);
			expect(map.depth(geoToUnit(79, lon))).toBeLessThan(0);
		}
	});

	it('is in the circles of the shader where the geometry says', () => {
		const out = new Int32Array(16);
		const here = geoToUnit(PLACE.lat, PLACE.lon);
		expect(nearest(xyz, BELT, here, out)).toBe(16);
		const angles = Array.from(out, (i) => here.angleTo(v().fromArray(xyz, 3 * i)));
		expect(angles).toEqual([...angles].sort((a, b) => a - b));
		const all = Array.from({ length: BELT }, (_, i) => here.angleTo(v().fromArray(xyz, 3 * i)));
		expect(angles[0]).toBeCloseTo(Math.min(...all), 9);
		expect(angles.at(-1)).toBeCloseTo(all.sort((a, b) => a - b)[15]!, 9);
		// What the shader works out, with the numbers that it gets.
		const circle = new Float32Array(4);
		writeCircle(xyz, out[0]!, FOOTPRINT, circle, 0);
		const [x, y, z, w] = circle as unknown as [number, number, number, number];
		const inside = (w - 0.5 * here.distanceToSquared(new Vector3(x, y, z))) / Math.sqrt(w * (2 - w));
		expect(inside).toBeCloseTo((Math.cos(angles[0]!) - Math.cos(FOOTPRINT)) / Math.sin(FOOTPRINT), 6);
		expect(MASK_GLSL).toContain('coverDepth');
		expect(circlesGlsl(32)).toContain('uCircles[32]');
	});
});

describe('capacity for one city', () => {
	it('grows with every satellite, by less each time, and never beyond the limit of spectrum', () => {
		expect(capacityOf(0)).toBe(0);
		expect(capacityOf(1)).toBeCloseTo(ONE, 6);
		for (let n = 0; n < 40; n++) {
			expect(gainOf(n)).toBeGreaterThan(0);
			expect(gainOf(n + 1) / gainOf(n)).toBeCloseTo(7 / 8, 9);
			expect(capacityOf(n)).toBeLessThan(MOST);
			if (n > 1) expect(capacityOf(n)).toBeLessThan(n * ONE);
		}
		expect(capacityOf(8) / capacityOf(1)).toBeCloseTo(5.25, 2);
		expect(capacityOf(500)).toBeCloseTo(MOST, 6);
	});

	it('is what chance gives if each satellite takes one of eight directions', () => {
		const roll = dice(11);
		for (const n of [1, 3, 8]) {
			let used = 0;
			for (let i = 0; i < 20_000; i++)
				used += new Set(Array.from({ length: n }, () => Math.floor(8 * roll()))).size;
			expect((used / 20_000) * ONE).toBeCloseTo(capacityOf(n), -3);
		}
	});

	it('is shared, and nobody gets more than they want or together more than there is', () => {
		expect([1, 60, 600, 6000].map((n) => shareOf(n, 1))).toEqual([100, 100, 10, 1]);
		expect(shareOf(6000, 8)).toBeCloseTo(5.25, 2);
		for (const users of [1, 59, 61, 5000])
			for (const n of [1, 4, 8]) {
				expect(shareOf(users, n)).toBeLessThanOrEqual(WANTED);
				expect(shareOf(users, n) * users).toBeCloseTo(deliveredTo(users, n), 6);
				expect(deliveredTo(users, n)).toBeLessThanOrEqual(demandOf(users));
			}
		expect(enoughFor(1)).toBe(60);
		expect(DEMO.mostUsers % DEMO.usersPerMark).toBe(0);
	});
});

describe('the same by another hand: scripts/part-07/calculate_coverage.py', () => {
	it('orbits and areas', () => {
		for (const o of Object.values(mechanics.orbits)) {
			expect(periodOf(o.radius_km * 1000) / 60).toBeCloseTo(o.period_min, 1);
			expect(speedOf(o.radius_km * 1000) / 1000).toBeCloseTo(o.speed_km_s, 2);
		}
		for (const f of mechanics.footprints) {
			const angle = footprintAngle(f.altitude_km * 1000, f.limit_deg);
			expect(angle / DEG).toBeCloseTo(f.angle_deg, 2);
			expect(100 * capShare(angle)).toBeCloseTo(f.share_of_earth_percent, 2);
		}
		for (const s of mechanics.strip)
			expect(streetAngle(FOOTPRINT, s.per_plane) / DEG).toBeCloseTo(s.half_width_deg, 2);
	});

	it('the constellation and what the place sees of it', () => {
		const closed = mechanics.belt.closed.map((c) => c.step);
		expect(closed).toContain((TEACHING.step + TEACHING.planes) % TEACHING.planes);
		expect(mechanics.stages.map((s) => [s.id, s.count])).toEqual(STAGES.map((s) => [s.id, s.count]));
		mechanics.stages.forEach((s, i) => {
			expect(Math.abs(s.globe - STAGES[i]!.globe)).toBeLessThan(0.001);
			expect(Math.abs(s.belt - STAGES[i]!.band)).toBeLessThan(0.001);
		});
		const { plane_without_gap_s, plane_handovers_s } = mechanics.delhi;
		const [from, to] = plane_without_gap_s as [number, number];
		const all = handovers(PLACE_AT, SATELLITES, 28, from + 2, to - 2);
		expect(all).toHaveLength(plane_handovers_s.length);
		all.forEach((h, i) => expect(Math.abs(h.at - plane_handovers_s[i]!)).toBeLessThan(1.1));
	});

	it('capacity', () => {
		for (const c of mechanics.capacity) expect(capacityOf(c.satellites)).toBeCloseTo(c.mbit_s, 0);
	});
});
