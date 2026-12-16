/**
 * "A network of networks" on its table (`travel/interconnect.ts`): discs with a rim for the
 * networks, strong lines between them, and the room of the exchange point in the middle.
 *
 * It is a model among the models: matte, lit like the neighbourhood, with soft shadows. All
 * discs are one mesh, all strong lines another; how far each has come up, grown or closed up
 * is a number for the shader, so nothing is built while anything moves. Two more meshes lie
 * on the globe behind it: a sheet of paper over the map, and the outline of Taiwan on it.
 */
import {
	BufferAttribute,
	BufferGeometry,
	Color,
	GreaterDepth,
	Group,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	LessEqualDepth,
	Mesh,
	MeshDepthMaterial,
	MeshStandardMaterial,
	RGBADepthPacking,
	type Scene,
	ShaderMaterial,
	type Texture,
	Vector2,
	Vector3,
	Vector4
} from 'three';
import {
	CABLE,
	CITY_LINES,
	CITY_MARKS,
	DROP,
	FAR,
	gateOf,
	HUBS,
	type Interconnect,
	type Island,
	islandFocus,
	ISLANDS,
	islandShown,
	joinGrown,
	JOINS,
	KM,
	LIFT,
	OTHERS,
	ROOM_BEFORE,
	ROOM_SIZE,
	TABLE,
	TABLE_BEARING,
	way,
	WAYS
} from '../../travel/interconnect';
import { QUARTER } from '../../travel/place';
import { geoToLocal } from '../../travel/topology';
import { sightline } from '../../world/layout';
import { clamp, lerp, saturate, smoothstep } from '../../world/math';
import type { Model } from '../models';
import { color } from '../palette';
import { PAPER, paperUniforms, setPaper } from '../shaders/paper';
import { RIBBON } from '../shaders/line';
import { flatGray, loadMap } from '../textures';
import type { View } from '../view';
import { DISSOLVE } from './cutaway';

/** Axes of the key light for `Studio.update`: upper left of the visitor. */
export const TABLE_LIGHT = (() => {
	const s = sightline(TABLE_BEARING);
	const dir = (d: { east: number; north: number }) =>
		new Vector3().addScaledVector(QUARTER.east, d.east).addScaledVector(QUARTER.north, d.north);
	return { right: dir(s.right), up: QUARTER.up, toward: dir(s.away).negate() };
})();

/** Box of the map of Taiwan: west, south, east, north (scripts/data/build_travel_maps.py). */
const TAIWAN = [119.2, 21.7, 122.3, 25.5] as const;

/** Half the width in pixels that a strong line has at least, on a large window. */
const STRONG = 2.1;
/** Length of a signal with its tail in pixels, as everywhere else. */
const PULSE = 150;
/** Corners round a disc, near and far. */
const ROUND = [72, 28] as const;
const SIDES = 7;
const SIGNALS = 4;
/** Share of the time of all that one of the further networks needs to appear. */
const SPAN = 0.3;

const SHOWN = /* glsl */ `
uniform float uShown[${ISLANDS.length}], uFocus[${ISLANDS.length}], uOthers;
/** \`own\`: middle x and z of a network, its number or −1, and when it comes. */
float shownOf(vec4 own) {
	if (own.z > -0.5) return uShown[int(own.z + 0.5)];
	return smoothstep(0.0, ${SPAN.toFixed(2)}, uOthers * ${(1 + SPAN).toFixed(2)} - own.w);
}
float focusOf(vec4 own) { return own.z > -0.5 ? uFocus[int(own.z + 0.5)] : 1.0; }
/** Small and low at first; the first network comes all the way up from the land. */
vec3 risen(vec3 p, vec4 own, float s) {
	float k = mix(0.5, 1.0, s), drop = abs(own.z) < 0.5 ? ${DROP.toFixed(1)} : 10.0;
	return vec3(mix(own.x, p.x, k), p.y * k - drop * (1.0 - s), mix(own.y, p.z, k));
}
`;

export class NetworkTable {
	readonly group = new Group();
	readonly #near: Scene;
	readonly #discs: Mesh<BufferGeometry, MeshStandardMaterial>;
	readonly #shade: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #inner: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #spots: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #joins: Mesh<BufferGeometry, MeshStandardMaterial>;
	readonly #far: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #pulses: Mesh<InstancedBufferGeometry, ShaderMaterial>[];
	readonly #veil: Mesh<BufferGeometry, ShaderMaterial>;
	readonly #outline: Mesh<BufferGeometry, ShaderMaterial>;
	readonly #blank = flatGray(0);
	#coast: Texture | null = null;
	#room: Mesh<BufferGeometry, MeshStandardMaterial> | null = null;
	#disposed = false;
	readonly #uniforms = {
		...paperUniforms(),
		uViewport: { value: new Vector2(1, 1) },
		uDpr: { value: 1 },
		/** Kilometres in one pixel at the middle of the picture. */
		uPixel: { value: 1 },
		uShown: { value: ISLANDS.map(() => 0) },
		uFocus: { value: ISLANDS.map(() => 1) },
		uOthers: { value: 0 },
		uLifted: { value: 0 },
		uGrown: { value: JOINS.map(() => 0) },
		uMerged: { value: 0 },
		/** Radius of a strong line in kilometres. */
		uThick: { value: 1 },
		uSmall: { value: 1 },
		uRoom: { value: 0 },
		uQuiet: { value: 0 },
		uBlue: { value: color('data') },
		uPulse: { value: Array.from({ length: SIGNALS }, () => new Vector4(-1, 0, 0, 1)) },
		uPulseInk: { value: Array.from({ length: SIGNALS }, () => color('data')) },
		uDash: { value: 1 },
		/** 1 in the close view of the switch. */
		uNear: { value: 0 },
		uLand: { value: new Color('#e9e7de') },
		uCoastInk: { value: color('coast') },
		uCoast: { value: this.#blank as Texture }
	};

