/**
 * The land below "Beyond the reach of cables": hills, fields, roads and villages at the towers and
 * the ground station, and the snow around the models of the mountains and of the ice.
 *
 * One sheet over the true curve of the Earth, like the sea in actors/sea.ts and drawn over it. It
 * leaves the sea open beyond the coast of the maps. The dry land is no picture: every pattern is
 * worked out for each pixel and fades into its own average before it is smaller than one, so the
 * same land is seen from a person's height and from the edge of space. No place that exists is
 * meant by its fields and villages.
 *
 * Around the cabin the mountains are real, and here they are a picture: the model ends 46 km away,
 * and higher up one sees far more. Picture and model have the same heights, colours and light
 * (scripts/assets/build_peaks.py), so the one goes over into the other without a rim.
 *
 * The air over land is drawn with less blue than over the sea. From above one sees the colours of
 * the ground, and only towards the horizon does it go over into the sky.
 *
 * Higher up the map lies below the camera. There the sheet only holds the clouds, so that the
 * picture is not empty on the way through.
 */
import { type BufferGeometry, Mesh, type Scene, ShaderMaterial, type Texture, Vector2, Vector4 } from 'three';
import { CALM_AIR, mountainous, placeOf, type Surroundings } from '../../remote/surroundings';
import { SITES } from '../../remote/places';
import { TOWERS } from '../../remote/towers';
import { EARTH_RADIUS } from '../../physics/facts';
import { DEG, geoToUnit, smoothstep } from '../../world/math';
import type { Tier, TierSpec } from '../quality';
import {
	COVER,
	coverUniforms,
	makeNadir,
	type NatureMaps,
	nadirOf,
	setCover,
	shadowOffset
} from '../shaders/cover';
import { type AirUniforms, EVENLY, HAZE } from '../shaders/haze';
import { glareOf, SNOW_LIGHT } from '../shaders/remote';
import { flatGray, loadMap } from '../textures';
import type { View } from '../view';
import { FADE_FROM, reachOf } from './clouds';
import { sheetGeometry, sightOf } from './sea';

const GRIDS: Record<Tier, { rings: number; segments: number }> = {
	high: { rings: 64, segments: 72 },
	medium: { rings: 48, segments: 48 },
	low: { rings: 36, segments: 32 }
};
/** Sizes of hills that are added up, from the largest to the smallest. */
const OCTAVES: Record<Tier, number> = { high: 7, medium: 6, low: 4 };

/** The tile of the coast that holds the towers and the ground station; see engine/coast.ts. */
const COAST_TILE = { name: 'coast/2-2', west: -135, south: 22.5, span: 22.5 } as const;
/** No part of that coast lies further east, in degrees. */
const COAST_EAST = -120.4;
/** Level farmland around everything that stands on the land, in metres. */
const LEVEL_WITHIN = 9000;
const ON_LAND = [SITES.gateway, ...TOWERS] as const;
/** Where in its square of a mile the nearest of them stands, in metres. */
const IN_FIELD = new Vector2(330, 470);

/**
 * The pictures of the mountains, as PLANS of scripts/assets/build_peaks.py has them: metres to their
 * edge, the distance at which a pixel is twice as wide as in the middle, and the greatest height.
 */
const PEAKS = { edge: 850_000, even: 30_000, tallest: 4000 } as const;

/** Heights between which the clouds over the map go, in metres. */
const CLOUDS_UP_TO = [450_000, 1_100_000] as const;

const f = (x: number) => (Number.isInteger(x) ? x.toFixed(1) : String(x));

/**
 * Clean air and haze over land: `vec3 landAir(vec3 offset, float steep, out vec3 left)`, as airTo,
 * with a share of both where one looks down steeply.
 */
