/**
 * Draws the part `atlas` of Part 08 (`src/lib/divide/atlas.ts`): the countries of the Earth coloured
 * by one measure, and in the tour its legend in the lower corner of the picture.
 *
 * The countries lie on a sphere just above the globe. For each point of it the shader finds the
 * region in an equirectangular raster of region numbers (2048 × 1024, 4096 × 2048 on the high tier)
 * and looks up what to draw in a table of 256 entries that is worked out here whenever the state
 * changes: the colour of the class, a pattern for "too few tests" and for "no data", how far the
 * country steps back, whether it is outlined. The four texels around the point are blended, so coasts
 * and borders are smooth; a border is a line about a pixel wide where two regions meet. On paper the
 * colours take the light of the globe; in dark space they keep part of their own, as the drawn coasts do.
 *
 * The legend is drawn on a canvas in the language of the page, with the numbers in its format, and
 * stands in front of the camera. It reads the texts from the catalog of the page's language itself, so
 * that the engine needs no translator.
 *
 * Transfer: the raster (25 kB or 56 kB) and the three layers of the tour (about 2 kB each compressed)
 * come with the pack; other layers when a state first names them.
 */
import {
	CanvasTexture,
	Color,
	DataTexture,
	FrontSide,
	LinearFilter,
	Mesh,
	MeshBasicMaterial,
	NearestFilter,
	PlaneGeometry,
	RedFormat,
	RGBAFormat,
	ShaderMaterial,
	SphereGeometry,
	SRGBColorSpace,
	Texture,
	UnsignedByteType,
	Vector3
} from 'three';
import {
	type Atlas,
	type AtlasLayer,
	type AtlasLayerId,
	classOf,
	loadLayer,
	loadRegions,
	type Regions,
	regionsUrl
} from '../../divide/atlas';
import type { Divide } from '../../divide/state';
import { Formats } from '../../i18n/formats';
import { en } from '../../i18n/locales/en';
import { findLocale } from '../../i18n/registry';
import { interpolate } from '../../i18n/translator';
import type { Catalog, Plural } from '../../i18n/types';
import { EARTH_RADIUS } from '../../physics/facts';
import { ORIGIN } from '../../world/layout';
import { DEG, saturate } from '../../world/math';
import { FOV_DEG } from '../../world/pose';
import { color, PALETTE } from '../palette';
import { type Daylight, dusk, NIGHT } from '../shaders/space';
import { GLOBE_LIGHT } from '../shaders/surface';
import type { TierSpec } from '../quality';
import type { View } from '../view';
import type { DivideActor, DivideKit } from './divide-kit';

/** The layers of the tour, which come with the pack so that its pictures never wait for them. */
const EARLY: readonly AtlasLayerId[] = ['speed-fixed-download', 'speed-mobile-download', 'speed-fixed-upload'];
const ENTRIES = 256;
/** Seconds over which one layer gives way to another that a state names all at once. */
const FADE_S = 0.6;
/** How much of a coloured country covers the map below it. */
const COVER = 0.93;
const HALF_TAN = Math.tan((FOV_DEG / 2) * DEG);

/** Region numbers as a texture: one byte per texel, never filtered. */
async function loadRaster(width: number): Promise<Texture> {
	const url = regionsUrl(`regions-${width}.webp`);
	const response = await fetch(url);
	if (!response.ok) throw new Error(`${url}: ${response.status}`);
	const bitmap = await createImageBitmap(await response.blob(), {
		colorSpaceConversion: 'none',
		premultiplyAlpha: 'none'
	});
	const texture = new Texture(bitmap as unknown as HTMLImageElement);
	texture.format = RedFormat;
	texture.type = UnsignedByteType;
	texture.flipY = false;
	texture.unpackAlignment = 1;
	texture.generateMipmaps = false;
	texture.minFilter = texture.magFilter = NearestFilter;
	texture.onUpdate = () => bitmap.close();
	texture.needsUpdate = true;
	return texture;
}

const rasterWidth = (spec: TierSpec) => (spec.maxTexture >= 4096 ? 4096 : 2048);

const rgb = (hex: string) => new Color(hex);