	/** @param near the layer of the models, whose light must be there already; @param far that of the globe */
	constructor(near: Scene, far: Scene) {
		this.#near = near;
		this.group.visible = false;
		this.#uniforms.uRim.value.set(1e8, 2e8);
		near.add(this.group);

		this.#shade = this.#add(new Mesh(shadeGeometry(), this.#shadeMaterial()), -2);
		this.#discs = this.#add(new Mesh(discGeometry(), this.#matte('discs', DISC_VERTEX)), 0);
		this.#joins = this.#add(new Mesh(joinGeometry(), this.#matte('joins', JOIN_VERTEX)), 0);
		for (const [mesh, vertex] of [
			[this.#discs, DISC_VERTEX],
			[this.#joins, JOIN_VERTEX]
		] as const) {
			mesh.castShadow = mesh.receiveShadow = true;
			mesh.customDepthMaterial = this.#depth(vertex);
		}
		this.#inner = this.#add(new Mesh(innerGeometry(), this.#innerMaterial()), 1);
		this.#far = this.#add(new Mesh(farGeometry(), this.#farMaterial()), 1.5);
		this.#spots = this.#add(new Mesh(spotGeometry(), this.#spotMaterial()), 2);
		const pulse = pulseGeometry();
		this.#pulses = [true, false].map((hidden) =>
			this.#add(new Mesh(pulse, this.#pulseMaterial(hidden)), hidden ? 5 : 6)
		);

		this.#veil = new Mesh(veilGeometry(), this.#veilMaterial());
		this.#outline = new Mesh(sheetGeometry(), this.#outlineMaterial());
		for (const [mesh, order] of [
			[this.#veil, 3.6],
			[this.#outline, 3.7]
		] as const) {
			mesh.renderOrder = order;
			mesh.frustumCulled = false;
			mesh.visible = false;
			far.add(mesh);
		}
	}

	#add<T extends Mesh>(mesh: T, order: number): T {
		mesh.frustumCulled = false;
		mesh.renderOrder = order;
		this.group.add(mesh);
		return mesh;
	}

	/** The outline of the island. Safe to call more than once. */
	async load(maxTexture: number): Promise<void> {
		if (this.#coast) return;
		const texture = await loadMap('../maps/taiwan-coast', Math.min(maxTexture, 2048), { anisotropy: 8 });
		if (this.#disposed || this.#coast) return texture.dispose();
		this.#coast = this.#uniforms.uCoast.value = texture;
	}

	/** The room of the exchange point, when its model has arrived. */
	furnish(model: Model): void {
		const part = model.get('exchange-room')?.[0];
		if (!part || this.#room) return;
		const source = part.material as MeshStandardMaterial;
		const material = this.#matte('room', ROOM_VERTEX, source.clone());
		const room = this.#add(new Mesh(part.geometry, material), 0);
		room.castShadow = room.receiveShadow = true;
		room.customDepthMaterial = this.#depth(ROOM_VERTEX);
		this.#room = room;
	}

	// ── Materials ──

	/** Matte, dissolving, and fading into the paper; `vertex` says where a point is and how solid it is there. */
	#matte(
		key: string,
		vertex: Vertex,
		material = new MeshStandardMaterial({ roughness: 0.82 })
	): MeshStandardMaterial {
		material.vertexColors = true;
		material.envMap = this.#near.environment;
		material.envMapIntensity = 0.82;
		material.envMapRotation.setFromQuaternion(TABLE.quat);
		material.onBeforeCompile = (shader) => {
			Object.assign(shader.uniforms, this.#uniforms);
			shader.vertexShader = shader.vertexShader
				.replace('#include <common>', `#include <common>\nvarying float vSolid, vPale;\n${vertex.head}`)
				.replace('#include <beginnormal_vertex>', `${vertex.body}\nvec3 objectNormal = turned;`)
				.replace('#include <begin_vertex>', 'vec3 transformed = moved;');
			shader.fragmentShader = shader.fragmentShader
				.replace(
					'#include <common>',
					`#include <common>\nvarying float vSolid, vPale;\nvec3 vPlace = vec3(0.0);\n${PAPER}\n${DISSOLVE}`
				)
				.replace('#include <clipping_planes_fragment>', 'if (dissolved(vSolid)) discard;')
				.replace(
					'#include <dithering_fragment>',
					/* glsl */ `#include <dithering_fragment>
					gl_FragColor.rgb = mix(gl_FragColor.rgb, sRGBTransferOETF(vec4(uPaper, 1.0)).rgb,
						1.0 - vPale * (1.0 - behindText()));`
				);
		};
		material.customProgramCacheKey = () => `table-${key}`;
		return material;
	}

	#depth(vertex: Vertex): MeshDepthMaterial {
		const material = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
		material.onBeforeCompile = (shader) => {
			Object.assign(shader.uniforms, this.#uniforms);
			shader.vertexShader = shader.vertexShader
				.replace('#include <common>', `#include <common>\nvarying float vSolid, vPale;\n${vertex.head}`)
				.replace('#include <begin_vertex>', `${vertex.body}\nvec3 transformed = moved;`);
			shader.fragmentShader = shader.fragmentShader
				.replace('#include <common>', `#include <common>\nvarying float vSolid, vPale;\n${DISSOLVE}`)
				.replace('#include <clipping_planes_fragment>', 'if (dissolved(vSolid)) discard;');
		};
		material.customProgramCacheKey = () => `table-depth-${vertex.key}`;
		return material;
	}

	#flat(vertexShader: string, fragmentShader: string, more: Partial<ShaderMaterial> = {}): ShaderMaterial {
		const material = new ShaderMaterial({
			transparent: true,
			depthWrite: false,
			uniforms: this.#uniforms,
			vertexShader,
			fragmentShader
		});
		return Object.assign(material, more);
	}

	/** A soft shade some way below each disc, which makes it float. */
	#shadeMaterial(): ShaderMaterial {
		return this.#flat(
			/* glsl */ `
			attribute vec4 aOwn;
			attribute float aRadius;
			varying vec2 vP;
			varying float vInk;
			${SHOWN}
			void main() {
				float s = shownOf(aOwn);
				vP = position.xz;
				vInk = s * s * focusOf(aOwn);
				vec3 p = vec3(aOwn.x, -2.6, aOwn.y) + vec3(position.x, 0.0, position.z) * aRadius * 1.5 + vec3(1.6, -5.0, 2.4);
				gl_Position = projectionMatrix * modelViewMatrix * vec4(risen(p, aOwn, s), 1.0);
			}`,
			/* glsl */ `
			varying vec2 vP;
			varying float vInk;
			vec3 vPlace = vec3(0.0);
			${PAPER}
			void main() {
				float a = 1.0 - smoothstep(0.42, 1.0, length(vP));
				gl_FragColor = vec4(0.17, 0.16, 0.14, a * a * 0.17 * vInk * (1.0 - behindText()));
			}`
		);
	}

	/** The pale lines inside the networks. Those of the first one come from the land. */
	#innerMaterial(): ShaderMaterial {
		return this.#flat(
			/* glsl */ `
			attribute vec3 aA, aB, aLandA, aLandB, aInk;
			attribute vec4 aOwn;
			attribute vec3 aLook;           // half width, strength, 1 for the lines of the city
			uniform float uDpr, uLifted;
			varying float vEdge, vHalf, vInk;
			varying vec3 vColour;
			${SHOWN}
			${RIBBON}
			void main() {
				float s = shownOf(aOwn);
				vec3 a = aLook.z > 0.5 ? mix(aLandA, aA, uLifted) : risen(aA, aOwn, s);
				vec3 b = aLook.z > 0.5 ? mix(aLandB, aB, uLifted) : risen(aB, aOwn, s);
				vHalf = aLook.x * uDpr;
				vInk = aLook.y * (aLook.z > 0.5 ? 1.0 : smoothstep(0.3, 0.8, s)) * focusOf(aOwn);
				vColour = aInk;
				gl_Position = ribbon(projectionMatrix * modelViewMatrix * vec4(a, 1.0),
					projectionMatrix * modelViewMatrix * vec4(b, 1.0), position.x, position.y, vHalf, vEdge);
			}`,
			/* glsl */ `
			varying float vEdge, vHalf, vInk;
			varying vec3 vColour;
			vec3 vPlace = vec3(0.0);
			${PAPER}
			void main() {
				float a = clamp(vHalf + 0.5 - abs(vEdge), 0.0, 1.0) * min(vHalf * 2.0, 1.0) * vInk;
				a *= (1.0 - behindText()) * smoothstep(0.0, 0.3, uPresence);
				if (a < 0.004) discard;
				gl_FragColor = vec4(vColour, a);
				#include <colorspace_fragment>
			}`
		);
	}

