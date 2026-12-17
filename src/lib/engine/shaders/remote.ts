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
	CustomBlending,
	DoubleSide,
	MeshDepthMaterial,
	type MeshStandardMaterial,
	OneFactor,
	RGBADepthPacking,
	type Texture,
	Vector3,
	type Vector4,
	ZeroFactor
} from 'three';
import { color } from '../palette';
import { type AirUniforms, wearAir } from './haze';

/** Higher than any part of the fuselage. */
export const ROOF_ON = 4;

/** What flat snow sends back of the light that reaches it. */
export const SNOW = 0.88;
/** How bright flat snow in the sun is in a picture, before the tones are fitted to the screen. */
const SNOW_SEEN = 0.95;
/** The sky as snow shows it: haze takes the edge off its blue, as for everything that is built. */
const SNOW_SKY = 'mix(uSkyLight, vec3(dot(uSkyLight, vec3(0.3, 0.55, 0.15))), 0.45)';
/**
 * A camera in the snow lets in as much light as makes the snow white: in a picture on light paper it
 * would be grey otherwise. The whole place is this much brighter, the snow and what stands on it.
 */
export function glareOf(air: Pick<AirUniforms, 'uSunLight' | 'uSkyLight' | 'uAirSun' | 'uAirUp'>): number {
	const level = Math.max(0, air.uAirSun.value.dot(air.uAirUp.value));
	const [sun, sky] = [air.uSunLight.value, air.uSkyLight.value];
	const light = (k: 'r' | 'g' | 'b') => sun[k] * level + sky[k];
	const bright = SNOW * (0.2126 * light('r') + 0.7152 * light('g') + 0.0722 * light('b'));
	return Math.min(2, Math.max(1, SNOW_SEEN / Math.max(bright, 1e-3)));
}
/** Flat snow, the same for the open land and for the rims of the models on it. @param sun share of the sunlight */
export const SNOW_LIGHT = (sun: string) => `vec3(${SNOW}) * (uSunLight * ${sun} + ${SNOW_SKY}) * uGlare`;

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
	/** Height above which the roof of the fuselage is taken away, in metres over its axis. */
	uRoof: { value: ROOF_ON },
	/** How much brighter than the rest the satellites are, which are dark things on light paper. */
	uBright: { value: 1 },
	/** How much more light the camera lets in where there is snow. */
	uGlare: { value: 1 },
	/** Across the fuselage, in the axes of the scene: the windows of the cabin are on both sides. */
	uAcross: { value: new Vector3(0, 0, 1) },
	/** Metres in one unit of the scene. */
	uUnit: { value: 1 },
	/** Samples of a pixel; below 0 until the first picture. */
	uSamples: { value: -1 }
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

/** Added to the share of a version that is there together with the one that takes its turn. */
export const IN_TURN = 2;
/**
 * Leaves out pixels, evenly spread. Below 0 exactly those remain that the same number above
 * `IN_TURN` leaves out: two versions of a thing then take turns without a gap and without overlap.
 */
const LEFT_OUT = /* glsl */ `
float spread() {
	return fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
}
bool leftOut(float solid) {
	if (solid < 0.0) return spread() < 1.0 + solid;
	float left = solid > 1.5 ? solid - ${IN_TURN.toFixed(1)} : solid;
	return left < 0.999 && spread() >= left;
}
`;
/**
 * What fades alone does so within each pixel, by the share of its samples: the dots are then as much
 * fainter as a pixel has samples. Without samples it falls back on leaving out whole pixels.
 */
const FADED = /* glsl */ `
uniform float uSamples;
float kept = 1.0;
bool faded(float solid) {
	if (solid < 0.0 || solid > 1.5 || uSamples < 1.5) return leftOut(solid);
	if (solid < 0.999) kept *= solid;
	return kept < 0.004;
}
float covered() {
	return kept >= 0.999 ? 1.0 : clamp(kept + (spread() - 0.5) / uSamples, 0.0, 1.0);
}
`;

