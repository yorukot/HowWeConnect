/**
 * The people of the world: the decoder, the actor, and the file with its numbers against the ITU, the
 * World Bank, the coast on the map and some large cities. How the file is made: research/part-07/people.md.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { type Points, Scene, type ShaderMaterial, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import connected from '../../data/raw/machines/connected.json';
import raw from '../../data/raw/space/people.json';
import traffic from '../../data/raw/space/traffic.json';
import { People } from '../../src/lib/engine/actors/people';
import { PAPER_LIGHT } from '../../src/lib/engine/shaders/space';
import { View } from '../../src/lib/engine/view';
import { EARTH_RADIUS } from '../../src/lib/physics/facts';
import { PEOPLE_FILE, readPeople } from '../../src/lib/space/people';
import { SPACE_STILL } from '../../src/lib/space/state';
import { globeFrame } from '../../src/lib/world/layout';
import { DEG, geoToUnit, lookFrom } from '../../src/lib/world/math';

const FILE = `static/${PEOPLE_FILE}`;
const summary = JSON.parse(readFileSync('data/processed/space/people.json', 'utf8')) as Summary;

interface Summary {
	file: { bytes: number; sha256: string };
	checks: Record<'squaresOfTenDegreesMisplacedPercent' | 'pointsInTheSea' | 'pointsOnTheSameSpot', number>;
	economies: {
		code: string;
		region: string;
		million: number;
		settlements: number;
		listedPercent: number;
		points: number;
		offline: number;
		publishedPercent: number | null;
		usedPercent: number;
	}[];
}

/** A file as the program writes it: [longitude, latitude, offline, region] for every point. */
function pack(points: readonly (readonly [number, number, number, number])[]): ArrayBuffer {
	const offline = points.filter((p) => p[2]).length;
	const header = JSON.stringify({
		count: points.length,
		each: 1_000_000,
		online: points.length - offline,
		offline,
		regions: ['first', 'second']
	});
	const text = new TextEncoder().encode(header.padEnd(Math.ceil(header.length / 4) * 4));
	const words = [
		points.map(([lon]) => Math.min(65535, Math.round(((lon + 180) / 360) * 65536))),
		points.map(([, lat]) => Math.min(65535, Math.round(((lat + 90) / 180) * 65536)))
	];
	const body = [
		...words.flatMap((w) => [...w.map((v) => v >> 8), ...w.map((v) => v & 255)]),
		...points.map(([, , off, region]) => (region << 1) | off)
	];
	const out = new Uint8Array(8 + text.length + body.length);
	out.set(new TextEncoder().encode('HWCP'));
	new DataView(out.buffer).setUint32(4, text.length, true);
	out.set(text, 8);
	out.set(body, 8 + text.length);
	return out.buffer;
}

describe('the decoder', () => {
	const buffer = pack([
		[77.2, 28.6, 1, 1],
		[121.5, 25, 0, 0],
		[-70.7, -33.4, 1, 0],
		[-180, 90, 0, 1]
	]);

	it('finds every point where the program put it, those who are offline last', () => {
		const map = readPeople(buffer);
		expect([map.count, map.online, map.offline, map.each]).toEqual([4, 2, 2, 1_000_000]);
		expect([...map.region]).toEqual([0, 1, 1, 0]);
		const order = [
			[25, 121.5, 0],
			[90, -180, 0],
			[28.6, 77.2, 1],
			[-33.4, -70.7, 1]
		] as const;
		order.forEach(([lat, lon, offline], i) => {
			const p = new Vector3().fromArray(map.points, i * 4);
			// Half a step of 360° / 65,536 is 306 m on the ground.
			expect(p.distanceTo(geoToUnit(lat, lon)) * EARTH_RADIUS).toBeLessThan(400);
			expect(map.points[i * 4 + 3]).toBe(offline);
		});
	});

	it('refuses what is not whole or does not add up', () => {
		expect(() => readPeople(buffer.slice(0, -1))).toThrow('not complete');
		expect(() => readPeople(new ArrayBuffer(64))).toThrow('not a map of people');
		const wrong = buffer.slice(0);
		new Uint8Array(wrong)[wrong.byteLength - 1]! ^= 1;
		expect(() => readPeople(wrong)).toThrow('does not add up');
	});
});

