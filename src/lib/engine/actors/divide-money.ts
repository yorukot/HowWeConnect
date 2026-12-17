/**
 * Draws the part `money` of Part 08 (`src/lib/divide/money.ts`): what USD 10 buys, as cubes of one
 * gigabyte on the globe; a month of average income as a thousand blocks on the floor of the first part;
 * and the minutes of work for a month of mobile data as clocks beside it.
 *
 * Each of the three is one or two instanced meshes in a group of its own. The instances are given in
 * the group's own metres and change only when the state does; every frame only moves the group to the
 * camera, so nothing that is drawn holds large numbers.
 */
import {
	BoxGeometry,
	BufferAttribute,
	Color,
	DynamicDrawUsage,
	Group,
	InstancedBufferAttribute,
	InstancedMesh,
	type Material,
	Matrix4,
	MeshBasicMaterial,
	MeshStandardMaterial,
	Quaternion,
	type Scene,
	Vector3
} from 'three';
import type { Money } from '../../divide/money';
import {
	ACROSS,
	aboveGround,
	BLOCK,
	blockAt,
	CLOCK,
	clockAt,
	CUBE,
	RISE,
	SOLID,
	TEN,
	targetLine,
	WORK
} from '../../divide/money-layout';
import data from '../../data/divide-cost.json';
import { EARTH_RADIUS } from '../../physics/facts';
import { FLOOR } from '../../stats/floor';
import { ORIGIN } from '../../world/layout';
import { saturate, smoothstep, surfaceFrame } from '../../world/math';
import { color, PALETTE } from '../palette';
import type { View } from '../view';
import type { DivideActor, DivideKit } from './divide-kit';

const _m = new Matrix4();
const _p = new Vector3();
const _s = new Vector3();
const _q = new Quaternion();
const _c = new Color();

/** A unit box standing on its base, with the light of a map baked into its faces: from the north-west. */
function shadedBox(
	faces: Record<'top' | 'bottom' | 'east' | 'west' | 'north' | 'south', string>
): BoxGeometry {
	const box = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
	// Faces come as +x −x +y −y +z −z; in the frame of a place x is east, y up and z south.
	const order = [faces.east, faces.west, faces.top, faces.bottom, faces.south, faces.north];
	const colours = new Float32Array(24 * 3);
	order.forEach((hex, face) => {
		_c.set(hex);
		for (let k = 0; k < 4; k++) colours.set([_c.r, _c.g, _c.b], (face * 4 + k) * 3);
	});
	box.setAttribute('color', new BufferAttribute(colours, 3));
	return box;
}

const instanced = (geometry: BoxGeometry, material: Material, count: number): InstancedMesh => {
	const mesh = new InstancedMesh(geometry, material, count);
	mesh.instanceMatrix.setUsage(DynamicDrawUsage);
	mesh.frustumCulled = false;
	mesh.count = 0;
	return mesh;
};

// ── Cubes on the globe ──────────────────────────────────────────────────────

/**
 * Frames of the empty places: four bars each, so wide across, so thick and so high, as a share of
 * the edge of a cube. Larger than a cube and dark, so that it can be seen where a cube would be small.
 */
const FRAME = { size: 1.6, bar: 0.2, high: 0.22 } as const;

