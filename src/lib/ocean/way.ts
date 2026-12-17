/**
 * The way down, from the beach of Toucheng to the deep place, as the pictures of "Beneath the
 * ocean" draw it.
 *
 * It is one straight frame: x along the way out to sea, y up with the still sea at 0, z to the
 * right. Heights are true metres. Along x the way is shortened (src/lib/ocean/profile.ts says how),
 * so x is not a distance on the Earth, and slopes look steeper than they are. Large forms come from
 * the depth model; the gullies, rocks, mounds and tracks on them are invented.
 *
 * The same heights are used by the shader of the ground and by whatever has to stand on it: both
 * read the table that is made here.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { EARTH_RADIUS } from '../physics/facts';
import { clamp, lerp, smoothstep, surfaceFrame } from '../world/math';
import seabed from './layout/seabed.json';
import section from './layout/section.json';
import subsea from './layout/subsea.json';
import { DRAWN_WAY, firstAt } from './profile';

/** The coast at Toucheng, sea level; the town is right, the place on the beach is not a real one. */
export const COAST_LAT = 24.86;
export const COAST_LON = 121.83;
export const COAST = surfaceFrame(COAST_LAT, COAST_LON, EARTH_RADIUS);
/** Compass bearing in which the way leaves the beach. */
export const SEAWARD = 77;

/**
 * Where the way goes into the water, in metres east and south of `COAST`: `axis.waterline` of
 * `layout/landing.json`, so that the ground, the beach and the cable of the station go on here without
 * a step. The numbers are repeated because that file is only loaded together with its model.
 */
export const WATERLINE = { east: 141.2, south: 771.4 } as const;

/** Axes of the way in the axes of the Earth; `quat` turns the way's x, y, z into them. */
export const WAY = (() => {
	const a = (SEAWARD * Math.PI) / 180;
	const along = COAST.east.clone().multiplyScalar(Math.sin(a)).addScaledVector(COAST.north, Math.cos(a));
	const right = new Vector3().crossVectors(along, COAST.up).normalize();
	const quat = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(along, COAST.up, right));
	const origin = COAST.origin
		.clone()
		.addScaledVector(COAST.east, WATERLINE.east)
		.addScaledVector(COAST.north, -WATERLINE.south);
	return { origin, along, up: COAST.up, right, quat };
})();

/** A point of the way in Earth-centred metres. */
export const onWay = (x: number, y: number, z: number, out = new Vector3()): Vector3 =>
	out.copy(WAY.origin).addScaledVector(WAY.along, x).addScaledVector(WAY.up, y).addScaledVector(WAY.right, z);

const _rel = new Vector3();
/** An Earth-centred point in the frame of the way. */
export function fromEarth(p: Vector3, out = new Vector3()): Vector3 {
	const r = _rel.copy(p).sub(WAY.origin);
	return out.set(r.dot(WAY.along), r.dot(WAY.up), r.dot(WAY.right));
}

/**
 * The beach does not lie square to the way. Its line is turned by 32°, as in the model of the coast
 * (static/assets/models/coast-1k.glb) around the place where the cable goes into the water; farther out
 * the slope is square to the way again, and so are the hills behind `plain`. `turn` is the share of the
 * metres across the way, `from` and `to` the distances between which it ends.
 */
export const SHORE = { turn: 0.62, from: 60, to: 1500, plain: -110 } as const;
/** Metres from the line of the beach, like x on the cable itself: the ground is as high as there. */
export function fromShore(x: number, z: number): number {
	const s = x + SHORE.turn * z * (1 - smoothstep(SHORE.from, SHORE.to, x));
	return s < x ? Math.max(s, Math.min(x, SHORE.plain)) : s;
}

/** What the way needs to know about the depths: `DRAWN_WAY` of src/lib/ocean/profile.ts. */
export interface Depths {
	/**
	 * Metres from the waterline to the deep place *in the drawing*, where the way is shortened. It is
	 * not a length of the cable and is never shown as one.
	 */
	length: number;
	/** Metres below the sea (below 0: land) at a drawn distance from the waterline. */
	depthAt(x: number): number;
}

/** Across the way, the cable wanders like one that was paid out from a ship. */
const COURSE = subsea.ground.course as [number, number][];
const FREE = 60;
const CURVE = 120;

