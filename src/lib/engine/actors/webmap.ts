/**
 * Maps and networks of "How data travels": what a good atlas shows on the way down from
 * space to a city, and the invented networks above it.
 *
 * Everything lies in the far layer, on top of the globe and its ground patch, in metres of
 * the neighbourhood. Two sheets paint finer relief, water and built-up areas; three sets of
 * ribbons are rivers and roads, which come and go with the scale; one set of ribbons is
 * every link in both of its shapes (`travel/topology.ts`), which the graphics card turns
 * into each other. Nothing is built while anything moves.
 */
import {
	BufferAttribute,
	BufferGeometry,
	Color,
	DataTexture,
	FloatType,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	Mesh,
	NearestFilter,
	RGBAFormat,
	type Scene,
	ShaderMaterial,
	type Texture,
	Vector2,
	Vector3,
	Vector4
} from 'three';
import { EARTH_RADIUS } from '../../physics/facts';
import { inQuarter, QUARTER, QUARTER_LAT, QUARTER_LON } from '../../travel/place';
import {
	EXCHANGE,
	FABRIC_RADIUS,
	geoToLocal,
	DISTRICTS,
	lag,
	linkLook,
	LINKS,
	LOS_ANGELES,
	METRO,
	METRO_SHAPES,
	metroLook,
	type NetworkId,
	node,
	nodeLook,
	NODES,
	planeToLocal,
	PORTS,
	type Shape,
	SHAPES,
	SHORE_SHAPE,
	TAIPEI,
	type Web,
	WEB_ROUTE_IDS,
	WEB_ROUTES,
	webPath
} from '../../travel/topology';
import { SITE_LAT, SITE_LON } from '../../world/layout';
import { clamp, DEG, lerp, loglerp, saturate, smoothstep } from '../../world/math';
import { asset } from '../assets';
import { color } from '../palette';
import type { TierSpec } from '../quality';
import { RIBBON } from '../shaders/line';
import { GLOBE_LIGHT, SURFACE_PARS } from '../shaders/surface';
import { flatGray, loadMap } from '../textures';
import type { View } from '../view';

/** Boxes of the maps made by scripts/data/build_travel_maps.py: west, south, east, north. */
const TAIWAN = [119.2, 21.7, 122.3, 25.5] as const;
const CITY = [121.2, 24.86, 121.8, 25.24] as const;
/** Box of the finest relief of the globe, which the sheet of Taiwan leaves alone. */
const BASIN = [121.0, 24.65, 122.1, 25.45] as const;
const DEGREE = 111_194.93;
const SQUEEZE = Math.cos(QUARTER_LAT * DEG);
const radians = (b: readonly number[]) => new Vector4(b[0]! * DEG, b[1]! * DEG, b[2]! * DEG, b[3]! * DEG);

/** Between these altitudes the maps come into view. */
const HIGHEST = 1.9e6;
const ALL_THERE = 9e5;

/**
 * Lines of the map. Each is there between two scales, in metres per pixel, and fades by
 * the second number of each pair; widths are in pixels.
 */
const CLASSES = {
	'island/river': { width: 1, ink: 0.6, tint: 1, coarse: [900, 1800], fine: [12, 5] },
	'island/motorway': { width: 1.15, ink: 0.5, tint: 0, coarse: [420, 900], fine: [9, 4] },
	'island/main': { width: 0.8, ink: 0.36, tint: 0, coarse: [230, 420], fine: [9, 4] },
	'city/motorway': { width: 1.5, ink: 0.55, tint: 0, coarse: [420, 900], fine: [0, 0] },
	'city/main': { width: 1.05, ink: 0.46, tint: 0, coarse: [150, 300], fine: [0, 0] },
	'city/second': { width: 0.85, ink: 0.36, tint: 0, coarse: [42, 90], fine: [0, 0] },
	'streets/third': { width: 0.75, ink: 0.34, tint: 0, coarse: [15, 30], fine: [0, 0] },
	'streets/small': { width: 0.65, ink: 0.3, tint: 0, coarse: [6.5, 12], fine: [0, 0] },
	'streets/lane': { width: 0.55, ink: 0.24, tint: 0, coarse: [3, 5], fine: [0, 0] }
} as const;
type ClassName = keyof typeof CLASSES;

/** Length of the pulse with its tail in CSS pixels, as in the neighbourhood. */
const PULSE = 150;
export const pulseLength = (view: View): number =>
	PULSE * clamp(Math.min(view.width, view.height) / 800, 0.62, 1.1);

export const NETWORK_COLOURS: Record<NetworkId, string> = {
	// The signal is the full blue; the network it runs through is a little lighter.
	a: '#4a72ea',
	b: '#3e8e8a',
	c: '#7257d5',
	d: '#4a4f54',
	e: '#7c8388',
	f: '#23282b'
};

/** The network of the city belongs to the visitor's provider; only one way in it is theirs. */
const METRO_INK = new Color('#7d99e6');

// ── Shaders ─────────────────────────────────────────────────────────────────

/** Height of the ground, as the patch of the globe has it: only around Taipei, level at its middle. */
const TERRAIN = /* glsl */ `
uniform sampler2D uTerrain;
uniform vec4 uBasin;
uniform vec2 uHere, uLevel;
/** @param at metres east and north of the neighbourhood */
float terrain(vec2 at) {
	vec2 ll = uHere + at / vec2(${(EARTH_RADIUS * SQUEEZE).toFixed(1)}, ${EARTH_RADIUS.toFixed(1)});
	vec2 uv = (ll - uBasin.xy) / (uBasin.zw - uBasin.xy);
	vec2 edge = min(uv, 1.0 - uv);
	float k = smoothstep(0.0, 0.06, min(edge.x, edge.y));
	float h = max(textureLod(uTerrain, uv, 0.0).r * 2.0 - 1.0, 0.0);
	return h * h * 9000.0 * k * smoothstep(2.6e-4, 8.0e-4, length(at - uLevel) / ${EARTH_RADIUS.toFixed(1)});
}
`;

/** Clear paper behind the text, haze in the distance, and the hole for the neighbourhood. */
const SCENE = /* glsl */ `
uniform vec2 uWindow;
uniform vec4 uMargin;
uniform vec3 uHole;             // from, to in metres, strength
uniform float uHazeAt, uPresence, uVeil;
float behindText() {
	vec2 at = gl_FragCoord.xy / uWindow;
	float across = uMargin.x > 0.5 ? 1.0 - at.y : at.x;
	return (1.0 - smoothstep(uMargin.y, uMargin.z, across)) * uMargin.w;
}
float clear(float metres) { return exp(-pow(metres / uHazeAt, 2.0)); }
float around(float radius) { return 1.0 - uHole.z * (1.0 - smoothstep(uHole.x, uHole.y, radius)); }
float inkAt(float edge, float halfWidth) {
	return clamp(halfWidth + 0.5 - abs(edge), 0.0, 1.0) * min(halfWidth * 2.0, 1.0);
}
`;

