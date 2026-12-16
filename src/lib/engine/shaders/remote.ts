/**
 * How the things of "Beyond the reach of cables" are lit and how they step back.
 *
 * They stand in two kinds of light: outside under the sky that shaders/haze.ts draws, and, where
 * something is looked at from close by or has no sky around it, in a studio. Both are a few soft
 * gradients worked out per pixel, so that one can go over into the other with a number, and white
 * paint keeps its shape in both: nothing in them is brighter than the paper by much.
 *
 * Every thing in a batch has two numbers of its own, packed into its colour: how much of it has
 * not dissolved, and how far it has faded into the paper.
 */
import {
	BackSide,
	Color,
	DoubleSide,
	MeshDepthMaterial,
	type MeshStandardMaterial,
	RGBADepthPacking,
	type Texture,
	Vector3,
	type Vector4
} from 'three';
import { color } from '../palette';
import { type AirUniforms, wearAir } from './haze';

export const lookUniforms = () => ({
	uPaper: { value: color('paper') },
	/** 0 under the sky, 1 in the studio. */
	uStudio: { value: 1 },
	/** Where the light of the studio comes from, in the axes of the scene. */
	uKey: { value: new Vector3(0, 1, 0) },
	/** The sky from above to below. */
	uZenith: { value: new Color() },
	uHorizon: { value: new Color() },
	uBelow: { value: new Color() },
	/** Metres by which the tips of the wings stand above their place. */
	uFlex: { value: 0 },
	/** Metres in one unit of the scene. */
	uUnit: { value: 1 }
});
export type LookUniforms = ReturnType<typeof lookUniforms>;

/** Steps in which the haze of a thing is kept. */
const HAZE_STEPS = 255;
/**
 * The colour of an instance: a tint, how solid it is and how much it has faded.
 * @param solid share that is left; negative for the share that `solid` of another version leaves out
 */
export const packLook = (
	tint: readonly [number, number, number],
	solid: number,
	haze: number,
	out: Vector4
): Vector4 => out.set(Math.min(tint[0], 1) + 2 * Math.round(haze * HAZE_STEPS), tint[1], tint[2], solid);

/**
 * Leaves out pixels, evenly spread. Below 0 exactly those remain that the same number above 0
 * leaves out: two versions of a thing then take turns without a gap and without overlap.
 */
const LEFT_OUT = /* glsl */ `
bool leftOut(float solid) {
	float n = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
	return solid >= 0.0 ? (solid < 0.999 && n >= solid) : n < 1.0 + solid;
}
`;

/** Light from all around in a direction; `blur` is 1 for matt things. */
const AROUND = /* glsl */ `
uniform float uStudio;
uniform vec3 uKey, uZenith, uHorizon, uBelow, uAirUp, uAirSun, uSunLight;
vec3 lightFrom(vec3 dir, float blur) {
	float up = dot(dir, uAirUp);
	float soft = mix(0.035, 0.85, blur);
	vec3 sky = mix(uHorizon, uZenith, smoothstep(-0.15 * blur, mix(0.55, 1.1, blur), up));
	vec3 open = mix(uBelow, sky, smoothstep(-soft, soft, up));
	// A room with grey walls, one large soft window beside the key and a weaker one opposite. White
	// paint that faces the key stays a little darker than the paper behind it.
	float key = dot(dir, uKey);
	vec3 side = normalize(cross(uAirUp, uKey) + 1e-4);
	float window = smoothstep(mix(0.72, -0.9, blur), mix(0.9, 1.15, blur), key);
	float other = smoothstep(mix(0.55, -0.8, blur), mix(0.95, 1.3, blur), dot(dir, side));
	vec3 room = mix(vec3(0.17, 0.167, 0.163), vec3(0.315, 0.32, 0.33), smoothstep(-0.9, 0.9, up));
	room += vec3(1.0, 0.985, 0.955) * window * mix(0.95, 0.11, blur) + vec3(0.95, 0.975, 1.0) * other * mix(0.34, 0.07, blur);
	#ifdef INDOORS
		// Lamps along the ceiling, also while the sun shines outside.
		room += vec3(0.34, 0.32, 0.29) * (0.8 + 0.2 * up);
		return mix(open, room, max(uStudio, INDOORS));
	#endif
	return mix(open, room, uStudio);
}
`;

