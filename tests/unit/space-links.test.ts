import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import network from '#lib/data/network.json';
import placed from '#lib/data/requests.json';
import { Links } from '#lib/engine/actors/links.ts';
import { Director } from '#lib/engine/director.ts';
import { TIERS } from '#lib/engine/quality.ts';
import { sunDirection } from '#lib/engine/shaders/space.ts';
import { View } from '#lib/engine/view.ts';
import { ui } from '#lib/i18n/locales/en/ui.ts';
import { EARTH_RADIUS } from '#lib/physics/facts.ts';
import { SATELLITES, TEACHING } from '#lib/space/constellation.ts';
import * as views from '#lib/space/link-views.ts';
import { periodOf, positionAt } from '#lib/space/orbit.ts';
import { readPeople } from '#lib/space/people.ts';
import { raceAt, raceDuration, resultOf, signalAt, SLOWED } from '#lib/space/race.ts';
import { LICENSED, LIMITS, LOS_ANGELES, networkOf, onGround, overTime, TAIPEI } from '#lib/space/route.ts';
import { CLEAR, clearanceOf, elevationOf, longestLink } from '#lib/space/visibility.ts';
import { aboutKey, viewOfId } from '#lib/tour/explore.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { SPACE } from '#lib/tour/space.ts';
import { roomBeside } from '#lib/travel/camera.ts';
import { DEG, geoToUnit } from '#lib/world/math.ts';
import type { Pose } from '#lib/world/pose.ts';

const WINDOWS = [
	[1440, 900],
	[1920, 1080],
	[1180, 820],
	[768, 1024],
	[390, 844]
] as const;
const a = new Vector3();
const b = new Vector3();

function seen(pose: Pose, width: number, height: number): View {
	const view = new View();
	Object.assign(view, { width, height, dpr: 1 });
	view.update(pose);
	return view;
}

describe('the net of links', () => {
	const { links, levels, reached } = views.net();

	it('gives every satellite at most three links, and leaves none out', () => {
		const count = new Map<number, number>();
		for (const { from, to } of links)
			for (const node of [from, to]) count.set(node, (count.get(node) ?? 0) + 1);
		expect(count.size).toBe(TEACHING.planes * TEACHING.perPlane);
		expect(Math.max(...count.values())).toBe(3);
		expect(new Set(links.map(({ from, to }) => `${Math.min(from, to)}-${Math.max(from, to)}`)).size).toBe(
			links.length
		);
		expect(Math.max(...reached)).toBeLessThanOrEqual(levels);
	});

	it('holds only links that are free of the Earth and within reach, at every moment of a whole orbit', () => {
		const reach = longestLink(TEACHING.altitude);
		for (let clock = 0; clock <= 6000; clock += 250)
			for (const { from, to } of links) {
				positionAt(SATELLITES[from]!, clock, a);
				positionAt(SATELLITES[to]!, clock, b);
				expect(clearanceOf(a, b)).toBeGreaterThanOrEqual(CLEAR);
				expect(a.distanceTo(b)).toBeLessThanOrEqual(reach);
			}
	});

	it('begins by day, from the Philippine Sea to the north of the Pacific', () => {
		expect(views.lasersClock(0)).toBe(views.START);
		// The Sun of the catalogue's day, as `Heavens` has it for an epoch of 16:00 UTC.
		const sun = sunDirection(Date.UTC(2026, 11, 16, 16) / 1000 + views.START, new Vector3());
		const height = Math.asin(sun.dot(views.onChain(0, views.START, a).normalize())) / DEG;
		expect(height).toBeGreaterThan(20);
		const places = [0, 1, 2, 3].map((hop) => {
			views.onChain(hop, views.START, a).normalize();
			return [Math.asin(a.y) / DEG, Math.atan2(-a.z, a.x) / DEG] as const;
		});
		for (const [i, [lat, lon]] of places.entries()) {
			expect(Math.abs(lat - [16.7, 26.5, 35.6, 43.6][i]!)).toBeLessThan(1);
			expect(Math.abs(lon - [125.5, 134.5, 145.1, 158.2][i]!)).toBeLessThan(1);
		}
	});

	it('grows from the first link, with the chain of the signal ahead of the signal', () => {
		expect(links.filter((l) => l.level === 0)).toHaveLength(1);
		const chain = links.filter((l) => l.chain >= 0).sort((x, y) => x.chain - y.chain);
		expect(chain.map((l) => [l.from, l.to])).toEqual(
			[0, 1, 2].map((i) => [views.CHAIN[i]!, views.CHAIN[i + 1]!])
		);
		for (let t = 0; t <= views.LASERS.end; t += 0.05) {
			const { hop, spread, space } = views.lasersAt(t);
			if (space > 0.5)
				for (const l of chain)
					if (hop > l.chain + 0.01) expect(spread * levels).toBeGreaterThan(l.level - 0.02);
		}
	});
});