const LAND_AIR = /* glsl */ `
vec3 landAir(vec3 offset, float dust, out vec3 left) {
	float d = max(length(offset), 1e-3);
	vec3 ray = offset / d;
	float h = uAirHeight;
	float mu = dot(ray, uAirUp);
	float beyond = h * (2.0 * EARTH + h) + 2.0 * (EARTH + h) * mu * d + d * d;
	float r = sqrt(EARTH * EARTH + beyond);
	float there = max(beyond / (EARTH + r), 0.0);
	float muThere = ((EARTH + h) * mu + d) / r;
	vec2 between = max(vec2(
		airColumn(8000.0, there, -muThere) - airColumn(8000.0, h, -mu),
		airColumn(1300.0, there, -muThere) - airColumn(1300.0, h, -mu)), 0.0);
	float thin = dust * smoothstep(0.03, 0.42, -mu);
	vec3 light = airLight(ray, between.x * mix(1.0, 0.24, thin), between.y * mix(1.0, 0.5, thin), left);
	// Dust makes it paler, not bluer.
	float grey = dot(light, vec3(0.2126, 0.7152, 0.0722));
	return mix(light, grey * vec3(1.03, 1.0, 0.94), dust * (0.25 + 0.4 * thin));
}
`;

const VERTEX = /* glsl */ `
	uniform vec3 uEast, uUp, uSouth;
	uniform float uFrom, uTo, uTurn, uSpread;
	varying vec2 vP;
	varying vec3 vRel;
	${HAZE}
	void main() {
		float arc = position.x < 0.0 ? 0.0 : uFrom * pow(uTo / uFrom, position.x);
		float bearing = uTurn + position.y * uSpread;
		vec2 way = vec2(sin(bearing), -cos(bearing));
		vP = arc * way;
		float a = arc / EARTH, half_ = sin(a * 0.5);
		vRel = vec3(way.x * sin(a) * EARTH, -uAirHeight - 2.0 * EARTH * half_ * half_, way.y * sin(a) * EARTH);
		vec4 p = projectionMatrix * viewMatrix * vec4((uEast * vRel.x + uUp * vRel.y + uSouth * vRel.z) / uAirMetre, 1.0);
		p.z = clamp(p.z, -p.w * 0.99999, p.w * 0.999999);
		gl_Position = p;
	}
`;

/**
 * The ground: `vec3 fields(...)` for the plain and `vec3 hills(...)` around it. `grain` is the width
 * of a pixel on the ground; a pattern that is finer gives its average.
 */