/** The signal on a ribbon, the same as on the cables of the neighbourhood. Needs `vEdge`, `uBlue`, `uDpr`. */
export const PULSE_PARS = /* glsl */ `
/** Brightness x behind the head, for a tail of this length; y is the short bright part. */
vec2 pulse(float x, float tail) {
	float head = tail * 0.07;
	float rise = smoothstep(-head, 0.0, x), fade = clamp(1.0 - x / tail, 0.0, 1.0);
	float core = (x - head * 0.9) / (tail * 0.12);
	return vec2(rise * fade * sqrt(fade), rise * exp(-core * core));
}
/** @param line strength of the trace behind it */
vec4 signal(vec2 lit, float line) {
	float wide = uDpr * (mix(1.2, 3.1, lit.x) + lit.y * 0.7);
	float body = clamp(wide + 0.5 - abs(vEdge), 0.0, 1.0) * smoothstep(0.0, 0.35, lit.x);
	float trace = clamp(1.35 * uDpr + 0.5 - abs(vEdge), 0.0, 1.0) * line;
	float glow = 0.42 * lit.y * pow(max(1.0 - abs(vEdge) / (10.5 * uDpr), 0.0), 2.0);
	float middle = lit.y * (1.0 - smoothstep(wide * 0.1, wide * 0.62, abs(vEdge)));
	return vec4(mix(uBlue, vec3(0.82, 0.88, 1.0), middle * 0.62), max(max(body, trace), glow));
}
`;

// ── The actor ───────────────────────────────────────────────────────────────

interface Header {
	origin: [number, number];
	levels: {
		name: string;
		grid: number;
		classes: { name: string; lines: number; points: number; bytes: number[] }[];
	}[];
}

export class WebMap {
	readonly #scene: Scene;
	readonly #tier: TierSpec;
	readonly #onLoad: () => void;
	readonly #textures: Texture[] = [];
	readonly #sheets: Mesh[] = [];
	readonly #roads: { mesh: Mesh; classes: ClassName[] }[] = [];
	readonly #links: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #shadow: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #nodes: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #fabric: Mesh<BufferGeometry, ShaderMaterial>;
	readonly #pulse: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	/** One row per link, then per line of the city, then per node: ink, grown, strong, stem. */
	readonly #looks: DataTexture;
	readonly #uniforms;
	#loading: Promise<void> | null = null;
	#arrived = 0;
	#loaded = false;
	#disposed = false;
	readonly #at = new Vector3();

	constructor(scene: Scene, tier: TierSpec, onLoad: () => void = () => {}) {
		this.#scene = scene;
		this.#tier = tier;
		this.#onLoad = onLoad;
		const neutral = flatGray(128);
		this.#textures.push(neutral);
		const map = () => ({ value: neutral as Texture });
		const rows = LINKS.length + 1 + METRO.length + NODES.length + 2 + DISTRICTS.length;
		this.#looks = new DataTexture(new Float32Array(rows * 4), rows, 1, RGBAFormat, FloatType);
		this.#looks.minFilter = this.#looks.magFilter = NearestFilter;
		this.#uniforms = {
			uViewport: { value: new Vector2(1, 1) },
			uWindow: { value: new Vector2(1, 1) },
			uDpr: { value: 1 },
			uUnit: { value: 1 },
			uMargin: { value: new Vector4(0, 0, 0.1, 0) },
			uHole: { value: new Vector3(0, 1, 0) },
			uHazeAt: { value: 1e9 },
			uPresence: { value: 0 },
			uVeil: { value: 0 },
			uPaper: { value: color('paper') },
			uInkColour: { value: color('coast') },
			uBlue: { value: color('data') },
			uShallow: { value: color('shallow') },
			uDeep: { value: color('deep') },
			uTerrain: map(),
			uBasin: { value: radians(BASIN) },
			uHere: { value: new Vector2(QUARTER_LON * DEG, QUARTER_LAT * DEG) },
			uLevel: {
				value: new Vector2((SITE_LON - QUARTER_LON) * DEGREE * SQUEEZE, (SITE_LAT - QUARTER_LAT) * DEGREE)
			},
			uLooks: { value: this.#looks },
			uLogical: { value: 0 },
			uLand: { value: color('land') },
			// The sheet of Taiwan is painted by the same rules as the globe.
			uCoast0: map(),
			uRelief0: map(),
			uHeight0: map(),
			uCoast1: map(),
			uRelief1: map(),
			uHeight1: map(),
			uCoast2: map(),
			uRelief2: map(),
			uHeight2: map(),
			uCoastD: map(),
			uBox1: { value: radians(TAIWAN) },
			uBox2: { value: radians(BASIN) },
			uBoxD: { value: new Vector4(0, 0, 1, 1) },
			uInset: { value: new Vector2(1, 0) },
			uDetail: { value: 0 },
			uHigh: { value: color('high') },
			uIce: { value: color('ice') },
			uCoastInk: { value: color('coast') },
			uGrid: { value: color('grid') },
			uReliefGain: { value: 1.15 },
			uGraticule: { value: 0 },
			uInk: { value: 0.62 },
			uHaze: { value: color('haze') },
			uLight: { value: new Vector3(0, 1, 0) },
			uCam: { value: new Vector3() },
			uShade: { value: 0 },
			uBuilt: map(),
			uWater: map(),
			uTown: map(),
			uCity: { value: radians(CITY) },
			uLandInk: { value: 1 },
			uTownInk: { value: 1 }
		};
		const fine = tier.triangles > 200_000;
		this.#sheets.push(this.#sheet(TAIWAN, 20, 24, TAIWAN_SHEET, 2));
		this.#sheets.push(this.#sheet(CITY, fine ? 88 : 48, fine ? 64 : 36, CITY_SHEET, 2.1));

		const links = linkGeometry();
		this.#shadow = this.#add(new Mesh(links, this.#linkMaterial(true)), 3);
		this.#links = this.#add(new Mesh(links, this.#linkMaterial(false)), 3.2);
		this.#fabric = this.#add(this.#exchange(), 3.1);
		this.#nodes = this.#add(this.#marks(), 3.4);
		this.#pulse = this.#add(this.#signals(), 3.3);
	}