	/** Lines between the networks of the last picture. */
	#farMaterial(): ShaderMaterial {
		return this.#flat(
			/* glsl */ `
			attribute vec3 aA, aB, aInk;
			attribute vec4 aLook;           // share at both ends, when it comes, half width
			uniform float uDpr, uOthers, uSmall;
			varying float vEdge, vHalf, vRun, vGrown;
			varying vec3 vColour;
			${RIBBON}
			void main() {
				vGrown = smoothstep(0.0, ${SPAN.toFixed(2)}, uOthers * ${(1 + SPAN).toFixed(2)} - aLook.z);
				vRun = mix(aLook.x, aLook.y, position.x);
				vHalf = aLook.w * uDpr * uSmall;
				vColour = aInk;
				gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
				if (vGrown > 0.004)
					gl_Position = ribbon(projectionMatrix * modelViewMatrix * vec4(aA, 1.0),
						projectionMatrix * modelViewMatrix * vec4(aB, 1.0), position.x, position.y, vHalf, vEdge);
			}`,
			/* glsl */ `
			varying float vEdge, vHalf, vRun, vGrown;
			varying vec3 vColour;
			vec3 vPlace = vec3(0.0);
			${PAPER}
			void main() {
				float a = clamp(vHalf + 0.5 - abs(vEdge), 0.0, 1.0) * step(1.0 - vGrown, abs(2.0 * vRun - 1.0) + 0.002);
				a *= 1.0 - behindText();
				if (a < 0.004) discard;
				gl_FragColor = vec4(vColour, a * 0.9);
				#include <colorspace_fragment>
			}`
		);
	}

	/** Marks inside the networks, always facing the visitor. */
	#spotMaterial(): ShaderMaterial {
		return this.#flat(
			/* glsl */ `
			attribute vec3 aAt, aLand, aInk;
			attribute vec4 aOwn;
			attribute vec2 aLook;           // size, 1 for the marks of the city
			uniform float uDpr, uLifted, uPixel;
			uniform vec2 uViewport;
			varying vec2 vAt;
			varying vec3 vColour;
			varying float vInk, vSize;
			flat varying float vKind;
			${SHOWN}
			void main() {
				float s = shownOf(aOwn);
				bool city = aLook.y > 0.5;
				vec3 p = city ? mix(aLand, aAt, uLifted) : risen(aAt, aOwn, s);
				float near = clamp(0.2 / uPixel, 0.55, 1.25);
				vKind = aLook.x;
				vSize = (vKind > 3.5 ? 4.6 : vKind > 2.5 ? 3.9 : vKind > 1.5 ? 3.7 : 2.5) * uDpr * near;
				if (city) vSize = mix(2.3 * uDpr, 2.0 * uDpr * near, uLifted);
				vInk = (city ? 1.0 : smoothstep(0.4, 0.9, s)) * focusOf(aOwn);
				vColour = aInk;
				gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
				gl_Position.z -= gl_Position.w * 2e-4;
				vAt = vec2(position.x * 2.0 - 1.0, position.y) * (vSize + 3.0 * uDpr);
				gl_Position.xy += vAt * 2.0 / uViewport * gl_Position.w;
			}`,
			/* glsl */ `
			varying vec2 vAt;
			varying vec3 vColour;
			varying float vInk, vSize;
			flat varying float vKind;
			uniform float uDpr;
			vec3 vPlace = vec3(0.0);
			${PAPER}
			void main() {
				float d = vKind > 2.5 && vKind < 3.5 ? max(abs(vAt.x), abs(vAt.y)) * 1.12 : length(vAt);
				float casing = clamp(vSize + 1.5 * uDpr + 0.5 - d, 0.0, 1.0), body = clamp(vSize + 0.5 - d, 0.0, 1.0);
				float a = casing * vInk * (1.0 - behindText()) * smoothstep(0.0, 0.3, uPresence);
				if (a < 0.004) discard;
				gl_FragColor = vec4(mix(uPaper, vColour, body), a);
				#include <colorspace_fragment>
			}`
		);
	}

	/** Signals, as on the cables of the neighbourhood; where something hides them they shine through. */
	#pulseMaterial(hidden: boolean): ShaderMaterial {
		return this.#flat(
			/* glsl */ `
			attribute vec3 aA, aB, aRun;    // kilometres at both ends, and the way
			uniform float uThick, uDpr, uPixel;
			uniform vec4 uPulse[${SIGNALS}];
			varying float vEdge, vRun, vHalf;
			flat varying float vWay;
			${RIBBON}
			void main() {
				vWay = aRun.z;
				bool used = false;
				for (int i = 0; i < ${SIGNALS}; i++)
					used = used || (uPulse[i].z > 0.004 && abs(uPulse[i].x - aRun.z) < 0.5 &&
						aRun.y > uPulse[i].y - uPulse[i].w && aRun.x < uPulse[i].y + uPulse[i].w);
				gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
				if (!used) return;
				// On the side of the line that faces the visitor, and a little closer still.
				vec3 eye = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
				vec3 a = aA + normalize(eye - aA) * uThick * 1.7, b = aB + normalize(eye - aB) * uThick * 1.7;
				vRun = mix(aRun.x, aRun.y, position.x);
				vHalf = max(uThick / uPixel * 1.15, 2.7) * uDpr;
				gl_Position = ribbon(projectionMatrix * modelViewMatrix * vec4(a, 1.0),
					projectionMatrix * modelViewMatrix * vec4(b, 1.0), position.x, position.y, vHalf * 2.6 + 2.0 * uDpr, vEdge);
			}`,
			/* glsl */ `
			varying float vEdge, vRun, vHalf;
			flat varying float vWay;
			uniform vec4 uPulse[${SIGNALS}];
			uniform vec3 uPulseInk[${SIGNALS}];
			uniform float uDpr, uDash, uNear;
			vec3 vPlace = vec3(0.0);
			${PAPER}
			void main() {
				vec2 lit = vec2(0.0);
				vec3 ink = uPulseInk[0];
				for (int i = 0; i < ${SIGNALS}; i++) {
					vec4 p = uPulse[i];
					if (abs(p.x - vWay) > 0.5 || p.z < 0.004) continue;
					float x = p.y - vRun, head = p.w * 0.07;
					float rise = smoothstep(-head, 0.0, x), fade = clamp(1.0 - x / p.w, 0.0, 1.0);
					float core = (x - head * 0.9) / (p.w * 0.12);
					vec2 now = vec2(rise * fade * sqrt(fade), rise * exp(-core * core)) * p.z;
					if (now.x > lit.x) ink = uPulseInk[i];
					lit = max(lit, now);
				}
				float wide = vHalf * mix(0.5, 1.0, lit.x) + lit.y * 0.5 * uDpr;
				float body = clamp(wide + 0.5 - abs(vEdge), 0.0, 1.0) * smoothstep(0.0, 0.35, lit.x);
				float glow = 0.34 * lit.y * pow(max(1.0 - abs(vEdge) / (vHalf * 2.5 + 1.5 * uDpr), 0.0), 2.0);
				float alpha = max(body, glow) * (1.0 - behindText());
				#if HIDDEN
					float f = abs(fract(vRun / uDash) - 0.5);
					alpha *= 0.95 * smoothstep(0.12, 0.2, f);
					ink = mix(ink, vec3(0.62, 0.75, 1.0), 0.7);
				#endif
				if (alpha < 0.004) discard;
				// Pale in the middle, or it would not be seen on a cable of its own colour.
				float middle = max(lit.y * mix(0.6, 1.0, uNear), lit.x * 0.55 * uNear) * (1.0 - smoothstep(wide * 0.3, wide * 0.7, abs(vEdge)));
				gl_FragColor = vec4(mix(ink, vec3(0.86, 0.91, 1.0), middle * 0.9), alpha);
				#include <colorspace_fragment>
			}`,
			{ depthFunc: hidden ? GreaterDepth : LessEqualDepth, defines: { HIDDEN: hidden ? 1 : 0 } }
		);
	}

	/** Paper over the whole map. */
	#veilMaterial(): ShaderMaterial {
		return this.#flat(
			'void main() { gl_Position = vec4(position.xy, 0.5, 1.0); }',
			/* glsl */ `
			uniform vec3 uPaper;
			uniform float uQuiet;
			void main() {
				gl_FragColor = vec4(uPaper, uQuiet);
				#include <colorspace_fragment>
			}`,
			{ depthTest: false }
		);
	}

	/** The island without its mountains: one tint and a thin line. */
	#outlineMaterial(): ShaderMaterial {
		return this.#flat(
			/* glsl */ `
			varying vec2 vUv;
			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
			}`,
			/* glsl */ `
			varying vec2 vUv;
			uniform sampler2D uCoast;
			uniform vec3 uLand, uCoastInk;
			uniform float uQuiet, uDpr;
			vec3 vPlace = vec3(0.0);
			${PAPER}
			/** Behind the sentences it is always pale, whatever stands in front of it. */
			float column() {
				vec2 at = gl_FragCoord.xy / uWindow;
				return 1.0 - smoothstep(uMargin.y, uMargin.z, uMargin.x > 0.5 ? 1.0 - at.y : at.x);
			}
			void main() {
				float c = texture2D(uCoast, vUv).r - 0.5;
				float perPixel = max(length(vec2(dFdx(c), dFdy(c))), 1e-5);
				float land = clamp(c / perPixel + 0.5, 0.0, 1.0);
				float shore = 1.0 - smoothstep(0.3 * uDpr, 1.0 * uDpr, abs(c) / perPixel);
				vec2 edge = min(vUv, 1.0 - vUv);
				// Of the mainland only a corner is on this map.
				float here = smoothstep(0.0, 0.03, min(edge.x, edge.y)) *
					(1.0 - smoothstep(0.7, 0.74, vUv.y) * (1.0 - smoothstep(0.26, 0.3, vUv.x)));
				float a = max(land * 0.85, shore * 0.5) * here * uQuiet * (1.0 - 0.85 * column());
				if (a < 0.004) discard;
				gl_FragColor = vec4(mix(uLand, uCoastInk, shore * 0.55), a);
				#include <colorspace_fragment>
			}`,
			{ depthTest: false }
		);
	}

	// ── Every frame ──

	get shown(): boolean {
		return this.group.visible;
	}

	update(view: View, state: Interconnect): void {
		const on = state.presence > 0.002;
		this.group.visible = on;
		this.#veil.visible = on && state.quiet > 0.002;
		this.#outline.visible = this.#veil.visible && this.#coast !== null;
		if (!on) return;
		const u = this.#uniforms;
		view.place(this.group, TABLE.origin, TABLE.quat, view.nearUnit, KM);
		if (this.#outline.visible) view.place(this.#outline, QUARTER.origin, QUARTER.quat, view.farUnit);
		setPaper(u, view, state.presence, state.margin);
		u.uViewport.value.set(view.width * view.dpr, view.height * view.dpr);
		u.uDpr.value = view.dpr;
		const pixel = view.metresPerPixel() / KM;
		u.uPixel.value = pixel;
		const small = clamp(Math.min(view.width, view.height) / 800, 0.72, 1);
		u.uSmall.value = small;
		u.uThick.value = Math.max(CABLE, STRONG * small * pixel);
		ISLANDS.forEach((_, i) => {
			u.uShown.value[i] = islandShown(i, state);
			u.uFocus.value[i] = islandFocus(i, state);
		});
		u.uOthers.value = state.others;
		u.uLifted.value = state.lifted;
		JOINS.forEach((j, i) => (u.uGrown.value[i] = joinGrown(j, state)));
		u.uMerged.value = state.merged;
		u.uQuiet.value = state.quiet * saturate(state.presence * 2);
		u.uRoom.value = state.room;
		u.uDash.value = 11 * pixel;
		this.#joins.visible = u.uGrown.value.some((g) => g > 0.002);
		this.#far.visible = state.others > 0.002;
		if (this.#room) this.#room.visible = state.room > 0.002;
		this.#run(view, state, pixel);
	}

	#run(view: View, state: Interconnect, pixel: number): void {
		const u = this.#uniforms;
		// Longer in the close view, so that it is seen at both ports at once.
		const near = (u.uNear.value = smoothstep(1, 3, CABLE / (STRONG * u.uSmall.value * pixel)));
		const tail = PULSE * (1 + near) * clamp(Math.min(view.width, view.height) / 800, 0.5, 1.1) * pixel;
		let any = false;
		state.signals.forEach((s, i) => {
			const p = u.uPulse.value[i]!;
			const k = s.on ? WAYS.indexOf(s.on) : -1;
			if (k < 0 || s.glow < 0.004) return void p.set(-1, 0, 0, 1);
			any = true;
			const path = way(s.on as (typeof WAYS)[number]);
			p.set(k, s.at * path.length, s.glow, clamp(tail, 0.5, 26));
			const from = ISLANDS.find((o) => s.on.startsWith(o.id))!;
			u.uPulseInk.value[i]!.set(from.colour);
		});
		for (const mesh of this.#pulses) mesh.visible = any;
	}

	dispose(): void {
		this.#disposed = true;
		this.group.removeFromParent();
		const own = [this.#shade, this.#discs, this.#joins, this.#inner, this.#far, this.#spots, ...this.#pulses];
		for (const mesh of [...own, this.#veil, this.#outline]) {
			mesh.removeFromParent();
			mesh.geometry.dispose();
			mesh.material.dispose();
			mesh.customDepthMaterial?.dispose();
		}
		// Its geometry belongs to the model.
		this.#room?.material.dispose();
		this.#room?.customDepthMaterial?.dispose();
		this.#coast?.dispose();
		this.#blank.dispose();
	}
}

// ── Where points are ────────────────────────────────────────────────────────

/** A piece of shader that sets `moved`, `turned`, `vSolid` and `vPale` from the attributes. */
interface Vertex {
	key: string;
	head: string;
	body: string;
}

const DISC_VERTEX: Vertex = {
	key: 'discs',
	head: `attribute vec4 aOwn;\n${SHOWN}`,
	body: /* glsl */ `
		float shown = shownOf(aOwn);
		vec3 moved = risen(position, aOwn, shown);
		vec3 turned = normal;
		vSolid = smoothstep(0.02, 0.5, shown);
		vPale = focusOf(aOwn);`
};

const JOIN_VERTEX: Vertex = {
	key: 'joins',
	head: /* glsl */ `
		attribute vec3 aShared, aSharedNormal;
		attribute vec3 aRun;            // share of the way, number of the line, when it comes
		uniform float uGrown[${JOINS.length}], uMerged, uThick, uPixel;`,
	body: /* glsl */ `
		float close = smoothstep(0.0, 1.0, uMerged * 1.4 - 0.4 * aRun.z);
		vec3 turned = normalize(mix(normal, aSharedNormal, close));
		// Nothing is left of a line where it has not grown yet.
		float grown = uGrown[int(aRun.y + 0.5)];
		float there = smoothstep(0.0, 0.03, abs(2.0 * aRun.x - 1.0) - (1.0 - grown * 1.04));
		vec3 moved = mix(position, aShared, close) + turned * uThick * there;
		vSolid = step(0.02, there);
		vPale = 1.0;`
};

const ROOM_VERTEX: Vertex = {
	key: 'room',
	head: 'uniform float uRoom;',
	body: /* glsl */ `
		float rising = smoothstep(0.0, 1.0, uRoom);
		vec3 moved = position * ${ROOM_SIZE.toFixed(2)} * mix(0.7, 1.0, rising) + vec3(0.0, -9.0 * (1.0 - rising), ${ROOM_BEFORE.toFixed(1)});
		vec3 turned = normal;
		vSolid = smoothstep(0.0, 0.6, uRoom);
		vPale = 1.0;`
};

// ── Shapes ──────────────────────────────────────────────────────────────────

const linear = (hex: string) => new Color(hex).toArray() as number[];
const owned = (i: Island): number[] => [i.x, i.z, i.net, i.late];

/** Collects triangles with the attributes of the discs. */
class Solid {
	readonly position: number[] = [];
	readonly normal: number[] = [];
	readonly colour: number[] = [];
	readonly own: number[] = [];
	readonly index: number[] = [];

	point(p: readonly number[], n: readonly number[], c: readonly number[], own: readonly number[]): number {
		this.position.push(...p);
		this.normal.push(...n);
		this.colour.push(...c);
		this.own.push(...own);
		return this.position.length / 3 - 1;
	}

	/** Turns (radius, height) pairs, from the top down, about the upright axis through (x, z). */
	turn(
		x: number,
		z: number,
		rings: readonly [number, number, number, number, number[]][],
		sides: number,
		own: number[]
	): void {
		const first = this.position.length / 3;
		for (const [r, y, nr, ny, c] of rings)
			for (let k = 0; k < sides; k++) {
				const a = (2 * Math.PI * k) / sides;
				const [s, t] = [Math.sin(a), Math.cos(a)];
				this.point([x + r * s, y, z + r * t], [nr * s, ny, nr * t], c, own);
			}
		for (let i = 0; i + 1 < rings.length; i++)
			for (let k = 0; k < sides; k++) {
				const [a, b] = [first + i * sides + k, first + i * sides + ((k + 1) % sides)];
				this.index.push(a, a + sides, b, b, a + sides, b + sides);
			}
	}

	box(lo: readonly number[], hi: readonly number[], c: number[], own: number[]): void {
		for (const [axis, side] of [
			[0, 0],
			[0, 1],
			[1, 1],
			[2, 0],
			[2, 1]
		] as const) {
			const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
			const n = [0, 0, 0];
			n[axis] = side ? 1 : -1;
			const corner = (a: number, b: number) => {
				const p = [0, 0, 0];
				p[axis] = (side ? hi : lo)[axis]!;
				p[u] = (a ? hi : lo)[u]!;
				p[v] = (b ? hi : lo)[v]!;
				return this.point(p, n, c, own);
			};
			const [a, b, d, e] = [corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)];
			this.index.push(...(side ? [a, b, d, a, d, e] : [a, d, b, a, e, d]));
		}
	}

	geometry(): BufferGeometry {
		const g = new BufferGeometry();
		const set = (name: string, data: number[], size: number) =>
			g.setAttribute(name, new BufferAttribute(new Float32Array(data), size));
		set('position', this.position, 3);
		set('normal', this.normal, 3);
		set('color', this.colour, 3);
		set('aOwn', this.own, 4);
		g.setIndex(this.index);
		return g;
	}
}

const PLATE = linear('#f7f6f1');
const faded = (hex: string) => new Color(hex).lerp(new Color('#dcdad2'), 0.42).toArray() as number[];
const tinted = (c: readonly number[], k: number) => c.map((v, i) => lerp(PLATE[i]!, v, k));

function discGeometry(): BufferGeometry {
	const solid = new Solid();
	for (const i of [...ISLANDS, ...OTHERS]) {
		const near = i.net >= 0;
		// Those that join at the end stay in the background.
		const c = near ? linear(i.colour) : faded(i.colour);
		const top = tinted(linear(i.colour), 0.045);
		const [r, band, bevel, thick] = [i.radius, near ? 0.62 : 0.8, near ? 0.28 : 0.3, near ? 2.2 : 1.8];
		const slope = Math.SQRT1_2;
		solid.turn(
			i.x,
			i.z,
			[
				[0.001, 0, 0, 1, top],
				[r - band - bevel, 0, 0, 1, top],
				[r - band - bevel, 0, 0, 1, c],
				[r - bevel, 0, 0.2, 0.98, c],
				[r, -bevel, slope, slope, c],
				[r, -thick, 1, 0, c],
				[r - bevel, -thick - bevel, slope, -slope, c]
			],
			near ? ROUND[0] : ROUND[1],
			owned(i)
		);
	}
	// The other exchange points: the same room, as small as it is far away.
	const [floor, wall, rack, front] = ['#e6e3da', '#f5f4ef', '#eeede7', '#5c6166'].map(linear) as number[][];
	for (const [x, z] of HUBS) {
		const own = [x, z, -1, saturate((Math.hypot(x, z) - 85) / 260)];
		const at = (a: number, b: number, c: number, d: number, e: number, f: number, colour: number[]) =>
			solid.box([x + a, b, z + c], [x + d, e, z + f], colour, own);
		at(-12, -1.8, -8.4, 12, 0, 8.2, floor!);
		at(-12, 0, -9, 12, 13, -8.4, wall!);
		at(-12.6, 0, -9, -12, 13, 8.2, wall!);
		for (const k of [-1, 0, 1]) {
			at(k * 4.8 - 2.2, 0, -6.6, k * 4.8 + 2.2, 11, -2, rack!);
			at(k * 4.8 - 1.7, 1.2, -2, k * 4.8 + 1.7, 10, -1.9, front!);
		}
	}
	return solid.geometry();
}

/** Unit vectors across a line at every point, carried along without twisting. */
function frames(points: readonly Vector3[]): [Vector3, Vector3][] {
	const along = points.map((_, i) =>
		points[Math.min(i + 1, points.length - 1)]!.clone()
			.sub(points[Math.max(i - 1, 0)]!)
			.normalize()
	);
	let n = new Vector3(0, 1, 0);
	return along.map((d) => {
		n = n.clone().addScaledVector(d, -n.dot(d)).normalize();
		return [n, d.clone().cross(n)];
	});
}

function joinGeometry(): BufferGeometry {
	const data = { position: [], normal: [], aShared: [], aSharedNormal: [], color: [], aRun: [] } as Record<
		string,
		number[]
	>;
	const index: number[] = [];
	JOINS.forEach((j, line) => {
		const [p, q] = [frames(j.direct), frames(j.shared)];
		const inks = [j.a, j.b].map((k) => linear(ISLANDS[k]!.colour));
		// Where the colours meet there are two rings in one place.
		const rings = j.share.flatMap((_, i) =>
			i === j.half
				? [
						[i, 0],
						[i, 1]
					]
				: [[i, i < j.half ? 0 : 1]]
		);
		const first = data.position!.length / 3;
		for (const [i, side] of rings)
			for (let k = 0; k < SIDES; k++) {
				const a = (2 * Math.PI * k) / SIDES;
				const across = ([n, b]: [Vector3, Vector3]) =>
					n.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a)).toArray();
				data.position!.push(...j.direct[i!]!.toArray());
				data.normal!.push(...across(p[i!]!));
				data.aShared!.push(...j.shared[i!]!.toArray());
				data.aSharedNormal!.push(...across(q[i!]!));
				data.color!.push(...inks[side!]!);
				data.aRun!.push(j.share[i!]!, line, j.late);
			}
		for (let i = 0; i + 1 < rings.length; i++) {
			if (rings[i]![0] === rings[i + 1]![0]) continue;
			for (let k = 0; k < SIDES; k++) {
				const [a, b] = [first + i * SIDES + k, first + i * SIDES + ((k + 1) % SIDES)];
				index.push(a, b, a + SIDES, b, b + SIDES, a + SIDES);
			}
		}
	});
	const g = new BufferGeometry();
	for (const [name, values] of Object.entries(data))
		g.setAttribute(name, new BufferAttribute(new Float32Array(values), 3));
	g.setIndex(index);
	return g;
}

