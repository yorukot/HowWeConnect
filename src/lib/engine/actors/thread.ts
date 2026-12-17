/**
 * The cable as a thin blue line, where it is too thin to be seen and the globe is too far below.
 *
 * Between the cable in front of the camera and its line on the globe (network.ts) lie seven powers of
 * ten. This line has the width, the colour and, from some ten kilometres up, the course of the line on
 * the globe, so that something is always there to follow: from the landing station over the deep place,
 * where the cable of subsea.ts lies, to California.
 *
 * Near the ground it keeps to the cable in the drawing, whose way to the deep place is shortened. Higher
 * up it moves over to the course on the map; the two are some hundred metres apart there.
 */
import {
	BufferAttribute,
	DynamicDrawUsage,
	InstancedBufferGeometry,
	InstancedInterleavedBuffer,
	InterleavedBufferAttribute,
	Mesh,
	type Scene,
	ShaderMaterial,
	Vector2,
	Vector3
} from 'three';
import { PACIFIC_LINE } from '../../ocean/pacific';
import { fromEarth, onWay, STATION, type Way } from '../../ocean/way';
import { EARTH_RADIUS } from '../../physics/facts';
import { lerp, smoothstep } from '../../world/math';
import { color } from '../palette';
import { RIBBON } from '../shaders/line';
import type { View } from '../view';

/** Half pixels as in network.ts for the one cable seen from near: 2.1 × 1.5. */
const WIDTH = 3.15;
/** Heights of the camera between which the line goes over to the course on the map, and where that takes over. */
const OVER = [3e3, 1.2e4] as const;
const GONE = [1.5e5, 3e5] as const;
/** Distances between which it begins: nearer than that, the cable itself can be seen. */
const BEGINS = [3, 10] as const;
/** Metres along the way by which the line has left the deep floor and runs on the course at sea level. */
const JOIN = 9e4;
/**
 * Seen from the beach it begins where the open ground ends and the sand closes over the cable, and it is
 * lost in the water between these depths, in metres.
 */
const COVERED = -33;
const LOST = [0.15, 1.7] as const;
/** The camera is on the beach below this height in metres. */
const ASHORE = 500;

/** Both courses of the line in Earth-centred metres, point by point: in the drawing, and on the map. */
export function threads(way: Way): { drawn: Vector3[]; map: Vector3[]; lost: number[]; covered: number } {
	const { drawn: deep } = way;
	const whole = PACIFIC_LINE.length * EARTH_RADIUS;
	const onMap = (metres: number, out: Vector3) =>
		PACIFIC_LINE.point(Math.max(0, metres) / whole, out).multiplyScalar(EARTH_RADIUS);
	const start = fromEarth(onMap(0, new Vector3())).x;
	const places: number[] = [];
	// Beside the shore even steps, around the deep place ever smaller ones: there the cable lies beside it.
	for (let x: number = STATION; x < 2400; x += x < 120 ? 8 : 24) places.push(x);
	for (let off = deep - 2400; off > 0.04; off /= 1.22) places.push(deep - off);
	places.push(deep);
	for (let off = 0.05; off < whole - deep; off *= 1.22) places.push(deep + off);
	const map: Vector3[] = [];
	const drawn = places.map((x) => {
		const far = onMap(x - start, new Vector3());
		map.push(far);
		if (x <= deep) return onWay(x, way.axis(x), way.across(x));
		const gone = smoothstep(0, 1, (x - deep) / (JOIN - deep));
		const floor = onWay(x, way.axis(Math.min(x, deep + 60)), way.across(Math.min(x, deep + 400)));
		return floor.lerp(far, gone);
	});
	const lost = places.map((x) => smoothstep(LOST[0], LOST[1], -way.bed(x)));
	return { drawn, map, lost, covered: places.findIndex((x) => x >= COVERED) };
}

export class Thread {
	readonly #mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #way: Way;
	#courses: ReturnType<typeof threads> | null = null;
	readonly #viewport = new Vector2(1, 1);