	#add<T extends Mesh>(mesh: T, order: number): T {
		mesh.frustumCulled = false;
		mesh.renderOrder = order;
		mesh.visible = false;
		this.#scene.add(mesh);
		return mesh;
	}

	/** Maps and lines; about 300 kB. Safe to call more than once. */
	load(): Promise<void> {
		this.#loading ??= this.#load();
		this.#loading.catch(() => (this.#loading = null));
		return this.#loading;
	}

	async #load(): Promise<void> {
		const size = this.#tier.maxTexture;
		const u = this.#uniforms;
		const get = async (key: keyof typeof u, name: string, anisotropy = 8) => {
			// `loadMap` reads from the folder of textures, beside which these lie.
			const texture = await loadMap(name, size, { anisotropy });
			if (this.#disposed) return texture.dispose();
			this.#textures.push(texture);
			(u[key] as { value: Texture }).value = texture;
		};
		const lines = fetch(asset('maps/lines.bin')).then((r) => {
			if (!r.ok) throw new Error(`lines of the map: ${r.status}`);
			return r.arrayBuffer();
		});
		const [bytes] = await Promise.all([
			lines,
			get('uCoast1', '../maps/taiwan-coast'),
			get('uRelief1', '../maps/taiwan-relief'),
			get('uHeight1', '../maps/taiwan-height'),
			get('uBuilt', '../maps/taiwan-built'),
			get('uTown', '../maps/taipei-built'),
			get('uWater', '../maps/taipei-water'),
			get('uTerrain', 'basin-height', 1)
		]);
		if (this.#disposed) return;
		this.#lay(bytes);
		this.#loaded = true;
		this.#onLoad();
	}

	get ready(): boolean {
		return this.#loaded;
	}
	/** The maps have arrived and are still fading in. */
	get fading(): boolean {
		return this.#loaded && this.#arrived < 1;
	}

	// ── Sheets ──

	#sheet(box: readonly number[], across: number, up: number, fragmentShader: string, order: number): Mesh {
		const [west, south, east, north] = box as [number, number, number, number];
		const position = new Float32Array((across + 1) * (up + 1) * 3);
		const uv = new Float32Array((across + 1) * (up + 1) * 2);
		const p = new Vector3();
		for (let j = 0, k = 0; j <= up; j++)
			for (let i = 0; i <= across; i++, k++) {
				const [s, t] = [i / across, j / up];
				geoToLocal(lerp(south, north, t), lerp(west, east, s), 0, p).toArray(position, k * 3);
				uv.set([s, t], k * 2);
			}
		const index: number[] = [];
		for (let j = 0; j < up; j++)
			for (let i = 0; i < across; i++) {
				const a = j * (across + 1) + i;
				index.push(a, a + 1, a + across + 2, a, a + across + 2, a + across + 1);
			}
		const geometry = new BufferGeometry();
		geometry.setAttribute('position', new BufferAttribute(position, 3));
		geometry.setAttribute('uv', new BufferAttribute(uv, 2));
		geometry.setIndex(index);
		const material = new ShaderMaterial({
			transparent: true,
			depthTest: false,
			depthWrite: false,
			uniforms: this.#uniforms,
			vertexShader: /* glsl */ `
				varying vec2 vUv;
				varying vec3 vPlace;
				varying float vMetres;
				uniform float uUnit;
				${TERRAIN}
				void main() {
					vUv = uv;
					vPlace = position;
					vec3 p = position + vec3(0.0, terrain(vec2(position.x, -position.z)), 0.0);
					vec4 at = modelViewMatrix * vec4(p, 1.0);
					vMetres = length(at.xyz) * uUnit;
					gl_Position = projectionMatrix * at;
				}`,
			fragmentShader
		});
		return this.#add(new Mesh(geometry, material), order);
	}

	// ── Rivers and roads ──

	#lay(buffer: ArrayBuffer): void {
		const size = new DataView(buffer).getUint32(0, true);
		const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size))) as Header;
		let offset = 4 + size;
		const varints = (bytes: number): number[] => {
			const data = new Uint8Array(buffer, offset, bytes);
			offset += bytes;
			const out: number[] = [];
			for (let i = 0, v = 0, shift = 0; i < data.length; i++) {
				v |= (data[i]! & 127) << shift;
				shift += 7;
				if (data[i]! < 128) {
					// The sign is in the last bit.
					out.push((v >>> 1) ^ -(v & 1));
					v = shift = 0;
				}
			}
			return out;
		};
		const low = this.#tier.triangles <= 100_000;
		for (const level of header.levels) {
			const names = level.classes.map((c) => `${level.name}/${c.name}` as ClassName);
			const a: number[] = [];
			const b: number[] = [];
			const kind: number[] = [];
			level.classes.forEach((c, k) => {
				const counts = varints(c.bytes[0]!);
				const steps = varints(c.bytes[1]!);
				// The small streets farthest from the neighbourhood come last and can be left out.
				const lines = level.name === 'streets' && low ? Math.round(counts.length * 0.45) : counts.length;
				let [x, y, i] = [0, 0, 0];
				const p = new Vector3();
				const q = new Vector3();
				for (let n = 0; n < lines; n++)
					for (let m = 0; m < counts[n]!; m++) {
						x += steps[i++]!;
						y += steps[i++]!;
						planeToLocal(x * level.grid, y * level.grid, 0, q);
						if (m) {
							a.push(p.x, p.y, p.z);
							b.push(q.x, q.y, q.z);
							kind.push(k);
						}
						p.copy(q);
					}
			});
			const geometry = quads();
			geometry.setAttribute('aA', new InstancedBufferAttribute(new Float32Array(a), 3));
			geometry.setAttribute('aB', new InstancedBufferAttribute(new Float32Array(b), 3));
			geometry.setAttribute('aKind', new InstancedBufferAttribute(new Uint8Array(kind), 1));
			geometry.instanceCount = kind.length;
			const material = new ShaderMaterial({
				transparent: true,
				depthTest: false,
				depthWrite: false,
				uniforms: {
					...this.#uniforms,
					uClass: { value: names.map(() => new Vector3()) }
				},
				vertexShader: /* glsl */ `
					attribute vec3 aA, aB;
					attribute float aKind;
					uniform vec3 uClass[${names.length}];
					uniform float uDpr, uUnit;
					varying float vEdge, vHalf, vInk, vTint, vMetres, vRadius;
					${TERRAIN}
					${RIBBON}
					void main() {
						vec3 look = uClass[int(aKind + 0.5)];
						gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
						if (look.y < 0.004) return;
						vec3 a = aA + vec3(0.0, terrain(vec2(aA.x, -aA.z)), 0.0);
						vec3 b = aB + vec3(0.0, terrain(vec2(aB.x, -aB.z)), 0.0);
						vec4 va = modelViewMatrix * vec4(a, 1.0), vb = modelViewMatrix * vec4(b, 1.0);
						vHalf = look.x * uDpr * 0.5;
						vInk = look.y;
						vTint = look.z;
						vec3 at = mix(aA, aB, position.x);
						vRadius = length(at.xz);
						vMetres = length(mix(va.xyz, vb.xyz, position.x)) * uUnit;
						gl_Position = ribbon(projectionMatrix * va, projectionMatrix * vb, position.x, position.y, vHalf, vEdge);
					}`,
				fragmentShader: /* glsl */ `
					varying float vEdge, vHalf, vInk, vTint, vMetres, vRadius;
					uniform vec3 uInkColour, uDeep;
					${SCENE}
					void main() {
						float alpha = inkAt(vEdge, vHalf) * vInk * uPresence;
						alpha *= clear(vMetres) * around(vRadius) * (1.0 - behindText());
						if (alpha < 0.004) discard;
						gl_FragColor = vec4(mix(uInkColour, uDeep * 0.9, vTint), alpha);
						#include <colorspace_fragment>
					}`
			});
			this.#roads.push({ mesh: this.#add(new Mesh(geometry, material), 2.5), classes: names });
		}
	}

	// ── Links ──

	#linkMaterial(shadow: boolean): ShaderMaterial {
		return new ShaderMaterial({
			transparent: true,
			depthTest: false,
			depthWrite: false,
			defines: { SHADOW: shadow ? 1 : 0 },
			uniforms: this.#uniforms,
			vertexShader: /* glsl */ `
				attribute vec3 aGroundA, aGroundB, aAboveA, aAboveB;
				attribute vec4 aInkA, aInkB;    // colour, and how late the point leaves the ground
				attribute vec4 aRun;            // row, share at both ends, kind: 0 link, 1 stem, 2 city
				uniform sampler2D uLooks;
				uniform float uLogical, uDpr, uUnit;
				varying float vEdge, vHalf, vInk, vRun, vGrown, vStrong, vMetres;
				flat varying float vKind;
				varying vec3 vColour;
				${TERRAIN}
				${RIBBON}
				const float R = ${EARTH_RADIUS.toFixed(1)};
				vec3 onGround(vec3 p) {
					vec3 q = p + vec3(0.0, R, 0.0);
					return q * (R / length(q)) - vec3(0.0, R, 0.0);
				}
				void main() {
					vec4 look = texelFetch(uLooks, ivec2(int(aRun.x + 0.5), 0), 0);
					vKind = aRun.w;
					float ink = vKind > 0.5 && vKind < 1.5 ? look.w : look.x;
					gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
					#if SHADOW
						if (vKind > 0.5 || uLogical < 0.01) return;
					#endif
					if (ink < 0.004) return;
					vec2 later = vec2(aInkA.w, aInkB.w);
					vec2 turn = smoothstep(vec2(0.0), vec2(1.0), vec2(uLogical * 1.5) - later * 0.5);
					vec3 ga = aGroundA + vec3(0.0, terrain(vec2(aGroundA.x, -aGroundA.z)), 0.0);
					vec3 gb = aGroundB + vec3(0.0, terrain(vec2(aGroundB.x, -aGroundB.z)), 0.0);
					vec3 a = mix(ga, aAboveA, turn.x), b = mix(gb, aAboveB, turn.y);
					#if SHADOW
						a = onGround(a); b = onGround(b);
						ink *= mix(turn.x, turn.y, position.x);
					#endif
					vec4 va = modelViewMatrix * vec4(a, 1.0), vb = modelViewMatrix * vec4(b, 1.0);
					vRun = mix(aRun.y, aRun.z, position.x);
					vGrown = look.y;
					vStrong = look.z;
					vInk = ink;
					vColour = mix(aInkA.rgb, aInkB.rgb, position.x);
					vMetres = length(mix(va.xyz, vb.xyz, position.x)) * uUnit;
					float width = vKind < 0.5 ? mix(2.2, 3.0, vStrong) : vKind < 1.5 ? 0.8 : mix(1.7, 2.8, vStrong);
					vHalf = width * uDpr * 0.5;
					#if SHADOW
						vHalf = 3.4 * uDpr;
						float reach = vHalf;
					#else
						float reach = vHalf + (vKind < 0.5 || vKind > 1.5 ? 1.7 * uDpr : 0.0);
					#endif
					gl_Position = ribbon(projectionMatrix * va, projectionMatrix * vb, position.x, position.y, reach, vEdge);
				}`,
			fragmentShader: /* glsl */ `
				varying float vEdge, vHalf, vInk, vRun, vGrown, vStrong, vMetres;
				flat varying float vKind;
				varying vec3 vColour;
				uniform vec3 uPaper, uInkColour;
				uniform float uDpr;
				${SCENE}
				void main() {
					float there = vInk * uPresence * clear(vMetres) * (1.0 - behindText());
					there *= vGrown >= 1.0 ? 1.0 : smoothstep(vGrown, vGrown - 0.012, vRun) * step(0.001, vGrown);
					#if SHADOW
						float x = vEdge / vHalf;
						gl_FragColor = vec4(uInkColour * 0.5, there * 0.11 * max(1.0 - x * x, 0.0));
					#else
						float body = inkAt(vEdge, vHalf);
						// A seam of paper keeps lines apart where they cross.
						float seam = vKind < 0.5 || vKind > 1.5 ? inkAt(vEdge, vHalf + 1.5 * uDpr) * 0.72 : 0.0;
						float alpha = max(body, seam);
						gl_FragColor = vec4(mix(uPaper, vColour, body / max(alpha, 1e-3)), alpha * there * (vKind < 0.5 ? 1.0 : vKind < 1.5 ? 0.5 : 1.0));
					#endif
					if (gl_FragColor.a < 0.004) discard;
					#include <colorspace_fragment>
				}`
		});
	}

	// ── Nodes, and the two places on the globe ──

	#marks(): Mesh<InstancedBufferGeometry, ShaderMaterial> {
		const ground: number[] = [];
		const above: number[] = [];
		const ink: number[] = [];
		const look: number[] = [];
		const KIND: Record<string, number> = { access: 0, aggregation: 1, core: 2, content: 3 };
		const first = LINKS.length + 1 + METRO.length;
		const c = color('ink');
		NODES.forEach((n, i) => {
			if (!n.network) return;
			ground.push(...n.ground.toArray());
			above.push(...n.place.toArray(), lag(n.place));
			ink.push(...c.set(NETWORK_COLOURS[n.network]).toArray());
			look.push(first + i, KIND[n.kind] ?? 1);
		});
		for (const [i, at] of [LOS_ANGELES, TAIPEI].entries()) {
			const p = geoToLocal(at.lat, at.lon);
			ground.push(...p.toArray());
			above.push(...p.toArray(), 0);
			ink.push(...color('ink').toArray());
			look.push(first + NODES.length + i, 4);
		}
		DISTRICTS.forEach((d, i) => {
			const { x, y, z } = METRO_SHAPES[METRO.indexOf(d.link)]!.logical.at(-1)!;
			ground.push(...d.ground.toArray());
			above.push(x, y, z, 0);
			ink.push(...METRO_INK.toArray());
			look.push(first + NODES.length + 2 + i, 5);
		});
		const geometry = quads();
		geometry.setAttribute('aGround', new InstancedBufferAttribute(new Float32Array(ground), 3));
		geometry.setAttribute('aAbove', new InstancedBufferAttribute(new Float32Array(above), 4));
		geometry.setAttribute('aInk', new InstancedBufferAttribute(new Float32Array(ink), 3));
		geometry.setAttribute('aLook', new InstancedBufferAttribute(new Float32Array(look), 2));
		geometry.instanceCount = look.length / 2;
		const material = new ShaderMaterial({
			transparent: true,
			depthTest: false,
			depthWrite: false,
			uniforms: { ...this.#uniforms, uSize: { value: 1 } },
			vertexShader: /* glsl */ `
				attribute vec3 aGround, aInk;
				attribute vec4 aAbove;
				attribute vec2 aLook;
				uniform sampler2D uLooks;
				uniform float uLogical, uDpr, uSize, uUnit;
				uniform vec2 uViewport;
				varying vec2 vAt;
				varying vec3 vColour;
				varying float vInk, vMetres, vSize, vGoal;
				flat varying float vKind;
				${TERRAIN}
				void main() {
					vec4 look = texelFetch(uLooks, ivec2(int(aLook.x + 0.5), 0), 0);
					gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
					if (look.x < 0.004) return;
					vInk = look.x;
					vKind = aLook.y;
					vGoal = vKind > 3.5 ? 1.0 : look.z;
					vColour = aInk;
					float turn = smoothstep(0.0, 1.0, uLogical * 1.5 - aAbove.w * 0.5);
					vec3 ground = aGround + vec3(0.0, terrain(vec2(aGround.x, -aGround.z)), 0.0);
					vec4 at = modelViewMatrix * vec4(mix(ground, aAbove.xyz, turn), 1.0);
					vMetres = vKind > 3.5 ? 0.0 : length(at.xyz) * uUnit;
					if (vKind > 4.5) vKind = -1.0;
					float radius = vKind < -0.5 ? 2.3 : vKind > 3.5 ? 5.0 : vKind > 1.5 ? 5.4 : vKind > 0.5 ? 4.1 : 3.2;
					vSize = radius * uDpr * mix(uSize, 1.0, step(3.5, vKind)) * mix(0.4, 1.0, look.x);
					float reach = vSize + 6.0 * uDpr;
					vAt = vec2(position.x * 2.0 - 1.0, position.y) * reach;
					gl_Position = projectionMatrix * at;
					gl_Position.xy += vAt * 2.0 / uViewport * gl_Position.w;
				}`,
			fragmentShader: /* glsl */ `
				varying vec2 vAt;
				varying vec3 vColour;
				varying float vInk, vMetres, vSize, vGoal;
				flat varying float vKind;
				uniform vec3 uPaper;
				uniform float uDpr;
				${SCENE}
				float disc(float d, float r) { return clamp(r + 0.5 - d, 0.0, 1.0); }
				void main() {
					float d = length(vAt);
					// Content is a square; the others are discs, open where a network only collects lines.
					if (vKind > 2.5 && vKind < 3.5) d = max(abs(vAt.x), abs(vAt.y)) * 1.12;
					float casing = disc(d, vSize + 1.6 * uDpr);
					float body = disc(d, vSize);
					float open = vKind > 0.5 && vKind < 1.5 ? disc(d, vSize - 1.7 * uDpr) : 0.0;
					vec3 c = mix(uPaper, vColour, body * (1.0 - open));
					float alpha = casing;
					if (vGoal > 0.004) {
						float ring = disc(d, vSize + 4.5 * uDpr) * (1.0 - disc(d, vSize + 3.4 * uDpr));
						c = mix(c, vColour, ring);
						alpha = max(casing, ring * 0.75 * vGoal);
					}
					alpha *= vInk * clear(vMetres) * (vKind > 3.5 ? 1.0 : uPresence * (1.0 - behindText()));
					if (alpha < 0.004) discard;
					gl_FragColor = vec4(c, alpha);
					#include <colorspace_fragment>
				}`
		});
		return new Mesh(geometry, material);
	}

	// ── The exchange point ──

	#exchange(): Mesh<BufferGeometry, ShaderMaterial> {
		// A square in the plane of the ring, larger than the ring by the width of its marks.
		const reach = 1.35;
		const geometry = new BufferGeometry();
		const corners = [-1, -1, 1, -1, 1, 1, -1, 1].map((v) => v * reach);
		const position: number[] = [];
		for (let i = 0; i < 8; i += 2) {
			const p = EXCHANGE.place;
			position.push(p.x + corners[i]! * FABRIC_RADIUS, p.y, p.z + corners[i + 1]! * FABRIC_RADIUS);
		}
		geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
		geometry.setAttribute('uv', new BufferAttribute(new Float32Array(corners), 2));
		geometry.setIndex([0, 2, 1, 0, 3, 2]);
		const ports = PORTS.map(({ at }) => {
			const p = EXCHANGE.place;
			return new Vector2((at.x - p.x) / FABRIC_RADIUS, (at.z - p.z) / FABRIC_RADIUS);
		});
		const material = new ShaderMaterial({
			transparent: true,
			depthTest: false,
			depthWrite: false,
			uniforms: {
				...this.#uniforms,
				uPorts: { value: ports },
				uPortInk: { value: PORTS.map(({ network }) => color('ink').set(NETWORK_COLOURS[network])) },
				uJoined: { value: 0 },
				uThere: { value: 0 }
			},
			vertexShader: /* glsl */ `
				varying vec2 vUv;
				void main() {
					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
				}`,
			fragmentShader: /* glsl */ `
				varying vec2 vUv;
				uniform vec2 uPorts[${PORTS.length}];
				uniform vec3 uPortInk[${PORTS.length}];
				uniform vec3 uPaper, uInkColour;
				uniform float uJoined, uThere, uDpr;
				${SCENE}
				void main() {
					// Widths in pixels on a plane seen at a slant: measured across every line by itself.
					float r = length(vUv);
					float px = fwidth(r);
					float inside = clamp((1.0 - r) / px + 0.5, 0.0, 1.0);
					float ring = clamp(1.1 * uDpr - abs(r - 1.0) / px + 0.5, 0.0, 1.0);
					float web = 0.0;
					for (int i = 0; i < ${PORTS.length}; i++)
						for (int j = i + 1; j < ${PORTS.length}; j++) {
							vec2 a = uPorts[i], b = uPorts[j], along = b - a;
							float len = length(along);
							along /= len;
							vec2 to = vUv - a;
							float s = dot(to, along), d = dot(to, vec2(-along.y, along.x));
							float grown = step(0.0, s) * step(s, len) * step(min(s, len - s), len * 0.5 * uJoined);
							web = max(web, clamp(0.45 * uDpr - abs(d) / fwidth(d) + 0.5, 0.0, 1.0) * grown);
						}
					vec3 c = mix(uPaper, uInkColour, max(web * inside * 0.75, ring * 0.85));
					float alpha = max(inside * 0.8, ring);
					for (int i = 0; i < ${PORTS.length}; i++) {
						vec2 d = vUv - uPorts[i];
						float size = 0.13;
						float dist = length(d), soft = fwidth(dist);
						float rim = clamp((size + 0.06 - dist) / soft + 0.5, 0.0, 1.0);
						float dot_ = clamp((size - dist) / soft + 0.5, 0.0, 1.0) * smoothstep(0.3, 0.8, uJoined);
						c = mix(c, uPaper, rim * smoothstep(0.3, 0.8, uJoined));
						c = mix(c, uPortInk[i], dot_);
						alpha = max(alpha, rim * smoothstep(0.3, 0.8, uJoined));
					}
					alpha *= uThere * uPresence * (1.0 - behindText());
					if (alpha < 0.004) discard;
					gl_FragColor = vec4(c, alpha);
					#include <colorspace_fragment>
				}`
		});
		return new Mesh(geometry, material);
	}

	// ── The signal, and the ways it could take ──

	#signals(): Mesh<InstancedBufferGeometry, ShaderMaterial> {
		const { ground, above, run } = { ground: [] as number[], above: [] as number[], run: [] as number[] };
		WEB_ROUTE_IDS.forEach((id, k) => {
			const s = WEB_ROUTES[id];
			const [low, high] = [webPath(id, 0), webPath(id, 1)];
			for (let i = 1; i < s.physical.length; i++) {
				for (const j of [i - 1, i]) {
					ground.push(...s.physical[j]!.toArray());
					above.push(...s.logical[j]!.toArray(), lag(s.logical[j]!));
					run.push(low.at[j]! / low.length, high.at[j]! / high.length, k, 0);
				}
			}
		});
		const geometry = quads();
		const pairs = (data: number[], size: number, names: [string, string]) => {
			const n = data.length / size / 2;
			for (const [k, name] of names.entries()) {
				const out = new Float32Array(n * size);
				for (let i = 0; i < n; i++) out.set(data.slice((i * 2 + k) * size, (i * 2 + k + 1) * size), i * size);
				geometry.setAttribute(name, new InstancedBufferAttribute(out, size));
			}
			return n;
		};
		pairs(ground, 3, ['aGroundA', 'aGroundB']);
		pairs(above, 4, ['aAboveA', 'aAboveB']);
		geometry.instanceCount = pairs(run, 4, ['aRunA', 'aRunB']);
		const material = new ShaderMaterial({
			transparent: true,
			depthTest: false,
			depthWrite: false,
			uniforms: {
				...this.#uniforms,
				/** Route, place of the head, glow, length of the tail; places as shares of the way. */
				uPulse: { value: [new Vector4(-1, 0, 0, 1), new Vector4(-1, 0, 0, 1)] },
				uTrail: { value: new Vector2() },
				uMark: { value: WEB_ROUTE_IDS.map(() => 0) }
			},
			vertexShader: /* glsl */ `
				attribute vec3 aGroundA, aGroundB;
				attribute vec4 aAboveA, aAboveB, aRunA, aRunB;
				uniform float uLogical, uDpr, uUnit;
				uniform vec4 uPulse[2];
				uniform float uMark[${WEB_ROUTE_IDS.length}];
				varying float vEdge, vRun, vMetres;
				flat varying int vRoute;
				${TERRAIN}
				${RIBBON}
				void main() {
					vRoute = int(aRunA.z + 0.5);
					gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
					bool used = uMark[vRoute] > 0.004;
					for (int i = 0; i < 2; i++) used = used || (uPulse[i].z > 0.004 && abs(uPulse[i].x - aRunA.z) < 0.5);
					if (!used) return;
					vec2 turn = smoothstep(vec2(0.0), vec2(1.0), vec2(uLogical * 1.5) - vec2(aAboveA.w, aAboveB.w) * 0.5);
					vec3 ga = aGroundA + vec3(0.0, terrain(vec2(aGroundA.x, -aGroundA.z)), 0.0);
					vec3 gb = aGroundB + vec3(0.0, terrain(vec2(aGroundB.x, -aGroundB.z)), 0.0);
					vec4 a = modelViewMatrix * vec4(mix(ga, aAboveA.xyz, turn.x), 1.0);
					vec4 b = modelViewMatrix * vec4(mix(gb, aAboveB.xyz, turn.y), 1.0);
					vec2 run = mix(aRunA.xy, aRunB.xy, position.x);
					vRun = mix(run.x, run.y, uLogical);
					vMetres = length(mix(a.xyz, b.xyz, position.x)) * uUnit;
					gl_Position = ribbon(projectionMatrix * a, projectionMatrix * b, position.x, position.y, 11.0 * uDpr, vEdge);
				}`,
			fragmentShader: /* glsl */ `
				varying float vEdge, vRun, vMetres;
				flat varying int vRoute;
				uniform vec3 uBlue, uPaper;
				uniform vec4 uPulse[2];
				uniform vec2 uTrail;
				uniform float uMark[${WEB_ROUTE_IDS.length}];
				uniform float uDpr;
				${PULSE_PARS}
				${SCENE}
				void main() {
					vec2 lit = vec2(0.0);
					float line = 0.0;
					for (int i = 0; i < 2; i++) {
						vec4 p = uPulse[i];
						if (abs(p.x - float(vRoute)) > 0.5 || p.z < 0.004) continue;
						float x = p.y - vRun;
						lit = max(lit, pulse(x, p.w) * p.z);
						line = max(line, p.z * uTrail[i] * step(0.0, x));
					}
					vec4 c = signal(lit, line);
					// A possible way is a soft band around its lines.
					float alpha = max(c.a, clamp(5.0 * uDpr + 0.5 - abs(vEdge), 0.0, 1.0) * uMark[vRoute]);
					alpha *= uPresence * clear(vMetres) * (1.0 - 0.85 * behindText());
					if (alpha < 0.004) discard;
					gl_FragColor = vec4(c.rgb, alpha);
					#include <colorspace_fragment>
				}`
		});
		return new Mesh(geometry, material);
	}

	// ── Every frame ──

	/** @param dt seconds since the last frame; 0 for a still, in which nothing has to fade in */
	update(view: View, web: Web, dt = 0): void {
		if (this.#loaded) this.#arrived = dt > 0 ? Math.min(1, this.#arrived + dt / 0.6) : 1;
		const u = this.#uniforms;
		const { altitude } = view;
		const on = web.presence > 0.002;
		const maps = web.presence * this.#arrived * smoothstep(HIGHEST, ALL_THERE, altitude);
		const places = web.places > 0.002;
		const scale = view.metresPerPixel();

		u.uViewport.value.set(view.width * view.dpr, view.height * view.dpr);
		u.uWindow.value.copy(u.uViewport.value);
		u.uDpr.value = view.dpr;
		u.uUnit.value = view.farUnit;
		u.uLogical.value = web.logical;
		u.uPresence.value = web.presence;
		// Over the shore the map is only what lies behind it, also behind the text.
		u.uVeil.value = web.shore;
		setMargin(u.uMargin.value, view, web.margin);
		u.uHazeAt.value = haze(view);
		u.uShade.value = smoothstep(5e4, 1.4e6, altitude);
		u.uCam.value.copy(view.position).divideScalar(EARTH_RADIUS);
		u.uLight.value
			.copy(view.right)
			.multiplyScalar(-0.46)
			.addScaledVector(view.up, 0.6)
			.addScaledVector(view.back, 0.655)
			.normalize();

		// The streets make room for the invented neighbourhood: first near it, then altogether.
		const near = smoothstep(7000, 2400, view.dist);
		const gone = smoothstep(820, 1500, view.dist);
		u.uHole.value.set(lerp(150, 420, near), lerp(500, 1300, near), near);
		// The land itself stays; a diagram above it only takes the strength out of what is on it.
		u.uLandInk.value = maps;
		u.uTownInk.value = lerp(0.35, 1, web.land) * smoothstep(1100, 2600, view.dist);

		const [taiwan, city] = this.#sheets as [Mesh, Mesh];
		const overCity = Math.abs(this.#eastward(view)) < 2e5;
		this.#put(taiwan, view, on && maps > 0.002 && (view.dist > 4000 || web.shore > 0.002));
		this.#put(city, view, on && maps > 0.002 && scale < 700 && overCity);

		for (const { mesh, classes } of this.#roads) {
			const looks = mesh.material instanceof ShaderMaterial ? mesh.material.uniforms.uClass!.value : [];
			let any = false;
			classes.forEach((name, i) => {
				const c = CLASSES[name];
				const there =
					smoothstep(c.coarse[1], c.coarse[0], scale) *
					(c.fine[0] ? smoothstep(c.fine[1], c.fine[0], scale) : 1);
				// Closer up a line gains a little weight, as on a larger sheet.
				const weight = 1 + 0.5 * smoothstep(c.coarse[0] * 0.5, c.coarse[0] * 0.04, scale);
				const ink = there * c.ink * maps * gone * lerp(c.tint ? 0.5 : 0.12, 1, web.land);
				(looks[i] as Vector3).set(c.width * weight, ink, c.tint);
				any ||= ink > 0.004;
			});
			this.#put(mesh, view, on && any && (overCity || classes[0]!.startsWith('island')));
		}

		const logical = web.logical > 0.002;
		this.#put(this.#links, view, on && (logical || web.metro > 0.002 || web.backbone > 0.002));
		this.#put(this.#shadow, view, on && logical);
		this.#put(this.#nodes, view, (on && (logical || web.metro > 0.002)) || places);
		if (this.#links.visible || this.#nodes.visible) this.#write(view, web);

		const exchange = Math.max(web.exchange, web.whole) * (1 - web.backbone);
		const ring = this.#fabric.material.uniforms;
		ring.uThere!.value = smoothstep(0, 0.35, exchange) * smoothstep(0.6, 1, web.logical);
		ring.uJoined!.value = smoothstep(0.45, 1, exchange);
		this.#put(this.#fabric, view, on && ring.uThere!.value > 0.002);
		this.#run(view, web, on);
	}

	/** Metres from the neighbourhood to the point below the camera, roughly. */
	#eastward(view: View): number {
		this.#at.copy(view.position).sub(QUARTER.origin);
		const across = this.#at.addScaledVector(QUARTER.up, -this.#at.dot(QUARTER.up)).length();
		return across - view.dist * 1.2;
	}

	#put(mesh: Mesh, view: View, visible: boolean): void {
		mesh.visible = visible;
		if (visible) view.place(mesh, QUARTER.origin, QUARTER.quat, view.farUnit);
	}

	#write(view: View, web: Web): void {
		const data = this.#looks.image.data as Float32Array;
		let i = 0;
		const row = (ink: number, grown: number, strong: number, stem = 0) => {
			data.set([ink, grown, strong, stem], i);
			i += 4;
		};
		for (const l of LINKS) {
			const { ink, grown, strong } = linkLook(l, web);
			row(ink, grown, strong);
		}
		row(web.backbone, 1, 0);
		for (const l of METRO) {
			const { ink, grown, strong } = metroLook(l, web);
			row(ink, grown, strong);
		}
		for (const n of NODES) {
			const { ink, strong } = nodeLook(n, web);
			row(ink, 1, strong, ink * smoothstep(0.5, 1, web.logical));
		}
		for (const [k, at] of [LOS_ANGELES, TAIPEI].entries()) {
			const p = geoToLocal(at.lat, at.lon, 0, this.#at);
			const hidden = view.behindEarth(inQuarter(p.x, p.y, p.z, p));
			row(hidden ? 0 : smoothstep(k * 0.5, k * 0.5 + 0.5, web.places), 1, 1);
		}
		// A district has its mark when the line has arrived there.
		for (const { link } of DISTRICTS) {
			const { ink, grown } = metroLook(link, web);
			row(ink * smoothstep(0.9, 1, grown), 1, 0);
		}
		this.#looks.needsUpdate = true;
		// On a small screen the marks of one city would touch.
		this.#nodes.material.uniforms.uSize!.value = clamp(760 / view.metresPerPixel(), 0.62, 1.15);
	}

	#run(view: View, web: Web, on: boolean): void {
		const u = this.#pulse.material.uniforms;
		const tail = pulseLength(view);
		let any = false;
		web.signals.forEach((s, i) => {
			const p = u.uPulse!.value[i] as Vector4;
			if (!s.on || s.glow < 0.004) return void p.set(-1, 0, 0, 1);
			any = true;
			const path = webPath(s.on, Math.round(web.logical));
			path.point(clamp(s.at, 0, 1) * path.length, this.#at);
			const away = inQuarter(this.#at.x, this.#at.y, this.#at.z, this.#at).distanceTo(view.position);
			const length = tail * view.metresPerPixel(clamp(away, view.dist * 0.4, view.dist * 3));
			p.set(WEB_ROUTE_IDS.indexOf(s.on), s.at, s.glow, Math.min(length / path.length, 0.9));
			(u.uTrail!.value as Vector2).setComponent(i, s.trail);
		});
		// Two ways look alike until one of them is taken.
		const both = smoothstep(0, 0.4, web.paths) * (1 - web.whole) * (1 - web.backbone);
		const taken = smoothstep(0.55, 1, web.paths);
		const marks = u.uMark!.value as number[];
		marks.fill(0);
		marks[WEB_ROUTE_IDS.indexOf('chosen')] = both * lerp(0.15, 0.26, taken);
		marks[WEB_ROUTE_IDS.indexOf('other')] = both * lerp(0.15, 0.05, taken);
		this.#put(this.#pulse, view, on && (any || both > 0.004));
	}

	dispose(): void {
		this.#disposed = true;
		const meshes = [
			...this.#sheets,
			...this.#roads.map((r) => r.mesh),
			this.#links,
			this.#shadow,
			this.#nodes,
			this.#fabric,
			this.#pulse
		];
		for (const mesh of meshes) {
			mesh.removeFromParent();
			mesh.geometry.dispose();
			(mesh.material as ShaderMaterial).dispose();
		}
		for (const t of this.#textures) t.dispose();
		this.#looks.dispose();
	}
}

/** Where the haze begins, by the same rule as for the ground patch of the globe, in metres. */
function haze(view: View): number {
	const horizon = Math.sqrt(view.altitude * (2 * EARTH_RADIUS + view.altitude));
	const studio = 5 * view.dist;
	const open = Math.max(studio, horizon * loglerp(0.5, 12, smoothstep(2e4, 1.2e6, view.altitude)));
	return loglerp(studio, open, saturate(smoothstep(2.2, 4.6, Math.log10(view.dist))));
}

/** The same clear strip as in the neighbourhood (`shaders/paper.ts`), so that nothing jumps. */
export function setMargin(m: Vector4, { width, height }: View, margin: number): void {
	if (width / height < 0.95) m.set(1, 0.2, 0.4, margin);
	else if (height < 520) m.set(0, 0.2, 0.46, margin);
	else m.set(0, Math.min(0.3, 230 / width), Math.min(0.5, 560 / width), margin);
}

/** A quad per instance, x along the line from 0 to 1 and y across it from −1 to 1. */
export function quads(): InstancedBufferGeometry {
	const geometry = new InstancedBufferGeometry();
	const corners = new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]);
	geometry.setAttribute('position', new BufferAttribute(corners, 3));
	geometry.setIndex([0, 1, 2, 0, 2, 3]);
	return geometry;
}

