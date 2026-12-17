/**
 * The submarine cable: at true size on the floor of the sea, and the same object opened.
 *
 * Everything is a function of the numbers in `Subsea` (src/lib/ocean/state.ts) and can be run
 * backwards. The cable lies along a course. Where it is cut, one half goes away, the end of the
 * other can be raised, and the layers inside it slide out along the axis. Beside it, if wanted,
 * lie a pencil, a coin and the type with armor for shallow water.
 *
 * The modelled end (src/lib/ocean/layout/subsea.json) is 12 cm long. What goes on from there is a
 * round surface laid along the course here, with the same textures, so that no joint can be seen.
 */
import {
	BackSide,
	BufferAttribute,
	BufferGeometry,
	Color,
	DynamicDrawUsage,
	Matrix4,
	Mesh,
	MeshDepthMaterial,
	type MeshStandardMaterial,
	Quaternion,
	RepeatWrapping,
	RGBADepthPacking,
	type Scene,
	type Texture,
	Vector2,
	Vector3
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import LAYOUT from '../../ocean/layout/subsea.json';
import type { Subsea as SubseaState } from '../../ocean/state';
import { clamp, DEG, easeInOut, lerp, saturate, smoothstep } from '../../world/math';
import type { Model, Part } from '../models';
import { Contact } from '../studio';
import type { View } from '../view';
import { Amplifier } from './amplifier';
import { DISSOLVE } from './cutaway';

const { layers: LAYERS, wires: WIRES, armored: ARMORED, ground: GROUND, exhibit: EXHIBIT } = LAYOUT;

export const LAYER_IDS = [
	'sheath',
	'conductor',
	'wires-outer',
	'wires-inner',
	'tube',
	'gel',
	'fibers'
] as const;
export type LayerId = (typeof LAYER_IDS)[number];
const ARMOR_IDS = [
	'armored-serving',
	'armored-wires-outer',
	'armored-bedding',
	'armored-wires-inner',
	'armored-core'
] as const;
type ArmorId = (typeof ARMOR_IDS)[number];

/** The layers on the cut face itself: height above its middle and place to the left of the cable, in metres. Their
 * names stand to the right of the face, so the heights are as far apart as names need. */
const FACE = {
	sheath: [0.0056, -0.0032],
	conductor: [0.00358, -0.001],
	wires: [0.0019, -0.0021],
	fibers: [0.00051, -0.0003],
	tube: [-0.00106, -0.0001]
} as const;
export type FaceId = keyof typeof FACE;

/** What can be named in the picture. `wires` are both layers of steel wires. `near` and `far` are the two sides of the cable, for its diameter. */
export type AnchorId =
	| LayerId
	| ArmorId
	| `face-${FaceId}`
	| 'wires'
	| 'cut'
	| 'near'
	| 'far'
	| 'pencil'
	| 'coin'
	| 'armored'
	| 'amplifier';

/** Where the deep place is: a point of its ground, and a turn that takes x, y up, z into space. */
export interface Place {
	origin: Vector3;
	quat: Quaternion;
}

export interface SubseaOptions {
	place: Place;
	/** Triangles that the whole picture may have on this device. */
	triangles: number;
	/** Height of the ground in metres at x, z. Flat if it is left out. */
	ground?: (x: number, z: number) => number;
	/** Course of the axis seen from above, as [x, z]; through the origin, along x there. */
	course?: readonly (readonly number[])[];
	/** Lets the water add its color to the material, after everything else has been set up. */
	dress?: (material: MeshStandardMaterial) => void;
}

/** Copies that make up a layer: part of the model, how many, and how far the first is turned. */
const KIT: Record<string, readonly { part: string; count: number; turn: number }[]> = {
	'wires-outer': [
		{ part: 'wire-outer', count: WIRES.outer.count, turn: WIRES.outer.turn },
		{ part: 'wire-thin', count: WIRES.thin.count, turn: WIRES.thin.turn }
	],
	'wires-inner': [{ part: 'wire-inner', count: WIRES.inner.count, turn: WIRES.inner.turn }],
	'armored-serving': [
		{ part: 'yarn-armored-serving', count: ARMORED.layers['armored-serving'].count, turn: 0 }
	],
	'armored-bedding': [
		{ part: 'yarn-armored-bedding', count: ARMORED.layers['armored-bedding'].count, turn: 0 }
	],
	'armored-wires-outer': [
		{ part: 'armored-wire-outer', count: ARMORED.layers['armored-wires-outer'].count, turn: 4 }
	],
	'armored-wires-inner': [
		{ part: 'armored-wire-inner', count: ARMORED.layers['armored-wires-inner'].count, turn: 0 }
	]
};

const LEVELS = ['', '-mid', '-low'] as const;

/** A part of the model in the version for a level, or in the next finer one that there is. */
export function version(model: Model, name: string, level: string): Part {
	for (let i = LEVELS.indexOf(level as (typeof LEVELS)[number]); i > 0; i--) {
		const found = model.get(name + LEVELS[i]);
		if (found) return found[0]!;
	}
	return model.get(name)![0]!;
}

/** Diameter of the cable on screen, in pixels, from which the finer versions are drawn. */
const FINE = 110;
const MEDIUM = 34;

/** How far the cable reaches to either side, and where its raised end comes off the ground. */
const REACH = 60;
const LEAVES = 1.5;
const SHEATH = LAYERS.sheath;

/** Bands and squares of the textures in pixels from the upper left corner, as in
 * scripts/assets/build_subsea.py. */
const BAND = { top: 4, rows: 192, length: 0.16, size: 2048 };
const SECTION = { x: 0, y: 1024, n: 1024, mm: 0.0174 };

const HALF_TURN = new Quaternion();
const X = new Vector3(1, 0, 0);

/** Pseudo-random, the same every time. */
const chance = (i: number, k: number) => {
	const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
	return s - Math.floor(s);
};

interface Finish {
	uSolid: { value: number };
	/** Share by which the thing steps back behind the one that is spoken about. */
	uQuiet: { value: number };
	uDust: { value: number };
	/** Upwards, in the coordinates of the thing. */
	uUp: { value: Vector3 };
	/** Where the next layer out ends, and its radius: there it shades this one. */
	uMouth: { value: Vector2 };
	/** Radius of what comes out of this cut face, and how far it has come. */
	uChild: { value: Vector2 };
	/** Light that goes on inside polyethylene. */
	uSoft: { value: number };
	/** How bright the side and the cut face of a metal are. */
	uTone: { value: Vector2 };
	/** How far the fibers spread, and where they leave the gel. */
	uSplay: { value: Vector2 };
	/** As `without`. */
	uWithout: { value: number };
	/** Metres per pixel at one metre, for keeping the far cable as wide as a pixel. */
	uThin: { value: number };
}

const finish = (): Finish => ({
	uSolid: { value: 1 },
	uQuiet: { value: 0 },
	uDust: { value: 0 },
	uUp: { value: new Vector3(0, 1, 0) },
	uMouth: { value: new Vector2(-10, 1) },
	uChild: { value: new Vector2(0, 0) },
	uSoft: { value: 0 },
	uTone: { value: new Vector2(1, 1) },
	uSplay: { value: new Vector2(0, 0) },
	uWithout: { value: 0 },
	uThin: { value: 0 }
});

/** Out of the gel the fibers bend apart, each in its own direction. */
const SPLAY = /* glsl */ `
attribute vec4 aBend;
uniform vec2 uSplay;
vec3 splayed(vec3 p) {
	float free = max(0.0, p.x - uSplay.y);
	return p + vec3(-aBend.z * uSplay.x, aBend.xy * uSplay.x * free * free);
}
`;

/** The material of the model with what is particular here. All variants are one program. */
function material(source: MeshStandardMaterial, own: Finish, kind: 'plain' | 'fibers' | 'rope') {
	const m = source.clone();
	m.vertexColors = true;
	m.defines = { ...m.defines, [kind === 'fibers' ? 'FIBERS' : kind === 'rope' ? 'ROPE' : 'PLAIN']: 1 };
	m.transparent = kind === 'rope' || source.transparent;
	// Only what is turned away from the light throws the shadow, so no surface shades itself.
	m.shadowSide = BackSide;
	m.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, own);
		shader.vertexShader = shader.vertexShader
			.replace(
				'#include <common>',
				/* glsl */ `#include <common>
				varying vec3 vOwn, vOut;
				varying float vSlim, vLong, vFine;
				uniform float uThin;
				#ifdef FIBERS
					${SPLAY}
					flat varying float vWhich;
				#endif`
			)
			.replace(
				'#include <begin_vertex>',
				/* glsl */ `#include <begin_vertex>
				vOwn = position;
				vOut = normal;
				vSlim = 1.0;
				vFine = 0.0;
				vLong = uv.x * ${BAND.length};
				#ifdef FIBERS
					transformed = splayed(transformed);
					vWhich = aBend.w;
				#endif
				#ifdef ROPE
					// Far away it would be thinner than a pixel and fall apart.
					float away = -(modelViewMatrix * vec4(position, 1.0)).z;
					float least = uThin * away;
					float radius = ${(LAYOUT.diameter / 2).toFixed(5)} * length(modelMatrix[0].xyz);
					float more = max(0.0, least - radius);
					vFine = least / radius;
					transformed += normal * more / length(modelMatrix[0].xyz);
					vSlim = radius / max(radius, least);
				#endif`
			);
		shader.fragmentShader = shader.fragmentShader
			.replace(
				'#include <common>',
				/* glsl */ `#include <common>
				varying vec3 vOwn, vOut;
				varying float vSlim, vLong, vFine;
				uniform float uSolid, uQuiet, uDust, uSoft, uWithout;
				uniform vec3 uUp;
				uniform vec2 uMouth, uChild, uTone;
				#ifdef FIBERS
					flat varying float vWhich;
				#endif
				${DISSOLVE}
				float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
				float grain(vec3 p) {
					vec3 i = floor(p), f = fract(p);
					f = f * f * (3.0 - 2.0 * f);
					return mix(
						mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
						mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
				}`
			)
			.replace(
				'#include <clipping_planes_fragment>',
				/* glsl */ `#include <clipping_planes_fragment>
				#ifdef FIBERS
					if (dissolved(uSolid * (1.0 - step(vWhich, 0.5) * uWithout))) discard;
				#else
					if (dissolved(uSolid)) discard;
				#endif`
			)
			.replace(
				'#include <metalnessmap_fragment>',
				/* glsl */ `#include <metalnessmap_fragment>
				// The drawn side of a wire mirrors dark things only. It gets some of the dull light of the cut.
				float cut = smoothstep(0.8, 0.97, normalize(vOut).x);
				diffuseColor.rgb *= mix(uTone.x, uTone.y, cut);
				metalnessFactor *= 1.0 - 0.45 * (1.0 - cut) * step(1.01, uTone.x);
				float lying = 0.0;
				if (uDust > 0.001) {
					// What has rained down lies on the upper side, thicker in some places than in others.
					vec3 here = vec3(vLong, normalize(vOut).yz * ${LAYOUT.diameter / 2});
					float facing = dot(normalize(vOut), uUp);
					float g = grain(here * vec3(90.0, 260.0, 260.0)) * 0.6 + grain(here * vec3(700.0, 1400.0, 1400.0)) * 0.4;
					float patches = grain(here * vec3(9.0, 30.0, 30.0) + 7.0);
					lying = smoothstep(0.1, 0.85, facing + (g - 0.5) * 0.7 + (patches - 0.48) * 0.9) * uDust;
					diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.315, 0.25) * (0.75 + 0.5 * g), lying * 0.72);
					roughnessFactor = mix(roughnessFactor, 0.96, lying);
					metalnessFactor *= 1.0 - lying;
				}`
			)
			.replace(
				'#include <opaque_fragment>',
				/* glsl */ `
				#ifndef ROPE
				float off = length(vOwn.yz);
				// In the mouth of the next layer out it is dark, and a little beyond it still dim.
				float past = (vOwn.x - uMouth.x) / uMouth.y;
				float flatFace = smoothstep(0.8, 0.97, normalize(vOut).x);
				outgoingLight *= 1.0 - (1.0 - flatFace) * (past < 0.0 ? 0.8 : 0.5 * exp(-past * 2.4) + 0.3 * exp(-past * 9.0));
				// A layer that has come out of a cut face shades the face around itself.
				outgoingLight *= 1.0 - 0.45 * flatFace * uChild.y * step(uChild.x, off) * exp(-(off - uChild.x) / 0.0009);
				#endif
				// Polyethylene is milky: light goes in, and comes out again beyond the edge of the shadow.
				#if NUM_DIR_LIGHTS > 0
					float toLight = dot(normal, directionalLights[0].direction);
					float through = smoothstep(-1.0, 0.1, toLight) * (1.0 - smoothstep(0.1, 0.75, toLight));
					outgoingLight += diffuseColor.rgb * directionalLights[0].color * vec3(0.075, 0.062, 0.05)
						* (through + 0.25) * uSoft * (1.0 - lying);
				#endif
				#ifdef ROPE
					// On the sea floor it has a little light of its own, more where it is fine on the screen: one pale line that the eye can follow.
					outgoingLight += vec3(0.44, 0.48, 0.47) * uDust * mix(0.08, 1.9, smoothstep(0.08, 0.42, vFine));
				#endif
				float light = dot(outgoingLight, vec3(0.3, 0.55, 0.15));
				outgoingLight = mix(outgoingLight, mix(vec3(light), vec3(0.86, 0.85, 0.82), 0.62), uQuiet);
				#include <opaque_fragment>
				gl_FragColor.a *= vSlim;`
			);
	};
	m.customProgramCacheKey = () => `subsea-${kind}`;
	return m;
}