describe('the people of the world', () => {
	const file = readFileSync(FILE);
	const map = readPeople(file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer);
	const itu = traffic.offline;
	const at = Array.from({ length: map.count }, (_, i) => new Vector3().fromArray(map.points, i * 4));
	const places = at.map((p) => [Math.atan2(-p.z, p.x) / DEG, Math.asin(p.y) / DEG] as const);

	/** Points within `km` of a place, and how many of them are offline. */
	const around = (lat: number, lon: number, km: number) => {
		const middle = geoToUnit(lat, lon);
		const near = at.flatMap((p, i) => (p.angleTo(middle) * EARTH_RADIUS < km * 1000 ? [i] : []));
		return { all: near.length, offline: near.filter((i) => i >= map.online).length };
	};

	describe('the file of people', () => {
		it('is the one that the program wrote last', () => {
			expect(file.length).toBe(summary.file.bytes);
			expect(createHash('sha256').update(file).digest('hex')).toBe(summary.file.sha256);
			expect(file.length).toBeLessThan(60_000);
		});

		it('has a point on the globe for every million people, each on a spot of its own', () => {
			expect(map.each).toBe(1_000_000);
			expect(map.points).toHaveLength(map.count * 4);
			for (const p of at) expect(Math.abs(p.length() - 1)).toBeLessThan(1e-6);
			expect(new Set(places.map((p) => p.join())).size).toBe(map.count);
		});

		it('puts those who are offline last, so that they are drawn over the others', () => {
			for (let i = 0; i < map.count; i++) expect(map.points[i * 4 + 3]).toBe(i < map.online ? 0 : 1);
		});
	});

	describe('the numbers of people', () => {
		it('are those of the ITU for the world', () => {
			const online = connected.records.find((r) => r.id === 'people-online-2026')!;
			expect(Math.abs(map.online - Number(online.value.replace(',', '')))).toBeLessThan(0.5);
			expect(map.offline).toBe(itu.worldOfflineMillionCalculated);
			expect(Math.round(map.offline / 1000)).toBe(itu.worldOfflineBillion);
		});

		it.each(Object.entries(itu.regions))('are those of the ITU for %s', (name, region) => {
			const r = map.regions.indexOf(name);
			let [online, offline] = [0, 0];
			map.region.forEach((of, i) => {
				if (of !== r) return;
				if (i < map.online) online++;
				else offline++;
			});
			expect(Math.abs(online - region.onlineMillion)).toBeLessThan(1);
			expect(offline).toBe(region.offlineMillionCalculated);
		});

		it('give every economy a point for each of its millions, and leave none out', () => {
			for (const { code, points, million, settlements } of summary.economies) {
				expect(Math.abs(points - million), code).toBeLessThan(1.5);
				expect(settlements, code).toBeGreaterThan(0);
			}
			const all = new Set(summary.economies.map((e) => e.code));
			for (const e of raw.economies) if (e.population) expect(all.has(e.code), e.code).toBe(true);
		});

		it('are those of the World Bank for the ten largest countries', () => {
			const world = raw.economies.reduce((sum, e) => sum + (e.population ?? 0), 0);
			const ten = [...raw.economies].sort((a, b) => (b.population ?? 0) - (a.population ?? 0)).slice(0, 10);
			for (const { code, population } of ten) {
				const { points } = summary.economies.find((e) => e.code === code)!;
				expect(Math.abs(points / map.count - population! / world) * 100, code).toBeLessThan(0.15);
			}
		});

		it('keep the order of the published shares within a region', () => {
			for (const region of Object.keys(itu.regions)) {
				const rows = summary.economies
					.filter((e) => e.region === region && e.publishedPercent !== null)
					.sort((a, b) => a.publishedPercent! - b.publishedPercent!);
				for (let i = 1; i < rows.length; i++)
					expect(rows[i]!.usedPercent).toBeGreaterThanOrEqual(rows[i - 1]!.usedPercent);
			}
		});
	});

	describe('where the points lie', () => {
		it('gives every continent its part of the world', () => {
			// By place alone. The line around Africa runs through the Mediterranean, the Red Sea and the oceans.
			const line = [
				[-26, 36],
				[-5.6, 35.95],
				[8, 37.8],
				[11.3, 37.5],
				[12, 35],
				[25, 33.5],
				[32.7, 31.8],
				[32.7, 29.4],
				[35.2, 26.3],
				[38, 22],
				[39.8, 18],
				[41.8, 15],
				[43.3, 12.6],
				[51.5, 12.8],
				[62, -5],
				[62, -36],
				[-26, -36]
			] as const;
			const inside = (lon: number, lat: number) =>
				line.reduce((odd, [x, y], i) => {
					const [u, v] = line.at(i - 1)!;
					return y > lat !== v > lat && lon < ((u - x) * (lat - y)) / (v - y) + x ? !odd : odd;
				}, false);
			const found = { Africa: 0, America: 0, Oceania: 0, Eurasia: 0 };
			for (const [lon, lat] of places) {
				if (inside(lon, lat)) found.Africa++;
				else if (lon < -30) found.America++;
				else if ((lon > 112 && lat < -10.6) || (lon > 141 && lat < 0)) found.Oceania++;
				else found.Eurasia++;
			}
			const group = (continent: string) =>
				continent.includes('America')
					? 'America'
					: continent === 'Africa' || continent === 'Oceania'
						? continent
						: 'Eurasia';
			const wanted = { Africa: 0, America: 0, Oceania: 0, Eurasia: 0 };
			for (const e of raw.economies) wanted[group(e.continent)] += e.population ?? 0;
			const world = Object.values(wanted).reduce((a, b) => a + b);
			for (const name of Object.keys(found) as (keyof typeof found)[])
				expect(Math.abs(found[name] / map.count - wanted[name] / world) * 100, name).toBeLessThan(0.4);
		});

		it('puts none into the sea, by the coast that the globe is drawn with', async () => {
			// The program looks at land in cells of 1.9 km and finds none in the sea.
			expect(summary.checks.pointsInTheSea).toBe(0);
			// The map holds the distance to the shore, 128 at the shore, land above. A pixel is 10 km.
			const { data, info } = await sharp('static/assets/textures/globe-coast-4k.webp')
				.extractChannel(0)
				.raw()
				.toBuffer({ resolveWithObject: true });
			const land = (x: number, y: number) =>
				data[Math.min(info.height - 1, Math.max(0, y)) * info.width + ((x + info.width) % info.width)]! >=
				128;
			const wet = places.filter(([lon, lat]) => {
				const x = Math.floor(((lon + 180) / 360) * info.width);
				const y = Math.floor(((90 - lat) / 180) * info.height);
				for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (land(x + i, y + j)) return false;
				return true;
			});
			// Six stand on islands that this map is too coarse to show, each far smaller than a country.
			const islands = [
				[91.5, 22.5],
				[79.3, 9.3],
				[128.9, 27.8],
				[123.7, 11.2],
				[-65.3, 18.3],
				[34.7, -12.1]
			] as const;
			for (const [lon, lat] of wet)
				expect(
					islands.some(([x, y]) => Math.hypot(x - lon, y - lat) < 0.3),
					`${lon} ${lat}`
				).toBe(true);
		});

		it('gives a large city about as many points as it has millions', () => {
			// Millions as GeoNames lists them. Within 50 km there are people around the city too.
			for (const [name, lat, lon, million] of [
				['Istanbul', 41.01, 28.95, 15.7],
				['Kinshasa', -4.33, 15.31, 16],
				['Karachi', 24.86, 67.01, 11.6],
				['Lagos', 6.45, 3.39, 15.4],
				['Moscow', 55.75, 37.62, 10.4],
				['Sao Paulo', -23.55, -46.63, 12.4]
			] as const) {
				const { all } = around(lat, lon, 50);
				expect(all, name).toBeGreaterThan(0.95 * million);
				expect(all, name).toBeLessThan(1.5 * million);
			}
		});

		it('is dense where many live and empty where nobody does, so it does not follow the land', () => {
			expect(summary.checks.squaresOfTenDegreesMisplacedPercent).toBeLessThan(2);
			// The plain of the Ganges, the delta of the Nile, Java; the Sahara, Amazonia, inner Australia.
			for (const [lat, lon] of [
				[25.5, 83],
				[30.5, 31.2],
				[-7.2, 110]
			] as const)
				expect(around(lat, lon, 250).all).toBeGreaterThan(40);
			for (const [lat, lon] of [
				[22.5, 10],
				[-4, -67],
				[-24, 128]
			] as const)
				expect(around(lat, lon, 400).all).toBeLessThan(4);
		});

		it('lays those who are offline among the others of their country', () => {
			const { all, offline } = around(22, 79, 900);
			const india = summary.economies.find((e) => e.code === 'IND')!;
			expect(Math.abs(offline / all - india.offline / india.points)).toBeLessThan(0.05);
		});
	});
});