const IBL = /* glsl */ `
#ifdef USE_ENVMAP
	${AROUND}
	vec3 getIBLIrradiance(const in vec3 normal) {
		return PI * lightFrom(normalize(transformNormalByInverseViewMatrix(normal, viewMatrix)), 1.0);
	}
	vec3 getIBLRadiance(const in vec3 viewDir, const in vec3 normal, const in float roughness) {
		vec3 dir = normalize(mix(reflect(-viewDir, normal), normal, pow4(roughness)));
		vec3 light = lightFrom(transformDirectionByInverseViewMatrix(dir, viewMatrix), roughness);
		#ifdef INDOORS
			// Where little light gets in, little is reflected. The shade of the model says where that is.
			light *= smoothstep(0.02, 0.5, max(max(vColor.r, vColor.g), vColor.b));
		#endif
		return light;
	}
#endif
`;

export interface Dress {
	/** The wings of this material give way: half of the span and the side of the fuselage, in metres. */
	flex?: { readonly tip: number; readonly side: number; readonly from: number };
	/** The land ends: metres from the middle between which it dissolves into the air. */
	edge?: readonly [number, number];
	/** Lamps light the inside: how much of the light comes from them by day. Its colours hold its shade. */
	indoors?: number;
	/**
	 * A camera in the snow opens up less than the one that flies over it. Up to the first distance
	 * from the middle, in metres, things are `by` times as bright; from the second on they match
	 * the plain around them.
	 */
	bright?: { readonly by: number; readonly from: number; readonly to: number };
	/** Name of a material that is a thin skin: through a gap its primed inside is seen, and not the sky. */
	skin?: string;
	/** Name of a material whose picture already holds the sunlight and the shadows on level ground. */
	baked?: string;
}

/**
 * Makes the material of a batch from the one of the model. The scene has to have an `environment`,
 * as `Studio` gives it: its picture is not used here, but without one three.js leaves this light out.
 */
