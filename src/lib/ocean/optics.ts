/**
 * What water does to light, as the sea of "Beneath the ocean" shows it. The shaders in
 * `src/lib/engine/shaders/water.ts` are the same formulas, and a test holds both together.
 *
 * Measured: the loss per metre of red, green and blue in clear ocean water, from published
 * spectra (scripts/data/build_ocean_optics.py). Red goes first, then green, then blue, and the
 * last daylight is gone near 1,000 m.
 *
 * Chosen by us, so that a picture can be read:
 * - the eye gets used to the dark: what is shown is not the light itself but the light to the
 *   power of `EYE_LIGHT`, and the colours move apart with `EYE_COLOR` of their true rate;
 * - the water is drawn clearer than it is when the camera is far from its subject (`clarity`).
 *
 * Positions are in the frame of the way (`way.ts`): x along, y up with the still surface at 0.
 */
import optics from '../data/ocean-optics.json';
import { clamp, lerp, smoothstep } from '../world/math';

export type Rgb = readonly [number, number, number];

/** Loss per metre of depth for daylight, and per metre of the line of sight. Published data. */
export const DAYLIGHT_LOSS = optics.daylight as unknown as Rgb;
export const PATH_LOSS = optics.path as unknown as Rgb;

/** At 1,000 m this leaves less than a thousandth of the light on the screen. */
export const EYE_LIGHT = 0.33;
export const EYE_COLOR = 0.5;
/** The same for colours along the line of sight, so that lit mud does not turn to turquoise from afar. */
export const EYE_SIGHT = 0.26;

/** Loss of the daylight per metre as it is shown. */
export const SHOWN_LOSS: Rgb = (() => {
	const [r, g, b] = DAYLIGHT_LOSS;
	const shown = (k: number) => b * EYE_LIGHT + (k - b) * EYE_COLOR;
	return [shown(r), shown(g), b * EYE_LIGHT];
})();

/** Loss along the line of sight per metre as it is shown, before `clarityAt`. */
export const SIGHT_LOSS: Rgb = (() => {
	const [r, g, b] = PATH_LOSS;
	return [b + (r - b) * EYE_SIGHT, b + (g - b) * EYE_SIGHT, b];
})();

/**
 * Below some 60 m only blue is left, which a screen can show only as a violet that no camera
 * records. These shares of red and green stay with the blue instead.
 */
export const RED_LEFT = 0.17;
export const GREEN_LEFT = 0.26;
/** The same for the light that the water itself sends to the eye: deep water is navy, not violet. */
export const VEIL_LEFT: Rgb = [0.3, 0.5, 0];

/** Colour of endless water just below the surface, looking level. */
export const WATER_COLOR: Rgb = [0.035, 0.17, 0.33];

/**
 * In deep water far more light comes down than up. As shown, the water straight overhead is brighter
 * than level water by the exponential of this, and the water below darker by as much.
 */
export const FROM_ABOVE = 0.8;

/**
 * Water that nothing lights is not quite black on the screen, so that the dark can be told from a picture
 * that has failed: this much is added where one looks through many metres of it.
 */
export const DARKEST: Rgb = [0.0007, 0.002, 0.0034];

/** Daylight in the water as it is shown, 1 at the surface. @param depth in metres, below 0 in the air */
export function daylightAt(depth: number): [number, number, number] {
	const d = Math.max(0, depth);
	const [r, g, b] = SHOWN_LOSS;
	const blue = Math.exp(-b * d);
	const red = (1 - RED_LEFT) * Math.exp(-r * d) + RED_LEFT * blue;
	return [red, (1 - GREEN_LEFT) * Math.exp(-g * d) + GREEN_LEFT * blue, blue];
}

/** How much of the surface light there is at a depth in truth, blue light at 475 nm. Not what is shown. */
export const daylightShare = (depth: number): number => Math.exp(-DAYLIGHT_LOSS[2] * Math.max(0, depth));

/**
 * How many times clearer than in nature the water is drawn, for a subject at a distance: up to a
 * few metres nothing is changed much, and from afar a slope can still be made out.
 */
export const clarityAt = (distance: number): number => 2.6 + Math.max(0, distance) / 7;

/**
 * The part of a line of sight that lies under water, as two distances from the eye.
 * @param cut the sea is taken away where z is larger than this (the opened coast)
 */
export function wetPart(
	eye: readonly [number, number, number],
	point: readonly [number, number, number],
	cut = Infinity
): [number, number] {
	const length = Math.hypot(point[0] - eye[0], point[1] - eye[1], point[2] - eye[2]);
	let from = 0;
	let to = 1;
	const halfSpace = (a: number, b: number) => {
		// Wet where a + t (b - a) < 0.
		if (a >= 0 && b >= 0) to = -1;
		else if (a > 0) from = Math.max(from, a / (a - b));
		else if (b > 0) to = Math.min(to, a / (a - b));
	};
	halfSpace(eye[1], point[1]);
	if (Number.isFinite(cut)) halfSpace(eye[2] - cut, point[2] - cut);
	return to <= from ? [0, 0] : [from * length, to * length];
}

/** (1 - exp(-x s)) / x, also where x is close to 0 or below it. */
const gathered = (x: number, s: number) => {
	const u = x * s;
	return s * (Math.abs(u) < 1e-3 ? 1 - u / 2 : (1 - Math.exp(-clamp(u, -40, 60))) / u);
};

/**
 * A colour seen through water: what is left of it, and the light that the water between sends
 * towards the eye. The colour itself must already be lit by what light there is at its depth.
 * @param depth of the near end of the path; @param down its change of depth per metre; @param s its length
 */
export function throughWater(
	color: Rgb,
	depth: number,
	down: number,
	s: number,
	clarity: number
): [number, number, number] {
	const [r, g, b] = SIGHT_LOSS.map((c) => c / clarity) as [number, number, number];
	const [kr, kg, kb] = SHOWN_LOSS;
	const turn = Math.exp(-FROM_ABOVE * down);
	const light = (k: number, c: number) =>
		turn * Math.exp(-k * Math.max(0, depth)) * c * gathered(c + k * down, s);
	const [red, green] = VEIL_LEFT;
	return [
		DARKEST[0] * (1 - Math.exp(-r * s)) +
			color[0] * Math.exp(-r * s) +
			WATER_COLOR[0] * ((1 - red) * light(kr, r) + red * light(kb, r)),
		DARKEST[1] * (1 - Math.exp(-g * s)) +
			color[1] * Math.exp(-g * s) +
			WATER_COLOR[1] * ((1 - green) * light(kg, g) + green * light(kb, g)),
		DARKEST[2] * (1 - Math.exp(-b * s)) + color[2] * Math.exp(-b * s) + WATER_COLOR[2] * light(kb, b)
	];
}

/**
 * How much of the map the paper of the sea covers, by the distance of the camera from its subject: the
 * map has nothing to show from nearer than some tens of kilometres, and is all there above 200.
 */
export const coversMap = (distance: number): number =>
	1 - smoothstep(Math.log(5e4), Math.log(2e5), Math.log(distance));

/**
 * How dark the picture is behind a text: 0 paper, 1 the deep sea. For `shade` in the state.
 * @param depth of the camera in metres, below 0 in the air
 */
export const shadeAt = (depth: number, paper = 0): number =>
	lerp(0, 0.72, smoothstep(-0.2, 1.5, depth)) * (1 - paper) +
	0.28 * (1 - paper) * (1 - Math.exp(-SHOWN_LOSS[2] * 2 * Math.max(0, depth)));
