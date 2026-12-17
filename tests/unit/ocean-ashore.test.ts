import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { grove } from '../../src/lib/engine/actors/landing';
import { COAST_FRAME, RING } from '../../src/lib/engine/actors/coast';
import { View } from '../../src/lib/engine/view';
import { ASHORE, ashoreAt, geoOf, HALL, MANHOLE, onCourse, RACK, shotOf } from '../../src/lib/ocean/ashore';
import { blockPose, descentAt } from '../../src/lib/ocean/descent';
import layout from '../../src/lib/ocean/layout/landing.json';
import { blendOcean, CALM, cloneOcean, type Ocean } from '../../src/lib/ocean/state';
import { COAST, fromShore, SEAWARD, SHORE, STATION, theWay, WATERLINE } from '../../src/lib/ocean/way';
import { EARTH_RADIUS } from '../../src/lib/physics/facts';
import { makeFrame } from '../../src/lib/tour/frame';
import { OCEAN } from '../../src/lib/tour/ocean';
import { geoToUnit } from '../../src/lib/world/math';
import { cameraPosition, type Pose } from '../../src/lib/world/pose';

const FRAMES = [makeFrame(1440, 900), makeFrame(768, 1024), makeFrame(390, 844), makeFrame(844, 390)];
type Triple = readonly [number, number, number];
const points = layout.course.pieces.flatMap((p) => p.points) as unknown as Triple[];
const runs = points.map(() => 0);
for (let i = 1; i < points.length; i++)
	runs[i] = runs[i - 1]! + new Vector3(...points[i]!).distanceTo(new Vector3(...points[i - 1]!));
/** The place of the signal in metres of the coast. */
function onCable(run: number): Triple {
	let i = 1;
	while (i < runs.length - 1 && runs[i]! < run) i++;
	const t = (run - runs[i - 1]!) / Math.max(1e-9, runs[i]! - runs[i - 1]!);
	return [0, 1, 2].map(
		(k) => points[i - 1]![k]! + t * (points[i]![k]! - points[i - 1]![k]!)
	) as unknown as Triple;
}
const [SIN, COS] = [Math.sin((SEAWARD * Math.PI) / 180), Math.cos((SEAWARD * Math.PI) / 180)];
/** Metres along the cable and to the right of it. */
const onAxis = ([x, , z]: Triple): [number, number] => [
	(x - WATERLINE.east) * SIN - (z - WATERLINE.south) * COS,
	(x - WATERLINE.east) * COS + (z - WATERLINE.south) * SIN
];
const toEarth = ([x, y, z]: Triple) =>
	COAST.origin
		.clone()
		.addScaledVector(COAST.east, x)
		.addScaledVector(COAST.up, y)
		.addScaledVector(COAST.north, -z);
/** The camera: along the cable, over the sea, to the right. */
function eyeOf(pose: Pose): Triple {
	const p = cameraPosition(pose, new Vector3()).sub(COAST.origin);
	const at: Triple = [p.dot(COAST.east), p.dot(COAST.up), -p.dot(COAST.north)];
	const [u, v] = onAxis(at);
	return [u, at[1], v];
}

