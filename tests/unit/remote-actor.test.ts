import { Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { remoteAnchor, type RemoteAnchorId } from '../../src/lib/engine/actors/remote-anchors';
import {
	courseOf,
	fillWay,
	GATEWAY_LOOK,
	dishTurn,
	makeWay,
	RADIO_ENDS,
	radioEnd,
	shareOf,
	signalAt,
	SKY_PLACES,
	stopsOf
} from '../../src/lib/engine/actors/remote-courses';
import { FLOW_LINES, FLOW_REACH } from '../../src/lib/engine/actors/remote-flow';
import {
	antennaPart,
	CROWN,
	directionOf,
	HIGH_POSE,
	highWings,
	layerAt,
	LAYERS,
	lookOf,
	lowWings,
	pointingOf,
	poseVehicle,
	towards
} from '../../src/lib/engine/actors/remote-layers';
import { sinceChange } from '../../src/lib/engine/actors/remote-lines';
import { Ribbons, stroke } from '../../src/lib/engine/actors/remote-ribbons';
import { towerModel } from '../../src/lib/engine/actors/remote-tower';
import { packLook } from '../../src/lib/engine/shaders/remote';
import { View } from '../../src/lib/engine/view';
import { EARTH_RADIUS } from '../../src/lib/physics/facts';
import aircabin from '../../src/lib/remote/layout/aircabin.json';
import antennas from '../../src/lib/remote/layout/antennas.json';
import { elevationOf, handovers, SCENE } from '../../src/lib/remote/orbits';
import { atSpot, attitudeOf, HIGH, positionOf, SITES, toFrame } from '../../src/lib/remote/places';
import { type CourseId, REMOTE_STILL, type Remote } from '../../src/lib/remote/state';
import { STATES, UNIT_SPEED } from '../../src/lib/remote/sharing';
import { contactAt, TOWER_HEIGHT } from '../../src/lib/remote/towers';
import { DEG } from '../../src/lib/world/math';
import { Vector4 } from 'three';

const state = (r: Partial<Remote> = {}): Remote => ({ ...REMOTE_STILL, orbit: SCENE.from, ...r });
const COURSES: readonly CourseId[] = [
	'cabin',
	'first',
	'second',
	'ship',
	'home',
	'station',
	'tower',
	'land',
	'house'
];

describe('courses of the signal', () => {
	it.each(COURSES)('%s is one line without a gap', (id) => {
		const r = state({ flown: 60 });
		const course = courseOf(id, r)!;
		expect(course).not.toBeNull();
		const [before, after] = [new Vector3(), new Vector3()];
		for (const { from } of course.legs.slice(1)) {
			// A millimetre on either side of the joint; on a way through space, a metre.
			const step = course.length > 1e5 ? 1 : 1e-3;
			signalAt(id, (from - step) / course.length, r, before);
			signalAt(id, (from + step) / course.length, r, after);
			expect(before.distanceTo(after)).toBeLessThan(4 * step + 0.02);
		}
	});

	it('names every leg once, from 0 to 1', () => {
		for (const id of COURSES) {
			const stops = stopsOf(id, state());
			expect(stops[0]!.from).toBe(0);
			expect(stops.at(-1)!.to).toBeCloseTo(1, 9);
			expect(new Set(stops.map((s) => s.leg)).size).toBe(stops.length);
		}
	});

	it('finds a share from the name of a leg', () => {
		const r = state();
		const at = signalAtOf('cabin', shareOf('cabin', 'modem', 0.5, r), r);
		const [x, y, z] = aircabin.equipment.modem.at as [number, number, number];
		const { origin, quat } = attitudeOf('first', 0);
		const modem = new Vector3(x, y, z).applyQuaternion(quat).add(origin);
		expect(at.distanceTo(modem)).toBeLessThan(0.35);
		expect(shareOf('cabin', 'nowhere', 0.5, r)).toBe(0);
	});

	it('ends at the panel of the antenna, where the way through space begins', () => {
		const r = state({ flown: 90 });
		const end = signalAtOf('cabin', 1, r);
		expect(end.distanceTo(signalAtOf('first', 0, r))).toBeLessThan(0.15);
	});

	it('goes with its layer when the antenna is taken apart', () => {
		const [closed, open] = [state(), state({ radome: 1 })];
		const share = shareOf('cabin', 'antenna-panel', 0.5, closed);
		const way = signalAtOf('cabin', share, open).distanceTo(signalAtOf('cabin', share, closed));
		const panel = LAYERS.steered.find((l) => l.part === 'antenna-panel')!;
		expect(way).toBeCloseTo(panel.distance, 6);
		const below = shareOf('cabin', 'coax-transmit', 0.5, closed);
		expect(signalAtOf('cabin', below, open).distanceTo(signalAtOf('cabin', below, closed))).toBeLessThan(
			1e-6
		);
	});

	it('goes over one satellite, and from the ice over two', () => {
		const r = state();
		for (const id of SKY_PLACES) {
			const way = fillWay(id, r, makeWay());
			expect(way.over).toHaveLength(id === 'station' ? 2 : 1);
			expect(way.points[0]!.distanceTo(radioEnd(id, r))).toBeLessThan(1e-6);
			for (let i = 1; i < way.count; i++) expect(way.at[i]!).toBeGreaterThan(way.at[i - 1]!);
		}
		expect(fillWay('first', r, makeWay()).over).toEqual([-1]);
	});

	it('has no tower once the last one is out of reach', () => {
		expect(courseOf('tower', state({ flown: 60 }))).not.toBeNull();
		expect(contactAt(2300).tower).toBe(-1);
		expect(courseOf('tower', state({ flown: 2300 }))).toBeNull();
	});

	it('puts the ends of the radio links where the models have them', () => {
		expect(RADIO_ENDS.first.y).toBeCloseTo(CROWN.y + antennas.steered.panelFace.at[1]!, 6);
		expect(RADIO_ENDS.overland.y).toBeLessThan(-3);
	});
});

const signalAtOf = (id: CourseId, share: number, r: Remote) => {
	const out = new Vector3();
	expect(signalAt(id, share, r, out)).toBe(true);
	return out;
};

describe('antennas', () => {
	it('opens from the cover downwards and closes completely', () => {
		for (const kind of ['steered', 'flat'] as const) {
			const orders = LAYERS[kind].map((l) => l.order);
			for (const open of [0.2, 0.5, 0.8])
				for (let i = 1; i < orders.length; i++)
					expect(layerAt(kind, orders[i - 1]!, open)).toBeGreaterThanOrEqual(layerAt(kind, orders[i]!, open));
			for (const order of orders) {
				expect(layerAt(kind, order, 0)).toBe(0);
				expect(layerAt(kind, order, 1)).toBeCloseTo(1, 9);
			}
		}
	});

	it('looks at its satellite when it is closed', () => {
		const look = lookOf('first', 0, 0, 5, { azimuth: 0, elevation: 0 });
		const up = elevationOf(positionOf('first', 0), atSpot(HIGH));
		expect(look.elevation).toBeCloseTo(up, 1);
		const m = antennaPart('steered', 'antenna-panel', 0, look, new Matrix4());
		// The panel looks along x when it is level.
		const face = new Vector3(1, 0, 0).transformDirection(m);
		expect(face.angleTo(towards('first', 0, atSpot(HIGH)))).toBeLessThan(1e-4);
	});

	it('never looks below its horizon while it shows how it turns', () => {
		for (let t = 0; t < 40; t += 0.5) {
			const { elevation } = lookOf('first', 0, 1, t, { azimuth: 0, elevation: 0 });
			expect(elevation).toBeGreaterThan(5);
			expect(elevation).toBeLessThan(90);
		}
	});

	it('turns a direction into angles and back', () => {
		const d = new Vector3(0.3, 0.5, -0.8).normalize();
		expect(directionOf(pointingOf(d, { azimuth: 0, elevation: 0 })).distanceTo(d)).toBeLessThan(1e-9);
	});

	it('turns the dish on the ground to the high satellite', () => {
		const face = new Vector3(1, 0, 0).applyQuaternion(dishTurn(GATEWAY_LOOK));
		const want = toFrame('gateway', HIGH_POSE.origin.clone()).normalize();
		expect(face.angleTo(want)).toBeLessThan(1e-4);
	});

	it('turns the cells of a satellite to the sun', () => {
		const sun = new Vector3(0.4, 0.7, 0.2);
		const high = new Vector3(0, 1, 0).applyAxisAngle(new Vector3(0, 0, 1), highWings(sun));
		const low = new Vector3(0, 1, 0).applyAxisAngle(new Vector3(1, 0, 0), lowWings(sun));
		expect(high.x * sun.y - high.y * sun.x).toBeCloseTo(0, 9);
		expect(high.dot(sun)).toBeGreaterThan(0);
		expect(low.y * sun.z - low.z * sun.y).toBeCloseTo(0, 9);
		expect(low.dot(sun)).toBeGreaterThan(0);
	});
});

describe('places', () => {
	it('keeps an aircraft level, and lets a ship move a little', () => {
		const [origin, quat] = [new Vector3(), new Quaternion()];
		for (const id of ['first', 'second', 'overland', 'ship'] as const) {
			poseVehicle(id, 37, origin, quat);
			const a = attitudeOf(id, 37);
			const limit = id === 'ship' ? 0.3 * DEG : 1e-6;
			expect(quat.angleTo(a.quat)).toBeLessThan(limit);
			expect(origin.distanceTo(a.origin)).toBeLessThan(id === 'ship' ? 0.2 : 1e-6);
		}
	});

	it('knows where a label belongs', () => {
		const r = state({ flown: 60, radome: 1, racing: 1 });
		const out = new Vector3();
		const ids: RemoteAnchorId[] = [
			'first',
			'server',
			'antenna:ship',
			'steered:panel',
			'flat:board',
			'cabin:modem',
			'home:router',
			'station:dish',
			'gateway:dish',
			'satellite:high',
			'satellite:low',
			'satellite:station-2',
			'height:high',
			'tower',
			'tower:1',
			'race:low'
		];
		for (const id of ids) {
			out.set(0, 0, 0);
			expect(remoteAnchor(id, r, out), id).toBe(true);
			expect(out.length(), id).toBeGreaterThan(0.99 * EARTH_RADIUS);
		}
		expect(remoteAnchor('signal:0', r, out)).toBe(false);
	});

	it('names every layer of both antennas', () => {
		const out = new Vector3();
		for (const kind of ['steered', 'flat'] as const)
			for (const { key } of LAYERS[kind])
				expect(remoteAnchor(`${kind}:${key}` as RemoteAnchorId, state(), out), key).toBe(true);
	});

	it('puts the cabin and the station where their models were made for', async () => {
		const mountain = (await import('../../src/lib/remote/layout/mountain.json')).default;
		const ice = (await import('../../src/lib/remote/layout/ice.json')).default;
		expect(SITES.home).toMatchObject({
			lat: mountain.position.lat,
			lon: mountain.position.lon,
			up: mountain.position.up
		});
		expect(SITES.station).toMatchObject({
			lat: ice.position.lat,
			lon: ice.position.lon,
			up: ice.position.up
		});
	});
});

describe('the flow of shared data', () => {
	it('reaches 200 devices, every one over the nearest access point', () => {
		expect(FLOW_REACH).toHaveLength(STATES.at(-1)!);
		expect(FLOW_LINES).toHaveLength(aircabin.equipment['access-points'].at.length);
		const shortest = Math.min(...FLOW_LINES.map((l) => l.length));
		for (const reach of FLOW_REACH) expect(reach).toBeGreaterThan(shortest);
		// Nobody waits for minutes: the longest way takes a few seconds on screen.
		expect(Math.max(...FLOW_REACH) / UNIT_SPEED).toBeLessThan(8);
	});
});

describe('handover', () => {
	it('goes over softly and ends', () => {
		const [change] = handovers('second', SCENE.from, SCENE.to);
		expect(change).toBeDefined();
		const passage = 11;
		expect(sinceChange('second', change!.at - 0.5, passage)).toBe(1);
		const first = sinceChange('second', change!.at + 1, passage);
		const later = sinceChange('second', change!.at + 6, passage);
		expect(first).toBeLessThan(0.1);
		expect(later).toBeGreaterThan(first);
		expect(sinceChange('second', change!.at + passage + 1, passage)).toBe(1);
	});
});

describe('what is drawn', () => {
	it('packs tint, haze and what is left of a thing', () => {
		const out = packLook([1, 0.5, 0.25], 0.75, 1, new Vector4());
		const steps = Math.floor(out.x / 2);
		expect(steps / 255).toBe(1);
		expect(out.x - 2 * steps).toBeCloseTo(1, 9);
		expect([out.y, out.z, out.w]).toEqual([0.5, 0.25, 0.75]);
	});

	it('builds a tower as high as the one the calculations use', () => {
		const model = towerModel();
		const triangles = ['tower', 'tower-mid', 'tower-low'].map(
			(name) => model.get(name)![0]!.geometry.getIndex()!.count / 3
		);
		expect(triangles[0]!).toBeGreaterThan(triangles[1]!);
		expect(triangles[1]!).toBeGreaterThan(triangles[2]!);
		expect(triangles[0]!).toBeLessThan(6000);
		const { geometry } = model.get('tower')![0]!;
		geometry.computeBoundingBox();
		expect(geometry.boundingBox!.max.y).toBeGreaterThan(TOWER_HEIGHT);
		expect(geometry.boundingBox!.max.y).toBeLessThan(TOWER_HEIGHT + 3);
	});

	it('keeps millimetres beside a way of 36,000 km', () => {
		const view = new View();
		Object.assign(view, { width: 1440, height: 900 });
		const { origin, quat } = attitudeOf('first', 0);
		view.update({ focus: origin, dist: 3, quat, shiftX: 0, shiftY: 0 });
		const parent = new Object3D();
		const ribbons = new Ribbons(parent, 4);
		ribbons.begin(view);
		const near = origin.clone().add(new Vector3(0, 0.004, 0));
		ribbons.piece(origin, near, 0, 1, stroke());
		ribbons.piece(origin, HIGH_POSE.origin, 0, 1, stroke());
		ribbons.end();
		const [mesh] = parent.children as unknown as {
			geometry: { getAttribute(n: string): { array: Float32Array } };
		}[];
		const a = mesh!.geometry.getAttribute('aA').array;
		const b = mesh!.geometry.getAttribute('aB').array;
		expect((b[1]! - a[1]!) * view.nearUnit).toBeCloseTo(0.004, 6);
		expect(ribbons.count).toBe(2);
		ribbons.dispose();
		expect(parent.children).toHaveLength(0);
	});
});
