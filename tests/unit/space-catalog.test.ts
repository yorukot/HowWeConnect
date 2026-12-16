import { readFileSync } from 'node:fs';
import { brotliCompressSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { BITS, countOf, NETWORKS, readDetails, readSky } from '../../src/lib/space/catalog';
import { EARTH_TURN, placeAll, placeAt, STRIDE } from '../../src/lib/space/interpolate';
import {
	groundBelow,
	intoWorld,
	type MeanElements,
	prepare,
	propagate,
	siderealTime
} from '../../src/lib/space/sgp4';
import { GROUPS } from '../../src/lib/space/state';
import { geoToUnit } from '../../src/lib/world/math';

const file = (path: string) => {
	const b = readFileSync(path);
	return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

const SKY = 'static/data/space/satellites.bin';
const sky = readSky(file(SKY));
const details = readDetails(file('static/data/space/details.bin'), sky);
const counts = json('data/processed/space/counts.json');
const orbits = json('data/processed/space/orbits.json');
const reference = json('data/processed/space/reference.json') as {
	verification: { id: number; elements: MeanElements; minutesKmKms: number[][]; refused: number[] }[];
	catalogue: Record<string, { index: number; seconds: number[]; world: number[][]; speed: number[] }>;
};
const all = Array.from({ length: sky.count }, (_, i) => i);
const KM = 1000;

describe('SGP4', () => {
	it('gives the published verification vectors', () => {
		expect(reference.verification.length).toBeGreaterThan(25);
		let compared = 0;
		let worst = 0;
		for (const { elements, minutesKmKms, refused } of reference.verification) {
			const orbit = prepare(elements);
			const after = (minutes: number) => propagate(orbit, elements.epoch + minutes * 60_000);
			for (const [minutes = 0, ...v] of minutesKmKms) {
				const s = after(minutes)!;
				const now = [...s.r, ...s.v];
				worst = Math.max(worst, Math.hypot(now[0]! - v[0]!, now[1]! - v[1]!, now[2]! - v[2]!));
				expect(Math.hypot(now[3]! - v[3]!, now[4]! - v[4]!, now[5]! - v[5]!)).toBeLessThan(1e-4);
				compared++;
			}
			// Orbits that do not exist, or no longer.
			for (const minutes of refused) expect(after(minutes)).toBeNull();
		}
		expect(compared).toBeGreaterThan(150);
		// The epoch in milliseconds is good to 0.2 µs, which is 2 mm; the rest is rounding.
		expect(worst).toBeLessThan(5e-5);
	});

	it('puts satellites of the catalogue where the Python package puts them, on the turning Earth', () => {
		for (const { index, seconds, world, speed } of Object.values(reference.catalogue)) {
			seconds.forEach((t, k) => {
				const at = details.at(index, t)!;
				expect(at.position.distanceTo(new Vector3(...(world[k] as [number, number, number])))).toBeLessThan(
					5
				);
				expect(at.speed).toBeCloseTo(speed[k]!, 0);
			});
		}
	});

	it('turns the Earth once against the stars in a sidereal day', () => {
		const ms = sky.epoch;
		const day = 86_164.0905 * 1000;
		expect(Math.abs(siderealTime(ms + day) - siderealTime(ms))).toBeLessThan(1e-6);
		const rate = (siderealTime(ms + 1000_000) - siderealTime(ms) + 2 * Math.PI) % (2 * Math.PI);
		expect(Math.abs(rate / 1000 - EARTH_TURN)).toBeLessThan(1e-12);
		// Astronomical Almanac: 2000-01-01 12:00 UT1, 18 h 41 min 50.548 s.
		const hours = (siderealTime(Date.UTC(2000, 0, 1, 12)) * 12) / Math.PI;
		expect(hours).toBeCloseTo(18 + 41 / 60 + 50.54841 / 3600, 6);
	});

	it('turns the frame of the elements into that of the Earth as in the published example', () => {
		// Vallado et al. 2006, appendix C: 2004-04-06 07:51:28.386009 UTC, UT1 0.4399619 s earlier.
		const ut1 = Date.UTC(2004, 3, 6, 7, 51, 28) + 386.009 - 439.9619;
		const p = intoWorld([5094.1801072, 6127.6447052, 6380.3445327], ut1);
		const [x, y, z] = [-1033.479383, 7901.2952754, 6380.3565958];
		// What is left is the motion of the pole, which we leave out.
		expect(p.distanceTo(new Vector3(x, z, -y).multiplyScalar(1000))).toBeLessThan(20);
	});

	it('finds the place on the map below a point', () => {
		// Equator and pole of the ellipsoid.
		const g = groundBelow(new Vector3(6_378_137 + 400_000, 0, 0));
		expect(Math.hypot(g.lat, g.lon, g.altitude - 400_000)).toBeLessThan(1e-6);
		expect(groundBelow(new Vector3(0, 6_356_752.314 + 1000, 0)).altitude).toBeCloseTo(1000, 0);
		// On the same side as `geoToUnit`; the two kinds of latitude differ by 0.2° at most.
		for (const [lat, lon] of [
			[25, 121.5],
			[-33, -70],
			[60, 10]
		] as const) {
			const g = groundBelow(geoToUnit(lat, lon).multiplyScalar(7e6));
			expect(g.lon).toBeCloseTo(lon, 6);
			expect(Math.abs(g.lat - lat)).toBeLessThan(0.2);
		}
		expect(intoWorld([1, 0, 0], sky.epoch).length()).toBeCloseTo(1000, 6);
	});
});

describe('the short form for all satellites', () => {
	const p = new Vector3();
	const distances = (t: number) =>
		all.map((i) => {
			const s = propagate(details.orbit(i), sky.epoch + t * 1000);
			return s ? intoWorld(s.r, sky.epoch + t * 1000).distanceTo(placeAt(sky.elements, i, t, p)) / KM : 0;
		});

	it('stays within the stated distance of SGP4', () => {
		for (const t of [-sky.window, -4000, 0, 7777, sky.window]) {
			const d = distances(t).sort((a, b) => a - b);
			expect(d[d.length >> 1]).toBeLessThan(0.4);
			expect(d[Math.floor(d.length * 0.99)]).toBeLessThan(1);
			expect(d.at(-1)).toBeLessThan(Math.max(6, sky.fit.maxKm * 1.1));
		}
	});

	it('gives the same place for the same time, whichever way time went', () => {
		const [a, b] = [new Float32Array(sky.count * 3), new Float32Array(sky.count * 3)];
		placeAll(sky.elements, 3600, a);
		placeAll(sky.elements, -3600, b);
		placeAll(sky.elements, 3600, b);
		expect(b).toEqual(a);
	});

	it('has no satellite inside the Earth, and no number that is none', () => {
		expect(sky.elements.every(Number.isFinite)).toBe(true);
		const out = new Float32Array(sky.count * 3);
		for (const t of [-sky.window, 0, sky.window]) {
			placeAll(sky.elements, t, out);
			for (const i of all) {
				const r = Math.hypot(out[i * 3]!, out[i * 3 + 1]!, out[i * 3 + 2]!);
				expect(r).toBeGreaterThan(6_450_000);
			}
		}
	});

	it('keeps geostationary satellites over their place', () => {
		const index = details.search('VIASAT-2')[0]!;
		const [a, b] = [details.at(index, -sky.window)!, details.at(index, sky.window)!];
		expect(Math.abs(a.lon - b.lon)).toBeLessThan(0.1);
		expect(Math.abs(a.lat)).toBeLessThan(0.1);
		expect(a.altitude / KM).toBeGreaterThan(35_700);
		expect(a.altitude / KM).toBeLessThan(35_900);
		placeAt(sky.elements, index, 0, p);
		const q = placeAt(sky.elements, index, 3600, new Vector3());
		expect(p.distanceTo(q) / KM).toBeLessThan(30);
	});
});

describe('the files', () => {
	it('are small enough', () => {
		expect(brotliCompressSync(readFileSync(SKY)).length).toBeLessThan(300_000);
		expect(brotliCompressSync(readFileSync('static/data/space/details.bin')).length).toBeLessThan(600_000);
	});

	it('hold the catalogue that was counted', () => {
		expect(sky.count).toBe(counts.active - orbits.leftOut.length);
		expect(sky.epoch).toBe(Date.parse(orbits.epoch));
		expect(sky.retrieved).toBe(counts.retrieved);
		// Downloaded shortly before the moment that is called 0.
		const before = (sky.epoch - Date.parse(sky.retrieved)) / 3_600_000;
		expect(before).toBeGreaterThanOrEqual(0);
		expect(before).toBeLessThan(6);
		expect(sky.elements.length).toBe(sky.count * STRIDE);
	});

	it('name every satellite once', () => {
		const facts = all.map((i) => details.facts(i));
		expect(new Set(facts.map((f) => f.id)).size).toBe(sky.count);
		expect(facts.every((f) => f.name.length > 0)).toBe(true);
		// Numbers with six digits, which the old format of elements cannot hold, are there.
		expect(facts.filter((f) => f.id > 99_999).length).toBeGreaterThan(1000);
	});

	it('leave out what is not known instead of writing zero', () => {
		const facts = all.map((i) => details.facts(i));
		expect(facts.some((f) => f.operator === null)).toBe(true);
		expect(facts.some((f) => f.category === null)).toBe(true);
		for (const f of facts) {
			expect(f.operator).not.toBe('');
			expect(f.launched === null || f.launched >= '1957-10-04').toBe(true);
			expect(f.period).toBeGreaterThan(80);
			expect(f.epoch).toBeGreaterThan(Date.UTC(2026, 0, 1));
		}
	});

	it('refuse details of another snapshot', () => {
		expect(() => readDetails(file('static/data/space/details.bin'), { ...sky, snapshot: 'other' })).toThrow();
		expect(() => readSky(new ArrayBuffer(64))).toThrow();
	});
});

describe('groups', () => {
	it('use the order of the shader', () => {
		expect(BITS).toEqual(GROUPS);
	});

	it('count as the catalogue does', () => {
		const gone = orbits.leftOut.length;
		expect(countOf(sky, 'starlink')).toBe(counts.networks.starlink.count - gone);
		for (const id of ['oneweb', 'leo', 'qianfan', 'guowang'] as const)
			expect(countOf(sky, id)).toBe(counts.networks[id].count);
		const { o3b, rassvet, geo } = counts.networks;
		expect(countOf(sky, 'others')).toBe(o3b.count + rassvet.count + geo.count);
		for (const id of ['navigation', 'weather', 'observation', 'science'] as const)
			expect(countOf(sky, id)).toBe(counts.any[id]);
		expect(countOf(sky, 'broadband')).toBe(counts.any.broadband - gone);
	});

	it('follow the names, and broadband is part of communications', () => {
		const named: [RegExp, (typeof NETWORKS)[number]][] = [
			[/^STARLINK-\d+( \[DTC\])?$/, 'starlink'],
			[/^ONEWEB-\d+$/, 'oneweb'],
			[/^KUIPER-/, 'leo'],
			[/^(HULIANWANG DIGUI|GUOWANG)/, 'guowang'],
			[/^O3B /, 'o3b'],
			[/^RASSVET-3 /, 'rassvet']
		];
		const broadband = 1 << BITS.indexOf('broadband');
		const communications = 1 << BITS.indexOf('communications');
		for (const i of all) {
			const { name, network } = details.facts(i);
			for (const [pattern, id] of named)
				if (pattern.test(name)) expect(`${name} ${network}`).toBe(`${name} ${id}`);
			const mask = sky.groups[i]!;
			expect(Boolean(mask & broadband)).toBe(network !== null);
			if (mask & broadband) expect(mask & communications).toBeTruthy();
		}
	});

	it('take the launch into account: no satellite of a network flew before its first launch', () => {
		const first = { starlink: 2019, oneweb: 2019, leo: 2025, qianfan: 2024, guowang: 2024, o3b: 2013 };
		for (const i of all) {
			const f = details.facts(i);
			if (f.network && f.network in first) {
				const year = first[f.network as keyof typeof first];
				expect(Number(f.designator.slice(0, 4))).toBeGreaterThanOrEqual(year);
				expect(f.launched!.slice(0, 4)).toBe(f.designator.slice(0, 4));
			}
		}
	});

	it('lie where their networks fly', () => {
		const heights = new Map<string, number[]>();
		for (const i of all) {
			const { network } = details.facts(i);
			if (!network) continue;
			const axis = sky.elements[i * STRIDE]!;
			heights.set(network, [...(heights.get(network) ?? []), axis / KM - 6378]);
		}
		const middle = (id: string) => heights.get(id)!.sort((a, b) => a - b)[heights.get(id)!.length >> 1]!;
		expect(middle('starlink')).toBeGreaterThan(400);
		expect(middle('starlink')).toBeLessThan(560);
		expect(middle('oneweb')).toBeGreaterThan(1150);
		expect(middle('leo')).toBeGreaterThan(580);
		expect(middle('leo')).toBeLessThan(640);
		expect(middle('o3b')).toBeGreaterThan(8000);
		expect(middle('geo')).toBeGreaterThan(35_700);
	});
});

describe('looking for one satellite', () => {
	it('finds it by name, number and designator', () => {
		const index = details.search('25544')[0]!;
		expect(details.facts(index)).toMatchObject({
			name: 'ISS (ZARYA)',
			designator: '1998-067A',
			launched: '1998-11-20'
		});
		expect(details.search('iss (zarya)')[0]).toBe(index);
		expect(details.search('1998-067A')[0]).toBe(index);
		expect(details.search('')).toEqual([]);
		const at = details.at(index, 0)!;
		expect(at.altitude / KM).toBeGreaterThan(380);
		expect(at.altitude / KM).toBeLessThan(440);
		expect(at.speed).toBeGreaterThan(7600);
		expect(at.speed).toBeLessThan(7700);
	});

	it('gives its track and its path', () => {
		const index = details.search('25544')[0]!;
		const track = details.track(index, 0, 5600, 200);
		expect(track.length).toBe(400);
		const latitudes = track.filter((_, k) => k % 2 === 0);
		expect(Math.max(...latitudes)).toBeCloseTo(51.8, 0);
		const ring = details.ring(index, 0, 101);
		const at = details.at(index, 0)!.position;
		expect(new Vector3().fromArray(ring, 150).distanceTo(at)).toBeLessThan(1);
		expect(new Vector3().fromArray(ring, 0).distanceTo(new Vector3().fromArray(ring, 300)) / KM).toBeLessThan(
			60
		);
	});
});