describe('the station and the way of the cable', () => {
	it('agree on the place, the direction and the rooms', () => {
		expect([WATERLINE.east, 0, WATERLINE.south]).toEqual(layout.axis.waterline);
		expect(SEAWARD).toBe(layout.axis.along);
		expect(COAST_FRAME.origin.distanceTo(COAST.origin)).toBeLessThan(1e-6);
		const { hall } = layout.building;
		expect([HALL.u, HALL.v, HALL.y]).toEqual([hall.u, hall.v, [hall.floor, hall.roof]]);
		const { inside, ground } = layout.manhole;
		expect([MANHOLE.u, MANHOLE.v]).toEqual([inside.u, inside.v]);
		expect(MANHOLE.y[1]).toBe(ground);
		expect([RING.u, RING.v]).toEqual([layout.replaces.u, layout.replaces.v[1]]);
		const [u, v] = onAxis(points[0]!);
		expect(u).toBeCloseTo(RACK.u, 0);
		expect(v).toBeCloseTo(RACK.v, 0);
		// There begins the line of the opened coast.
		expect(Math.abs(STATION - u)).toBeLessThan(1);
		expect(Math.abs(runs.at(-1)! - layout.course.length)).toBeLessThan(2);
	});

	it('puts a name where its thing is', () => {
		const { lat, lon, up } = geoOf(-78, 3.32, 0.5);
		const at = geoToUnit(lat, lon).multiplyScalar(EARTH_RADIUS + up);
		expect(at.distanceTo(toEarth(onCourse(-78, 3.32, 0.5)))).toBeLessThan(1e-3);
	});

	it('have the same line of the beach', () => {
		// Where the model of the coast meets the sea, in metres along the cable and to the right.
		for (const [u, v] of [
			[56, -100],
			[-4, 0],
			[-72, 100],
			[-132, 200]
		] as const)
			expect(Math.abs(fromShore(u, v))).toBeLessThan(12);
		// The hills behind do not come nearer with it.
		expect(fromShore(-400, -1000)).toBe(-400);
		expect(fromShore(0, -1000)).toBe(SHORE.plain);
		expect(fromShore(2000, 900)).toBe(2000);
	});

	it('leaves no tree where the station has its ground', () => {
		const { taken, copies } = grove(700);
		expect(taken.reduce((a, b) => a + b)).toBeGreaterThan(copies.length);
		for (const { matrix: m } of copies) {
			const [u, v] = onAxis([m.elements[12]!, 0, m.elements[14]!]);
			expect(u > RING.u[0] && u < RING.u[1] && Math.abs(v) < RING.v).toBe(false);
		}
	});
});

