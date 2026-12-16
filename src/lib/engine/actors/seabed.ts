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
import { BLOCK, BURIED, CORRIDOR, FINE, NARROW, readLarge, TROUGH, WAY, type Way } from '../../ocean/way';
import { asset } from '../assets';
import type { TierSpec } from '../quality';
import { cutAt, EVENED, type Sea, setRays, WATER, type WaterUniforms } from '../shaders/water';
import { loadMap } from '../textures';
import type { View } from '../view';
import { DISSOLVE } from './cutaway';
import { POLAR, PolarGrid } from './polar';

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
uniform float uAside;
/** The deep place from the camera, along the way. */
uniform float uDeepAt;
void wayAt(float dx, out vec4 line, out vec4 zone, out float radius) {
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
	readonly #table: DataTexture;
	readonly #large: DataTexture;
	readonly #textures: SeabedTextures;
	readonly #own: ReturnType<typeof groundUniforms>;
	readonly #rays = { middle: new Vector3(), across: new Vector3(), up: new Vector3() };
	/** Metres along the way between which another actor draws the cable; not drawn here. */
	readonly gap = new Vector2(1, 0);
	/** Draw the land behind the beach too, until there is a better one. */
	land = true;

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
		this.group.add(this.#ground, this.#laid, this.#face);
		this.group.visible = false;
		scene.add(this.group);
	}

	get triangles(): number {
		return this.#grid.triangles + (this.#laid.geometry.index!.count + this.#face.geometry.index!.count) / 3;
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

		const at = (eye.x - way.from) / way.step;
		u.uWayAt.value.set(Math.floor(at), at - Math.floor(at), 1 / way.step, way.samples);
		const high = Math.round(eye.y / 16) * 16;
		u.uEyeHigh.value.set(high, eye.y - high);
		u.uAside.value = eye.z;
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
		u.uLand.value = this.land ? 1 : 0;
	}

	dispose(): void {
		this.group.removeFromParent();
		this.#grid.dispose();
		this.#laid.geometry.dispose();
		this.#face.geometry.dispose();
		this.#face.material.dispose();
		this.#ground.material.dispose();
		this.#laid.material.dispose();
		this.#table.dispose();
		this.#large.dispose();
		for (const id of TILES) this.#textures.tiles[id].dispose();
	}
}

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
	uLand: { value: 1 }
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
				wayAt(d.x, line, zone, radius);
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
				vLie = vec4(line.y + big.y, big.z, across, radius);
				gl_Position = projectionMatrix * modelViewMatrix * vec4(vRel, 1.0);
			}`,
		fragmentShader: /* glsl */ `
			${WATER}
			${EVENED}
			${SHARED}
			${DISSOLVE}
			uniform float uLand;
			varying vec3 vRel;
			varying vec4 vZone;
			varying vec4 vLie;
			varying float vWarp;
			const mat2 TURNED = mat2(${f(Math.cos(TURN))}, ${f(Math.sin(TURN))}, ${f(-Math.sin(TURN))}, ${f(Math.cos(TURN))});
			vec2 unturned(vec2 s) { return s * TURNED; }
			vec2 troughSlope(float across) {
				float a = across / ${f(TROUGH.half)}, b = (abs(across) - ${f(TROUGH.rimAt)}) / ${f(TROUGH.rimHalf)};
				return vec2(0.0, 2.0 * a / ${f(TROUGH.half)} * ${f(TROUGH.depth)} * exp(-a * a)
					- 2.0 * b / ${f(TROUGH.rimHalf)} * ${f(TROUGH.rim)} * exp(-b * b) * sign(across));
			}
			void main() {
				vec3 p = vRel;
				float height = uEye.y + p.y;
				if (uEye.z + p.z > uCut || dissolved(uPresence) || (uLand < 0.5 && height > 0.0)) discard;
				float paper = gone(p);
				if (paper > 0.997) { gl_FragColor = vec4(toScreen(uPaper), 1.0); return; }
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

				vec2 slope = vLie.xy + stony * rock.xy
					+ beside * (mud * (1.0 - 0.7 * bare) * form.xy * 1.15 * marks + waves * ripple.xy)
					+ mix(0.45, 1.0, beside) * mix(0.62, 0.5, sand) * grain.xy;
				float scale = vLie.w / ${f(DEEP_RADIUS)};
				float fine = (1.0 - smoothstep(0.006, 0.03, grainSize / scale)) * smoothstep(${f(BURIED[0])}, ${f(BURIED[1])}, depth);
				slope += troughSlope(across / scale) * fine;
				vec3 normal = normalize(vec3(-slope.x, 1.0, -slope.y));

				// Dark sand of this coast, gray silt, brown clay of the deep plain, bare rock.
				vec3 silt = mix(vec3(0.30, 0.275, 0.235), vec3(0.365, 0.315, 0.262), smoothstep(1500.0, 4200.0, depth));
				vec3 ground = mix(silt, vec3(0.335, 0.30, 0.25), sand);
				// On the shelf, strips of coarse dark sand between the fine.
				ground *= 1.0 - 0.3 * smoothstep(-0.2, 0.5, form.z * 22.0 + rock.z * 0.5) * smoothstep(3.0, 14.0, depth) * smoothstep(0.02, 0.3, sand);
				ground = mix(ground, vec3(0.155, 0.145, 0.135), bare);
				float tone = mix(1.0, rock.w * 1.12, stony) * mix(1.0, form.w, mud * beside * marks) * mix(1.0, ripple.w, waves)
					* mix(1.0, grain.w, 0.9);
				// Wet sand is darker; dry sand and what grows behind it is not under water.
				float dry = smoothstep(0.05, 1.5, height);
				ground = mix(ground, vec3(0.50, 0.47, 0.41), smoothstep(-1.2, 1.5, height) * 0.5 + 0.5 * dry);
				ground = mix(ground, vec3(0.47, 0.49, 0.40), smoothstep(3.5, 6.5, height + form.z * 8.0));
				ground = mix(ground, vec3(0.31, 0.355, 0.285), smoothstep(12.0, 60.0, height + form.z * 60.0));

				// Close to the cable: the shade it throws, and the mud that was stirred up beside it.
				float r = vLie.w;
				float touch = exp(-max(abs(across) - r, 0.0) / (r * 0.7));
				tone *= 1.0 - 0.55 * touch * fine;
				tone *= 1.0 + 0.07 * exp(-pow(across / (scale * 0.11), 2.0)) * (1.0 - smoothstep(0.05, 0.4, grainSize));
				vec3 toLamp = uLamp.xyz - p;
				float shadow = 0.0;
				float reachOut = 2.0 * r * abs(toLamp.z) / max(toLamp.y, 0.05);
				float side = -across * sign(toLamp.z);
				shadow = smoothstep(0.0, r, side) * (1.0 - smoothstep(reachOut * 0.75 + r, reachOut * 1.15 + r * 1.8, side)) * fine;

				// Daylight comes from all over the window above, a little more from one side.
				vec3 relief = normalize(vec3(-slope.x * 1.5, 1.0, -slope.y * 1.5));
				float open = 0.22 + 0.96 * max(dot(relief, normalize(vec3(-0.5, 0.74, -0.42))), 0.0);
				float sharp = exp(-max(depth, 0.0) / 60.0);
				float net = depth > 0.0 && depth < 40.0 ? dapple(d, depth, grainSize) : 1.0;
				vec3 light = daylightAt(depth) * net * mix(0.55 + 0.45 * normal.y, open, 0.55 + 0.45 * sharp)
					+ lampAt(p, normal) * (1.0 - 0.72 * shadow);
				vec3 seen = throughWater(ground * tone * light * (1.0 + 0.5 * dry), p);
				gl_FragColor = vec4(evened(mix(toScreen(seen), toScreen(uPaper), paper)), 1.0);
			}`
	});
}

/** Columns of the front of the opened coast. */
const FACE = { high: 480, medium: 300, low: 170 } as const;

/** A strip of columns: x from 0 to 1, y 0 on the ground and 1 at the foot of the block. */
function curtain(columns: number): BufferGeometry {
	const at = new Float32Array((columns + 1) * 6);
	const index = new Uint16Array(columns * 6);
	for (let i = 0; i <= columns; i++) {
		at.set([i / columns, 0, 0, i / columns, 1, 0], i * 6);
		if (i < columns) index.set([i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3], i * 6);
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(at, 3));
	geometry.setIndex(new BufferAttribute(index, 1));
	return geometry;
}

/**
 * The front of the opened coast. Its upper edge is the ground. Below it lie loose sediment and the rock
 * under it, as a drawing shows them: that they are there is known, their thickness here is invented.
 */
function faceMaterial(uniforms: Uniforms): ShaderMaterial {
	return new ShaderMaterial({
		uniforms,
		toneMapped: false,
		side: DoubleSide,
		vertexShader: /* glsl */ `
			${GROUND}
			uniform vec3 uEye;
			uniform vec4 uBlock, uMiddle;
			uniform float uCut, uPixel;
			varying vec3 vRel;
			varying vec3 vUnder;
			void main() {
				float far = uMiddle.w * 8.0;
				float x = mix(max(uBlock.x - uBlock.z, -far), min(uBlock.y + uBlock.z, far), position.x);
				float z = uCut - uEye.z;
				vec4 line, zone;
				float radius;
				wayAt(x, line, zone, radius);
				float wide = mix(${f(NARROW)}, 1.0, smoothstep(${f(CORRIDOR[0])}, ${f(CORRIDOR[1])}, abs(uCut - line.z)));
				float top = line.x + gulliesAt(vec2(x, z)).x * zone.x * wide;
				// A hair higher than the ground behind it, so that no gap opens between them.
				top += uPixel * length(vec3(x, top, z)) * 0.8;
				vRel = vec3(x, mix(top, ${f(BLOCK.foot)} - uEye.y, position.y), z);
				vUnder = vec3(top, line.y, position.y);
				gl_Position = projectionMatrix * modelViewMatrix * vec4(vRel, 1.0);
			}`,
		fragmentShader: /* glsl */ `
			${WATER}
			${EVENED}
			${SHARED}
			varying vec3 vRel;
			varying vec3 vUnder;
			void main() {
				if (uPresence < 0.5) discard;
				float y = uEye.y + vRel.y, x = uEye.x + vRel.x;
				float under = vUnder.x - vRel.y, pixel = uPixel * length(vRel);
				float ground = uEye.y + vUnder.x;
				vec4 grain = rockOf(texture2D(uRock, vec2(x, y) / (ROCK * 3.0)));
				// Much sediment where the ground is flat, little on slopes and hills.
				float thick = mix(9.0, 58.0, smoothstep(70.0, -50.0, ground)) * mix(1.0, 0.4, smoothstep(-110.0, -420.0, ground));
				thick *= 1.0 + 0.3 * sin(x / 173.0 + 0.6) + 0.16 * sin(x / 71.0 + 1.0);
				float bed = y - 0.13 * x + 22.0 * sin(x / 390.0) + 7.0 * sin(x / 137.0 + 2.0);
				float band = bed / 64.0, i = floor(band), t = band - i;
				float tone = 0.94 + 0.12 * fract(sin(i * 91.7) * 437.5);
				float line = 1.0 - smoothstep(0.6, 1.6, min(t, 1.0 - t) * 64.0 / pixel);
				vec3 rock = vec3(0.40, 0.375, 0.34) * tone * (1.0 - 0.16 * line);
				float layer = fract(under / 17.0);
				vec3 loose = vec3(0.66, 0.60, 0.50) * (1.0 - 0.05 * (1.0 - smoothstep(0.6, 1.6, min(layer, 1.0 - layer) * 17.0 / pixel)));
				vec3 color = mix(loose, rock, smoothstep(-0.8, 0.8, (under - thick) / pixel));
				color *= 1.0 + 0.25 * (grain.w - 1.0);
				color *= 1.0 - 0.45 * (1.0 - smoothstep(0.6, 2.0, under / pixel));
				float paper = max(paperAt(vRel), beyondBlock(vRel));
				gl_FragColor = vec4(evened(mix(toScreen(color), toScreen(uPaper), paper)), 1.0);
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
				wayAt(dx, line, zone, radius);
				float z = line.z - uAside;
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
				float half_ = max(radius, 0.85 * uPixel * s);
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
			void main() {
				float height = uEye.y + vRel.y;
				if (uEye.z + vRel.z > uCut + 0.1 || dissolved(uPresence) || (vRope.x > uGap.x && vRope.x < uGap.y)) discard;
				vec3 n = normalize(vNormal);
				float depth = -height;
				// Light cable in its pale sheath; towards the coast it wears steel wires and tarred yarn.
				float armored = smoothstep(${f(DEEP_RADIUS * 1.2)}, ${f(DEEP_RADIUS * 2.2)}, vRope.z);
				vec3 sheath = mix(vec3(0.74, 0.725, 0.68), vec3(0.085, 0.08, 0.072), armored);
				float open = 0.4 + 0.6 * max(dot(n, normalize(vec3(-0.3, 0.9, -0.32))), 0.0);
				vec3 light = daylightAt(depth) * open + lampAt(vRel, n);
				sheath *= 1.0 + 0.35 * (1.0 - armored) * (1.0 - vRope.y);
				vec3 seen = throughWater(sheath * light, vRel);
				// What is thinner than a pixel covers only a part of it; a line is left so that it can be followed.
				float cover = clamp(0.8 + 0.5 * vRope.y, 0.0, 1.0);
				float paper = gone(vRel);
				float end = 1.0 - smoothstep(0.75, 1.0, length(vRel) * uSight.b / 5.0);
				gl_FragColor = vec4(evened(mix(toScreen(seen), toScreen(uPaper), paper)), cover * end * smoothstep(0.4, 1.0, depth));
			}`
	});
}
