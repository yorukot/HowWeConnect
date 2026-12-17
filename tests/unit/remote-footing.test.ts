import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Controls } from '../../src/lib/engine/controls';
import { lowestTilt, roomAbove } from '../../src/lib/remote/footing';
import { frameOf, headingOf, inFrame, toFrame } from '../../src/lib/remote/places';
import { makeFrame } from '../../src/lib/tour/frame';
import { REMOTE_TOPIC } from '../../src/lib/tour/remote-explore';
import { cameraPosition, type Pose } from '../../src/lib/world/pose';
import { inSight } from '../../src/lib/world/rooms';

const VIEWS = REMOTE_TOPIC.groups.flatMap((s) => s.views);
const GROUNDED = VIEWS.filter((v) => v.subject === 'place');
const choicesOf = (view: (typeof VIEWS)[number]) =>
	Object.fromEntries((view.choices ?? []).map((c) => [c.id, c.initial]));
const copy = ({ focus, dist, quat, ...rest }: Pose): Pose => ({
	...rest,
	focus: focus.clone(),
	dist,
	quat: quat.clone()
});

describe('the ground below a camera', () => {
	it('is the highest of the cells around it among the mountains', () => {
		const at = (x: number, y: number, z: number) => roomAbove(inFrame('home', x, y, z));
		// The north-west corner of the near grid is 16 m above the cabin; 3 m are left free.
		expect(at(-319.9, 50, -319.9)).toBeCloseTo(31, 0);
		expect(at(0, 10, 0)).toBeGreaterThan(2);
		expect(at(0, 10, 0) - at(0, 5, 0)).toBeCloseTo(5, 6);
	});

	it('lets a camera stand low beside the station, and only higher further away', () => {
		const lowest = (x: number, z: number) => -roomAbove(inFrame('station', x, 0, z));
		expect(lowest(20, 0)).toBeCloseTo(1.8, 6);
		expect(lowest(-30, 0)).toBeCloseTo(3, 6);
		expect(lowest(0, 400)).toBeCloseTo(2.5, 6);
		expect(lowest(0, 5000)).toBeCloseTo(25, 6);
	});
});

