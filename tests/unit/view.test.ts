import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { View } from '#lib/engine/view.ts';
import { EARTH_RADIUS } from '#lib/physics/facts.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { SEQUENCE } from '#lib/tour/sequence.ts';

function look(id: string, time: number, width = 1440, height = 900): View {
	const view = new View();
	view.width = width;
	view.height = height;
	view.update(SEQUENCE.find((s) => s.id === id)!.compose(time, makeFrame(width, height)).pose);
	return view;
}

describe('the Earth in the picture', () => {
	it('is found wherever some of it lies within the edges', () => {
		expect(look('traffic', 3).earthInSight).toBe(true);
		const p = new Vector3();
		for (const { id, duration, compose } of SEQUENCE)
			for (let t = 0; t <= duration; t += duration / 12)
				for (const [w, h] of [
					[1440, 900],
					[390, 844]
				] as const) {
					const view = look(id, t, w, h);
					const { focus } = compose(t, makeFrame(w, h)).pose;
					// What is looked at on the ground is in sight, and so is the Earth.
					if (Math.abs(focus.length() - EARTH_RADIUS) > 1) continue;
					view.project(p.copy(focus), p);
					if (p.x > 0 && p.x < w && p.y > 0 && p.y < h) expect(view.earthInSight, `${id} ${t}`).toBe(true);
				}
	});
	it('is absent where the camera looks past it or away from it', () => {
		const { pose } = SEQUENCE[0]!.compose(0, makeFrame(1440, 900));
		const seen = (x: number, z: number) => {
			const view = new View();
			Object.assign(view, { width: 1440, height: 900 });
			// So many radii to the right of the Earth, and before it or behind it.
			const focus = new Vector3(x, 0, z).multiplyScalar(EARTH_RADIUS).applyQuaternion(pose.quat);
			view.update({ ...pose, focus, dist: 2 * EARTH_RADIUS, shiftX: 0, shiftY: 0 });
			return view.earthInSight;
		};
		expect(seen(0, 5)).toBe(true);
		expect(seen(9, 0)).toBe(false);
		expect(seen(0, -9)).toBe(false);
	});
});
