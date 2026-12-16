/**
 * Where the low clouds are. The same clouds are drawn one by one when they are near, painted on
 * the far sea as a map, and cast their shadow on it, so all three ask here.
 *
 * The clouds stand on a square of 102.4 km that repeats (scripts/assets/build_clouds.py). Over
 * hundreds of kilometres a slow change of the cover hides that it does.
 */
import {
	LinearFilter,
	LinearMipmapLinearFilter,
	NoColorSpace,
	RepeatWrapping,
	Texture,
	UnsignedByteType,
	Vector2,
	Vector3
} from 'three';
import type { Surroundings } from '../../remote/surroundings';
import { placeOf } from '../../remote/surroundings';
import { EARTH_RADIUS } from '../../physics/facts';
import { DEG, smoothstep } from '../../world/math';
import { asset } from '../assets';
import { loadMap } from '../textures';
import type { TierSpec } from '../quality';
import type { View } from '../view';

/** Metres after which the clouds repeat. */
export const FIELD_SIZE = 102_400;
/** Height of the flat bases above the sea, in metres. */
export const CLOUD_BASE = 640;
/** Metres per second with which the clouds drift, towards the east and the south. */
export const DRIFT = { x: 6.8, z: -1.3 } as const;

/** The clouds of one square, the largest first. */
export interface CloudField {
	count: number;
	/** Metres on the square, metres in one unit of the model, column of the picture, strength 0 to 1. */
	x: Float32Array;
	z: Float32Array;
	scale: Float32Array;
	kind: Uint8Array;
	strength: Float32Array;
}

export function readField(data: ArrayBuffer): CloudField {
	const count = Math.floor(data.byteLength / 8);
	const view = new DataView(data);
	const field: CloudField = {
		count,
		x: new Float32Array(count),
		z: new Float32Array(count),
		scale: new Float32Array(count),
		kind: new Uint8Array(count),
		strength: new Float32Array(count)
	};
	for (let i = 0; i < count; i++) {
		field.x[i] = (view.getUint16(i * 8, true) / 65536) * FIELD_SIZE;
		field.z[i] = (view.getUint16(i * 8 + 2, true) / 65536) * FIELD_SIZE;
		field.scale[i] = view.getUint16(i * 8 + 4, true);
		field.kind[i] = view.getUint8(i * 8 + 6);
		field.strength[i] = view.getUint8(i * 8 + 7) / 255;
	}
	return field;
}

/** Everything that the surroundings read from files. */
export interface NatureMaps {
	/** Slopes of small waves in R and G, foam in B. */
	sea: Texture;
	cover: Texture;
	/** The clouds lit from six sides; the second is left out on Low. */
	lights: Texture;
	shades: Texture | null;
	field: CloudField;
	dispose(): void;
}

/** A picture whose numbers are used as they are, with its transparency apart from its colours. */
async function loadLights(name: string, maxSize: number): Promise<Texture> {
	const response = await fetch(asset(`textures/${name}.webp`));
	if (!response.ok) throw new Error(`texture ${name}: ${response.status}`);
	const decode = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' } as const;
	let bitmap = await createImageBitmap(await response.blob(), decode);
	if (bitmap.width > maxSize) {
		const full = bitmap;
		bitmap = await createImageBitmap(full, {
			...decode,
			resizeWidth: maxSize,
			resizeHeight: Math.round((full.height * maxSize) / full.width),
			resizeQuality: 'medium'
		});
		full.close();
	}
	const texture = new Texture(bitmap as unknown as HTMLImageElement);
	texture.type = UnsignedByteType;
	texture.flipY = false;
	texture.colorSpace = NoColorSpace;
	texture.generateMipmaps = true;
	texture.minFilter = LinearMipmapLinearFilter;
	texture.magFilter = LinearFilter;
	texture.anisotropy = 1;
	texture.onUpdate = () => bitmap.close();
	texture.needsUpdate = true;
	return texture;
}

/** Fetches all maps of the surroundings, about 1.6 MB; call it while the visitor is still in space. */
export async function loadNature(spec: TierSpec): Promise<NatureMaps> {
	const low = spec.maxTexture < 2048;
	const repeat = { wrap: true, repeatY: true };
	const [sea, cover, lights, shades, field] = await Promise.all([
		loadMap('sea', 512, { ...repeat, color: true, anisotropy: low ? 4 : 8 }),
		loadMap('cloud-map', 1024, { ...repeat, anisotropy: low ? 4 : 8 }),
		loadLights('clouds-a', low ? 1024 : 2048),
		low ? null : loadLights('clouds-b', 2048),
		fetch(asset('textures/cloud-field.bin')).then(async (r) => {
			if (!r.ok) throw new Error(`cloud field: ${r.status}`);
			return readField(await r.arrayBuffer());
		})
	]);
	sea.colorSpace = NoColorSpace;
	cover.wrapS = RepeatWrapping;
	const owned = [sea, cover, lights, shades];
	return { sea, cover, lights, shades, field, dispose: () => owned.forEach((t) => t?.dispose()) };
}