/** What dissolves throws a shadow with as many holes. */
function shadowOf({ uSolid, uSplay }: Finish, fibers = false): MeshDepthMaterial {
	const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
	m.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, { uSolid, uSplay });
		if (fibers)
			shader.vertexShader = shader.vertexShader
				.replace('#include <common>', `#include <common>\n${SPLAY}`)
				.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = splayed(transformed);');
		shader.fragmentShader = shader.fragmentShader
			.replace('#include <common>', `#include <common>\nuniform float uSolid;\n${DISSOLVE}`)
			.replace(
				'#include <clipping_planes_fragment>',
				'#include <clipping_planes_fragment>\nif (dissolved(uSolid)) discard;'
			);
	};
	m.customProgramCacheKey = () => `subsea-shadow${fibers ? '-fibers' : ''}`;
	return m;
}

interface Piece {
	mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
	levels: BufferGeometry[];
	own: Finish;
	triangles: number[];
}

export class Subsea {
	/** Where `fiber-01` ends: the place at which the magnified fiber takes over. */
	readonly tip: Place = { origin: new Vector3(), quat: new Quaternion() };
	/** 1 if somebody else draws the first fiber. */
	without = 0;
	readonly #scene: Scene;
	readonly #options: SubseaOptions;
	readonly #pieces = new Map<string, Piece>();
	readonly #ropes: [Rope, Rope];
	readonly #cap: Piece;
	readonly #contacts: Record<'cable' | 'pencil' | 'coin' | 'armored', Contact>;
	readonly #owned: BufferGeometry[] = [];
	readonly #course: Course;
	readonly #amplifier: Amplifier;
	/** Frame of the cut face, in the metres of the place. */
	readonly #at = new Vector3();
	readonly #turn = new Quaternion();
	readonly #front = new Map<string, number>();
	#shown = 0;

