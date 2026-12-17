/**
 * The ground under the sea along the way of the cable, and the cable as it lies there.
 *
 * Large forms follow the depth model (`Way`). What is smaller than some hundred metres is invented
 * and made by scripts/assets/build_seabed.py: ripples of sand near the beach, ledges and broken rock
 * on the steep parts, mounds, burrows and tracks in the soft mud of the plain. Every texture has one
 * true size. The ground is a single mesh of rings round the camera (`PolarGrid`), so it has neither
 * tiles nor edges, and shows centimetres beside the cable and kilometres from above.
 *
 * Near the cable all invented relief dies out and only the trough is left that the cable has made
 * for itself. So `Way.ground` and `Way.axis` give on the CPU exactly the heights that are drawn.
 */
import {
	BufferAttribute,
	BufferGeometry,
	DataTexture,
	DoubleSide,
	FloatType,
	Group,
	LinearFilter,
	LinearMipmapLinearFilter,
	Mesh,
	NearestFilter,
	NoBlending,
	OrthographicCamera,
	PlaneGeometry,
	RepeatWrapping,
	RGBAFormat,
	type Scene,
	ShaderMaterial,
	type Texture,
	UnsignedByteType,
	Vector2,
	Vector3,
	Vector4,
	type WebGLRenderer,
	WebGLRenderTarget
} from 'three';
import seabed from '../../ocean/layout/seabed.json';
import subsea from '../../ocean/layout/subsea.json';
import {
	BLOCK,
	BURIED,
	CORRIDOR,
	FINE,
	NARROW,
	readLarge,
	SHORE,
	STATION,
	TROUGH,
	WAY,
	type Way
} from '../../ocean/way';
import { asset } from '../assets';
import { BEACH, SOUTH } from '../shaders/ashore';
import type { TierSpec } from '../quality';
import { color } from '../palette';
import {
	cutAt,
	EVENED,
	SEA_SHIFT,
	type Sea,
	setRays,
	SURF,
	WATER,
	type WaterUniforms
} from '../shaders/water';
import { loadMap } from '../textures';
import type { View } from '../view';
import { DISSOLVE } from './cutaway';
import { POLAR, PolarGrid } from './polar';
import { PULSE_PARS, pulseLength } from './webmap';

const { tiles } = seabed;
const TILES = ['grain', 'ripple', 'form', 'rock'] as const;
type TileId = (typeof TILES)[number];

/** Rings and spokes of the ground, rows of the cable on each side, texels of a tile. */
const DETAIL = {
	high: { rings: 244, spokes: 220, rows: 150, texels: 1024 },
	medium: { rings: 164, spokes: 152, rows: 110, texels: 1024 },
	low: { rings: 104, spokes: 84, rows: 70, texels: 512 }
} as const;

/** The second look at a tile is turned by this angle, so that its repetition is not seen. */
const TURN = 2.2;

export interface SeabedTextures {
	tiles: Record<TileId, WebGLRenderTarget>;
	large: Int16Array;
}

/** Fetches the textures, about 1.9 MB, and packs each into the four channels of one texture. */
export async function loadSeabed(renderer: WebGLRenderer, spec: TierSpec): Promise<SeabedTextures> {
	const level = DETAIL[tierOf(spec)];
	const [sheets, large] = await Promise.all([
		Promise.all(TILES.map((id) => loadMap(`seabed-${id}`, 2048, { anisotropy: 1 }))),
		fetch(asset('textures/seabed-large.bin')).then((r) => {
			if (!r.ok) throw new Error(`seabed-large: ${r.status}`);
			return r.arrayBuffer();
		})
	]);
	const packed = {} as Record<TileId, WebGLRenderTarget>;
	TILES.forEach((id, i) => {
		const sheet = sheets[i]!;
		const size = Math.min(level.texels, (sheet.image as ImageBitmap).width / 2);
		packed[id] = pack(renderer, sheet, size, id === 'grain' || id === 'ripple' ? 8 : 4);
		sheet.dispose();
	});
	return { tiles: packed, large: readLarge(large) };
}

export const tierOf = (spec: TierSpec): keyof typeof DETAIL =>
	spec.triangles > 500_000 ? 'high' : spec.triangles > 200_000 ? 'medium' : 'low';

/** Four squares of one gray picture become the channels of a repeating texture. */
function pack(renderer: WebGLRenderer, sheet: Texture, size: number, anisotropy: number): WebGLRenderTarget {
	sheet.generateMipmaps = false;
	sheet.minFilter = LinearFilter;
	const target = new WebGLRenderTarget(size, size, {
		format: RGBAFormat,
		type: UnsignedByteType,
		generateMipmaps: true,
		minFilter: LinearMipmapLinearFilter,
		magFilter: LinearFilter,
		wrapS: RepeatWrapping,
		wrapT: RepeatWrapping,
		anisotropy,
		depthBuffer: false
	});
	const material = new ShaderMaterial({
		blending: NoBlending,
		depthTest: false,
		depthWrite: false,
		toneMapped: false,
		uniforms: { uSheet: { value: sheet } },
		vertexShader:
			'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }',
		// The sheet was stored with its first row on top.
		fragmentShader: /* glsl */ `
			uniform sampler2D uSheet;
			varying vec2 vUv;
			float part(float x, float z) {
				return texture2D(uSheet, vec2((vUv.x + x) * 0.5, 1.0 - (vUv.y + z) * 0.5)).r;
			}
			void main() { gl_FragColor = vec4(part(0.0, 0.0), part(1.0, 0.0), part(0.0, 1.0), part(1.0, 1.0)); }`
	});
	const quad = new Mesh(new PlaneGeometry(1, 1), material);
	quad.frustumCulled = false;
	const before = renderer.getRenderTarget();
	const { autoClear } = renderer;
	renderer.autoClear = false;
	renderer.setRenderTarget(target);
	renderer.render(quad, new OrthographicCamera());
	renderer.setRenderTarget(before);
	renderer.autoClear = autoClear;
	quad.geometry.dispose();
	material.dispose();
	return target;
}

const f = (x: number) => (Number.isInteger(x) ? x.toFixed(1) : String(x));