/** A smooth line through the points of the model of the cable (Catmull-Rom, with uneven steps). */
function modelled(x: number): number {
	const n = COURSE.length;
	let i = 0;
	while (i < n - 2 && x > COURSE[i + 1]![0]) i++;
	const slope = (k: number) => {
		const [a, b] = [COURSE[Math.max(0, k - 1)]!, COURSE[Math.min(n - 1, k + 1)]!];
		return (b[1] - a[1]) / (b[0] - a[0]);
	};
	const [[x0, z0], [x1, z1]] = [COURSE[i]!, COURSE[i + 1]!];
	const h = x1 - x0;
	const t = (x - x0) / h;
	if (t < 0) return z0 + slope(0) * (x - x0);
	if (t > 1) return z1 + slope(n - 1) * (x - x1);
	const [m0, m1] = [slope(i) * h, slope(i + 1) * h];
	return z0 + t * (m0 + t * (3 * (z1 - z0) - 2 * m0 - m1 + t * (2 * (z0 - z1) + m0 + m1)));
}

/** Depth of the trough that the cable made for itself, its half width, and the rim beside it. */
export const TROUGH = { depth: 0.006, half: 0.03, rim: 0.0016, rimAt: 0.075, rimHalf: 0.035 } as const;

/** Height of the mud near the cable against the mud around, by the distance across from its axis. */
export const troughAt = (across: number): number =>
	-TROUGH.depth * Math.exp(-((across / TROUGH.half) ** 2)) +
	TROUGH.rim * Math.exp(-(((Math.abs(across) - TROUGH.rimAt) / TROUGH.rimHalf) ** 2));

/** On the beach the cable lies in the sand; it comes out where the sea is this deep, in metres. */
export const BURIED = [0.9, 2.6] as const;
/** Height of the axis above the bottom of the trough, in radii of the cable. */
const lieAt = (depth: number) =>
	lerp(-1.6, subsea.ground.rest / (subsea.diameter / 2), smoothstep(BURIED[0], BURIED[1], depth));

/** Radius of the cable: light in deep water, armored nearer to the coast. */
export const CABLE_RADIUS = { deep: subsea.diameter / 2, coast: subsea.armored.diameter / 2 } as const;
/** Depths between which the armor ends. */
const ARMOR = [900, 1100] as const;

export const ZONES = ['large', 'rock', 'sand', 'calm'] as const;

const LARGE = seabed.tiles.large;
/** Samples of the table of the way, and the metres of land and of plain that it has besides. */
const SAMPLES = 2048;
const BEFORE = 2300;
const BEYOND = 5200;

/**
 * The land behind the beach, for the opened coast: true heights from `layout/section.json`. Like the
 * way under water it is shortened, to this share of the true distance.
 */
const LAND = { scale: 0.2, from: -180, points: section.cut.points.filter(([km]) => km! <= -0.55) } as const;
function landAt(x: number): number {
	const km = -0.55 + (x - LAND.from) / (LAND.scale * 1000);
	const p = LAND.points;
	if (km >= -0.55) return 0;
	let i = 0;
	while (i < p.length - 2 && km > p[i + 1]![0]!) i++;
	const t = clamp((km - p[i]![0]!) / (p[i + 1]![0]! - p[i]![0]!), 0, 1);
	return lerp(p[i]![1]!, p[i + 1]![1]!, t) - p.at(-1)![1]!;
}
/** The same without the corners of the stored line. */
const hillsAt = (x: number) => [-60, -30, 0, 30, 60].reduce((sum, d) => sum + landAt(x + d) / 5, 0);

/** Metres by which the drawing is longer than the profile, all of them on the first slope. */
const SHELF = 150;
/**
 * The same depths with a gentler way into the water: from the slope of the beach the ground bends
 * evenly, instead of within a few metres, until it meets the profile. The drawn distance is free
 * (it is not a distance on the Earth); every depth is still there, and in the same order.
 */
function eased({ length, depthAt }: Depths): Depths {
	const beach = depthAt(1) - depthAt(0);
	const steep = (x: number) => (depthAt(x + 4) - depthAt(x - 4)) / 8;
	let [low, high] = [SHELF + 5, SHELF * 6];
	for (let i = 0; i < 40; i++) {
		const x = (low + high) / 2;
		if ((x * (beach + steep(x - SHELF))) / 2 > depthAt(x - SHELF)) low = x;
		else high = x;
	}
	const bend = (steep(low - SHELF) - beach) / (2 * low);
	return {
		length: length + SHELF,
		depthAt: (x) => (x <= 0 ? depthAt(x) : x < low ? x * (beach + bend * x) : depthAt(x - SHELF))
	};
}

/** The course beside the deep place once more, closer together: the trough has to lie under the cable. */
export const FINE = { half: 64, blend: 8, rate: (SAMPLES - 1) / 128 } as const;

export class Way {
	/** Metres of the drawing to the deep place, see `Depths`. A signal runs along it as a share, 0 to 1. */
	readonly drawn: number;
	/** Where the table begins and the metres between its samples. */
	readonly from = -BEFORE;
	readonly step: number;
	readonly samples = SAMPLES;
	/** Height, slope along the way, place of the cable across it, its radius; for every sample. */
	readonly line: Float64Array;
	/** Height of the gullies in metres, share of rock, share of sand, share of the swell that the ground feels. */
	readonly zones: Float32Array;
	/** Place of the cable across the way between `FINE.half` metres before and after the deep place. */
	readonly fine = new Float32Array(SAMPLES);
	#large: Int16Array | null = null;