/** How much of a cloud is there when so much of the sky is covered: 0 none of it, 1 all. */
export const cloudShare = (strength: number, cover: number): number => {
	const t = 1.02 - 1.26 * cover;
	return cover <= 0 ? 0 : smoothstep(t, t + 0.24, strength);
};

/** Slow change of the cover over the ocean, as a factor; metres east and south of the place. */
export const coverFactor = (x: number, z: number): number =>
	0.84 +
	0.2 * Math.sin(x / 47_000 + 1.6 * Math.sin(z / 71_000 + 0.6)) +
	0.2 * Math.sin(z / 39_000 - x / 133_000 + 1.3 * Math.sin(x / 88_000) + 2.1);

/** Where the camera is over a place. */
export interface Nadir {
	/** Metres east and south of the place, along the surface. */
	x: number;
	z: number;
	/** Axes at the point below the camera, as those of the place: east, up, south. */
	east: Vector3;
	up: Vector3;
	south: Vector3;
}
export const makeNadir = (): Nadir => ({
	x: 0,
	z: 0,
	east: new Vector3(1, 0, 0),
	up: new Vector3(0, 1, 0),
	south: new Vector3(0, 0, 1)
});

export function nadirOf(view: View, s: Surroundings, out: Nadir): Nadir {
	const place = placeOf(s);
	out.up.copy(view.position).normalize();
	const e = out.up.dot(place.east);
	const n = out.up.dot(place.north);
	const far = Math.hypot(e, n);
	const stretch = far > 1e-9 ? Math.asin(Math.min(1, far)) / far : 1;
	out.x = e * stretch * EARTH_RADIUS;
	out.z = -n * stretch * EARTH_RADIUS;
	out.east.copy(place.east).addScaledVector(out.up, -e).normalize();
	out.south.crossVectors(out.east, out.up);
	return out;
}

const wrap = (x: number, size: number) => x - Math.floor(x / size) * size;

export const coverUniforms = () => ({
	uCover: { value: null as Texture | null },
	/** The square of clouds at the camera, in shares of its size, and the place in metres. */
	uFieldAt: { value: new Vector2() },
	uPlaceAt: { value: new Vector2() },
	uClouds: { value: 0 }
});
export type CoverUniforms = ReturnType<typeof coverUniforms>;

export function setCover(u: CoverUniforms, nadir: Nadir, s: Surroundings, time: number): void {
	u.uFieldAt.value.set(
		wrap(nadir.x - DRIFT.x * time, FIELD_SIZE) / FIELD_SIZE,
		wrap(nadir.z - DRIFT.z * time, FIELD_SIZE) / FIELD_SIZE
	);
	u.uPlaceAt.value.set(nadir.x, nadir.z);
	u.uClouds.value = s.clouds;
}

/** Metres east and south by which the shadow of a cloud lies beside it, for each metre of its height. */
export const shadowOffset = (s: Surroundings, out: Vector2): Vector2 => {
	const long = 1 / Math.tan(Math.max(8, s.sunHeight) * DEG);
	return out.set(-Math.sin(s.sunBearing * DEG) * long, Math.cos(s.sunBearing * DEG) * long);
};

/** `float cloudsAbove(vec2 p, float soft)`: how much of the sky is covered, `p` metres (east, south) from below the camera. */
export const COVER = /* glsl */ `
uniform sampler2D uCover;
uniform vec2 uFieldAt, uPlaceAt;
uniform float uClouds;
float coverFactor(vec2 at) {
	return 0.84 + 0.2 * sin(at.x / 47000.0 + 1.6 * sin(at.y / 71000.0 + 0.6))
		+ 0.2 * sin(at.y / 39000.0 - at.x / 133000.0 + 1.3 * sin(at.x / 88000.0) + 2.1);
}
float cloudsAbove(vec2 p, float soft) {
	float map = texture(uCover, uFieldAt + p / ${FIELD_SIZE.toFixed(1)}, soft).r;
	float t = max(1.02 - 1.26 * uClouds * coverFactor(uPlaceAt + p), 0.02);
	// The map holds 0.3 + 0.7 × strength where there is a cloud, and 0 where there is none.
	float single = smoothstep(t, t + 0.24, (map - 0.3) / 0.7);
	// Once a pixel covers several clouds, the share of them that is there has to do.
	vec2 x = dFdx(p), y = dFdy(p);
	float several = smoothstep(120.0, 700.0, sqrt(length(x) * length(y)) * exp2(soft));
	float many = min(map * 1.7, 1.0) * clamp(1.1 - t, 0.0, 1.0);
	return mix(single, many, several) * step(0.001, uClouds);
}
`;
