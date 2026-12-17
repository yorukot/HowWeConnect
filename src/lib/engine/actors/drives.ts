import {
	Color,
	Group,
	InstancedMesh,
	Matrix4,
	Mesh,
	type Object3D,
	type Scene,
	type Texture,
	Vector3
} from 'three';
import { DRIVES_PER_SECOND, HDD } from '../../physics/facts';
import { DRIVE_AXES, SITE } from '../../world/layout';
import { easeInOut, saturate } from '../../world/math';
import type { World } from '../../world/state';
import { color } from '../palette';
import type { Model } from '../models';
import { Contact } from '../studio';
import type { View } from '../view';
import { Column } from './column';
import { Blocks, blockPosition } from './blocks';

/** Height from which a drive settles onto the stack, in drive heights. */
const DROP = 2.6;

/** The hard drives: one, a stack of any height, and the blocks filled every second. */
export class Drives {
	readonly #hero = new Group();
	readonly #mid: InstancedMesh[] = [];
	#covers: InstancedMesh | null = null;
	readonly #column: Column;
	readonly #blocks: Blocks;
	readonly #contact: Contact;
	readonly #limit: number;
	readonly #matrix = new Matrix4();
	readonly #at = new Vector3();
	readonly #scale = new Vector3();

	constructor(scene: Scene, model: Model, side: Texture, top: Texture, triangles: number) {
		for (const name of ['hdd-cover', 'hdd-base', 'hdd-parts'])
			for (const part of model.get(name) ?? []) {
				const mesh = new Mesh(part.geometry, part.material);
				mesh.castShadow = mesh.receiveShadow = true;
				this.#hero.add(mesh);
			}
		// How many fully modelled drives fit the budget beside the hero.
		this.#limit = triangles > 500_000 ? 36 : triangles > 200_000 ? 10 : 4;
		for (const name of ['hdd-mid-cover', 'hdd-mid-base', 'hdd-mid-parts'])
			for (const part of model.get(name) ?? []) {
				const mesh = new InstancedMesh(part.geometry, part.material, this.#limit + 1);
				mesh.castShadow = mesh.receiveShadow = true;
				mesh.frustumCulled = false;
				if (name === 'hdd-mid-cover') this.#covers = mesh;
				this.#mid.push(mesh);
				scene.add(mesh);
			}
		scene.add(this.#hero);
		this.#column = new Column(scene, color('data'), { map: side });
		this.#blocks = new Blocks(scene, side, top);
		this.#contact = new Contact(scene);
	}

	/** @param logCount log10 of the number of drives in the stack */
	update(view: View, logCount: number, opacity: number, world: World): void {
		const { blocks: seconds } = world;
		const count = 10 ** logCount;
		const px = HDD.height / view.metresPerPixel();
		const inBlocks = seconds > 0.001;
		// From far away there is something to see only of a stack that reaches far.
		const shown = opacity > 0.02 && !inBlocks && view.altitude < Math.max(2e8, 20 * count * HDD.height);
		const whole = Math.floor(count + 1e-6);
		const close = shown && px > 0.4;

		// Modelled drives while they are few and large; a textured column underneath later.
		const modelled = whole <= this.#limit && px > 2.2;
		const first = modelled ? 0 : whole - 1;
		const useHero = close && modelled && px > 26;
		this.#hero.visible = useHero;
		if (useHero) this.#place(this.#hero, view, 0);

		let n = 0;
		if (close)
			for (let i = first; i <= whole && n <= this.#limit; i++) {
				if (i === 0 && useHero) continue;
				const landed = saturate(count - i);
				if (landed <= 0) break;
				// The next drive comes down while the count climbs towards it.
				const height = i + (i < whole ? 0 : DROP * (1 - easeInOut(landed)) ** 1.0);
				if (i >= whole && (count > this.#limit || landed < 0.02)) break;
				// A cover with another drive on top of it sits in that drive's shade.
				this.#covers?.setColorAt(n, i < whole - 1 ? SHADED : OPEN);
				this.#instance(view, height, n++);
			}
		if (this.#covers?.instanceColor) this.#covers.instanceColor.needsUpdate = true;
		for (const mesh of this.#mid) {
			mesh.count = n;
			mesh.visible = n > 0;
			mesh.instanceMatrix.needsUpdate = true;
		}
		this.#column.update(
			view,
			COLUMN,
			0,
			shown ? (modelled ? 0 : close ? whole - 1 : count) : 0,
			lineWidth(view),
			opacity
		);

		this.#contact.mesh.visible = shown && view.dist < 4000;
		if (this.#contact.mesh.visible) {
			view.place(this.#contact.mesh, SITE.origin, DRIVE_AXES.quat, view.nearUnit);
			const reach = Math.min(0.035 + count * HDD.height * 0.05, 0.16);
			this.#contact.set(HDD.depth / 2, HDD.width / 2, reach, 0.42);
		}
		this.#blocks.update(view, DRIVES_PER_SECOND, world);
	}

	#place(object: Object3D, view: View, layer: number): void {
		this.#at.copy(SITE.origin).addScaledVector(SITE.up, layer * HDD.height);
		view.place(object, this.#at, DRIVE_AXES.quat, view.nearUnit);
	}

	#instance(view: View, layer: number, index: number): void {
		this.#at
			.copy(SITE.origin)
			.sub(view.position)
			.addScaledVector(SITE.up, layer * HDD.height)
			.divideScalar(view.nearUnit);
		this.#scale.setScalar(1 / view.nearUnit);
		this.#matrix.compose(this.#at, DRIVE_AXES.quat, this.#scale);
		for (const mesh of this.#mid) mesh.setMatrixAt(index, this.#matrix);
	}

	dispose(): void {
		this.#hero.removeFromParent();
		for (const mesh of this.#mid) {
			mesh.removeFromParent();
			mesh.dispose();
		}
		this.#column.dispose();
		this.#blocks.dispose();
		this.#contact.dispose();
	}
}

const OPEN = new Color(1, 1, 1);
const SHADED = new Color(0.4, 0.4, 0.42);

const COLUMN = {
	origin: SITE.origin,
	axis: SITE.up,
	sideX: DRIVE_AXES.x,
	sideZ: DRIVE_AXES.z,
	halfX: HDD.depth / 2,
	halfZ: HDD.width / 2,
	device: HDD.height
};

const lineWidth = (view: View) => (view.width < 700 ? 2 : 2.6);
export { blockPosition };
