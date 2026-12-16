import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import topology from '#lib/data/travel-topology.json';
import { COAST_FRAME, shoreAt } from '#lib/engine/actors/coast.ts';
import { EARTH_RADIUS } from '#lib/physics/facts.ts';
import { makeFrame, openingPose } from '#lib/tour/frame.ts';
import {
	DESCENT_S,
	descentPose,
	glide,
	HANDOVER,
	MAP_SCENES,
	type MapSceneId
} from '#lib/tour/travel-poses.ts';
import { inQuarter, QUARTER } from '#lib/travel/place.ts';
import {
	blendWeb,
	DESTINATION,
	EXCHANGE,
	geoToLocal,
	geoToPlane,
	LINKS,
	localToGeo,
	LOS_ANGELES,
	METRO,
	NETWORKS,
	node,
	NODES,
	OUTLINE,
	PARTICIPANTS,
	planeToLocal,
	PORTS,
	SHAPES,
	SHORE,
	SHORE_SHAPE,
	TAIPEI,
	type Web,
	WEB_ROUTE_IDS,
	WEB_ROUTES,
	WEB_STILL,
	webAnchor,
	webPath,
	webSignal
} from '#lib/travel/topology.ts';
import { FOV_DEG, type Pose } from '#lib/world/pose.ts';

const FRAMES = [makeFrame(1440, 900), makeFrame(390, 844), makeFrame(844, 390)];
const SCENES: MapSceneId[] = ['city', 'internet', 'coast'];
const DEG = Math.PI / 180;

/** Metres between two places along the Earth. */
const apart = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => {
	const h =
		Math.sin(((b.lat - a.lat) * DEG) / 2) ** 2 +
		Math.cos(a.lat * DEG) * Math.cos(b.lat * DEG) * Math.sin(((b.lon - a.lon) * DEG) / 2) ** 2;
	return 2 * EARTH_RADIUS * Math.asin(Math.sqrt(h));
};

describe('places', () => {
	it('gives back the place that it was given', () => {
		for (const [lat, lon, up] of [
			[25.04, 121.57, 0],
			[22.63, 120.27, 8000],
			[34.05, -118.24, 0],
			[-33.9, 18.4, 120]
		] as const) {
			const geo = localToGeo(geoToLocal(lat, lon, up));
			expect(geo.lat).toBeCloseTo(lat, 8);
			expect(geo.lon).toBeCloseTo(lon, 8);
			expect(geo.up).toBeCloseTo(up, 3);
		}
	});

	it('measures the same on the plane as on the Earth, as far as the island reaches', () => {
		for (const n of NODES) {
			const at = localToGeo(planeToLocal(...geoToPlane(...cityOf(n.id))));
			const [lat, lon] = cityOf(n.id);
			expect(apart(at, { lat, lon })).toBeLessThan(1);
		}
		const [x, y] = geoToPlane(SHORE.lat, SHORE.lon);
		const real = apart(localToGeo(new Vector3()), SHORE);
		expect(Math.abs(Math.hypot(x, y) - real) / real).toBeLessThan(0.002);
	});

	it('has the cities where they are', () => {
		// Between the centres of the cities, in kilometres, to about five.
		const km = (a: string, b: string) => {
			const [p, q] = [cityOf(a), cityOf(b)];
			return apart({ lat: p[0], lon: p[1] }, { lat: q[0], lon: q[1] }) / 1000;
		};
		expect(km('a-tpe-core', 'a-txg-core')).toBeGreaterThan(125);
		expect(km('a-tpe-core', 'a-txg-core')).toBeLessThan(140);
		expect(km('a-tpe-core', 'a-khh-core')).toBeGreaterThan(285);
		expect(km('a-tpe-core', 'a-khh-core')).toBeLessThan(305);
		expect(apart(TAIPEI, LOS_ANGELES) / 1e6).toBeCloseTo(10.9, 0);
	});

	it('ends at a beach of Toucheng, at the same place in the map and in the model', () => {
		expect(SHORE.lat).toBeCloseTo(24.86, 1);
		expect(SHORE.lon).toBeCloseTo(121.83, 1);
		const [inMap, inModel] = [geoToLocal(SHORE.lat, SHORE.lon), shoreAt()];
		expect(inQuarter(inMap.x, inMap.y, inMap.z).distanceTo(inModel)).toBeLessThan(30);
		expect(COAST_FRAME.origin.distanceTo(inModel)).toBeLessThan(1500);
		// It is the end of the line, too.
		expect(SHORE_SHAPE.physical.at(-1)!.distanceTo(inMap)).toBeLessThan(60);
	});

	it('puts labels where their places are', () => {
		expect(webAnchor('taipei').length()).toBeCloseTo(EARTH_RADIUS, 0);
		expect(webAnchor('los-angeles').angleTo(webAnchor('taipei')) * EARTH_RADIUS).toBeCloseTo(
			apart(TAIPEI, LOS_ANGELES),
			0
		);
	});
});