/** A quad per instance, x along the line from 0 to 1 and y across it from −1 to 1. */
function quads(attributes: Record<string, [number[], number]>): InstancedBufferGeometry {
	const g = new InstancedBufferGeometry();
	g.setAttribute(
		'position',
		new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)
	);
	g.setIndex([0, 1, 2, 0, 2, 3]);
	for (const [name, [data, size]] of Object.entries(attributes)) {
		g.setAttribute(name, new InstancedBufferAttribute(new Float32Array(data), size));
		g.instanceCount = data.length / size;
	}
	return g;
}

function shadeGeometry(): InstancedBufferGeometry {
	const all = [...ISLANDS, ...OTHERS];
	const g = quads({ aOwn: [all.flatMap(owned), 4], aRadius: [all.map((i) => i.radius), 1] });
	g.setAttribute(
		'position',
		new BufferAttribute(new Float32Array([-1, 0, 1, 1, 0, 1, 1, 0, -1, -1, 0, -1]), 3)
	);
	return g;
}

/** As on the map that they are taken from (`webmap.ts`). */
const CITY_INK = '#7d99e6';

function innerGeometry(): InstancedBufferGeometry {
	const d = { aA: [], aB: [], aLandA: [], aLandB: [], aInk: [], aOwn: [], aLook: [] } as Record<
		string,
		number[]
	>;
	const lay = (
		a: Vector3,
		b: Vector3,
		landA: Vector3,
		landB: Vector3,
		ink: number[],
		own: number[],
		look: number[]
	) => {
		d.aA!.push(...a.toArray());
		d.aB!.push(...b.toArray());
		d.aLandA!.push(...landA.toArray());
		d.aLandB!.push(...landB.toArray());
		d.aInk!.push(...ink);
		d.aOwn!.push(...own);
		d.aLook!.push(...look);
	};
	for (const mine of [false, true])
		for (const { own, points } of CITY_LINES) {
			if (own !== mine) continue;
			const ink = linear(own ? ISLANDS[0]!.colour : CITY_INK);
			for (let i = 1; i < points.length; i++) {
				const [p, q] = [points[i - 1]!, points[i]!];
				lay(p.disc, q.disc, p.land, q.land, ink, owned(ISLANDS[0]!), [own ? 1.4 : 0.85, 1, 1]);
			}
		}
	// From the middle of the provider's network to its edge.
	const you = ISLANDS[0]!;
	const core = CITY_LINES.filter((l) => l.own)
		.flatMap((l) => l.points)
		.reduce((a, b) => (a.disc.distanceTo(gateOf(you)) < b.disc.distanceTo(gateOf(you)) ? a : b));
	lay(core.disc, gateOf(you), core.disc, gateOf(you), linear(you.colour), owned(you), [1.1, 0.9, 0]);
	for (const i of [...ISLANDS, ...OTHERS]) {
		const at = (k: number) => (k < 0 ? gateOf(i) : new Vector3(i.spots[k]!.x, LIFT, i.spots[k]!.z));
		for (const [a, b] of i.links) {
			const [p, q] = [at(a), at(b)];
			lay(p, q, p, q, linear(i.colour), owned(i), [i.net < 0 ? 0.4 : 0.62, 0.62, 0]);
		}
	}
	return quads({
		aA: [d.aA!, 3],
		aB: [d.aB!, 3],
		aLandA: [d.aLandA!, 3],
		aLandB: [d.aLandB!, 3],
		aInk: [d.aInk!, 3],
		aOwn: [d.aOwn!, 4],
		aLook: [d.aLook!, 3]
	});
}