const GROUND = /* glsl */ `
	float hash(vec2 p) {
		vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
		q += dot(q, q.yzx + 33.33);
		return fract((q.x + q.y) * q.z);
	}
	/** Value noise between 0 and 1 and its slope. */
	vec3 noise(vec2 p) {
		vec2 i = floor(p), k = fract(p);
		vec2 u = k * k * k * (k * (k * 6.0 - 15.0) + 10.0), du = 30.0 * k * k * (k * (k - 2.0) + 1.0);
		float a = hash(i), b = hash(i + vec2(1.0, 0.0)), c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0));
		return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y,
			du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx));
	}
	/** 1 within half a width of a line at 0, with soft edges, and its share of a pixel when it is thinner. */
	float strip(float d, float width, float px) {
		return clamp((0.5 * width - abs(d)) / px + 0.5, 0.0, 1.0) * min(width / px, 1.0);
	}
	float every(float x, float step_) { return (fract(x / step_ - 0.5) - 0.5) * step_; }

	/** Where the plain is: 1 farmland, 0 hills. */
	float plainAt(vec2 at) {
		float coarse = noise(at / 23000.0 + 7.3).x, fine = noise(at / 9100.0 - 3.1).x;
		float v = coarse * 0.6 + fine * 0.26 + noise(at / 3300.0 + 1.7).x * 0.14 + 0.06;
		// Its rim winds between the hills: a round one would look like a thing of its own.
		float wind = 0.55 + 0.75 * coarse + 0.75 * fine;
		for (int i = 0; i < SITES; i++) v += 0.62 * (1.0 - smoothstep(0.6, 2.3, length(at - uSites[i]) / (${f(LEVEL_WITHIN)} * max(wind, 1.0))));
		return v;
	}

	const vec3 STRAW = vec3(0.5, 0.43, 0.275), EARTH_ = vec3(0.345, 0.268, 0.185), LEAF = vec3(0.225, 0.262, 0.13);
	const vec3 HAY = vec3(0.395, 0.385, 0.2), WOOD = vec3(0.085, 0.115, 0.055), STONE = vec3(0.47, 0.44, 0.375);

	vec3 crop(float n) {
		return n < 0.3 ? mix(STRAW, HAY, n / 0.3) : n < 0.52 ? mix(LEAF, HAY, (n - 0.3) * 1.6)
			: n < 0.72 ? mix(EARTH_, STRAW, (n - 0.52) * 2.2) : n < 0.86 ? mix(LEAF, vec3(0.17, 0.212, 0.105), (n - 0.72) * 7.0) : STRAW * 1.1;
	}

	/** Squares of a mile with roads along some of their sides, divided as their owners liked. */
	vec3 fields(vec2 at, float grain, vec2 px, out float bare) {
		const float MILE = 1609.0;
		vec2 square = floor(at / MILE), in_ = at - square * MILE;
		vec2 quarter = floor(in_ / (0.5 * MILE)), q = in_ - quarter * 0.5 * MILE;
		float id = hash(square * 2.0 + quarter + 0.5);
		float kind = hash(square * 2.0 + quarter + 71.7);
		vec2 size = vec2(0.5 * MILE);
		// Halves and quarters, long ways or square.
		if (kind < 0.36) size.y *= 0.5;
		else if (kind < 0.58) size.x *= 0.25;
		else if (kind < 0.76) size *= 0.5;
		vec2 part = floor(q / size), p = q - part * size;
		float n = fract(id * 7.13 + dot(part, vec2(0.387, 0.713)));
		vec3 c = crop(n);
		vec2 edge = min(p, size - p);
		float rim = min(edge.x / max(px.x, 0.3), edge.y / max(px.y, 0.3));
		bool along = size.x > size.y || (size.x == size.y && n > 0.5);
		float row = along ? p.y : p.x, rowPx = along ? px.y : px.x;
		bool circle = kind > 0.88;
		if (circle) {
			// Water comes from an arm that turns around the middle.
			vec2 m = p - 0.5 * size;
			float d = length(m);
			float inside = clamp((0.485 * size.x - d) / max(grain, 0.5) + 0.5, 0.0, 1.0);
			float wedge = step(fract(id * 3.7), fract(atan(m.y, m.x) / 6.2832 + id));
			c = mix(STRAW * 0.92, mix(LEAF, vec3(0.165, 0.205, 0.1), wedge * id), inside);
			row = d;
			rowPx = grain;
		}
		// Lanes of the machines, and rows.
		c *= 1.0 - 0.13 * strip(every(row, 27.0) + 1.0, 0.7, rowPx) - 0.13 * strip(every(row, 27.0) - 1.0, 0.7, rowPx);
		float seen = 1.0 - smoothstep(0.2, 0.55, rowPx / 0.9);
		c *= 1.0 + 0.1 * seen * sin(row * 6.2832 / 0.9);
		// No field is even: some of it is drier.
		float patch_ = noise(at / 170.0 + id * 17.0).x * 0.6 + noise(at / 47.0).x * 0.4;
		c *= mix(1.0, 0.83 + 0.34 * patch_, 1.0 - smoothstep(20.0, 90.0, grain));
		float border = 1.0 - smoothstep(0.5, 1.5, rim * max(grain, 0.3) / max(grain, 2.4));
		c = mix(c, mix(HAY, WOOD, step(0.62, hash(square + part + 9.1)) * 0.8), border * min(5.0 / max(grain, 1.0), 1.0) * (circle ? 0.0 : 0.75));
		// Roads, paler than any field.
		vec2 side = vec2(every(at.x, MILE), every(at.y, MILE));
		vec2 which = floor(at / MILE + 0.5);
		float roadX = strip(side.x, 8.0, max(px.x, 0.2)) * step(0.42, hash(vec2(which.x, 3.7)));
		float roadY = strip(side.y, 8.0, max(px.y, 0.2)) * step(0.36, hash(vec2(11.3, which.y)));
		float road = max(roadX, roadY);
		c = mix(c, vec3(0.54, 0.51, 0.45), 0.85 * road);
		bare = road;

		// Villages where two roads meet.
		vec2 middle = which * MILE;
		float village = hash(which + 41.3);
		vec2 from = at - middle;
		float far = length(from) * (1.0 + 0.5 * noise(at / 260.0).x);
		float there = step(0.93, village) * (1.0 - smoothstep(330.0, 560.0, far + 260.0 * (noise(at / 95.0 + 5.0).x - 0.5)));
		if (there > 0.0) {
			float fine = 1.0 - smoothstep(3.0, 11.0, grain);
			vec2 block = vec2(every(from.x, 112.0), every(from.y, 86.0));
			float street = max(strip(block.x, 9.0, max(px.x, 0.2)), strip(block.y, 9.0, max(px.y, 0.2)));
			vec2 lot = floor(from / vec2(22.4, 28.7)), inLot = fract(from / vec2(22.4, 28.7));
			float h = hash(lot + which * 13.0);
			vec2 roof = smoothstep(0.0, 0.12, inLot - 0.2) * smoothstep(0.0, 0.12, 0.74 - inLot);
			float house = roof.x * roof.y * step(0.24, h);
			vec3 tile = h < 0.5 ? vec3(0.42, 0.33, 0.27) : h < 0.8 ? vec3(0.5, 0.49, 0.47) : vec3(0.68, 0.67, 0.64);
			vec3 garden = mix(HAY * 0.8, WOOD * 1.3, 0.25 + 0.75 * noise(at / 13.0).x);
			vec3 town = mix(mix(garden, tile, house), vec3(0.375, 0.365, 0.335), street);
			c = mix(c, mix(vec3(0.3, 0.29, 0.235), town, fine), there * 0.9);
		}
		return c;
	}

	/** Height in metres of crests and valleys, added up from broad ones to narrow ones, and their slope. */
	float relief(vec2 at, float grain, float size, float tall, out vec2 slope) {
		vec2 d = vec2(0.0);
		slope = vec2(0.0);
		float high = 0.0;
		vec2 q = at + 900.0 * vec2(noise(at / 6100.0).x, noise(at / 5300.0 + 19.0).x);
		mat2 turn = mat2(1.0);
		for (int i = 0; i < OCTAVES; i++) {
			float seen = 1.0 - smoothstep(0.16, 0.5, grain / size);
			if (seen <= 0.0) break;
			vec3 n = noise(turn * q / size + float(i) * 5.17);
			// Sharp crests, wide valleys.
			float s = n.x * 2.0 - 1.0;
			float ridge = 1.0 - abs(s);
			vec2 dn = -2.0 * sign(s) * n.yz * smoothstep(0.0, 0.16, abs(s));
			float gentle = 1.0 / (1.0 + dot(d, d) * 2.6);
			d += dn * seen * 0.5;
			slope += (dn * turn) * (tall / size) * gentle * seen;
			high += mix(0.5, ridge, seen) * tall * gentle;
			size *= 0.455;
			tall *= 0.43;
			turn = mat2(0.8, 0.6, -0.6, 0.8) * turn;
		}
		return high;
	}

	/** Where a place on the land is in the pictures of the mountains. */
	vec2 inPeaks(vec2 at) {
		float far = max(length(at), 1.0);
		vec2 to = at / far * log(1.0 + far / ${f(PEAKS.even)}) / ${f(Math.log(1 + PEAKS.edge / PEAKS.even))};
		return 0.5 + 0.5 * vec2(to.x, -to.y);
	}
	/**
	 * The share of the way to the point vP of the sheet after which a ray meets the mountains: they
	 * stand above the sheet, and without that they would jump when the model takes their place.
	 */
	float meets(vec2 to) {
		float drop = dot(to, to) / (2.0 * EARTH);
		float t = 1.0;
		for (int i = 0; i < 4; i++) {
			float tall = textureLod(uPeaksHeight, inPeaks(uPlaceAt + to * t), i < 2 ? 2.0 : 0.0).r * ${f(PEAKS.tallest)};
			t = mix(1.0 - clamp(tall / max(uAirHeight - t * drop, 1.0), 0.0, 0.7), t, i > 1 ? 0.35 : 0.0);
		}
		return t;
	}

	/** Dry hills: pale slopes towards the sun of the south, woods in the folds and on the north sides. */
	vec3 hills(vec2 at, float grain, out vec2 slope, out float high) {
		high = relief(at, grain, 10500.0, 1150.0, slope);
		float rough = noise(at / 240.0).x * 0.5 + noise(at / 78.0 + 3.0).x * 0.5;
		rough = mix(0.5, rough, 1.0 - smoothstep(30.0, 140.0, grain));
		float broad = noise(at / 15500.0 + 31.0).x;
		float shade = -slope.y * 1.6 + (0.5 - high / 2000.0) * 0.5 + (rough - 0.5) * 1.5 + (broad - 0.5) * 1.6;
		float wood = smoothstep(0.0, 0.62, shade);
		vec3 grass = mix(STRAW, HAY, noise(at / 3400.0).x * 0.8);
		grass = mix(grass, STONE, smoothstep(0.4, 0.9, length(slope)) * 0.6);
		// Single trees, where one can see them.
		float dots = 1.0 - smoothstep(3.0, 9.0, grain);
		if (dots > 0.0) {
			vec2 cell = floor(at / 17.0), in_ = at - (cell + 0.25 + 0.5 * vec2(hash(cell), hash(cell + 5.0))) * 17.0;
			float tree = step(0.8 - 0.5 * wood, hash(cell + 2.0)) * (1.0 - smoothstep(3.2, 3.2 + max(grain, 0.6), length(in_)));
			wood = mix(wood, max(tree, wood * 0.35), dots);
		}
		return mix(grass, WOOD * 1.45, wood * 0.74) * (0.9 + 0.2 * rough);
	}
`;

