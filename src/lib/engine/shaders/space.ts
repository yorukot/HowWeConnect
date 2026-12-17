/**
 * The Earth in dark space: where the Sun stands, the way from paper to night, the light on the globe.
 *
 * `night` goes from 0, the warm paper of the other parts, to 1. All colours on the way are mixed in
 * steps that look equal (cube roots of light), so paper grows dark like an evening. The sky passes the
 * grey on which dark and light words can be read equally well at 0.5, where the interface changes its ink.
 *
 * What is true in the picture: the place of the Sun, so day, night and the shadow of the Earth, to a
 * hundredth of a degree. What is not: the brightness of the dark side, which in a photograph of the day side is black, and the colours of land and sea, which are
 * those of the map and not of a photograph. `fill` goes further: see `Daylight`.
 */
import { Color, Vector3 } from 'three';
import { siderealAngle } from '../../space/frames';
import { DEG, lerp, saturate } from '../../world/math';

/** What lights the Earth, the Moon and the satellites. One object for all of them. */
export interface Daylight {
	/** 0 paper in the light of a studio, 1 dark space and the Sun. */
	night: number;
	/**
	 * A second light from the upper left of the viewer, 0 to 1. It has no counterpart in nature. It is
	 * there so that a place can be shown while the Sun is on the other side: 0.5 is enough to read the
	 * map, 1 is the most. Day stays brighter than night, so the terminator can still be seen.
	 */
	fill: number;
	/** Unit vector from the Earth to the Sun, in the axes of the engine. */
	readonly sun: Vector3;
}

export const PAPER_LIGHT: Daylight = { night: 0, fill: 0, sun: new Vector3(1, 0, 0) };

/** Colours in dark space. The paper ones are in `palette.ts`; the interface has its own in CSS. */
export const NIGHT = {
	/** Near-black with a trace of blue. */
	space: '#080b10',
	/** Words, lines and satellites. */
	ink: '#f1f0ea',
	/** The signal: the blue of the paper (#2454E6) with more light in it. */
	data: '#86a2ff',
	land: '#8b826c',
	high: '#a59b85',
	ice: '#c6cdd0',
	shallow: '#223f58',
	deep: '#152b41',
	coast: '#98a09a',
	grid: '#68808f',
	air: '#7fabd2'
} as const;

// ── The Sun ─────────────────────────────────────────────────────────────────

/**
 * Direction to the Sun for Unix seconds. The formula of the Astronomical Almanac for low precision:
 * 0.01° from 1950 to 2050. tests/unit/space-sky.test.ts compares it with Horizons of JPL.
 */
