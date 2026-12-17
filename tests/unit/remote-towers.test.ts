import { describe, expect, it } from 'vitest';
import research from '../../data/raw/remote/aircraft.json';
import { elevationOf } from '#lib/remote/orbits.ts';
import { groundDistance, positionOf, VOYAGES } from '#lib/remote/places.ts';
import {
	COAST_AT,
	contactAt,
	distances,
	FLIGHT,
	horizon,
	lostAt,
	NEARER,
	REACH,
	TOWER_HEIGHT,
	TOWERS,
	towerServices,
	towerTop
} from '#lib/remote/towers.ts';

describe('the aircraft over land', () => {
	const services = towerServices();

	it('is handed from tower to tower and then has none', () => {
		expect(services.map((s) => s.by)).toEqual([0, 1, 2, -1]);
		expect(services[0]!.from).toBe(0);
		services.forEach((s, i) => i && expect(s.from).toBe(services[i - 1]!.to));
	});

	it('changes when another tower is clearly nearer', () => {
		for (const [i, s] of services.slice(0, 2).entries()) {
			const d = distances(s.to);
			expect(d[i]! - d[i + 1]!).toBeCloseTo(NEARER, 0);
			expect(Math.max(d[i]!, d[i + 1]!)).toBeLessThan(REACH);
		}
	});

	it('loses the last one beyond the coast', () => {
		expect(lostAt()).toBeGreaterThan(COAST_AT);
		const beyond = (lostAt() - COAST_AT) * VOYAGES.overland.speed;
		expect(beyond).toBeGreaterThan(50_000);
		expect(beyond).toBeLessThan(REACH);
		expect(distances(lostAt())[2]).toBeCloseTo(REACH, 0);
		for (let t = lostAt() + 1; t <= FLIGHT; t += 50) expect(Math.min(...distances(t))).toBeGreaterThan(REACH);
	});

	it('never uses a tower that is out of reach or below the horizon', () => {
		// 6,371 km · (acos(6,371 / 6,381.668) + acos(6,371 / 6,371.03)) = 368.4 + 19.6 = 388 km
		expect(horizon(10_668) / 1000).toBeCloseTo(388, 0);
		expect(REACH).toBeLessThan(horizon(10_668));
		for (let t = 0; t <= FLIGHT; t += 3) {
			const { tower, distance, strength } = contactAt(t);
			if (tower < 0) {
				expect(strength).toBe(0);
				continue;
			}
			expect(distance).toBeLessThanOrEqual(REACH + 1);
			expect(distance).toBeCloseTo(positionOf('overland', t).distanceTo(towerTop(tower)), 6);
			expect(elevationOf(towerTop(tower), positionOf('overland', t))).toBeGreaterThan(0);
			expect(strength).toBeGreaterThanOrEqual(0);
			expect(strength).toBeLessThanOrEqual(1);
		}
	});

	it('keeps to the planning values of the research', () => {
		const radius = research.facts.find((f) => f.id === 'atg-cell')!;
		expect([radius.value, radius.unit]).toEqual(['70 to 150, typical 90', 'km']);
		// The picture uses the typical value.
		expect(REACH).toBe(90_000);
		const mast = research.model['ground-antenna-for-aircraft'];
		expect(TOWER_HEIGHT).toBe(mast.mastHeightM);
		for (let i = 1; i < TOWERS.length; i++) {
			const apart = groundDistance(TOWERS[i]!, TOWERS[i - 1]!) / 1000;
			expect(Math.abs(apart - mast.spacingKm)).toBeLessThan(10);
		}
	});

	it('weakens step by step and not at once', () => {
		let before = contactAt(services[2]!.from + 1).strength;
		for (let t = services[2]!.from + 2; t <= FLIGHT; t++) {
			const { strength } = contactAt(t);
			expect(Math.abs(strength - before)).toBeLessThan(0.02);
			before = strength;
		}
		expect(before).toBe(0);
		expect(TOWERS).toHaveLength(3);
	});
});
