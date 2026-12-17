/**
 * Draws the part `humanity` of Part 08 (`src/lib/divide/humanity.ts`): the people of the world on the
 * globe, one point for about 10,000 of them on high quality and one for about 100,000 on the others.
 *
 * One draw call for all points. Which points exist and which are online is decided on the graphics card:
 * a table with one row per economy says, for the moment on show, how many of its points exist and what
 * share of its people is online, and each point compares its own index and rank with it.
 *
 * Online and offline differ in tone and size, not only in colour: those online are dark and small, those
 * offline lighter and a little larger. Economies without a value are paler still and open into rings
 * where there is room. Nothing is drawn in a colour of alarm.
 */
import { asset } from '$app/paths';
import {
	BufferAttribute,
	BufferGeometry,
	Color,
	DataTexture,
	FloatType,
	NearestFilter,
	Points,
	RGBAFormat,
	ShaderMaterial,
	Vector3
} from 'three';
import { EARTH_RADIUS } from '../../physics/facts';
import type { Divide } from '../../divide/state';
import { type Humanity, setPointValue } from '../../divide/humanity';
import { fileFor, HUMANITY_FILES, type HumanityMap, loadHumanity, rowAt } from '../../divide/humanity-points';
import { ORIGIN } from '../../world/layout';
import { saturate } from '../../world/math';
import { color } from '../palette';
import { type Daylight, NIGHT, OWN } from '../shaders/space';
import type { TierSpec } from '../quality';
import type { View } from '../view';
import type { DivideActor, DivideKit } from './divide-kit';

/** Rows of the table: one per economy, and room to spare. */
const ROWS = 256;

/**
 * Colours on paper. Online people in ink; offline people in a warm grey that stays clearly visible on the
 * land; economies without data in a cool pale grey. In the last scene those beyond the reach of a network
 * take the restrained orange of the site, and those offline within reach a darker warm tone.
 */
const PAPER_TONES = {
	online: color('ink'),
	offline: new Color('#8c7f6f'),
	none: new Color('#a9b4b9'),
	beyond: color('accent'),
	within: new Color('#4d3f33')
};
const NIGHT_TONES = {
	online: new Color(NIGHT.ink),
	offline: new Color('#9a8f80'),
	none: new Color('#5d6b73'),
	beyond: color('accent'),
	within: new Color('#d9c6ae')
};

/**
 * Diameters in CSS pixels where the globe has a radius of `globe` pixels, for each file, and how much
 * ink a point leaves: points of 10,000 people are many and small, those of 100,000 few and larger.
 */
const LOOK = {
	fine: { size: 1.25, alpha: 0.62 },
	coarse: { size: 2.6, alpha: 0.7 }
} as const;
const GLOBE = 350;
/** How far points may grow or shrink with the globe. */
const SCALE = { least: 0.7, most: 2.6 } as const;
/** How much less ink a point has by its state: those online most, those without data least. */
const TONE = { all: 0.8, online: 1, offline: 0.62, none: 0.5, beyond: 1.15, within: 1.05 } as const;
/** Sizes relative to the size of the file. */
const FORM = { all: 1, online: 0.9, offline: 1.15, none: 1.2, beyond: 1.5, within: 1.2 } as const;

class Drawing implements DivideActor {
	readonly #kit: DivideKit;
	readonly #points: Points<BufferGeometry, ShaderMaterial>;
	readonly #data = new Float32Array(ROWS * 4);
	readonly #table: DataTexture;
	#map: HumanityMap | null = null;
	#file: keyof typeof HUMANITY_FILES;
	#loading: Promise<void> | null = null;
	#moment = NaN;
	#disposed = false;
	readonly #abort = new AbortController();

