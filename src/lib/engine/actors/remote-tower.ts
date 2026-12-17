/**
 * Two masts in a field, built here from tubes, boxes and bars: one for aircraft, whose panels look
 * slightly up, and beside it one for phones, whose panels look slightly down.
 *
 * Height, three sectors and the tilt of 10 degrees upwards of the first one are planning
 * assumptions of ECC Report 233, as kept in data/raw/remote/aircraft.json. Everything else is
 * simplified and chosen by us: it shows what usually stands at such a place, and is not a copy of
 * a product or of a place that exists.
 *
 * Axes: x east, y up, z south, with the origin on the ground below each mast.
 */
import { BufferAttribute, BufferGeometry, Color, Matrix4, MeshStandardMaterial, Vector3 } from 'three';
import { PHONE_MAST, TOWER_HEIGHT } from '../../remote/towers';
import { DEG, lerp } from '../../world/math';
import type { Model } from '../models';

/** Compass bearings that the panels look to. The first one is where the aircraft comes from. */
export const SECTORS = [285, 45, 165] as const;
/** Degrees by which the panels look up and down. */
export const TILT_UP = 10;
export const TILT_DOWN = -5;
/** Metres from the middle of a mast to the face of its panels. */
export const PANEL_OUT = { mast: 1.95, phone: 1.05 } as const;

/** Distance of the legs from the middle at the foot and at the top, in metres. */
const FOOT = 2.15;
const TOP = 0.62;
/** Where the mast for aircraft stands narrow and straight, and carries its antennas. */
const HEAD = TOWER_HEIGHT - 3.6;

const paint = (hex: string) => new Color(hex);
const STEEL = paint('#a9afb0');
const SHADE = paint('#868d8f');
const DARK = paint('#4b5053');
const GRATE = paint('#6f7678');
const PANEL = paint('#e4e5e1');
const BACK = paint('#b9bdbc');
const UNIT = paint('#c9ccca');
const CABINET = paint('#cfd1cc');
const TRIM = paint('#8f9593');
const CONCRETE = paint('#b7b3a8');
const GRAVEL = paint('#a8a08f');
const RUT = paint('#958b78');
const WOOD = paint('#7d6f5d');

type Triple = readonly [number, number, number];
const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const UP = v(0, 1, 0);
/** A horizontal direction with a compass bearing. */
const towards = (bearing: number) => v(Math.sin(bearing * DEG), 0, -Math.cos(bearing * DEG));

class Solid {
	readonly #position: number[] = [];
	readonly #normal: number[] = [];
	readonly #color: number[] = [];