describe('the two ways and the race', () => {
	const paths = views.theWays();

	it('uses only links that are free of the Earth, and satellites high enough over both cities', () => {
		const up = paths.space.segments[0]!;
		const down = paths.space.segments.at(-1)!;
		expect(up.from.distanceTo(onGround(TAIPEI))).toBeLessThan(1);
		expect(down.to.distanceTo(onGround(LOS_ANGELES))).toBeLessThan(1);
		expect(elevationOf(up.from, up.to)).toBeGreaterThanOrEqual(LIMITS.elevation);
		expect(elevationOf(down.to, down.from)).toBeGreaterThanOrEqual(LIMITS.elevation);
		for (const { from, to } of paths.space.segments.slice(1, -1)) {
			expect(clearanceOf(from, to)).toBeGreaterThanOrEqual(LIMITS.clear);
			expect(from.length() - EARTH_RADIUS).toBeCloseTo(LICENSED.altitude, -1);
		}
	});

	it('puts both signals exactly where the calculation has them', () => {
		for (let clock = 0; clock <= 13; clock += 0.37) {
			const race = raceAt(paths, clock);
			for (const id of ['glass', 'space'] as const) {
				expect(views.placeOn(paths[id], clock / SLOWED, a).distanceTo(race[id].position)).toBeLessThan(1e-3);
				expect(a.distanceTo(signalAt(paths[id], clock / SLOWED).position)).toBeLessThan(1e-3);
			}
		}
	});

	it('stops each clock when its light arrives, in real time and slowed down', () => {
		const { glass, space } = paths;
		expect(views.clocksAt(views.RACE.close[0])).toBeNull();
		const blink = views.clocksAt(views.RACE.real + 0.05)!;
		expect(blink.slower).toBe(1);
		expect(blink.arrived).toEqual({ space: 0.05 >= space.delay, glass: 0.05 >= glass.delay });
		const at = views.arrivals();
		for (const id of ['glass', 'space'] as const) {
			expect(at[id] - views.RACE.slow).toBeCloseTo(paths[id].delay * SLOWED, 6);
			expect(views.clocksAt(at[id] - 0.02)!.arrived[id]).toBe(false);
			const after = views.clocksAt(at[id] + 0.02)!;
			expect(after.arrived[id]).toBe(true);
			expect(after[id]).toBeCloseTo(paths[id].delay * 1000, 6);
		}
		const end = views.clocksAt(views.RACE.end)!;
		expect(end.slower).toBe(SLOWED);
		expect(end.arrived).toEqual({ space: true, glass: true });
		expect(Math.max(at.glass, at.space)).toBeLessThan(views.RACE.end - 2);
		expect(end.space < end.glass).toBe(resultOf(paths).first === 'space');
	});

	it('lets light cross the lane of glass later by the group index, without overlapping pulses', () => {
		const t = 1.1;
		expect(views.lightIn('space', t, 1.465) / views.lightIn('glass', t, 1.465)).toBeCloseTo(1.465, 9);
		expect(views.lightIn('glass', views.BEAT.every - 1e-6, 1.465)).toBeGreaterThan(1.05);
	});
});