	constructor(scene: Scene, model: Model, options: SubseaOptions) {
		this.#scene = scene;
		this.#options = options;
		this.#course = new Course(options.course ?? GROUND.course, options.ground ?? (() => 0));
		const source = model.get('sheath')![0]!.material as MeshStandardMaterial;
		for (const map of [source.map, source.normalMap, source.roughnessMap, source.metalnessMap])
			if (map) grade(map);
		const names = [...LAYER_IDS.filter((id) => id !== 'fibers'), ...ARMOR_IDS, 'pencil', 'coin'] as const;
		for (const name of names) {
			const levels = LEVELS.map((l) => this.#collect(model, name, l));
			const from = model.get(name)![0]!.material as MeshStandardMaterial;
			this.#add(name, levels, from, 'plain');
		}
		this.#add(
			'fibers',
			LEVELS.map((l) => this.#fibers(model, l)),
			source,
			'fibers'
		);
		// The lamp of the studio is bright. Worn copper and nickel stays gray in it.
		this.#pieces.get('coin')!.mesh.material.color.multiply(new Color('#a3a6a8'));
		// Steel is one metal on its side and where it is cut, and the cut copper is not a flat orange.
		const tones: Record<string, [side: number, face: number]> = {
			'wires-outer': [2.1, 0.84],
			'wires-inner': [2.1, 0.84],
			conductor: [1, 0.8]
		};
		for (const [name, tone] of Object.entries(tones)) this.#pieces.get(name)?.own.uTone.value.set(...tone);
		const soft: Record<string, number> = { sheath: 1, 'armored-core': 0.8 };
		for (const [name, amount] of Object.entries(soft)) this.#pieces.get(name)!.own.uSoft.value = amount;
		const fibers = this.#pieces.get('fibers')!.mesh;
		fibers.frustumCulled = false;
		this.#pieces.get('gel')!.mesh.castShadow = false;
		this.#pieces.get('gel')!.mesh.renderOrder = 2;

		const fine = options.triangles > 500_000 ? 1 : options.triangles > 200_000 ? 0.65 : 0.4;
		const rope = (side: 1 | -1) => {
			const own = finish();
			own.uSoft.value = 1;
			const m = material(source, own, 'rope');
			options.dress?.(m);
			return new Rope(scene, m, own, this.#course, side, fine);
		};
		this.#ropes = [rope(-1), rope(1)];
		this.#cap = this.#add('cap', [disc(), disc(), disc()], source, 'plain');
		this.#contacts = {
			cable: new Contact(scene),
			pencil: new Contact(scene),
			coin: new Contact(scene),
			armored: new Contact(scene)
		};
		for (const c of Object.values(this.#contacts)) c.mesh.visible = false;
		this.#amplifier = new Amplifier(scene, {
			triangles: options.triangles,
			along: (s, out) => this.#course.point(s, out),
			ground: options.ground ?? (() => 0),
			...(options.dress && { dress: options.dress })
		});
		HALF_TURN.setFromAxisAngle(new Vector3(0, 1, 0), Math.PI);
	}

	#add(name: string, levels: BufferGeometry[], from: MeshStandardMaterial, kind: 'plain' | 'fibers'): Piece {
		const own = finish();
		const m = material(from, own, kind);
		this.#options.dress?.(m);
		const mesh = new Mesh(levels[0]!, m);
		mesh.castShadow = mesh.receiveShadow = true;
		mesh.customDepthMaterial = shadowOf(own, kind === 'fibers');
		mesh.visible = false;
		this.#scene.add(mesh);
		const piece = { mesh, levels, own, triangles: levels.map((g) => (g.getIndex()?.count ?? 0) / 3) };
		this.#pieces.set(name, piece);
		return piece;
	}

