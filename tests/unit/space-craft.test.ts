import { readFileSync } from 'node:fs';
import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
	aimOf,
	ANCHORS,
	CRAFT,
	craftAt,
	craftClock,
	craftMarks,
	craftPlace,
	craftView,
	headAt,
	headTurn,
	type Picture,
	SHOTS,
	type ShotId,
	shotView,
	standing,
	SUN
} from '#lib/space/craft-views.ts';
import LAYOUT from '#lib/space/layout/spacecraft.json';
import { onChain, START } from '#lib/space/link-views.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { roomBeside } from '#lib/travel/camera.ts';
import { DEG } from '#lib/world/math.ts';
import { cameraPosition, FOV_DEG, type Pose } from '#lib/world/pose.ts';

const FRAMES = [makeFrame(1440, 900), makeFrame(390, 844), makeFrame(844, 390), makeFrame(1024, 1366)];

/** Share of the window from its left and top edge. */
function seenAt(pose: Pose, world: Vector3, aspect: number): [number, number] {
	const v = world
		.clone()
		.sub(cameraPosition(pose, new Vector3()))
		.applyQuaternion(pose.quat.clone().invert());
	const tall = -v.z * 2 * Math.tan((FOV_DEG / 2) * DEG) * (1 / (pose.lens ?? 1));
	return [0.5 + pose.shiftX + v.x / tall / aspect, 0.5 - pose.shiftY - v.y / tall];
}

describe('place of the spacecraft', () => {
	const place = craftPlace(START);
	const axis = (x: number, y: number, z: number) => new Vector3(x, y, z).applyQuaternion(place.quat);

	it('stands where the first link of the next step begins, with its antennas down', () => {
		expect(place.origin.distanceTo(onChain(0, START))).toBeLessThan(1e-3);
		expect(place.partner.distanceTo(onChain(1, START))).toBeLessThan(1e-3);
		expect(axis(0, 1, 0).dot(place.origin.clone().normalize())).toBeCloseTo(1, 9);
		expect(craftClock(CRAFT.end)).toBe(START);
	});

	it('can turn its wings to the Sun, which lies across their axis', () => {
		expect(Math.abs(axis(1, 0, 0).dot(SUN))).toBeLessThan(1e-9);
		expect(axis(0, 0, 1).dot(SUN)).toBeGreaterThan(0.9);
	});

	it('still has a bearing when the Sun is straight above', () => {
		const up = place.origin.clone().normalize();
		const { quat } = standing(place.origin, place.partner, up);
		expect(quat.length()).toBeCloseTo(1, 9);
	});

	it('has its partner within the reach of the terminal that is opened', () => {
		const head = LAYOUT.terminals.places.find((p) => p.id === LAYOUT.terminals.opens)!;
		const local = place.aim.clone().applyQuaternion(place.quat.clone().invert());
		const { turn, tilt } = aimOf(local, head.facing);
		const look = new Vector3(
			Math.sin((turn + head.facing) * DEG) * Math.cos(tilt * DEG),
			Math.sin(tilt * DEG),
			Math.cos((turn + head.facing) * DEG) * Math.cos(tilt * DEG)
		);
		// Not stopped by a limit: it looks exactly at the partner.
		expect(look.dot(local)).toBeCloseTo(1, 9);
	});
});