/** Light from all around in a direction; `blur` is 1 for matt things. */
const AROUND = /* glsl */ `
uniform float uStudio;
uniform vec3 uKey, uZenith, uHorizon, uBelow, uAirUp, uAirSun, uSunLight, uAcross;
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
		room += vec3(0.36, 0.335, 0.3) * (0.8 + 0.2 * up);
		// Daylight through the windows, as long as the wall with them is there.
		room += (1.0 - uStudio) * vec3(0.27, 0.31, 0.36) * smoothstep(0.0, 1.0, abs(dot(dir, uAcross)));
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
	/**
	 * The fuselage has a roof that can be taken away: half its width, and the stretch along x. What
	 * the antenna stands on stays: from and to along x, and half its width.
	 */
	roof?: {
		readonly half: number;
		readonly x: readonly [number, number];
		readonly keep: readonly [number, number, number];
	};
	/** The land ends: metres from the middle between which it dissolves into the open land. */
	edge?: readonly [number, number];
	/** That open land is a plain of snow, whose colour it takes on before. */
	plain?: boolean;
	/** A room with its lamp in the house among the mountains, under a roof with slopes of 45 degrees. */
	room?: {
		readonly half: readonly [number, number];
		readonly floor: number;
		readonly ridge: number;
		readonly lamp: readonly [number, number, number];
	};
	/** Lamps light the inside: how much of the light comes from them by day. Its colours hold its shade. */
	indoors?: number;
	/** Brighter than under the same light elsewhere: things in the snow, or by the number that is set for every frame. */
	bright?: 'snow' | 'own';
	/**
	 * Name of a material that is a thin skin: through a gap its primed inside is seen, and not the sky.
	 * As long as it is closed only the frames of the windows show it, which are light.
	 */
	skin?: string;
	/**
	 * Names of materials for snow, whose pictures already hold the shadows of everything that stands
	 * still, and the one whose picture holds the slope of its surface too. See `snow.light` in
	 * layout/ice.json: one rule for all of them, or their borders would be seen.
	 */
	baked?: { readonly names: RegExp; readonly sloped: string };
}

/**
 * Makes the material of a batch from the one of the model. The scene has to have an `environment`,
 * as `Studio` gives it: its picture is not used here, but without one three.js leaves this light out.
 */
export function dressRemote(
	source: MeshStandardMaterial,
	look: LookUniforms,
	air: AirUniforms,
	{ flex, roof, room, edge, plain, indoors, bright, skin, baked }: Dress = {}
): MeshStandardMaterial {
	const material = source.clone();
	// Ground is mostly seen at a low angle, where its picture would be smeared sideways.
	if (material.map && /^(land|snow)/.test(source.name)) material.map.anisotropy = 8;
	material.vertexColors = true;
	const glass = material.transparent;
	const gone = glass ? 'leftOut' : 'faded';
	const ground = Boolean(edge);
	const body = Boolean(roof ?? room);
	const lit = baked?.names.test(source.name) ? (baked.sloped === source.name ? 'sloped' : 'level') : '';
	const thin = skin === source.name;
	if (thin) {
		material.side = DoubleSide;
		material.shadowSide = BackSide;
	}
	if (indoors) material.defines = { ...material.defines, INDOORS: indoors.toFixed(2) };
	if (glass) material.depthWrite = false;
	else {
		material.alphaToCoverage = true;
		// The alpha only chooses samples. The canvas itself stays without holes.
		material.blending = CustomBlending;
		material.blendSrc = OneFactor;
		material.blendDst = ZeroFactor;
		material.blendSrcAlpha = ZeroFactor;
		material.blendDstAlpha = OneFactor;
	}
	material.onBeforeRender = (renderer) => {
		if (look.uSamples.value >= 0) return;
		const gl = renderer.getContext();
		look.uSamples.value = gl.getParameter(gl.SAMPLES) as number;
	};
	material.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, look);
		shader.vertexShader = shader.vertexShader
			.replace(
				'#include <common>',
				`#include <common>\nvarying float vHaze;\nuniform float uFlex;${ground ? '\nvarying vec2 vGround;' : ''}${body ? '\nvarying vec3 vBody;' : ''}${room ? '\nvarying vec3 vLamp;' : ''}`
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
				`#include <project_vertex>\n${ground ? 'vGround = (batchingMatrix * vec4(transformed, 1.0)).xz;' : ''}${body ? 'vBody = (batchingMatrix * vec4(transformed, 1.0)).xyz;' : ''}${room ? `vLamp = (modelViewMatrix * vec4(${room.lamp.map((n) => n.toFixed(3)).join(', ')}, 1.0)).xyz - mvPosition.xyz;` : ''}`
			);
		shader.fragmentShader = shader.fragmentShader
			.replace(
				'#include <common>',
				`#include <common>\nvarying float vHaze;\nuniform vec3 uPaper;\nuniform float uUnit, uBright, uGlare;
				${ground ? 'varying vec2 vGround;' : ''}${body ? 'varying vec3 vBody;' : ''}${room ? 'varying vec3 vLamp;' : ''}${roof ? 'uniform float uRoof;' : ''}${edge || lit ? 'uniform vec3 uSkyLight;' : ''}\n${LEFT_OUT}${glass ? '' : FADED}`
			)
			.replace('#include <envmap_physical_pars_fragment>', IBL)
			.replace(
				'#include <clipping_planes_fragment>',
				`#include <clipping_planes_fragment>
				if (${gone}(vColor.a)) discard;
				${roof ? ROOF(roof) : ''}
				${edge ? `if (${gone}(1.0 - smoothstep(${(plain ? 0.5 * (edge[0] + edge[1]) : edge[0]).toFixed(1)}, ${edge[1].toFixed(1)}, length(vGround)))) discard;` : ''}`
			)
			.replace(
				'#include <color_fragment>',
				`${thin ? 'if (!gl_FrontFacing) diffuseColor.rgb = mix(vec3(0.52, 0.47, 0.4), vec3(0.2, 0.225, 0.15), uStudio); else ' : ''}diffuseColor.rgb *= vColor.rgb;`
			)
			.replace(
				'#include <lights_fragment_end>',
				`#include <lights_fragment_end>\n${lit ? BAKED(lit === 'sloped') : ''}${room ? ROOM(room) : ''}`
			)
			.replace(
				'#include <opaque_fragment>',
				`${bright ? `outgoingLight *= ${bright === 'own' ? 'uBright' : 'uGlare'};` : ''}\n#include <opaque_fragment>`
			)
			.replace(
				'#include <dithering_fragment>',
				/* glsl */ `#include <dithering_fragment>
				gl_FragColor.rgb = mix(gl_FragColor.rgb, sRGBTransferOETF(vec4(uPaper, 1.0)).rgb, vHaze);
				${glass ? 'gl_FragColor.a *= (1.0 - 0.8 * vHaze) * smoothstep(0.05, 0.6, length(vViewPosition) * uUnit);' : 'gl_FragColor.a *= covered();'}`
			);
	};
	const key = `remote${glass ? '-glass' : ''}${flex ? '-flex' : ''}${roof ? '-roof' : ''}${edge ? `-${edge[1]}` : ''}${bright ? `-${bright}` : ''}${lit && `-${lit}`}${thin ? '-skin' : ''}${room ? '-room' : ''}`;
	material.customProgramCacheKey = () => key;
	wearAir(material, air);
	if (edge && plain) {
		const worn = material.onBeforeCompile;
		material.onBeforeCompile = function (shader, renderer) {
			worn.call(this, shader, renderer);
			const into = RIM(edge);
			shader.vertexShader = shader.vertexShader.replace(AIR_DONE, `${AIR_DONE}\n${into.vertex}`);
			shader.fragmentShader = shader.fragmentShader.replace('#include <tonemapping_fragment>', into.fragment);
		};
	}
	return material;
}

