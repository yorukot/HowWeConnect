import { Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Director } from '#lib/engine/director.ts';
import { alongside, besideOf } from '#lib/remote/alongside.ts';
import { roomAbove } from '#lib/remote/footing.ts';
import { positionOf, type VehicleId } from '#lib/remote/places.ts';
import type { Remote } from '#lib/remote/state.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { REMOTE } from '#lib/tour/remote.ts';
import { SEQUENCE } from '#lib/tour/sequence.ts';
import { blendPose, cameraPosition, clonePose, type Pose } from '#lib/world/pose.ts';

vi.setConfig({ testTimeout: 60_000 });

/** Metres from the camera to a vehicle. */
const away = (pose: Pose, id: VehicleId, remote: Remote) =>
	cameraPosition(pose, new Vector3()).distanceTo(
		positionOf(id, id === 'second' ? remote.orbit : remote.flown)
	);
/** How much further away than at both ends the camera may be on its way. */
const A_LITTLE = 1.2;

describe('from one picture beside a vehicle to another', () => {
	const frames = [makeFrame(1440, 900), makeFrame(390, 844)];

	it('never leaves the vehicle, back to the step before or to the beginning of the same one', () => {
		const pairs = new Set<string>();
		for (const frame of frames)
			REMOTE.forEach((step, i) => {
				const here = step.compose(step.duration, frame);
				const before = REMOTE[i - 1];
				const others = [step.compose(0, frame), before?.compose(before.duration, frame)];
				for (const other of others) {
					const id = other && besideOf(other);
					if (!other || !id || besideOf(here) !== id) continue;
					pairs.add(`${step.id} ${other === others[0] ? 'again' : before!.id}`);
					const most =
						A_LITTLE * Math.max(away(here.pose, id, here.remote), away(other.pose, id, other.remote));
					for (let t = 0; t <= 1; t += 0.02) {
						const [a, b] = alongside(here, other, t);
						expect(a.remote.flown).toBeCloseTo(b.remote.flown, t < 1 ? 9 : -9);
						const pose = blendPose(a.pose, b.pose, t, clonePose(a.pose));
						expect(away(pose, id, b.remote), `${step.id} at ${t.toFixed(2)}`).toBeLessThan(most);
					}
				}
			});
		for (const pair of ['onboard aloft', 'radome onboard', 'radome again']) expect(pairs).toContain(pair);
	});

	it('changes neither the two ends nor what is beside different things', () => {
		const at = (id: string, end: boolean) => {
			const step = REMOTE.find((s) => s.id === id)!;
			return step.compose(end ? step.duration : 0, frames[0]!);
		};
		const [a, b] = [at('radome', true), at('onboard', true)];
		expect(alongside(a, b, 1)).toEqual([a, b]);
		const [first] = alongside(a, b, 0);
		expect(first.pose.focus.distanceTo(a.pose.focus)).toBeLessThan(1e-6);
		// From the aircraft to the map, and from the ship to the aircraft, it is a journey.
		for (const [from, to] of [
			[at('towers', true), b],
			[at('adrift', true), at('distance', true)]
		] as const) {
			const pair = alongside(from, to, 0.5);
			expect(pair[0]).toBe(from);
			expect(pair[1]).toBe(to);
		}
	});
});

describe('the camera in the tour with this part', () => {
	/** A step at its first picture, or played on to its last one. */
	const make = (id: string, whole = true) => {
		const d = new Director(1440, 900);
		expect(SEQUENCE.some((s) => s.id === id)).toBe(true);
		d.machine.go(SEQUENCE.findIndex((s) => s.id === id));
		run(d, 60, 1 / 20);
		while (whole && d.machine.state.stop < d.step!.stops.length - 1) {
			d.machine.next();
			run(d, 60, 1 / 20);
		}
		return d;
	};

	const run = (d: Director, seconds: number, dt = 1 / 30, each?: () => void) => {
		for (let t = 0; t < seconds; t += dt) {
			d.advance(dt);
			each?.();
		}
	};
	/** The greatest distance to the aircraft while something goes on, in units of the larger end. */
	function furthest(d: Director, change: () => void): number {
		const now = () => away(d.pose, 'first', d.layers.remote);
		const before = now();
		let most = 0;
		change();
		run(d, 5, 1 / 30, () => {
			most = Math.max(most, now());
			expect(d.layers.remote.first).toBeGreaterThan(0.98);
		});
		return most / Math.max(before, now());
	}

	it('stays beside the aircraft when somebody steps back', () => {
		const d = make('radome', false);
		expect(furthest(d, () => d.machine.previous())).toBeLessThan(A_LITTLE);
		expect(d.step!.id).toBe('onboard');
	});
	it('stays there when somebody plays the step again', () => {
		const d = make('radome');
		expect(furthest(d, () => d.machine.replay())).toBeLessThan(A_LITTLE);
	});
	it('stays there when somebody leaves the tour and opens a view of the antenna', () => {
		const d = make('distance');
		expect(
			furthest(d, () => {
				d.release();
				d.open('steered-antenna');
			})
		).toBeLessThan(A_LITTLE);
	});
	it('never goes below the ground of the cabin or the station on its way back', () => {
		for (const [from, to] of [
			['ice', 'mountains'],
			['mountains', 'adrift'],
			['together', 'ice']
		] as const) {
			// From the first picture of a step, Previous goes to the last one of the step before.
			const d = make(from, false);
			const room = () => roomAbove(cameraPosition(d.pose, new Vector3()), d.pose.dist);
			const start = room();
			const rooms: number[] = [];
			d.machine.previous();
			run(d, 2.4, 1 / 60, () => rooms.push(room()));
			expect(d.step!.id).toBe(to);
			// Both ends may be closer to the ground than a visitor gets, but nothing between them is lower.
			const least = Math.min(0, start, rooms.at(-1)!) - 1e-3;
			expect(Math.min(...rooms), `${from} to ${to}`).toBeGreaterThan(least);
		}
	});
});