function linkGeometry(): InstancedBufferGeometry {
	const data = {
		aGroundA: [],
		aGroundB: [],
		aAboveA: [],
		aAboveB: [],
		aInkA: [],
		aInkB: [],
		aRun: []
	} as Record<string, number[]>;
	const c = color('ink');
	const ink = (id: NetworkId | null) => c.set(id ? NETWORK_COLOURS[id] : '#5f6f75').toArray() as number[];
	const lay = (s: Shape, row: number, kind: number, from: number[], to = from) => {
		for (let i = 1; i < s.physical.length; i++) {
			data.aGroundA!.push(...s.physical[i - 1]!.toArray());
			data.aGroundB!.push(...s.physical[i]!.toArray());
			data.aAboveA!.push(...s.logical[i - 1]!.toArray());
			data.aAboveB!.push(...s.logical[i]!.toArray());
			// Where two networks meet, each brings its own half of the line.
			data.aInkA!.push(...(s.share[i]! <= 0.501 ? from : to), lag(s.logical[i - 1]!));
			data.aInkB!.push(...(s.share[i]! <= 0.501 ? from : to), lag(s.logical[i]!));
			data.aRun!.push(row, s.share[i - 1]!, s.share[i]!, kind);
		}
	};
	const nodes = LINKS.length + 1 + METRO.length;
	METRO.forEach((l, i) => {
		if (!l.own) lay(METRO_SHAPES[i]!, LINKS.length + 1 + i, 2, METRO_INK.toArray());
	});
	METRO.forEach((l, i) => {
		if (l.own) lay(METRO_SHAPES[i]!, LINKS.length + 1 + i, 2, color('data').toArray());
	});
	NODES.forEach((n, i) => {
		const stem = { physical: [n.ground, n.ground], logical: [n.ground, n.place], share: [0, 1] };
		lay(stem, nodes + i, 1, ink(n.network));
	});
	lay(SHORE_SHAPE, LINKS.length, 0, ink('a'));
	// The higher a network lies, the later it is drawn.
	LINKS.map((l, i) => ({ l, i, up: node(l.from).up + node(l.to).up }))
		.sort((a, b) => a.up - b.up)
		.forEach(({ l, i }) => {
			const [from, to] = [node(l.from).network, node(l.to).network];
			lay(SHAPES.get(l.id)!, i, 0, ink(from), to ? ink(to) : ink(from));
		});
	const geometry = quads();
	for (const [name, values] of Object.entries(data))
		geometry.setAttribute(
			name,
			new InstancedBufferAttribute(
				new Float32Array(values),
				name.startsWith('aG') || name.startsWith('aAb') ? 3 : 4
			)
		);
	geometry.instanceCount = data.aRun!.length / 4;
	return geometry;
}