const ROOF = ({ half, x, keep: [a, b, side] }: NonNullable<Dress['roof']>) => {
	const [from, to, kept, until] = [x[0], x[1], a, b].map((n) => n.toFixed(2));
	return /* glsl */ `
	if (vBody.y > uRoof && abs(vBody.z) < ${half.toFixed(2)} && vBody.x > ${from} && vBody.x < ${to}
		&& !(vBody.y > 2.88 && abs(vBody.z) < ${side.toFixed(2)} && vBody.x > ${kept} && vBody.x < ${until})) discard;`;
};

/** Light that the windows and the lamp on the table give in the room, where no sun and no sky arrive. */
const ROOM = ({ half: [x, z], floor, ridge, lamp }: NonNullable<Dress['room']>) => /* glsl */ `
	if (abs(vBody.x) < ${x.toFixed(2)} && abs(vBody.z) < ${z.toFixed(2)} && vBody.y > ${floor.toFixed(2)} && vBody.y < ${ridge.toFixed(2)} - abs(vBody.z)) {
		float off = length(vBody - vec3(${lamp.map((n) => n.toFixed(3)).join(', ')}));
		float facing = 0.4 + 0.6 * max(dot(normal, normalize(vLamp)), 0.0);
		reflectedLight.indirectDiffuse += diffuseColor.rgb
			* (vec3(0.5, 0.47, 0.42) + vec3(1.0, 0.84, 0.62) * facing * 0.75 / (0.45 + off * off));
	}
`;

/**
 * Light on level ground, for a picture that says how much of it arrives where. What is finer than
 * the picture, the grain and the small ridges of the snow, comes from its normals.
 */