describe('the pairs of the laboratory', () => {
	it('begin with the story, and take the middle moment of an orbit for every pair', () => {
		expect(views.PAIRS[0]).toMatchObject({ id: 'taipei-los-angeles', from: TAIPEI, to: LOS_ANGELES });
		expect(views.waysOf(0)).toBe(views.theWays());
		expect(views.PAIRS.length).toBeLessThanOrEqual(5);
		const satellites = networkOf(LICENSED);
		const orbit = { duration: periodOf(EARTH_RADIUS + LICENSED.altitude), step: 20 };
		for (const { from, to, moment } of views.PAIRS) {
			const spread = overTime(satellites, from, to, orbit)!;
			expect(spread.reach).toBe(1);
			expect(moment).toBe(spread.typical);
		}
	});

	it('have different winners: glass only where the way is short', () => {
		const first = views.PAIRS.map((_, i) => resultOf(views.waysOf(i)).first);
		expect(first).toEqual(['space', 'glass', 'space', 'space', 'space']);
		expect(views.PAIRS.some(({ from, to }) => from.lat < 0 && to.lat < 0)).toBe(true);
	});

	it.each(WINDOWS)(
		'can be seen whole, the far ones with the middle of the Earth as focus, at %i × %i',
		(width, height) => {
			const frame = makeFrame(width, height);
			const room = roomBeside(frame);
			views.PAIRS.forEach(({ id }, pair) => {
				const pose = views.pairView(frame, pair);
				expect(views.isNear(pair), id).toBe(id === 'london-paris');
				expect(pose.focus.length(), id).toBeCloseTo(views.isNear(pair) ? EARTH_RADIUS : 0, 3);
				const view = seen(pose, width, height);
				const { glass, space } = views.waysOf(pair);
				for (const path of [glass, space])
					for (let k = 0; k <= 1; k += 0.04) {
						views.placeOn(path, path.delay * k, a);
						expect(view.behindEarth(a.multiplyScalar(1.0006)), id).toBe(false);
						view.project(a, b);
						expect(b.x / width, id).toBeGreaterThan(room.left - 0.03);
						expect(b.x / width, id).toBeLessThan(room.right + 0.03);
						expect(b.y / height, id).toBeGreaterThan(room.top - 0.03);
						expect(b.y / height, id).toBeLessThan(room.bottom + 0.03);
					}
			});
		}
	);
});

describe('"Glass or space?"', () => {
	const lab = viewOfId('route-lab')!.view;
	const visit = (pair: number, width = 1440, height = 900) => {
		const d = new Director(width, height);
		d.open('route-lab');
		if (pair) d.choose('lab-pair', pair);
		while (d.flying) d.advance(1 / 30);
		return d;
	};
	/** Seconds until nothing plays any more: then "Replay" can be chosen. */
	const played = (d: Director) => {
		let seconds = 0;
		for (; d.demonstrating && seconds < 60; seconds += 1 / 30) d.advance(1 / 30);
		return seconds;
	};
	const ms = (d: Director) => d.measures.figures!.map(({ value }) => value);

	it('is over when both lights have arrived, and plays a longer pair whole after a short one', () => {
		const all = views.PAIRS.map((_, pair) => raceDuration(views.waysOf(pair)));
		expect(Math.max(...all)).toBeLessThan(lab.plays!);
		const d = visit(1);
		for (const pair of [1, 3, 1, 4]) {
			if (pair !== 1 || d.choices['lab-pair'] !== 1) d.choose('lab-pair', pair);
			while (d.flying) d.advance(1 / 30);
			const seconds = played(d);
			expect(seconds, `pair ${pair}`).toBeGreaterThan(all[pair]!);
			expect(seconds, `pair ${pair}`).toBeLessThan(all[pair]! + 1.6);
			const { glass, space } = views.waysOf(pair);
			expect(ms(d)[0], `pair ${pair}`).toBeCloseTo(space.delay * 1000, 6);
			expect(ms(d)[1], `pair ${pair}`).toBeCloseTo(glass.delay * 1000, 6);
		}
		d.replayView();
		while (d.flying) d.advance(1 / 30);
		expect(d.demonstrating).toBe(true);
		expect(Math.max(...ms(d))).toBeLessThan(1);
	});

	it('turns around the ground between two near cities, and around the Earth otherwise', () => {
		expect(visit(0).subject).toBe('earth');
		const d = visit(1);
		expect(d.subject).toBe('place');
		const before = d.pose.dist;
		d.controls.zoom(-0.5);
		for (let i = 0; i < 60; i++) d.advance(1 / 30);
		expect(d.pose.dist).toBeLessThan(before * 0.8);
		d.choose('lab-pair', 2);
		while (d.flying) d.advance(1 / 30);
		expect(d.subject).toBe('earth');
	});

	it('has the same short remark below both numbers, which then stand side by side on a phone', () => {
		for (const pair of views.PAIRS.keys()) {
			const { figures } = lab.measures!(3, { 'lab-pair': pair, 'lab-way': 2 });
			expect(figures!.map(({ note }) => note)).toEqual(['figure.transit.200', 'figure.transit.200']);
			expect(ui[aboutKey(lab, { 'lab-pair': pair }) as keyof typeof ui]).toMatch(
				pair ? /ideal/ : /server\.$/
			);
		}
	});

	it.each([
		[390, 844],
		[768, 1024]
	])('leaves the numbers and the lists their room in a tall window, %i × %i', (width, height) => {
		const frame = makeFrame(width, height);
		views.PAIRS.forEach(({ id }, pair) => {
			const { pose } = lab.compose(frame, 3, { 'lab-pair': pair, 'lab-way': 2 });
			const view = seen(pose, width, height);
			const { glass, space } = views.waysOf(pair);
			for (const path of [glass, space])
				for (let k = 0; k <= 1; k += 0.04) {
					views.placeOn(path, path.delay * k, a);
					expect(view.behindEarth(a.multiplyScalar(1.0006)), id).toBe(false);
					view.project(a, b);
					expect(b.y, id).toBeGreaterThan(170);
					expect(b.y, id).toBeLessThan(height * 0.6);
				}
		});
	});
});