// ── Painting the sheets ─────────────────────────────────────────────────────

/**
 * The painter of the globe for a sheet that has no globe beneath it: towards the rim of its
 * box the original goes over into the coarser map, of which the sheet has none, and whatever
 * stood in for it would be painted as land. The sheet fades at its rim by itself.
 */
export const SHEET_PARS = SURFACE_PARS.replace(
	/float insideBox\(vec2 uv\) \{[^}]*\}/,
	'float insideBox(vec2 uv) { return 1.0; }'
);

const TAIWAN_SHEET = /* glsl */ `
	varying vec2 vUv;
	varying vec3 vPlace;
	varying float vMetres;
	uniform vec3 uCam, uPaper;
	uniform float uShade, uLandInk, uTownInk;
	uniform sampler2D uBuilt;
	${SHEET_PARS}
	float within(vec2 uv, float rim) {
		vec2 edge = min(uv, 1.0 - uv);
		return smoothstep(0.0, rim, min(edge.x, edge.y));
	}
	${GLOBE_LIGHT}
	${SCENE}
	void main() {
		vec2 ll = mix(uBox1.xy, uBox1.zw, vUv);
		float land;
		vec3 c = surfaceColor(uBox1.xy, ll - uBox1.xy, land);
		float town = smoothstep(0.42, 0.58, texture2D(uBuilt, vUv).r) * land;
		c = mix(c, vec3(0.655, 0.628, 0.573), town * 0.5 * uTownInk);
		vec3 n = vec3(cos(ll.y) * cos(ll.x), sin(ll.y), -cos(ll.y) * sin(ll.x));
		c = mix(c, lightGlobe(c, n, normalize(uCam - n)), uShade);
		// Below some kilometres the ground is paper; the relief has no more to say there.
		float paper = 1.0 - smoothstep(3.1, 3.95, log(vMetres) / log(10.0));
		c = mix(c, uPaper, paper);
		float veil = uVeil * behindText();
		c = mix(uPaper, c, clear(vMetres) * (1.0 - veil));
		float alpha = within(vUv, 0.025) * (1.0 - within((ll - uBox2.xy) / (uBox2.zw - uBox2.xy), 0.06) * (1.0 - veil));
		// The open sea is the same on the globe; only a strip along the coast is finer here.
		alpha *= smoothstep(0.01, 0.12, texture2D(uCoast1, vUv).r);
		gl_FragColor = vec4(c, alpha * uLandInk);
		if (gl_FragColor.a < 0.004) discard;
		#include <colorspace_fragment>
	}`;

