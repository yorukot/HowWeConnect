/**
 * Paper between the things and what is around them, and paper behind the text. Both are one
 * rectangle over the whole window: the surroundings need not know that they step back.
 */
import { BufferAttribute, BufferGeometry, Mesh, type Object3D, ShaderMaterial } from 'three';
import type { Remote } from '../../remote/state';
import { smoothstep } from '../../world/math';
import { PAPER, paperUniforms, setPaper } from '../shaders/paper';
import type { View } from '../view';

/** What is left of the surroundings when they have stepped back. */
const LEAST = 0.1;

export class RemoteVeil {
	readonly #behind: Mesh<BufferGeometry, ShaderMaterial>;
	readonly #front: Mesh<BufferGeometry, ShaderMaterial>;
	readonly #uniforms = { ...paperUniforms(), uQuiet: { value: 0 } };

	constructor(parent: Object3D) {
		const geometry = new BufferGeometry();
		geometry.setAttribute(
			'position',
			new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)
		);
		const make = (front: boolean) => {
			const material = new ShaderMaterial({
				transparent: true,
				depthWrite: false,
				depthTest: !front,
				uniforms: this.#uniforms,
				vertexShader: /* glsl */ `
					varying vec3 vPlace;
					void main() { vPlace = vec3(0.0); gl_Position = vec4(position.xy, 0.999999, 1.0); }`,
				fragmentShader: /* glsl */ `
					varying vec3 vPlace;
					uniform float uQuiet;
					${PAPER}
					void main() {
						gl_FragColor = vec4(uPaper, ${front ? 'behindText()' : 'uQuiet'});
						if (gl_FragColor.a < 0.004) discard;
						#include <colorspace_fragment>
					}`
			});
			const mesh = new Mesh(geometry, material);
			mesh.frustumCulled = false;
			mesh.visible = false;
			// After sky, sea and clouds; and after everything.
			mesh.renderOrder = front ? 100 : 52;
			parent.add(mesh);
			return mesh;
		};
		this.#behind = make(false);
		this.#front = make(true);
	}

	update(view: View, r: Remote, natural: number): void {
		// The globe lies on paper already, beside the text. There is nothing to clear.
		const margin = r.margin * (1 - smoothstep(6e5, 3e6, view.altitude));
		setPaper(this.#uniforms, view, 1, margin);
		const quiet = (this.#uniforms.uQuiet.value = r.quiet * (1 - LEAST) * Math.max(natural, 0.55));
		this.#behind.visible = quiet > 0.004;
		this.#front.visible = margin > 0.004;
	}
	hide(): void {
		this.#behind.visible = this.#front.visible = false;
	}

	dispose(): void {
		for (const mesh of [this.#behind, this.#front]) {
			mesh.removeFromParent();
			mesh.material.dispose();
		}
		this.#behind.geometry.dispose();
	}
}