describe('the networks', () => {
	it('is invented and says so', () => {
		expect(topology.note).toMatch(/invented/i);
		for (const n of topology.networks) expect(n.label).toMatch(/^Network [A-F]$/);
	});

	it.each(NETWORKS)('keeps network %s in one piece without help of the others', (id) => {
		const own = NODES.filter((n) => n.network === id).map((n) => n.id);
		const seen = new Set([own[0]!]);
		for (let grew = true; grew;) {
			grew = false;
			for (const l of LINKS) {
				if (l.relation !== 'internal' || seen.has(l.from) === seen.has(l.to)) continue;
				seen.add(l.from).add(l.to);
				grew = true;
			}
		}
		expect([...seen].sort()).toEqual(own.sort());
	});

	it('joins different networks only where that is declared', () => {
		for (const l of LINKS) {
			const [a, b] = [node(l.from).network, node(l.to).network];
			if (l.relation === 'internal') expect(a).toBe(b);
			else if (l.relation === 'exchange-port') expect([a, b]).toContain(null);
			else expect(a !== b && a !== null && b !== null).toBe(true);
		}
		const ports = LINKS.filter((l) => l.relation === 'exchange-port');
		expect(ports.map((l) => node(l.from).network).sort()).toEqual([...PARTICIPANTS].sort());
		expect(ports.every((l) => l.to === EXCHANGE.id)).toBe(true);
		// Some meet beside the exchange, and one only reaches the rest through another.
		expect(LINKS.some((l) => l.relation === 'private-interconnection')).toBe(true);
		expect(LINKS.some((l) => l.relation === 'transit')).toBe(true);
	});

	it('gives every participant of the exchange one port', () => {
		expect(PORTS.map((p) => p.network).sort()).toEqual([...PARTICIPANTS].sort());
	});

	it('draws both shapes of a link point for point between its two ends', () => {
		for (const l of LINKS) {
			const { physical, logical, share } = SHAPES.get(l.id)!;
			expect(physical).toHaveLength(logical.length);
			expect(share).toHaveLength(logical.length);
			expect(share[0]).toBe(0);
			expect(share.at(-1)).toBeCloseTo(1, 6);
			expect(share.every((s, i) => i === 0 || s > share[i - 1]!)).toBe(true);
			expect(logical[0]!.distanceTo(node(l.from).place)).toBeLessThan(1);
			if (l.relation !== 'exchange-port')
				expect(logical.at(-1)!.distanceTo(node(l.to).place)).toBeLessThan(1);
		}
	});

	it('keeps every line on the land', () => {
		// The outline is coarse, and harbour cities lie on it: a few kilometres are allowed.
		const lines: [string, readonly Vector3[]][] = [
			...LINKS.map((l): [string, readonly Vector3[]] => [l.id, SHAPES.get(l.id)!.physical]),
			['coast', SHORE_SHAPE.physical]
		];
		for (const [id, line] of lines)
			for (let i = 1; i < line.length; i++)
				for (const t of [0, 0.25, 0.5, 0.75]) {
					const { lat, lon } = localToGeo(line[i - 1]!.clone().lerp(line[i]!, t));
					expect(
						offshore(geoToPlane(lat, lon)),
						`${id} at ${lat.toFixed(3)}, ${lon.toFixed(3)}`
					).toBeLessThan(4000);
				}
	});

	it('grows the city out of the exchange without a gap', () => {
		expect(METRO.length).toBeGreaterThanOrEqual(25);
		expect(METRO.length).toBeLessThanOrEqual(40);
		const reached = new Map([['exchange', 0]]);
		for (const l of METRO) {
			if (l.load > 0) {
				expect(reached.has(l.from), `${l.from} comes before ${l.to}`).toBe(true);
				expect(l.start).toBeGreaterThanOrEqual(reached.get(l.from)! - 250);
				reached.set(l.to, l.start + l.length);
			}
		}
		expect(METRO.some((l) => l.own)).toBe(true);
	});
});