export async function create(kit: DivideKit): Promise<DivideActor> {
	let width = rasterWidth(kit.spec);
	const [regions, raster, ...early] = await Promise.all([
		loadRegions(),
		loadRaster(width),
		...EARLY.map((id) => loadLayer(id))
	]);
	const layers = new Map<AtlasLayerId, AtlasLayer>(early.map((layer) => [layer.id, layer]));
	const asked = new Set<AtlasLayerId>(EARLY);
	const ask = (id: AtlasLayerId | undefined) => {
		if (!id || asked.has(id)) return;
		asked.add(id);
		loadLayer(id)
			.then((layer) => {
				layers.set(id, layer);
				kit.onChange();
			})
			.catch(() => asked.delete(id));
	};

	// ── The countries ──
	const table = new Uint8Array(ENTRIES * 2 * 4);
	const tableTexture = new DataTexture(table, ENTRIES, 2, RGBAFormat, UnsignedByteType);
	tableTexture.minFilter = tableTexture.magFilter = NearestFilter;
	tableTexture.generateMipmaps = false;
	tableTexture.needsUpdate = true;
	const uniforms = {
		uIds: { value: raster },
		uTable: { value: tableTexture },
		uSize: { value: [width, width / 2] },
		uCam: { value: new Vector3() },
		uLight: { value: new Vector3(0, 1, 0) },
		uHaze: { value: color('haze') },
		uSun: { value: new Vector3(1, 0, 0) },
		uNight: { value: 0 },
		uFill: { value: 0 },
		uPresence: { value: 0 },
		uInk: { value: new Color() },
		uEmphasis: { value: new Color() },
		uDpr: { value: 1 }
	};
	const shell = new Mesh(
		new SphereGeometry(1.0004, kit.spec.triangles > 200_000 ? 192 : 128, kit.spec.triangles > 200_000 ? 128 : 80),
		new ShaderMaterial({
			uniforms,
			transparent: true,
			depthTest: false,
			depthWrite: false,
			side: FrontSide,
			vertexShader: SHELL_VERTEX,
			fragmentShader: SHELL_FRAGMENT
		})
	);
	shell.frustumCulled = false;
	// Over the globe, under the air at its edge, the cables and the people.
	shell.renderOrder = 0.6;
	shell.visible = false;
	kit.far.add(shell);

	// ── What each region shows, and how it gives way to another layer ──
	const SIZE = ENTRIES * 8;
	const shown = new Float32Array(SIZE);
	const target = new Float32Array(SIZE);
	const from = new Float32Array(SIZE);
	let fade = 1;
	let named = '';
	let worked = '';
	const ramp = (layer: AtlasLayer, night: number) =>
		layer.scale.colours.paper.map((paper, k) => dusk(rgb(paper), rgb(layer.scale.colours.night[k]!), night, new Color()));
	const keys = regions.regions.map((r) => r.key);

	/** Fills `target`: per entry the colour, its cover, the two patterns, stepping back, the outline. */
	function work(state: Atlas, night: number): void {
		const a = state.layer ? layers.get(state.layer) : undefined;
		const b = state.next ? layers.get(state.next) : undefined;
		const change = b ? saturate(state.change) : 0;
		const picked = new Set(state.highlight ?? []);
		const focus = saturate(state.focus);
		const colours = [a && ramp(a, night), b && ramp(b, night)];
		target.fill(0);
		keys.forEach((key, i) => {
			const o = (i + 1) * 8;
			let [r, g, bl, cover, none, few] = [0, 0, 0, 0, 0, 0];
			for (const [layer, weight, ramps] of [
				[a, 1 - change, colours[0]],
				[b, change, colours[1]]
			] as const) {
				if (!layer || !ramps || weight <= 0) continue;
				const kind = layer.states[key] ?? 'none';
				const value = layer.values[key];
				if (kind === 'measured' && typeof value === 'number') {
					const c = ramps[classOf(layer.scale, value)]!;
					r += c.r * weight;
					g += c.g * weight;
					bl += c.b * weight;
					cover += weight;
				} else if (kind === 'few') few += weight;
				else none += weight;
			}
			if (cover > 0) [r, g, bl] = [r / cover, g / cover, bl / cover];
			const chosen = picked.has(key);
			target.set([r, g, bl, cover, none, few, chosen ? 0 : focus, chosen ? focus : 0], o);
		});
	}

	const linear = new Color();
	const srgb = { r: 0, g: 0, b: 0 };
	function upload(): void {
		for (let i = 0; i < ENTRIES; i++) {
			const o = i * 8;
			// The table holds sRGB bytes, which keep the dark colours as exact as the light ones.
			linear.setRGB(shown[o]!, shown[o + 1]!, shown[o + 2]!).getRGB(srgb, SRGBColorSpace);
			table.set(
				[
					Math.round(saturate(srgb.r) * 255),
					Math.round(saturate(srgb.g) * 255),
					Math.round(saturate(srgb.b) * 255),
					Math.round(saturate(shown[o + 3]!) * 255)
				],
				i * 4
			);
			table.set(
				[4, 5, 6, 7].map((k) => Math.round(saturate(shown[o + k]!) * 255)),
				(ENTRIES + i) * 4
			);
		}
		tableTexture.needsUpdate = true;
	}

	// ── The legend ──
	const legend = new Legend(kit);

	return {
		update(view: View, divide: Divide, light: Daylight | undefined, _time: number, dt: number) {
			const state = divide.atlas;
			const presence = saturate(state.presence);
			shell.visible = presence > 0.002 && !!state.layer;
			legend.hide();
			if (!shell.visible) return;
			ask(state.layer);
			ask(state.next);
			const night = saturate(light?.night ?? 0);
			const u = uniforms;
			u.uNight.value = night;
			u.uFill.value = light?.fill ?? 0;
			if (light) u.uSun.value.copy(light.sun);
			u.uPresence.value = presence;
			u.uDpr.value = view.dpr;
			u.uCam.value.copy(view.position).divideScalar(EARTH_RADIUS);
			// The light of the globe on paper (actors/earth.ts), so that the colours lie on the same ball.
			u.uLight.value
				.copy(view.right)
				.multiplyScalar(-0.46)
				.addScaledVector(view.up, 0.6)
				.addScaledVector(view.back, 0.655)
				.normalize();
			dusk(color('ink'), new Color(NIGHT.ink), night, u.uInk.value);
			dusk(color('ink'), new Color(NIGHT.ink), night, u.uEmphasis.value);
			// A layer that is named all at once fades in over what was shown.
			const ids = `${state.layer} ${state.next}`;
			if (ids !== named) {
				if (named) {
					from.set(shown);
					fade = 0;
				}
				named = ids;
			}
			const key = `${ids} ${state.change.toFixed(4)} ${night.toFixed(3)} ${state.focus.toFixed(4)} ${(state.highlight ?? []).join()} ${layers.size}`;
			if (key !== worked || fade < 1) {
				if (key !== worked) work(state, night);
				worked = key;
				fade = Math.min(1, fade + (dt > 0 ? dt / FADE_S : 1));
				const k = fade * fade * (3 - 2 * fade);
				for (let i = 0; i < SIZE; i++) shown[i] = from[i]! + (target[i]! - from[i]!) * k;
				if (fade >= 1) shown.set(target);
				upload();
				if (fade < 1) kit.onChange();
			}
			view.place(shell, ORIGIN, null, view.farUnit, EARTH_RADIUS);

			// The legend of the layer that is mostly on show; it dips while one gives way to the other.
			const change = state.next && layers.get(state.next) ? saturate(state.change) : 0;
			const current = change < 0.5 ? state.layer : state.next;
			const layer = current ? layers.get(current) : undefined;
			const dip = Math.min(1, Math.abs(2 * change - 1) * 1.6 + (state.next ? 0 : 1));
			if (layer) legend.show(view, layer, night, presence * saturate(state.legend) * dip);
		},
		setSpec(spec: TierSpec) {
			const wanted = rasterWidth(spec);
			if (wanted === width) return;
			width = wanted;
			loadRaster(wanted)
				.then((texture) => {
					const old = uniforms.uIds.value;
					uniforms.uIds.value = texture;
					uniforms.uSize.value = [wanted, wanted / 2];
					old.dispose();
					kit.onChange();
				})
				.catch(() => {});
		},
		dispose() {
			shell.removeFromParent();
			shell.geometry.dispose();
			shell.material.dispose();
			uniforms.uIds.value.dispose();
			tableTexture.dispose();
			legend.dispose();
		}
	};
}