describe('the views on the ground', () => {
	it('are all that stand on it', () => {
		expect(GROUNDED.map((v) => v.id).sort()).toEqual([
			'cabin-network',
			'container-ship',
			'ground-station',
			'home-antenna',
			'mountain-cabin',
			'polar-antenna',
			'polar-station',
			'ship-antenna'
		]);
	});

	// For the one in the room of the cabin see below.
	for (const view of GROUNDED.filter((v) => v.id !== 'cabin-network'))
		for (const [width, height] of [
			[1440, 900],
			[390, 844]
		] as const)
			it(`${view.id} stays above the ground wherever it is turned, at ${width}×${height}`, () => {
				const start = view.compose(makeFrame(width, height), 0, choicesOf(view)).pose;
				const eye = new Vector3();
				const room = (pose: Pose) => roomAbove(cameraPosition(pose, eye), pose.dist);
				const least = Math.min(0, room(start));
				const reached: number[] = [];
				for (const zoom of [-12, 0, 12])
					for (let k = 0; k < 8; k++) {
						const pose = copy(start);
						const controls = new Controls();
						controls.height = height;
						controls.adopt('place', pose);
						for (let i = 0; i < 12; i++) {
							controls.zoom(zoom / 12);
							controls.update(0.016, pose, true);
							expect(room(pose)).toBeGreaterThan(least - 0.01);
						}
						const [dx, dy] = [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)];
						for (let i = 0; i < 60; i++) {
							controls.drag(30 * dx, 30 * dy, 0.016, pose);
							controls.update(0.016, pose, true);
							expect(room(pose)).toBeGreaterThan(least - 0.01);
						}
						reached.push(pose.dist / start.dist);
						// The horizon stays level: up on the screen is never to the side.
						const right = new Vector3(1, 0, 0).applyQuaternion(pose.quat);
						expect(Math.abs(right.dot(pose.focus.clone().normalize()))).toBeLessThan(1e-3);
					}
				expect(Math.min(...reached)).toBeLessThan(0.75);
				expect(Math.max(...reached)).toBeGreaterThan(2.4);
			});

	it('has a lowest tilt of its own for what stands on a roof or a deck', () => {
		for (const view of GROUNDED)
			for (const [width, height] of [
				[1440, 900],
				[390, 844]
			] as const) {
				const { focus } = view.compose(makeFrame(width, height), 0, choicesOf(view)).pose;
				const raised = {
					'ship-antenna': 2,
					'polar-antenna': 2,
					'home-antenna': -10,
					'cabin-network': 4
				}[view.id];
				expect(lowestTilt(focus), view.id).toBe(raised ?? -60);
			}
	});

	it('never goes into the hull, the station or the cabin', () => {
		const boxes = {
			'container-ship': ['ship', [-167, -13, -21.4], [167, 46, 21.4]],
			'ship-antenna': ['ship', [-167, -13, -21.4], [167, 43.4, 21.4]],
			'polar-station': ['station', [-5, 0, -58], [5, 12, 58]],
			'polar-antenna': ['station', [-5, 0, -58], [5, 8.5, -38]],
			'mountain-cabin': ['home', [-5.5, 0, -3], [4.3, 6.6, 3]],
			'home-antenna': ['home', [-4, 0, -3], [4, 3.6, 3]]
		} as const;
		const bow = headingOf('ship');
		const { east, north } = frameOf('ship');
		const turn = Math.atan2(bow.dot(north), bow.dot(east));
		for (const view of GROUNDED) {
			const box = boxes[view.id as keyof typeof boxes];
			if (!box) continue;
			const [id, low, high] = box;
			const pose = view.compose(makeFrame(1440, 900), 0, choicesOf(view)).pose;
			const controls = new Controls();
			controls.adopt('place', pose);
			for (let i = 0; i < 40; i++) {
				controls.zoom(-0.3);
				controls.drag(0, -30, 0.016, pose);
				controls.update(0.016, pose, true);
			}
			for (let out = 0; out < 12; out++) {
				for (let i = 0; i < 48; i++) {
					controls.drag(30, -10, 0.016, pose);
					controls.update(0.016, pose, true);
					const p = toFrame(id, cameraPosition(pose, new Vector3()));
					if (id === 'ship') p.applyAxisAngle(new Vector3(0, 1, 0), -turn);
					const inside = [p.x, p.y, p.z].every((v, k) => v > low[k]! && v < high[k]!);
					expect(inside, `${view.id} at ${p.toArray().map((v) => v.toFixed(1))}`).toBe(false);
				}
				controls.zoom(0.16);
			}
		}
	});

	it('looks into the room of the cabin only through its open corner', () => {
		const [x, z, table] = [3.78, 2.78, 1.54];
		/** The walls, the ceiling and the floor, without the corner that is taken away. */
		const solid = (p: Vector3) => {
			const inside = Math.abs(p.x) < x && Math.abs(p.z) < z && p.y > 0.8 && p.y < 3.3;
			const house = Math.abs(p.x) < 4.02 && Math.abs(p.z) < 3.02 && p.y > 0.6 && p.y < 3.6;
			const corner = p.x > 1.5 && p.x < x && p.z > 0 && p.y > 0.8 && p.y < 3.2;
			return house && !inside && !corner;
		};
		const view = VIEWS.find((v) => v.id === 'cabin-network')!;
		for (const [width, height] of [
			[1440, 900],
			[390, 844],
			[844, 390]
		] as const)
			for (const zoom of [-0.2, 0, 0.2])
				for (let k = 0; k < 8; k++) {
					const pose = view.compose(makeFrame(width, height), 0, choicesOf(view)).pose;
					const controls = new Controls();
					controls.height = height;
					controls.adopt(view.subject, pose);
					const turned = pose.quat.clone();
					for (let i = 0; i < 60; i++) {
						controls.zoom(zoom);
						controls.drag(20 * Math.cos((k * Math.PI) / 4), 20 * Math.sin((k * Math.PI) / 4), 0.016, pose);
						controls.update(0.016, pose, true);
						const [from, to] = [pose.focus, cameraPosition(pose, new Vector3())].map((p) =>
							toFrame('home', p)
						);
						expect(to!.y).toBeGreaterThan(table);
						for (let s = 0; s <= 1; s += 0.01)
							expect(solid(from!.clone().lerp(to!, s)), `${k} at ${to!.toArray()}`).toBe(false);
					}
					// There is still some room to turn in.
					expect(pose.quat.angleTo(turned)).toBeGreaterThan(0.05);
				}
		const [things, sky] = [inFrame('home', 3.45, 1.7, 1), inFrame('home', 2, 60, 3)];
		expect(inSight(things, sky)).toBe(false);
		expect(inSight(sky, things)).toBe(true);
	});

	it('stays where it is until it is turned, also if it begins low', () => {
		for (const view of GROUNDED) {
			const { pose } = view.compose(makeFrame(1440, 900), 0, choicesOf(view));
			const before = copy(pose);
			const controls = new Controls();
			controls.adopt('place', pose);
			controls.update(0.016, pose);
			expect(pose.quat.angleTo(before.quat)).toBeLessThan(1e-6);
			expect(pose.dist).toBe(before.dist);
		}
	});
});