const fragment = /* glsl */ `
	varying vec2 vP;
	varying vec3 vRel;
	uniform vec3 uEast, uUp, uSouth;
	uniform vec2 uShadow, uGrid, uSites[SITES];
	uniform sampler2D uSmall, uCoast, uPeaks, uPeaksHeight;
	uniform vec4 uCoastBox;                          // west, south, east and north end in radians
	uniform float uCloudReach, uLand, uSnow, uGlare, uHasCoast, uHigh, uAlone, uWild;
	${HAZE}
	${LAND_AIR}
	${EVENLY}
	${COVER}
	${GROUND}

	void main() {
		float d = length(vRel);
		vec3 toEye = -vRel / d;
		vec2 dx = dFdx(vP), dy = dFdy(vP);
		// Of a pixel that covers a long stretch towards the horizon the longer side counts.
		vec2 px = max(abs(dx) + abs(dy), 1e-3);
		float grain = max(length(dx), length(dy));
		vec3 world = uEast * vRel.x + uUp * vRel.y + uSouth * vRel.z;
		vec3 sun = vec3(dot(uAirSun, uEast), dot(uAirSun, uUp), dot(uAirSun, uSouth));
		vec2 at = uPlaceAt + vP;
		vec3 c = vec3(0.0);
		float alpha = 0.0;

		if (uLand > 0.001 && uAirNatural > 0.001) {
			float lit = 1.0 - 0.8 * cloudsAbove(vP - uShadow * 1050.0, 0.5);
			float dry = 1.0;
			vec3 ground = vec3(0.0);
			vec2 slope = vec2(0.0);
			if (uSnow < 0.999) {
				float plain = plainAt(at), bare, high;
				// A field is there as a whole or not at all.
				vec2 cell = (floor((at - uGrid) / 804.5) + 0.5) * 804.5 + uGrid;
				float farmed = smoothstep(0.0, 0.02, plainAt(cell) - 0.62);
				float level = smoothstep(0.5, 0.66, plain);
				vec3 wild = hills(at, grain, slope, high);
				slope *= 1.0 - level;
				ground = mix(wild, mix(STRAW, HAY, 0.35) * 0.95, level * 0.75);
				if (farmed > 0.0) {
					vec3 tilled = fields(at - uGrid, grain, px, bare);
					// From high up single fields go over into the colour of the plain.
					tilled = mix(tilled, vec3(0.325, 0.31, 0.185), 0.55 * smoothstep(25.0, 160.0, grain));
					ground = mix(ground, tilled, farmed);
				}
				// Blades and clods, for a camera that stands on it.
				float near = 1.0 - smoothstep(0.05, 0.6, grain);
				if (near > 0.0) {
					float clods = texture(uSmall, at / 3.7).b * 0.5 + texture(uSmall, at.yx / 11.3).b * 0.5;
					ground *= 1.0 + near * (clods - 0.5) * 0.9;
				}
				if (uHasCoast > 0.5) {
					float arc = length(vP) / EARTH;
					vec2 way = length(vP) > 0.0 ? normalize(vP) : vec2(0.0);
					vec3 dir = uUp * cos(arc) + (uEast * way.x + uSouth * way.y) * sin(arc);
					vec2 ll = vec2(atan(-dir.z, dir.x), asin(clamp(dir.y, -1.0, 1.0)));
					vec2 uv = clamp((ll - uCoastBox.xy) / (uCoastBox.zw - uCoastBox.xy), 0.0, 1.0);
					// The map knows the coast to a kilometre; what is finer is ours.
					float off = texture(uCoast, uv).r - 0.5;
					off += (noise(at / 1900.0).x - 0.5) * 0.012 + (noise(at / 520.0).x - 0.5) * 0.005;
					float soft = max(fwidth(off), 1e-5);
					dry = clamp(off / soft + 0.5, 0.0, 1.0);
					float beach = 1.0 - smoothstep(0.0, 0.0022 + soft, off);
					ground = mix(ground, vec3(0.62, 0.56, 0.45), 0.8 * beach);
				}
			}
			float noon = max(sun.y, 0.0);
			vec3 tilted = normalize(vec3(-slope.x, 1.0, -slope.y));
			vec3 light = uSunLight * lit * max(dot(tilted, sun), 0.0) + uSkyLight * 0.85 * (0.75 + 0.25 * lit);
			vec3 land = ground * light;
			vec3 from = world;
			if (uSnow > 0.001) {
				vec3 snow = ${SNOW_LIGHT('lit * noon')};
				// Where the wind has laid it and where it has packed it: hardly seen, or it would be a sea.
				vec2 wind = at * mat2(0.94, 0.34, -0.34, 0.94);
				float drift = noise(wind / vec2(2600.0, 640.0)).x - 0.5;
				// The model in the middle has its own; far from it there are broad waves as well.
				float away = smoothstep(6000.0, 16000.0, length(at));
				drift += away * 1.5 * (noise(wind / vec2(21000.0, 5200.0)).x + noise(wind / vec2(8300.0, 2300.0) + 4.0).x - 1.0);
				snow *= 1.0 + 0.035 * drift;
				if (uWild > 0.001) {
					// At a low angle a flat picture of mountains would be floes on a sea: there it has only its tone.
					float low = 1.0 - smoothstep(0.08, 0.26, dot(toEye, vec3(0.0, 1.0, 0.0)));
					float t = mix(meets(vP), 1.0, low);
					from *= mix(1.0, t, uWild);
					// Its light is that on level ground; what the slopes make of it is in the picture.
					vec3 rock = texture(uPeaks, inPeaks(uPlaceAt + vP * t), 7.0 * low).rgb;
					snow = mix(snow, rock * (uSunLight * lit * noon + uSkyLight) * uGlare, uWild);
				}
				#ifdef TONE_MAPPING
					// As the models do that stand on it.
					snow = toneMapping(snow);
				#endif
				land = mix(land, snow, uSnow);
			}
			vec3 left, air = uWild > 0.5 ? airTo(from, left) : landAir(world, 1.0 - uSnow, left);
			c = land * left + air;
			// Without the sea below, it hides as much of the map as both did together.
			alpha = dry * uLand * uAirNatural * (1.0 + uAlone * (1.0 - uAirNatural));
		}

		// Clouds that are too far away to be drawn one by one, also over the map below.
		float above = uAirHeight;
		if (above > 2400.0 && uClouds > 0.0) {
			float drop = above - 1100.0;
			float bend = dot(vP, vP) / (2.0 * EARTH);
			float t = min(2.0 * drop / (-vRel.y + sqrt(max(vRel.y * vRel.y - 4.0 * bend * drop, 0.0))), 1.0);
			float near = d * t;
			float here = 0.0;
			if (near > uCloudReach * ${f(FADE_FROM)}) {
				here = cloudsAbove(vP * t, 0.0);
				here = 1.0 - pow(1.0 - here, 1.0 + 0.55 * min(length(vP) / max(-vRel.y, 1.0), 7.0));
				here *= smoothstep(${f(FADE_FROM)} * uCloudReach, uCloudReach, near) * 0.94;
			}
			if (here > 0.001) {
				vec3 left, light = airTo(world * t, left);
				vec3 cloud = (uSunLight * 0.58 + uSkyLight * 0.42) * left + light;
				// Over the map they are as light as its paper.
				cloud = mix(vec3(0.93, 0.935, 0.93), cloud, uAirNatural);
				// Over the open sea in full nature actors/sea.ts has drawn them already.
				float map = (1.0 - uAirNatural) * uHigh;
				float own = max(alpha, map) * here;
				float all = alpha + own * (1.0 - alpha);
				c = mix(c, cloud, all > 0.0 ? max(here * step(0.001, alpha), own * (1.0 - alpha) / all) : 0.0);
				alpha = all;
			}
		}
		if (alpha < 0.002) discard;
		gl_FragColor = vec4(c, alpha);
		#include <colorspace_fragment>
		gl_FragColor.rgb = evenly(gl_FragColor.rgb);
	}
`;

