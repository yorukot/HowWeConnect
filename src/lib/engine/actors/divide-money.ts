/** Income shares on a common scale and clocks showing the working time for one month of data. */
import {
	BoxGeometry,
	Color,
	DynamicDrawUsage,
	Group,
	InstancedBufferAttribute,
	InstancedMesh,
	type Material,
	Matrix4,
	MeshBasicMaterial,
	MeshStandardMaterial,
	Quaternion,
	type Scene,
	Vector3
} from 'three';
import type { Money } from '../../divide/money';
import { BAR, barLength, barZ, CLOCK, clockAt, targetHalf, targetX, WORK } from '../../divide/money-layout';
import data from '../../data/divide-cost.json';
import { FLOOR } from '../../stats/floor';
import { saturate } from '../../world/math';
import { color } from '../palette';
import type { View } from '../view';
import type { DivideActor, DivideKit } from './divide-kit';

const _m = new Matrix4();
const _p = new Vector3();
const _s = new Vector3();
const _q = new Quaternion();
const instanced = (geometry: BoxGeometry, material: Material, count: number): InstancedMesh => {
	const mesh = new InstancedMesh(geometry, material, count);
	mesh.instanceMatrix.setUsage(DynamicDrawUsage);
	mesh.frustumCulled = false;
	mesh.count = 0;
	return mesh;
};

const INK = '#2a2e33';
const DIAL = '#b9bdc1';

class Floor {
	readonly group = new Group();
	readonly #bars: InstancedMesh;
	readonly #line: InstancedMesh;
	readonly #ticks: InstancedMesh;
	readonly #materials: Material[];
	readonly #ink = new Color(INK);
	readonly #dial = new Color(DIAL);
	/** Minutes of each clock, in the order of `WORK`. */
	readonly #minutes = WORK.map((w) => w.minutes);
	#key = '';

	constructor(scene: Scene, shadows: boolean) {
		const bars = new MeshBasicMaterial({ color: color('accent'), toneMapped: false });
		this.#bars = instanced(new BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0), bars, data.income.groups.length);
		const line = new MeshBasicMaterial({ color: color('ink'), toneMapped: false });
		this.#line = instanced(new BoxGeometry(1, 1, 1), line, 1);
		const ticks = new MeshStandardMaterial({ color: 0xffffff, metalness: 0.15, roughness: 0.65 });
		const most = this.#minutes.reduce((a, b) => a + b, 0) + 60 * WORK.length;
		this.#ticks = instanced(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), ticks, most);
		this.#ticks.instanceColor = new InstancedBufferAttribute(new Float32Array(most * 3), 3);
		this.#materials = [bars, line, ticks];
		for (const mesh of [this.#bars, this.#ticks]) {
			mesh.castShadow = shadows;
			mesh.receiveShadow = true;
		}
		this.group.add(this.#bars, this.#line, this.#ticks);
		this.group.visible = false;
		scene.add(this.group);
	}

	set shadows(on: boolean) {
		this.#bars.castShadow = this.#ticks.castShadow = on;
	}

	update(view: View, money: Money): void {
		const bars = money.presence * money.bars;
		const clocks = money.presence * money.clocks;
		this.group.visible = bars > 0.002 || clocks > 0.002;
		if (!this.group.visible) return;
		view.place(this.group, FLOOR.origin, FLOOR.quat, view.nearUnit);
		// The clocks stand in two rows on tall windows, by the same rule as the pictures of the tour.
		const rows = view.width / view.height < 0.95 ? 2 : 1;
		const key = [bars, money.target * money.presence, clocks, money.minutes, rows]
			.map((x) => x.toFixed(4))
			.join();
		if (key === this.#key) return;
		this.#key = key;
		this.#chart(bars, money.target * money.presence, rows === 2);
		this.#clocks(clocks, money.minutes, rows);
	}

	#chart(progress: number, target: number, tall: boolean): void {
		this.#bars.count = progress > 0.002 ? data.income.groups.length : 0;
		for (let i = 0; i < this.#bars.count; i++) {
			const length = barLength(data.income.groups[i]!.pct) * progress;
			_m.makeScale(length, BAR.height, BAR.depth).setPosition(BAR.left, 0, barZ(i, tall));
			this.#bars.setMatrixAt(i, _m);
		}
		this.#bars.instanceMatrix.needsUpdate = true;
		this.#line.count = target > 0.002 ? 1 : 0;
		if (this.#line.count) {
			const half = targetHalf(tall);
			_m.makeScale(0.009, 0.002, 2 * half * target).setPosition(
				targetX,
				BAR.height + 0.002,
				half * (target - 1)
			);
			this.#line.setMatrixAt(0, _m);
			this.#line.instanceMatrix.needsUpdate = true;
		}
	}

	/**
	 * Each clock: a dial of sixty pale marks for one hour on the floor, and above it a helix of dark ones,
	 * one for every minute of work, one turn for every hour. Every fifth mark is longer, the first of
	 * every hour longest. Marks run clockwise from the far side, as on a watch that lies face up.
	 */
	#clocks(shown: number, minutes: number, rows: number): void {
		const mesh = this.#ticks;
		const { radius, rise, tick } = CLOCK;
		let n = 0;
		if (shown > 0.002)
			this.#minutes.forEach((own, i) => {
				const [cx, , cz] = clockAt(i, rows);
				const place = (m: number, y: number, length: number, colour: Color, high: number) => {
					const angle = (m / 60) * Math.PI * 2;
					const r = radius - length / 2;
					_p.set(cx + Math.sin(angle) * r, y, cz - Math.cos(angle) * r);
					_q.setFromAxisAngle(_up, -angle);
					_m.compose(_p, _q, _s.set(tick.width, high, length));
					mesh.setMatrixAt(n, _m);
					mesh.setColorAt(n++, colour);
				};
				for (let m = 0; m < 60; m++)
					place(m, 0, m % 5 ? tick.minute : tick.five, this.#dial, tick.height * 0.4 * shown);
				const wound = Math.min(own, minutes);
				for (let m = 0; m < wound; m++) {
					const length = m % 60 === 0 ? tick.hour : m % 5 === 0 ? tick.five : tick.minute;
					const grow = saturate(wound - m);
					place(m, tick.height * 0.5 + (rise * m) / 60, length, this.#ink, tick.height * grow * shown);
				}
			});
		mesh.count = n;
		mesh.instanceMatrix.needsUpdate = true;
		if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
	}

	dispose(): void {
		this.group.removeFromParent();
		for (const mesh of [this.#bars, this.#line, this.#ticks]) {
			mesh.geometry.dispose();
			mesh.dispose();
		}
		for (const material of this.#materials) material.dispose();
	}
}

const _up = new Vector3(0, 1, 0);

export const create = (kit: DivideKit): DivideActor => {
	const floor = new Floor(kit.near, kit.spec.shadows);
	return {
		update(view, divide) {
			floor.update(view, divide.money);
		},
		setSpec(spec) {
			floor.shadows = spec.shadows;
		},
		dispose() {
			floor.dispose();
		}
	};
};