	constructor(kit: DivideKit) {
		this.#kit = kit;
		this.#file = fileFor(kit.spec);
		this.#table = new DataTexture(this.#data, ROWS, 1, RGBAFormat, FloatType);
		this.#table.minFilter = this.#table.magFilter = NearestFilter;
		this.#points = new Points(
			new BufferGeometry(),
			new ShaderMaterial({
				transparent: true,
				depthTest: false,
				depthWrite: false,
				uniforms: {
					uTable: { value: this.#table },
					uCam: { value: new Vector3() },
					uOnline: { value: new Color() },
					uOffline: { value: new Color() },
					uNone: { value: new Color() },
					uBeyond: { value: new Color() },
					uWithin: { value: new Color() },
					uPresence: { value: 0 },
					uDivided: { value: 0 },
					uReach: { value: 0 },
					uWithinOn: { value: 0 },
					uBack: { value: 0 },
					uSize: { value: 1 },
					uAlpha: { value: 1 },
					uDpr: { value: 1 }
				},
				vertexShader: VERTEX,
				fragmentShader: FRAGMENT
			})
		);
		// Over the map and the cables, under the satellites, like the people of Part 07.
		this.#points.renderOrder = 3.5;
		this.#points.frustumCulled = false;
		this.#points.visible = false;
		kit.far.add(this.#points);
	}

	/** Resolves when the points of the file for the present quality are there. */
	load(): Promise<void> {
		const file = this.#file;
		const loading = loadHumanity(asset(HUMANITY_FILES[file]), this.#abort.signal).then((map) => {
			if (this.#disposed || file !== this.#file) return;
			this.#set(map);
		});
		this.#loading = loading;
		return loading;
	}

	#set(map: HumanityMap): void {
		const geometry = new BufferGeometry();
		geometry.setAttribute('aSpot', new BufferAttribute(map.spots, 2));
		geometry.setAttribute('aRank', new BufferAttribute(map.ranks, 2));
		geometry.setAttribute('aIndex', new BufferAttribute(map.index, 1));
		geometry.setDrawRange(0, map.count);
		this.#points.geometry.dispose();
		this.#points.geometry = geometry;
		this.#map = map;
		this.#moment = NaN;
		setPointValue(map.each);
		this.#kit.onChange();
	}

	setSpec(spec: TierSpec): void {
		const file = fileFor(spec);
		if (file === this.#file) return;
		this.#file = file;
		// The old points stay until the new ones are there; the legend changes with them.
		this.load().catch(() => {});
	}

	/** One row per economy for a moment: points that exist, share online, whether it is known, points in all. */
	#fill(map: HumanityMap, moment: number): void {
		const data = this.#data;
		for (const [i, economy] of map.economies.entries()) data.set(rowAt(economy, moment), 4 * i);
		this.#table.needsUpdate = true;
	}

