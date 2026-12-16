import { type Mesh, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FarAircraft, MARK_SPAN_PX } from '#lib/engine/actors/far-aircraft.ts';
import { View } from '#lib/engine/view.ts';
import { lastView, over } from '#lib/ocean/globe-views.ts';
import { headingOf, positionOf } from '#lib/remote/places.ts';
import { aircraftPose } from '#lib/remote/seam.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { roomBeside } from '#lib/travel/camera.ts';
import type { Pose } from '#lib/world/pose.ts';

const SIZES = [
	[1920, 1080],
	[1440, 900],
	[768, 1024],
	[390, 844]
] as const;

function drawn(width: number, height: number, pose: Pose, flown = 0, presence = 1) {
	const view = new View();
	Object.assign(view, { width, height });
	view.update(pose);
	const scene = new Scene();
	const mark = new FarAircraft(scene);
	mark.update(view, presence, flown);
	const mesh = scene.children[0] as Mesh;
	mesh.updateMatrixWorld(true);
	/** Pixels of a point of the mark: forward and to starboard, in spans. */
	const at = (x: number, z: number) => {
		const p = new Vector3(x, 0, z).applyMatrix4(mesh.matrixWorld).project(view.far);
		return { x: ((p.x + 1) / 2) * width, y: ((1 - p.y) / 2) * height };
	};
	return { view, mark, mesh, at };
}
const apart = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe('the aircraft seen from far away', () => {
	it.each(SIZES)('has its size on a window of %i by %i', (width, height) => {
		const { at, mesh, mark, view } = drawn(width, height, lastView(makeFrame(width, height)));
		const span = width < 640 ? MARK_SPAN_PX.narrow : MARK_SPAN_PX.wide;
		expect(mesh.visible).toBe(true);
		// It lies in the air above a sphere, so one direction is a little shorter.
		for (const size of [apart(at(0, -0.5), at(0, 0.5)), apart(at(-0.5, 0), at(0.5, 0))]) {
			expect(size).toBeLessThan(span * 1.02);
			expect(size).toBeGreaterThan(span * 0.7);
		}
		expect(mark.timesLife(view)).toBeGreaterThan(1000);
	});
	it.each(SIZES)('stands at its place, beside the text, on %i by %i', (width, height) => {
		const frame = makeFrame(width, height);
		const { at, view } = drawn(width, height, lastView(frame), 600);
		const place = view.project(positionOf('first', 600), new Vector3());
		expect(apart(at(0, 0), place)).toBeLessThan(0.5);
		const room = roomBeside(frame);
		expect(place.x / width).toBeGreaterThan(room.left);
		expect(place.x / width).toBeLessThan(room.right);
		expect(place.y / height).toBeGreaterThan(room.top);
		expect(place.y / height).toBeLessThan(room.bottom);
	});
	it('points where it flies', () => {
		const { at, view } = drawn(1440, 900, lastView(makeFrame(1440, 900)), 0);
		const [a, b] = [0, 3600].map((t) => view.project(positionOf('first', t), new Vector3()));
		const [tail, nose] = [at(-0.5, 0), at(0.5, 0)];
		const turn = Math.atan2(nose.y - tail.y, nose.x - tail.x) - Math.atan2(b!.y - a!.y, b!.x - a!.x);
		expect(Math.abs(turn)).toBeLessThan(0.05);
		expect(headingOf('first').length()).toBeCloseTo(1, 9);
	});
	it('is not there when it should not be', () => {
		const pose = lastView(makeFrame(1440, 900));
		expect(drawn(1440, 900, pose, 0, 0).mesh.visible).toBe(false);
		const other = over(makeFrame(1440, 900), { lat: -20, lon: 40, size: 1 });
		expect(drawn(1440, 900, other).mesh.visible).toBe(false);
	});
	it('makes way for the aircraft itself', () => {
		const frame = makeFrame(1440, 900);
		expect(drawn(1440, 900, aircraftPose(frame)).mesh.visible).toBe(false);
	});
});