describe('names that stay', () => {
	it.each(['paths', 'race', 'both', 'message'])('are all there when %s rests', (id) => {
		const { marks = [], duration, hold } = SPACE.find((s) => s.id === id)!;
		const before = marks.filter(({ from, to }) => from <= duration - 0.5 && to > duration - 0.5);
		expect(before.length).toBeGreaterThanOrEqual(id === 'both' || id === 'message' ? 2 : 4);
		for (const { id: name, to } of before) expect(to, name).toBeGreaterThan(duration + hold);
	});

	it('say what a disc is at a large one, away from the places where the five arrive', () => {
		const { lat, lon } = network.hubs.find(({ city }) => city === views.NAMED)!;
		const at = geoToUnit(lat, lon);
		const largest = [...views.cities()].sort((x, y) => y.arrivals.length - x.arrivals.length).slice(0, 2);
		expect(Math.min(...largest.map((c) => c.at.distanceTo(at)))).toBeLessThan(1e-9);
		for (const { sky, city } of views.requests()) if (sky) expect(city.angleTo(at) / DEG).toBeGreaterThan(30);
	});
});

describe('a thousand requests', () => {
	const all = views.requests();
	const again = 'Make the places again: .venv/bin/python -I scripts/part-07/place_requests.py';
	const people = Uint8Array.from(readFileSync('static/data/space/people.bin'));

	it('begins at places that were made from the people and the cities of today', () => {
		expect(createHash('sha256').update(people).digest('hex'), again).toBe(placed.people);
		expect(
			placed.cities.filter((name) => !network.hubs.some(({ city }) => city === name)),
			again
		).toEqual([]);
		expect(placed.places, again).toHaveLength(995);
		// The text of the note says how many people the rule leaves out.
		expect(placed.leftOut / placed.inView, again).toBeLessThan(0.1);
	});

	it('begins five in space and all others on the ground', () => {
		expect(all).toHaveLength(1000);
		expect(all.filter((r) => r.sky)).toHaveLength(5);
		for (const { from, to } of all) {
			expect(from.length()).toBeCloseTo(1, 6);
			expect(to.length()).toBeCloseTo(1, 6);
		}
	});

	it('begins on the ground only where people are online, and spread like them', () => {
		const map = readPeople(people.buffer);
		const online = Array.from({ length: map.online }, (_, i) => new Vector3().fromArray(map.points, i * 4));
		const ground = all.filter((r) => !r.sky);
		for (const { from } of ground)
			// Places are kept in hundredths of a degree.
			expect(Math.min(...online.map((at) => at.distanceToSquared(from))), again).toBeLessThan(
				(0.02 * DEG) ** 2
			);
		// India has about a quarter of the people online who can be seen, Australia hardly any.
		const within = (south: number, north: number, west: number, east: number) =>
			ground.filter(({ from }) => {
				const [lat, lon] = [Math.asin(from.y) / DEG, Math.atan2(-from.z, from.x) / DEG];
				return lat > south && lat < north && lon > west && lon < east;
			}).length;
		expect(within(8, 30, 70, 88)).toBeGreaterThan(200);
		expect(within(-45, -11, 112, 154)).toBeLessThan(20);
	});

	it('brings every one of them over the ground to a city', () => {
		for (const { delay } of all) {
			expect(views.progressOf(delay, 0)).toBe(0);
			expect(views.progressOf(delay, 1)).toBeCloseTo(1, 9);
		}
		const arrivals = views.cities().flatMap((c) => c.arrivals);
		expect(arrivals).toHaveLength(1000);
		expect(Math.max(...arrivals)).toBeLessThan(1);
		expect(views.bothAt(views.BOTH.run[0]).down).toBe(1);
	});

	it.each(WINDOWS)('never shows invented places without saying so, at %i × %i', (width, height) => {
		const frame = makeFrame(width, height);
		const at = new Vector3();
		for (const id of ['both', 'message']) {
			const step = SPACE.find((s) => s.id === id)!;
			const name = step.marks?.find((mark) => mark.id === 'illustrative');
			let shown = 0;
			for (let t = 0; t <= step.duration; t += 0.1) {
				const { pose, space } = step.compose(t, frame);
				if (!(space!.links!.crowd > 0.15)) continue;
				shown++;
				expect(name!.from <= t && t < name!.to, `${id} ${t}`).toBe(true);
				const { lat, lon } = name!.at as { lat: number; lon: number };
				geoToUnit(lat, lon, at).multiplyScalar(EARTH_RADIUS);
				seen(pose, width, height).project(at, b);
				expect(b.x > 0 && b.x < width && b.y > 0 && b.y < height, `${id} ${t}`).toBe(true);
			}
			expect(shown, id).toBeGreaterThan(3);
		}
	});
});

