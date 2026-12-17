import {
	BoxGeometry,
	BufferAttribute,
	InstancedMesh,
	Matrix4,
	MeshStandardMaterial,
	type Scene,
	type Texture,
	Vector3
} from 'three';
import { HDD } from '../../physics/facts';
import { LAYERS } from '../../stats/floor';
import { BLOCK_BEARING, DRIVE_AXES, beside } from '../../world/layout';
import { easeOut } from '../../world/math';
import type { World } from '../../world/state';
import { color } from '../palette';
import type { View } from '../view';

/** Blocks shown at most; after that the picture is complete and nothing more is added. */
export const MAX_BLOCKS = 12;
const STACKS = 4;
const PER_ROW = 6;
const PITCH = { x: 0.62, z: 0.56 };

/** Where the block for a given second stands: metres right of and behind the single drive. */
export function blockPosition(index: number): { right: number; away: number } {
	const row = Math.floor(index / PER_ROW);
	const column = index % PER_ROW;
	return { right: 1.72 + column * PITCH.x, away: row * PITCH.z };
}

/** The middle of the top of the first block. */
export function firstBlock(out: Vector3): Vector3 {
	const { right, away } = blockPosition(0);
	return out.copy(beside(BLOCK_BEARING, right, away, LAYERS * HDD.height));
}

/**
 * One block of drives for every second of global traffic: four stacks of seventy-three,
 * 292 in all. Each stack is a single textured box, so the whole field is one draw call.
 */
export class Blocks {
	readonly #mesh: InstancedMesh;
	readonly #matrix = new Matrix4();
	readonly #at = new Vector3();
	readonly #scale = new Vector3();
	readonly #haze = { value: 0 };

	constructor(scene: Scene, side: Texture, top: Texture) {
		const geometry = new BoxGeometry(HDD.depth, 1, HDD.width).translate(0, 0.5, 0);
		// Box faces come as +x −x +y −y +z −z; lay each side over its part of the wrapped strip.
		const L = HDD.depth;
		const W = HDD.width;
		const around = 2 * (L + W);
		const spans = [
			[L, L + W],
			[2 * L + W, around],
			[0, L],
			[0, L],
			[0, L],
			[L + W, 2 * L + W]
		];
		const uv = geometry.getAttribute('uv') as BufferAttribute;
		for (let face = 0; face < 6; face++)
			for (let k = 0; k < 4; k++) {
				const i = face * 4 + k;
				const [a, b] = spans[face]!;
				if (face !== 2 && face !== 3) uv.setX(i, (a! + (b! - a!) * uv.getX(i)) / around);
			}
		const sideMaterial = new MeshStandardMaterial({ map: side, roughness: 0.62 });
		sideMaterial.onBeforeCompile = (shader) => {
			this.#fog(shader);
			// The instance's height, in drives, sets how often the side repeats.
			shader.vertexShader = shader.vertexShader.replace(
				'#include <uv_vertex>',
				/* glsl */ `#include <uv_vertex>
				vMapUv.y *= length(instanceMatrix[1].xyz) / (length(instanceMatrix[0].xyz) * ${HDD.height.toFixed(5)});`
			);
		};
		const topMaterial = new MeshStandardMaterial({ map: top, roughness: 0.5 });
		topMaterial.onBeforeCompile = (shader) => this.#fog(shader);
		this.#mesh = new InstancedMesh(
			geometry,
			[sideMaterial, sideMaterial, topMaterial, topMaterial, sideMaterial, sideMaterial],
			MAX_BLOCKS * STACKS
		);
		this.#mesh.castShadow = this.#mesh.receiveShadow = true;
		this.#mesh.frustumCulled = false;
		this.#mesh.visible = false;
		scene.add(this.#mesh);
	}

	/** Lets the blocks fade into the paper, shadows on them included. */
	#fog(shader: { uniforms: Record<string, unknown>; fragmentShader: string }): void {
		Object.assign(shader.uniforms, { uHaze: this.#haze, uPaper: { value: color('paper') } });
		shader.fragmentShader = shader.fragmentShader
			.replace('#include <common>', '#include <common>\nuniform float uHaze;\nuniform vec3 uPaper;')
			.replace(
				'#include <dithering_fragment>',
				/* glsl */ `#include <dithering_fragment>
				gl_FragColor.rgb = mix(gl_FragColor.rgb, sRGBTransferOETF(vec4(uPaper, 1.0)).rgb, uHaze);`
			);
	}

	update(view: View, drivesPerSecond: number, { blocks: seconds, taken, haze }: World): void {
		this.#haze.value = haze;
		const visible = seconds > 0.001 && view.dist < 3000 && haze < 0.99;
		// Shadows on the ground go first, while the blocks themselves are still there.
		this.#mesh.castShadow = haze < 0.5;
		this.#mesh.visible = visible;
		if (!visible) return;
		const perStack = Math.round(drivesPerSecond / STACKS);
		let n = 0;
		for (let i = 0; i < MAX_BLOCKS && i < seconds; i++) {
			const full = Math.floor(perStack * easeOut((seconds - i) / 0.9));
			if (full < 1) continue;
			const { right, away } = blockPosition(i);
			for (let k = 0; k < STACKS; k++) {
				const layers = i === 0 ? full - Math.ceil((taken - k) / STACKS) : full;
				const dx = ((k % 2) - 0.5) * (HDD.depth + 0.004);
				const dz = (Math.floor(k / 2) - 0.5) * (HDD.width + 0.004);
				this.#at
					.copy(beside(BLOCK_BEARING, right, away))
					.addScaledVector(DRIVE_AXES.x, dx)
					.addScaledVector(DRIVE_AXES.z, dz)
					.sub(view.position)
					.divideScalar(view.nearUnit);
				const s = 1 / view.nearUnit;
				this.#scale.set(s, layers * HDD.height * s, s);
				this.#matrix.compose(this.#at, DRIVE_AXES.quat, this.#scale);
				this.#mesh.setMatrixAt(n++, this.#matrix);
			}
		}
		this.#mesh.count = n;
		this.#mesh.instanceMatrix.needsUpdate = true;
	}

	dispose(): void {
		this.#mesh.removeFromParent();
		this.#mesh.geometry.dispose();
		for (const m of new Set(this.#mesh.material as MeshStandardMaterial[])) m.dispose();
		this.#mesh.dispose();
	}
}