	/** A layer in one piece: what the model has under its name, and the copies of its wires. */
	#collect(model: Model, name: string, level: string): BufferGeometry {
		const own = version(model, name, level).geometry;
		const kit = KIT[name];
		if (!kit) return own;
		const list = [plain(own)];
		const turn = new Matrix4();
		kit.forEach(({ part, count, turn: start }, k) => {
			const source = version(model, part, level).geometry;
			const yarn = part.startsWith('yarn');
			for (let i = 0; i < count; i++) {
				const g = plain(source);
				const angle = start * DEG + (2 * Math.PI * i) / count;
				// No two ends were cut at the same place, and no two wires are equally bright.
				const back = chance(i, k + 1) * (yarn ? 0.0014 : name.startsWith('armored') ? 0.0007 : 0.00006);
				g.applyMatrix4(turn.makeRotationX(angle).setPosition(-back, 0, 0));
				const shade = g.getAttribute('color');
				const tone = 0.84 + 0.16 * chance(i, k + 5); // never above 1, which would wrap round to black
				for (let j = 0; j < shade.count; j++)
					shade.setXYZ(j, shade.getX(j) * tone, shade.getY(j) * tone, shade.getZ(j) * tone);
				list.push(g);
			}
		});
		const merged = mergeGeometries(list)!;
		for (const g of list) g.dispose();
		merged.computeBoundingSphere();
		this.#owned.push(merged);
		return merged;
	}

	/** Twelve fibers from the one in the model, loose in the gel, each with its color. */
	#fibers(model: Model, level: string): BufferGeometry {
		const source = version(model, 'fiber', level).geometry;
		const { places, tints } = LAYOUT.fibers;
		const tint = new Color();
		const list = places.map(([y, z], i) => {
			const g = plain(source);
			const n = g.getAttribute('position').count;
			const bend = new Float32Array(n * 4);
			// Away from the middle, so that none crosses another.
			const angle = Math.atan2(z!, y!) + 0.5 * (chance(i, 3) - 0.5);
			// The first stays nearly straight: it is the one that will be looked at.
			const far = i === 0 ? 0.05 : 0.45 + 0.75 * chance(i, 4);
			const short = i === 0 ? -0.0002 : 0.0012 * chance(i, 6);
			const shade = g.getAttribute('color');
			tint.set(tints[i]!);
			for (let j = 0; j < n; j++) {
				bend.set([Math.cos(angle) * far, Math.sin(angle) * far, short, i], j * 4);
				// The glass in the cut end keeps its own pale color.
				if (shade.getZ(j) > shade.getX(j) + 0.02) continue;
				shade.setXYZ(j, shade.getX(j) * tint.r, shade.getY(j) * tint.g, shade.getZ(j) * tint.b);
			}
			g.translate(0, y!, z!);
			g.setAttribute('aBend', new BufferAttribute(bend, 4));
			return g;
		});
		const merged = mergeGeometries(list)!;
		for (const g of list) g.dispose();
		this.#owned.push(merged);
		return merged;
	}

	/** Position of the front of a layer along the axis, from the cut face of the sheath. */
	front(id: LayerId): number {
		return this.#front.get(id) ?? 0;
	}

	get visible(): boolean {
		return this.#shown > 0;
	}

	/** Triangles on show, for the budget. */
	get triangles(): number {
		let sum = this.#amplifier.triangles;
		for (const { mesh } of this.#pieces.values())
			if (mesh.visible) sum += (mesh.geometry.getIndex()?.count ?? 0) / 3;
		for (const rope of this.#ropes) if (rope.mesh.visible) sum += rope.mesh.geometry.drawRange.count / 3;
		return sum;
	}

	/** Sets `tip` for a state without drawing anything, for what joins the cable in the same frame. */
	stand(state: SubseaState): void {
		this.#frame(state);
	}

	update(view: View, state: SubseaState): void {
		const { place } = this.#options;
		const near = view.position.distanceTo(place.origin) < 4000;
		this.#shown = near ? saturate(state.presence) : 0;
		const on = this.#shown > 0.002;
		for (const { mesh } of this.#pieces.values()) mesh.visible = false;
		for (const c of Object.values(this.#contacts)) c.mesh.visible = false;
		for (const rope of this.#ropes) rope.mesh.visible = false;
		this.#frame(state);
		this.#amplifier.update(view, place, on ? this.#shown * state.amplifier : 0, state.dust);
		if (!on) return;

		const px = LAYOUT.diameter / view.metresPerPixel();
		const low = this.#options.triangles < 200_000;
		const level = px > FINE * view.dpr ** -0.5 && !low ? 0 : px > MEDIUM ? 1 : 2;
		const solid = this.#shown;
		const open = saturate(state.opened);
		const cut = saturate(state.cut);
		const up = _up.set(0, 1, 0).applyQuaternion(_q.copy(this.#turn).invert());

		// The end that stays, then the half that goes.
		this.#ropes[0].lay(this.#at, this.#turn, state.lift);
		const away = cut * cut * 1.4;
		this.#ropes[1].lay(this.#at, this.#turn, 0, cut > 0.001 ? away : 0);
		const gone = 1 - smoothstep(0.45, 0.95, cut);
		this.#ropes.forEach((rope, i) => {
			const { own, mesh } = rope;
			own.uSolid.value = solid * (i ? gone : 1);
			own.uDust.value = state.dust;
			own.uQuiet.value = this.#quiet('sheath', state);
			own.uThin.value = (0.6 * view.metresPerPixel(1)) / view.dpr;
			mesh.visible = own.uSolid.value > 0.002;
			view.place(mesh, place.origin, place.quat, view.nearUnit);
		});
		if (cut > 0.001 && gone > 0.002) {
			const end = this.#course.point(away, _a);
			const along = this.#course.tangent(away, _b);
			this.#show('cap', level, end, _q.setFromUnitVectors(X, along).multiply(HALF_TURN), view, solid * gone);
		}

		for (let i = 0; i < LAYER_IDS.length; i++) {
			const id = LAYER_IDS[i]!;
			const front = this.#front.get(id)!;
			// While the cable is whole nothing inside it can be seen.
			if (i > 0 && cut < 0.001) continue;
			_a.set(front, 0, 0).applyQuaternion(this.#turn).add(this.#at);
			const piece = this.#show(id, level, _a, this.#turn, view, solid);
			const { own } = piece;
			own.uQuiet.value = this.#quiet(id, state);
			own.uUp.value.copy(up);
			own.uDust.value = i === 0 ? state.dust : 0;
			const outer = LAYER_IDS[i - 1];
			if (outer) {
				const mouth = this.#front.get(outer)! - front;
				own.uMouth.value.set(i === 5 ? -10 : mouth, LAYERS[id].outer + 0.0006);
			}
			const inner = LAYER_IDS[i + 1];
			if (inner) {
				const gap = this.#front.get(inner)! - front;
				const left = gap - LAYERS[inner].piece;
				own.uChild.value.set(
					LAYERS[inner].outer,
					smoothstep(0, 0.002, gap) * (1 - smoothstep(-0.002, 0.004, left))
				);
			}
		}
		const fibers = this.#pieces.get('fibers')!.own;
		const gel = this.#front.get('gel')! - this.#front.get('fibers')!;
		// Seen as close as one of them, they would throw the shadow of a whole cable.
		this.#pieces.get('fibers')!.mesh.castShadow = view.dist > 0.05;
		fibers.uSplay.value.set(5 * smoothstep(0.12, 0.75, open), gel);
		// The gel is clear: it gets dark where they go into the tube.
		fibers.uMouth.value.set(this.#front.get('tube')! - this.#front.get('fibers')! - 0.0003, 0.0004);
		fibers.uWithout.value = this.without;

		// The type with armor is large: devices with less power get its next version.
		const other = this.#options.triangles > 500_000 ? level : Math.max(1, level);
		this.#beside(view, state, other, solid, up);
	}

	/** Pencil, coin and armored cable, each on the ground beside the cable. */
	#beside(view: View, state: SubseaState, level: number, solid: number, up: Vector3): void {
		const compare = saturate(state.compare);
		const { place } = this.#options;
		const pool = (
			c: Contact,
			x: number,
			z: number,
			turn: number,
			hx: number,
			hz: number,
			reach: number,
			k: number
		) => {
			c.mesh.visible = k > 0.004;
			if (!c.mesh.visible) return;
			this.#world(_c.set(x, 0.00004, z), _c);
			view.place(c.mesh, _c, _q2.copy(place.quat).multiply(_q.setFromAxisAngle(UP, turn)), view.nearUnit);
			c.set(hx, hz, reach, k);
		};
		if (compare > 0.002) {
			const { pencil, coin } = LAYOUT;
			// They come down the last millimetres, one after the other.
			const p = easeInOut(saturate(compare * 1.35));
			const c = easeInOut(saturate(compare * 1.35 - 0.35));
			_q.setFromAxisAngle(X, 0.5);
			this.#show(
				'pencil',
				level,
				_a.set(pencil.place.x, pencil.across / 2 + 0.018 * (1 - p), pencil.place.z),
				_q.identity(),
				view,
				solid * smoothstep(0, 0.5, p)
			).own.uUp.value.copy(UP);
			this.#show(
				'coin',
				level,
				_a.set(coin.place.x, 0.018 * (1 - c), coin.place.z),
				_q.setFromAxisAngle(UP, coin.place.turn * DEG),
				view,
				solid * smoothstep(0, 0.5, c)
			).own.uUp.value.copy(UP);
			pool(
				this.#contacts.pencil,
				pencil.place.x - pencil.length / 2 - 0.004,
				pencil.place.z,
				0,
				pencil.length / 2 - 0.006,
				pencil.across / 2,
				0.005,
				0.5 * p * solid
			);
			pool(
				this.#contacts.coin,
				coin.place.x,
				coin.place.z,
				0,
				coin.diameter * 0.32,
				coin.diameter * 0.32,
				0.0045,
				0.5 * c * solid
			);
		}
		// Under the lying cable the shadow map sees hardly anything. In the sea the mud does this itself.
		const lying = (1 - smoothstep(0, 0.5, state.lift)) * (1 - saturate(state.dust));
		const right = 1 - smoothstep(0, 0.06, state.cut);
		pool(
			this.#contacts.cable,
			(right - 1) / 2,
			0,
			0,
			(right + 1) / 2,
			LAYOUT.diameter * 0.36,
			0.008,
			0.55 * lying * solid
		);
		const armored = saturate(state.armored);
		if (armored > 0.002) {
			const { place: at, diameter } = ARMORED;
			const come = easeInOut(saturate(armored / 0.45));
			const out = easeInOut(saturate((armored - 0.35) / 0.65));
			const height = diameter / 2;
			_b.set(at.x, height, at.z - 0.05 * (1 - come));
			ARMOR_IDS.forEach((id, i) => {
				const { closed, stepped } = ARMORED.layers[id].front;
				const front = lerp(closed, stepped, out);
				this.#front.set(id, front);
				const { own } = this.#show(
					id,
					level,
					_a.copy(_b).setX(_b.x + front),
					_q.identity(),
					view,
					solid * smoothstep(0, 0.8, come)
				);
				own.uUp.value.copy(up);
				own.uQuiet.value = this.#quiet(id, state);
				const outer = ARMOR_IDS[i - 1];
				if (outer) own.uMouth.value.set(this.#front.get(outer)! - front, 0.006);
			});
			pool(this.#contacts.armored, at.x - 0.045, _b.z, 0, 0.045, height * 0.5, 0.02, 0.5 * come * solid);
		}
	}

	#quiet(id: string, state: SubseaState): number {
		if (!state.layer || state.accent <= 0) return 0;
		const spoken = state.layer === id || (state.layer === 'wires' && id.startsWith('wires-'));
		return spoken ? 0 : saturate(state.accent);
	}

	#show(name: string, level: number, at: Vector3, quat: Quaternion, view: View, solid: number): Piece {
		const piece = this.#pieces.get(name)!;
		const { mesh, levels, own } = piece;
		mesh.geometry = levels[level]!;
		mesh.visible = solid > 0.002;
		own.uSolid.value = solid;
		const { place } = this.#options;
		this.#world(at, _p);
		view.place(mesh, _p, _q2.copy(place.quat).multiply(quat), view.nearUnit);
		return piece;
	}

	/** From the metres of the place to those of the planet. */
	#world(local: Vector3, out: Vector3): Vector3 {
		const { origin, quat } = this.#options.place;
		return out.copy(local).applyQuaternion(quat).add(origin);
	}

	/** Where the cut face stands and what way it looks, and where the layers are. */
	#frame(state: SubseaState): void {
		const lift = easeInOut(saturate(state.lift));
		this.#course.point(0, this.#at);
		this.#course.tangent(0, _b);
		this.#at.y = lerp(this.#at.y, EXHIBIT.height, lift);
		_q.setFromUnitVectors(X, _b);
		// Towards +z is a negative turn about the vertical.
		_q2.setFromAxisAngle(UP, -EXHIBIT.turn * DEG).multiply(_e.setFromAxisAngle(Z, EXHIBIT.tilt * DEG));
		this.#turn.copy(_q).slerp(_q2, lift);
		for (const id of LAYER_IDS) {
			const { closed, stepped, apart } = LAYERS[id].front;
			// From the middle outwards: what is innermost starts first and goes farthest.
			const i = LAYER_IDS.indexOf(id);
			const late = (LAYER_IDS.length - 1 - i) * 0.035;
			const a = easeInOut(saturate((state.opened * 2 - late) / (1 - late)));
			const b = easeInOut(saturate((state.opened * 2 - 1 - late) / (1 - late)));
			this.#front.set(id, lerp(lerp(closed, stepped, a), apart, b));
		}
		const { origin, quat } = this.#options.place;
		_a.set(this.#front.get('fibers')!, 0, 0).applyQuaternion(this.#turn).add(this.#at);
		this.tip.origin.copy(_a).applyQuaternion(quat).add(origin);
		this.tip.quat.copy(quat).multiply(this.#turn);
	}

	/** A point to attach a name to, in metres of the planet, as of the last update. */
	anchor(id: AnchorId, out: Vector3): Vector3 {
		const R = LAYOUT.diameter / 2;
		if (id === 'amplifier') return this.#world(this.#amplifier.anchor(out), out);
		if (id === 'pencil') {
			const { place, across } = LAYOUT.pencil;
			return this.#world(out.set(place.x - 0.06, across, place.z), out);
		}
		if (id === 'coin') {
			const { place, thickness, diameter } = LAYOUT.coin;
			return this.#world(out.set(place.x + diameter / 2, thickness, place.z), out);
		}
		if (id.startsWith('armored')) {
			const { place, diameter, layers } = ARMORED;
			out.set(place.x - 0.03, diameter, place.z);
			if (id !== 'armored') {
				const layer = layers[id as ArmorId];
				const radius = 'outer' in layer ? layer.outer : layer.at + layer.radius;
				out.set(place.x + (this.#front.get(id) ?? 0) - 0.005, diameter / 2 + radius, place.z);
			}
			return this.#world(out, out);
		}
		if (id === 'wires') return this.anchor('wires-inner', out);
		if (id === 'cut') out.set(0, 0, 0);
		else if (id.startsWith('face-')) {
			const [y, z] = FACE[id.slice(5) as FaceId];
			out.set(0.0001, y, z);
		} else if (id === 'near') out.set(-0.02, 0, R);
		else if (id === 'far') out.set(-0.02, 0, -R);
		else {
			const layer = LAYERS[id as LayerId];
			const angle = layer.label.angle * DEG;
			const x = (this.#front.get(id) ?? 0) + layer.label.x;
			out.set(x, Math.sin(angle) * layer.outer, Math.cos(angle) * layer.outer);
		}
		out.applyQuaternion(this.#turn).add(this.#at);
		return this.#world(out, out);
	}

	dispose(): void {
		for (const { mesh } of this.#pieces.values()) {
			mesh.removeFromParent();
			mesh.material.dispose();
			mesh.customDepthMaterial?.dispose();
		}
		for (const g of this.#cap.levels) g.dispose();
		this.#amplifier.dispose();
		for (const g of this.#owned) g.dispose();
		for (const rope of this.#ropes) rope.dispose();
		for (const c of Object.values(this.#contacts)) c.dispose();
	}
}

const UP = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();
const _p = new Vector3();
const _up = new Vector3();
const _q = new Quaternion();
const _q2 = new Quaternion();
const _e = new Quaternion();

/** Sharp at a low angle, repeated along the cable. */
function grade(map: Texture): void {
	map.wrapS = RepeatWrapping;
	map.anisotropy = 8;
	map.needsUpdate = true;
}

/** A copy that can be changed, with every attribute that the others have. */
function plain(source: BufferGeometry): BufferGeometry {
	const g = new BufferGeometry();
	for (const key of ['position', 'normal', 'uv'])
		g.setAttribute(key, (source.getAttribute(key) as BufferAttribute).clone());
	const n = source.getAttribute('position').count;
	const color = source.getAttribute('color') as BufferAttribute | undefined;
	g.setAttribute(
		'color',
		color ? color.clone() : new BufferAttribute(new Uint8Array(n * 3).fill(255), 3, true)
	);
	g.setIndex((source.getIndex() as BufferAttribute).clone());
	return g;
}

/** The other cut face, which is never looked at closely. */
function disc(): BufferGeometry {
	const sides = 32;
	const g = new BufferGeometry();
	const p = [0, 0, 0];
	const uv = [0.25, 0.75];
	const r = LAYOUT.diameter / 2;
	for (let i = 0; i <= sides; i++) {
		const a = (2 * Math.PI * i) / sides;
		p.push(0, Math.cos(a) * r, Math.sin(a) * r);
		uv.push(
			(SECTION.x + SECTION.n * (0.5 + (Math.sin(a) * r) / SECTION.mm)) / BAND.size,
			(SECTION.y + SECTION.n * (0.5 - (Math.cos(a) * r) / SECTION.mm)) / BAND.size
		);
	}
	const n = sides + 2;
	g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
	g.setAttribute(
		'normal',
		new BufferAttribute(
			new Float32Array(n * 3).map((_, i) => (i % 3 ? 0 : 1)),
			3
		)
	);
	g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
	g.setAttribute('color', new BufferAttribute(new Uint8Array(n * 3).fill(255), 3, true));
	g.setIndex(Array.from({ length: sides }, (_, i) => [0, i + 1, i + 2]).flat());
	return g;
}

/** The line on which the axis of the cable lies, measured along itself from the cut. */
class Course {
	readonly #s: number[] = [];
	readonly #p: Vector3[] = [];

	constructor(points: readonly (readonly number[])[], ground: (x: number, z: number) => number) {
		const xs = points.map((p) => p[0]!);
		const z = smooth(points);
		// Close together near the cut, farther apart with distance.
		const steps: number[] = [0];
		for (let d = 0.02; d < REACH * 1.2; d *= 1.045) steps.push(d);
		const all = [
			...steps
				.slice(1)
				.reverse()
				.map((d) => -d),
			...steps
		];
		const lie = (x: number) => new Vector3(x, 0, z(x));
		for (const x of all) {
			if (x < xs[0]! || x > xs.at(-1)!) continue;
			const p = lie(x);
			// Too stiff to follow every grain: it sinks into small heaps and bridges small hollows.
			for (const d of [-0.3, -0.15, 0, 0.15, 0.3]) p.y += ground(p.x + d, z(p.x + d)) / 5;
			p.y += GROUND.rest;
			this.#p.push(p);
		}
		const zero = this.#p.findIndex((p) => p.x === 0);
		let s = 0;
		this.#s.length = this.#p.length;
		this.#s[zero] = 0;
		for (let i = zero + 1; i < this.#p.length; i++) this.#s[i] = s += this.#p[i]!.distanceTo(this.#p[i - 1]!);
		s = 0;
		for (let i = zero - 1; i >= 0; i--) this.#s[i] = s -= this.#p[i]!.distanceTo(this.#p[i + 1]!);
	}

	get from(): number {
		return this.#s[0]!;
	}

	get to(): number {
		return this.#s.at(-1)!;
	}

	#find(s: number): number {
		let lo = 0;
		let hi = this.#s.length - 2;
		while (lo < hi) {
			const mid = (lo + hi + 1) >> 1;
			if (this.#s[mid]! <= s) lo = mid;
			else hi = mid - 1;
		}
		return lo;
	}

	#slope(i: number, out: Vector3): Vector3 {
		const a = Math.max(0, i - 1);
		const b = Math.min(this.#p.length - 1, i + 1);
		return out
			.copy(this.#p[b]!)
			.sub(this.#p[a]!)
			.divideScalar(this.#s[b]! - this.#s[a]!);
	}

	readonly #m0 = new Vector3();
	readonly #m1 = new Vector3();

	point(s: number, out: Vector3): Vector3 {
		const i = this.#find(s);
		const h = this.#s[i + 1]! - this.#s[i]!;
		const t = clamp((s - this.#s[i]!) / h, 0, 1);
		return hermite(
			this.#p[i]!,
			this.#slope(i, this.#m0),
			this.#p[i + 1]!,
			this.#slope(i + 1, this.#m1),
			h,
			t,
			out
		);
	}

	tangent(s: number, out: Vector3): Vector3 {
		const e = 0.004;
		this.point(s + e, out).sub(this.point(s - e, _t));
		return out.normalize();
	}
}
const _t = new Vector3();

function hermite(
	p0: Vector3,
	m0: Vector3,
	p1: Vector3,
	m1: Vector3,
	h: number,
	t: number,
	out: Vector3
): Vector3 {
	const t2 = t * t;
	const t3 = t2 * t;
	return out
		.copy(p0)
		.multiplyScalar(2 * t3 - 3 * t2 + 1)
		.addScaledVector(m0, (t3 - 2 * t2 + t) * h)
		.addScaledVector(p1, -2 * t3 + 3 * t2)
		.addScaledVector(m1, (t3 - t2) * h);
}

/**
 * A curve through the points of the course without corners (Catmull-Rom with uneven steps). The same
 * as in src/lib/ocean/way.ts, which digs the trough for the cable along it.
 */
function smooth(points: readonly (readonly number[])[]): (x: number) => number {
	const at = (i: number) => points[clamp(i, 0, points.length - 1)]! as readonly [number, number];
	const slope = (i: number) => (at(i + 1)[1] - at(i - 1)[1]) / (at(i + 1)[0] - at(i - 1)[0]);
	return (x) => {
		let i = 0;
		while (i < points.length - 2 && x > at(i + 1)[0]) i++;
		const [x0, z0] = at(i);
		const [x1, z1] = at(i + 1);
		const h = x1 - x0;
		const t = (x - x0) / h;
		const m0 = slope(i) * h;
		const m1 = slope(i + 1) * h;
		return z0 + t * (m0 + t * (3 * (z1 - z0) - 2 * m0 - m1 + t * (2 * (z0 - z1) + m0 + m1)));
	};
}

/** One half of the cable, from the modelled end into the distance. */
class Rope {
	readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
	readonly own: Finish;
	readonly #course: Course;
	readonly #side: 1 | -1;
	readonly #sides: number;
	readonly #along: number[] = [];
	#key = '';

	constructor(
		scene: Scene,
		m: MeshStandardMaterial,
		own: Finish,
		course: Course,
		side: 1 | -1,
		fine: number
	) {
		this.own = own;
		this.#course = course;
		this.#side = side;
		this.#sides = Math.max(12, 2 * Math.round(28 * fine));
		// The other half covers the edge of the cut as long as the cable is whole.
		const from = side < 0 ? SHEATH.piece : -0.0004;
		const to = (side < 0 ? -course.from : course.to) - 0.01;
		// Short where the raised end bends, longer and longer after that.
		for (let s = from, step = 0.012 / fine; s < to; s += step) {
			this.#along.push(s);
			if (s > LEAVES) step = Math.max(step, (0.05 * s) / fine);
			else step = Math.min(0.04 / fine, step * 1.15);
		}
		this.#along.push(to);
		const rings = this.#along.length;
		const row = this.#sides + 2; // the band goes round twice, so there are two seams
		const g = new BufferGeometry();
		const position = new BufferAttribute(new Float32Array(rings * row * 3), 3).setUsage(DynamicDrawUsage);
		const normal = new BufferAttribute(new Float32Array(rings * row * 3), 3).setUsage(DynamicDrawUsage);
		const uv = new Float32Array(rings * row * 2);
		const index: number[] = [];
		const half = this.#sides / 2;
		for (let i = 0; i < rings; i++)
			for (let k = 0; k < row; k++) {
				const around = k <= half ? k / half : (k - half - 1) / half;
				const o = (i * row + k) * 2;
				uv[o] = (side * this.#along[i]!) / BAND.length + 1;
				uv[o + 1] = (BAND.top + around * BAND.rows) / BAND.size;
				if (i && k < row - 1 && k !== half) {
					const a = (i - 1) * row + k;
					const b = i * row + k;
					if (side < 0) index.push(a, b, b + 1, a, b + 1, a + 1);
					else index.push(a, b + 1, b, a, a + 1, b + 1);
				}
			}
		g.setAttribute('position', position);
		g.setAttribute('normal', normal);
		g.setAttribute('uv', new BufferAttribute(uv, 2));
		g.setAttribute('color', new BufferAttribute(new Uint8Array(rings * row * 3).fill(255), 3, true));
		g.setIndex(index);
		g.setDrawRange(0, index.length);
		this.mesh = new Mesh(g, m);
		this.mesh.castShadow = this.mesh.receiveShadow = true;
		this.mesh.customDepthMaterial = shadowOf(own);
		this.mesh.frustumCulled = false;
		scene.add(this.mesh);
	}

	/**
	 * @param at and turn: the cut face in the metres of the place
	 * @param lift 0 the end lies on the course
	 * @param away metres by which this half has gone along its course
	 */
	lay(at: Vector3, turn: Quaternion, lift: number, away = 0): void {
		const key = lift > 0 ? `${at.x},${at.y},${at.z},${turn.y},${turn.z},${turn.w}` : `lying ${away}`;
		if (key === this.#key) return;
		this.#key = key;
		const position = this.mesh.geometry.getAttribute('position') as BufferAttribute;
		const normal = this.mesh.geometry.getAttribute('normal') as BufferAttribute;
		const row = this.#sides + 2;
		const half = this.#sides / 2;
		const centre = _c;
		const forward = _f.copy(X).applyQuaternion(turn);
		const leaves = this.#course.point(-LEAVES, new Vector3());
		const leaving = this.#course.tangent(-LEAVES, new Vector3());
		const straight = EXHIBIT.straight;
		const back = new Vector3().copy(at).addScaledVector(forward, -straight);
		const where = (s: number, out: Vector3) => {
			this.#course.point(this.#side * s + away, out);
			if (this.#side > 0 || s > LEAVES) return out;
			if (s <= straight) _r.copy(at).addScaledVector(forward, -s);
			else {
				const h = LEAVES - straight;
				hermite(leaves, leaving, back, forward, h, (LEAVES - s) / h, _r);
				// Never below the ground, but without a step where it comes down.
				_r.y += Math.max(0, out.y - _r.y) * smoothstep(straight, straight + 0.35, s);
			}
			return out.copy(_r);
		};
		const ahead = new Vector3();
		const side = new Vector3();
		const up = new Vector3();
		for (let i = 0; i < this.#along.length; i++) {
			const s = this.#along[i]!;
			where(s, centre);
			const e = Math.max(0.003, s * 0.002);
			where(Math.max(0, s - e), ahead)
				.sub(where(s + e, _r2))
				.normalize();
			if (this.#side > 0) ahead.negate();
			// Without twist: the upper side stays up. Same order of angles as in the model.
			side.crossVectors(ahead, UP).normalize();
			up.crossVectors(side, ahead);
			for (let k = 0; k < row; k++) {
				const a = (2 * Math.PI * (k <= half ? k : k - 1)) / this.#sides;
				const c = Math.cos(a);
				const z = Math.sin(a);
				const nx = up.x * c + side.x * z;
				const ny = up.y * c + side.y * z;
				const nz = up.z * c + side.z * z;
				const r = SHEATH.outer + (this.#side > 0 ? 0.00003 : 0);
				const o = i * row + k;
				position.setXYZ(o, centre.x + nx * r, centre.y + ny * r, centre.z + nz * r);
				normal.setXYZ(o, nx, ny, nz);
			}
		}
		position.needsUpdate = normal.needsUpdate = true;
	}

	dispose(): void {
		this.mesh.removeFromParent();
		this.mesh.geometry.dispose();
		this.mesh.material.dispose();
		this.mesh.customDepthMaterial?.dispose();
	}
}
const _f = new Vector3();
const _r = new Vector3();
const _r2 = new Vector3();