describe('one message', () => {
	it('takes one way without a gap from the ship to the server', () => {
		const { stops, legs } = views.course();
		expect(legs.map((l) => l.id)).toEqual(['up', 'between', 'down', 'land', 'sea', 'home']);
		expect(legs.map((l) => l.through)).toEqual(['space', 'space', 'space', 'ground', 'ground', 'ground']);
		expect(legs.at(-1)!.to).toBeCloseTo(1, 9);
		expect(views.onCourse(0, a).distanceTo(stops.ship)).toBeLessThan(1);
		expect(views.onCourse(1, a).distanceTo(stops.server)).toBeLessThan(1);
		for (let k = 0; k < 1; k += 0.0005)
			expect(views.onCourse(k, a).distanceTo(views.onCourse(k + 0.0005, b))).toBeLessThan(4e4);
		expect(clearanceOf(stops.first, stops.second)).toBeGreaterThanOrEqual(CLEAR);
		expect(elevationOf(stops.ship, stops.first)).toBeGreaterThanOrEqual(TEACHING.limit);
		expect(elevationOf(stops.station, stops.second)).toBeGreaterThanOrEqual(TEACHING.limit);
	});
});

describe('cameras', () => {
	const STEPS = [
		[views.lasersView, views.LASERS.end],
		[views.pathsView, views.PATHS.end],
		[views.raceView, views.RACE.end],
		[views.bothView, views.BOTH.end],
		[views.messageView, views.MESSAGE.end]
	] as const;

	it.each(WINDOWS)('move without a jump, also from step to step, at %i × %i', (width, height) => {
		const frame = makeFrame(width, height);
		let last: Vector3 | null = null;
		for (const [view, end] of STEPS) {
			for (let t = 0; t <= end + 1e-6; t += 1 / 30) {
				const { position, altitude } = seen(view(frame, Math.min(t, end)), width, height);
				if (last) expect(position.distanceTo(last) / altitude).toBeLessThan(0.09);
				last = position.clone();
			}
		}
	});

	it.each(WINDOWS)('show both ways whole, clear of the text, at %i × %i', (width, height) => {
		const frame = makeFrame(width, height);
		const view = seen(views.raceView(frame, 0), width, height);
		const room = roomBeside(frame);
		const { glass, space } = views.theWays();
		for (const path of [glass, space])
			for (let k = 0; k <= 1; k += 0.02) {
				views.placeOn(path, path.delay * k, a);
				expect(view.behindEarth(a.multiplyScalar(1.0006))).toBe(false);
				view.project(a, b);
				expect(b.x / width).toBeGreaterThan(room.left - 0.02);
				expect(b.x / width).toBeLessThan(room.right + 0.001);
				expect(b.y / height).toBeGreaterThan(room.top - 0.01);
				expect(b.y / height).toBeLessThan(room.bottom);
			}
	});

	// Where the remark below the lead ends in the rest of `race`, as measured; on its side, the buttons.
	it.each([
		[390, 844, 328],
		[375, 667, 322],
		[768, 1024, 416],
		[844, 390, 42]
	])('leave the name "Illustrative route" its room below the words at %i × %i', (width, height, words) => {
		const view = seen(views.raceView(makeFrame(width, height), 36), width, height);
		view.project(views.theWays().space.segments[4]!.from, b);
		// Two lines of 18 px, and the pole: 34 px, or half of that where there is little room.
		expect(b.y).toBeGreaterThan(words + 36 + (height > width ? 34 + 14 : 17));
		for (const { from, to } of views.theWays().glass.segments)
			for (const at of [from, to]) expect(view.project(at, b).y).toBeLessThan(height - 110);
	});

	it.each(WINDOWS)('keep the message in the free part of the window at %i × %i', (width, height) => {
		const frame = makeFrame(width, height);
		const room = roomBeside(frame);
		for (let t = views.MESSAGE.sent[0]; t <= views.MESSAGE.end; t += 0.2) {
			const view = seen(views.messageView(frame, t), width, height);
			views.onCourse(views.messageAt(t).sent, a);
			expect(view.behindEarth(a.multiplyScalar(1.0006))).toBe(false);
			view.project(a, b);
			expect(b.x / width, `x at ${t}`).toBeGreaterThan(room.left - 0.02);
			expect(b.x / width, `x at ${t}`).toBeLessThan(room.right + 0.02);
			expect(b.y / height, `y at ${t}`).toBeGreaterThan(room.top - 0.02);
			expect(b.y / height, `y at ${t}`).toBeLessThan(room.bottom + 0.02);
		}
	});
});