describe('from the opened coast to the beach', () => {
	for (const frame of FRAMES) {
		const name = `${frame.width}×${frame.height}`;
		const N = Math.round(ASHORE.end * 120);
		const views = Array.from({ length: N + 1 }, (_, i) => ({ t: i / 120, ...ashoreAt(i / 120, frame) }));

		it(`begins at the block, ends where the way down begins, and never jumps, ${name}`, () => {
			const way = theWay();
			const eye = (p: Pose) => cameraPosition(p, new Vector3());
			expect(eye(views[0]!.pose).distanceTo(eye(blockPose(way, frame)))).toBeLessThan(1);
			expect(eye(views[N]!.pose).distanceTo(eye(descentAt(way, 0, frame).pose))).toBeLessThan(1e-6);
			for (let i = 1; i <= N; i++) {
				const [a, b] = [views[i - 1]!, views[i]!];
				expect(eye(a.pose).distanceTo(eye(b.pose))).toBeLessThan(0.034 * b.pose.dist);
				expect(a.pose.quat.angleTo(b.pose.quat)).toBeLessThan(0.016);
				expect(Math.abs(a.pose.shiftX - b.pose.shiftX)).toBeLessThan(0.006);
				expect(a.pose.focus.distanceTo(b.pose.focus)).toBeLessThan(0.04 * b.pose.dist);
			}
		});

		it(`keeps its distance from the ground, the hall and the trees, ${name}`, () => {
			const { lowest, places } = layout;
			const trees = [...places['tree-pine'], ...places['tree-broad']].map((p) => {
				const [x = 0, y = 0, z = 0, , size = 1] = p as number[];
				return [...onAxis([x, y, z]), y + 8.8 * size] as Triple;
			});
			for (const { t, pose } of views) {
				if (t < ASHORE.station) continue;
				const [u, y, v] = eyeOf(pose);
				// The ridge behind the beach is 7.6 m high; from there the beach falls evenly to the sea.
				const ground = Math.min(7.6, Math.max(0, -0.046 * (u + SHORE.turn * v)));
				expect(y - ground).toBeGreaterThan(lowest.beach);
				if (u < -240) expect(y - HALL.y[0]).toBeGreaterThan(lowest.hall);
				for (const [a, b, top] of trees) if (Math.hypot(a - u, b - v) < 4) expect(y - top).toBeGreaterThan(0);
			}
		});

		it(`has the signal in the picture, and the ground open before it, ${name}`, () => {
			const view = new View();
			Object.assign(view, { width: frame.width, height: frame.height });
			const at = new Vector3();
			let last = 0;
			for (const { t, pose, landing } of views) {
				expect(landing.pulse).toBeGreaterThanOrEqual(last);
				last = landing.pulse;
				if (landing.glow < 0.5) continue;
				const run = landing.pulse * layout.course.length;
				const place = onCable(run);
				const [u] = onAxis(place);
				for (const { u: piece, to } of Object.values(layout.openings.grounds))
					if (u > piece[0]! && u < piece[1]!) expect(landing.ground).toBeGreaterThanOrEqual(to - 0.04);
				expect(landing.hall).toBe(1);
				// Then it runs ahead, towards the sea.
				if (t > ASHORE.manhole + 0.5) continue;
				view.update(pose);
				view.project(toEarth(place), at);
				expect(at.x / frame.width).toBeGreaterThan(0.02);
				expect(at.x / frame.width).toBeLessThan(0.98);
				expect(at.y / frame.height).toBeGreaterThan(0.04);
				expect(at.y / frame.height).toBeLessThan(0.9);
			}
		});
	}

	it('shows the land while the last of the block closes, and lets go of it at the end', () => {
		const frame = FRAMES[0]!;
		for (let t = 0; t <= ASHORE.end; t += 0.01) {
			const { water, landing } = ashoreAt(t, frame);
			if (landing.presence > 0.9) expect(water.cut).toBeLessThan(0.25);
			if (landing.presence < 0.02 && t < ASHORE.station) expect(water.cut).toBeGreaterThan(0.6);
			if (t > ASHORE.station && t < ASHORE.beach) expect(landing.presence).toBe(1);
		}
		const end = ashoreAt(ASHORE.end, frame);
		expect(end.landing.presence).toBe(0);
		expect([end.water.cut, end.water.line, end.landing.glow, end.landing.margin]).toEqual([0, 0, 0, 0]);
	});

	it('gives the same for the same second, whatever was shown before', () => {
		const crossing = OCEAN.find((s) => s.id === 'crossing')!;
		const frame = FRAMES[0]!;
		const times = [17.3, 19, 21.4, 24.6, 27.2, 29.9, 31.8, 33.5];
		const once = times.map((t) => crossing.compose(t, frame));
		for (const t of [33, 2, 26.5, 18]) crossing.compose(t, frame);
		[...times].reverse().forEach((t, i) => {
			expect(crossing.compose(t, frame)).toEqual(once[times.length - 1 - i]);
		});
	});

	it('leaves the signal at its place while another step takes over', () => {
		const frame = FRAMES[0]!;
		const from: Ocean = { ...cloneOcean(CALM), landing: ashoreAt(ASHORE.manhole, frame).landing };
		const { pulse } = from.landing;
		for (const t of [0.2, 0.5, 0.8]) {
			const { landing } = blendOcean(from, CALM, t, cloneOcean(CALM));
			expect(landing.pulse).toBe(pulse);
			expect(landing.glow).toBeCloseTo(from.landing.glow * (1 - t));
		}
	});

	it('keeps the sentence over the station while its hall is open, until the picture rests', () => {
		const crossing = OCEAN.find((s) => s.id === 'crossing')!;
		const cue = crossing.cues.find((c) => c.id === 'crossing.station')!;
		const stop = crossing.stops.find((t) => t >= cue.from && t < cue.to!)!;
		expect(crossing.compose(stop, FRAMES[0]!).ocean.landing.hall).toBe(1);
		expect(crossing.compose(cue.to! - 0.2, FRAMES[0]!).ocean.landing.hall).toBe(1);
	});

	it('reads a camera as numbers', () => {
		const shot = shotOf(descentAt(theWay(), 0, FRAMES[0]!).pose);
		expect(shot.az).toBeGreaterThan(230);
		expect(shot.az).toBeLessThan(280);
		expect(shot.el).toBeCloseTo(6, 0);
	});
});