export function sunDirection(unix: number, out: Vector3): Vector3 {
	const days = unix / 86_400 + 2_440_587.5 - 2_451_545;
	const anomaly = (357.528 + 0.985_600_3 * days) * DEG;
	const longitude =
		(280.46 + 0.985_647_4 * days + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * DEG;
	const tilt = (23.439 - 4e-7 * days) * DEG;
	const [x, y, z] = [
		Math.cos(longitude),
		Math.cos(tilt) * Math.sin(longitude),
		Math.sin(tilt) * Math.sin(longitude)
	];
	// From the axes of the stars into those that turn with the Earth, y to the north.
	const turn = siderealAngle(unix);
	const [c, s] = [Math.cos(turn), Math.sin(turn)];
	return out.set(x * c + y * s, z, x * s - y * c);
}

// ── From paper to night ─────────────────────────────────────────────────────

const mixLight = (a: number, b: number, t: number) => lerp(Math.cbrt(a), Math.cbrt(b), t) ** 3;

/** Between two colours in steps that look equal. At 0 and 1 the colours themselves, bit for bit. */
export function dusk(a: Color, b: Color, t: number, out: Color): Color {
	if (t <= 0) return out.copy(a);
	if (t >= 1) return out.copy(b);
	return out.setRGB(mixLight(a.r, b.r, t), mixLight(a.g, b.g, t), mixLight(a.b, b.b, t));
}

/** The sky on its way into night: paper, the pale grey after sunset, slate, ink. */
const EVENING = ['#f6f5f1', '#c2c7c8', '#6b7780', '#25303a', NIGHT.space].map((c) => new Color(c));

export function skyColor(night: number, out: Color): Color {
	const x = saturate(night) * (EVENING.length - 1);
	const i = Math.min(EVENING.length - 2, Math.floor(x));
	return dusk(EVENING[i]!, EVENING[i + 1]!, x - i, out);
}

/**
 * Ink on paper and near-white in the dark: between them lies a tone that cannot be seen. So points and
 * lines do not change their colour, they go out at dusk and come back light, as stars do.
 */
export const inkAt = (night: number): { light: boolean; strength: number } => {
	const x = saturate(Math.abs(night - 0.5) / 0.16);
	return { light: night > 0.5, strength: x * x * (3 - 2 * x) };
};

/** A number from 0 to 1 that belongs to a point of a cloud and never changes. */
export const OWN = /* glsl */ `
float own(int i) {
	uint h = uint(i + 1) * 0x9e3779b1u;
	h = (h ^ (h >> 15)) * 0x85ebca6bu;
	return float((h ^ (h >> 13)) >> 8) / 16777216.0;
}`;

/** Light on the globe in space. After `SURFACE_PARS` and `GLOBE_LIGHT`. */
export const SPACE_LIGHT = /* glsl */ `
uniform float uNight, uFill;
uniform vec3 uSun, uLine, uAir;
/** Lambert's law, evened out where the Sun rises and sets, because the air carries light beyond it. */
float daylight(float height) {
	return 0.5 * (height + sqrt(height * height + 0.0196));
}
/** \`color\` is that of the map without light, \`land\` 0 on the sea, \`ll\` longitude and latitude. */
vec3 lightSpace(vec3 color, float land, vec3 n, vec3 v, vec2 ll) {
	float height = dot(n, uSun);
	float day = daylight(height);
	float fill = uFill * smoothstep(-0.35, 1.0, dot(n, uLight));
	vec3 light = vec3(1.04, 1.0, 0.95) * day + vec3(0.84, 0.95, 1.08) * (0.055 + 0.42 * fill);
	// No darker than the sky behind it, or the dark side would look like a hole.
	vec3 c = color * light + vec3(0.0024, 0.0033, 0.0052) * (1.0 - smoothstep(0.0, 0.5, day));

	// The sea: a wide, quiet sheen around the place where a mirror would show the Sun.
	float facing = clamp(dot(n, v), 0.0, 1.0);
	float h = clamp(dot(n, normalize(uSun + v)), 1e-3, 1.0);
	float slope = (1.0 - h * h) / (h * h);
	float sheen = 0.034 / ((1.0 + slope / 0.05) * (1.0 + slope / 0.12));
	c += vec3(0.86, 0.97, 1.0) * sheen * (1.0 - land) * smoothstep(0.0, 0.3, height);

	// Air in front of the ground: hardly any from above, much along the edge of the disc.
	float veil = 1.0 - exp(-0.042 / (facing + 0.075));
	float lit = smoothstep(-0.16, 0.45, height) + 0.22 * fill;
	c = mix(c, uAir * lit * 0.62, veil * (0.35 + 0.65 * min(lit, 1.0)));

	// Coast and graticule are the drawing, not the ground: on the dark side they keep a light of their own.
	float nearPole = smoothstep(84.0, 78.0, abs(degrees(ll.y)));
	float net = max(lineAt(degrees(ll.x), 15.0, 0.7) * nearPole, lineAt(degrees(ll.y), 15.0, 0.7));
	float coast = 4.0 * land * (1.0 - land);
	float dark = (1.0 - smoothstep(0.0, 0.2, day + 0.4 * fill)) * pow(uNight, 4.0);
	return c + uLine * dark * max(coast * 0.075, net * uGraticule * 0.07) * smoothstep(0.12, 0.5, facing);
}
/** Steps that look equal, as \`dusk\` in TypeScript. */
vec3 toNight(vec3 paper, vec3 night) {
	vec3 c = mix(pow(max(paper, 0.0), vec3(1.0 / 3.0)), pow(max(night, 0.0), vec3(1.0 / 3.0)), uNight);
	return c * c * c;
}
`;

/** Share of sunlight on a point in radii of the Earth: 0 in the shadow, which is drawn as a cylinder. */
export const IN_SUN = /* glsl */ `
float inSun(vec3 p, vec3 sun) {
	float along = dot(p, sun);
	return along > 0.0 ? 1.0 : smoothstep(0.99, 1.012, length(p - sun * along));
}
`;
