/** What "Internet from space" draws in the sky: the Sun, the way into night, points and the pointer. */
import { readFileSync } from 'node:fs';
import { Color, type Points, Scene, type ShaderMaterial, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { FASTEST, Population } from '../../src/lib/engine/actors/catalogue';
import { Heavens } from '../../src/lib/engine/actors/space';
import { PALETTE } from '../../src/lib/engine/palette';
import { TIERS } from '../../src/lib/engine/quality';
import { dusk, inkAt, NIGHT, PAPER_LIGHT, skyColor, sunDirection } from '../../src/lib/engine/shaders/space';
import { View } from '../../src/lib/engine/view';
import { EARTH_RADIUS } from '../../src/lib/physics/facts';
import { readSky, type Sky } from '../../src/lib/space/catalog';
import { siderealAngle } from '../../src/lib/space/frames';
import { type Catalogue, SPACE_STILL } from '../../src/lib/space/state';
import { globeFrame, ORIGIN } from '../../src/lib/world/layout';
import { DEG, geoToUnit, lookFrom } from '../../src/lib/world/math';

/** Relative luminance and the ratio of contrast as WCAG 2 defines them. */
const luminance = (c: Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const contrast = (a: Color, b: Color) => {
	const [x, y] = [luminance(a), luminance(b)];
	return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

describe('the Sun', () => {
	// NASA/JPL Horizons, DE441, retrieved 2026-12-17, https://ssd.jpl.nasa.gov/api/horizons.api
	// Seen from the middle of the Earth: apparent right ascension and declination (quantity 2, degrees).
	const published: [string, number, number][] = [
		['2000-01-01T12:00:00Z', 281.27838, -23.03243],
		['2024-01-01T00:00:00Z', 280.92095, -23.05847],
		['2026-02-11T06:00:00Z', 324.86425, -14.0097],
		['2026-03-20T12:00:00Z', 359.89484, -0.04549],
		['2026-06-19T18:00:00Z', 88.335, 23.42915],
		['2026-11-03T12:00:00Z', 218.6521, -15.15095],
		['2026-12-17T00:00:00Z', 264.60232, -23.34477]
	];

	it('stands within 0.02° of where Horizons says', () => {
		for (const [when, right, declination] of published) {
			const unix = Date.parse(when) / 1000;
			const sun = sunDirection(unix, new Vector3());
			expect(sun.length()).toBeCloseTo(1, 9);
			const there = geoToUnit(declination, right - siderealAngle(unix) / DEG);
			expect(sun.angleTo(there) / DEG, when).toBeLessThan(0.02);
		}
	});

	it('stands above the right place on the ground', () => {
		// The same source, from the Sun: the place above which it stands (quantity 15). Horizons gives it
		// for the light that left the Earth 8.1849 minutes earlier, and its latitude on the flattened Earth.
		const [lon, lat] = [181.008327, -23.484889];
		const sun = sunDirection((Date.parse('2026-12-17T00:00:00Z') - 8.1848637 * 60_000) / 1000, new Vector3());
		const central = Math.atan((1 - 1 / 298.257) ** 2 * Math.tan(lat * DEG)) / DEG;
		expect(sun.angleTo(geoToUnit(central, lon)) / DEG).toBeLessThan(0.02);
	});
});

describe('from paper to night', () => {
	it('begins with the paper of the other parts and ends near black, but not in black', () => {
		expect(skyColor(0, new Color()).getHexString()).toBe(PALETTE.paper.slice(1));
		const end = skyColor(1, new Color());
		expect(end.getHexString()).toBe(NIGHT.space.slice(1));
		expect(luminance(end)).toBeGreaterThan(0.002);
		expect(luminance(end)).toBeLessThan(0.006);
		expect(end.b).toBeGreaterThan(end.r);
	});

	it('grows darker in even steps', () => {
		const tone = (k: number) => Math.cbrt(luminance(skyColor(k, new Color())));
		const whole = tone(0) - tone(1);
		for (let k = 0; k < 1; k += 0.05) {
			const step = (tone(k) - tone(k + 0.05)) / whole;
			expect(step).toBeGreaterThan(0.02);
			expect(step).toBeLessThan(0.09);
		}
	});

	it('changes the ink of the interface where both inks can be read', () => {
		const middle = skyColor(0.5, new Color());
		expect(contrast(middle, new Color(PALETTE.ink))).toBeGreaterThan(3.8);
		expect(contrast(middle, new Color(NIGHT.ink))).toBeGreaterThan(3.8);
	});

	it('gives back the colours themselves at both ends', () => {
		const [a, b] = [new Color(0.1, 0.2, 0.3), new Color(0.9, 0.5, 0.01)];
		expect(dusk(a, b, 0, new Color()).equals(a)).toBe(true);
		expect(dusk(a, b, 1, new Color()).equals(b)).toBe(true);
	});

	it('lets points go out at dusk instead of taking the tone of the sky', () => {
		expect(inkAt(0)).toEqual({ light: false, strength: 1 });
		expect(inkAt(1)).toEqual({ light: true, strength: 1 });
		expect(inkAt(0.5).strength).toBe(0);
	});

	it('keeps the signal readable on land, sea and sky', () => {
		const signal = new Color(NIGHT.data);
		expect(contrast(signal, new Color(NIGHT.space))).toBeGreaterThan(6);
		expect(contrast(signal, new Color(NIGHT.deep))).toBeGreaterThan(4.5);
	});
});

describe('the surroundings', () => {
	it('give everybody the same light and ask for no stars by themselves', () => {
		const scene = new Scene();
		const heavens = new Heavens(scene, Date.parse('2026-12-16T16:00:00Z'));
		const { light } = heavens;
		heavens.update(view(30, 10, 3e7), { night: 1, clock: 8 * 3600 });
		expect(heavens.light).toBe(light);
		expect(light.night).toBe(1);
		expect(light.sun.equals(sunDirection(Date.parse('2026-12-17T00:00:00Z') / 1000, new Vector3()))).toBe(
			true
		);
		expect((scene.children[0] as Points).visible).toBe(false);
		heavens.update(view(30, 10, 3e7), { night: 1, clock: 0, stars: 1 });
		expect((scene.children[0] as Points).visible).toBe(true);
	});

	it('put the stars where they are: the pole star over the north, Sirius where its hour angle says', () => {
		const scene = new Scene();
		const heavens = new Heavens(scene, Date.parse('2026-12-16T16:00:00Z'));
		heavens.update(view(30, 10, 3e7), { night: 1, clock: 0, stars: 1 });
		const points = scene.children[0] as Points;
		const at = points.geometry.getAttribute('position');
		const flux = points.geometry.getAttribute('aFlux');
		const turn = (points.material as ShaderMaterial).uniforms.uTurn!.value;
		const place = (i: number) => new Vector3().fromBufferAttribute(at, i).applyMatrix3(turn);
		const list = Array.from({ length: at.count }, (_, i) => i);
		const brightest = list.reduce((a, b) => (flux.getX(b) > flux.getX(a) ? b : a));
		// Greenwich sidereal time of that moment, 21 h 41 m 21 s, less the right ascension of Sirius, 6 h 46 m 21 s.
		expect(place(brightest).angleTo(geoToUnit(-16.746, 101.588 - 325.34)) / DEG).toBeLessThan(0.1);
		const north = Math.min(...list.map((i) => place(i).angleTo(new Vector3(0, 1, 0)) / DEG));
		expect(north).toBeLessThan(0.7);
		expect(list.length).toBeGreaterThan(900);
	});
});

/** A view of the whole globe from above a place. */
function view(lat: number, lon: number, altitude: number, width = 1440, height = 900): View {
	const v = new View();
	Object.assign(v, { width, height, dpr: 1 });
	v.update({
		focus: ORIGIN.clone(),
		dist: EARTH_RADIUS + altitude,
		quat: lookFrom(globeFrame, -lon, lat),
		shiftX: 0.1,
		shiftY: -0.05
	});
	return v;
}

describe('the satellites of the catalogue', () => {
	let sky: Sky;
	let population: Population;
	const scene = new Scene();
	const show = (over: Partial<Catalogue> = {}): Catalogue => ({ ...SPACE_STILL.sky, presence: 1, ...over });
	const v = view(18, 150, 3e7);

	beforeAll(() => {
		const file = readFileSync('static/data/space/satellites.bin');
		sky = readSky(file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer);
		population = new Population(scene, TIERS.low);
		population.set(sky.elements);
	});

	it('are all drawn, on the lowest quality too, in one call', () => {
		population.update(v, show(), 0, PAPER_LIGHT);
		const shown = scene.children.filter((o) => o.visible);
		expect(shown).toHaveLength(1);
		expect((shown[0] as Points).geometry.drawRange.count).toBe(sky.count);
	});

	it('cost the main thread nothing that grows with their number', () => {
		const points = scene.children.find((o) => o.visible) as Points;
		const before = Object.values(points.geometry.attributes).map((a) =>
			'data' in a ? a.data.version : a.version
		);
		for (let t = 0; t < 100; t++)
			population.update(v, show({ starlink: t / 100, rest: 0.2 }), t * 60, PAPER_LIGHT);
		const after = Object.values(points.geometry.attributes).map((a) =>
			'data' in a ? a.data.version : a.version
		);
		expect(after).toEqual(before);
	});

	/** The first satellite in front of the Earth and well inside the picture. */
	const visible = (clock: number, from = 0) => {
		const p = new Vector3();
		for (let i = from; i < sky.count; i++) {
			population.positionOf(i, clock, p);
			const s = v.project(p, new Vector3());
			if (!v.behindEarth(p) && s.z > 0 && s.x > 100 && s.x < 1300 && s.y > 100 && s.y < 800) return { i, s };
		}
		throw new Error('none');
	};

	it('are found by the pointer, also while time runs fast', () => {
		for (const clock of [0, 600, 5000, 5060]) {
			population.update(v, show(), clock, PAPER_LIGHT);
			for (const from of [0, 4000, 12_000]) {
				const { i, s } = visible(clock, from);
				const found = population.pick(v, s.x, s.y);
				const p = population.positionOf(found, clock, new Vector3());
				const at = v.project(p, new Vector3());
				// Two can stand in the same place of the picture: then either may be meant.
				expect(Math.hypot(at.x - s.x, at.y - s.y)).toBeLessThan(0.5);
				expect(found === i || Math.hypot(at.x - s.x, at.y - s.y) < 0.5).toBe(true);
			}
		}
	});

	it('are the same by the pointer as by asking each of them', () => {
		population.update(v, show(), 1234, PAPER_LIGHT);
		for (const [x, y] of [
			[700, 400],
			[900, 620],
			[520, 300],
			[1200, 90]
		] as const) {
			let best = -1;
			let nearest = 12;
			for (let i = 0; i < sky.count; i++) {
				const p = population.positionOf(i, 1234, new Vector3());
				const s = v.project(p, new Vector3());
				const d = Math.hypot(s.x - x, s.y - y);
				if (s.z > 0 && d < nearest && !v.behindEarth(p)) [best, nearest] = [i, d];
			}
			expect(population.pick(v, x, y)).toBe(best);
		}
	});

	it('never fly faster than the pointer takes for granted', () => {
		const [p, q] = [new Vector3(), new Vector3()];
		let fastest = 0;
		for (let i = 0; i < sky.count; i++) {
			// Circular orbits stay below 8 km/s; only long ones can come near the limit.
			if (sky.elements[i * 12 + 1]! < 0.1) continue;
			for (let t = -21_600; t < 21_600; t += 120) {
				population.positionOf(i, t, p);
				fastest = Math.max(fastest, p.distanceTo(population.positionOf(i, t + 1, q)));
			}
		}
		expect(fastest).toBeGreaterThan(12_000);
		expect(fastest).toBeLessThan(FASTEST);
	});

	it('are found exactly from places that are partly old', () => {
		const p = new Vector3();
		const s = new Vector3();
		for (let k = 0; k < 24; k++) {
			const clock = 9000 + k * 10;
			const [x, y] = [420 + k * 25, 250 + ((k * 137) % 400)];
			population.update(v, show(), clock, PAPER_LIGHT);
			let best = -1;
			let nearest = 12;
			for (let i = 0; i < sky.count; i++) {
				v.project(population.positionOf(i, clock, p), s);
				const d = Math.hypot(s.x - x, s.y - y);
				if (s.z > 0 && d < nearest && !v.behindEarth(p)) [best, nearest] = [i, d];
			}
			expect(population.pick(v, x, y)).toBe(best);
		}
	});

	it('are not found through the Earth, nor when their group has receded', () => {
		const p = new Vector3();
		population.update(v, show(), 0, PAPER_LIGHT);
		let tested = 0;
		for (let i = 0; i < sky.count && tested < 40; i++) {
			population.positionOf(i, 0, p);
			if (!v.behindEarth(p)) continue;
			const s = v.project(p, new Vector3());
			expect(population.pick(v, s.x, s.y, 3)).not.toBe(i);
			tested++;
		}
		population.update(v, show({ navigation: 1, rest: 0.05 }), 0, PAPER_LIGHT);
		for (let x = 300; x < 1200; x += 60) {
			const i = population.pick(v, x, 420, 30);
			if (i >= 0) expect(sky.groups[i]! & 1).toBe(1);
		}
		population.update(v, show({ presence: 0 }), 0, PAPER_LIGHT);
		expect(population.pick(v, 700, 400, 50)).toBe(-1);
	});

	it('say where the chosen one is, for its label', () => {
		const { i, s } = visible(300);
		population.update(v, show({ chosen: i, path: 1, track: 1 }), 300, PAPER_LIGHT);
		expect(population.mark).toMatchObject({ strength: 1, behind: false });
		expect(population.mark.x).toBeCloseTo(s.x, 6);
		expect(population.mark.y).toBeCloseTo(s.y, 6);
		expect(scene.children.filter((o) => o.visible)).toHaveLength(4);
		population.update(v, show(), 300, PAPER_LIGHT);
		expect(population.mark.strength).toBe(0);
	});

	it('give the lines of the chosen one the orbit at the moment that is shown', () => {
		const { i } = visible(0);
		for (const clock of [0, 20_000, -20_000]) {
			population.update(v, show({ chosen: i, path: 1 }), clock, PAPER_LIGHT);
			const line = scene.children.find((o) => o.visible && 'isMesh' in o) as unknown as {
				material: ShaderMaterial;
			};
			const { uA, uB, uC } = line.material.uniforms as Record<string, { value: { toArray(): number[] } }>;
			const own = new Population(new Scene(), TIERS.low);
			own.set(new Float32Array([...uA!.value.toArray(), ...uB!.value.toArray(), ...uC!.value.toArray()]));
			const apart = own
				.positionOf(0, 0, new Vector3())
				.distanceTo(population.positionOf(i, clock, new Vector3()));
			expect(apart).toBeLessThan(20);
		}
	});
});
