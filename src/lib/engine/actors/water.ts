/**
 * The sea around the camera: the water itself, its surface seen from below, the line where the
 * surface crosses the picture, and a few drifting particles.
 *
 * The water is painted first, behind everything, so nothing has to be read back or drawn over the
 * finished picture. Its surface is the one of `shaders/waves.ts`, which Part 06 draws from above:
 * the camera goes through it by simply sinking, and since every pixel is asked whether its own
 * point of the lens is wet, there is a moment in which the picture is half air and half water.
 */
import {
	BufferAttribute,
	BufferGeometry,
	CustomBlending,
	DataTexture,
	DoubleSide,
	FloatType,
	Group,
	LinearFilter,
	LinearMipmapLinearFilter,
	Mesh,
	NearestFilter,
	OneFactor,
	OneMinusSrcAlphaFactor,
	Points,
	RedFormat,
	RepeatWrapping,
	type Scene,
	ShaderMaterial,
	SrcAlphaFactor,
	Vector2,
	Vector3,
	Vector4
} from 'three';
import { SEAWARD, WAY, type Way } from '../../ocean/way';
import { clamp, DEG, lerp, smoothstep } from '../../world/math';
import type { TierSpec } from '../quality';
import { EVENED, SEA_SHIFT, type Sea, setRays, SURF, WATER, type WaterUniforms } from '../shaders/water';
import { setWaves, type Swell, WAVES, waveUniforms } from '../shaders/waves';
import type { View } from '../view';
import { DISSOLVE } from './cutaway';
import { POLAR, PolarGrid } from './polar';

/** The sea off Toucheng on a quiet day: low waves that run towards the land. */
export const COAST_SEA: Readonly<Swell> = { height: 0.34, length: 11, toward: SEAWARD + 168 };

const DETAIL = {
	high: { rings: 98, spokes: 104, dust: 420, more: 3600 },
	medium: { rings: 64, spokes: 72, dust: 260, more: 2000 },
	low: { rings: 42, spokes: 46, dust: 120, more: 800 }
} as const;

/** Deeper than this the crossing of the surface is over, in metres of the camera from the still water. */
const CROSSING = 3;
/** Edges in metres of the three boxes in which particles repeat. */
const BOXES = [1.6, 7, 30] as const;

export class Water {
	readonly group = new Group();
	/** Draw the surface from above too. Turn it off where the sea of Part 06 is drawn. */
	above = true;
	swell: Swell = COAST_SEA;
	readonly #body: Mesh<BufferGeometry, ShaderMaterial>;
	readonly #surface: Mesh<BufferGeometry, ShaderMaterial>;
	readonly #line: Mesh<BufferGeometry, ShaderMaterial>;
	readonly #dust: Points<BufferGeometry, ShaderMaterial>;
	readonly #grid: PolarGrid;
	readonly #own: ReturnType<typeof ownUniforms>;
	readonly #sea: WaterUniforms;
	readonly #rays = { middle: new Vector3(), across: new Vector3(), up: new Vector3() };

