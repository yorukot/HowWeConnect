import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import antarctica from '../../data/raw/remote/antarctica.json';
import homes from '../../data/raw/remote/homes.json';
import ships from '../../data/raw/remote/ships.json';
import { EARTH_RADIUS } from '#lib/physics/facts.ts';
import {
	aboard,
	attitudeOf,
	bearingOf,
	frameOf,
	groundDistance,
	headingOf,
	inFrame,
	positionOf,
	SITE_IDS,
	SITES,
	type SiteId,
	spotOf,
	toFrame,
	VEHICLE_IDS,
	VOYAGES
} from '#lib/remote/places.ts';
import { LOS_ANGELES } from '#lib/travel/topology.ts';
import { DEG } from '#lib/world/math.ts';

const R = EARTH_RADIUS;

describe('places', () => {
	it('lie on the globe where their coordinates say', () => {
		// +y is north, +x 0° E, −z 90° E.
		for (const id of SITE_IDS) {
			const { lat, lon, up } = SITES[id];
			const p = positionOf(id);
			expect(p.y, id).toBeCloseTo((R + up) * Math.sin(lat * DEG), 3);
			expect(p.x, id).toBeCloseTo((R + up) * Math.cos(lat * DEG) * Math.cos(lon * DEG), 3);
			expect(-p.z, id).toBeCloseTo((R + up) * Math.cos(lat * DEG) * Math.sin(lon * DEG), 3);
		}
		for (const id of VEHICLE_IDS) {
			const s = spotOf(positionOf(id));
			expect(s.lat, id).toBeCloseTo(VOYAGES[id].from.lat, 9);
			expect(s.lon, id).toBeCloseTo(VOYAGES[id].from.lon, 9);
			expect(s.up, id).toBeCloseTo(VOYAGES[id].up, 5);
		}
	});

	it('give the distances that spherical trigonometry gives', () => {
		// cos γ = sin 38° · sin 39° + cos 38° · cos 39° · cos 12.3° = 0.985790, γ = 9.6704°,
		// and 6,371 km · γ (in radians) = 1,075.3 km.
		const { from } = VOYAGES.second;
		expect(groundDistance(from, SITES['gateway-low']) / 1000).toBeCloseTo(1075.3, 0);
		// A degree of a great circle is 111.195 km.
		expect(groundDistance({ lat: 10, lon: 5 }, { lat: 11, lon: 5 }) / 1000).toBeCloseTo(111.195, 3);
		expect(groundDistance({ lat: 0, lon: 179.5 }, { lat: 0, lon: -179.5 }) / 1000).toBeCloseTo(111.195, 3);
	});

	it('put the server where Part 04 ends', () => {
		expect(SITES.server.lat).toBe(LOS_ANGELES.lat);
		expect(SITES.server.lon).toBe(LOS_ANGELES.lon);
	});

	it('have the ship below the first aircraft, out of reach of every coast', () => {
		// The nearest coast in Natural Earth, 1:10 million: 51.95° N, 131.05° W, 2,035 km away.
		expect(groundDistance(VOYAGES.ship.from, { lat: 51.95, lon: -131.05 }) / 1000).toBeCloseTo(2035.5, 0);
		expect(groundDistance(VOYAGES.first.from, VOYAGES.ship.from)).toBeLessThan(60_000);
	});

	it('are those of the research', () => {
		expect(VOYAGES.ship.from).toEqual({ lat: ships.position.lat, lon: ships.position.lon });
		const cabin = homes.position;
		expect(SITES.home).toEqual({ lat: cabin.lat, lon: cabin.lon, up: cabin.elevationM });
		const { lat, lon } = antarctica.position;
		expect(SITES.station).toEqual({ lat, lon, up: 270 });
	});
});

describe('voyages', () => {
	it('keep their height and their speed over the ground', () => {
		for (const id of VEHICLE_IDS) {
			const { up, speed } = VOYAGES[id];
			for (const t of [0, 1, 60, 600, 3600]) {
				const [a, b] = [spotOf(positionOf(id, t)), spotOf(positionOf(id, t + 10))];
				expect(a.up, id).toBeCloseTo(up, 5);
				expect(groundDistance(a, b), id).toBeCloseTo(speed * 10, 4);
			}
		}
	});

	it('follow a great circle to the place they head for', () => {
		for (const id of VEHICLE_IDS) {
			const { from, to, speed } = VOYAGES[id];
			const end = spotOf(positionOf(id, groundDistance(from, to) / speed));
			expect(groundDistance(end, to), id).toBeLessThan(1);
			// All points lie in one plane through the middle of the Earth.
			const normal = positionOf(id, 0).cross(positionOf(id, 600)).normalize();
			expect(Math.abs(positionOf(id, 5000).normalize().dot(normal)), id).toBeLessThan(1e-9);
		}
	});

	it('move without a jump, in the direction in which they point', () => {
		for (const id of VEHICLE_IDS)
			for (let t = 0; t < 200; t += 7) {
				const step = positionOf(id, t + 0.01).sub(positionOf(id, t));
				expect(step.length(), id).toBeLessThan(VOYAGES[id].speed * 0.0101);
				expect(step.normalize().dot(headingOf(id, t)), id).toBeGreaterThan(0.99999);
			}
	});

	it('head the way the story needs', () => {
		for (const id of ['first', 'second', 'ship'] as const) {
			expect(bearingOf(id), id).toBeGreaterThan(80);
			expect(bearingOf(id), id).toBeLessThan(100);
		}
		// Out to sea.
		expect(bearingOf('overland')).toBeGreaterThan(240);
		expect(bearingOf('overland')).toBeLessThan(270);
	});
});

describe('axes', () => {
	it('of surroundings are east, up and south', () => {
		for (const id of [...SITE_IDS, ...VEHICLE_IDS]) {
			const here = spotOf(frameOf(id).origin);
			expect(here.up, id).toBeCloseTo(id in SITES ? SITES[id as SiteId].up : 0, 5);
			const [east, up, south] = [inFrame(id, 100, 0, 0), inFrame(id, 0, 100, 0), inFrame(id, 0, 0, 100)].map(
				spotOf
			);
			expect((east!.lon - here.lon) * Math.cos(here.lat * DEG) * DEG * (R + here.up), id).toBeCloseTo(100, 2);
			expect(up!.up - here.up, id).toBeCloseTo(100, 5);
			expect((here.lat - south!.lat) * DEG * (R + here.up), id).toBeCloseTo(100, 2);
		}
	});

	it('can be left and entered again', () => {
		const p = new Vector3(123.4, -5.6, 789.1);
		for (const id of VEHICLE_IDS) {
			const back = toFrame(id, inFrame(id, p.x, p.y, p.z));
			expect(back.distanceTo(p), id).toBeLessThan(1e-7);
		}
	});

	it('of a vehicle are forward, up and to starboard', () => {
		for (const id of VEHICLE_IDS)
			for (const t of [0, 500]) {
				const { origin, quat } = attitudeOf(id, t);
				expect(new Vector3(1, 0, 0).applyQuaternion(quat).dot(headingOf(id, t))).toBeCloseTo(1, 9);
				expect(new Vector3(0, 1, 0).applyQuaternion(quat).dot(origin.clone().normalize())).toBeCloseTo(1, 9);
				expect(aboard(id, 0, 0, 0, t).distanceTo(origin)).toBe(0);
			}
		// Whoever flies east has the south on the right.
		const { origin } = attitudeOf('first');
		expect(spotOf(aboard('first', 0, 0, 1000)).lat).toBeLessThan(spotOf(origin).lat);
	});
});
