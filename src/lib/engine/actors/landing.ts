/**
 * The place where the cable comes ashore: a small invented station behind the beach, the ground between
 * it and the sea, and the cable in that ground. Model: `scripts/assets/build_landing.py`.
 *
 * Two numbers open it, `hall` the building and `ground` the sand, piece by piece, as the layout file
 * says. A signal runs along the course of the cable, from the rack to the sand at the water. The land
 * around comes from `actors/coast.ts`; both share the light and the air, so nothing shows where the one
 * ends. The round trees of that land would look strange beside those of the station, so near it they are
 * replaced by the same ones.
 *
 * Positions are metres in the frame of the coast: x east, y up, z south.
 */
import {
	BufferAttribute,
	BufferGeometry,
	GreaterDepth,
	Group,
	InstancedBufferAttribute,
	type InstancedBufferGeometry,
	Matrix3,
	Matrix4,
	Mesh,
	type MeshDepthMaterial,
	type MeshStandardMaterial,
	type Scene,
	ShaderMaterial,
	Vector2,
	Vector3,
	Vector4
} from 'three';
import coast from '../../data/travel-coast.json';
import layout from '../../ocean/layout/landing.json';
import type { Landing as State } from '../../ocean/state';
import { SHORE } from '../../ocean/way';
import { DEG, saturate } from '../../world/math';
import type { Model } from '../models';
import { color } from '../palette';
import type { Tier, TierSpec } from '../quality';
import { ASHORE, ashoreUniforms } from '../shaders/ashore';
import { RIBBON } from '../shaders/line';
import { setMargin } from '../shaders/paper';
import type { View } from '../view';
import { Assembly, type Copy, type Thing } from './assembly';
import { COAST_FRAME, COAST_SUN, RING } from './coast';
import { type Cut, cutAt, type Cuts, dissolvingDepth } from './cutaway';
import { PULSE_PARS, pulseLength, quads } from './webmap';

type Triple = readonly [number, number, number];
type Ring = readonly (readonly [number, number])[];

const PLACES = layout.places as unknown as Readonly<Record<string, readonly (readonly number[])[]>>;
const CUTS = {
	...layout.cuts,
	// The neck of the manhole stays on its chamber; lifted it would seem to stand behind it.
	'cut-cover': { ...layout.cuts['cut-cover'], move: [0, 0.12, 0] }
} as unknown as Cuts & Readonly<Record<string, { by: 'hall' | 'ground' }>>;

/** Pixels across from which a thing is drawn in full and in its middle version. */
type Sizes = readonly [number, number];
const FINE: Record<Tier, Sizes> = { high: [260, 50], medium: [560, 110], low: [2600, 420] };
/** There are many plants, and what they have to show is in their middle version. */
const FINE_PLANTS: Record<Tier, Sizes> = { high: [230, 22], medium: [420, 44], low: [1500, 120] };
/** Things smaller than this many pixels are left out. */
const SMALLEST: Record<Tier, number> = { high: 1.4, medium: 2.2, low: 5 };
/** So far around the station the trees of the coast are drawn by this actor, in metres. */
const GROVE: Record<Tier, number> = { high: 900, medium: 700, low: 430 };

const PLANT = /^(tree|shrub|grass)/;
/** Seen only through an opening, and through which. */
const INDOORS = /^(in-(hall|termination|ladders)|rack-)/;
const BURIED = /^in-/;
/** From here on the cable and the ground belong to `actors/seabed.ts`. */
const SEAWARDS = /^(seafloor|cable-sea)/;

/** Metres of the whole course, from the rack out into the sea. */
const COURSE = layout.course.length;

const tierOf = (t: TierSpec): Tier =>
	t.triangles <= 100_000 ? 'low' : t.triangles <= 300_000 ? 'medium' : 'high';

const inside = ([x, z]: readonly [number, number], ring: Ring): boolean => {
	let odd = false;
	for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
		const [[ax, az], [bx, bz]] = [ring[i]!, ring[j]!];
		if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) odd = !odd;
	}
	return odd;
};

