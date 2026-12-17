import { Matrix4, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import details from '#lib/data/cables.json' with { type: 'json' };
import { tilesAround } from '#lib/engine/coast.ts';
import type { CableDetail } from '#lib/engine/details.ts';
import {
	blocks,
	BLOCK,
	CABLES,
	decodeLeg,
	enclosingCap,
	FINE,
	segments,
	shores,
	simplify
} from '#lib/engine/cables.ts';
import { LOWEST_ORBIT } from '#lib/engine/controls.ts';
import { cablePose, roomBesideText } from '#lib/engine/framing.ts';
import { cableAt } from '#lib/engine/picking.ts';
import { View } from '#lib/engine/view.ts';
import { EARTH_RADIUS } from '#lib/physics/facts.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { DEG, geoToUnit } from '#lib/world/math.ts';
import { type Box, labelBox, layoutLabels, type LabelRequest } from '#lib/ui/labels.ts';

const SIZES = [
	[1920, 1080],
	[1440, 900],
	[1280, 800],
	[768, 1024],
	[390, 844],
	[375, 812],
	[844, 390]
] as const;

describe('cable geometry', () => {
	it('decodes relative coordinates', () => {
		const leg = decodeLeg([25000, 121500, 100, -500]);
		expect(new Vector3().fromArray(leg, 0).angleTo(geoToUnit(25, 121.5))).toBeLessThan(1e-6);
		expect(new Vector3().fromArray(leg, 3).angleTo(geoToUnit(25.1, 121))).toBeLessThan(1e-6);
	});

	it('reads the finer unit of short cables', () => {
		const leg = decodeLeg([4355730, 1443100, -90, 124], 100_000);
		expect(new Vector3().fromArray(leg, 3).angleTo(geoToUnit(43.5564, 14.43224))).toBeLessThan(1e-7);
	});

	it('gives every cable a length, so that it can be seen and clicked', () => {
		for (const { id, legs } of CABLES) {
			const spans = legs.map((leg) =>
				new Vector3().fromArray(leg, 0).distanceTo(new Vector3().fromArray(leg, leg.length - 3))
			);
			expect(Math.max(...spans) * 6371, id).toBeGreaterThan(0.05);
		}
	});

	it('finds a circle around every point that is not needlessly large', () => {
		for (const cable of CABLES) {
			for (const leg of cable.legs)
				for (let i = 0; i < leg.length; i += 3)
					expect(cable.centre.angleTo(new Vector3().fromArray(leg, i))).toBeLessThan(cable.radius + 1e-4);
		}
		const line = new Float32Array([0, 10, 20].flatMap((lon) => geoToUnit(0, lon).toArray()));
		expect(enclosingCap([line]).radius / DEG).toBeCloseTo(10, 0);
	});

	it('keeps both ends and leaves out only points within the tolerance', () => {
		const leg = new Float32Array(
			[0, 5, 10, 15, 20].flatMap((lon) => geoToUnit(lon === 10 ? 1 : 0, lon).toArray())
		);
		expect(simplify(leg, 0.1 * DEG)).toEqual([0, 1, 2, 3, 4]);
		expect(simplify(leg, 2 * DEG)).toEqual([0, 4]);
	});

	it('cuts segments short enough to follow the globe and keeps the distance along the cable', () => {
		const cable = CABLES[0]!;
		const s = segments([cable], 0, 1 * DEG);
		const a = new Vector3();
		const b = new Vector3();
		for (let i = 0; i < s.count; i++) {
			const angle = a.fromArray(s.a, i * 3).angleTo(b.fromArray(s.b, i * 3));
			expect(angle).toBeLessThan(1.001 * DEG);
			expect(s.run[i * 4 + 1]! - s.run[i * 4]!).toBeCloseTo(angle, 3);
		}
	});

	it('stays within the triangle budget of the smallest tier', () => {
		expect(segments(CABLES, 14 / 6371, 3.5 * DEG).count * 2).toBeLessThan(45_000);
	});

	it('marks the landing points once each, and not where a branch begins at sea', () => {
		const all = shores(CABLES);
		const places = new Set(details.flatMap((d) => d.landings.map(([, lat, lon]) => `${lat},${lon}`)));
		expect(all.length / 3).toBeLessThanOrEqual(places.size);
		const known = [...places].map((at) => {
			const [lat, lon] = at.split(',').map(Number);
			return geoToUnit(lat!, lon!);
		});
		const mark = new Vector3();
		for (let i = 0; i < all.length; i += 3) {
			mark.fromArray(all, i);
			expect(known.some((p) => p.distanceToSquared(mark) < (0.5 / 6371) ** 2)).toBe(true);
		}
	});
});

describe('finding a cable', () => {
	const FROM = [
		{ lat: 20, lon: 0, dist: 25e6 },
		{ lat: 56, lon: -4, dist: EARTH_RADIUS + 9e5 },
		{ lat: 43, lon: 16, dist: EARTH_RADIUS + LOWEST_ORBIT },
		{ lat: 1.3, lon: 104, dist: EARTH_RADIUS + 5e5 },
		{ lat: 15, lon: -70, dist: EARTH_RADIUS + 4e6 }
	];
	const looking = (from: (typeof FROM)[number]) => {
		const view = new View();
		Object.assign(view, { width: 1440, height: 900 });
		const towards = new Matrix4().lookAt(geoToUnit(from.lat, from.lon), new Vector3(), new Vector3(0, 1, 0));
		const quat = new Quaternion().setFromRotationMatrix(towards);
		view.update({ focus: new Vector3(), dist: from.dist, quat, shiftX: 0.1, shiftY: 0 });
		return view;
	};
	const points = Array.from({ length: 240 }, (_, i) => [
		300 + ((i * 377) % 1100),
		60 + ((i * 211) % 800)
	]) as [number, number][];

	it('keeps every segment inside the ball of its block', () => {
		const balls = blocks(FINE);
		const centre = new Vector3();
		const end = new Vector3();
		for (let i = 0; i < FINE.count; i++) {
			const k = Math.floor(i / BLOCK) * 4;
			centre.fromArray(balls, k);
			for (const side of [FINE.a, FINE.b])
				expect(centre.distanceTo(end.fromArray(side, i * 3))).toBeLessThanOrEqual(balls[k + 3]! + 1e-6);
		}
	});

	it.each(FROM)('finds the same one as a look at every segment, from $lat, $lon', (from) => {
		const view = looking(from);
		const p = new Vector3();
		const q = new Vector3();
		const drawn: [number, number, number, number, number][] = [];
		for (let i = 0; i < FINE.count; i++) {
			const a = new Vector3().fromArray(FINE.a, i * 3).multiplyScalar(EARTH_RADIUS * 1.0005);
			const b = new Vector3().fromArray(FINE.b, i * 3).multiplyScalar(EARTH_RADIUS * 1.0005);
			const radius = EARTH_RADIUS * 1.0005;
			if (a.dot(view.position) <= radius * radius || b.dot(view.position) <= radius * radius) continue;
			view.project(a, p);
			view.project(b, q);
			if (p.z > 0 && q.z > 0) drawn.push([p.x, p.y, q.x, q.y, FINE.cable[i]!]);
		}
		let hits = 0;
		for (const [x, y] of points) {
			let best = Infinity;
			for (const [ax, ay, bx, by] of drawn) {
				const [dx, dy] = [bx - ax, by - ay];
				const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
				best = Math.min(best, Math.hypot(ax + dx * t - x, ay + dy * t - y));
			}
			const found = cableAt(view, x, y, 8);
			if (Math.abs(best - 8) > 0.05) expect(found !== null, `${x}, ${y}: ${best}`).toBe(best < 8);
			if (found) hits++;
		}
		expect(hits).toBeGreaterThan(0);
	});

	it('finds each of the shortest cables from close by', () => {
		const shortest = [...CABLES].sort((a, b) => a.radius - b.radius).slice(0, 25);
		const middle = new Vector3();
		const p = new Vector3();
		for (const cable of shortest) {
			const { x, y, z } = cable.centre;
			const lat = Math.asin(y) / DEG;
			const lon = Math.atan2(-z, x) / DEG;
			const view = looking({ lat, lon, dist: EARTH_RADIUS + LOWEST_ORBIT });
			const leg = cable.legs[0]!;
			const i = Math.floor(leg.length / 6) * 3;
			middle.fromArray(leg, i).add(p.fromArray(leg, Math.max(0, i - 3)));
			view.project(middle.setLength(EARTH_RADIUS * 1.0005), p);
			expect(cableAt(view, p.x, p.y, 8), cable.id).not.toBeNull();
		}
	});

	it('is quick enough for every move of the pointer', () => {
		const views = FROM.map(looking);
		for (const view of views) for (const [x, y] of points) cableAt(view, x, y, 8);
		const start = performance.now();
		for (const view of views) for (const [x, y] of points) cableAt(view, x, y, 8);
		// A third of a frame, so that a busy machine does not fail it.
		const each = (performance.now() - start) / (views.length * points.length);
		expect(each).toBeLessThan(5);
	});
});

describe('details', () => {
	it('are in the order of the cables and complete', () => {
		expect(details).toHaveLength(CABLES.length);
		details.forEach((d, i) => {
			expect(d.name.startsWith(CABLES[i]!.name.slice(0, 4)), d.name).toBe(true);
			expect(d.since === null ? null : Number(d.since.slice(0, 4))).toBe(CABLES[i]!.year);
			expect(d.landings.length, d.name).toBeGreaterThan(1);
			expect(d.source).toMatch(/^https?:\/\//);
			expect(d.drawnKm, d.name).toBeGreaterThan(0);
			expect(d.lengthKm === null || d.lengthKm > 0, d.name).toBe(true);
			expect(d.countries.length + d.territories.length, d.name).toBeGreaterThan(0);
			for (const code of [...d.countries, ...d.territories]) expect(code).toMatch(/^[A-Z]{2}$/);
			const territories: string[] = d.territories;
			expect(d.countries.filter((code) => territories.includes(code))).toEqual([]);
		});
	});
});

describe('order of the landing points', () => {
	const of = (name: string) =>
		(details as unknown as CableDetail[])
			.find((c) => c.name === name)!
			.landings.map(([place]) => place.split(/[,(]/)[0]!.trim());

	it('follows the cable from one end to the other', () => {
		const equiano = of('Equiano');
		expect(equiano).toHaveLength(6);
		expect([equiano[0], equiano.at(-1)]).toEqual(['Praia da Califórnia', 'Melkbosstrand']);
		const asia = of('SEA-ME-WE 5');
		expect([asia[0], asia.at(-1)]).toEqual(['Toulon', 'Tuas']);
		expect(asia.indexOf('Zafarana')).toBeLessThan(asia.indexOf('Karachi'));
		expect(asia.indexOf('Karachi')).toBeLessThan(asia.indexOf('Kuakata'));
	});

	it('takes the shorter way first where a cable parts', () => {
		expect(of('JUPITER')).toEqual(['Hermosa Beach', 'Pacific City', 'Maruyama', 'Shima', 'Daet']);
	});
});

describe('sections', () => {
	const index = CABLES.findIndex((c) => c.id === '2africa');
	const d = (details as unknown as CableDetail[])[index]!;

	it('tell what of 2Africa is in service and what is not', () => {
		const drawn = d.sections!.filter((s) => !s.lines);
		expect(drawn.every((s) => s.status === 'in service' && s.legs.length > 0)).toBe(true);
		expect(drawn.flatMap((s) => s.legs).sort((a, b) => a - b)).toEqual([...CABLES[index]!.legs.keys()]);
		const waiting = new Map(d.sections!.filter((s) => s.lines).map((s) => [s.id, s.status]));
		expect(waiting.get('red-sea')).toBe('planned');
		expect(waiting.get('pearls')).toBe('under construction');
		for (const s of d.sections!.filter((s) => s.lines))
			for (const line of s.lines!) expect(decodeLeg(line).length).toBeGreaterThan(3);
	});

	it('count the countries it has reached apart from those that are planned', () => {
		// research/submarine-cable-records/README.md
		expect(d.countries).toHaveLength(31);
		expect(d.countriesPlanned).toEqual(['GA', 'IQ', 'SD']);
		expect(d.lengthKm).toBeNull();
		expect(d.projectLengthKm).toBe(45000);
		expect(d.landings.some(([place]) => /Libreville|Jeddah|Duba|Yanbu/.test(place))).toBe(false);
	});
});

describe('framing a cable', () => {
	it.each(SIZES)('shows all of it beside the text at %i × %i', (width, height) => {
		const frame = makeFrame(width, height);
		const room = roomBesideText(frame);
		const view = new View();
		Object.assign(view, { width, height });
		const p = new Vector3();
		const s = new Vector3();
		for (const cable of CABLES) {
			const pose = cablePose(frame, cable.legs, cable.centre);
			expect(pose.dist).toBeGreaterThan(EARTH_RADIUS + LOWEST_ORBIT);
			view.update(pose);
			for (const leg of cable.legs)
				for (let i = 0; i < leg.length; i += 3) {
					p.fromArray(leg, i).multiplyScalar(EARTH_RADIUS);
					if (view.behindEarth(p)) {
						// Only cables that reach around the globe may have a far side.
						expect(cable.radius / DEG, cable.name).toBeGreaterThan(48);
						continue;
					}
					view.project(p, s);
					expect(s.x / width, cable.name).toBeGreaterThan(room.left - 0.02);
					expect(s.x / width, cable.name).toBeLessThan(room.right + 0.02);
					expect(s.y / height, cable.name).toBeGreaterThan(room.top - 0.02);
					expect(s.y / height, cable.name).toBeLessThan(room.bottom + 0.02);
				}
		}
	});
});

describe('detailed coast', () => {
	it('covers what is in view with few tiles', () => {
		expect(tilesAround(25, 121.5, 5)).toEqual({ column: 13, row: 2, size: 2 });
		expect(tilesAround(10, 170, 6)).toMatchObject({ column: 15 });
		expect(tilesAround(0, 0, 60)).toBeNull();
		expect(tilesAround(88, 0, 5)).toBeNull();
	});
	it('continues across the date line', () => {
		const w = tilesAround(0, 179, 4)!;
		expect(w.column + w.size).toBeGreaterThan(16);
	});
});

describe('labels', () => {
	const bounds: Box = { left: 0, top: 0, right: 400, bottom: 300 };
	const at = (x: number, y: number, side: LabelRequest['side'] = null): LabelRequest => ({
		x,
		y,
		width: 60,
		height: 16,
		side
	});
	it('never overlap or leave the window', () => {
		const labels = Array.from({ length: 60 }, (_, i) => at((i * 97) % 400, (i * 61) % 300));
		const boxes = layoutLabels(labels, bounds).flatMap((side, i) =>
			side ? [labelBox(labels[i]!, side)] : []
		);
		expect(boxes.length).toBeGreaterThan(5);
		boxes.forEach((a, i) => {
			expect(a.left).toBeGreaterThanOrEqual(0);
			expect(a.right).toBeLessThanOrEqual(400);
			for (const b of boxes.slice(i + 1))
				expect(a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom).toBe(false);
		});
	});
	it('keep their side while it is free', () => {
		expect(layoutLabels([at(200, 150, 'above')], bounds)).toEqual(['above']);
		expect(layoutLabels([at(395, 150)], bounds)).toEqual(['left']);
		expect(layoutLabels([null], bounds)).toEqual([null]);
	});
});