describe('the actor', () => {
	const scene = new Scene();
	const people = new People(scene);
	const map = readPeople(
		pack(Array.from({ length: 300 }, (_, i) => [i - 150, (i % 120) - 60, i % 4 ? 0 : 1, 0]))
	);
	people.set(map);
	const points = scene.children[0] as Points;
	const uniforms = (points.material as ShaderMaterial).uniforms;
	const view = (width: number, height: number, dist: number) => {
		const v = new View();
		Object.assign(v, { width, height, dpr: 2 });
		v.update({ focus: new Vector3(), dist, quat: lookFrom(globeFrame, -61, 13), shiftX: 0, shiftY: 0 });
		return v;
	};

	it('shows nothing at rest', () => {
		expect(SPACE_STILL.people).toEqual({ presence: 0, divided: 0 });
		people.update(view(1440, 900, 3e7), SPACE_STILL.people, PAPER_LIGHT);
		expect(points.visible).toBe(false);
	});

	it('draws all points in one call and changes no buffer afterwards', () => {
		const v = view(1440, 900, 3e7);
		people.update(v, { presence: 1, divided: 0 }, PAPER_LIGHT);
		expect(scene.children).toHaveLength(1);
		expect(points.geometry.drawRange.count).toBe(map.count);
		const version = (points.geometry.getAttribute('aPoint') as unknown as { version: number }).version;
		for (let t = 0; t <= 1; t += 0.05) people.update(v, { presence: 1, divided: t }, PAPER_LIGHT);
		expect((points.geometry.getAttribute('aPoint') as unknown as { version: number }).version).toBe(version);
	});

	it('makes the points smaller on a small globe', () => {
		people.update(view(1440, 900, 3e7), { presence: 1, divided: 1 }, PAPER_LIGHT);
		const large = uniforms.uScale!.value as number;
		people.update(view(390, 844, 6e7), { presence: 1, divided: 1 }, PAPER_LIGHT);
		expect(uniforms.uScale!.value).toBeLessThan(large);
	});

	it('keeps every ring at its part of a small globe', () => {
		const globe = (v: View) => EARTH_RADIUS / v.metresPerPixel(v.position.length());
		const ring = (v: View) => {
			people.update(v, { presence: 1, divided: 1 }, PAPER_LIGHT);
			return (uniforms.uRing!.value as number) / globe(v);
		};
		const [near, far] = [view(390, 844, 4.2e7), view(390, 844, 5.8e7)];
		expect(globe(near)).toBeLessThan(350);
		expect(ring(far)).toBeCloseTo(ring(near), 6);
	});

	it('is there at every moment between paper and night', () => {
		const v = view(1440, 900, 3e7);
		for (const night of [0, 0.25, 0.5, 0.75, 1]) {
			people.update(v, { presence: 1, divided: 1 }, { ...PAPER_LIGHT, night });
			expect(points.visible).toBe(true);
			expect(uniforms.uPresence!.value).toBe(1);
			expect(uniforms.uNight!.value).toBe(night);
		}
	});
});
