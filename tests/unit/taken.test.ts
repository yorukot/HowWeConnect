import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Controls, takenAs } from '#lib/engine/controls.ts';
import { EARTH_RADIUS } from '#lib/physics/facts.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { REMOTE } from '#lib/tour/remote.ts';
import { SPACE } from '#lib/tour/space.ts';
import { cameraPosition, clonePose } from '#lib/world/pose.ts';
import { roomAbove } from '#lib/remote/footing.ts';

const frame = makeFrame(1440, 900);

/** Pictures at which somebody could take the camera, every half second of two parts. */
const moments = [...REMOTE, ...SPACE].flatMap((step) =>
	Array.from({ length: Math.floor(step.duration * 2) + 1 }, (_, i) => i / 2).map((t) => ({
		name: `${step.id} at ${t} s`,
		subject: step.subject(t),
		pose: step.compose(t, frame).pose
	}))
);

describe('taking the camera in the middle of a step', () => {
	it('turns around the thing that is near, and around the Earth from far away', () => {
		const of = (dist: number, height: number) => {
			const { pose } = moments[0]!;
			const near = clonePose(pose);
			near.focus.set(0, EARTH_RADIUS + height, 0);
			near.dist = dist;
			return takenAs('earth', near);
		};
		expect(of(40, 10)).toBe('place');
		expect(of(40, 11_000)).toBe('craft');
		expect(of(20, 550_000)).toBe('craft');
		expect(of(200_000, 0)).toBe('earth');
		expect(takenAs('quarter', moments[0]!.pose)).toBe('quarter');
		// High among the mountains one stands on the ground as well.
		const cabin = REMOTE.find((s) => s.id === 'mountains')!;
		expect(takenAs('earth', cabin.compose(cabin.duration, frame).pose)).toBe('place');
	});

	it('never leaves a thing that is near with the limits of the globe', () => {
		const stuck: string[] = [];
		for (const { name, subject, pose } of moments) {
			if (pose.dist > 5000 || pose.focus.lengthSq() < 1) continue;
			const own = clonePose(pose);
			const controls = new Controls();
			controls.height = 900;
			controls.adopt(takenAs(subject, own), own);
			for (let i = 0; i < 120; i++) {
				controls.drag(6, 3, 1 / 60, own);
				controls.update(1 / 60, own);
			}
			const at = cameraPosition(own, new Vector3());
			if (!Number.isFinite(at.length()) || own.dist > pose.dist * 2.6) stuck.push(name);
			// Who stood above the ground still does.
			const before = roomAbove(cameraPosition(pose, new Vector3()), pose.dist);
			if (takenAs(subject, pose) === 'place' && roomAbove(at, own.dist) < Math.min(0, before) - 0.01)
				stuck.push(`${name}: in the ground`);
		}
		expect(stuck).toEqual([]);
	});
});