describe('the actor', () => {
	const LIGHT = { night: 0, fill: 0.8, sun: new Vector3(1, 0, 0) };

	it.each(WINDOWS)(
		'names both lanes at their upper left corner, before the globe, at %i × %i',
		(width, height) => {
			const links = new Links(new Scene(), TIERS.high);
			const frame = makeFrame(width, height);
			const time = (views.RACE.open[1] + views.RACE.close[0]) / 2;
			const view = seen(views.raceView(frame, time), width, height);
			links.update(view, views.raceStateAt(time), 0, LIGHT);
			const bars = views.lanesIn(frame);
			for (const id of ['space', 'glass'] as const) {
				expect(links.anchor(`lane-${id}`, a)).toBe(true);
				expect(view.behindEarth(a), id).toBe(false);
				view.project(a, b);
				expect(b.x).toBeCloseTo(bars[id].x - bars[id].half, 3);
				expect(b.y).toBeCloseTo(bars[id].y - bars[id].high, 3);
			}
			links.dispose();
		}
	);

	it('needs few draw calls and triangles, and nothing while the group rests', () => {
		const scene = new Scene();
		const links = new Links(scene, TIERS.high);
		const frame = makeFrame(1440, 900);
		type Drawn = {
			visible: boolean;
			geometry: { index: { count: number } | null; instanceCount?: number };
		};
		const drawn = () => (scene.children as unknown as Drawn[]).filter((o) => o.visible);
		links.update(seen(views.raceView(frame, 0), 1440, 900), views.LINKS_STILL, 0, LIGHT);
		expect(drawn()).toHaveLength(0);
		for (const [at, view, end] of [
			[views.lasersAt, views.lasersView, views.LASERS.end],
			[views.pathsAt, views.pathsView, views.PATHS.end],
			[views.raceStateAt, views.raceView, views.RACE.end],
			[views.bothAt, views.bothView, views.BOTH.end],
			[views.messageAt, views.messageView, views.MESSAGE.end]
		] as const)
			for (let t = 0; t <= end; t += 0.5) {
				links.update(seen(view(frame, t), 1440, 900), at(t), views.lasersClock(t), LIGHT);
				const now = drawn();
				expect(now.length).toBeLessThanOrEqual(6);
				let triangles = 0;
				for (const { geometry } of now)
					triangles += ((geometry.index?.count ?? 0) / 3) * (geometry.instanceCount ?? 1);
				expect(triangles).toBeLessThan(8000);
			}
		expect(links.anchor('message', a)).toBe(true);
		views.PAIRS.forEach((_, pair) => {
			const state = { ...views.raceStateAt(views.RACE.slow + 2), pair };
			links.update(seen(views.pairView(frame, pair), 1440, 900), state, 0, LIGHT);
			expect(drawn().length).toBeLessThanOrEqual(6);
			expect(links.anchor('space', a)).toBe(true);
			views.placeOn(views.waysOf(pair).space, state.elapsed / 1000, b);
			expect(a.distanceTo(b)).toBeLessThan(1);
		});
		expect(links.anchor('lane-glass', a)).toBe(false);
		links.dispose();
		expect(scene.children).toHaveLength(0);
	});
});
