import {
	Color,
	DynamicDrawUsage,
	InstancedBufferAttribute,
	InstancedMesh,
	type Matrix4,
	PlaneGeometry,
	ShaderMaterial,
	Vector2
} from 'three';

/**
 * Soft dark patches where things meet the ground, like `Contact` in the studio but many at
 * once. They work without shadow maps, and under them they make things stand on the paper.
 */
export class Pools {
	readonly mesh: InstancedMesh;
	readonly #shape: InstancedBufferAttribute;

	/** @param halfX half the footprint along the thing's own x axis, in metres; likewise z */
	constructor(capacity: number, halfX: number, halfZ: number) {
		const geometry = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
		this.#shape = new InstancedBufferAttribute(new Float32Array(capacity * 2), 2);
		this.#shape.setUsage(DynamicDrawUsage);
		geometry.setAttribute('aPool', this.#shape);
		const material = new ShaderMaterial({
			transparent: true,
			depthWrite: false,
			uniforms: {
				uHalf: { value: new Vector2(halfX, halfZ) },
				uInk: { value: new Color(0.045, 0.05, 0.06) }
			},
			vertexShader: /* glsl */ `
				attribute vec2 aPool;
				uniform vec2 uHalf;
				varying vec2 vP;
				varying vec2 vPool;
				void main() {
					vPool = aPool;
					vP = position.xz * 2.0 * (uHalf + aPool.x * 3.0);
					gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(vP.x, 0.0, vP.y, 1.0);
				}`,
			fragmentShader: /* glsl */ `
				uniform vec2 uHalf;
				uniform vec3 uInk;
				varying vec2 vP;
				varying vec2 vPool;
				void main() {
					vec2 q = abs(vP) - uHalf + vPool.x * 0.35;
					float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
					float a = exp(-max(d, 0.0) / vPool.x * 2.6) * (1.0 - smoothstep(1.6, 2.9, d / vPool.x));
					gl_FragColor = vec4(uInk, a * vPool.y);
				}`
		});
		this.mesh = new InstancedMesh(geometry, material, capacity);
		this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = -1;
		this.mesh.visible = false;
	}

	/** @param reach metres over which the patch fades out */
	set(index: number, matrix: Matrix4, reach: number, strength: number): void {
		this.mesh.setMatrixAt(index, matrix);
		this.#shape.setXY(index, reach, strength);
	}

	/** Shows the first `count` patches. */
	show(count: number): void {
		this.mesh.count = count;
		this.mesh.visible = count > 0;
		if (!count) return;
		this.mesh.instanceMatrix.needsUpdate = true;
		this.#shape.needsUpdate = true;
	}

	dispose(): void {
		this.mesh.removeFromParent();
		this.mesh.geometry.dispose();
		(this.mesh.material as ShaderMaterial).dispose();
		this.mesh.dispose();
	}
}

/**
 * A mesh that is drawn for the light only: in the picture itself it has no instances, so a
 * plain closed body can throw the shadow of a detailed one.
 */
export function shadowOnly(mesh: InstancedMesh): InstancedMesh {
	mesh.castShadow = true;
	mesh.frustumCulled = false;
	mesh.visible = false;
	mesh.instanceMatrix.setUsage(DynamicDrawUsage);
	let casting = 0;
	mesh.onBeforeRender = () => {
		casting = mesh.count;
		mesh.count = 0;
	};
	mesh.onAfterRender = () => void (mesh.count = casting);
	return mesh;
}