/** A number from 0 to 1 that belongs to a place. */
const chance = (i: number) => {
	const s = Math.sin(i * 127.1 + 11.7) * 43758.5453;
	return s - Math.floor(s);
};

/**
 * The trees of the coast near the station: those where the station has its own ground are gone, the
 * others are drawn with the trees of this model.
 */
export function grove(reach: number): { taken: Uint8Array; copies: Copy[] } {
	const count = coast.trees.length / 4;
	const taken = new Uint8Array(count);
	const copies: Copy[] = [];
	const [cx, , cz] = layout.building.at as unknown as Triple;
	const clear = layout.replaces.clear as unknown as Ring[];
	for (let i = 0; i < count; i++) {
		const [x, high, z, tall] = coast.trees.slice(i * 4, i * 4 + 4) as [number, number, number, number];
		if (Math.hypot(x - cx, z - cz) > reach) continue;
		taken[i] = 1;
		if (clear.some((ring) => inside([x, z], ring))) continue;
		const pine = chance(i) < 0.42;
		const size = (tall / 10) * (pine ? 0.115 : 0.165) * (0.9 + 0.25 * chance(i + 900));
		copies.push({
			thing: pine ? 'tree-pine' : 'tree-broad',
			matrix: new Matrix4()
				.makeRotationY(chance(i + 300) * 360 * DEG)
				.scale(_v.setScalar(size))
				.setPosition(x, high / 10 - 0.05, z)
		});
	}
	return { taken, copies };
}

/** Where every part of the model stands: at its places, or where it was modelled. */
const placed = (model: Model): Copy[] =>
	[...new Set([...model.keys()].map((name) => name.replace(/-(mid|low)$/, '')))]
		.filter((thing) => !SEAWARDS.test(thing))
		.flatMap((thing) =>
			(PLACES[thing] ?? [[0, 0, 0]]).map(([x = 0, y = 0, z = 0, turn = 0, size = 1]) => ({
				thing,
				matrix: new Matrix4()
					.makeRotationY(turn * DEG)
					.scale(_v.setScalar(size))
					.setPosition(x, y, z)
			}))
		);

interface Item {
	readonly thing: Thing;
	readonly cut: Cut | null;
	readonly by: 'hall' | 'ground' | null;
	readonly plant: boolean;
	/** The opening through which it is seen, if it is not seen from outside. */
	readonly within: 'hall' | 'ground' | null;
}

const _v = new Vector3();