class Cubes {
	readonly group = new Group();
	readonly #cubes: InstancedMesh;
	readonly #frames: InstancedMesh;
	readonly #framesMaterial: MeshBasicMaterial;
	readonly #places = TEN.map((place) => ({
		...place,
		frame: surfaceFrame(place.lat, place.lon, EARTH_RADIUS)
	}));
	#key = '';

	constructor(scene: Scene) {
		const blue = PALETTE.data;
		const geometry = shadedBox({
			top: mix(blue, PALETTE.paper, 0.5),
			north: mix(blue, PALETTE.paper, 0.12),
			west: mix(blue, PALETTE.paper, 0.22),
			south: blue,
			east: mix(blue, PALETTE.ink, 0.22),
			bottom: mix(blue, PALETTE.ink, 0.4)
		});
		const total = this.#places.reduce((sum, p) => sum + p.gb, 0);
		this.#cubes = instanced(
			geometry,
			new MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
			total
		);
		this.#framesMaterial = new MeshBasicMaterial({
			color: color('ink'),
			transparent: true,
			opacity: 0.85,
			toneMapped: false
		});
		const empty = this.#places.filter((p) => p.gb === 0).length;
		this.#frames = instanced(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), this.#framesMaterial, empty * 4);
		this.group.add(this.#cubes, this.#frames);
		this.group.visible = false;
		scene.add(this.group);
	}

	update(view: View, money: Money): void {
		const shown = money.presence * money.globe;
		this.group.visible = shown > 0.002;
		if (!this.group.visible) return;
		view.place(this.group, ORIGIN, null, view.farUnit, EARTH_RADIUS);
		const key = [shown, money.europe, money.americas, money.asia].map((x) => x.toFixed(4)).join();
		if (key === this.#key) return;
		this.#key = key;
		let n = 0;
		let f = 0;
		const unit = CUBE / EARTH_RADIUS;
		for (const place of this.#places) {
			const grown = money[place.region];
			const { east, north, up, quat } = place.frame;
			const at = (x: number, y: number, z: number) =>
				aboveGround(place.lat, place.lon, 0, _p)
					.divideScalar(EARTH_RADIUS)
					.addScaledVector(east, x * unit)
					.addScaledVector(up, y * unit)
					.addScaledVector(north, z * unit);
			if (place.gb === 0) {
				// An empty place: a square outline on the ground where the cubes would stand.
				const there = shown * smoothstep(0, 1, grown);
				// It opens out of a point as its region grows, and is not there before.
				if (there < 0.002) continue;
				const h = FRAME.high * there;
				const [e, b] = [FRAME.size * there, FRAME.bar * there];
				for (const [x, z, w, d] of [
					[0, 0.5, e + b, b],
					[0, -0.5, e + b, b],
					[0.5, 0, b, e - b],
					[-0.5, 0, b, e - b]
				] as const) {
					at(x * e, 0, z * e);
					_m.compose(_p, quat, _s.set(w * unit, Math.max(h, 1e-6) * unit, d * unit));
					this.#frames.setMatrixAt(f++, _m);
				}
				continue;
			}
			for (let i = 0; i < place.gb; i++) {
				// Each cube rises out of the ground in its turn; the last one may be on its way.
				const height = saturate(grown - i) * shown;
				if (height <= 0.001) break;
				const [x, y, z] = place.pile.at(i);
				at(x, y - 0.5, z);
				_m.compose(_p, quat, _s.set(SOLID * unit, SOLID * height * unit, SOLID * unit));
				this.#cubes.setMatrixAt(n++, _m);
			}
		}
		this.#cubes.count = n;
		this.#frames.count = f;
		this.#cubes.instanceMatrix.needsUpdate = true;
		this.#frames.instanceMatrix.needsUpdate = true;
	}

	dispose(): void {
		this.group.removeFromParent();
		for (const mesh of [this.#cubes, this.#frames]) {
			mesh.geometry.dispose();
			(mesh.material as Material).dispose();
			mesh.dispose();
		}
	}
}

// ── The thousand blocks and the clocks, on the floor ────────────────────────

/** Metal of the blocks, as the plates of "Who is using it?" show it once the print of the cover is gone. */
const METAL = '#c6c9cc';
/** What the price takes: the site's orange, a little quieter. */
const TAKEN = mix(PALETTE.accent, '#8a5a45', 0.25);
/**
 * The groups take blocks from the same corner, so each block is taken by the price in some of them:
 * the first few in all four, the last ones only in low-income economies. The more groups, the darker,
 * so that the extent of each can be seen within the larger ones. Lightness alone tells them apart.
 */
const UNITS = data.income.groups.map((g) => g.units);
const SHADES = [0.42, 0.24, 0.1, 0].map((k) => new Color(mix(TAKEN, '#ffffff', k)));
const SHADES_DARK = new Color(mix(TAKEN, PALETTE.ink, 0.12));
const shadeOf = (k: number): Color => {
	const groups = UNITS.filter((u) => u > k).length;
	return groups >= UNITS.length ? SHADES_DARK : SHADES[Math.max(0, groups - 1)]!;
};
const INK = '#2a2e33';
const DIAL = '#b9bdc1';

class Floor {
	readonly group = new Group();
	readonly #blocks: InstancedMesh;
	readonly #line: InstancedMesh;
	readonly #ticks: InstancedMesh;
	readonly #materials: Material[];
	readonly #metal = new Color(METAL);
	readonly #ink = new Color(INK);
	readonly #dial = new Color(DIAL);
	/** Minutes of each clock, in the order of `WORK`. */
	readonly #minutes = WORK.map((w) => w.minutes);
	readonly #target = targetLine(data.income.target.units);
	#key = '';

	constructor(scene: Scene, shadows: boolean) {
		const metal = new MeshStandardMaterial({ color: 0xffffff, metalness: 0.55, roughness: 0.4 });
		this.#blocks = instanced(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), metal, ACROSS * 50);
		this.#blocks.instanceColor = new InstancedBufferAttribute(new Float32Array(ACROSS * 50 * 3), 3);
		const line = new MeshBasicMaterial({ color: color('ink'), toneMapped: false });
		this.#line = instanced(new BoxGeometry(1, 1, 1), line, 1);
		const ticks = new MeshStandardMaterial({ color: 0xffffff, metalness: 0.15, roughness: 0.65 });
		const most = this.#minutes.reduce((a, b) => a + b, 0) + 60 * WORK.length;
		this.#ticks = instanced(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), ticks, most);
		this.#ticks.instanceColor = new InstancedBufferAttribute(new Float32Array(most * 3), 3);
		this.#materials = [metal, line, ticks];
		for (const mesh of [this.#blocks, this.#ticks]) {
			mesh.castShadow = shadows;
			mesh.receiveShadow = true;
		}
		this.group.add(this.#blocks, this.#line, this.#ticks);
		this.group.visible = false;
		scene.add(this.group);
	}

	set shadows(on: boolean) {
		this.#blocks.castShadow = this.#ticks.castShadow = on;
	}

	update(view: View, money: Money): void {
		const field = money.presence * money.field;
		const clocks = money.presence * money.clocks;
		this.group.visible = field > 0.002 || clocks > 0.002;
		if (!this.group.visible) return;
		view.place(this.group, FLOOR.origin, FLOOR.quat, view.nearUnit);
		// The clocks stand in two rows on tall windows, by the same rule as the pictures of the tour.
		const rows = view.width / view.height < 0.95 ? 2 : 1;
		const key = [field, money.taken, money.target * money.presence, clocks, money.minutes, rows]
			.map((x) => x.toFixed(4))
			.join();
		if (key === this.#key) return;
		this.#key = key;
		this.#field(field, money.taken, money.target * money.presence);
		this.#clocks(clocks, money.minutes, rows);
	}

	/** The blocks rise row by row from the near edge, and those that the price takes rise further. */
	#field(shown: number, taken: number, target: number): void {
		const mesh = this.#blocks;
		const count = shown > 0.002 ? ACROSS * 50 : 0;
		for (let k = 0; k < count; k++) {
			const [x, , z] = blockAt(k);
			const row = Math.floor(k / ACROSS);
			const up = smoothstep(row / 50, row / 50 + 0.35, shown * 1.35);
			const lit = saturate(taken - k);
			_p.set(x, RISE * lit, z);
			_s.set(BLOCK.width, Math.max(BLOCK.height * up, 1e-6), BLOCK.depth);
			_m.compose(_p, _q.identity(), _s);
			mesh.setMatrixAt(k, _m);
			mesh.setColorAt(k, _c.copy(this.#metal).lerp(shadeOf(k), lit));
		}
		mesh.count = count;
		mesh.instanceMatrix.needsUpdate = true;
		if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
		// The target: a thin line laid across the blocks, drawn from left to right.
		const { z, from, to, y } = this.#target;
		const drawn = shown > 0.002 ? target : 0;
		this.#line.count = drawn > 0.002 ? 1 : 0;
		if (this.#line.count) {
			const length = (to - from) * drawn;
			_m.compose(_p.set(from + length / 2, y, z), _q.identity(), _s.set(length, 0.0016, 0.0032));
			this.#line.setMatrixAt(0, _m);
			this.#line.instanceMatrix.needsUpdate = true;
		}
	}

	/**
	 * Each clock: a dial of sixty pale marks for one hour on the floor, and above it a helix of dark ones,
	 * one for every minute of work, one turn for every hour. Every fifth mark is longer, the first of
	 * every hour longest. Marks run clockwise from the far side, as on a watch that lies face up.
	 */
	#clocks(shown: number, minutes: number, rows: number): void {
		const mesh = this.#ticks;
		const { radius, rise, tick } = CLOCK;
		let n = 0;
		if (shown > 0.002)
			this.#minutes.forEach((own, i) => {
				const [cx, , cz] = clockAt(i, rows);
				const place = (m: number, y: number, length: number, colour: Color, high: number) => {
					const angle = (m / 60) * Math.PI * 2;
					const r = radius - length / 2;
					_p.set(cx + Math.sin(angle) * r, y, cz - Math.cos(angle) * r);
					_q.setFromAxisAngle(_up, -angle);
					_m.compose(_p, _q, _s.set(tick.width, high, length));
					mesh.setMatrixAt(n, _m);
					mesh.setColorAt(n++, colour);
				};
				for (let m = 0; m < 60; m++)
					place(m, 0, m % 5 ? tick.minute : tick.five, this.#dial, tick.height * 0.4 * shown);
				const wound = Math.min(own, minutes);
				for (let m = 0; m < wound; m++) {
					const length = m % 60 === 0 ? tick.hour : m % 5 === 0 ? tick.five : tick.minute;
					const grow = saturate(wound - m);
					place(m, tick.height * 0.5 + (rise * m) / 60, length, this.#ink, tick.height * grow * shown);
				}
			});
		mesh.count = n;
		mesh.instanceMatrix.needsUpdate = true;
		if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
	}

	dispose(): void {
		this.group.removeFromParent();
		for (const mesh of [this.#blocks, this.#line, this.#ticks]) {
			mesh.geometry.dispose();
			mesh.dispose();
		}
		for (const material of this.#materials) material.dispose();
	}
}

const _up = new Vector3(0, 1, 0);

/** Two colours of the palette mixed, as a hex string. */
function mix(a: string, b: string, t: number): string {
	return `#${new Color(a).lerp(new Color(b), t).getHexString()}`;
}

export const create = (kit: DivideKit): DivideActor => {
	const cubes = new Cubes(kit.far);
	const floor = new Floor(kit.near, kit.spec.shadows);
	return {
		update(view, divide) {
			cubes.update(view, divide.money);
			floor.update(view, divide.money);
		},
		setSpec(spec) {
			floor.shadows = spec.shadows;
		},
		dispose() {
			cubes.dispose();
			floor.dispose();
		}
	};
};