describe('step `spacecraft`', () => {
	it('opens the terminal only while the camera is there, and ends with a whole craft', () => {
		expect(craftAt(0).opened).toBe(0);
		expect(craftAt(CRAFT.near).opened).toBe(0);
		expect(craftAt((CRAFT.opened + CRAFT.close) / 2)).toMatchObject({ opened: 1, light: 1, terminal: 1 });
		expect(craftAt(CRAFT.end)).toMatchObject({
			opened: 0,
			light: 0,
			terminal: 0,
			antennas: 0,
			array: 0,
			presence: 1
		});
	});

	it('never names more than six things at once', () => {
		for (let t = 0; t <= CRAFT.end; t += 0.05) {
			const now = craftMarks.filter((m) => m.from <= t && t <= m.to);
			expect(now.length).toBeLessThanOrEqual(6);
		}
		for (const { id, at } of craftMarks) {
			expect(ANCHORS).toContain(id);
			expect(at).toBe(`spacecraft:${id}`);
		}
	});

	it.each(FRAMES)('keeps every picture inside the free part of the window ($width × $height)', (frame) => {
		const place = craftPlace(START);
		const room = roomBeside(frame);
		for (const id of Object.keys(SHOTS) as ShotId[]) {
			const shot: Picture = SHOTS[id];
			const pose = shotView(frame, id, place);
			// One that is moved aside leaves the room by as much: in the last picture the partner stands higher.
			const look = { ...shot, ...(frame.portrait && shot.tall) };
			const [over, up] = (look.aside ?? [0, 0]).map((x) => 0.01 + Math.abs(x)) as [number, number];
			for (const p of (frame.portrait && shot.tall?.points) || shot.points) {
				const [x, y] = seenAt(
					pose,
					new Vector3(...p).applyQuaternion(place.quat).add(place.origin),
					frame.aspect
				);
				expect(x).toBeGreaterThan(room.left - over);
				expect(x).toBeLessThan(room.right + over);
				expect(y).toBeGreaterThan(room.top - up);
				expect(y).toBeLessThan(room.bottom + up);
			}
		}
	});

	it.each(FRAMES)('keeps the terminal in sight while it leaves the craft ($width × $height)', (frame) => {
		const head = LAYOUT.terminals.places.find((p) => p.id === LAYOUT.terminals.opens)!;
		for (let t = CRAFT.near + 0.5; t <= CRAFT.opened; t += 0.1) {
			const place = craftPlace(craftClock(t));
			const { turn, tilt } = aimOf(
				place.aim.clone().applyQuaternion(place.quat.clone().invert()),
				head.facing
			);
			const look = headTurn(head.facing, turn, tilt, new Quaternion());
			const at = headAt(craftAt(t).opened, look, new Vector3());
			const [x, y] = seenAt(
				craftView(frame, t, place),
				at.applyQuaternion(place.quat).add(place.origin),
				frame.aspect
			);
			expect(x).toBeGreaterThan(0.1);
			expect(x).toBeLessThan(0.9);
			expect(y).toBeGreaterThan(0.1);
			expect(y).toBeLessThan(0.9);
		}
	});

	it.each(FRAMES)('ends with the partner in the window ($width × $height)', (frame) => {
		const place = craftPlace(craftClock(CRAFT.end));
		const [x, y] = seenAt(craftView(frame, CRAFT.end, place), place.partner, frame.aspect);
		const room = roomBeside(frame);
		expect(x).toBeGreaterThan(room.left);
		expect(x).toBeLessThan(0.97);
		expect(y).toBeGreaterThan(0.05);
		expect(y).toBeLessThan(0.5);
	});

	it.each(FRAMES)(
		'moves the camera without a jump, and never through the machine ($width × $height)',
		(frame) => {
			const place = craftPlace(START);
			const eye = (t: number) => {
				const pose = craftView(frame, t, place);
				return { at: cameraPosition(pose, new Vector3()).sub(place.origin), dist: pose.dist };
			};
			let last = eye(0);
			for (let t = 0.02; t <= CRAFT.end; t += 0.02) {
				const now = eye(t);
				expect(now.at.distanceTo(last.at)).toBeLessThan(0.09 * Math.max(now.dist, last.dist));
				const local = now.at.clone().applyQuaternion(place.quat.clone().invert());
				const inBody = Math.abs(local.x) < 1.9 && Math.abs(local.z) < 2.9 && Math.abs(local.y) < 0.5;
				expect(inBody).toBe(false);
				last = now;
			}
		}
	);
});

describe('model of the spacecraft', () => {
	it('says of every size where it comes from', () => {
		const known = /published|measured|estimated|teaching|not stated|in our reading|after a NASA/;
		const parts = Object.entries(LAYOUT).filter(([, v]) => typeof v === 'object' && 'basis' in v);
		expect(parts.length).toBeGreaterThan(10);
		for (const [, { basis }] of parts as [string, { basis: Record<string, string> }][])
			for (const value of Object.values(basis)) expect(value).toMatch(known);
		expect(LAYOUT.terminals.basis['everything inside']).toBe('teaching');
	});

	it.each([
		['1k', 2.5],
		['2k', 3.5]
	] as const)('ships every part in three levels (%s)', (size, limit) => {
		const file = readFileSync(`static/assets/models/spacecraft-${size}.glb`);
		expect(file.length).toBeLessThan(limit * 1e6);
		const header = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString()) as {
			nodes: { name?: string }[];
			materials: unknown[];
		};
		const names = new Set(header.nodes.map((n) => n.name));
		for (const part of ['body', 'wing', 'cover', 'shoe', 'window', 'telescope', 'fork', 'drum', 'bench'])
			for (const level of ['', '-mid', '-low']) expect(names).toContain(part + level);
		expect(header.materials).toHaveLength(2);
	});
});