function spotGeometry(): InstancedBufferGeometry {
	const d = { aAt: [], aLand: [], aInk: [], aOwn: [], aLook: [] } as Record<string, number[]>;
	const put = (at: Vector3, land: Vector3, ink: string, own: number[], look: number[]) => {
		d.aAt!.push(...at.toArray());
		d.aLand!.push(...land.toArray());
		d.aInk!.push(...linear(ink));
		d.aOwn!.push(...own);
		d.aLook!.push(...look);
	};
	for (const m of CITY_MARKS) put(m.disc, m.land, CITY_INK, owned(ISLANDS[0]!), [1, 1]);
	for (const i of ISLANDS) {
		for (const s of i.spots) {
			const p = new Vector3(s.x, LIFT, s.z);
			put(p, p, i.colour, owned(i), [s.size, 0]);
		}
		const gate = gateOf(i);
		put(gate, gate, i.colour, owned(i), [4, 0]);
	}
	return quads({
		aAt: [d.aAt!, 3],
		aLand: [d.aLand!, 3],
		aInk: [d.aInk!, 3],
		aOwn: [d.aOwn!, 4],
		aLook: [d.aLook!, 2]
	});
}

function farGeometry(): InstancedBufferGeometry {
	const d = { aA: [], aB: [], aInk: [], aLook: [] } as Record<string, number[]>;
	const pieces = 8;
	for (const { from, to, colours, late, strong } of FAR) {
		const rise = from.distanceTo(to) * 0.1;
		const at = (t: number) => {
			const p = from.clone().lerp(to, t);
			p.y += rise * 4 * t * (1 - t);
			return p.toArray();
		};
		for (let i = 0; i < pieces; i++) {
			d.aA!.push(...at(i / pieces));
			d.aB!.push(...at((i + 1) / pieces));
			d.aInk!.push(...(strong ? linear : faded)(colours[i < pieces / 2 ? 0 : 1]));
			d.aLook!.push(i / pieces, (i + 1) / pieces, late, strong ? STRONG : 1.1);
		}
	}
	return quads({ aA: [d.aA!, 3], aB: [d.aB!, 3], aInk: [d.aInk!, 3], aLook: [d.aLook!, 4] });
}

