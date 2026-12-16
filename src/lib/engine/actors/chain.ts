import { Group, InstancedMesh, Matrix4, Mesh, type Scene, Vector3 } from 'three';
import { USB, USB_COUNT } from '../../physics/facts';
import { RULER } from '../../world/layout';
import { clamp, easeInOut, lerp, saturate, smoothstep } from '../../world/math';
import { color } from '../palette';
import type { Model } from '../models';
import type { View } from '../view';
import { Column } from './column';

const MAX_CHAINS = 10;

/** USB flash drives laid end to end, from the first one to ten parallel rows past the Moon. */
export class Chain {
	readonly #hero = new Group();
	readonly #cap: Mesh[] = [];
	readonly #low: InstancedMesh[] = [];
	readonly #rows: Column[] = [];
	readonly #limit: number;
	readonly #matrix = new Matrix4();
	readonly #at = new Vector3();
	readonly #scale = new Vector3();

	constructor(scene: Scene, model: Model, triangles: number) {
		for (const name of ['usb-body', 'usb-parts', 'usb-cap'])
			for (const part of model.get(name) ?? []) {
				const mesh = new Mesh(part.geometry, part.material);
				mesh.castShadow = mesh.receiveShadow = true;
				this.#hero.add(mesh);
				if (name === 'usb-cap') this.#cap.push(mesh);
			}
		this.#hero.visible = false;
		scene.add(this.#hero);
		this.#limit = triangles > 200_000 ? 420 : 180;
		for (const part of model.get('usb-low') ?? []) {
			const mesh = new InstancedMesh(part.geometry, part.material, this.#limit);
			mesh.frustumCulled = false;
			mesh.visible = false;
			this.#low.push(mesh);
			scene.add(mesh);
		}
		for (let i = 0; i < MAX_CHAINS; i++)
			this.#rows.push(new Column(scene, color('accent'), { color: '#33373b', roughness: 0.6 }));
	}

	update(view: View, logCount: number, cap: number, chains: number, opacity: number): void {
		const count = Math.min(10 ** logCount, USB_COUNT);
		const px = USB.length / view.metresPerPixel();
		const near = opacity > 0.02 && px > 1.2 && view.position.distanceTo(RULER.origin) < 5e6;
		const hero = near && px > 60;
		this.#hero.visible = hero;
		if (hero) {
			this.#at.copy(RULER.origin).addScaledVector(RULER.along, USB.length);
			view.place(this.#hero, this.#at, RULER.quat, view.nearUnit);
			for (const mesh of this.#cap) mesh.position.x = -0.034 * (1 - easeInOut(cap));
		}

		// Individual drives around the camera, then a continuous line.
		const separate = near && px > 5;
		let n = 0;
		if (separate) {
			const along = this.#at.copy(view.position).sub(RULER.origin).dot(RULER.along) / USB.length;
			const start = Math.max(
				0,
				Math.floor(clamp(along - this.#limit / 2, 0, Math.max(0, count - this.#limit)))
			);
			for (let i = start; i < count && n < this.#limit; i++) {
				if (i === 0 && hero) continue;
				const landed = saturate(count - i);
				const slide = i === Math.floor(count) ? lerp(0.9, 0, easeInOut(landed)) : 0;
				if (i === Math.floor(count) && landed < 0.03) break;
				this.#at
					.copy(RULER.origin)
					.sub(view.position)
					.addScaledVector(RULER.along, (i + 1 + slide) * USB.length)
					.divideScalar(view.nearUnit);
				this.#scale.setScalar(1 / view.nearUnit);
				this.#matrix.compose(this.#at, RULER.quat, this.#scale);
				for (const mesh of this.#low) mesh.setMatrixAt(n, this.#matrix);
				n++;
			}
		}
		for (const mesh of this.#low) {
			mesh.visible = n > 0;
			mesh.count = n;
			mesh.instanceMatrix.needsUpdate = true;
		}

		const width = view.width < 700 ? 1.8 : 2.4;
		for (let i = 0; i < MAX_CHAINS; i++) {
			const share = saturate(chains - i);
			const row = this.#rows[i]!;
			const length = i === 0 ? (separate ? 0 : count) : count * share;
			const place = {
				origin: this.#at.copy(RULER.origin).addScaledVector(RULER.up, -i * RULER.spacing),
				axis: RULER.along,
				sideX: RULER.up,
				sideZ: RULER.back,
				halfX: USB.thickness / 2,
				halfZ: USB.width / 2,
				device: USB.length
			};
			const visible = i === 0 || view.dist > 1e6;
			row.update(
				view,
				place,
				0,
				visible ? length : 0,
				i === 0 ? width : width * 0.8,
				opacity * smoothstep(0, 0.02, share)
			);
		}
	}

	dispose(): void {
		this.#hero.removeFromParent();
		for (const mesh of this.#low) {
			mesh.removeFromParent();
			mesh.dispose();
		}
		for (const row of this.#rows) row.dispose();
	}
}