const CITY_SHEET = /* glsl */ `
	varying vec2 vUv;
	varying vec3 vPlace;
	varying float vMetres;
	uniform vec3 uPaper, uShallow, uDeep, uCoastInk;
	uniform float uTownInk, uLandInk;
	uniform vec4 uCity, uBox1;
	uniform sampler2D uTown, uWater, uCoast1;
	${SCENE}
	void main() {
		float w = texture2D(uWater, vUv).r - 0.5;
		float perPixel = max(length(vec2(dFdx(w), dFdy(w))), 1e-5);
		float water = clamp(w / perPixel + 0.5, 0.0, 1.0);
		float bank = 1.0 - smoothstep(0.3, 1.2, abs(w) / perPixel);
		float town = smoothstep(0.4, 0.6, texture2D(uTown, vUv).r);
		// Where the globe goes over into paper with a measuring grid, the map goes on without it.
		float paper = 1.0 - smoothstep(3.1, 3.95, log(vMetres) / log(10.0));
		vec2 edge = min(vUv, 1.0 - vUv);
		float sheet = smoothstep(0.0, 0.08, min(edge.x, edge.y)) * uLandInk;
		float hole = around(length(vPlace.xz));
		vec3 c = uPaper;
		float alpha = paper;
		float t = town * 0.42 * hole * uTownInk;
		c = mix(c, vec3(0.655, 0.628, 0.573), t / max(t + alpha * (1.0 - t), 1e-4));
		alpha = t + alpha * (1.0 - t);
		float s = water * 0.96 * hole * uTownInk;
		// Rivers are a little deeper in colour than the sea, into which they run without an edge.
		float sea = texture2D(uCoast1, (mix(uCity.xy, uCity.zw, vUv) - uBox1.xy) / (uBox1.zw - uBox1.xy)).r;
		s *= smoothstep(0.02, 0.46, sea);
		c = mix(c, mix(uShallow, uDeep, 0.4 * smoothstep(0.3, 0.6, sea)), s / max(s + alpha * (1.0 - s), 1e-4));
		alpha = s + alpha * (1.0 - s);
		float b = bank * 0.42 * hole * uTownInk;
		c = mix(c, uCoastInk, b / max(b + alpha * (1.0 - b), 1e-4));
		alpha = b + alpha * (1.0 - b);
		alpha *= clear(vMetres);
		// Behind the text the relief of the globe below is covered too.
		float veil = uVeil * behindText();
		c = mix(c, uPaper, veil);
		alpha = max(alpha, veil) * sheet;
		if (alpha < 0.004) discard;
		gl_FragColor = vec4(c, alpha);
		#include <colorspace_fragment>
	}`;
