import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Controls } from '#lib/engine/controls.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { TOPICS } from '#lib/tour/explore.ts';
import { cameraPosition } from '#lib/world/pose.ts';
import { treesAround } from '#lib/travel/city.ts';
import { inSight, YARD_TREES } from '#lib/world/rooms.ts';
import home from '#lib/travel/layout/home.json';
import { inQuarter, QUARTER } from '#lib/travel/place.ts';

const INDOORS = ['interior', 'ethernet', 'wifi', 'router', 'terminal', 'exchange', 'cabin-network'];
const views = [TOPICS.travel, TOPICS.remote]
	.flatMap((topic) => topic.groups.flatMap((g) => g.views))
	.filter((v) => INDOORS.includes(v.id));
const local = (p: Vector3) => {
	const d = p.clone().sub(QUARTER.origin);
	return new Vector3(d.dot(QUARTER.east), d.dot(QUARTER.up), -d.dot(QUARTER.north));
};
const choicesOf = (view: (typeof views)[number]) =>
	Object.fromEntries((view.choices ?? []).map((c) => [c.id, c.initial]));

describe('a view into a room', () => {
	it('knows the walls of the flat', () => {
		const laptop = inQuarter(-8, 14, -2);
		expect(inSight(laptop, inQuarter(-8, 20, 5))).toBe(true);
		expect(inSight(laptop, inQuarter(-14, 15, -2))).toBe(false);
		expect(inSight(laptop, inQuarter(-5, 14.5, -11))).toBe(false);
		// On the street there are none.
		expect(inSight(inQuarter(0, 1, 20), inQuarter(-14, 15, -30))).toBe(true);
	});

	it('knows the trees before the building of the provider', () => {
		const there = treesAround().filter(({ x, z }) => x > -206 && x < -174 && z > -14 && z < 5);
		expect(there.map(({ x, z }) => [x, z])).toEqual(YARD_TREES.map(([x, z]) => [x, z]));
	});

	it('keeps the laptop in view beside the wall of the house', () => {
		const view = views.find((v) => v.id === 'wifi')!;
		const { pose } = view.compose(makeFrame(1440, 900), 0, choicesOf(view));
		const controls = new Controls();
		controls.height = 900;
		controls.adopt(view.subject, pose);
		for (let i = 0; i < 60; i++) {
			controls.drag(15, 0, 0.016, pose);
			controls.update(0.016, pose, true);
		}
		// Where the line from the laptop to the camera passes the inner edge of the wall.
		const eye = local(cameraPosition(pose, new Vector3()));
		const [x, y, z] = home.devices.laptop.at;
		const share = (home.room.x[0]! - x!) / (eye.x - x!);
		const beyond = z! + (eye.z - z!) * share > home.flat.z[1]!;
		expect(share < 0 || share > 1 || beyond || y! + (eye.y - y!) * share > home.walls.cut).toBe(true);
	});

	it.each(views.map((v) => [v.id, v] as const))('%s stays far enough away to show something', (_, view) => {
		const { pose } = view.compose(makeFrame(1440, 900), 0, choicesOf(view));
		const before = pose.dist;
		const controls = new Controls();
		controls.height = 900;
		controls.adopt(view.subject, pose);
		for (let i = 0; i < 200; i++) {
			controls.zoom(-0.3);
			controls.update(0.016, pose, true);
		}
		expect(pose.dist).toBeLessThan(before * 0.95);
		expect(pose.dist).toBeGreaterThan(before * 0.3);
	});

	it.each(views.map((v) => [v.id, v] as const))(
		'%s has no wall before it, however it is turned',
		(_, view) => {
			for (const [width, height] of [
				[1440, 900],
				[390, 844],
				[844, 390]
			] as const)
				for (const zoom of [-0.1, 0, 0.1])
					for (let k = 0; k < 8; k++) {
						const pose = view.compose(makeFrame(width, height), 0, choicesOf(view)).pose;
						const eye = new Vector3();
						expect(inSight(pose.focus, cameraPosition(pose, eye)), `${width} at first`).toBe(true);
						const controls = new Controls();
						controls.height = height;
						controls.adopt(view.subject, pose);
						const before = pose.quat.clone();
						let turned = 0;
						for (let i = 0; i < 60; i++) {
							if (i % 4 === 0) controls.zoom(zoom);
							controls.drag(15 * Math.cos((k * Math.PI) / 4), 15 * Math.sin((k * Math.PI) / 4), 0.016, pose);
							controls.update(0.016, pose, true);
							expect(inSight(pose.focus, cameraPosition(pose, eye)), `${width} ${zoom} ${k}`).toBe(true);
							turned = Math.max(turned, pose.quat.angleTo(before));
						}
						// It is limited, but it turns.
						expect(turned, `${width} ${zoom} ${k}`).toBeGreaterThan(0.05);
					}
		}
	);
});
