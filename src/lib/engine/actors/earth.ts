import {
	BackSide,
	BufferAttribute,
	BufferGeometry,
	Color,
	Mesh,
	NormalBlending,
	type Scene,
	ShaderMaterial,
	SphereGeometry,
	type Texture,
	Vector2,
	Vector3,
	Vector4
} from 'three';
import { EARTH_RADIUS } from '../../physics/facts';
import { ORIGIN, SITE, SITE_LAT, SITE_LON } from '../../world/layout';
import { clamp, DEG, lerp, loglerp, smoothstep } from '../../world/math';
import { color } from '../palette';
import { EVENLY } from '../shaders/haze';
import { type Daylight, dusk, NIGHT, PAPER_LIGHT, skyColor, SPACE_LIGHT } from '../shaders/space';
import { GLOBE_LIGHT, SURFACE_PARS } from '../shaders/surface';
import { flatGray, loadMap } from '../textures';
import { CoastDetail, tilesAround } from '../coast';
import { reach } from './network';
import type { TierSpec } from '../quality';
import type { View } from '../view';

const REGION = [110, 15, 134, 37] as const;
const BASIN = [121.0, 24.65, 122.1, 25.45] as const;
const box = (b: readonly number[]) =>
	new Vector4(...(b.map((v) => v * DEG) as [number, number, number, number]));

/** Below this altitude the surface is drawn by the fine ground patch instead of the globe. */
const PATCH_CEILING = 2.2e6;
/** Below this altitude the coast is drawn from finer tiles. */
const DETAIL_CEILING = 7.5e6;
const _below = new Vector3();
/** The colours of the map that change when the paper turns into space: on paper, and in the dark. */
const TONES = (
	[
		['uLand', 'land'],
		['uHigh', 'high'],
		['uIce', 'ice'],
		['uShallow', 'shallow'],
		['uDeep', 'deep'],
		['uCoastInk', 'coast'],
		['uGrid', 'grid']
	] as const
).map(([uniform, tone]) => ({ uniform, paper: color(tone), night: new Color(NIGHT[tone]) }));

export class Earth {
	readonly #uniforms;
	readonly #globe: Mesh;
	readonly #patch: Mesh;
	readonly #air: Mesh;
	readonly #patchMaterial: ShaderMaterial;
	readonly #airMaterial: ShaderMaterial;
	readonly #textures: Texture[] = [];
	#regional: Promise<void> | null = null;
	readonly #detail: CoastDetail;
	#insetReady = new Vector2(0, 0);
	#night = 0;
	#disposed = false;

	constructor(
		scene: Scene,
		readonly tier: TierSpec,
		readonly onLoad: () => void
	) {
		const neutral = flatGray(128);
		this.#textures.push(neutral);
		const map = () => ({ value: neutral });
		this.#detail = new CoastDetail(neutral, tier.maxTexture, onLoad);
		this.#uniforms = {
			...this.#detail.uniforms,
			uCoast0: map(),
			uRelief0: map(),
			uHeight0: map(),
			uCoast1: map(),
			uRelief1: map(),
			uHeight1: map(),
			uCoast2: map(),
			uRelief2: map(),
			uHeight2: map(),
			uBox1: { value: box(REGION) },
			uBox2: { value: box(BASIN) },
			uInset: { value: new Vector2(0, 0) },
			uLand: { value: color('land') },
			uHigh: { value: color('high') },
			uIce: { value: color('ice') },
			uShallow: { value: color('shallow') },
			uDeep: { value: color('deep') },
			uCoastInk: { value: color('coast') },
			uGrid: { value: color('grid') },
			uHaze: { value: color('haze') },
			uPaper: { value: color('paper') },
			uReliefGain: { value: 1.15 },
			uGraticule: { value: 0.16 },
			uInk: { value: 0.62 },
			uLight: { value: new Vector3(0, 1, 0) },
			uCam: { value: new Vector3() },
			uNight: { value: 0 },
			uFill: { value: 0 },
			uSun: { value: new Vector3(1, 0, 0) },
			uLine: { value: new Color(NIGHT.ink) },
			uAir: { value: new Color(NIGHT.air) }
		};