export class Landing {
	readonly group = new Group();
	readonly #assembly: Assembly;
	readonly #items: Item[];
	readonly #depth: MeshDepthMaterial = dissolvingDepth();
	readonly #signal: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	/** The signal where a wall of the manhole hides it, fainter. */
	readonly #through: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #shade: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #veil: Mesh<BufferGeometry, ShaderMaterial>;
	readonly #uniforms = {
		...ashoreUniforms(),
		uPaper: { value: color('paper') },
		uBlue: { value: color('data') },
		uSun: { value: new Vector3(...COAST_SUN).normalize() },
		/** Turns directions of the scene into those of the coast. */
		uAxes: { value: new Matrix3() },
		/** Metres in one unit of the scene. */
		uUnit: { value: 1 },
		uViewport: { value: new Vector2(1, 1) },
		uDpr: { value: 1 },
		/** Place of the signal, brightness, length, what it leaves behind, along the course. */
		uPulse: { value: new Vector4() },
		uMargin: { value: new Vector4() }
	};
	readonly #tier: Tier;
	readonly #eye = new Vector3();
	readonly #move = new Vector3();
	/** The trees of the coast that this actor draws, or leaves out, in the order of that file. */
	readonly taken: Uint8Array;

	constructor(scene: Scene, model: Model, spec: TierSpec) {
		this.#tier = tierOf(spec);
		const { taken, copies } = grove(GROVE[this.#tier]);
		this.taken = taken;
		const own = placed(model);
		this.#assembly = new Assembly(
			this.group,
			model,
			[...own, ...copies],
			(material) => this.#dress(material),
			this.#depth
		);
		this.#items = this.#assembly.things.map((thing): Item => {
			const { name } = thing;
			const cut = CUTS[name] ?? null;
			return {
				thing,
				cut,
				by: cut?.by ?? null,
				plant: PLANT.test(name),
				within: INDOORS.test(name) ? 'hall' : BURIED.test(name) ? 'ground' : null
			};
		});
		this.#signal = new Mesh(courseGeometry(), this.#signalMaterial());
		this.#signal.renderOrder = 12;
		this.#through = new Mesh(this.#signal.geometry, this.#signalMaterial(true));
		this.#through.renderOrder = 12;
		this.#shade = new Mesh(shadeGeometry(copies), this.#shadeMaterial());
		this.#shade.renderOrder = 6;
		this.#veil = new Mesh(square(), this.#veilMaterial());
		this.#veil.renderOrder = 90;
		this.group.add(this.#signal, this.#through, this.#shade);
		for (const mesh of [this.#signal, this.#through, this.#shade, this.#veil]) mesh.frustumCulled = false;
		this.group.visible = this.#veil.visible = false;
		scene.add(this.group, this.#veil);
	}

	/**
	 * The light of the land around: what `actors/coast.ts` does with its colors, with shadows, and some
	 * of the gloss that metal and glass have. The colors of this model are linear.
	 */
	#dress(from: MeshStandardMaterial): MeshStandardMaterial {
		const material = from.clone();
		const ground = /^landing-(ground|turf|sand|wet)$/.test(from.name);
		const soil = /^landing-(turf|sand|wet)$/.test(from.name);
		const sand = /^landing-(sand|wet)$/.test(from.name);
		material.vertexColors = true;
		material.toneMapped = false;
		material.onBeforeCompile = (shader) => {
			Object.assign(shader.uniforms, this.#uniforms);
			shader.vertexShader = shader.vertexShader
				.replace('#include <common>', '#include <common>\nvarying vec3 vPlace;')
				.replace(
					'#include <project_vertex>',
					/* glsl */ `#include <project_vertex>
					vec4 place = vec4(transformed, 1.0);
					#ifdef USE_BATCHING
						place = batchingMatrix * place;
					#endif
					vPlace = place.xyz;`
				);
			shader.fragmentShader = shader.fragmentShader
				.replace(
					'#include <common>',
					`#include <common>\nvarying vec3 vPlace;\nuniform vec3 uSun, uPaper;\nuniform mat3 uAxes;\nuniform float uUnit;\n${ASHORE}\n${GRAIN}`
				)
				.replace(
					'#include <shadowmap_pars_fragment>',
					'#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>'
				)
				.replace(
					'#include <clipping_planes_fragment>',
					/* glsl */ `
					float left = ${soil ? 'landShare(vPlace.xz)' : 'uAshore.x'};
					#ifdef USE_BATCHING_COLOR
						left = min(left, vColor.a);
					#endif
					if (dissolved(left)) discard;
					float far = length(vViewPosition) * uUnit;`
				)
				.replace(
					'#include <map_fragment>',
					soil
						? /* glsl */ `
						// Towards the edge, and from far away, the grain gives way to the one of the land around.
						vec2 axis = onAxis(vPlace.xz);
						float rim = min(axis.x - ${RING.u[0].toFixed(1)}, ${RING.v.toFixed(1)} - abs(axis.y));
						float own = smoothstep(1.0, 20.0, rim) * mix(1.0, 0.35, smoothstep(70.0, 260.0, far));
						vec4 texel = mix(textureLod(map, vMapUv, 9.0), texture2D(map, vMapUv), own);
						diffuseColor *= texel;
						diffuseColor.rgb *= ${sand ? 'SAND' : 'TURF'};
						diffuseColor.rgb *= 1.0 + grainAt(vPlace.xz) * ${sand ? '0.06' : '0.2'};`
						: '#include <map_fragment>'
				)
				.replace(
					'#include <color_fragment>',
					sand
						? /* glsl */ `#include <color_fragment>
						// The sand of the sea floor, which goes on from here, is dry as far as the water.
						float dry = smoothstep(-42.0, -22.0, axis.x + ${SHORE.turn.toFixed(3)} * axis.y);
						vec3 grains = texel.rgb / max(textureLod(map, vMapUv, 9.0).rgb, 0.05);
						diffuseColor.rgb = mix(diffuseColor.rgb, DRY * grains, dry);`
						: '#include <color_fragment>'
				)
				.replace(
					'#include <normal_fragment_maps>',
					soil
						? 'vec3 plain = normal;\n#include <normal_fragment_maps>\nnormal = normalize(mix(plain, normal, own));'
						: '#include <normal_fragment_maps>'
				)
				.replace(
					'#include <opaque_fragment>',
					/* glsl */ `
					vec3 n = uAxes * inverseTransformDirection(normal, viewMatrix);
					float sun = smoothstep(-0.25, 0.85, dot(n, uSun)) * mix(0.16, 1.0, getShadowMask());
					outgoingLight = diffuseColor.rgb * mix(vec3(0.66, 0.72, 0.80), vec3(1.05, 1.035, 1.0), sun);
					${ground ? '' : 'outgoingLight += totalSpecular * 0.5;'}
					outgoingLight = mix(outgoingLight, uPaper, airAt(far));
					#include <opaque_fragment>`
				);
		};
		material.customProgramCacheKey = () =>
			`landing-${soil ? (sand ? 'sand' : 'turf') : ground ? 'ground' : 'thing'}`;
		return material;
	}

	/**
	 * The signal on the cable. It lies a little towards the viewer, so that duct and joint do not hide it.
	 * @param through only what a wall of the manhole hides, fainter: so it goes through the concrete as one line
	 */
	#signalMaterial(through = false): ShaderMaterial {
		const { u } = layout.manhole.inside;
		return new ShaderMaterial({
			...(through && { depthFunc: GreaterDepth, defines: { THROUGH: 1 } }),
			transparent: true,
			depthWrite: false,
			toneMapped: false,
			uniforms: this.#uniforms,
			vertexShader: /* glsl */ `
				attribute vec4 aA, aB;      // place, and the share of the whole course
				uniform float uDpr;
				varying float vEdge, vRun;
				varying vec3 vPlace;
				${RIBBON}
				void main() {
					vec4 a = projectionMatrix * modelViewMatrix * vec4(aA.xyz, 1.0);
					vec4 b = projectionMatrix * modelViewMatrix * vec4(aB.xyz, 1.0);
					vRun = mix(aA.w, aB.w, position.x);
					vPlace = mix(aA.xyz, aB.xyz, position.x);
					gl_Position = ribbon(a, b, position.x, position.y, 11.0 * uDpr, vEdge);
					float closer = gl_Position.w * 0.968;
					gl_Position.z = (projectionMatrix[3][2] / closer - projectionMatrix[2][2]) * gl_Position.w;
				}`,
			fragmentShader: /* glsl */ `
				varying float vEdge, vRun;
				varying vec3 vPlace;
				uniform vec3 uBlue;
				uniform vec4 uPulse;
				uniform float uDpr;
				${PULSE_PARS}
				${ASHORE}
				void main() {
					float x = uPulse.x - vRun;
					vec4 s = signal(pulse(x, uPulse.z) * uPulse.y, uPulse.w * smoothstep(0.0, 0.004, x));
					float alpha = s.a * landShare(vPlace.xz);
					#ifdef THROUGH
						float along = onAxis(vPlace.xz).x;
						if (along < ${(u[0]! - 1).toFixed(2)} || along > ${(u[1]! + 1).toFixed(2)}) discard;
						alpha *= 0.42;
					#endif
					if (alpha < 0.004) discard;
					gl_FragColor = vec4(s.rgb, alpha);
					#include <colorspace_fragment>
				}`
		});
	}

	/** Soft shade under the trees that stand on the ground of the coast, which catches no shadows. */
	#shadeMaterial(): ShaderMaterial {
		return new ShaderMaterial({
			transparent: true,
			depthWrite: false,
			toneMapped: false,
			polygonOffset: true,
			polygonOffsetFactor: -4,
			polygonOffsetUnits: -8,
			uniforms: this.#uniforms,
			vertexShader: /* glsl */ `
				attribute vec4 aTree;       // foot, and the radius of the crown
				uniform vec3 uSun;
				varying vec2 vAt;
				varying vec3 vSeen;
				void main() {
					vAt = vec2(position.x * 2.0 - 1.0, position.y);
					vec2 along = -normalize(uSun.xz), aside = vec2(-along.y, along.x);
					// The shadow of the crown begins at the trunk and lies away from the sun.
					vec2 p = aTree.xz + (along * (vAt.x * 1.5 + 1.25) + aside * vAt.y) * aTree.w;
					vec4 at = modelViewMatrix * vec4(p.x, aTree.y + 0.12, p.y, 1.0);
					vSeen = at.xyz;
					gl_Position = projectionMatrix * at;
				}`,
			fragmentShader: /* glsl */ `
				varying vec2 vAt;
				varying vec3 vSeen;
				uniform float uUnit;
				${ASHORE}
				void main() {
					float r = length(vAt);
					float alpha = 0.3 * (1.0 - smoothstep(0.35, 1.0, r)) * uAshore.x * (1.0 - airAt(length(vSeen) * uUnit));
					if (alpha < 0.004) discard;
					gl_FragColor = vec4(0.16, 0.19, 0.15, alpha);
				}`
		});
	}

	/** Paper behind the text, over everything: the sea, the land and the station. */
	#veilMaterial(): ShaderMaterial {
		return new ShaderMaterial({
			transparent: true,
			depthWrite: false,
			depthTest: false,
			toneMapped: false,
			uniforms: this.#uniforms,
			vertexShader: /* glsl */ `
				uniform vec4 uMargin;
				varying float vAcross;
				void main() {
					// Only as much of the picture as the margin covers.
					vAcross = position.x * uMargin.z;
					float other = position.y;
					gl_Position = uMargin.x > 0.5 ? vec4(other, 1.0 - 2.0 * vAcross, 0.0, 1.0) : vec4(2.0 * vAcross - 1.0, other, 0.0, 1.0);
				}`,
			fragmentShader: /* glsl */ `
				uniform vec4 uMargin;
				uniform vec3 uPaper;
				varying float vAcross;
				void main() {
					float alpha = (1.0 - smoothstep(uMargin.y, uMargin.z, vAcross)) * uMargin.w;
					if (alpha < 0.002) discard;
					gl_FragColor = vec4(uPaper, alpha);
					#include <colorspace_fragment>
				}`
		});
	}

	/** @param air metres after which half of a color over the sea is paper, and how much haze there is */
	update(view: View, state: State, air: Vector2): void {
		const { presence } = state;
		const on = presence > 0.002;
		// The text needs its paper before the land is there.
		setMargin(this.#uniforms.uMargin.value, view, state.margin);
		this.#veil.visible = state.margin > 0.002;
		this.group.visible = on;
		if (!on) return;
		view.place(this.group, COAST_FRAME.origin, COAST_FRAME.quat, view.nearUnit);
		const u = this.#uniforms;
		u.uAshore.value.set(presence, air.x, air.y, 0);
		u.uAxes.value.setFromMatrix4(_m.makeRotationFromQuaternion(COAST_FRAME.quat)).transpose();
		u.uUnit.value = view.nearUnit;
		// Between racks, ducts and sand the signal has to stand out more than on a map.
		u.uDpr.value = view.dpr * 1.6;
		u.uViewport.value.set(view.width * view.dpr, view.height * view.dpr);
		const d = this.#move.copy(view.position).sub(COAST_FRAME.origin);
		const eye = this.#eye.set(d.dot(COAST_FRAME.east), d.dot(COAST_FRAME.up), -d.dot(COAST_FRAME.north));

		const tier = this.#tier;
		const perPixel = view.metresPerPixel(1);
		for (const { thing, cut, by, plant, within } of this.#items) {
			const open = by ? state[by] : 0;
			const solid = cut ? cutAt(cut, open, this.#move) : 1;
			const { center, radius } = thing.sphere;
			const distance = Math.max(center.distanceTo(eye) - radius, view.dist * 0.15);
			const size =
				(within && state[within] <= 0.002) || solid < 0.002 ? -1 : (2 * radius) / (perPixel * distance);
			const [fine, middle] = (plant ? FINE_PLANTS : FINE)[tier];
			const level = size < SMALLEST[tier] ? -1 : size > fine ? 0 : size > middle ? 1 : 2;
			this.#assembly.show(thing, level, solid, cut ? this.#move : null);
		}

		this.#signal.visible = state.glow > 0.004;
		this.#through.visible = this.#signal.visible && state.ground > 0.7;
		const length = Math.min(0.3, (1.25 * pulseLength(view) * view.metresPerPixel()) / COURSE);
		u.uPulse.value.set(state.pulse, state.glow, length, 0.55 * state.glow);
	}

	/** Triangles on show, for tuning. */
	get triangles(): number {
		return this.#assembly.triangles;
	}

	dispose(): void {
		this.group.removeFromParent();
		this.#veil.removeFromParent();
		this.#assembly.dispose();
		this.#depth.dispose();
		for (const mesh of [this.#signal, this.#through, this.#shade, this.#veil]) {
			mesh.geometry.dispose();
			mesh.material.dispose();
		}
	}
}

const _m = new Matrix4();

/** Brings the colors of this model to those of the land around, and the patches that this land has. */
const GRAIN = /* glsl */ `
const vec3 TURF = vec3(0.71, 0.715, 0.75), SAND = vec3(0.69), DRY = vec3(0.51, 0.485, 0.425);
float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
}
float seen(vec2 p) { vec2 w = fwidth(p); return 1.0 - smoothstep(0.25, 0.8, max(w.x, w.y)); }
float grainAt(vec2 p) {
	return (noise(p / 9.0) - 0.5) * seen(p / 9.0) * 0.6 + (noise(p / 31.0) - 0.5) * seen(p / 31.0) * 0.55
		+ (noise(p / 120.0) - 0.5) * seen(p / 120.0) * 0.4 + (noise(p / 2.2) - 0.5) * seen(p / 2.2) * 0.4;
}
`;

/** Segments of the course from the rack to the sand at the water, with the share of the whole length. */
function courseGeometry(): InstancedBufferGeometry {
	const points = layout.course.pieces.flatMap(({ points }) => points) as unknown as Triple[];
	const a: number[] = [];
	const b: number[] = [];
	let run = 0;
	for (let i = 1; i < points.length; i++) {
		const [p, q] = [points[i - 1]!, points[i]!];
		const next = run + Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
		a.push(...p, saturate(run / COURSE));
		b.push(...q, saturate(next / COURSE));
		run = next;
	}
	const geometry = quads();
	geometry.setAttribute('aA', new InstancedBufferAttribute(new Float32Array(a), 4));
	geometry.setAttribute('aB', new InstancedBufferAttribute(new Float32Array(b), 4));
	geometry.instanceCount = a.length / 4;
	return geometry;
}

function shadeGeometry(copies: readonly Copy[]): InstancedBufferGeometry {
	const trees = copies.flatMap(({ thing, matrix }) => {
		const e = matrix.elements;
		return [e[12]!, e[13]!, e[14]!, Math.hypot(e[0]!, e[2]!) * (thing === 'tree-pine' ? 1.7 : 2.6)];
	});
	const geometry = quads();
	geometry.setAttribute('aTree', new InstancedBufferAttribute(new Float32Array(trees), 4));
	geometry.instanceCount = copies.length;
	return geometry;
}

/** x from 0 to 1, y from −1 to 1. */
function square(): BufferGeometry {
	const geometry = new BufferGeometry();
	geometry.setAttribute(
		'position',
		new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)
	);
	geometry.setIndex([0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]);
	return geometry;
}
