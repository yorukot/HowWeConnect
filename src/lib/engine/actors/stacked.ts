import {
	BoxGeometry,
	type BufferAttribute,
	DynamicDrawUsage,
	InstancedBufferAttribute,
	InstancedMesh,
	type Matrix4,
	MeshStandardMaterial,
	type Scene,
	type Texture
} from 'three';
import { HDD } from '../../physics/facts';
import { color } from '../palette';

/** How far a box reaches into the one below, so that its cover never shines through, in metres. */
const OVERLAP = 0.008;

/**
 * Drives that have not left the stack yet.
 *
 * `Blocks` draws a whole stack as one box with a picture of drives on it. The drives that
 * are about to be taken from it look the same, one such box for each, and nobody sees when
 * one kind of drawing takes over from the other.
 */
export class Stacked {
	readonly #mesh: InstancedMesh;
	readonly #state: InstancedBufferAttribute;
	#count = 0;

	/**
	 * @param side the strip around one layer of drives (textures/stack-side)
	 * @param top the covers of a stack as they look from afar (textures/stack-top)
	 */
	constructor(scene: Scene, capacity: number, side: Texture, top: Texture | null) {
		const { depth: L, width: W, height } = HDD;
		const geometry = new BoxGeometry(L, height + OVERLAP, W).translate(0, (height - OVERLAP) / 2, 0);
		// Box faces come as +x −x +y −y +z −z; each side shows its part of the wrapped strip.
		const around = 2 * (L + W);
		const spans = [[L, L + W], [2 * L + W, around], null, null, [0, L], [L + W, 2 * L + W]];
		const uv = geometry.getAttribute('uv') as BufferAttribute;
		spans.forEach((span, face) => {
			if (!span) return;
			const [a, b] = span as [number, number];
			for (let i = face * 4; i < face * 4 + 4; i++)
				uv.setXY(i, (a + (b - a) * uv.getX(i)) / around, uv.getY(i) || -OVERLAP / height);
		});
		this.#state = new InstancedBufferAttribute(new Float32Array(capacity * 2), 2).setUsage(DynamicDrawUsage);
		geometry.setAttribute('aState', this.#state);
		const wall = fogged(new MeshStandardMaterial({ map: side, roughness: 0.62 }), false);
		const lid = fogged(new MeshStandardMaterial({ map: top, roughness: 0.5 }), true);
		this.#mesh = new InstancedMesh(geometry, [wall, wall, lid, lid, wall, wall], capacity);
		this.#mesh.instanceMatrix.setUsage(DynamicDrawUsage);
		this.#mesh.receiveShadow = true;
		this.#mesh.frustumCulled = false;
		this.#mesh.visible = false;
		scene.add(this.#mesh);
	}

	begin(): void {
		this.#count = 0;
	}

	/** @param open whether its cover can be seen, because nothing lies on it */
	add(matrix: Matrix4, haze: number, open: boolean): void {
		this.#state.setXY(this.#count, haze, open ? 1 : 0);
		this.#mesh.setMatrixAt(this.#count++, matrix);
	}

	end(): void {
		this.#mesh.count = this.#count;
		this.#mesh.visible = this.#count > 0;
		if (!this.#count) return;
		this.#mesh.instanceMatrix.needsUpdate = true;
		this.#state.needsUpdate = true;
	}

	dispose(): void {
		this.#mesh.removeFromParent();
		this.#mesh.geometry.dispose();
		for (const material of new Set(this.#mesh.material as MeshStandardMaterial[])) material.dispose();
		this.#mesh.dispose();
	}
}

/**
 * Lets every instance fade into the paper on its own.
 * @param lid for covers, which shrink to nothing where another drive lies on top; otherwise
 * they would shine through the seams
 */
function fogged(material: MeshStandardMaterial, lid: boolean): MeshStandardMaterial {
	material.onBeforeCompile = (shader) => {
		shader.uniforms.uPaper = { value: color('paper') };
		shader.vertexShader = shader.vertexShader
			.replace('#include <common>', '#include <common>\nattribute vec2 aState;\nvarying float vHaze;')
			.replace(
				'#include <begin_vertex>',
				`#include <begin_vertex>\nvHaze = aState.x;${lid ? '\ntransformed *= aState.y;' : ''}`
			);
		shader.fragmentShader = shader.fragmentShader
			.replace('#include <common>', '#include <common>\nuniform vec3 uPaper;\nvarying float vHaze;')
			.replace(
				'#include <dithering_fragment>',
				/* glsl */ `#include <dithering_fragment>
				gl_FragColor.rgb = mix(gl_FragColor.rgb, sRGBTransferOETF(vec4(uPaper, 1.0)).rgb, vHaze);`
			);
	};
	material.customProgramCacheKey = () => `stacked-${lid}`;
	return material;
}