/** The table of the way, the same on the CPU and here. Distances are from the camera. */
const GROUND = /* glsl */ `
uniform highp sampler2D uWay, uLarge;
/** Sample at the camera and the part after it, samples a metre, number of samples. */
uniform vec4 uWayAt;
/** Height of the camera in two parts, its place across the way, its place in the tile of the gullies. */
uniform vec2 uEyeHigh, uLargeAt;
uniform float uAside, uAlong;
/** The deep place from the camera, along the way. */
uniform float uDeepAt;
${SEA_SHIFT}
/** The table at a distance along the way: height from the camera, slope, place of the cable. */
void rowAt(float dx, out vec4 line, out vec4 zone, out float radius) {
	float at = uWayAt.y + dx * uWayAt.z;
	float i = floor(at);
	float t = at - i;
	float n = uWayAt.x + i;
	t = n < 0.0 ? 0.0 : n > uWayAt.w - 2.0 ? 1.0 : t;
	int a = int(clamp(n, 0.0, uWayAt.w - 2.0));
	vec4 p = texelFetch(uWay, ivec2(a, 0), 0), q = texelFetch(uWay, ivec2(a + 1, 0), 0);
	// With the slopes at both ends, as Way.bed does it: no creases between the samples.
	float h0 = (p.x - uEyeHigh.x) + (p.y - uEyeHigh.y), h1 = (q.x - uEyeHigh.x) + (q.y - uEyeHigh.y);
	float m0 = p.z / uWayAt.z, m1 = q.z / uWayAt.z;
	float h = h0 + t * (m0 + t * (3.0 * (h1 - h0) - 2.0 * m0 - m1 + t * (2.0 * (h0 - h1) + m0 + m1)));
	line = vec4(h, mix(p.z, q.z, t), mix(p.w, q.w, t), 0.0);
	zone = mix(texelFetch(uWay, ivec2(a, 1), 0), texelFetch(uWay, ivec2(a + 1, 1), 0), t);
	radius = mix(texelFetch(uWay, ivec2(a, 2), 0).x, texelFetch(uWay, ivec2(a + 1, 2), 0).x, t);
	float off = dx - uDeepAt;
	if (abs(off) < ${f(FINE.half)}) {
		float g = (off + ${f(FINE.half)}) * ${f(FINE.rate)};
		int b = int(min(g, uWayAt.w - 2.0));
		float fine = mix(texelFetch(uWay, ivec2(b, 3), 0).x, texelFetch(uWay, ivec2(b + 1, 3), 0).x, g - float(b));
		line.z = mix(line.z, fine, smoothstep(${f(FINE.half)}, ${f(FINE.half - FINE.blend)}, abs(off)));
	}
}
/** The same at a place given from the camera: the height and the kind of the ground follow the line of the beach. */
void wayAt(vec2 d, out vec4 line, out vec4 zone, out float radius) {
	rowAt(d.x, line, zone, radius);
	float x = uAlong + d.x, z = uAside + d.y, shift = seaShift(x, z);
	if (abs(shift) < 1e-4) return;
	vec4 there;
	float other;
	rowAt(d.x + shift, there, zone, other);
	line.x = there.x;
	float t = clamp((x - ${f(SHORE.from)}) / ${f(SHORE.to - SHORE.from)}, 0.0, 1.0);
	// The plain behind the beach is level.
	float bent = abs(x + shift - ${f(SHORE.plain)}) < 1e-3 ? 0.0 : there.y;
	line.y = bent * (1.0 - ${f(SHORE.turn * 6)} * z * t * (1.0 - t) / ${f(SHORE.to - SHORE.from)});
	line.w = bent * ${f(SHORE.turn)} * (1.0 - t * t * (3.0 - 2.0 * t));
}
/** Where rock comes out, 0 to 1: in groups, with bare mud between them. */
float outcropsAt(vec2 d) {
	const int n = ${tiles.large.texels};
	ivec2 a = ivec2(floor((uLargeAt + d * ${f(tiles.large.texels / tiles.large.size)}) * 3.0)) + ivec2(97, 41);
	vec2 t = fract((uLargeAt + d * ${f(tiles.large.texels / tiles.large.size)}) * 3.0);
	ivec2 b = (a + 1) & (n - 1);
	a &= n - 1;
	float h = mix(mix(texelFetch(uLarge, a, 0).x, texelFetch(uLarge, ivec2(b.x, a.y), 0).x, t.x),
		mix(texelFetch(uLarge, ivec2(a.x, b.y), 0).x, texelFetch(uLarge, b, 0).x, t.x), t.y);
	return smoothstep(-0.25, 0.45, h);
}
/** Height and slopes of the gullies for a height of 1 m. */
vec3 gulliesAt(vec2 d) {
	const int n = ${tiles.large.texels};
	vec2 at = uLargeAt + d * ${f(tiles.large.texels / tiles.large.size)} - 0.5;
	vec2 i = floor(at), t = at - i;
	ivec2 a = ivec2(i) & (n - 1), b = (a + 1) & (n - 1);
	vec3 low = mix(texelFetch(uLarge, a, 0).xyz, texelFetch(uLarge, ivec2(b.x, a.y), 0).xyz, t.x);
	vec3 top = mix(texelFetch(uLarge, ivec2(a.x, b.y), 0).xyz, texelFetch(uLarge, b, 0).xyz, t.x);
	return mix(low, top, t.y);
}
/** Trough of the cable and its slope across. */
vec2 troughAt(float across) {
	float a = across / ${f(TROUGH.half)}, b = (abs(across) - ${f(TROUGH.rimAt)}) / ${f(TROUGH.rimHalf)};
	float dip = -${f(TROUGH.depth)} * exp(-a * a), rim = ${f(TROUGH.rim)} * exp(-b * b);
	return vec2(dip + rim, -2.0 * a / ${f(TROUGH.half)} * dip - 2.0 * b / ${f(TROUGH.rimHalf)} * rim * sign(across));
}
`;

const DEEP_RADIUS = subsea.diameter / 2;

const tileGlsl = (id: TileId) => {
	const { size, steep, high } = tiles[id];
	return /* glsl */ `
const float ${id.toUpperCase()} = ${f(size)};
vec4 ${id}Of(vec4 t) { return vec4((t.xy * 255.0 - 127.5) * ${f(steep / 127.5)}, (t.z * 255.0 - 127.5) * ${f(high / 127.5)}, t.w * 1.5); }`;
};