	constructor(profile: Depths = DRAWN_WAY) {
		const depths = eased(profile);
		const { length: drawn } = depths;
		this.drawn = drawn;
		this.step = (drawn + BEFORE + BEYOND) / (SAMPLES - 1);
		this.line = new Float64Array(SAMPLES * 4);
		this.zones = new Float32Array(SAMPLES * 4);
		const floor = depths.depthAt(drawn);
		for (let i = 0; i < SAMPLES; i++) this.fine[i] = this.#across(drawn - FINE.half + i / FINE.rate);
		for (let i = 0; i < SAMPLES; i++) {
			const x = this.from + i * this.step;
			const d = x > drawn ? floor : x < 0 ? depths.depthAt(x) - hillsAt(x) : depths.depthAt(x);
			const radius = lerp(CABLE_RADIUS.coast, CABLE_RADIUS.deep, smoothstep(ARMOR[0], ARMOR[1], d));
			this.line.set([-d, 0, this.#across(x), radius], i * 4);
		}
		const { line } = this;
		for (let i = 0; i < SAMPLES; i++) {
			const [a, b] = [Math.max(0, i - 1), Math.min(SAMPLES - 1, i + 1)];
			line[i * 4 + 1] = (line[b * 4]! - line[a * 4]!) / ((b - a) * this.step);
		}
		for (let i = 0; i < SAMPLES; i++) {
			const x = this.from + i * this.step;
			const d = -line[i * 4]!;
			const steep = Math.abs(line[i * 4 + 1]!);
			// Flat around the deep place: there the cable is shown by itself.
			const apart = smoothstep(120, 900, Math.abs(x - drawn));
			const slope = smoothstep(0.1, 0.4, steep) * smoothstep(60, 260, d);
			this.zones[i * 4] =
				lerp(1.5, 34, slope) * smoothstep(14, 160, d) * lerp(0.12, 1, apart) + 38 * smoothstep(20, 260, -d);
			this.zones[i * 4 + 1] = smoothstep(0.12, 0.42, steep) * smoothstep(90, 240, d) * apart;
			this.zones[i * 4 + 2] = 1 - smoothstep(24, 130, d);
			this.zones[i * 4 + 3] = smoothstep(0.35, 1.6, d) * (1 - smoothstep(16, 48, d));
		}
	}

	#across(x: number): number {
		const off = x - this.drawn;
		const held = clamp(off, -FREE, FREE);
		const beyond = Math.abs(off - held);
		// Beyond the modelled piece its curve runs out, and the wandering takes over.
		const turn = (modelled(held) - modelled(held - Math.sign(off))) * CURVE * (1 - Math.exp(-beyond / CURVE));
		const wander = 15 * Math.sin(x / 331 + 0.8) + 6 * Math.sin(x / 127 + 2.1) + 2.2 * Math.sin(x / 47);
		return lerp(
			modelled(held) + turn,
			wander * smoothstep(120, 900, x),
			smoothstep(FREE, 900, Math.abs(off))
		);
	}

	/** Heights of the gullies from `seabed-large.bin`; without them the slopes are smooth. */
	set large(texels: Int16Array | null) {
		this.#large = texels;
	}
	get large(): Int16Array | null {
		return this.#large;
	}

	/** One of the four columns of the table at x, as the shader reads it. */
	#read(x: number, column: 0 | 1 | 2 | 3, from: Float64Array | Float32Array = this.line): number {
		const at = clamp((x - this.from) / this.step, 0, SAMPLES - 1.001);
		const i = Math.floor(at);
		return lerp(from[i * 4 + column]!, from[i * 4 + 4 + column]!, at - i);
	}

	/** Height of the ground on the cable after the depth model, without any of the invented forms. */
	bed(x: number): number {
		// With the slopes at both ends, so that the ground has no creases between the samples.
		const at = clamp((x - this.from) / this.step, 0, SAMPLES - 1.001);
		const i = Math.floor(at);
		const [p, t] = [this.line, at - i];
		const [h0, h1] = [p[i * 4]!, p[i * 4 + 4]!];
		const [m0, m1] = [p[i * 4 + 1]! * this.step, p[i * 4 + 5]! * this.step];
		return h0 + t * (m0 + t * (3 * (h1 - h0) - 2 * m0 - m1 + t * (2 * (h0 - h1) + m0 + m1)));
	}
	slope(x: number): number {
		return this.#read(x, 1);
	}
	/** Where the cable lies, across the way. */
	across(x: number): number {
		const off = x - this.drawn;
		const wide = this.#read(x, 2);
		if (Math.abs(off) >= FINE.half) return wide;
		const at = (off + FINE.half) * FINE.rate;
		const i = Math.min(Math.floor(at), SAMPLES - 2);
		const fine = lerp(this.fine[i]!, this.fine[i + 1]!, at - i);
		return lerp(wide, fine, smoothstep(FINE.half, FINE.half - FINE.blend, Math.abs(off)));
	}
	radius(x: number): number {
		return this.#read(x, 3);
	}
	zone(x: number, zone: 0 | 1 | 2 | 3): number {
		return this.#read(x, zone, this.zones);
	}

