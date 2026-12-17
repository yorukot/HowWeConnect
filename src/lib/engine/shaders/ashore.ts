/**
 * The place where three grounds meet: the land of the package `coast`, the station with its beach of
 * the package `landing`, and the sea floor of `actors/seabed.ts`.
 *
 * All of them ask the same two questions here, in metres of the coast (x east, z south of its origin):
 * whose ground it is, and how much of a place the air has taken. So exactly one of them draws a pixel,
 * also where one goes over into the other, and the haze does not change at the seams.
 */
import { Vector4 } from 'three';
import { SEAWARD, SHORE, WATERLINE } from '../../ocean/way';
import { DEG } from '../../world/math';
import { DISSOLVE } from '../actors/cutaway';

/** The sand of the land ends and that of the sea floor begins between these distances from the water, in metres. */
export const BEACH = [-25, -13] as const;
/** Metres to the right of the cable between which the land of `actors/coast.ts` ends and the one of `actors/seabed.ts` goes on. */
export const SOUTH = [360, 560] as const;

export const ashoreUniforms = () => ({
	/** How much of the land is there; metres after which half of a color is paper, and how much haze there is. */
	uAshore: { value: new Vector4(0, 1e6, 0, 0) }
});
export type AshoreUniforms = ReturnType<typeof ashoreUniforms>;

/**
 * - `vec2 onAxis(vec2 p)`: metres towards the sea and to the right of the line of the cable.
 * - `float landShare(vec2 p)`: how much of the land is there at a place, against the sea floor.
 * - `float airAt(float s)`: share of a color that is paper after s metres of air.
 * - `bool notLand(vec2 p)`: this pixel belongs to the sea floor.
 */
export const ASHORE = /* glsl */ `
${DISSOLVE}
uniform vec4 uAshore;
vec2 onAxis(vec2 p) {
	vec2 d = p - vec2(${WATERLINE.east.toFixed(2)}, ${WATERLINE.south.toFixed(2)});
	return vec2(d.x * ${Math.sin(SEAWARD * DEG).toFixed(7)} - d.y * ${Math.cos(SEAWARD * DEG).toFixed(7)},
		d.x * ${Math.cos(SEAWARD * DEG).toFixed(7)} + d.y * ${Math.sin(SEAWARD * DEG).toFixed(7)});
}
float landShare(vec2 p) {
	vec2 a = onAxis(p);
	float fade = 1.0 - smoothstep(${SHORE.from.toFixed(1)}, ${SHORE.to.toFixed(1)}, a.x);
	return uAshore.x * (1.0 - smoothstep(${BEACH[0].toFixed(1)}, ${BEACH[1].toFixed(1)}, a.x + ${SHORE.turn.toFixed(3)} * a.y * fade));
}
bool notLand(vec2 p) { return dissolved(landShare(p)); }
float airAt(float s) { return uAshore.z * 0.95 * (1.0 - exp(-0.693 * pow(s / uAshore.y, 1.25))); }
`;