	constructor(
		scene: Scene,
		readonly way: Way,
		sea: WaterUniforms,
		spec: TierSpec
	) {
		const level = DETAIL[spec.triangles > 500_000 ? 'high' : spec.triangles > 200_000 ? 'medium' : 'low'];
		this.#sea = sea;
		this.#grid = new PolarGrid(level.rings, level.spokes);
		const own = (this.#own = ownUniforms(this.#grid, shoreOf(way)));
		const uniforms = { ...sea, ...own };
		this.#body = new Mesh(screen(), bodyMaterial(uniforms));
		this.#body.renderOrder = -50;
		this.#surface = new Mesh(this.#grid.geometry, surfaceMaterial(uniforms));
		this.#surface.renderOrder = 5;
		this.#line = new Mesh(strip(level.spokes), lineMaterial(uniforms));
		this.#line.renderOrder = 20;
		this.#dust = new Points(specks(level.dust, level.more), dustMaterial(uniforms));
		this.#dust.renderOrder = 10;
		for (const part of [this.#body, this.#surface, this.#line, this.#dust]) {
			part.frustumCulled = false;
			this.group.add(part);
		}
		this.group.visible = false;
		scene.add(this.group);
	}

	get triangles(): number {
		return this.#grid.triangles + 2;
	}

	/** Call after `setWater`. @param time seconds, from the clock of the stage */
	update(view: View, sea: Sea, time: number): void {
		const on = sea.presence > 0.002;
		this.group.visible = on;
		if (!on) return;
		const u = this.#own;
		const eye = this.#sea.uEye.value;
		this.group.quaternion.copy(WAY.quat);
		this.group.scale.setScalar(1 / view.nearUnit);
		const rays = this.#rays;
		setRays(view, this.#sea.uToWay.value, rays.middle, rays.across, rays.up);
		u.uRayMiddle.value.copy(rays.middle);
		u.uRayAcross.value.copy(rays.across);
		u.uRayUp.value.copy(rays.up);
		// The glass in front of the lens is a pane of some decimetres, so that the line of the water
		// takes a moment to pass over it.
		u.uLens.value = Math.max(view.near.near * view.nearUnit, 0.1 * view.dist);

		const [sin, cos] = [Math.sin(SEAWARD * DEG), Math.cos(SEAWARD * DEG)];
		u.uCompass.value.set(sin, cos);
		// The sea is calm at the moment when the eye goes through it, so that one line rises over the picture.
		const swell = { ...this.swell };
		if (sea.cut < 0.5) swell.height *= lerp(0.2, 1, smoothstep(0.1, 1.6, Math.abs(eye.y)));
		setWaves(u, swell, sin * eye.x + cos * eye.z, -cos * eye.x + sin * eye.z, time);
		u.uShoreAt.value = (eye.x - SHORE.from) / SHORE.step;
		u.uStand.value.set(eye.x, eye.z);
		const part = (v: number) => v - Math.floor(v);
		const [one, two] = RIPPLES.sizes;
		u.uRipplesAt.value.set(
			part((eye.x + RIPPLES.drift[0] * time) / one),
			part(eye.z / one),
			part(eye.z / two),
			part((-eye.x - RIPPLES.drift[1] * time) / two)
		);
		u.uTime.value = time;
		u.uAbove.value = this.above ? 1 : 0;

		const crossing = eye.y > -CROSSING && eye.y < CROSSING && sea.cut < 0.5;
		u.uCrossing.value = crossing ? 1 : 0;
		this.#line.visible = crossing && sea.paper < 0.5;

		// The surface is not drawn where it cannot be told from the water any more.
		const height = Math.max(Math.abs(eye.y), 0.05);
		// In a trough, or under a crest, the surface is nearer to the eye than the still water.
		const nearest = Math.max(height - 0.75 * swell.height, Math.min(height, 0.03));
		const below = eye.y < 0;
		const faint = height * this.#sea.uSightUp.value.z > 7;
		this.#surface.visible =
			!(below && faint) &&
			sea.paper < 0.5 &&
			(below || this.above || crossing) &&
			this.#grid.update(
				below
					? { middle: flip(rays.middle, _a), across: flip(rays.across, _b), up: flip(rays.up, _c) }
					: rays,
				() => nearest,
				below ? clamp(height * 200, 60, 1200) : Math.max(view.dist * 14, height * 400, 600)
			);
		u.uSector.value.copy(this.#grid.sector);

		const dust = sea.dust * smoothstep(0.1, 0.8, -eye.y);
		this.#dust.visible = dust > 0.01 && sea.paper < 0.9;
		// In the dark, above the reach of the lamp, they are all there is to see: those near the camera.
		const dark = smoothstep(120, 500, -eye.y) * (1 - smoothstep(0.1, 0.6, sea.lamp));
		u.uNight.value = dark;
		const d = Math.exp(lerp(Math.log(view.dist), Math.log(16), dark));
		const [along, down] = [adrift(eye.x, this.way.drawn), adrift(-eye.y, -this.way.bed(this.way.drawn))];
		// Each box serves pictures of about its own size.
		const near = (box: number) => Math.exp(-((Math.log(d / (box * 0.9)) / 0.95) ** 2));
		u.uDust.value.set(near(BOXES[0]), near(BOXES[1]), near(BOXES[2])).multiplyScalar(dust);
		BOXES.forEach((box, i) =>
			u.uDustAt.value[i]!.set(
				part(along / box),
				part((time * 0.011 - down) / box),
				part((eye.z - time * 0.02) / box)
			)
		);
		u.uPoint.value = view.dpr;
	}

	dispose(): void {
		this.group.removeFromParent();
		this.#grid.dispose();
		this.#own.uShore.value.dispose();
		this.#own.uRipples.value.dispose();
		for (const part of [this.#body, this.#surface, this.#line, this.#dust]) {
			part.geometry.dispose();
			part.material.dispose();
		}
	}
}

/**
 * Metres by which the particles pass the camera. At both ends of the way they stand still in the water.
 * Between them the camera covers kilometres in a second; there they go by as slowly as the eye can follow.
 */
const adrift = (at: number, whole: number): number =>
	DRIFT * (Math.asinh(at / DRIFT) - Math.asinh((whole - at) / DRIFT));
const DRIFT = 14;

const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();
const flip = (v: Vector3, out: Vector3) => out.set(v.x, -v.y, v.z);

/** Samples of the ground on both sides of the waterline, in metres of the way. */
const SHORE = { from: -260, step: 3, count: 960 } as const;

function shoreOf(way: Way): DataTexture {
	const data = new Float32Array(SHORE.count);
	for (let i = 0; i < SHORE.count; i++) data[i] = way.bed(SHORE.from + i * SHORE.step);
	const texture = new DataTexture(data, SHORE.count, 1, RedFormat, FloatType);
	texture.minFilter = texture.magFilter = NearestFilter;
	texture.needsUpdate = true;
	return texture;
}

/** Ripples: texels of their square, its two sizes in metres, the largest slope, and metres a second. */
const RIPPLES = { texels: 128, sizes: [9.7, 5.3], steep: 0.42, drift: [0.55, 0.38] } as const;

/** Slopes of many small waves with whole numbers of waves along the square, so that it repeats. */
function ripplesOf(anisotropy: number): DataTexture {
	const { texels: n, steep } = RIPPLES;
	const slopes = new Float32Array(n * n * 2);
	const chance = (i: number) => {
		const s = Math.sin(i * 127.1 + 31.7) * 43758.5453;
		return s - Math.floor(s);
	};
	for (let w = 0; w < 64; w++) {
		// From nearly half the square down to a fifteenth of it, mostly along the waves, never in rows.
		const count = 2.5 * 6 ** chance(w * 3);
		const turn = (chance(w * 3 + 1) + chance(w * 3 + 2) - 1) * 1.5;
		const [a, b] = [Math.round(count * Math.cos(turn)), Math.round(count * Math.sin(turn))];
		const k = Math.hypot(a, b);
		if (k === 0) continue;
		const phase = chance(w + 500) * 2 * Math.PI;
		const size = 0.032 / k ** 0.15;
		for (let j = 0, i = 0; j < n; j++)
			for (let x = 0; x < n; x++, i += 2) {
				const s = Math.sin(((a * x + b * j) / n) * 2 * Math.PI + phase) * size;
				slopes[i] = slopes[i]! + (s * a) / k;
				slopes[i + 1] = slopes[i + 1]! + (s * b) / k;
			}
	}
	const data = new Uint8Array(n * n * 4).fill(255);
	for (let i = 0; i < n * n; i++)
		for (const c of [0, 1])
			data[i * 4 + c] = Math.round(127.5 + 127.5 * clamp(slopes[i * 2 + c]! / steep, -1, 1));
	const texture = new DataTexture(data, n, n);
	texture.wrapS = texture.wrapT = RepeatWrapping;
	texture.minFilter = LinearMipmapLinearFilter;
	texture.magFilter = LinearFilter;
	texture.generateMipmaps = true;
	texture.anisotropy = anisotropy;
	texture.needsUpdate = true;
	return texture;
}

const ownUniforms = (grid: PolarGrid, shore: DataTexture) => ({
	...waveUniforms(),
	uRings: { value: grid.rings },
	uSector: { value: grid.sector.clone() },
	uRayMiddle: { value: new Vector3() },
	uRayAcross: { value: new Vector3() },
	uRayUp: { value: new Vector3() },
	uLens: { value: 0.1 },
	/** How far only the particles near the camera can be seen. */
	uNight: { value: 0 },
	uCompass: { value: new Vector2(1, 0) },
	/** Heights of the ground near the coast, and where the camera is in them. */
	uShore: { value: shore },
	uShoreAt: { value: 0 },
	/** Where the camera is, along the way and across it. */
	uStand: { value: new Vector2() },
	uRipples: { value: ripplesOf(8) },
	uRipplesAt: { value: new Vector4() },
	uTime: { value: 0 },
	uAbove: { value: 1 },
	uCrossing: { value: 0 },
	uDust: { value: new Vector3() },
	uDustAt: { value: BOXES.map(() => new Vector3()) },
	uPoint: { value: 1 }
});
type Uniforms = WaterUniforms & ReturnType<typeof ownUniforms>;

/** The waves at a place given from the camera in the axes of the way, as height, slope along, slope across. */
const SWELL = /* glsl */ `
${WAVES}
uniform vec2 uCompass;
uniform highp sampler2D uShore;
uniform float uShoreAt;
uniform vec2 uStand;
${SEA_SHIFT}
/** Depth of the still water at a place given from the camera; below 0 is land. */
float stillAt(vec2 d) {
	float at = clamp(uShoreAt + (d.x + seaShift(uStand.x + d.x, uStand.y + d.y)) / ${SHORE.step.toFixed(1)}, 0.0, ${(SHORE.count - 1.001).toFixed(3)});
	int i = int(at);
	return -mix(texelFetch(uShore, ivec2(i, 0), 0).r, texelFetch(uShore, ivec2(i + 1, 0), 0).r, at - float(i));
}
vec3 swellAt(vec2 d, float grain, out float lost) {
	vec3 w = waveAt(vec2(uCompass.x * d.x + uCompass.y * d.y, -uCompass.y * d.x + uCompass.x * d.y), grain, lost);
	w = vec3(w.x, uCompass.x * w.y - uCompass.y * w.z, uCompass.y * w.y + uCompass.x * w.z);
	float share = waveShare(stillAt(d));
	lost *= share * share;
	return w * share;
}
uniform sampler2D uRipples;
uniform vec4 uRipplesAt;
/** Slopes of the ripples on the waves: the same square twice, in two sizes that drift apart. */
vec2 rippleAt(vec2 d) {
	vec2 a = texture2D(uRipples, uRipplesAt.xy + d / ${RIPPLES.sizes[0].toFixed(2)}).rg - 0.5;
	vec2 b = texture2D(uRipples, uRipplesAt.zw + vec2(d.y, -d.x) / ${RIPPLES.sizes[1].toFixed(2)}).rg - 0.5;
	return (a + vec2(-b.y, b.x)) * ${(RIPPLES.steep * 2).toFixed(3)};
}
uniform vec3 uSky, uSkyLow;
/** The soft daylight of the site, brighter around a sun behind thin cloud. */
vec3 skyOn(vec3 ray) {
	vec3 sky = mix(uSkyLow, uSky, smoothstep(0.0, 0.7, ray.y));
	float sun = max(dot(ray, normalize(vec3(0.34, 0.9, -0.28))), 0.0);
	return sky * (0.62 + 0.4 * pow(sun, 5.0) + 0.5 * pow(sun, 40.0));
}
`;

const LENS = /* glsl */ `
uniform vec3 uRayMiddle, uRayAcross, uRayUp;
uniform float uLens, uCrossing;
`;

/** One triangle over the whole picture. */
function screen(): BufferGeometry {
	const geometry = new BufferGeometry();
	geometry.setAttribute(
		'position',
		new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)
	);
	return geometry;
}

function bodyMaterial(uniforms: Uniforms): ShaderMaterial {
	return new ShaderMaterial({
		uniforms,
		toneMapped: false,
		depthTest: false,
		depthWrite: false,
		// Stays among the opaque things, which are drawn first, and can still be seen through.
		blending: CustomBlending,
		blendSrc: SrcAlphaFactor,
		blendDst: OneMinusSrcAlphaFactor,
		// The picture itself stays opaque, or the page behind the canvas would shine through.
		blendSrcAlpha: OneFactor,
		blendDstAlpha: OneMinusSrcAlphaFactor,
		vertexShader: /* glsl */ `
			${LENS}
			varying vec3 vRay;
			void main() {
				vRay = uRayMiddle + position.x * uRayAcross + position.y * uRayUp;
				gl_Position = vec4(position.xy, 0.0, 1.0);
			}`,
		fragmentShader: /* glsl */ `
			${WATER}
			${EVENED}
			${SWELL}
			uniform float uLens, uCrossing;
			varying vec3 vRay;
			void main() {
				if (uPaperShare > 0.999) {
					gl_FragColor = vec4(evened(toScreen(uPaper)), uPresence);
					return;
				}
				vec3 ray = normalize(vRay);
				vec2 w = wetPart(ray, 1e5);
				bool skims = false;
				if (uCrossing > 0.5) {
					// vRay has the length 1 along the view, so this is the point of the lens behind the pixel.
					vec3 lens = vRay * uLens;
					float lost;
					bool wet = uEye.y + lens.y < swellAt(lens.xz, 0.0, lost).x;
					if (wet) w = vec2(0.0, ray.y > 0.0 ? min(1e5, max(-uEye.y, 0.2) / ray.y) : 1e5);
					else if (ray.y >= 0.0) discard;
					// In the trough of a wave the eye is in the air, also a little below the level of the sea.
					else {
						w = vec2(max(uEye.y, 0.06) / -ray.y, 1e5);
						skims = true;
					}
				}
				// Between the end of the surface and the horizon there is only water.
				if (w.x <= 0.0 && uBlock.z <= 0.0 && abs(ray.y) < 0.012) w.y = 1e5;
				if (w.y <= w.x) {
					if (uBlock.z <= 0.0) discard;
					// The opened block stands on paper, which covers the map as far as one can see.
					gl_FragColor = vec4(evened(toScreen(uPaper)), uPresence);
					return;
				}
				vec3 color = waterBeyond(ray, w.x, w.y);
				if (uLamp.w > 0.0) color += lampHaze(ray * 1e5, vec3(0.0));
				// Seen flat from the air, the sea is only a mirror of the sky.
				if (skims || (w.x > 0.0 && abs(uEye.y + ray.y * w.x) < 0.01 + 1e-3 * w.x)) color = mix(color, skyOn(vec3(ray.x, -ray.y, ray.z)) * 1.2, 1.0 - smoothstep(0.0, 0.05, -ray.y));
				vec3 enters = ray * w.x;
				// The far water becomes paper with the far ground in front of it, or a white band would show between them.
				float paper = max(paperAt(uBlock.z > 0.0 ? enters : ray * w.y), beyondBlock(enters));
				if (w.x > 0.0) paper = max(paper, hazeAt(w.x));
				if (uBlock.z > 0.0) {
					// Under the land of the opened block there is no sea.
					if (uEye.x + enters.x + seaShift(uEye.x + enters.x, uEye.z + enters.z) < 0.0 || -(uEye.y + enters.y) > stillAt(enters.xz) + 60.0) paper = 1.0;
					// The edge at which the sea is cut.
					float depth = -(uEye.y + enters.y), pixel = uPixel * w.x;
					if (uEye.z + enters.z > uCut - pixel) color *= 1.0 - 0.5 * (1.0 - smoothstep(0.7, 1.8, depth / pixel));
				} else if (w.x > 0.0 && uEye.x + enters.x + seaShift(uEye.x + enters.x, uEye.z + enters.z) < -14.0) {
					// Behind the beach is land. Through a joint between two pieces of ground no sea shines.
					color = vec3(0.50, 0.48, 0.40);
				}
				gl_FragColor = vec4(evened(mix(toScreen(color), toScreen(uPaper), paper)), uPresence);
			}`
	});
}

function surfaceMaterial(uniforms: Uniforms): ShaderMaterial {
	return new ShaderMaterial({
		uniforms,
		toneMapped: false,
		transparent: true,
		side: DoubleSide,
		vertexShader: /* glsl */ `
			${POLAR}
			${SWELL}
			uniform vec3 uEye;
			varying vec3 vRel;
			void main() {
				float apart, lost;
				vec2 d = onRing(position, apart);
				vRel = vec3(d.x, -uEye.y + swellAt(d, apart, lost).x, d.y);
				gl_Position = projectionMatrix * modelViewMatrix * vec4(vRel, 1.0);
			}`,
		fragmentShader: /* glsl */ `
			${WATER}
			${EVENED}
			${SWELL}
			${DISSOLVE}
			${SURF}
			uniform float uAbove, uLens, uCrossing;
			varying vec3 vRel;
			const float INDEX = 1.34;
			/** Share of the light that is thrown back, by the cosine on the side of the water and of the air. */
			float mirror(float inWater, float inAir) {
				float a = (INDEX * inWater - inAir) / (INDEX * inWater + inAir);
				float b = (inWater - INDEX * inAir) / (inWater + INDEX * inAir);
				return 0.5 * (a * a + b * b);
			}
			void main() {
				if (uEye.z + vRel.z > uCut || dissolved(uPresence)) discard;
				float before = dot(vRel, uMiddle.xyz) / uMiddle.w;
				float s = length(vRel);
				vec3 ray = vRel / s;
				float lost;
				// A pixel far away covers much water in the direction of the view.
				float grain = s * uPixel / max(abs(ray.y), 0.02) * 0.6;
				vec3 w = swellAt(vRel.xz, grain, lost);
				float still = max(stillAt(vRel.xz), 0.0);
				w.yz += rippleAt(vRel.xz) * smoothstep(0.1, 1.5, still);
				vec3 n = normalize(vec3(-w.y, 1.0, -w.z));
				// Which side is seen follows from where the eye is, and during the crossing the lens.
				float other;
				vec3 lens = vRel * (uLens / max(before, 1e-4));
				bool wet = uCrossing > 0.5 ? uEye.y + lens.y < swellAt(lens.xz, 0.0, other).x : uEye.y < 0.0;
				// Between the eye and the lens there is nothing.
				if (uCrossing > 0.5 && before < uLens) discard;
				if (!wet) {
					// The far side of a wave is hidden by the near one.
					if (uAbove < 0.5 || !gl_FrontFacing) discard;
					// From above: only the sky that it throws back. The water and the ground are behind it.
					float c = max(-dot(ray, n), 0.02);
					// Ripples smaller than the waves here keep it from being a perfect mirror.
					c = sqrt(c * c + 0.02 + min(1.5 * lost, 0.05));
					float inside = sqrt(1.0 - (1.0 - c * c) / (INDEX * INDEX));
					float back = mirror(inside, c);
					vec3 sky = skyOn(reflect(ray, n) * vec3(1.0, sign(reflect(ray, n).y), 1.0));
					float shore = smoothstep(0.0, 0.25, still);
					// A wave that stands above the horizon has no water painted behind it and covers what is there.
					float over = smoothstep(-0.006, 0.0, ray.y);
					// At the horizon it is as bright as the water behind it, or a line would stand there.
					float level = 1.0 - smoothstep(0.0, 0.05, abs(ray.y));
					vec3 seen = mix(sky * 1.25, mix(WATER_COLOR, skyOn(vec3(ray.x, 0.02, ray.z)) * 1.2, max(back, level)), over);
					float cover = max(clamp(back * shore + 0.02, 0.0, 1.0), over);
					if (uBlock.z <= 0.0) {
						float foam = surfAt(vRel.xz, vec2(s * uPixel / max(abs(ray.y), 0.02), s * uPixel)).x;
						seen = mix(seen, vec3(0.93, 0.945, 0.94), foam);
						cover = max(cover, foam);
					}
					// A crest that stands against the sky has no hard edge either.
					float haze = max(hazeAt(s), uHaze.y * smoothstep(-0.012, 0.0, ray.y));
					gl_FragColor = vec4(evened(mix(toScreen(seen), toScreen(uPaper), haze)), cover * (1.0 - beyondBlock(vRel)));
					return;
				}
				// From below: the whole sky stands in a round window; beyond its rim the surface is a mirror.
				// There every small slope opens a window of its own.
				vec2 small = rippleAt(vRel.zx * 3.7 + 1.3) * (1.0 - smoothstep(0.05, 0.4, grain)) * 0.6
					+ rippleAt(vRel.xz * 8.3 + 4.1) * (1.0 - smoothstep(0.02, 0.18, grain)) * 0.65;
				n = normalize(n + vec3(-small.x, 0.0, -small.y));
				float c = max(dot(ray, n), 0.02);
				float bend = 1.0 - INDEX * INDEX * (1.0 - c * c);
				// Waves too small to be drawn, and the scattering on the way, soften the rim.
				float soft = 0.62 + 1.1 * sqrt(lost) + 0.4 * (1.0 - exp(-s * 0.02));
				float open = smoothstep(-soft, soft * 1.6, bend);
				float outside = sqrt(max(bend, 0.0004));
				float through = open * (1.0 - mirror(c, outside));
				vec3 up = normalize(INDEX * ray + (outside - INDEX * c) * n);
				// Bright overhead, dim towards the rim, where the light comes from low over the sea.
				vec3 sky = skyOn(vec3(up.x, max(up.y, 0.02), up.z)) * vec3(0.70, 0.90, 1.0) * mix(0.42, 1.08, smoothstep(0.0, 0.95, up.y));
				// What the mirror shows is the sea below, and in shallow water its floor.
				vec3 down = reflect(ray, n);
				down.y = min(down.y, -0.03);
				float far = still / -down.y;
				vec3 deep = waterLight(0.0, -down.y, far, uSight)
					+ vec3(0.08, 0.20, 0.30) * daylightAt(still) * exp(-uSight * far);
				vec3 color = mix(deep, sky, through);
				color = color * exp(-uSightUp * s) + waterLight(-uEye.y, -ray.y, s, uSightUp);
				gl_FragColor = vec4(evened(toScreen(color)), 1.0);
			}`
	});
}

/** Where the water stands at the lens: a thin dark line with a bright edge, as a wet glass shows it. */
function strip(columns: number): BufferGeometry {
	const at = new Float32Array((columns + 1) * 2 * 3);
	const index = new Uint16Array(columns * 6);
	for (let i = 0; i <= columns; i++) {
		at.set([(i / columns) * 2 - 1, -1, 0], i * 6);
		at.set([(i / columns) * 2 - 1, 1, 0], i * 6 + 3);
		if (i < columns) index.set([i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3], i * 6);
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(at, 3));
	geometry.setIndex(new BufferAttribute(index, 1));
	return geometry;
}

function lineMaterial(uniforms: Uniforms): ShaderMaterial {
	return new ShaderMaterial({
		uniforms,
		toneMapped: false,
		transparent: true,
		depthTest: false,
		depthWrite: false,
		side: DoubleSide,
		vertexShader: /* glsl */ `
			${LENS}
			${SWELL}
			uniform vec3 uEye;
			uniform float uPixel;
			varying float vSide;
			const float WIDE = 0.05;
			void main() {
				// The height on the picture at which the lens meets the water, found in three steps.
				float y = 0.0, lost;
				float rise = uRayUp.y * uLens;
				for (int i = 0; i < 4; i++) {
					vec3 p = (uRayMiddle + position.x * uRayAcross + y * uRayUp) * uLens;
					y += (swellAt(p.xz, 0.0, lost).x - uEye.y - p.y) / max(rise, 1e-5);
					y = clamp(y, -3.0, 3.0);
				}
				vSide = position.y;
				gl_Position = vec4(position.x, y + position.y * WIDE, 0.0, 1.0);
			}`,
		fragmentShader: /* glsl */ `
			uniform float uPresence;
			varying float vSide;
			void main() {
				// Dark where the water curves up against the glass, soft below, with a light edge above.
				float dark = exp(-pow((vSide + 0.05) / (vSide < -0.05 ? 0.46 : 0.26), 2.0)) * 0.72;
				float light = exp(-pow((vSide - 0.42) / 0.2, 2.0)) * 0.55;
				vec3 color = (vec3(0.03, 0.17, 0.24) * dark + vec3(0.96, 0.98, 0.98) * light) / max(dark + light, 1e-4);
				gl_FragColor = vec4(color, max(dark, light) * uPresence);
			}`
	});
}

/**
 * Places in a box of edge 1, which of the three boxes a particle belongs to, and whether it is one
 * of those that are only near the coast.
 */
function specks(always: number, more: number): BufferGeometry {
	const count = always + more;
	const at = new Float32Array(count * 3);
	const kind = new Float32Array(count * 3);
	// Evenly spread and the same every time (Roberts' sequence).
	const g = 1.2207440846;
	for (let i = 0; i < count; i++) {
		at.set([(0.5 + (i + 1) / g) % 1, (0.5 + (i + 1) / g ** 2) % 1, (0.5 + (i + 1) / g ** 3) % 1], i * 3);
		const box = i < always ? i % 3 : i % 4 ? 1 : 2;
		kind.set([box, (i * 0.754877) % 1, i < always ? 0 : 1], i * 3);
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(at, 3));
	geometry.setAttribute('aKind', new BufferAttribute(kind, 3));
	return geometry;
}

function dustMaterial(uniforms: Uniforms): ShaderMaterial {
	return new ShaderMaterial({
		uniforms,
		toneMapped: false,
		transparent: true,
		depthWrite: false,
		vertexShader: /* glsl */ `
			${WATER}
			uniform vec3 uDust, uDustAt[3];
			uniform float uPoint, uNight;
			attribute vec3 aKind;
			varying vec4 vSpeck;
			const vec3 EDGE = vec3(${BOXES.map((b) => b.toFixed(1)).join(', ')});
			void main() {
				int k = int(aKind.x + 0.5);
				float edge = EDGE[k];
				vec3 p = (fract(position - uDustAt[k]) - 0.5) * edge;
				float s = length(p);
				// Flakes of a millimetre or two; farther ones are drawn no smaller than a fine point.
				float size = edge * (0.0009 + 0.0011 * aKind.y * aKind.y);
				float pixels = size / (s * uPixel);
				float shown = clamp(pixels, 1.6, 9.0 * uPoint);
				float rim = 1.0 - smoothstep(0.36, 0.5, max(abs(p.x), max(abs(p.y), abs(p.z))) / edge);
				float lens = smoothstep(0.05, 0.14, s / edge);
				float alpha = uDust[k] * rim * lens * min(1.0, pixels / shown) * mix(0.6, 0.26, smoothstep(2.0, 7.0, pixels));
				float depth = -(uEye.y + p.y);
				vec3 lit = vec3(0.72, 0.74, 0.70) * (daylightAt(depth) * 0.8 + lampAt(p, vec3(0.0, 1.0, 0.0)) * 0.6);
				// The water near the coast is full of sand and plankton, which shine in the light from above.
				float coast = 1.0 - smoothstep(12.0, 70.0, -uEye.y);
				lit += vec3(0.30, 0.34, 0.33) * coast * daylightAt(depth);
				// In the dark they catch the last of a light that nobody sees.
				lit += vec3(0.36, 0.44, 0.48) * uNight;
				alpha *= mix(1.0, max(coast, uNight), aKind.z) * (1.0 + uNight);
				vSpeck = vec4(toScreen(throughWater(lit, p)), alpha * step(0.02, depth));
				gl_PointSize = shown + 1.5;
				gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
			}`,
		fragmentShader: /* glsl */ `
			uniform float uPresence, uPaperShare;
			varying vec4 vSpeck;
			void main() {
				float d = length(gl_PointCoord - 0.5) * 2.0;
				gl_FragColor = vec4(vSpeck.rgb, vSpeck.a * (1.0 - smoothstep(0.25, 1.0, d)) * uPresence * (1.0 - uPaperShare));
			}`
	});
}
