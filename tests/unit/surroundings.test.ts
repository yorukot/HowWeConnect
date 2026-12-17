import { readFileSync, statSync } from 'node:fs';
import { Color, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { type Picked, pickClouds, reachOf } from '../../src/lib/engine/actors/clouds';
import { gridOf, sheetGeometry, sightOf, wakeGeometry } from '../../src/lib/engine/actors/sea';
import { type Tier, TIERS } from '../../src/lib/engine/quality';
import { CLOUD_BASE, cloudShare, makeNadir, nadirOf, readField } from '../../src/lib/engine/shaders/cover';
import { airColumn, airUniforms, setAir, skyColor, throughAir } from '../../src/lib/engine/shaders/haze';
import { OPEN_SEA, setWaves, waveAt, waveShare, waveUniforms } from '../../src/lib/engine/shaders/waves';
import { View } from '../../src/lib/engine/view';
import { EARTH_RADIUS } from '../../src/lib/physics/facts';
import {
	blendBearing,
	blendSurroundings,
	CALM_AIR,
	cloneSurroundings,
	hidesMap,
	naturalAt,
	placeOf,
	sunOf,
	type Surroundings
} from '../../src/lib/remote/surroundings';
import { lookFrom } from '../../src/lib/world/math';

const MAPS = new URL('../../static/assets/textures/', import.meta.url);
const field = (() => {
	const file = readFileSync(new URL('cloud-field.bin', MAPS));
	return readField(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
})();

/** A camera over the resting place, looking from a compass bearing and an elevation. */
function viewFrom(height: number, azimuth: number, elevation: number, width = 1440, high = 900): View {
	const place = placeOf(CALM_AIR);
	const view = new View();
	Object.assign(view, { width, height: high });
	const quat = lookFrom(place, azimuth, elevation, 0);
	const dist = Math.min(height, 1000);
	const eye = place.up.clone().multiplyScalar(EARTH_RADIUS + height);
	const focus = eye.sub(new Vector3(0, 0, dist).applyQuaternion(quat));
	view.update({ focus, dist, quat: new Quaternion().copy(quat), shiftX: 0, shiftY: 0 });
	return view;
}
const nature: Surroundings = { ...cloneSurroundings(CALM_AIR), natural: 1 };

describe('the numbers of the surroundings', () => {
	it('rest as a map on paper', () => {
		expect(CALM_AIR.natural).toBe(0);
		expect(hidesMap(CALM_AIR, 100)).toBe(false);
	});

	it('blend from one end to the other, also into one of the two', () => {
		const b = { ...cloneSurroundings(nature), clouds: 1, sunHeight: 20, waves: 1 };
		const half = blendSurroundings(CALM_AIR, b, 0.5, cloneSurroundings(CALM_AIR));
		expect(half.natural).toBeCloseTo(0.5);
		expect(half.clouds).toBeCloseTo(0.75);
		expect(half.sunHeight).toBeCloseTo(30);
		expect(blendSurroundings(CALM_AIR, b, 0, cloneSurroundings(b))).toEqual(CALM_AIR);
		expect(blendSurroundings(CALM_AIR, b, 1, cloneSurroundings(CALM_AIR))).toEqual(b);
		const into = cloneSurroundings(CALM_AIR);
		expect(blendSurroundings(into, b, 0.5, into)).toEqual(half);
	});

	it('turn bearings the short way', () => {
		expect(blendBearing(350, 10, 0.5)).toBeCloseTo(0);
		expect(blendBearing(10, 350, 0.25)).toBeCloseTo(5);
		expect(blendBearing(90, 180, 0.5)).toBeCloseTo(135);
	});

	it('never move waves, clouds or a ship to another ocean, but change them at once', () => {
		const far: Surroundings = { ...cloneSurroundings(nature), lat: -78.5, lon: -165, wake: 1 };
		const near = { ...cloneSurroundings(nature), wake: 1 };
		const out = cloneSurroundings(nature);
		for (const t of [0.1, 0.4, 0.49]) expect(blendSurroundings(near, far, t, out).lat).toBe(38);
		for (const t of [0.51, 0.9]) expect(blendSurroundings(near, far, t, out).lat).toBe(-78.5);
		expect(blendSurroundings(near, far, 0.5, out).wake).toBeCloseTo(0);
	});

	it('let a ship sail on when the sea stays the same', () => {
		const a = { ...cloneSurroundings(nature), wake: 1 };
		const b = cloneSurroundings(a);
		b.ship.x = 100;
		const out = blendSurroundings(a, b, 0.5, cloneSurroundings(a));
		expect(out.ship.x).toBeCloseTo(50);
		expect(out.wake).toBe(1);
	});

	it('hand over from map to nature between 600 km and 40 km, evenly', () => {
		expect(naturalAt(600_000)).toBe(0);
		expect(naturalAt(35_786_000)).toBe(0);
		expect(naturalAt(40_000)).toBe(1);
		expect(naturalAt(5)).toBe(1);
		// Where the land has a picture of its own, the map comes later.
		expect(naturalAt(100_000, 110_000)).toBe(1);
		expect(naturalAt(600_000, 110_000)).toBe(0);
		let before = 1;
		for (let h = 40_000; h < 600_000; h *= 1.05) {
			const k = naturalAt(h);
			expect(k).toBeLessThanOrEqual(before);
			expect(before - k).toBeLessThan(0.05);
			before = k;
		}
	});

	it('put the sun where bearing and height say', () => {
		const { up, east, north } = placeOf(CALM_AIR);
		const sun = sunOf({ ...CALM_AIR, sunBearing: 90, sunHeight: 30 });
		expect(sun.length()).toBeCloseTo(1);
		expect(sun.dot(up)).toBeCloseTo(0.5);
		expect(sun.dot(east)).toBeCloseTo(Math.cos(Math.PI / 6));
		expect(sun.dot(north)).toBeCloseTo(0);
	});
});

describe('waves', () => {
	it('have the significant height that is asked for', () => {
		const w = new Vector3();
		for (const height of [0.5, 2]) {
			let sum = 0;
			let n = 0;
			for (let x = 0; x < 2500; x += 11)
				for (let z = 0; z < 2500; z += 11, n++) sum += waveAt({ ...OPEN_SEA, height }, x, z, 3, w).x ** 2;
			expect(4 * Math.sqrt(sum / n)).toBeCloseTo(height, 1);
		}
	});

	it('have slopes that belong to their height', () => {
		const e = 1e-3;
		for (const [x, z, t] of [
			[3, 4, 0],
			[-812, 95, 7.5],
			[40_000, -9000, 100]
		] as const) {
			const at = (a: number, b: number) => waveAt(OPEN_SEA, a, b, t, new Vector3()).x;
			const w = waveAt(OPEN_SEA, x, z, t, new Vector3());
			expect(w.y).toBeCloseTo((at(x + e, z) - at(x - e, z)) / (2 * e), 4);
			expect(w.z).toBeCloseTo((at(x, z + e) - at(x, z - e)) / (2 * e), 4);
		}
	});

	it('are the same in what the shader is given, wherever it counts from', () => {
		// The body of the GLSL function, line by line.
		const shader = (u: ReturnType<typeof waveUniforms>, px: number, pz: number) => {
			const sum = new Vector3();
			for (const w of u.uWave.value) {
				const steep = Math.hypot(w.x, w.z) * w.y;
				const phase = w.x * px + w.z * pz + w.w;
				const [s, c] = [Math.sin(phase), Math.cos(phase)];
				sum.x += w.y * (c + 0.5 * steep * (2 * c * c - 1));
				sum.y -= w.x * w.y * s * (1 + 2 * steep * c);
				sum.z -= w.z * w.y * s * (1 + 2 * steep * c);
			}
			return sum;
		};
		const u = waveUniforms();
		for (const [x0, z0] of [
			[0, 0],
			[51_234.5, -820_000]
		] as const) {
			setWaves(u, OPEN_SEA, x0, z0, 42);
			const a = shader(u, 12.5, -7.25);
			const b = waveAt(OPEN_SEA, x0 + 12.5, z0 - 7.25, 42, new Vector3());
			expect(a.distanceTo(b)).toBeLessThan(1e-6);
		}
	});

	it('calm down towards a beach', () => {
		expect(waveShare(OPEN_SEA, 0)).toBe(0);
		expect(waveShare(OPEN_SEA, 4000)).toBe(1);
		expect(waveShare(OPEN_SEA, 1)).toBeLessThan(waveShare(OPEN_SEA, 2));
	});
});

describe('air', () => {
	const air = airUniforms();
	const up = placeOf(CALM_AIR).up;
	const at = (height: number, elevation: number) => {
		const view = viewFrom(height, 180, -elevation);
		setAir(air, view, nature);
		return skyColor(air, view.back.clone().negate(), new Color());
	};
	const light = (c: Color) => 0.3 * c.r + 0.6 * c.g + 0.1 * c.b;

	it('weighs as much as theory says', () => {
		expect(airColumn(8000, 0, 1)).toBeGreaterThan(7700);
		expect(airColumn(8000, 0, 1)).toBeLessThan(8100);
		// About 38 times as much at the horizon as overhead.
		expect(airColumn(8000, 0, 0) / airColumn(8000, 0, 1)).toBeGreaterThan(33);
		expect(airColumn(8000, 0, 0) / airColumn(8000, 0, 1)).toBeLessThan(40);
		expect(airColumn(8000, 600_000, 0.5)).toBeLessThan(1e-20);
	});

	it('is pale at the horizon and blue overhead, deeper from higher up', () => {
		const horizon = at(10, 0.5);
		const overhead = at(10, 85);
		const cruising = at(10_668, 45);
		expect(light(horizon)).toBeGreaterThan(light(overhead));
		expect(overhead.b / overhead.r).toBeGreaterThan(horizon.b / horizon.r + 0.3);
		expect(light(cruising)).toBeLessThan(0.6 * light(overhead));
		expect(cruising.b / cruising.r).toBeGreaterThan(overhead.b / overhead.r);
	});

	it('hides what is far away in the colour of the sky behind it', () => {
		const view = viewFrom(10, 180, 0);
		setAir(air, view, nature);
		const ahead = view.back.clone().negate();
		const black = new Color(0, 0, 0);
		const near = throughAir(air, black, ahead.clone().multiplyScalar(200));
		const far = throughAir(air, black, ahead.clone().multiplyScalar(11_000));
		const sky = skyColor(air, ahead, new Color());
		expect(light(near)).toBeLessThan(0.05);
		expect(light(far)).toBeGreaterThan(0.4 * light(sky));
		expect(light(far)).toBeLessThan(light(sky));
	});

	it('changes nothing as long as the map is shown', () => {
		const view = viewFrom(10, 180, 0);
		setAir(air, view, CALM_AIR);
		const c = throughAir(air, new Color(0.2, 0.4, 0.6), up.clone().multiplyScalar(-9000));
		expect([c.r, c.g, c.b]).toEqual([0.2, 0.4, 0.6]);
	});
});

describe('the sheet of the sea', () => {
	const shapes = [
		[1440, 900],
		[390, 844],
		[2560, 720]
	] as const;

	it('covers every point of the sea that is in the picture', () => {
		const ray = new Vector3();
		for (const [w, h] of shapes)
			for (const height of [5, 100, 3000, 10_668, 100_000, 500_000])
				for (const elevation of [90, 60, 25, 8, 0, -5]) {
					const view = viewFrom(height, 37, elevation, w, h);
					const nadir = nadirOf(view, nature, makeNadir());
					const sight = sightOf(view, nadir, height);
					const half = Math.tan((14 * Math.PI) / 180);
					for (let i = 0; i <= 12; i++)
						for (let j = 0; j <= 12; j++) {
							ray
								.copy(view.back)
								.negate()
								.addScaledVector(view.right, ((i / 6 - 1) * half * w) / h)
								.addScaledVector(view.up, (j / 6 - 1) * half)
								.normalize();
							const down = -ray.dot(nadir.up);
							const r = EARTH_RADIUS + height;
							const disc = EARTH_RADIUS ** 2 - r * r * (1 - down * down);
							if (down <= 0 || disc <= 0) continue;
							const d = r * down - Math.sqrt(disc);
							const p = nadir.up.clone().multiplyScalar(r).addScaledVector(ray, d).normalize();
							const arc = Math.acos(Math.min(1, p.dot(nadir.up))) * EARTH_RADIUS;
							expect(sight, `${height} ${elevation}`).not.toBeNull();
							const bearing = Math.atan2(ray.dot(nadir.east), -ray.dot(nadir.south));
							const off = Math.abs(((((bearing - sight!.turn) * 180) / Math.PI + 540) % 360) - 180);
							expect(arc).toBeLessThanOrEqual(sight!.to * 1.001);
							if (sight!.spread < Math.PI) {
								expect(off).toBeLessThanOrEqual((sight!.spread * 180) / Math.PI + 1e-6);
								expect(arc).toBeGreaterThanOrEqual(sight!.from);
							}
						}
				}
	});

	it('is not drawn when only sky is seen', () => {
		const view = viewFrom(100, 0, -40);
		expect(sightOf(view, nadirOf(view, nature, makeNadir()), 100)).toBeNull();
	});
});

describe('low clouds', () => {
	const picked = (): Picked => ({
		at: new Float32Array(20_000),
		look: new Float32Array(10_000),
		count: 0,
		found: 0,
		inside: 0
	});
	const over = { x: 0, z: 0, height: 9000, time: 0, far: 60_000, smallest: 0, limit: 5000, seen: () => true };

	it('are none, some or many, as the cover says', () => {
		expect(cloudShare(1, 0)).toBe(0);
		const counts = [0, 0.25, 0.5, 1].map((clouds) => {
			const out = picked();
			pickClouds(field, { ...nature, clouds }, { ...over, far: 40_000 }, out);
			return out.count;
		});
		expect(counts[0]).toBe(0);
		for (let i = 1; i < counts.length; i++) expect(counts[i]).toBeGreaterThan(counts[i - 1]!);
	});

	it('are drawn from far to near and always the same at the same time', () => {
		const [a, b] = [picked(), picked()];
		for (const out of [a, b]) pickClouds(field, nature, { ...over, x: 1234, z: -99, time: 55 }, out);
		expect(a).toEqual(b);
		let before = Infinity;
		for (let i = 0; i < a.count; i++) {
			const d = Math.hypot(a.at[i * 4]!, a.at[i * 4 + 1]!, a.at[i * 4 + 2]!);
			// Those that are only partly there are lowered a little after sorting.
			expect(d).toBeLessThanOrEqual(before + 300);
			before = d;
		}
	});

	it('keep the nearest when there are too many', () => {
		const [few, many] = [picked(), picked()];
		pickClouds(field, nature, { ...over, limit: 100 }, few);
		pickClouds(field, nature, over, many);
		expect(few.count).toBe(100);
		expect([...few.at.slice(396, 400)]).toEqual([...many.at.slice(many.count * 4 - 4, many.count * 4)]);
	});

	it('come in the order of their size, as the choice expects', () => {
		for (let i = 1; i < field.count; i++) expect(field.scale[i]).toBeLessThanOrEqual(field.scale[i - 1]!);
	});

	it('hide everything only for a camera inside one of them', () => {
		const inside = (height: number) => {
			const out = picked();
			const i = field.strength.findIndex((s, k) => s > 0.9 && k < 400);
			const at = { x: field.x[i]!, z: field.z[i]!, height: height + CLOUD_BASE };
			pickClouds(field, { ...nature, clouds: 1 }, { ...over, ...at }, out);
			return out.inside;
		};
		expect(inside(400)).toBeGreaterThan(0.8);
		expect(inside(6000)).toBe(0);
		expect(inside(-CLOUD_BASE + 10)).toBe(0);
	});
});

describe('cost', () => {
	const LIMIT: Record<Tier, number> = { high: 60_000, medium: 30_000, low: 12_000 };
	it('stays within the triangles of each tier', () => {
		for (const tier of ['high', 'medium', 'low'] as const) {
			const spec = TIERS[tier];
			const sheet = sheetGeometry(gridOf(spec)).getIndex()!.count / 3;
			const wake = wakeGeometry(gridOf(spec)).getIndex()!.count / 3;
			// The sky and the veil are one triangle each, a cloud is two.
			expect(sheet + wake + reachOf(spec).count * 2 + 2, tier).toBeLessThanOrEqual(LIMIT[tier]);
		}
	});

	it('stays within 3 MB of files', () => {
		const files = ['sea.webp', 'cloud-map.webp', 'clouds-a.webp', 'clouds-b.webp', 'cloud-field.bin'];
		const bytes = files.map((f) => statSync(new URL(f, MAPS)).size).reduce((a, b) => a + b, 0);
		expect(bytes).toBeLessThan(3e6);
	});
});