	#push(p: Vector3, n: Vector3, c: Color): void {
		this.#position.push(p.x, p.y, p.z);
		this.#normal.push(n.x, n.y, n.z);
		this.#color.push(c.r, c.g, c.b);
	}

	quad(a: Vector3, b: Vector3, c: Vector3, d: Vector3, colour: Color): void {
		const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize();
		for (const p of [a, b, c, a, c, d]) this.#push(p, n, colour);
	}

	/** A round bar; with three or four sides it has edges. */
	tube(a: Vector3, b: Vector3, from: number, sides = 8, colour = STEEL, to = from, caps = false): void {
		const along = b.clone().sub(a).normalize();
		const side = (Math.abs(along.y) > 0.99 ? v(1, 0, 0) : UP.clone()).cross(along).normalize();
		const other = along.clone().cross(side);
		const out = Array.from({ length: sides }, (_, i) => {
			const w = ((i + 0.5) / sides) * 2 * Math.PI;
			return side.clone().multiplyScalar(Math.cos(w)).addScaledVector(other, Math.sin(w));
		});
		const at = (end: Vector3, i: number, r: number) => end.clone().addScaledVector(out[i]!, r);
		for (let i = 0; i < sides; i++) {
			const j = (i + 1) % sides;
			const flat = out[i]!.clone().add(out[j]!).normalize();
			const [n, m] = sides > 4 ? [out[i]!, out[j]!] : [flat, flat];
			const [p, q, r, s] = [at(a, i, from), at(a, j, from), at(b, j, to), at(b, i, to)];
			this.#push(p, n, colour);
			this.#push(q, m, colour);
			this.#push(r, m, colour);
			this.#push(p, n, colour);
			this.#push(r, m, colour);
			this.#push(s, n, colour);
			if (!caps) continue;
			for (const p of [b, at(b, i, to), at(b, j, to)]) this.#push(p, along, colour);
			const back = along.clone().negate();
			for (const p of [a, at(a, j, from), at(a, i, from)]) this.#push(p, back, colour);
		}
	}

	/** A box with its middle at the origin of `place`. `bevel` takes off the four edges along y. */
	box(place: Matrix4, [x, y, z]: Triple, colour: Color, bevel = 0, side = colour): void {
		const [hx, hy, hz] = [x / 2, y / 2, z / 2];
		const b = Math.min(bevel, hx, hz);
		const ring = b
			? [
					[hx, hz - b],
					[hx - b, hz],
					[b - hx, hz],
					[-hx, hz - b],
					[-hx, b - hz],
					[b - hx, -hz],
					[hx - b, -hz],
					[hx, b - hz]
				]
			: [
					[hx, hz],
					[-hx, hz],
					[-hx, -hz],
					[hx, -hz]
				];
		const at = (i: number, h: number) => v(ring[i]![0]!, h, ring[i]![1]!).applyMatrix4(place);
		const n = ring.length;
		for (let i = 0; i < n; i++) {
			const j = (i + 1) % n;
			this.quad(at(i, -hy), at(i, hy), at(j, hy), at(j, -hy), b && (i < 4 ? i !== 1 : true) ? side : colour);
		}
		for (let i = 1; i + 1 < n; i++) {
			const top = v(0, 1, 0).transformDirection(place);
			for (const k of [0, i + 1, i]) this.#push(at(k, hy), top, colour);
			top.negate();
			for (const k of [0, i, i + 1]) this.#push(at(k, -hy), top, colour);
		}
	}

	/** A bent cable. */
	cable(points: readonly Vector3[], radius: number, sides = 4, colour = DARK): void {
		for (let i = 0; i + 1 < points.length; i++) this.tube(points[i]!, points[i + 1]!, radius, sides, colour);
	}

	get geometry(): BufferGeometry {
		const g = new BufferGeometry();
		const f = (list: number[]) => new BufferAttribute(new Float32Array(list), 3);
		const n = this.#position.length / 3;
		g.setAttribute('position', f(this.#position));
		g.setAttribute('normal', f(this.#normal));
		g.setAttribute('color', f(this.#color));
		g.setAttribute('uv', new BufferAttribute(new Float32Array(n * 2), 2));
		g.setIndex(Array.from({ length: n }, (_, i) => i));
		return g;
	}
}

type Level = 0 | 1 | 2;

/** Axes of something that looks to a bearing, tilted up: z out of its face, y up along it, x aside. */
function facing(bearing: number, tilt: number, out: number, aside: number, up: number): Matrix4 {
	const ahead = towards(bearing);
	const x = UP.clone().cross(ahead);
	const z = ahead
		.clone()
		.multiplyScalar(Math.cos(tilt * DEG))
		.addScaledVector(UP, Math.sin(tilt * DEG));
	const at = ahead.multiplyScalar(out).addScaledVector(x, aside).addScaledVector(UP, up);
	return new Matrix4().makeBasis(x, z.clone().cross(x), z).setPosition(at);
}

/** An antenna panel with its brackets, the pipe that holds it, and the box that feeds it behind. */
function panel(
	s: Solid,
	level: Level,
	bearing: number,
	tilt: number,
	[out, aside, up]: Triple,
	[wide, tall, deep]: Triple
): void {
	const face = facing(bearing, tilt, out, aside, up);
	const within = (x: number, y: number, z: number) => v(x, y, z).applyMatrix4(face);
	const middle = new Matrix4().multiplyMatrices(face, new Matrix4().makeTranslation(0, 0, -deep / 2));
	s.box(middle, [wide, tall, deep], PANEL, level === 2 ? 0 : 0.045, BACK);
	if (level === 2) return;
	const back = facing(bearing, 0, out - deep - 0.24, aside, up);
	const pipe = (y: number) => v(0, y, 0).applyMatrix4(back);
	s.tube(pipe(-tall / 2 - 0.3), pipe(tall / 2 + 0.2), 0.045, level ? 4 : 8, STEEL);
	for (const y of [-0.36, 0.36]) {
		const on = within(0, y * tall, -deep);
		s.tube(pipe(y * tall), on, 0.05, 4, SHADE);
	}
	if (level === 1) return;
	// End caps, and the plugs below from which the cables go to the box behind.
	for (const end of [-1, 1])
		s.box(
			new Matrix4().multiplyMatrices(middle, new Matrix4().makeTranslation(0, end * (tall / 2 + 0.012), 0)),
			[wide * 0.96, 0.03, deep * 0.92],
			TRIM,
			0.04
		);
	const unit = new Matrix4().multiplyMatrices(back, new Matrix4().makeTranslation(0, -0.16 * tall, -0.2));
	s.box(unit, [0.32, 0.5, 0.17], UNIT, 0.02);
	for (let i = -3; i <= 3; i++)
		s.box(
			new Matrix4().multiplyMatrices(unit, new Matrix4().makeTranslation(i * 0.043, 0, -0.1)),
			[0.012, 0.46, 0.05],
			UNIT
		);
	for (const x of [-0.1, 0, 0.1]) {
		const from = within(x * 1.1, -tall / 2, -deep / 2);
		const to = v(x, -0.25, 0).applyMatrix4(unit);
		const low = from
			.clone()
			.lerp(to, 0.5)
			.setY(Math.min(from.y, to.y) - 0.2);
		const bent = [
			from,
			from
				.clone()
				.lerp(low, 0.6)
				.setY(low.y + 0.05),
			low,
			to.clone().setY(low.y + 0.07),
			to
		];
		s.cable(bent, 0.011, 3);
	}
}

const radiusAt = (y: number) => (y < HEAD ? lerp(FOOT, TOP, y / HEAD) : TOP);
const leg = (i: number, y: number) =>
	towards(105 + i * 120)
		.multiplyScalar(radiusAt(y))
		.setY(y);

/** Three legs that lean together, braces between them, a platform, and antennas for three directions. */
function mast(level: Level): BufferGeometry {
	const s = new Solid();
	const sides = [8, 5, 3][level]!;
	const thick = [0.072, 0.075, 0.11][level]!;
	const thin = [0.03, 0.034, 0.06][level]!;
	// The fields get lower towards the top, as the legs come closer.
	const fields = [10, 7, 4][level]!;
	const heights = [0.5];
	for (let i = 1; i <= fields; i++) heights.push(0.5 + (HEAD - 0.5) * (1 - (1 - i / fields) ** 1.3));
	const top = [2, 2, 1][level]!;
	for (let i = 1; i <= top; i++) heights.push(HEAD + ((TOWER_HEIGHT + 0.4 - HEAD) * i) / top);
	const end = heights.at(-1)!;
	for (let i = 0; i < 3; i++) {
		const j = (i + 1) % 3;
		s.tube(leg(i, 0.28), leg(i, HEAD), thick, sides, STEEL, thick * 0.8);
		s.tube(leg(i, HEAD), leg(i, end), thick * 0.8, sides, STEEL);
		if (level === 0) {
			// Where two lengths of a leg are bolted together.
			for (const y of [6.2, 12.3, 18.4, 24.4]) {
				const [a, b] = [leg(i, y - 0.045), leg(i, y + 0.045)];
				s.tube(a, b, 0.14, 10, SHADE, 0.14, true);
			}
			s.tube(leg(i, 0.28), leg(i, 0.34), 0.24, 10, SHADE, 0.24, true);
		}
		for (let k = 0; k + 1 < heights.length; k++) {
			const [low, high] = [heights[k]!, heights[k + 1]!];
			const flip = k % 2 === 1;
			s.tube(leg(flip ? j : i, low), leg(flip ? i : j, high), thin, level ? 3 : 6, SHADE);
			if (level === 0) s.tube(leg(flip ? i : j, low), leg(flip ? j : i, high), thin, 6, SHADE);
			if (level < 2) s.tube(leg(i, high), leg(j, high), thin, level ? 3 : 6, SHADE);
		}
	}

	// A ladder inside one corner, and beside it the cables in their clamps.
	if (level < 2) {
		const inner = (aside: number, inwards: number) => (y: number) => {
			const out = towards(105);
			const x = UP.clone().cross(out);
			return out
				.multiplyScalar(radiusAt(y) - inwards)
				.addScaledVector(x, aside)
				.setY(y);
		};
		const [left, right] = [inner(-0.2, 0.3), inner(0.2, 0.3)];
		for (const rail of [left, right])
			for (const [a, b] of [
				[0.3, HEAD],
				[HEAD, TOWER_HEIGHT - 1]
			] as const)
				s.tube(rail(a), rail(b), 0.02, 4, GRATE);
		if (level === 0)
			for (let y = 0.6; y < TOWER_HEIGHT - 1; y += 0.3) s.tube(left(y), right(y), 0.011, 3, GRATE);
		for (let k = 0; k < (level ? 1 : 5); k++) {
			const run = inner(-0.42 - k * 0.045, 0.3);
			const r = level ? 0.07 : 0.018;
			s.tube(run(2.5), run(HEAD), r, level ? 3 : 4, DARK);
			s.tube(run(HEAD), run(TOWER_HEIGHT - 0.7), r, level ? 3 : 4, DARK);
		}
		if (level === 0)
			for (let y = 3; y < HEAD; y += 1.2)
				s.tube(inner(-0.36, 0.28)(y), inner(-0.66, 0.28)(y), 0.028, 4, GRATE);
	}

	// A platform below the antennas, with a rail around it.
	if (level < 2) {
		const deck = HEAD - 0.25;
		const ring = (r: number, y: number) =>
			Array.from({ length: 12 }, (_, i) =>
				towards(i * 30)
					.multiplyScalar(r)
					.setY(y)
			);
		const [outer, hole, below] = [ring(1.45, deck), ring(0.5, deck), ring(1.45, deck - 0.06)];
		for (let i = 0; i < 12; i++) {
			const j = (i + 1) % 12;
			s.quad(hole[i]!, hole[j]!, outer[j]!, outer[i]!, GRATE);
			s.quad(outer[i]!, outer[j]!, hole[j]!, hole[i]!, DARK);
			s.quad(below[i]!, outer[i]!, outer[j]!, below[j]!, SHADE);
			for (const h of level ? [1.05] : [0.55, 1.05]) {
				const rail = ring(1.43, deck + h);
				s.tube(rail[i]!, rail[j]!, 0.02, level ? 3 : 5, STEEL);
			}
			if (i % 2 === 0) s.tube(outer[i]!, ring(1.43, deck + 1.05)[i]!, 0.022, level ? 3 : 5, STEEL);
		}
		for (let i = 0; i < 3; i++)
			s.tube(
				leg(i, deck - 1.1),
				towards(105 + i * 120)
					.multiplyScalar(1.3)
					.setY(deck - 0.06),
				0.03,
				4,
				SHADE
			);
	}

	// Two bars around the head carry the panels.
	const { mast: reach } = PANEL_OUT;
	const up = TOWER_HEIGHT - 0.05;
	for (const bearing of SECTORS) {
		const bar = (aside: number, y: number, out = reach - 0.46) =>
			v(0, 0, 0).applyMatrix4(facing(bearing, 0, out, aside, y));
		if (level < 2)
			for (const y of [up - 0.62, up + 0.62]) {
				s.tube(bar(-1.15, y), bar(1.15, y), 0.04, level ? 4 : 8, STEEL, 0.04, level === 0);
				for (const x of [-0.42, 0.42]) s.tube(bar(x * 0.6, y, 0.28), bar(x, y), 0.032, level ? 3 : 6, SHADE);
			}
		for (const x of level === 2 ? [0] : [-0.78, 0.78])
			panel(s, level, bearing, TILT_UP, [reach, x, up], [level === 2 ? 1.6 : 0.5, 1.75, 0.17]);
	}
	// The tip that lightning meets first.
	s.tube(v(0, end - 0.3, 0), v(0, end + 2.2, 0), level === 2 ? 0.05 : 0.022, level ? 3 : 6, STEEL, 0.012);
	if (level < 2) for (let i = 0; i < 3; i++) s.tube(leg(i, end), v(0, end, 0), thin, 4, SHADE);
	return s.geometry;
}

/** A pole that gets thinner, with three panels close to it. */
function phoneMast(level: Level): BufferGeometry {
	const s = new Solid();
	const { height } = PHONE_MAST;
	const end = height + 1.4;
	const sides = [18, 10, 5][level]!;
	const wide = (y: number) => lerp(0.4, 0.17, y / end);
	const cuts = [0.35, 8.4, 16.6, end];
	for (let i = 0; i < 3; i++) {
		const [a, b] = [cuts[i]!, cuts[i + 1]!];
		s.tube(v(0, a, 0), v(0, b, 0), wide(a), sides, STEEL, wide(b) * 0.97, i === 2);
		if (level === 0 && i)
			s.tube(v(0, a - 0.05, 0), v(0, a + 0.05, 0), wide(a) + 0.07, 18, SHADE, wide(a) + 0.07, true);
	}
	if (level === 0) {
		s.tube(v(0, 0.3, 0), v(0, 0.38, 0), 0.62, 18, SHADE, 0.62, true);
		// Steps on one side, and the cables on the other.
		for (let y = 3, i = 0; y < height - 1.4; y += 0.36, i++) {
			const w = (200 + (i % 2 ? 14 : -14)) * DEG;
			const out = v(Math.sin(w), 0, -Math.cos(w));
			s.tube(
				out.clone().multiplyScalar(wide(y)).setY(y),
				out.multiplyScalar(wide(y) + 0.16).setY(y),
				0.012,
				3,
				GRATE
			);
		}
		for (const w of [96, 100, 104])
			s.cable(
				[2.5, 8, 16, height - 1.6].map((y) =>
					towards(w)
						.multiplyScalar(wide(y) + 0.03)
						.setY(y)
				),
				0.022
			);
	}
	for (const bearing of SECTORS) {
		if (level < 2)
			for (const y of [height - 0.6, height + 0.6])
				s.tube(
					v(0, y, 0),
					towards(bearing)
						.multiplyScalar(PANEL_OUT.phone - 0.38)
						.setY(y),
					0.045,
					level ? 3 : 6,
					SHADE
				);
		panel(s, level, bearing, TILT_DOWN, [PANEL_OUT.phone, 0, height], [0.46, 2.4, 0.17]);
	}
	s.tube(v(0, end, 0), v(0, end + 1.4, 0), level === 2 ? 0.04 : 0.018, level ? 3 : 6, STEEL, 0.01);
	return s.geometry;
}

/** A cabinet with doors, its front towards a bearing. */
function cabinet(
	s: Solid,
	level: Level,
	x: number,
	z: number,
	front: number,
	[wide, tall, deep]: Triple
): void {
	const place = facing(front, 0, 0, 0, 0).setPosition(x, 0.24 + tall / 2, z);
	const on = (a: number, b: number, c: number) =>
		new Matrix4().multiplyMatrices(place, new Matrix4().makeTranslation(a, b, c));
	s.box(place, [wide, tall, deep], CABINET);
	s.box(on(0, tall / 2 + 0.03, 0.02), [wide + 0.08, 0.06, deep + 0.12], TRIM);
	if (level) return;
	const door = wide > 1 ? 2 : 1;
	for (let i = 0; i < door; i++) {
		const w = (wide - 0.1) / door;
		const at = (i - (door - 1) / 2) * w;
		s.box(on(at, -0.02, deep / 2 + 0.008), [w - 0.03, tall - 0.16, 0.02], PANEL);
		s.box(on(at + w * 0.38, 0, deep / 2 + 0.03), [0.03, 0.22, 0.03], DARK);
		for (let k = 0; k < 6; k++)
			s.box(on(at, tall * 0.28 + k * 0.045, deep / 2 + 0.021), [w * 0.55, 0.018, 0.012], TRIM);
	}
	// What cools it, on its side.
	s.box(on(wide / 2 + 0.14, 0.1, 0), [0.28, 0.9, 0.62], UNIT);
	s.box(on(wide / 2 + 0.285, 0.1, 0), [0.012, 0.72, 0.46], TRIM);
}

interface Site {
	/** Half of the side of the square inside the fence. */
	half: number;
	/** Compass bearing to which the gate and the track lead. */
	gate: number;
	/** Cabinets: east, south, bearing of the front and size. */
	cabinets: readonly (readonly [number, number, number, Triple])[];
	/** Where the cables come from the cabinets to the mast, above the ground. */
	bridge: readonly [readonly [number, number], readonly [number, number]];
	/** Concrete feet: east, south and radius. */
	feet: readonly Triple[];
	track: number;
}

const MAST_SITE: Site = {
	half: 5.6,
	gate: 90,
	cabinets: [
		[2.9, 3.6, 180, [1.5, 1.95, 0.85]],
		[0.9, 3.6, 180, [0.85, 1.7, 0.75]]
	],
	bridge: [
		[2.4, 3.1],
		[1.75, 0.75]
	],
	feet: [0, 1, 2].map((i) => {
		const p = leg(i, 0);
		return [p.x, p.z, 0.46] as const;
	}),
	track: 46
};
const PHONE_SITE: Site = {
	half: 3.4,
	gate: 90,
	cabinets: [[1.5, 1.9, 180, [1.3, 1.75, 0.8]]],
	bridge: [
		[1.1, 1.5],
		[0.42, 0.1]
	],
	feet: [[0, 0, 1.15]],
	track: 30
};

/** Gravel, feet of concrete, a fence as around a pasture, cabinets and the track that leads there. */
function yard(level: Level, { half, gate, cabinets, bridge, feet, track }: Site): BufferGeometry {
	const s = new Solid();
	const flat = (x: number, y: number, z: number, size: Triple, colour: Color) =>
		s.box(new Matrix4().makeTranslation(x, y, z), size, colour);
	flat(0, 0.03, 0, [2 * half + 1, 0.06, 2 * half + 1], GRAVEL);
	const out = towards(gate);
	const way = (from: number, to: number, aside: number, wide: number, y: number, colour: Color) => {
		const at = out
			.clone()
			.multiplyScalar((from + to) / 2)
			.addScaledVector(UP.clone().cross(out), aside);
		const alongX = Math.abs(out.x) > 0.5;
		flat(at.x, y, at.z, alongX ? [to - from, 0.04, wide] : [wide, 0.04, to - from], colour);
	};
	way(half, half + track, 0, 3.1, 0.02, GRAVEL);
	if (level < 2) for (const x of [-0.85, 0.85]) way(half - 1, half + track, x, 0.5, 0.025, RUT);
	for (const [x, z, r] of feet) s.tube(v(x, -0.1, z), v(x, 0.28, z), r, level ? 8 : 16, CONCRETE, r, true);
	if (level === 2) {
		for (const [x, z, , size] of cabinets)
			flat(x, 0.24 + size[1] / 2, z, [size[0], size[1], size[2]], CABINET);
		return s.geometry;
	}
	const [first, last] = [cabinets[0]!, cabinets.at(-1)!];
	const mid = (first[0] + last[0]) / 2;
	flat(mid, 0.12, first[1], [Math.abs(first[0] - last[0]) + 2.2, 0.24, 1.5], CONCRETE);
	for (const [x, z, front, size] of cabinets) cabinet(s, level, x, z, front, size);

	// A tray carries the cables over to the mast, above the heads.
	const [a, b] = bridge.map(([x, z]) => v(x, 2.55, z)) as [Vector3, Vector3];
	const aside = b.clone().sub(a).cross(UP).setLength(0.17);
	for (const k of [-1, 1])
		s.tube(a.clone().addScaledVector(aside, k), b.clone().addScaledVector(aside, k), 0.025, 4, STEEL);
	for (const t of [0.04, 0.75]) {
		const p = a.clone().lerp(b, t);
		s.tube(p.clone().setY(0.05), p, 0.04, 5, SHADE);
	}
	if (level === 0) {
		for (let t = 0.05; t < 1; t += 0.12) {
			const p = a.clone().lerp(b, t);
			s.tube(p.clone().add(aside), p.clone().sub(aside), 0.012, 3, STEEL);
		}
		for (let k = 0; k < 4; k++) {
			const w = aside.clone().multiplyScalar((k - 1.5) * 0.42);
			const [p, q] = [a.clone().add(w).setY(2.59), b.clone().add(w).setY(2.59)];
			s.cable(
				[
					p
						.clone()
						.setY(1.95)
						.add(v(0, 0, 0.35)),
					p,
					q
				],
				0.02,
				4
			);
		}
	}

	// Posts of wood with wires, and a gate of steel where the track arrives.
	const tall = 1.55;
	const posts: Vector3[] = [];
	const steps = Math.round((2 * half) / 2.4);
	const corners = [v(-half, 0, -half), v(half, 0, -half), v(half, 0, half), v(-half, 0, half)];
	for (let c = 0; c < 4; c++)
		for (let i = 0; i < steps; i++) posts.push(corners[c]!.clone().lerp(corners[(c + 1) % 4]!, i / steps));
	const open = (p: Vector3, q: Vector3) =>
		p.clone().add(q).multiplyScalar(0.5).sub(out.clone().multiplyScalar(half)).length() < 1.8;
	posts.forEach((p, i) => {
		const q = posts[(i + 1) % posts.length]!;
		s.tube(p.clone(), p.clone().setY(tall + 0.1), 0.06, level ? 4 : 7, WOOD, 0.055, true);
		if (open(p, q)) return;
		for (const y of level ? [0.5, 1, 1.5] : [0.3, 0.58, 0.86, 1.14, 1.42])
			s.tube(p.clone().setY(y), q.clone().setY(y), level ? 0.012 : 0.008, 3, SHADE);
	});
	const [g, h] = [-1.5, 1.5].map((x) =>
		out.clone().multiplyScalar(half).addScaledVector(UP.clone().cross(out), x)
	) as [Vector3, Vector3];
	for (const p of [g, h]) s.tube(p.clone(), p.clone().setY(1.5), 0.05, level ? 4 : 7, STEEL, 0.05, true);
	for (const y of [0.25, 0.65, 1.05, 1.4])
		s.tube(g.clone().setY(y), h.clone().setY(y), 0.02, level ? 3 : 5, STEEL);
	return s.geometry;
}

const LEVELS = ['', '-mid', '-low'] as const;

/** Where the mast for phones stands, in the axes of the other one. */
export const PHONE_AT = towards(PHONE_MAST.bearing).multiplyScalar(PHONE_MAST.distance);

/** `mast` and `mast-yard` at the origin, `phone` and `phone-yard` around their own; each in three versions. */
export function towerModel(): Model {
	const material = new MeshStandardMaterial({ roughness: 0.62, metalness: 0.1 });
	const model: Model = new Map();
	const add = (name: string, make: (level: Level) => BufferGeometry) =>
		LEVELS.forEach((end, i) => model.set(`${name}${end}`, [{ geometry: make(i as Level), material }]));
	add('mast', mast);
	add('mast-yard', (level) => yard(level, MAST_SITE));
	add('phone', phoneMast);
	add('phone-yard', (level) => yard(level, PHONE_SITE));
	return model;
}