	update(view: View, divide: Divide, light: Daylight | undefined): void {
		const humanity: Humanity = divide.humanity;
		const presence = saturate(humanity.presence);
		const map = this.#map;
		this.#points.visible = map !== null && presence > 0.002;
		if (!map || !this.#points.visible) return;
		if (humanity.moment !== this.#moment) {
			this.#moment = humanity.moment;
			this.#fill(map, humanity.moment);
		}
		const u = this.#points.material.uniforms;
		const night = light ? saturate((light.night - 0.42) / 0.3) : 0;
		for (const key of ['online', 'offline', 'none', 'beyond', 'within'] as const) {
			const name = `u${key[0]!.toUpperCase()}${key.slice(1)}`;
			(u[name]!.value as Color).copy(PAPER_TONES[key]).lerp(NIGHT_TONES[key], night);
		}
		u.uCam!.value.copy(view.position).divideScalar(EARTH_RADIUS);
		u.uPresence!.value = presence;
		u.uDivided!.value = saturate(humanity.divided);
		u.uReach!.value = saturate(humanity.reach);
		u.uWithinOn!.value = saturate(humanity.within);
		u.uBack!.value = saturate(humanity.back);
		const look = LOOK[map.each > 50_000 ? 'coarse' : 'fine'];
		// A larger globe has larger points, but not in proportion: they would run together.
		const globe = EARTH_RADIUS / view.metresPerPixel(view.position.length()) / GLOBE;
		u.uSize!.value = look.size * Math.min(SCALE.most, Math.max(SCALE.least, globe ** 0.6));
		u.uAlpha!.value = look.alpha;
		u.uDpr!.value = view.dpr;
		view.place(this.#points, ORIGIN, null, view.farUnit, EARTH_RADIUS);
	}

	dispose(): void {
		this.#disposed = true;
		this.#abort.abort();
		this.#points.removeFromParent();
		this.#points.geometry.dispose();
		this.#points.material.dispose();
		this.#table.dispose();
		setPointValue(0);
	}

	get loading(): Promise<void> | null {
		return this.#loading;
	}
}

export async function create(kit: DivideKit): Promise<DivideActor> {
	const drawing = new Drawing(kit);
	try {
		await drawing.load();
	} catch (error) {
		drawing.dispose();
		throw error;
	}
	return drawing;
}

const f = (x: number) => x.toFixed(4);

const VERTEX = /* glsl */ `
attribute vec2 aSpot;
attribute vec2 aRank;
attribute float aIndex;
uniform sampler2D uTable;
uniform vec3 uCam, uOnline, uOffline, uNone, uBeyond, uWithin;
uniform float uPresence, uDivided, uReach, uWithinOn, uBack, uSize, uAlpha, uDpr;
varying vec4 vColor;
varying vec2 vForm;
${OWN}
void main() {
	gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
	gl_PointSize = 1.0;
	vColor = vec4(0.0);
	vForm = vec2(0.0);
	float lon = aSpot.x / 65536.0 * 6.28318531 - 3.14159265;
	float lat = aSpot.y / 65536.0 * 3.14159265 - 1.57079633;
	// The axes of geoToUnit: y to the north, x to the meridian of Greenwich.
	vec3 p = vec3(cos(lat) * cos(lon), sin(lat), -cos(lat) * sin(lon));
	// On the far side of the globe nothing; near its edge the points would run together, so they fade.
	float facing = dot(p, normalize(uCam - p));
	if (facing < 0.02) return;
	float beyond = step(255.5, aRank.y);
	vec4 row = texelFetch(uTable, ivec2(int(aRank.y - 256.0 * beyond + 0.5), 0), 0);
	// The points of an economy come into being in the order of their index.
	float alive = clamp(row.x - aIndex, 0.0, 1.0);
	// Not all at the same moment, but each slowly: the land fills, nothing flashes.
	float late = own(gl_VertexID) * 0.45;
	float there = alive * smoothstep(late, late + 0.55, uPresence) * smoothstep(0.02, 0.2, facing);
	if (there < 0.004) return;

	float rank = (aRank.x + 0.5) / 65536.0;
	float band = 0.5 / max(row.w, 1.0);
	float yes = smoothstep(rank - band, rank + band, row.y);
	float known = row.z;
	// The weights of the three states sum to one; before the division all points are alike.
	float online = yes * known * uDivided;
	float offline = (1.0 - yes) * known * uDivided;
	float none = (1.0 - known) * uDivided;
	float all = 1.0 - uDivided;
	// Offline people beyond the reach of mobile broadband, and those within it, in the last scene.
	float far = offline * beyond * uReach;
	float near = offline * (1.0 - beyond) * uWithinOn;
	float rest = offline - far - near;
	vec3 tone = uOnline * (all + online) + uOffline * rest + uNone * none + uBeyond * far + uWithin * near;
	float ink = ${f(TONE.all)} * all + ${f(TONE.online)} * online * (1.0 - 0.78 * uWithinOn) * (1.0 - 0.45 * uReach)
		+ ${f(TONE.offline)} * rest + ${f(TONE.none)} * none + ${f(TONE.beyond)} * far + ${f(TONE.within)} * near;
	float form = ${f(FORM.all)} * all + ${f(FORM.online)} * online + ${f(FORM.offline)} * rest
		+ ${f(FORM.none)} * none + ${f(FORM.beyond)} * far + ${f(FORM.within)} * near;
	float wide = uSize * form * uDpr;
	float radius = 0.5 * max(wide, 1.15);
	// A point smaller than a pixel leaves less ink, so dense land does not turn into one patch.
	float thin = min(1.0, wide * wide / 1.3);
	vColor = vec4(tone, clamp(there * thin * ink * uAlpha * (1.0 - 0.72 * uBack), 0.0, 1.0));
	// Economies without data open into rings where a point is large enough to show one.
	vForm = vec2(radius, none * smoothstep(2.6, 4.2, wide));
	gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
	gl_PointSize = 2.0 * radius + 2.0;
}`;

const FRAGMENT = /* glsl */ `
varying vec4 vColor;
varying vec2 vForm;
void main() {
	float radius = vForm.x;
	float d = length(gl_PointCoord - 0.5) * (2.0 * radius + 2.0);
	float disc = clamp(radius + 0.5 - d, 0.0, 1.0);
	float line = max(0.8, 0.3 * radius);
	float hole = clamp(radius - line + 0.5 - d, 0.0, 1.0) * vForm.y;
	float a = (disc - hole * 0.85) * vColor.a;
	if (a < 0.004) discard;
	gl_FragColor = vec4(vColor.rgb, a);
	#include <colorspace_fragment>
}`;