describe('ways of the signal', () => {
	it.each(WEB_ROUTE_IDS)('makes %s one line without leaps, on the land and above it', (id) => {
		for (const logical of [0, 1]) {
			const path = webPath(id, logical);
			expect(path.length).toBeGreaterThan(1000);
			const step = path.length / 400;
			const last = path.point(0, new Vector3());
			for (let i = 1; i <= 400; i++) {
				const p = path.point(i * step, new Vector3());
				expect(p.distanceTo(last)).toBeLessThan(step * 1.01);
				last.copy(p);
			}
		}
	});

	it('leads both possible ways to the same place, and takes the longer one', () => {
		const end = (id: 'chosen' | 'other') => WEB_ROUTES[id].logical.at(-1)!;
		expect(end('chosen').distanceTo(end('other'))).toBeLessThan(1);
		expect(end('chosen').distanceTo(node(DESTINATION).place)).toBeLessThan(1);
		expect(webPath('chosen', 1).length).toBeGreaterThan(webPath('other', 1).length);
	});
});

describe('the state', () => {
	it('blends without leaving the range and arrives exactly', () => {
		const full = Object.fromEntries(
			Object.keys(WEB_STILL).map((k) => [k, k === 'signals' ? [webSignal('home', 0.4), webSignal()] : 1])
		) as unknown as Web;
		const out: Web = structuredClone(WEB_STILL);
		for (let t = 0; t <= 1; t += 0.05) {
			blendWeb(WEB_STILL, full, t, out);
			for (const [k, v] of Object.entries(out)) if (k !== 'signals') expect(v).toBeGreaterThanOrEqual(0);
			expect(out.signals[0].glow).toBeGreaterThanOrEqual(0);
			expect(out.signals[0].glow).toBeLessThanOrEqual(1);
		}
		expect(blendWeb(WEB_STILL, full, 1, out)).toEqual(full);
	});
});

/** Where the camera stands, in metres from the middle of the Earth. */
const eye = (p: Pose) => new Vector3(0, 0, p.dist).applyQuaternion(p.quat).add(p.focus);
/** The larger of how far the picture moves, in heights of the window, and how much it grows. */
function change(a: Pose, b: Pose): number {
	const [p, q] = [eye(a), eye(b)];
	const near = Math.min(p.length(), q.length()) - EARTH_RADIUS;
	const scale = 2 * Math.tan((FOV_DEG / 2) * DEG) * Math.max(Math.min(a.dist, b.dist, near * 4), 1);
	return Math.max(
		p.distanceTo(q) / scale,
		(a.quat.angleTo(b.quat) / DEG / FOV_DEG) * 1,
		Math.abs(a.shiftX - b.shiftX),
		Math.abs(a.shiftY - b.shiftY)
	);
}

/** Most that one frame may change at 60 frames a second, and most that this may grow or shrink. */
const FASTEST = 0.12;
const JOLT = 0.012;