const tierOf = (spec: TierSpec): Tier =>
	spec.triangles > 500_000 ? 'high' : spec.triangles > 200_000 ? 'medium' : 'low';

export class RemoteLand {
	readonly #sheet: Mesh<BufferGeometry, ShaderMaterial>;
	readonly #uniforms;
	readonly #nadir = makeNadir();
	readonly #none: Texture;
	/** The colour of the mountains until their pictures are here. */
	readonly #plain: Texture;
	#spec: TierSpec;
	#place = '';
	#disposed = false;

	constructor(
		scene: Scene,
		spec: TierSpec,
		readonly air: AirUniforms,
		maps: Pick<NatureMaps, 'sea' | 'cover'>,
		onLoad: () => void = () => {}
	) {
		this.#spec = spec;
		const tier = tierOf(spec);
		const box = COAST_TILE;
		this.#none = flatGray(255);
		this.#plain = flatGray(70);
		this.#uniforms = {
			...air,
			...coverUniforms(),
			uEast: { value: this.#nadir.east },
			uUp: { value: this.#nadir.up },
			uSouth: { value: this.#nadir.south },
			uSmall: { value: maps.sea },
			uShadow: { value: new Vector2() },
			/** Where the squares of the fields begin. */
			uGrid: { value: new Vector2() },
			uSites: { value: ON_LAND.map(() => new Vector2(1e9, 1e9)) },
			uCoast: { value: this.#none },
			uCoastBox: {
				value: new Vector4(box.west, box.south, box.west + box.span, box.south + box.span).multiplyScalar(DEG)
			},
			uHasCoast: { value: 0 },
			uPeaks: { value: this.#plain },
			uPeaksHeight: { value: this.#plain },
			uCloudReach: { value: reachOf(spec).far },
			uLand: { value: 0 },
			uSnow: { value: 0 },
			uGlare: { value: 1 },
			/** Of the snow: 0 a level plain, 1 on high mountains. */
			uWild: { value: 0 },
			/** How much of the clouds is seen over the map. */
			uHigh: { value: 0 },
			/** 1 while no sea is drawn below. */
			uAlone: { value: 0 },
			uFrom: { value: 1 },
			uTo: { value: 1 },
			uTurn: { value: 0 },
			uSpread: { value: Math.PI }
		};
		this.#uniforms.uCover.value = maps.cover;
		this.#sheet = new Mesh(
			sheetGeometry(GRIDS[tier]),
			new ShaderMaterial({
				transparent: true,
				depthWrite: false,
				defines: { OCTAVES: OCTAVES[tier], SITES: ON_LAND.length },
				uniforms: this.#uniforms,
				vertexShader: VERTEX,
				fragmentShader: fragment
			})
		);
		this.#sheet.frustumCulled = false;
		this.#sheet.visible = false;
		// After the sea and the wake on it, before the clouds and everything that stands.
		this.#sheet.renderOrder = -28;
		scene.add(this.#sheet);
		void loadMap(box.name, spec.maxTexture, { anisotropy: 4 })
			.then((map) => {
				if (this.#disposed) return map.dispose();
				this.#uniforms.uCoast.value = map;
				this.#coast = true;
				onLoad();
			})
			// Without it the land has no end, which the few seconds over the coast can bear.
			.catch(() => {});
	}
	#coast = false;

	/** Fetches the pictures of the mountains. Resolves without them too: the model can do without. */
	async loadPeaks(): Promise<void> {
		const { maxTexture } = this.#spec;
		try {
			const [colour, height] = await Promise.all([
				loadMap('peaks', maxTexture, { color: true, anisotropy: maxTexture > 1024 ? 8 : 4 }),
				loadMap('peaks-height', maxTexture)
			]);
			if (this.#disposed) return [colour, height].forEach((map) => map.dispose());
			this.#uniforms.uPeaks.value = colour;
			this.#uniforms.uPeaksHeight.value = height;
		} catch {
			// From above the mountains then have one tone; the model is whole without these pictures.
		}
	}

	set spec(spec: TierSpec) {
		this.#spec = spec;
	}

	update(view: View, state: Surroundings, time: number): void {
		const u = this.#uniforms;
		const height = this.air.uAirHeight.value;
		const natural = this.air.uAirNatural.value;
		const over = (u.uHigh.value = state.natural * (1 - smoothstep(...CLOUDS_UP_TO, height)));
		const land = natural > 0.002 && state.land > 0.001;
		const clouds = state.clouds > 0.001 && over > 0.002 && natural < 0.998 && height > 2400;
		this.#sheet.visible = false;
		if (!land && !clouds) return;
		const nadir = nadirOf(view, state, this.#nadir);
		const sight = sightOf(view, nadir, height);
		if (!sight) return;
		this.#sheet.visible = true;
		u.uFrom.value = Math.min(sight.from, sight.to * 0.9);
		u.uTo.value = sight.to * 1.002;
		u.uTurn.value = sight.turn;
		u.uSpread.value = sight.spread;
		setCover(u, nadir, state, time);
		shadowOffset(state, u.uShadow.value);
		u.uCloudReach.value = reachOf(this.#spec).far;
		u.uLand.value = state.land;
		u.uSnow.value = state.snow;
		u.uGlare.value = glareOf(this.air);
		u.uWild.value = mountainous(state);
		const key = `${state.lat},${state.lon}`;
		if (key !== this.#place) {
			this.#place = key;
			this.#sites(state);
		}
		u.uHasCoast.value = this.#ends(state) ? 1 : 0;
		u.uAlone.value = this.sea(view, state).land < 0.999 ? 0 : 1;
	}

	#ends(state: Surroundings): boolean {
		return this.#coast && withinTile(state);
	}

	/**
	 * What actors/sea.ts has to draw below: the open sea where the land has a coast that can be in
	 * sight. Where everything is land it is told so, and draws nothing.
	 */
	sea(view: View, state: Surroundings): Surroundings {
		if (state.land < 0.001 || !this.#ends(state)) return state;
		const height = Math.max(1, view.altitude);
		const lon = Math.atan2(-view.position.z, view.position.x) / DEG;
		const lat = Math.asin(view.position.y / view.position.length());
		const away = (lon - COAST_EAST) * DEG * Math.cos(lat) * EARTH_RADIUS;
		const inland = away > Math.sqrt(height * (2 * EARTH_RADIUS + height));
		const below = Object.assign(this.#below, state);
		below.land = inland ? state.land : 0;
		below.waves = Math.max(1.5, state.waves);
		return below;
	}
	readonly #below: Surroundings = { ...CALM_AIR };

	/** Where things stand on the land, in metres from the place as shaders/cover.ts counts them. */
	#sites(state: Surroundings): void {
		const { east, north } = placeOf(state);
		ON_LAND.forEach(({ lat, lon }, i) => {
			const up = geoToUnit(lat, lon);
			const [e, n] = [up.dot(east), up.dot(north)];
			const far = Math.hypot(e, n);
			const stretch = far > 1e-9 ? Math.asin(Math.min(1, far)) / far : 1;
			this.#uniforms.uSites.value[i]!.set(e * stretch * EARTH_RADIUS, -n * stretch * EARTH_RADIUS);
		});
		// What stands nearest stands in a field, and not on a road.
		const { uSites, uGrid } = this.#uniforms;
		const near = uSites.value.reduce((a, b) => (b.lengthSq() < a.lengthSq() ? b : a));
		uGrid.value.copy(near).sub(IN_FIELD);
	}

	dispose(): void {
		this.#disposed = true;
		this.#sheet.removeFromParent();
		this.#sheet.geometry.dispose();
		this.#sheet.material.dispose();
		const { uCoast, uPeaks, uPeaksHeight } = this.#uniforms;
		for (const { value } of [uCoast, uPeaks, uPeaksHeight]) value.dispose();
		this.#none.dispose();
		this.#plain.dispose();
	}
}

/** Whether the land of these surroundings ends at the coast of the one tile that is loaded. */
export const withinTile = ({ lat, lon, snow }: Pick<Surroundings, 'lat' | 'lon' | 'snow'>): boolean =>
	snow < 0.5 &&
	lat > COAST_TILE.south &&
	lat < COAST_TILE.south + COAST_TILE.span &&
	lon > COAST_TILE.west &&
	lon < COAST_TILE.west + COAST_TILE.span;