export function dressRemote(
	source: MeshStandardMaterial,
	look: LookUniforms,
	air: AirUniforms,
	{ flex, edge, indoors, bright, skin, baked }: Dress = {}
): MeshStandardMaterial {
	const material = source.clone();
	material.vertexColors = true;
	const glass = material.transparent;
	const ground = Boolean(edge ?? bright);
	const lit = baked === source.name;
	const thin = skin === source.name;
	if (thin) {
		material.side = DoubleSide;
		material.shadowSide = BackSide;
	}
	if (indoors) material.defines = { ...material.defines, INDOORS: indoors.toFixed(2) };
	if (glass) material.depthWrite = false;
	material.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, look);
		shader.vertexShader = shader.vertexShader
			.replace(
				'#include <common>',
				`#include <common>\nvarying float vHaze;\nuniform float uFlex;${ground ? '\nvarying vec2 vGround;' : ''}`
			)
			.replace(
				'#include <color_vertex>',
				/* glsl */ `
				vColor = vec4(1.0);
				#ifdef USE_COLOR
					vColor.rgb *= color;
				#endif
				vHaze = 0.0;
				#ifdef USE_BATCHING_COLOR
					vec4 own = getBatchingColor(getIndirectIndex(gl_DrawID));
					float steps = floor(own.r * 0.5);
					vHaze = steps / ${HAZE_STEPS.toFixed(1)};
					vColor *= vec4(own.r - 2.0 * steps, own.gba);
				#endif`
			)
			.replace('#include <begin_vertex>', `#include <begin_vertex>\n${flex ? bend(flex) : ''}`)
			.replace(
				'#include <project_vertex>',
				`#include <project_vertex>\n${ground ? 'vGround = (batchingMatrix * vec4(transformed, 1.0)).xz;' : ''}`
			);
		shader.fragmentShader = shader.fragmentShader
			.replace(
				'#include <common>',
				`#include <common>\nvarying float vHaze;\nuniform vec3 uPaper;\nuniform float uUnit;
				${ground ? 'varying vec2 vGround;' : ''}\n${LEFT_OUT}`
			)
			.replace('#include <envmap_physical_pars_fragment>', IBL)
			.replace(
				'#include <clipping_planes_fragment>',
				`#include <clipping_planes_fragment>
				if (leftOut(vColor.a)) discard;
				${edge ? `if (leftOut(1.0 - smoothstep(${edge[0].toFixed(1)}, ${edge[1].toFixed(1)}, length(vGround)))) discard;` : ''}`
			)
			.replace(
				'#include <color_fragment>',
				`${thin ? 'if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.2, 0.225, 0.15); else ' : ''}diffuseColor.rgb *= vColor.rgb;`
			)
			.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${lit ? BAKED : ''}`)
			.replace('#include <opaque_fragment>', `${bright ? brighter(bright) : ''}\n#include <opaque_fragment>`)
			.replace(
				'#include <dithering_fragment>',
				/* glsl */ `#include <dithering_fragment>
				gl_FragColor.rgb = mix(gl_FragColor.rgb, sRGBTransferOETF(vec4(uPaper, 1.0)).rgb, vHaze);
				${glass ? 'gl_FragColor.a *= (1.0 - 0.8 * vHaze) * smoothstep(0.05, 0.6, length(vViewPosition) * uUnit);' : ''}`
			);
	};
	const key = `remote${glass ? '-glass' : ''}${flex ? '-flex' : ''}${edge ? `-${edge[1]}` : ''}${bright ? '-bright' : ''}${lit ? '-baked' : ''}${thin ? '-skin' : ''}`;
	material.customProgramCacheKey = () => key;
	return wearAir(material, air);
}

/** Light on level ground, for a picture that says how much of it arrives where. */
const BAKED = /* glsl */ `
	reflectedLight.directDiffuse = reflectedLight.directSpecular = reflectedLight.indirectSpecular = vec3(0.0);
	float level = dot(uSunLight, vec3(0.333)) * max(dot(uAirSun, uAirUp), 0.0);
	reflectedLight.indirectDiffuse = diffuseColor.rgb * (level + lightFrom(uAirUp, 1.0));
`;

const brighter = ({ by, from, to }: NonNullable<Dress['bright']>) =>
	`outgoingLight *= mix(${by.toFixed(2)}, 1.0, smoothstep(${from.toFixed(1)}, ${to.toFixed(1)}, length(vGround)));`;

const bend = ({ tip, side, from }: NonNullable<Dress['flex']>) => /* glsl */ `
	float out_ = clamp((abs(transformed.z) - ${side.toFixed(2)}) / ${(tip - side).toFixed(2)}, 0.0, 1.0);
	transformed.y += uFlex * out_ * out_ * step(${from.toFixed(1)}, transformed.x);
`;

/** Depth as the light sees it, for batches whose things dissolve or take turns. */
export function remoteDepth(map: Texture | null = null, alphaTest = 0): MeshDepthMaterial {
	const material = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, map, alphaTest });
	material.onBeforeCompile = (shader) => {
		shader.vertexShader = shader.vertexShader
			.replace('#include <common>', '#include <common>\nvarying float vSolid;')
			.replace(
				'#include <batching_vertex>',
				/* glsl */ `#include <batching_vertex>
				vSolid = 1.0;
				#ifdef USE_BATCHING_COLOR
					vSolid = getBatchingColor(getIndirectIndex(gl_DrawID)).a;
				#endif`
			);
		shader.fragmentShader = shader.fragmentShader
			.replace('#include <common>', `#include <common>\nvarying float vSolid;\n${LEFT_OUT}`)
			.replace(
				'#include <clipping_planes_fragment>',
				'#include <clipping_planes_fragment>\nif (leftOut(vSolid)) discard;'
			);
	};
	return material;
}