export class Seabed {
	readonly group = new Group();
	readonly #grid: PolarGrid;
	readonly #ground: Mesh<BufferGeometry, ShaderMaterial>;
	readonly #laid: Mesh<BufferGeometry, ShaderMaterial>;
	readonly #face: Mesh<BufferGeometry, ShaderMaterial>;
	readonly #line: Mesh<BufferGeometry, ShaderMaterial>;
	readonly #table: DataTexture;
	readonly #large: DataTexture;
	readonly #textures: SeabedTextures;
	readonly #own: ReturnType<typeof groundUniforms>;
	readonly #rays = { middle: new Vector3(), across: new Vector3(), up: new Vector3() };
	/** Metres along the way between which another actor draws the cable; not drawn here. */
	readonly gap = new Vector2(1, 0);
	/** How much of the land behind the beach another actor draws; it is left out here. See `shaders/ashore.ts`. */
	land = 0;

	/**
	 * @param sea the numbers of `setWater`, shared by everything under water
	 * @param way heights along the way; gets the gullies from the textures
	 */
	constructor(
		scene: Scene,
		readonly way: Way,
		textures: SeabedTextures,
		sea: WaterUniforms,
		spec: TierSpec
	) {
		const tier = tierOf(spec);
		const level = DETAIL[tier];
		way.large = textures.large;
		this.#textures = textures;
		this.#table = tableOf(way);
		this.#large = largeOf(textures.large);
		this.#grid = new PolarGrid(level.rings, level.spokes);
		this.#own = groundUniforms(this.#table, this.#large, this.#grid, textures);
		const uniforms = { ...sea, ...this.#own };
		this.#ground = new Mesh(this.#grid.geometry, groundMaterial(uniforms, tier === 'low'));
		this.#ground.frustumCulled = false;
		this.#ground.renderOrder = -10;
		this.#laid = new Mesh(rope(level.rows, tier === 'low' ? 5 : 9), laidMaterial(uniforms));
		this.#laid.frustumCulled = false;
		this.#laid.renderOrder = -9;
		this.#face = new Mesh(curtain(FACE[tier]), faceMaterial(uniforms));
		this.#face.frustumCulled = false;
		this.#face.renderOrder = -11;
		this.#line = new Mesh(ribbon(FACE[tier][1]), lineMaterial(uniforms));
		this.#line.frustumCulled = false;
		this.#line.renderOrder = 21;
		this.group.add(this.#ground, this.#laid, this.#face, this.#line);
		this.group.visible = false;
		scene.add(this.group);
	}

	get triangles(): number {
		const others = [this.#laid, this.#face, this.#line];
		return this.#grid.triangles + others.reduce((sum, m) => sum + m.geometry.index!.count / 3, 0);
	}

	/** Call after `setWater`. */
	update(view: View, sea: Sea, _time: number): void {
		const u = this.#own;
		const eye = (this.#ground.material.uniforms.uEye as { value: Vector3 }).value;
		const on = sea.presence > 0.002 && sea.paper < 0.999;
		this.group.visible = on;
		if (!on) return;
		const { way } = this;
		this.group.quaternion.copy(WAY.quat);
		this.group.scale.setScalar(1 / view.nearUnit);

		const toWay = (this.#ground.material.uniforms.uToWay as { value: Parameters<typeof setRays>[1] }).value;
		setRays(view, toWay, this.#rays.middle, this.#rays.across, this.#rays.up);
		const sight = (this.#ground.material.uniforms.uSight as { value: Vector3 }).value;
		// In water nothing is seen beyond this; from above, as far as the picture shows.
		const above = eye.y > 0 || sea.cut > 0;
		const reach = Math.max(7 / sight.z, above ? view.dist * 14 : 0, 30);
		this.group.visible = this.#grid.update(
			this.#rays,
			(r, cos, sin) => eye.y - way.ground(eye.x + r * cos, eye.z + r * sin),
			reach
		);
		u.uSector.value.copy(this.#grid.sector);
		this.#face.visible = sea.cut > 0.001 && eye.z > cutAt(sea.cut);
		this.#line.visible = this.#face.visible && sea.line > 0.002;
		const block = (BLOCK.to - STATION) / view.metresPerPixel();
		u.uLine.value.set(STATION - eye.x, sea.line, view.dpr);
		u.uPulse.value.set(sea.pulse, sea.glow, Math.min(0.5, pulseLength(view) / Math.max(block, 1)));

		const at = (eye.x - way.from) / way.step;
		u.uWayAt.value.set(Math.floor(at), at - Math.floor(at), 1 / way.step, way.samples);
		const high = Math.round(eye.y / 16) * 16;
		u.uEyeHigh.value.set(high, eye.y - high);
		u.uAside.value = eye.z;
		u.uAlong.value = eye.x;
		const phase = (v: number, size: number) => v / size - Math.floor(v / size);
		const n = tiles.large.texels;
		u.uLargeAt.value.set(phase(eye.x, tiles.large.size) * n, phase(eye.z, tiles.large.size) * n);
		const [c, s] = [Math.cos(TURN), Math.sin(TURN)];
		for (const id of TILES) {
			const { size } = tiles[id];
			u[AT[id]].value.set(
				phase(eye.x, size),
				phase(eye.z, size),
				phase(c * eye.x - s * eye.z, size),
				phase(s * eye.x + c * eye.z, size)
			);
		}
		const off = eye.x - way.drawn;
		u.uDeepAt.value = -off;
		u.uGap.value.set(this.gap.x - off, this.gap.y - off);
		u.uLand.value = this.land;
	}

	dispose(): void {
		this.group.removeFromParent();
		this.#grid.dispose();
		this.#laid.geometry.dispose();
		for (const part of [this.#face, this.#line]) {
			part.geometry.dispose();
			part.material.dispose();
		}
		this.#ground.material.dispose();
		this.#laid.material.dispose();
		this.#table.dispose();
		this.#large.dispose();
		for (const id of TILES) this.#textures.tiles[id].dispose();
	}
}

/** Metres to the right of the cable from where this ground is also under the land of `actors/coast.ts`. */
const FILLED = SOUTH[0] - 5;

const AT = { grain: 'uGrainAt', ripple: 'uRippleAt', form: 'uFormAt', rock: 'uRockAt' } as const;

const groundUniforms = (table: DataTexture, large: DataTexture, grid: PolarGrid, t: SeabedTextures) => ({
	uWay: { value: table },
	uLarge: { value: large },
	uRings: { value: grid.rings },
	uSector: { value: new Vector4() },
	uWayAt: { value: new Vector4() },
	uEyeHigh: { value: new Vector2() },
	uLargeAt: { value: new Vector2() },
	uAside: { value: 0 },
	uAlong: { value: 0 },
	uDeepAt: { value: 0 },
	uGrain: { value: t.tiles.grain.texture },
	uRipple: { value: t.tiles.ripple.texture },
	uForm: { value: t.tiles.form.texture },
	uRock: { value: t.tiles.rock.texture },
	uGrainAt: { value: new Vector4() },
	uRippleAt: { value: new Vector4() },
	uFormAt: { value: new Vector4() },
	uRockAt: { value: new Vector4() },
	uGap: { value: new Vector2(1, 0) },
	uLand: { value: 0 },
	/** The line on the opened coast: its beginning from the camera, how much of it is there, pixels of the screen. */
	uLine: { value: new Vector3(0, 0, 1) },
	/** Its signal: place, brightness, length, as shares of the line. */
	uPulse: { value: new Vector3() },
	uBlue: { value: color('data') }
});

/** Rows: height in two parts, slope, place of the cable; zones; radius of the cable; `Way.fine`. */
function tableOf(way: Way): DataTexture {
	const n = way.samples;
	const data = new Float32Array(n * 4 * 4);
	for (let i = 0; i < n; i++) {
		const h = way.line[i * 4]!;
		const high = Math.round(h / 16) * 16;
		data.set([high, h - high, way.line[i * 4 + 1]!, way.line[i * 4 + 2]!], i * 4);
		data[(n * 2 + i) * 4] = way.line[i * 4 + 3]!;
		data[(n * 3 + i) * 4] = way.fine[i]!;
	}
	data.set(way.zones, n * 4);
	return exact(data, n, 4);
}

/** Height and slopes of the gullies, for a height of 1. */
function largeOf(texels: Int16Array): DataTexture {
	const { size, texels: n, high } = tiles.large;
	const data = new Float32Array(n * n * 4);
	const h = (i: number, j: number) => (texels[((j + n) % n) * n + ((i + n) % n)]! / 32767) * high;
	const d = (2 * size) / n;
	for (let j = 0, k = 0; j < n; j++)
		for (let i = 0; i < n; i++, k += 4) {
			data[k] = h(i, j);
			data[k + 1] = (h(i + 1, j) - h(i - 1, j)) / d;
			data[k + 2] = (h(i, j + 1) - h(i, j - 1)) / d;
		}
	return exact(data, n, n);
}

function exact(data: Float32Array, width: number, height: number): DataTexture {
	const texture = new DataTexture(data, width, height, RGBAFormat, FloatType);
	texture.minFilter = texture.magFilter = NearestFilter;
	texture.needsUpdate = true;
	return texture;
}

type Uniforms = WaterUniforms & ReturnType<typeof groundUniforms>;

const SHARED = /* glsl */ `
uniform sampler2D uGrain, uRipple, uForm, uRock;
uniform vec4 uGrainAt, uRippleAt, uFormAt, uRockAt;
${TILES.map(tileGlsl).join('')}
`;

function groundMaterial(uniforms: Uniforms, low: boolean): ShaderMaterial {
	return new ShaderMaterial({
		uniforms,
		toneMapped: false,
		defines: low ? { LOW: 1 } : {},
		vertexShader: /* glsl */ `
			${GROUND}
			${POLAR}
			${SHARED}
			uniform vec3 uEye;
			uniform float uLand;
			varying vec3 vRel;
			varying vec4 vZone;
			varying vec4 vLie;
			varying float vWarp;
			float detail(float apart, float size, sampler2D t) {
				return log2(max(apart * float(textureSize(t, 0).x) / size, 1.0));
			}
			void main() {
				float apart;
				vec2 d = onRing(position, apart);
				vec4 line, zone;
				float radius;
				wayAt(d, line, zone, radius);
				float across = uAside + d.y - line.z;
				float wide = mix(${f(NARROW)}, 1.0, smoothstep(${f(CORRIDOR[0])}, ${f(CORRIDOR[1])}, abs(across)));
				vec3 big = gulliesAt(d);
				// The rocks are shifted and stretched a little from place to place, so that no two tiles look alike.
				vWarp = big.x;
				vec2 rockUv = uRockAt.xy + d / ROCK + vWarp * vec2(0.07, 0.11);
				big *= zone.x * wide;
				// Rocks come close to the cable here and stay away there, but are never under it.
				float uneven = textureLod(uRock, (uRockAt.xy + d / ROCK) * 2.0, 5.0).w;
				float free = smoothstep(1.2, 5.0, abs(across) - 22.0 * max(uneven - 0.56, 0.0));
				float beside = smoothstep(0.05, 0.45, abs(across));
				float h = line.x + big.x;
				float rock = zone.y * free * outcropsAt(d);
				if (rock > 0.0) h += rock * rockOf(textureLod(uRock, rockUv, detail(apart, ROCK, uRock))).z;
				if (apart < 0.6) {
					float mud = (1.0 - zone.z) * beside;
					h += mud * formOf(textureLod(uForm, uFormAt.xy + d / FORM, detail(apart, FORM, uForm))).z;
					h += zone.z * zone.w * beside * rippleOf(textureLod(uRipple, uRippleAt.xy + d / RIPPLE, detail(apart, RIPPLE, uRipple))).z;
				}
				if (apart < 0.05) h += beside * grainOf(textureLod(uGrain, uGrainAt.xy + d / GRAIN, detail(apart, GRAIN, uGrain))).z;
				float scale = radius / ${f(DEEP_RADIUS)};
				h += troughAt(across / scale).x * scale * (1.0 - smoothstep(0.02, 0.12, apart));
				vRel = vec3(d.x, h, d.y);
				vZone = vec4(rock, zone.z, zone.w, big.x);
				vLie = vec4(line.y + big.y, line.w + big.z, across, radius);
				gl_Position = projectionMatrix * modelViewMatrix * vec4(vRel, 1.0);
				// South of the station the land has holes. There this ground lies far behind it, and fills them.
				float behind = uLand * smoothstep(${f(FILLED - 120)}, ${f(FILLED)}, uAside + d.y);
				if (behind > 0.0) {
					vec4 far = projectionMatrix * modelViewMatrix * vec4(vRel * (1.0 + 1.5 * behind), 1.0);
					gl_Position.z = far.z / max(far.w, 1e-6) * gl_Position.w;
				}
			}`,
		fragmentShader: /* glsl */ `
			${WATER}
			${EVENED}
			${SHARED}
			${DISSOLVE}
			${SURF}
			uniform float uLand;
			uniform vec3 uSkyLow;
			varying vec3 vRel;
			varying vec4 vZone;
			varying vec4 vLie;
			varying float vWarp;
			const mat2 TURNED = mat2(${f(Math.cos(TURN))}, ${f(Math.sin(TURN))}, ${f(-Math.sin(TURN))}, ${f(Math.cos(TURN))});
			vec2 unturned(vec2 s) { return s * TURNED; }
			/** Slope of the low mound over the cable. */
			const float FILL = 0.9;
			vec2 troughSlope(float across) {
				float a = across / ${f(TROUGH.half)}, b = (abs(across) - ${f(TROUGH.rimAt)}) / ${f(TROUGH.rimHalf)};
				return vec2(0.0, 2.0 * a / ${f(TROUGH.half)} * ${f(TROUGH.depth)} * exp(-a * a)
					- 2.0 * b / ${f(TROUGH.rimHalf)} * ${f(TROUGH.rim)} * exp(-b * b) * sign(across));
			}
			void main() {
				vec3 p = vRel;
				float height = uEye.y + p.y;
				if (uEye.z + p.z > uCut || dissolved(uPresence)) discard;
				if (uLand > 0.0) {
					// The land of the station takes the other pixels. A little of both is there, so that no gap opens.
					vec2 at = uEye.xz + p.xz;
					float theirs = uLand * (1.0 - smoothstep(${f(BEACH[0])}, ${f(BEACH[1])}, at.x + seaShift(at.x, at.y) + 3.0));
					if (at.y < ${f(FILLED)} && (theirs > 0.999 || (theirs > 0.0 && !dissolved(theirs)))) discard;
				}
				float paper = gone(p);
				if (paper > 0.997) {
					// Beside the opened block there is nothing; its side can be seen there.
					if (uBlock.z > 0.0) discard;
					gl_FragColor = vec4(toScreen(uPaper), 1.0);
					return;
				}
				vec2 d = p.xz;
				float s = length(p);
				float depth = -height;
				float across = vLie.z;
				float grainSize = s * uPixel;
				float beside = smoothstep(0.02, 0.25, abs(across));

				vec4 rock = rockOf(texture2D(uRock, uRockAt.xy + d / ROCK + vWarp * vec2(0.07, 0.11)));
				vec4 form = formOf(texture2D(uForm, uFormAt.xy + d / FORM));
				vec4 grain = grainOf(texture2D(uGrain, uGrainAt.xy + d / GRAIN));
				#ifndef LOW
					// Twice, the second time turned: where each is seen follows from another tile.
					float m = smoothstep(-0.35, 0.35, rock.z + 2.0 * rock.w - 2.0);
					vec4 form2 = formOf(texture2D(uForm, uFormAt.zw + TURNED * d / FORM));
					form2.xy = unturned(form2.xy);
					float n = smoothstep(-0.02, 0.02, form.z);
					form = mix(form, form2, m);
					vec4 grain2 = grainOf(texture2D(uGrain, uGrainAt.zw + TURNED * d / GRAIN));
					grain2.xy = unturned(grain2.xy);
					grain = mix(grain, grain2, n);
				#endif
				vec4 ripple = rippleOf(texture2D(uRipple, uRippleAt.xy + d / RIPPLE));

				float sand = vZone.y, waves = vZone.z * sand;
				float stony = vZone.x;
				float bare = stony * (1.0 - smoothstep(0.62, 0.92, rock.w));
				float mud = 1.0 - sand;
				// From afar the single marks would only show that they repeat.
				float marks = 1.0 - 0.65 * smoothstep(0.008, 0.05, grainSize);

				// On the beach: what the last wave has left, and the sand over the cable, which was dug and filled.
				float land = smoothstep(-0.35, 0.0, height);
				vec4 surf = land > 0.0 || depth < 1.5 ? surfAt(d, vec2(grainSize / max(abs(p.y) / s, 0.02), grainSize)) : vec4(0.0);
				// From afar the strip of wet sand would be a thin dark line.
				float wet = mix(1.0, surf.z * (1.0 - smoothstep(0.1, 0.6, grainSize)), land), dry = 1.0 - wet;
				float filled = land * (1.0 - smoothstep(0.4, 0.62, abs(across) + 0.22 * (softly((uEye.x + d.x) / 0.45, across > 0.0 ? 3.0 : 8.0) - 0.5))) * mix(1.0, 0.35, wet)
					* (1.0 - smoothstep(0.12, 0.45, grainSize));

				vec2 slope = vLie.xy + stony * rock.xy
					+ dry * (1.0 - 0.85 * filled) * mix(0.15, 0.8, smoothstep(0.3, 0.7, softly((uEye.x + d.x) / 2.1, (uEye.z + d.y) / 3.4))) * ripple.xy
					+ filled * vec2(0.0, FILL * across * exp(-across * across / 0.1))
					+ beside * (mud * (1.0 - 0.7 * bare) * form.xy * 1.15 * marks + waves * 0.5 * ripple.xy)
					+ mix(0.45, 1.0, beside) * mix(0.62, 0.5, sand) * grain.xy;
				float scale = vLie.w / ${f(DEEP_RADIUS)};
				float fine = (1.0 - smoothstep(0.006, 0.03, grainSize / scale)) * smoothstep(${f(BURIED[0])}, ${f(BURIED[1])}, depth);
				slope += troughSlope(across / scale) * fine;
				vec3 normal = normalize(vec3(-slope.x, 1.0, -slope.y));

				// Dark sand of this coast, gray silt, brown clay of the deep plain, bare rock.
				vec3 silt = mix(vec3(0.30, 0.275, 0.235), vec3(0.365, 0.315, 0.262), smoothstep(1500.0, 4200.0, depth));
				vec3 ground = mix(silt, vec3(0.335, 0.30, 0.25), sand);
				// On the shelf, strips of coarse dark sand between the fine.
				ground *= 1.0 - 0.22 * smoothstep(-0.3, 0.6, form.z * 22.0 + rock.z * 0.5) * smoothstep(10.0, 30.0, depth) * smoothstep(0.02, 0.3, sand);
				ground = mix(ground, vec3(0.155, 0.145, 0.135), bare);
				// In the first metres of water the sand is pale and clean.
				ground = mix(ground, vec3(0.40, 0.325, 0.305), sand * (1.0 - smoothstep(6.0, 34.0, depth)) * 0.85);
				float tone = mix(1.0, rock.w * 1.12, stony) * mix(1.0, form.w, mud * beside * marks) * mix(1.0, ripple.w, waves)
					* mix(1.0, grain.w, 0.9);
				// Wet sand is darker; dry sand and what grows behind it is not under water.
				ground = mix(ground, mix(vec3(0.27, 0.245, 0.205), vec3(0.50, 0.46, 0.385), dry), smoothstep(-0.9, 0.0, height));
				ground *= 1.0 - filled * (0.1 + 0.22 * (softly((uEye.x + d.x) / 0.16, (uEye.z + d.y) / 0.12) - 0.5));
				ground = mix(ground, vec3(0.47, 0.49, 0.40), smoothstep(3.5, 6.5, height + form.z * 8.0));
				// Beside the land of the station the hills are as light as that land.
				ground = mix(ground, vec3(0.31, 0.355, 0.285), smoothstep(12.0, 60.0, height + form.z * 60.0) * (1.0 - 0.75 * uLand));

				// Close to the cable: the shade it throws, and the mud that was stirred up beside it.
				float r = vLie.w;
				float touch = exp(-max(abs(across) - r, 0.0) / (r * 0.7));
				tone *= 1.0 - 0.55 * touch * fine;
				tone *= 1.0 + 0.07 * exp(-pow(across / (scale * 0.11), 2.0)) * (1.0 - smoothstep(0.05, 0.4, grainSize));
				vec3 toLamp = uLamp.xyz - p;
				float shadow = 0.0;
				float reachOut = 2.0 * r * abs(toLamp.z) / max(toLamp.y, 0.05);
				float side = -across * sign(toLamp.z);
				// Also right under the cable, or a light line would shine between it and its shadow.
				shadow = smoothstep(-0.95 * r, 0.0, side) * (1.0 - smoothstep(reachOut * 0.75 + r, reachOut * 1.15 + r * 1.8, side)) * fine;

				// Daylight comes from all over the window above, a little more from one side.
				vec3 relief = normalize(vec3(-slope.x * 1.5, 1.0, -slope.y * 1.5));
				float open = 0.22 + 0.96 * max(dot(relief, normalize(mix(vec3(-0.5, 0.74, -0.42), vec3(-0.35, 0.5, -0.62), land))), 0.0);
				open = mix(open, 0.98, 0.8 * uLand * land);
				float sharp = exp(-max(depth, 0.0) / 60.0);
				float net = depth > 0.0 && depth < 40.0 ? dapple(d, depth, grainSize * clamp(0.4 * s / max(abs(p.y), 0.01), 1.0, 6.0)) : 1.0;
				vec3 light = daylightAt(depth) * net * mix(0.55 + 0.45 * normal.y, open, 0.55 + 0.45 * sharp)
					+ lampAt(p, normal) * (1.0 - 0.72 * shadow);
				vec3 lit = ground * tone * light * (1.0 + 0.4 * land);
				if (surf.x + surf.y + wet * land > 0.0 && uEye.y > -0.2) {
					// Wet sand is a dull mirror of the sky, the film of a wave a clear one.
					float c = max(-dot(p / s, normalize(vec3(-slope.x * 0.12, 1.0, -slope.y * 0.12))), 0.02);
					float mirror = 0.02 + 0.98 * pow(1.0 - c, 5.0);
					vec3 sky = mix(uSkyLow, uPaper, 0.5) * 0.94;
					float gloss = land * max(surf.y * 0.95, 0.42 * wet * wet);
					lit = mix(lit * (1.0 - 0.16 * surf.y * land), sky, mirror * gloss);
					// The foam throws a thin shade on the sand in front of it.
					lit *= 1.0 - 0.12 * land * exp(-surf.w / 0.06) * (1.0 - surf.x);
					lit = mix(lit, vec3(0.93, 0.945, 0.94), surf.x * land);
				}
				vec3 seen = throughWater(lit, p);
				// The haze lies over the sea, not in it: it counts to the place where one looks into the water.
				if (uEye.y > 0.0) paper = max(paper, hazeAt(height < 0.0 ? s * uEye.y / -p.y : s));
				gl_FragColor = vec4(evened(mix(toScreen(seen), toScreen(uPaper), paper)), 1.0);
			}`
	});
}

/** Columns of the side and of the front of the opened coast. */
const FACE = { high: [70, 480], medium: [44, 300], low: [24, 170] } as const;

/**
 * A strip of columns: x from -1 (the back) to 0 along the side of the block and from 0 to 1 along
 * its front, y 0 on the ground and 1 at the foot, z 1 on the side.
 */
function curtain([side, front]: readonly [number, number]): BufferGeometry {
	const columns: [number, number][] = [];
	for (let i = 0; i <= side; i++) columns.push([i / side - 1, 1]);
	for (let i = 0; i <= front; i++) columns.push([i / front, 0]);
	const at = new Float32Array(columns.flatMap(([x, z]) => [x, 0, z, x, 1, z]));
	const index: number[] = [];
	for (let i = 0; i + 1 < columns.length; i++)
		if (i !== side) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(at, 3));
	geometry.setIndex(index);
	return geometry;
}

/** Height of the ground in the plane of a cut, from the camera. */
const CUT_GROUND = /* glsl */ `
uniform vec4 uBlock, uMiddle;
uniform vec3 uEye;
uniform float uCut, uPixel;
float cutGround(float x, float z) {
	vec4 line, zone;
	float radius;
	wayAt(vec2(x, z), line, zone, radius);
	float wide = mix(${f(NARROW)}, 1.0, smoothstep(${f(CORRIDOR[0])}, ${f(CORRIDOR[1])}, abs(uEye.z + z - line.z)));
	return line.x + gulliesAt(vec2(x, z)).x * zone.x * wide;
}
/** The ends of the front, no farther away than can be seen. */
vec2 frontEnds() { float far = uMiddle.w * 8.0; return clamp(uBlock.xy, -far, far); }
`;

/**
 * The front and the side of the opened coast. Its upper edge is the ground. Below it lie layers of
 * sediment that get thicker and firmer with depth, as a drawing shows them: that they are there is
 * known, their number and thickness here are invented.
 */
function faceMaterial(uniforms: Uniforms): ShaderMaterial {
	return new ShaderMaterial({
		uniforms,
		toneMapped: false,
		side: DoubleSide,
		vertexShader: /* glsl */ `
			${GROUND}
			${CUT_GROUND}
			varying vec3 vRel;
			varying vec2 vTop;
			void main() {
				vec2 ends = frontEnds();
				float x = mix(ends.x, ends.y, max(position.x, 0.0));
				float z = uCut - uEye.z + min(position.x, 0.0) * uBlock.w;
				float top = cutGround(x, z);
				// A hair higher than the ground behind it, so that no gap opens between them.
				top += uPixel * length(vec3(x, top, z)) * 0.8;
				vRel = vec3(x, mix(top, ${f(BLOCK.foot)} - uEye.y, position.y), z);
				vTop = vec2(top, position.z);
				gl_Position = projectionMatrix * modelViewMatrix * vec4(vRel, 1.0);
			}`,
		fragmentShader: /* glsl */ `
			${WATER}
			${EVENED}
			varying vec3 vRel;
			varying vec2 vTop;
			/** 1 on a line of so many pixels, d pixels away from its middle. */
			float ink(float d, float wide) { return clamp(wide * 0.5 + 0.5 - abs(d), 0.0, 1.0) * min(wide, 1.0); }
			void main() {
				if (uPresence < 0.5) discard;
				float x = uEye.x + vRel.x - 0.6 * vTop.y * (uCut - uEye.z - vRel.z);
				float under = vTop.x - vRel.y, pixel = uPixel * length(vRel);
				float ground = uEye.y + vTop.x;
				// At the top the layers follow the ground; farther down they lie flatter and bend a little.
				float deep = smoothstep(0.0, 1.0, under / 1200.0);
				float lie = under - 0.4 * ground * deep + smoothstep(8.0, 260.0, under) * (15.0 * sin(x / 310.0 + 0.7) + 5.0 * sin(x / 122.0 + 2.0));
				lie = max(lie, 0.0);
				const float FIRST = 46.0, MANY = 4.2;
				float layer = MANY * log(1.0 + lie / FIRST);
				float i = floor(layer + 0.5), off = (layer - i) * (lie + FIRST) / MANY / pixel;
				float own = fract(sin(floor(layer) * 91.7 + 4.0) * 437.5);
				vec3 color = mix(vec3(0.70, 0.645, 0.545), vec3(0.50, 0.475, 0.435), smoothstep(0.0, 4.0, layer));
				color = mix(color, vec3(0.43, 0.405, 0.365), smoothstep(4.0, 11.0, layer));
				color *= 0.96 + 0.08 * own;
				color *= 1.0 - (i > 0.5 ? mix(0.2, 0.13, smoothstep(0.0, 6.0, layer)) * ink(off, 1.0) : 0.0);
				// The side lies in a soft shade. The edge of the ground is a thin dark line.
				color *= 1.0 - 0.2 * vTop.y;
				color = mix(color, vec3(0.085, 0.075, 0.06), 0.8 * (1.0 - smoothstep(1.2, 2.2, under / pixel)));
				gl_FragColor = vec4(evened(mix(toScreen(color), toScreen(uPaper), paperAt(vRel))), 1.0);
			}`
	});
}

/** A flat strip: x from 0 to 1 along it, y -1 and 1 on its edges. */
function ribbon(columns: number): BufferGeometry {
	const at = new Float32Array((columns + 1) * 6);
	const index = new Uint16Array(columns * 6);
	for (let i = 0; i <= columns; i++) {
		at.set([i / columns, -1, 0, i / columns, 1, 0], i * 6);
		if (i < columns) index.set([i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3], i * 6);
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(at, 3));
	geometry.setIndex(new BufferAttribute(index, 1));
	return geometry;
}

/**
 * The cable on the front of the opened coast, as a line of the atlas: from the place of the station
 * under the sand, then on the sea floor to the end of the block. Its width is the one of the lines in
 * the other pictures, not the one of the cable.
 */
function lineMaterial(uniforms: Uniforms): ShaderMaterial {
	return new ShaderMaterial({
		uniforms,
		toneMapped: false,
		transparent: true,
		depthTest: false,
		depthWrite: false,
		side: DoubleSide,
		vertexShader: /* glsl */ `
			${GROUND}
			${CUT_GROUND}
			uniform vec3 uLine;
			varying float vEdge, vRun, vFrom;
			const float HALF = 11.0;
			vec2 placeAt(float x, float z, out float pixel) {
				float y = cutGround(x, z);
				pixel = uPixel * length(vec3(x, y, z));
				// In the sand it runs a little under the edge of the ground, in the sea on it.
				float lies = smoothstep(${f(BURIED[0])}, ${f(BURIED[1] * 4)}, -(uEye.y + y));
				return vec2(x, y - mix(5.0, 0.6, lies) * uLine.z * pixel);
			}
			void main() {
				float z = uCut - uEye.z, pixel, other;
				vec2 from = placeAt(uLine.x, z, pixel);
				// The strip begins before the line, so that there is room for its first point.
				float first = uLine.x - HALF * uLine.z * pixel;
				float x = mix(first, uBlock.y, position.x);
				vec2 at = placeAt(x, z, pixel);
				// The direction of a longer piece, so that the edges do not cross in a bend.
				float step = 2.2 * HALF * uLine.z * pixel;
				vec2 along = normalize(placeAt(x + step, z, other) - placeAt(x - step, z, other));
				vEdge = position.y * HALF * uLine.z;
				vRun = (x - uLine.x) / (uBlock.y - uLine.x);
				vFrom = (x - uLine.x) / pixel;
				at += vec2(-along.y, along.x) * vEdge * pixel;
				gl_Position = projectionMatrix * modelViewMatrix * vec4(at, z, 1.0);
			}`,
		fragmentShader: /* glsl */ `
			uniform vec3 uBlue, uPulse, uPaper, uLine;
			uniform float uPresence, uPaperShare;
			varying float vEdge, vRun, vFrom;
			#define uDpr uLine.z
			${PULSE_PARS}
			void main() {
				// Hardly wider than the line, so that it stays on it in every bend.
				vec2 lit = pulse(uPulse.x - vRun, uPulse.z * 0.55) * uPulse.y * vec2(0.25, 0.6);
				vec4 c = signal(lit, 1.0) * vec4(1.0, 1.0, 1.0, step(0.0, vFrom));
				// A thin light edge keeps it apart from the dark water.
				float ends = length(vec2(min(vFrom, 0.0), vEdge));
				float edge = clamp(2.5 * uDpr + 0.5 - ends, 0.0, 1.0) * 0.55 * step(0.0, vFrom);
				float point = length(vec2(vFrom, vEdge));
				float dot_ = clamp(3.6 * uDpr + 0.5 - point, 0.0, 1.0), rim = clamp(5.0 * uDpr + 0.5 - point, 0.0, 1.0);
				edge = max(edge, rim * 0.9);
				c = vec4(mix(c.rgb, uBlue, dot_), max(c.a, dot_));
				float alpha = c.a + edge * (1.0 - c.a);
				if (alpha < 0.004) discard;
				vec3 color = (c.rgb * c.a + uPaper * edge * (1.0 - c.a)) / alpha;
				gl_FragColor = vec4(color, alpha * uLine.y * uPresence * (1.0 - smoothstep(0.0, 0.7, uPaperShare)));
				#include <colorspace_fragment>
			}`
	});
}

/** A tube whose rows are placed by the shader: from -1 to 1 along it, the angle round it. */
function rope(rows: number, sides: number): BufferGeometry {
	const n = rows * 2 + 1;
	const at = new Float32Array(n * (sides + 1) * 3);
	const index = new Uint16Array((n - 1) * sides * 6);
	for (let i = 0, k = 0; i < n; i++)
		for (let j = 0; j <= sides; j++, k++) at.set([i / rows - 1, (j / sides) * 2 * Math.PI, 0], k * 3);
	for (let i = 0, k = 0; i < n - 1; i++)
		for (let j = 0; j < sides; j++, k += 6) {
			const a = i * (sides + 1) + j;
			const b = a + sides + 1;
			index.set([a, b, a + 1, a + 1, b, b + 1], k);
		}
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(at, 3));
	geometry.setIndex(new BufferAttribute(index, 1));
	return geometry;
}

function laidMaterial(uniforms: Uniforms): ShaderMaterial {
	return new ShaderMaterial({
		uniforms,
		toneMapped: false,
		transparent: true,
		vertexShader: /* glsl */ `
			${GROUND}
			uniform float uPixel;
			uniform vec3 uEye;
			varying vec3 vRel, vNormal;
			varying vec4 vRope;
			vec3 axisAt(float dx, out float radius) {
				vec4 line, zone;
				rowAt(dx, line, zone, radius);
				float z = line.z - uAside;
				wayAt(vec2(dx, z), line, zone, radius);
				float scale = radius / ${f(DEEP_RADIUS)};
				float h = line.x + gulliesAt(vec2(dx, z)).x * zone.x * ${f(NARROW)} + troughAt(0.0).x * scale
					+ radius * mix(-1.6, ${f(subsea.ground.rest / DEEP_RADIUS)}, smoothstep(${f(BURIED[0])}, ${f(BURIED[1])}, -(line.x + uEye.y)));
				return vec3(dx, h, z);
			}
			void main() {
				float dx = sign(position.x) * 0.25 * (exp(abs(position.x) * 10.4) - 1.0);
				float radius, other;
				vec3 at = axisAt(dx, radius);
				float step = 0.25 + abs(dx) * 0.02;
				vec3 along = normalize(axisAt(dx + step, other) - axisAt(dx - step, other));
				vec3 side = normalize(cross(along, vec3(0.0, 1.0, 0.0)));
				vec3 up = cross(side, along);
				float s = length(at);
				// Never thinner on the screen than a fine line, which it soon is.
				float half_ = max(radius, 1.15 * uPixel * s);
				vNormal = side * cos(position.y) + up * sin(position.y);
				vRel = at + vNormal * half_ + up * (half_ - radius) * 0.7;
				vRope = vec4(dx, radius / half_, radius, position.y);
				gl_Position = projectionMatrix * modelViewMatrix * vec4(vRel * (1.0 - 0.0015 * smoothstep(0.5, 6.0, s)), 1.0);
			}`,
		fragmentShader: /* glsl */ `
			${WATER}
			${EVENED}
			${DISSOLVE}
			uniform vec2 uGap;
			varying vec3 vRel, vNormal;
			varying vec4 vRope;
			const vec3 OWN = vec3(0.30, 0.36, 0.38);
			void main() {
				float height = uEye.y + vRel.y;
				if (uEye.z + vRel.z > uCut + 0.1 || dissolved(uPresence) || (vRope.x > uGap.x && vRope.x < uGap.y)) discard;
				vec3 n = normalize(vNormal);
				float depth = -height;
				// Near the coast it is thicker and wears tarred yarn. It is as pale there as farther down, and has a
				// little light of its own, so that the eye can follow one line all the way.
				float armored = smoothstep(${f(DEEP_RADIUS * 1.2)}, ${f(DEEP_RADIUS * 2.2)}, vRope.z);
				vec3 sheath = mix(vec3(0.74, 0.725, 0.68), vec3(0.60, 0.575, 0.51), armored);
				float open = 0.4 + 0.6 * max(dot(n, normalize(vec3(-0.3, 0.9, -0.32))), 0.0);
				vec3 light = daylightAt(depth) * open + lampAt(vRel, n) + OWN * smoothstep(1.0, 30.0, depth) * (1.0 - 0.6 * vRope.y);
				sheath *= 1.0 + 0.35 * (1.0 - vRope.y);
				vec3 seen = throughWater(sheath * light, vRel);
				// What is thinner than a pixel covers only a part of it; a line is left so that it can be followed.
				float cover = clamp(0.9 + 0.5 * vRope.y, 0.0, 1.0);
				float paper = gone(vRel);
				float end = 1.0 - smoothstep(0.75, 1.0, length(vRel) * uSight.b / 5.0);
				float alpha = cover * end * smoothstep(0.4, 1.0, depth);
				if (alpha < 0.004) discard;
				gl_FragColor = vec4(evened(mix(toScreen(seen), toScreen(uPaper), paper)), alpha);
			}`
	});
}