function pulseGeometry(): InstancedBufferGeometry {
	const [a, b, run]: [number[], number[], number[]] = [[], [], []];
	WAYS.forEach((id, k) => {
		const { points, at } = way(id);
		for (let i = 1; i < points.length; i++) {
			a.push(...points[i - 1]!.toArray());
			b.push(...points[i]!.toArray());
			run.push(at[i - 1]!, at[i]!, k);
		}
	});
	return quads({ aA: [a, 3], aB: [b, 3], aRun: [run, 3] });
}

function veilGeometry(): BufferGeometry {
	const g = new BufferGeometry();
	g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
	return g;
}

/** The map of Taiwan, curved like the globe. */
function sheetGeometry(): BufferGeometry {
	const [west, south, east, north] = TAIWAN;
	const [across, up] = [16, 20];
	const position: number[] = [];
	const uv: number[] = [];
	const index: number[] = [];
	for (let j = 0; j <= up; j++)
		for (let i = 0; i <= across; i++) {
			const [s, t] = [i / across, j / up];
			position.push(...geoToLocal(lerp(south, north, t), lerp(west, east, s)).toArray());
			uv.push(s, t);
			if (i === across || j === up) continue;
			const a = j * (across + 1) + i;
			index.push(a, a + 1, a + across + 2, a, a + across + 2, a + across + 1);
		}
	const g = new BufferGeometry();
	g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
	g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
	g.setIndex(index);
	return g;
}