		const fine = tier.triangles > 200_000;
		this.#globe = new Mesh(
			new SphereGeometry(1, fine ? 192 : 128, fine ? 128 : 80),
			new ShaderMaterial({
				uniforms: this.#uniforms,
				vertexShader: /* glsl */ `
					varying vec3 vDir;
					void main() {
						vDir = position;
						gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
					}`,
				fragmentShader: /* glsl */ `
					varying vec3 vDir;
					uniform vec3 uCam;
					${SURFACE_PARS}
					${GLOBE_LIGHT}
					${SPACE_LIGHT}
					${EVENLY}
					void main() {
						vec3 n = normalize(vDir);
						float land;
						vec2 ll = vec2(atan(-n.z, n.x), asin(clamp(n.y, -1.0, 1.0)));
						vec3 c = surfaceColor(vec2(0.0), ll, land);
						vec3 v = normalize(uCam - n);
						vec3 lit = lightGlobe(c, n, v);
						if (uNight > 0.0) lit = toNight(lit, lightSpace(c, land, n, v, ll));
						gl_FragColor = vec4(lit, 1.0);
						#include <colorspace_fragment>
						if (uNight > 0.0) gl_FragColor.rgb = evenly(gl_FragColor.rgb);
					}`
			})
		);
		this.#globe.frustumCulled = false;
		scene.add(this.#globe);

		this.#patchMaterial = new ShaderMaterial({
			uniforms: {
				...this.#uniforms,
				uSite: { value: new Vector2(SITE_LON * DEG, SITE_LAT * DEG) },
				uEast: { value: SITE.east },
				uNorth: { value: SITE.north },
				uUp: { value: SITE.up },
				uAnchor: { value: new Vector3() },
				uRadius: { value: 1 },
				uMetre: { value: 1 },
				uSubject: { value: 1 },
				uMetres: { value: 1 },
				uFog: { value: 1 },
				uShade: { value: 1 },
				uGridStep: { value: new Vector3(1, 10, 0) }
			},
			vertexShader: /* glsl */ `
				attribute vec2 polar;
				uniform vec3 uEast, uNorth, uUp, uAnchor;
				uniform float uRadius, uMetre, uSubject;
				uniform sampler2D uHeight1, uHeight2;
				uniform vec4 uBox1, uBox2;
				uniform vec2 uInset;
				uniform vec2 uSite;
				varying vec3 vDir;
				varying vec2 vLocal, vDelta;
				varying float vDistance;

				float heightAt(sampler2D map, vec4 box, vec2 ll) {
					vec2 uv = (ll - box.xy) / (box.zw - box.xy);
					vec2 edge = min(uv, 1.0 - uv);
					float k = smoothstep(0.0, 0.06, min(edge.x, edge.y));
					float h = max(textureLod(map, uv, 0.0).r * 2.0 - 1.0, 0.0);
					return h * h * 9000.0 * k;
				}

				void main() {
					float s = sin(polar.x), hs = sin(polar.x * 0.5);
					vec3 flatDir = uEast * (s * cos(polar.y)) + uNorth * (s * sin(polar.y));
					vec3 offset = flatDir - uUp * (2.0 * hs * hs);
					vDir = uUp + offset;
					// Longitude and latitude relative to the site, without cancelling large numbers.
					float c0 = cos(uSite.y), s0 = sin(uSite.y);
					float a = dot(offset, vec3(cos(uSite.x), 0.0, -sin(uSite.x)));
					float b = dot(offset, uEast);
					float r = length(vec2(c0 + a, b));
					vDelta = vec2(
						atan(b, c0 + a),
						asin(clamp(offset.y * c0 - s0 * (2.0 * c0 * a + a * a + b * b) / (c0 + r), -1.0, 1.0)));
					vec2 ll = uSite + vDelta;
					float h = 0.0;
					if (uInset.y > 0.0) h = heightAt(uHeight2, uBox2, ll) * uInset.y;
					// The site itself is level ground.
					h *= smoothstep(2.6e-4, 8.0e-4, polar.x);
					vec3 p = uAnchor + offset * uRadius + vDir * (h * uMetre);
					vLocal = vec2(s * cos(polar.y), s * sin(polar.y)) * uRadius / uSubject;
					vDistance = length(p) / uSubject;
					gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
				}`,
			fragmentShader: /* glsl */ `
				varying vec3 vDir;
				varying vec2 vLocal, vDelta;
				varying float vDistance;
				uniform vec2 uSite;
				uniform vec3 uCam, uPaper, uGridStep;
				uniform float uMetres, uFog, uShade;
				${SURFACE_PARS}
				${GLOBE_LIGHT}
				${SPACE_LIGHT}
				${EVENLY}
				float square(vec2 p, float every) {
					vec2 f = fwidth(p);
					vec2 d = abs(fract(p / every - 0.5) - 0.5) * every;
					vec2 l = (1.0 - smoothstep(vec2(0.25), vec2(1.15), d / f)) * (1.0 - smoothstep(0.06, 0.3, f / every));
					return max(l.x, l.y);
				}
				void main() {
					vec3 n = normalize(vDir);
					float land = 1.0;
					vec3 c = uPaper;
					// The ground nearby is plain paper with a measuring grid; the map begins where
					// its own detail is fine enough to be looked at.
					float paper = 1.0 - smoothstep(3.1, 3.95, log(vDistance * uMetres) / log(10.0));
					if (paper < 0.999) {
						c = surfaceColor(uSite.xy, vDelta, land);
						vec3 v = normalize(uCam - n);
						vec3 lit = lightGlobe(c, n, v);
						if (uNight > 0.0) lit = toNight(lit, lightSpace(c, land, n, v, uSite + vDelta));
						c = mix(c, lit, max(uShade, uNight));
						c = mix(c, uPaper, paper);
					}
					float grid = max(square(vLocal, uGridStep.x) * uGridStep.z, square(vLocal, uGridStep.y));
					c = mix(c, uGrid, grid * 0.26 * paper);
					float fog = 1.0 - exp(-pow(vDistance / uFog, 2.0));
					c = mix(c, uPaper, fog);
					gl_FragColor = vec4(c, 1.0);
					#include <colorspace_fragment>
					if (uNight > 0.0) gl_FragColor.rgb = evenly(gl_FragColor.rgb);
				}`
		});
		this.#patch = new Mesh(patchGeometry(fine ? 168 : 120, fine ? 144 : 96), this.#patchMaterial);
		this.#patch.frustumCulled = false;
		scene.add(this.#patch);

		this.#airMaterial = new ShaderMaterial({
			uniforms: {
				uCam: this.#uniforms.uCam,
				uLight: this.#uniforms.uLight,
				uTint: { value: color('deep') },
				uStrength: { value: 1 },
				uNight: this.#uniforms.uNight,
				uFill: this.#uniforms.uFill,
				uSun: this.#uniforms.uSun,
				uAir: this.#uniforms.uAir
			},
			side: BackSide,
			transparent: true,
			depthWrite: false,
			blending: NormalBlending,
			vertexShader: /* glsl */ `
				varying vec3 vP;
				void main() {
					vP = position;
					gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
				}`,
			fragmentShader: /* glsl */ `
				varying vec3 vP;
				uniform vec3 uCam, uLight, uTint, uSun, uAir;
				uniform float uStrength, uNight, uFill;
				void main() {
					vec3 ray = normalize(vP - uCam);
					vec3 closest = uCam - ray * dot(uCam, ray);
					float b = length(closest);
					float glow = exp(-max(b - 1.0, 0.0) / 0.011) * smoothstep(1.075, 1.03, b);
					float lit = 0.55 + 0.45 * dot(closest / b, uLight);
					gl_FragColor = vec4(uTint, glow * lit * uStrength * 0.62);
					if (uNight > 0.0) {
						// Seen from the side, the air is a thin line that is bright only where the Sun reaches it.
						float above = (dot(uCam, ray) > 0.0 ? length(uCam) : b) - 1.0;
						float height = dot(closest / b, uSun);
						float sunlit = smoothstep(-0.2, 0.5, height) + 0.16 * uFill;
						float line = exp(-max(above, 0.0) / 0.0038) * smoothstep(0.04, 0.02, above);
						gl_FragColor = mix(gl_FragColor, vec4(uAir, line * sunlit * 0.78), uNight);
						// Against the grey of dusk it would shine, so there it steps back.
						gl_FragColor.a *= 1.0 - 2.2 * uNight * (1.0 - uNight);
					}
					#include <colorspace_fragment>
				}`
		});
		this.#air = new Mesh(new SphereGeometry(1.08, 96, 64), this.#airMaterial);
		this.#air.frustumCulled = false;
		this.#air.renderOrder = 1;
		scene.add(this.#air);
	}

	/** The small set needed for a complete, interactive Earth. */
	async loadGlobe(): Promise<void> {
		const aniso = this.tier.maxTexture > 2048 ? 8 : 4;
		const opts = { wrap: true, anisotropy: aniso };
		const [coast, relief, height] = await Promise.all([
			loadMap('globe-coast-2k', this.tier.maxTexture, opts),
			loadMap('globe-relief-2k', this.tier.maxTexture, opts),
			loadMap('globe-height-2k', this.tier.maxTexture, opts)
		]);
		this.#assign({ uCoast0: coast, uRelief0: relief, uHeight0: height });
	}

	/** Swaps in the 4k coastline and relief once the page is idle. */
	async refineGlobe(): Promise<void> {
		if (this.tier.maxTexture < 4096) return;
		const opts = { wrap: true, anisotropy: 8 };
		const [coast, relief] = await Promise.all([
			loadMap('globe-coast-4k', 4096, opts),
			loadMap('globe-relief-4k', 4096, opts)
		]);
		const { uCoast0, uRelief0 } = this.#uniforms;
		const old = [uCoast0.value, uRelief0.value];
		this.#assign({ uCoast0: coast, uRelief0: relief });
		for (const t of old) t.dispose();
	}

	/** Maps of East Asia and the Taipei basin, needed before descending to the site. */
	loadRegion(): Promise<void> {
		this.#regional ??= Promise.all(
			(['region', 'basin'] as const).flatMap((name, i) =>
				(['coast', 'relief', 'height'] as const).map(async (layer) => {
					const t = await loadMap(`${name}-${layer}`, this.tier.maxTexture, { anisotropy: 8 });
					const key = `u${layer[0]!.toUpperCase()}${layer.slice(1)}${i + 1}`;
					this.#assign({ [key]: t });
				})
			)
		).then(() => {
			this.#insetReady.set(1, 1);
			this.onLoad();
		});
		this.#regional.catch(() => (this.#regional = null));
		return this.#regional;
	}

	#assign(maps: Record<string, Texture>): void {
		for (const [key, texture] of Object.entries(maps)) {
			if (this.#disposed) {
				texture.dispose();
				continue;
			}
			this.#textures.push(texture);
			(this.#uniforms as unknown as Record<string, { value: Texture }>)[key]!.value = texture;
		}
		this.onLoad();
	}

	/** A finer coastline is still fading in. */
	get fading(): boolean {
		return this.#detail.fading;
	}

	/**
	 * `orbit` is true while the globe itself is being explored, however closely. `light` takes the
	 * Earth into dark space; without it everything is as printed on paper.
	 */
	update(view: View, graticule: number, dt: number, orbit: boolean, light: Daylight = PAPER_LIGHT): void {
		const u = this.#uniforms;
		const night = (u.uNight.value = clamp(light.night, 0, 1));
		u.uFill.value = light.fill;
		u.uSun.value.copy(light.sun);
		if (night !== this.#night) {
			this.#night = night;
			for (const t of TONES) dusk(t.paper, t.night, night, u[t.uniform].value);
			skyColor(night, u.uPaper.value);
			u.uInk.value = lerp(0.62, 0.4, night);
			u.uReliefGain.value = lerp(1.15, 1.9, night);
		}
		u.uCam.value.copy(view.position).divideScalar(EARTH_RADIUS);
		u.uLight.value
			.copy(view.right)
			.multiplyScalar(-0.46)
			.addScaledVector(view.up, 0.6)
			.addScaledVector(view.back, 0.655)
			.normalize();
		// Insets fade in as they arrive rather than popping.
		const inset = u.uInset.value;
		const step = dt > 0 ? dt / 0.8 : 1;
		inset.x = Math.min(this.#insetReady.x, inset.x + step);
		inset.y = Math.min(this.#insetReady.y, inset.y + step);
		u.uGraticule.value = graticule;
		const near = orbit && view.altitude < DETAIL_CEILING;
		const below = _below.copy(view.position).normalize();
		const lat = Math.asin(clamp(below.y, -1, 1)) / DEG;
		const lon = Math.atan2(-below.z, below.x) / DEG;
		this.#detail.update(near ? tilesAround(lat, lon, Math.min(reach(view) / DEG, 33)) : null, dt);

		const overSite = view.position.dot(SITE.up) / view.position.length();
		const usePatch = !orbit && view.altitude < PATCH_CEILING && overSite > 0.86;
		this.#globe.visible = !usePatch;
		this.#patch.visible = usePatch;
		const unit = view.farUnit;
		if (!usePatch) view.place(this.#globe, ORIGIN, null, unit, EARTH_RADIUS);
		else {
			const p = this.#patchMaterial.uniforms;
			p.uAnchor!.value.copy(SITE.origin).sub(view.position).divideScalar(unit);
			p.uRadius!.value = EARTH_RADIUS / unit;
			p.uMetre!.value = 1 / unit;
			p.uSubject!.value = view.dist / unit;
			p.uMetres!.value = view.dist;
			p.uShade!.value = smoothstep(5e4, 1.4e6, view.altitude);
			const horizon = Math.sqrt(view.altitude * (2 * EARTH_RADIUS + view.altitude));
			const studio = 5 * view.dist;
			const open = Math.max(studio, horizon * loglerp(0.5, 12, smoothstep(2e4, 1.2e6, view.altitude)));
			const t = clamp(smoothstep(2.2, 4.6, Math.log10(view.dist)), 0, 1);
			p.uFog!.value = loglerp(studio, open, t) / view.dist;
			// A measuring grid whose squares grow tenfold each time the old ones become too small.
			const level = Math.log10(view.dist * 0.5);
			const whole = Math.floor(level);
			const fine = 1 - smoothstep(0.15, 0.95, level - whole);
			p.uGridStep!.value.set(10 ** (whole - 1) / view.dist, 10 ** whole / view.dist, fine);
			this.#patch.position.set(0, 0, 0);
		}
		const air = lerp(smoothstep(2.5e5, 1.6e6, view.altitude), smoothstep(2e4, 2e5, view.altitude), night);
		this.#air.visible = air > 0.001;
		this.#airMaterial.uniforms.uStrength!.value = air;
		view.place(this.#air, ORIGIN, null, unit, EARTH_RADIUS);
	}

	dispose(): void {
		this.#disposed = true;
		this.#detail.dispose();
		for (const mesh of [this.#globe, this.#patch, this.#air]) {
			mesh.removeFromParent();
			mesh.geometry.dispose();
			(mesh.material as ShaderMaterial).dispose();
		}
		for (const t of this.#textures) t.dispose();
	}
}

/** Rings around the site, spaced logarithmically from a millimetre to past the horizon. */
function patchGeometry(rings: number, segments: number): BufferGeometry {
	const polar = new Float32Array((rings + 1) * segments * 2);
	const start = 1e-10;
	const end = 62 * DEG;
	for (let i = 0; i <= rings; i++) {
		// Two thirds of the rings cover everything beyond 100 m, where terrain needs them.
		const t = i / rings;
		const theta = t < 0.25 ? loglerp(start, 1.5e-5, t / 0.25) : loglerp(1.5e-5, end, (t - 0.25) / 0.75);
		for (let j = 0; j < segments; j++) {
			polar[(i * segments + j) * 2] = i === 0 ? 0 : theta;
			polar[(i * segments + j) * 2 + 1] = (j / segments) * Math.PI * 2;
		}
	}
	const index: number[] = [];
	for (let i = 0; i < rings; i++)
		for (let j = 0; j < segments; j++) {
			const a = i * segments + j;
			const b = i * segments + ((j + 1) % segments);
			const c = a + segments;
			const d = b + segments;
			index.push(a, c, d, a, d, b);
		}
	const geometry = new BufferGeometry();
	geometry.setAttribute('polar', new BufferAttribute(polar, 2));
	geometry.setAttribute('position', new BufferAttribute(new Float32Array((polar.length / 2) * 3), 3));
	geometry.setIndex(index);
	return geometry;
}