	/** @param scene the near one */
	constructor(scene: Scene, way: Way) {
		this.#way = way;
		const geometry = new InstancedBufferGeometry();
		geometry.setAttribute(
			'position',
			new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)
		);
		geometry.setIndex([0, 1, 2, 0, 2, 3]);
		const material = new ShaderMaterial({
			transparent: true,
			depthTest: false,
			depthWrite: false,
			uniforms: {
				uViewport: { value: this.#viewport },
				uColor: { value: color('data') },
				uWidth: { value: WIDTH },
				uOpacity: { value: 1 },
				uAshore: { value: 0 }
			},
			vertexShader: /* glsl */ `
				attribute vec3 aA, aB;
				attribute float aLostA, aLostB;
				uniform float uWidth;
				varying float vEdge, vFar, vLost;
				${RIBBON}
				void main() {
					vec4 a = projectionMatrix * viewMatrix * vec4(aA, 1.0);
					vec4 b = projectionMatrix * viewMatrix * vec4(aB, 1.0);
					vFar = length(mix(aA, aB, position.x));
					vLost = mix(aLostA, aLostB, position.x);
					gl_Position = ribbon(a, b, position.x, position.y, uWidth, vEdge);
				}`,
			fragmentShader: /* glsl */ `
				uniform vec3 uColor;
				uniform float uWidth, uOpacity, uAshore;
				varying float vEdge, vFar, vLost;
				${RIBBON.slice(RIBBON.indexOf('float coverage'))}
				void main() {
					// Towards the horizon it gets lost, as everything does in the air.
					float far = 1.0 - smoothstep(5.0, 30.0, vFar);
					gl_FragColor = vec4(uColor, coverage(vEdge, uWidth) * far * (1.0 - uAshore * vLost) * uOpacity);
					#include <colorspace_fragment>
				}`
		});
		this.#mesh = new Mesh(geometry, material);
		this.#mesh.frustumCulled = false;
		this.#mesh.renderOrder = 30;
		this.#mesh.visible = false;
		scene.add(this.#mesh);
	}

	/** Worked out when it is first seen, because the forms of the ground come after the sea. */
	#prepare(): ReturnType<typeof threads> {
		if (this.#courses) return this.#courses;
		const courses = threads(this.#way);
		const count = courses.drawn.length;
		const points = new InstancedInterleavedBuffer(new Float32Array(count * 3), 3);
		points.setUsage(DynamicDrawUsage);
		// Each piece ends where the next one begins: one list of points, read twice.
		const { geometry } = this.#mesh;
		geometry.setAttribute('aA', new InterleavedBufferAttribute(points, 3, 0));
		geometry.setAttribute('aB', new InterleavedBufferAttribute(points, 3, 3));
		const lost = new InstancedInterleavedBuffer(new Float32Array(courses.lost), 1);
		geometry.setAttribute('aLostA', new InterleavedBufferAttribute(lost, 1, 0));
		geometry.setAttribute('aLostB', new InterleavedBufferAttribute(lost, 1, 1));
		geometry.instanceCount = count - 1;
		this.#points = points;
		return (this.#courses = courses);
	}
	#points: InstancedInterleavedBuffer | null = null;

	/** @param opacity how much of it the story wants; where the globe has its own line, this one goes by itself */
	update(view: View, opacity: number): void {
		const begun = smoothstep(Math.log(BEGINS[0]), Math.log(BEGINS[1]), Math.log(view.dist));
		const shown = opacity * begun * (1 - smoothstep(GONE[0], GONE[1], view.altitude));
		this.#mesh.visible = shown > 0.004;
		if (!this.#mesh.visible) return;
		const { uniforms } = this.#mesh.material;
		uniforms.uOpacity!.value = shown;
		uniforms.uWidth!.value = WIDTH * view.dpr;
		this.#viewport.set(view.width * view.dpr, view.height * view.dpr);
		const over = smoothstep(Math.log(OVER[0]), Math.log(OVER[1]), Math.log(view.altitude));
		const { drawn, map, covered } = this.#prepare();
		// Below the sea the height of the camera is as good as none.
		const ashore = view.altitude < ASHORE && view.altitude > 1;
		const first = ashore ? covered : 0;
		uniforms.uAshore!.value = ashore ? 1 : 0;
		const at = this.#points!.array;
		const { x, y, z } = view.position;
		for (let i = 0; i < drawn.length; i++) {
			const [a, b] = [drawn[Math.max(i, first)]!, map[i]!];
			at[i * 3] = (lerp(a.x, b.x, over) - x) / view.nearUnit;
			at[i * 3 + 1] = (lerp(a.y, b.y, over) - y) / view.nearUnit;
			at[i * 3 + 2] = (lerp(a.z, b.z, over) - z) / view.nearUnit;
		}
		this.#points!.needsUpdate = true;
	}

	dispose(): void {
		this.#mesh.removeFromParent();
		this.#mesh.geometry.dispose();
		this.#mesh.material.dispose();
	}
}
