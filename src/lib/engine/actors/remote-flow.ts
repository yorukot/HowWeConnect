/**
 * Units of data on their way through the cabin, from the antenna over modem, server and access
 * points to the devices. Which unit goes where and when is worked out in sharing.ts; here it only
 * gets a line to run on.
 */
import { type Object3D, Quaternion, Vector3 } from 'three';
import aircabin from '../../remote/layout/aircabin.json';
import { type Cables, cableOf } from '../../remote/paths';
import {
	DEMONSTRATION,
	Flow,
	glowOf,
	orderOf,
	type Schedule,
	UNIT_SPEED,
	UNITS_PER_SECOND
} from '../../remote/sharing';
import type { Remote } from '../../remote/state';
import { Path } from '../../travel/path';
import { smoothstep } from '../../world/math';
import type { View } from '../view';
import { poseVehicle } from './remote-layers';
import { Sprites } from './remote-sprites';

/** Rows in front of the opening that seat the rest of 200 passengers. */
export const ROWS_MORE = 10;

const groups = [
	...aircabin.seats.aircraft.aft.places,
	...aircabin.seats.aircraft.middle.places.slice(-ROWS_MORE * 3)
];
const { seats, device } = aircabin.seats.group;

interface Place {
	readonly x: number;
	readonly z: number;
	readonly device: Vector3;
	/** Index of the access point it uses. */
	readonly point: number;
	/** Metres from the antenna to the device. */
	readonly reach: number;
}

const vec = (p: readonly number[]) => new Vector3(p[0]!, p[1]!, p[2]!);
const POINTS = aircabin.equipment['access-points'].at.map(vec);

/** From the antenna to the ceiling above the server, where the line to each access point leaves. */
const TRUNK: readonly Vector3[] = (() => {
	const cables = aircabin.cables as unknown as Cables;
	const down = cableOf(cables, 'coax-receive').points;
	const between = [...cableOf(cables, 'lan-server-modem').points].reverse();
	const up = [...cableOf(cables, 'lan-access-point').points].reverse();
	// The last stretch leads to the access point of the story; the others go on from the corner before it.
	const top = up.findIndex((p) => p.y > 2.25);
	return [...down, ...between, ...up.slice(0, top + 1)];
})();

/** Lines from the antenna to every access point; those of the other stretches are our choice. */
export const FLOW_LINES: readonly Path[] = POINTS.map((p) => {
	const corner = TRUNK.at(-1)!;
	const along = new Vector3(p.x, corner.y, corner.z);
	const over = new Vector3(p.x, corner.y, p.z);
	const line = [...TRUNK, along, over, p.clone()];
	return new Path(line.filter((q, i) => !i || q.distanceToSquared(line[i - 1]!) > 1e-8));
});

const PLACES: readonly Place[] = (() => {
	const all = groups.flatMap(([x, y, z]) =>
		seats.map((dz): Place => {
			const at = new Vector3(x! + device[0]!, y! + device[1]!, z! + dz + device[2]!);
			let point = 0;
			POINTS.forEach((p, i) => {
				if (p.distanceTo(at) < POINTS[point]!.distanceTo(at)) point = i;
			});
			const reach = FLOW_LINES[point]!.length + POINTS[point]!.distanceTo(at);
			return { x: x!, z: z! + dz, device: at, point, reach };
		})
	);
	const [x, , z] = aircabin.device.seat;
	const first = all.findIndex((p) => Math.abs(p.x - x!) < 0.02 && Math.abs(p.z - z!) < 0.02);
	return orderOf(all, Math.max(0, first))
		.slice(0, 200)
		.map((i) => all[i]!);
})();
/** Metres from the antenna to the device of each rank. */
export const FLOW_REACH: readonly number[] = PLACES.map((p) => p.reach);
const LONGEST = Math.max(...FLOW_REACH);

const _at = new Vector3();
const _origin = new Vector3();
const _quat = new Quaternion();

export class RemoteFlow {
	readonly #signs: Sprites;
	#flow = new Flow(DEMONSTRATION, FLOW_REACH);

	constructor(parent: Object3D) {
		this.#signs = new Sprites(parent, 900, 0.3);
	}

	/** How many are active when. The tour keeps the demonstration; visitors may choose a number. */
	set schedule(schedule: Schedule) {
		if (schedule !== this.#flow.schedule) this.#flow = new Flow(schedule, FLOW_REACH);
	}

	update(view: View, r: Remote): void {
		const signs = this.#signs;
		signs.begin(view);
		const there = r.sharing * r.first;
		if (there > 0.004 && view.dist < 400) {
			poseVehicle('first', r.flown, _origin, _quat);
			const flow = this.#flow;
			const pixel = view.metresPerPixel();
			// Dots stay dots: from close by as large as a coin, from afar large enough to be counted.
			const size = Math.max(1.9, Math.min(5, 0.035 / pixel));
			PLACES.forEach((p, rank) => {
				const on = glowOf(rank, r.passengers);
				if (on < 0.004) return;
				this.#lift(_at.copy(p.device));
				const beat = r.flow >= 0 ? flow.pulse(rank, r.flow) : 0;
				signs.add('glow', _at, size * (2.6 + 2.6 * beat), there * on * (0.3 + 0.45 * beat), 0);
				signs.add('unit', _at, size * 0.85, there * on * 0.9, 0);
			});
			for (let unit = flow.entered(r.flow) - 1; unit >= 0; unit--) {
				const at = (r.flow - unit / UNITS_PER_SECOND) * UNIT_SPEED;
				if (at >= LONGEST) break;
				const place = PLACES[flow.rankOf(unit)]!;
				if (at >= place.reach) continue;
				const line = FLOW_LINES[place.point]!;
				if (at <= line.length) line.point(at, _at);
				else {
					const k = (at - line.length) / (place.reach - line.length);
					_at.lerpVectors(POINTS[place.point]!, place.device, k);
				}
				signs.add('unit', this.#lift(_at), size, there * smoothstep(0, 0.4, at), 0);
			}
		}
		signs.end();
	}
	#lift(p: Vector3): Vector3 {
		return p.applyQuaternion(_quat).add(_origin);
	}

	get count(): number {
		return this.#signs.count;
	}

	dispose(): void {
		this.#signs.dispose();
	}
}