// ── Shader ──────────────────────────────────────────────────────────────────

const SHELL_VERTEX = /* glsl */ `
varying vec3 vP;
void main() {
	vP = position;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SHELL_FRAGMENT = /* glsl */ `
uniform sampler2D uIds;
uniform sampler2D uTable;
uniform vec2 uSize;
uniform vec3 uCam, uSun, uInk, uEmphasis;
uniform float uNight, uFill, uPresence, uDpr;
varying vec3 vP;
${GLOBE_LIGHT}

int regionAt(ivec2 p) {
	int w = int(uSize.x);
	p.x = (p.x % w + w) % w;
	p.y = clamp(p.y, 0, int(uSize.y) - 1);
	return int(texelFetch(uIds, p, 0).r * 255.0 + 0.5);
}
vec3 toLinear(vec3 c) {
	return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
}
/**
 * Lines across the map every \`spacing\` degrees of \`u\`, about a pixel wide whatever the angle of the
 * ground: \`slope\` is how many degrees of \`u\` one pixel spans across them.
 */
float lines(float u, float spacing, float slope) {
	float d = abs(fract(u / spacing + 0.5) - 0.5) * spacing / slope;
	return 1.0 - smoothstep(0.2 * uDpr, 0.2 * uDpr + 0.85, d);
}
float dots(vec2 p, float spacing, float slope) {
	vec2 d = abs(fract(p / spacing + 0.5) - 0.5) * spacing / slope;
	return 1.0 - smoothstep(0.75 * uDpr, 0.75 * uDpr + 0.8, length(d));
}
/** Diagonal lines that stay about eight pixels apart at any distance, blended between two octaves. */
float hatch(vec2 ll) {
	float u = ll.x + ll.y;
	float slope = max(length(vec2(dFdx(u), dFdy(u))), 1e-6);
	float level = log2(slope * 8.0 * uDpr);
	float low = floor(level);
	return mix(lines(u, exp2(low), slope), lines(u, exp2(low + 1.0), slope), level - low);
}
/** Dots about seven pixels apart. */
float stipple(vec2 ll) {
	float slope = max(max(length(dFdx(ll)), length(dFdy(ll))), 1e-6);
	float level = log2(slope * 7.0 * uDpr);
	float low = floor(level);
	return mix(dots(ll, exp2(low), slope), dots(ll, exp2(low + 1.0), slope), level - low);
}

