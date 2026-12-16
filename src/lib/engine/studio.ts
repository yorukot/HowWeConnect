import {
	BoxGeometry,
	Color,
	DirectionalLight,
	Mesh,
	MeshBasicMaterial,
	PlaneGeometry,
	PMREMGenerator,
	type Quaternion,
	Scene,
	ShaderMaterial,
	ShadowMaterial,
	type Texture,
	Vector3,
	type WebGLRenderer
} from 'three';
import { DEG, lerp, smoothstep } from '../world/math';
import type { View } from './view';

/**
 * Light for the close-up subjects: one large soft key from the upper left, a wide fill
 * and a bright floor, like product photography on paper. Light positions are fixed in
 * rendered units, so a hard drive and a tower are lit and shadowed in exactly the same way.
 */
export class Studio {
	readonly key = new DirectionalLight(0xfffaf2, 2.1);
	readonly #environment: Texture;
	readonly #catcher: Mesh;

	constructor(renderer: WebGLRenderer, scene: Scene, shadows: boolean, mapSize: number) {
		const pmrem = new PMREMGenerator(renderer);
		const room = lightRoom();
		this.#environment = pmrem.fromScene(room, 0.03, 0.1, 100).texture;
		pmrem.dispose();
		room.traverse((o) => {
			const mesh = o as Mesh;
			if (!mesh.isMesh) return;
			mesh.geometry.dispose();
			(mesh.material as MeshBasicMaterial).dispose();
		});
		scene.environment = this.#environment;
		scene.environmentIntensity = 0.82;

		scene.add(this.key, this.key.target);
		this.key.castShadow = shadows;
		const cam = this.key.shadow.camera;
		cam.left = cam.bottom = -0.75;
		cam.right = cam.top = 0.75;
		cam.near = 0.5;
		cam.far = 6;
		this.key.shadow.mapSize.set(mapSize, mapSize);
		this.key.shadow.radius = 5;
		this.key.shadow.bias = -0.0004;
		this.key.shadow.normalBias = 0.0012;

		const material = new ShadowMaterial({ color: new Color('#2b3036'), opacity: 0.2, depthWrite: false });
		this.#catcher = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material);
		this.#catcher.receiveShadow = true;
		this.#catcher.visible = false;
		this.#catcher.renderOrder = -2;
		scene.add(this.#catcher);
	}

	#dir = new Vector3();

	/**
	 * @param frame axes the light is fixed to, so shading holds still while the visitor orbits
	 * @param ground where shadows may fall, if anywhere
	 */
	update(
		view: View,
		focus: Vector3,
		frame: { right: Vector3; up: Vector3; toward: Vector3 },
		ground: { origin: Vector3; quat: Quaternion } | null,
		/** Towards the sun, and how far the light comes from there: 0 the studio, 1 the open sky. */
		sun?: Vector3,
		natural = 0
	): void {
		// Turned over, the object is lit from the side that is being looked at.
		const below = smoothstep(0.02, -0.34, this.#dir.copy(view.position).sub(focus).normalize().dot(frame.up));
		const d = this.#dir
			.copy(frame.up)
			.multiplyScalar(Math.sin(lerp(52, -62, below) * DEG))
			.addScaledVector(frame.right, -0.46)
			.addScaledVector(frame.toward, 0.34)
			.normalize();
		if (sun && natural > 0) d.lerp(sun, natural).normalize();
		const target = this.key.target;
		target.position.copy(focus).sub(view.position).divideScalar(view.nearUnit);
		this.key.position.copy(target.position).addScaledVector(d, 3);
		target.updateMatrixWorld();
		const c = this.#catcher;
		c.visible = this.key.castShadow && ground !== null;
		if (ground) view.place(c, ground.origin, ground.quat, view.nearUnit, view.dist * 3);
	}

	dispose(): void {
		this.#environment.dispose();
		this.#catcher.geometry.dispose();
		(this.#catcher.material as ShadowMaterial).dispose();
		this.key.dispose();
	}
}

function lightRoom(): Scene {
	const room = new Scene();
	room.background = new Color(0.62, 0.63, 0.64);
	const panel = (w: number, h: number, x: number, y: number, z: number, level: number, tint = '#ffffff') => {
		const color = new Color(tint).multiplyScalar(level);
		const mesh = new Mesh(new BoxGeometry(w, h, 0.1), new MeshBasicMaterial({ color }));
		mesh.position.set(x, y, z);
		mesh.lookAt(0, 0, 0);
		room.add(mesh);
	};
	panel(9, 6, -5, 8, 4, 5.5, '#fffaf1');
	panel(3, 9, 9, 3, 2, 2.6, '#f2f6ff');
	panel(10, 3, 0, 5, -9, 2.2);
	panel(30, 30, 0, -8, 0, 0.75, '#f3efe6');
	panel(0.7, 9, -8, 2, -4, 0.05);
	panel(0.7, 9, 6, 2, 8, 0.05);
	return room;
}

/** A soft dark pool where an object meets the ground; works without shadow maps. */
export class Contact {
	readonly mesh: Mesh;
	readonly #material: ShaderMaterial;

	constructor(scene: Scene) {
		this.#material = new ShaderMaterial({
			transparent: true,
			depthWrite: false,
			uniforms: { uHalf: { value: new Vector3(1, 1, 1) }, uStrength: { value: 0.5 } },
			vertexShader: /* glsl */ `
				uniform vec3 uHalf;
				varying vec2 vP;
				void main() {
					vec2 size = uHalf.xy + uHalf.z * 3.0;
					vP = position.xz * 2.0 * size;
					gl_Position = projectionMatrix * modelViewMatrix * vec4(vP.x, 0.0, vP.y, 1.0);
				}`,
			fragmentShader: /* glsl */ `
				uniform vec3 uHalf;
				uniform float uStrength;
				varying vec2 vP;
				void main() {
					vec2 q = abs(vP) - uHalf.xy + uHalf.z * 0.35;
					float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
					float a = exp(-max(d, 0.0) / uHalf.z * 2.6) * (1.0 - smoothstep(1.6, 2.9, d / uHalf.z));
					gl_FragColor = vec4(0.045, 0.05, 0.06, a * uStrength);
				}`
		});
		this.mesh = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.#material);
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = -1;
		scene.add(this.mesh);
	}

	/** Footprint half sizes and the reach of the shadow, in metres. */
	set(halfX: number, halfZ: number, reach: number, strength: number): void {
		this.#material.uniforms.uHalf!.value.set(halfX, halfZ, reach);
		this.#material.uniforms.uStrength!.value = strength;
	}

	dispose(): void {
		this.mesh.removeFromParent();
		this.mesh.geometry.dispose();
		this.#material.dispose();
	}
}