describe('the cameras', () => {
	it('moves gently from rest to rest', () => {
		expect(glide(0)).toBe(0);
		expect(glide(1)).toBe(1);
		expect(glide(0.5)).toBeCloseTo(0.5, 9);
		expect(glide(0.001) / 0.001).toBeLessThan(0.01);
		for (let t = 0.01; t <= 1; t += 0.01) expect(glide(t)).toBeGreaterThan(glide(t - 0.01));
	});

	it.each(FRAMES)('comes down to the neighbourhood with north at the top ($width × $height)', (frame) => {
		const from = openingPose(frame);
		const end = descentPose(DESCENT_S, from);
		expect(end.dist).toBeCloseTo(HANDOVER.dist, 6);
		expect(end.focus.distanceTo(QUARTER.origin)).toBeLessThan(1);
		const start = descentPose(0, from);
		expect(eye(start).distanceTo(eye(from))).toBeLessThan(5000);
		let last = start;
		let speed = 0;
		for (let t = 1 / 60; t <= DESCENT_S + 0.001; t += 1 / 60) {
			const pose = descentPose(t, from);
			const now = change(last, pose);
			expect(now).toBeLessThan(FASTEST);
			expect(Math.abs(now - speed), `at ${t.toFixed(2)} s`).toBeLessThan(JOLT);
			speed = now;
			expect(pose.dist).toBeLessThan(last.dist + 1);
			// While the map is read as a map, up on the screen is north.
			if (pose.dist > 1e5) {
				const up = new Vector3(0, 1, 0).applyQuaternion(pose.quat);
				const here = pose.focus.clone().normalize();
				const north = new Vector3(0, 1, 0).addScaledVector(here, -here.y).normalize();
				if (t > 1) expect(up.angleTo(north) / DEG, `at ${t.toFixed(2)} s`).toBeLessThan(35);
			}
			last = pose;
		}
	});

	it.each(FRAMES)(
		'flies without a jolt, and each scene begins where the last ended ($width × $height)',
		(frame) => {
			let last: Pose | null = null;
			let speed = 0;
			for (const id of SCENES) {
				const { duration, compose } = MAP_SCENES[id];
				for (let i = 0; i <= duration * 60; i++) {
					const { pose } = compose(i / 60, frame);
					const now = last ? change(last, pose) : 0;
					const when = `${id} at ${(i / 60).toFixed(2)} s`;
					expect(now, when).toBeLessThan(i ? FASTEST : 0.001);
					expect(Math.abs(now - speed), when).toBeLessThan(JOLT);
					speed = now;
					// Never below the ground or inside the Earth.
					expect(eye(pose).length() - EARTH_RADIUS).toBeGreaterThan(50);
					last = pose;
				}
			}
		}
	);

	it('gives the same picture for the same moment', () => {
		for (const id of SCENES)
			for (const t of [0, 3.7, 11.1]) {
				const [a, b] = [0, 1].map(() => MAP_SCENES[id].compose(t, makeFrame(1200, 700)));
				expect(a).toEqual(b);
			}
	});

	it.each(FRAMES)('ends with both cities on the visible side of the globe ($width × $height)', (frame) => {
		const { pose, web } = MAP_SCENES.coast.compose(MAP_SCENES.coast.duration, frame);
		const at = eye(pose);
		for (const id of ['taipei', 'los-angeles'] as const) {
			const p = webAnchor(id);
			expect(at.clone().sub(p).dot(p)).toBeGreaterThan(0);
			const q = p.clone().sub(at).applyQuaternion(pose.quat.clone().invert());
			const tan = Math.tan((FOV_DEG / 2) * DEG);
			const x = 0.5 + pose.shiftX + q.x / -q.z / (2 * tan * frame.aspect);
			const y = 0.5 - pose.shiftY - q.y / -q.z / (2 * tan);
			expect(x).toBeGreaterThan(0.04);
			expect(x).toBeLessThan(0.96);
			expect(y).toBeGreaterThan(0.04);
			expect(y).toBeLessThan(0.96);
		}
		expect(web.places).toBe(1);
		// No line of any network is left on the globe beside the one that led to the sea.
		expect(web.backbone).toBe(1);
		expect(web.signals.every((s) => s.glow < 0.01)).toBe(true);
		expect(web.shore).toBe(0);
	});
});

function cityOf(id: string): [number, number] {
	const n = topology.nodes.find((q) => q.id === id)!;
	return [n.lat, n.lon];
}

/** Metres from the land; 0 on it. */
function offshore([x, y]: [number, number]): number {
	let inside = false;
	let near = Infinity;
	for (let i = 0, j = OUTLINE.length - 1; i < OUTLINE.length; j = i++) {
		const [[ax, ay], [bx, by]] = [OUTLINE[j]!, OUTLINE[i]!];
		if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
		const t = Math.min(
			1,
			Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1))
		);
		near = Math.min(near, Math.hypot(ax + t * (bx - ax) - x, ay + t * (by - ay) - y));
	}
	return inside ? 0 : near;
}