	#gullies(x: number, z: number): number {
		const t = this.#large;
		if (!t) return 0;
		const n = LARGE.texels;
		const at = (v: number) => {
			const u = (v / LARGE.size) * n - 0.5;
			const i = Math.floor(u);
			return [((i % n) + n) % n, u - i] as const;
		};
		const [i, u] = at(x);
		const [j, v] = at(z);
		const h = (a: number, b: number) => t[(b % n) * n + (a % n)]!;
		const sum = lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v);
		return (sum / 32767) * LARGE.high;
	}

	/**
	 * Height of the ground, with the gullies and the trough of the cable but without the rocks, mounds
	 * and ripples, which keep away from the cable.
	 */
	ground(x: number, z: number): number {
		const across = z - this.across(x);
		const wide = lerp(NARROW, 1, smoothstep(CORRIDOR[0], CORRIDOR[1], Math.abs(across)));
		const trough = troughAt(across) * (this.radius(x) / CABLE_RADIUS.deep);
		const s = fromShore(x, z);
		return this.bed(s) + this.zone(s, 0) * wide * this.#gullies(x, z) + trough;
	}

	/** Height of the axis of the cable: it rests in its trough and has sunk in a little. */
	axis(x: number): number {
		const z = this.across(x);
		return this.ground(x, z) + this.radius(x) * lieAt(-this.bed(fromShore(x, z)));
	}

	/**
	 * The deep place as `src/lib/engine/actors/subsea.ts` wants it: a point of the mud under the cable
	 * in Earth-centred metres with the axes of the way, and heights of the ground around it.
	 */
	place(): { origin: Vector3; quat: Quaternion; ground: (x: number, z: number) => number } {
		const { x, y, z } = this.deep;
		return {
			origin: onWay(x, y, z),
			quat: WAY.quat.clone(),
			ground: (dx, dz) => this.ground(x + dx, z + dz) - y
		};
	}

	/**
	 * The deep place, where the cable is opened: frame of `layout/subsea.json` (y = 0 is the mud under
	 * the cable), in metres of the way.
	 */
	get deep(): Vector3 {
		return new Vector3(this.drawn, this.ground(this.drawn, this.across(this.drawn)), this.across(this.drawn));
	}
}

let one: Way | null = null;
/**
 * The way that the cameras, the ground and the cable share. The relief of the ground (`large`) is
 * given to it when it has been loaded, and then everything that stands on it moves together.
 */
export const theWay = (): Way => (one ??= new Way());

/** How much of the gullies is left at the cable, and metres across the way until all of it is there. */
export const NARROW = 0.3;
export const CORRIDOR = [12, 420] as const;

/** Reads `seabed-large.bin`. */
export const readLarge = (bytes: ArrayBuffer): Int16Array => new Int16Array(bytes);

/**
 * The opened block of the coast, in drawn metres of the way: its ends, how far it reaches back, where
 * its front is and how deep it is drawn. The cable lies just behind the front. It ends on the slope,
 * where the sea is 950 m deep or after 2,300 m, whichever comes first.
 */
export const BLOCK = (() => {
	const { depthAt } = eased(DRAWN_WAY);
	let to = 2300;
	while (to > 600 && depthAt(to) > 950) to -= 10;
	return { from: -1200, to, back: 1300, front: 26, foot: -1200 } as const;
})();
/** On tall windows the block is shorter and not so deep, so that all of it can stand there, seen over its corner. */
export const blockFor = (tall: boolean): { from: number; to: number; back: number } =>
	tall ? { from: -620, to: BLOCK.to, back: 900 } : { from: BLOCK.from, to: BLOCK.to, back: BLOCK.back };
/**
 * How many times steeper than it is the sea floor of the opened block is drawn: true metres of the
 * course from the waterline to the depth at its right end, against drawn ones. For the note beside it.
 */
export const STEEPER = (firstAt(eased(DRAWN_WAY).depthAt(BLOCK.to))! * 1000) / BLOCK.to;
/**
 * Where the line of the cable begins in the opened block: the hall of the station in
 * `layout/landing.json` (first point of its `course`), in metres of the way. An invented station.
 */
export const STATION = -254;