const BAKED = (sloped: boolean) => /* glsl */ `
	reflectedLight.directDiffuse = reflectedLight.directSpecular = reflectedLight.indirectSpecular = vec3(0.0);
	{
		vec3 toSun = normalize((viewMatrix * vec4(uAirSun, 0.0)).xyz);
		float level = max(dot(uAirSun, uAirUp), 0.0);
		float fine = clamp(dot(normal, toSun) / ${sloped ? 'max(dot(nonPerturbedNormal, toSun), 0.12)' : 'max(level, 0.05)'}, 0.0, 2.0);
		reflectedLight.indirectDiffuse = diffuseColor.rgb * (uSunLight * level * fine + mix(${SNOW_SKY}, lightFrom(uAirUp, 1.0), uStudio));
	}
`;

/** The last line that `wearAir` adds to a vertex shader. */
const AIR_DONE = 'vAirLight = airBetween((modelMatrix * airAt).xyz * uAirMetre, vAirLeft);';
/**
 * Where a model of land ends, the snow that actors/remote-land.ts draws goes on, lower and further away.
 * Towards its edge the land takes on the colour of that snow and the air in front of it, so that
 * nothing is seen of where it dissolves.
 */
const RIM = ([from, to]: readonly [number, number]) => {
	const rim = `smoothstep(${(0.7 * from).toFixed(1)}, ${(0.5 * (from + to)).toFixed(1)}, length(vGround))`;
	return {
		vertex: /* glsl */ `
			float rim = ${rim};
			if (rim > 0.0) {
				vec3 offset = (modelMatrix * airAt).xyz * uAirMetre;
				vec3 ray = normalize(offset);
				float down = -(EARTH + uAirHeight) * dot(ray, uAirUp);
				float over = uAirHeight * (2.0 * EARTH + uAirHeight);
				float hit = down * down - over;
				float reach = down > 0.0 && hit > 0.0 ? over / (down + sqrt(hit)) : 4.0e5;
				vec3 left, light = airBetween(ray * max(reach, length(offset)), left);
				vAirLight = mix(vAirLight, light, rim);
				vAirLeft = mix(vAirLeft, left, rim);
			}`,
		fragment: /* glsl */ `
			vec3 snow = ${SNOW_LIGHT('max(dot(uAirSun, uAirUp), 0.0)')};
			gl_FragColor.rgb = mix(gl_FragColor.rgb, snow, ${rim});
			#include <tonemapping_fragment>`
	};
};

const bend = ({ tip, side, from }: NonNullable<Dress['flex']>) => /* glsl */ `
	float out_ = clamp((abs(transformed.z) - ${side.toFixed(2)}) / ${(tip - side).toFixed(2)}, 0.0, 1.0);
	transformed.y += uFlex * out_ * out_ * step(${from.toFixed(1)}, transformed.x);
`;

/** Depth as the light sees it, for batches whose things dissolve or take turns. */
export function remoteDepth(
	map: Texture | null = null,
	alphaTest = 0,
	roof?: Dress['roof'],
	look?: LookUniforms
): MeshDepthMaterial {
	const material = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, map, alphaTest });
	const body = roof && look ? roof : undefined;
	material.onBeforeCompile = (shader) => {
		if (body) shader.uniforms.uRoof = look!.uRoof;
		shader.vertexShader = shader.vertexShader
			.replace('#include <common>', '#include <common>\nvarying float vSolid;\nvarying vec3 vBody;')
			.replace(
				'#include <batching_vertex>',
				/* glsl */ `#include <batching_vertex>
				vSolid = 1.0;
				vBody = position;
				#ifdef USE_BATCHING
					vBody = (batchingMatrix * vec4(position, 1.0)).xyz;
				#endif
				#ifdef USE_BATCHING_COLOR
					vSolid = getBatchingColor(getIndirectIndex(gl_DrawID)).a;
				#endif`
			);
		shader.fragmentShader = shader.fragmentShader
			.replace(
				'#include <common>',
				`#include <common>\nvarying float vSolid;\nvarying vec3 vBody;\n${body ? 'uniform float uRoof;' : ''}\n${LEFT_OUT}`
			)
			.replace(
				'#include <clipping_planes_fragment>',
				`#include <clipping_planes_fragment>\nif (leftOut(vSolid)) discard;\n${body ? ROOF(body) : ''}`
			);
	};
	material.customProgramCacheKey = () => `remote-depth${body ? '-roof' : ''}`;
	return material;
}