void main() {
	// The point of the sphere itself, not of the flat triangle that stands for it.
	vec3 ray = normalize(vP - uCam);
	float b = dot(uCam, ray);
	float disc = b * b - dot(uCam, uCam) + 1.0;
	if (disc <= 0.0) discard;
	vec3 n = normalize(uCam + ray * (-b - sqrt(disc)));
	float lon = atan(-n.z, n.x);
	float lat = asin(clamp(n.y, -1.0, 1.0));
	vec2 uv = vec2(lon / 6.283185307 + 0.5, 0.5 - lat / 3.141592654);
	vec2 t = uv * uSize - 0.5;
	ivec2 i0 = ivec2(floor(t));
	vec2 f = fract(t);
	ivec2 cells[4] = ivec2[4](i0, i0 + ivec2(1, 0), i0 + ivec2(0, 1), i0 + ivec2(1, 1));
	float weights[4] = float[4]((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);

	vec3 colour = vec3(0.0);
	float cover = 0.0, none = 0.0, few = 0.0, back = 0.0, chosen = 0.0, land = 0.0;
	int ids[4];
	int nearest = 0;
	float most = -1.0;
	for (int k = 0; k < 4; k++) {
		int id = regionAt(cells[k]);
		ids[k] = id;
		float w = weights[k];
		if (w > most) { most = w; nearest = id; }
		if (id == 0) continue;
		vec4 fill = texelFetch(uTable, ivec2(id, 0), 0);
		vec4 more = texelFetch(uTable, ivec2(id, 1), 0);
		colour += toLinear(fill.rgb) * fill.a * w;
		cover += fill.a * w;
		none += more.r * w;
		few += more.g * w;
		back += more.b * w;
		chosen += more.a * w;
		land += w;
	}
	// Where two regions meet: the share of the four texels that belong to the nearest one passes a half.
	float same = 0.0;
	int other = 0;
	float otherWeight = -1.0;
	for (int k = 0; k < 4; k++) {
		if (ids[k] == nearest) same += weights[k];
		else if (weights[k] > otherWeight) { otherWeight = weights[k]; other = ids[k]; }
	}
	float edge = 1.0 - smoothstep(0.0, fwidth(same) * 1.1 + 1e-4, abs(same - 0.5));
	float border = (nearest != 0 && other != 0 && otherWeight > 0.0) ? edge : 0.0;
	// A country that is picked out is outlined along its coast as well.
	float outline = 0.0;
	if (otherWeight > 0.0) {
		float a = texelFetch(uTable, ivec2(nearest, 1), 0).a;
		float c = texelFetch(uTable, ivec2(other, 1), 0).a;
		outline = edge * max(a, c);
	}
	if (land < 0.001 && outline < 0.001) discard;

	vec3 v = normalize(uCam - n);
	// Degrees east and north, of the same length everywhere but near the poles.
	vec2 ll = vec2(degrees(lon) * cos(lat), degrees(lat));
	float hatched = hatch(ll);
	float dotted = stipple(ll);
	float pattern = max(none * hatched * 0.62, few * dotted);

	// On paper the light of the globe; in the dark the side away from the Sun keeps half of it.
	vec3 c = cover > 0.0 ? colour / cover : vec3(0.0);
	vec3 paper = lightGlobe(c, n, v);
	float day = smoothstep(-0.18, 0.4, dot(n, uSun));
	vec3 dark = c * (0.5 + 0.5 * max(day, 0.55 * uFill));
	vec3 lit = mix(paper, dark, uNight);

	float facing = clamp(dot(n, v), 0.0, 1.0);
	float limb = smoothstep(0.0, 0.08, facing);
	float stay = 1.0 - 0.78 * back;
	float a = cover * ${COVER.toFixed(2)} * stay * limb;
	vec3 premultiplied = lit * a;
	// Borders and patterns in the ink of the drawing, faint; the outline of a picked country stronger.
	float ink = (border * 0.36 + pattern * 0.5) * stay * limb;
	premultiplied = premultiplied * (1.0 - ink) + uInk * ink;
	a = a + ink * (1.0 - a);
	float strong = outline * 0.85 * limb;
	premultiplied = premultiplied * (1.0 - strong) + uEmphasis * strong;
	a = a + strong * (1.0 - a);
	a *= uPresence;
	premultiplied *= uPresence;
	if (a < 0.002) discard;
	gl_FragColor = vec4(premultiplied / a, a);
	#include <colorspace_fragment>
}`;

// ── Legend ──────────────────────────────────────────────────────────────────

/** Sizes of the legend in CSS pixels. */
const L = {
	width: 290,
	title: 12,
	swatch: { width: 38, height: 9, gap: 2 },
	tick: 11,
	note: 10.5,
	gap: 7
} as const;

type Words = { catalog: Catalog; code: string; formats: Formats };

class Legend {
	readonly #canvas = document.createElement('canvas');
	readonly #texture = new CanvasTexture(this.#canvas);
	readonly #mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
	#words: Words | null = null;
	#asking = '';
	#painted = '';
	#fonts = false;
	/** Size of what was painted last, in CSS pixels. */
	#size = { width: L.width, height: 60 };

	constructor(readonly kit: DivideKit) {
		this.#texture.colorSpace = SRGBColorSpace;
		this.#texture.minFilter = this.#texture.magFilter = LinearFilter;
		this.#texture.generateMipmaps = false;
		this.#mesh = new Mesh(
			new PlaneGeometry(1, 1),
			new MeshBasicMaterial({
				map: this.#texture,
				transparent: true,
				depthTest: false,
				depthWrite: false,
				toneMapped: false
			})
		);
		this.#mesh.frustumCulled = false;
		this.#mesh.renderOrder = 50;
		this.#mesh.visible = false;
		kit.far.add(this.#mesh);
		document.fonts?.ready.then(() => {
			this.#fonts = true;
			this.#painted = '';
			kit.onChange();
		});
	}

	hide(): void {
		this.#mesh.visible = false;
	}

	/** The words of the page's language; English until its catalog is here. */
	#language(): Words {
		const code = document.documentElement.lang || 'en';
		if (this.#words?.code === code) return this.#words;
		if (this.#asking !== code) {
			this.#asking = code;
			const locale = findLocale(code);
			(locale ? locale.load() : Promise.resolve(en as unknown as Catalog))
				.then((catalog) => {
					this.#words = { catalog, code, formats: new Formats(code) };
					this.#painted = '';
					this.kit.onChange();
				})
				.catch(() => {});
		}
		return this.#words ?? { catalog: en as unknown as Catalog, code: 'en', formats: new Formats('en') };
	}

	#text(words: Words, key: string, params: Record<string, string> = {}): string {
		const entry =
			(words.catalog.ui as Record<string, string | Plural | undefined>)[key] ??
			(en.ui as Record<string, string | Plural | undefined>)[key] ??
			key;
		return interpolate(typeof entry === 'string' ? entry : entry.other, params);
	}

	show(view: View, layer: AtlasLayer, night: number, opacity: number): void {
		if (opacity < 0.004) return;
		// In a low wide window, as on a phone held sideways, the sentences and the numbers fill the column
		// down to the buttons (`Captions.svelte`, `Figures.svelte`): there the names on the map carry the values.
		if (view.height <= 480 && view.width >= view.height * 0.95) return this.hide();
		const words = this.#language();
		const dpr = view.dpr;
		const dark = night > 0.5;
		// In the lower corner on the side of the text, above the buttons; on tall windows without the note.
		const tall = view.height > view.width;
		const key = `${layer.id} ${words.code} ${dpr} ${dark} ${this.#fonts} ${tall}`;
		if (key !== this.#painted) {
			this.#size = this.#paint(layer, words, dpr, dark, !tall);
			this.#painted = key;
		}
		const left = tall ? 20 : 32;
		const bottom = view.height - (tall ? 96 : 104);
		const { width: w, height: h } = this.#size;
		const cx = left + w / 2;
		const cy = bottom - h / 2;
		const d = 1;
		const f = ((view.height / 2) * (view.lens || 1)) / HALF_TAN;
		const x = ((cx - view.width * (0.5 + view.shiftX)) * d) / f;
		const y = ((view.height * (0.5 - view.shiftY) - cy) * d) / f;
		const m = this.#mesh;
		m.position.copy(view.right).multiplyScalar(x).addScaledVector(view.up, y).addScaledVector(view.back, -d);
		m.quaternion.copy(view.quat);
		m.scale.set((w * d) / f, (h * d) / f, 1);
		m.material.opacity = opacity;
		m.visible = true;
	}

	/** Paints the legend and says how large it is. */
	#paint(layer: AtlasLayer, words: Words, dpr: number, dark: boolean, noted: boolean) {
		const c = this.#canvas;
		const g = c.getContext('2d')!;
		const font = (size: number, weight = 400) => `${weight} ${size}px Inter, system-ui, sans-serif`;
		/** Words in lines no wider than the legend, at most `most` of them. */
		const wrap = (text: string, size: number, most: number) => {
			g.font = font(size);
			const lines: string[] = [];
			for (const word of text.split(/\s+/)) {
				const line = lines.length ? `${lines.at(-1)} ${word}` : word;
				if (lines.length && g.measureText(line).width <= L.width - 4) lines[lines.length - 1] = line;
				else lines.push(word);
			}
			return lines.slice(0, most);
		};
		const title = wrap(this.#text(words, layer.legend.title), L.title, 2);
		const note = noted && layer.legend.note ? wrap(this.#text(words, layer.legend.note), L.note, 3) : [];
		const { width: sw, height: sh, gap } = L.swatch;
		const height = Math.ceil(
			2 + title.length * L.title * 1.25 + L.gap + sh + 3 + L.tick * 1.2 + L.gap + sh + 2 +
				(note.length ? L.gap + note.length * L.note * 1.3 : 0) + 4
		);
		const [cw, ch] = [Math.round(L.width * dpr), Math.round(height * dpr)];
		// A texture of another size is made anew: its storage on the GPU has a fixed size.
		if (cw !== c.width || ch !== c.height) this.#texture.dispose();
		c.width = cw;
		c.height = ch;
		g.setTransform(dpr, 0, 0, dpr, 0, 0);
		g.clearRect(0, 0, L.width, height);
		const ink = dark ? NIGHT.ink : PALETTE.ink;
		const soft = dark ? '#b7c2c8' : '#5c605d';
		const halo = dark ? NIGHT.space : PALETTE.paper;
		const write = (text: string, x: number, y: number, colour: string, size: number, align: CanvasTextAlign = 'left') => {
			g.font = font(size);
			g.textAlign = align;
			g.textBaseline = 'alphabetic';
			g.lineJoin = 'round';
			g.strokeStyle = halo;
			g.lineWidth = 3;
			g.strokeText(text, x, y);
			g.fillStyle = colour;
			g.fillText(text, x, y);
		};
		let y = 2;
		for (const line of title) {
			y += L.title * 1.25;
			write(line, 0, y - L.title * 0.25, ink, L.title);
		}
		y += L.gap;
		const colours = dark ? layer.scale.colours.night : layer.scale.colours.paper;
		colours.forEach((colour, k) => {
			g.fillStyle = colour;
			g.fillRect(k * (sw + gap), y, sw, sh);
		});
		y += sh + 3 + L.tick;
		const { stops } = layer.scale;
		stops.forEach((stop, k) => {
			const x = (k + 1) * (sw + gap) - gap / 2;
			const number = words.formats.number(stop);
			const last = k === stops.length - 1;
			write(last ? this.#text(words, layer.legend.unit, { value: number }) : number, x, y, ink, L.tick, last ? 'left' : 'center');
		});
		y += L.tick * 0.2 + L.gap;
		// The two ways of having no colour, each with its pattern.
		const box = (x: number, kind: 'few' | 'none') => {
			const top = y - 1;
			g.save();
			g.beginPath();
			g.rect(x, top, 18, sh + 2);
			g.clip();
			g.strokeStyle = ink;
			g.fillStyle = ink;
			g.globalAlpha = 0.55;
			if (kind === 'none')
				for (let i = -20; i < 40; i += 4.5) {
					g.beginPath();
					g.moveTo(x + i, top + sh + 2);
					g.lineTo(x + i + sh + 2, top);
					g.lineWidth = 1;
					g.stroke();
				}
			else
				for (let i = 2; i < 18; i += 4.5)
					for (let j = 2; j < sh + 2; j += 4.5) {
						g.beginPath();
						g.arc(x + i, top + j, 0.9, 0, Math.PI * 2);
						g.fill();
					}
			g.restore();
			g.globalAlpha = 0.45;
			g.strokeStyle = soft;
			g.lineWidth = 0.75;
			g.strokeRect(x + 0.5, top + 0.5, 17, sh + 1);
			g.globalAlpha = 1;
		};
		box(0, 'few');
		const few = this.#text(words, layer.legend.few);
		write(few, 24, y + sh - 1, ink, L.tick);
		g.font = font(L.tick);
		const next = 24 + g.measureText(few).width + 16;
		box(next, 'none');
		write(this.#text(words, layer.legend.none), next + 24, y + sh - 1, ink, L.tick);
		y += sh + 2 + L.gap;
		for (const line of note) {
			y += L.note * 1.3;
			write(line, 0, y - L.note * 0.3, soft, L.note);
		}
		this.#texture.needsUpdate = true;
		return { width: L.width, height };
	}

	dispose(): void {
		this.#mesh.removeFromParent();
		this.#mesh.geometry.dispose();
		this.#mesh.material.dispose();
		this.#texture.dispose();
	}
}
