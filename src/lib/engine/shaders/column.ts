import type { MeshDepthMaterial, MeshStandardMaterial, Vector3 } from 'three';
import { BEHIND_GLOBE } from './line';

/**
 * A row of identical devices drawn as one box, from a hand's width to longer than the way
 * to the Moon. Rows of vertices are spread logarithmically around the point nearest the
 * camera, so the box is precise where it is close and cheap where it is far. Once the box
 * would be thinner than a pixel or two it is held at a visible width and turns into a flat
 * coloured line: its length stays true, its width no longer is.
 */
export interface ColumnUniforms {
	/** Point of the axis nearest the camera, relative to the camera, in rendered units. */
	uFoot: { value: Vector3 };
	uAxis: { value: Vector3 };
	uSideX: { value: Vector3 };
	uSideZ: { value: Vector3 };
	uHalf: { value: { x: number; y: number } };
	/** Start and end along the axis, measured from the foot. */
	uFrom: { value: number };
	uTo: { value: number };
	uDevice: { value: number };
	/** Fraction of a device between the foot and the next joint. */
	uPhase: { value: number };
	uMinPx: { value: number };
	uPerPixel: { value: number };
	uInk: { value: { r: number; g: number; b: number } };
	uOpacity: { value: number };
	uGlobeCam: { value: Vector3 };
	uGlobeScale: { value: number };
	uGlobe: { value: number };
}

const VERTEX_PARS = /* glsl */ `#include <common>
uniform vec3 uFoot, uAxis, uSideX, uSideZ, uGlobeCam;
uniform vec2 uHalf;
uniform float uFrom, uTo, uDevice, uPhase, uMinPx, uPerPixel, uGlobeScale;
varying float vFlat;
varying vec3 vGlobe;
float gAlong;
float alongRow(float y) {
	return clamp(sign(y) * uDevice * 0.5 * (exp(abs(y) * 25.0) - 1.0), uFrom, uTo);
}`;

/** Shades the row; `depthOnly` gives the matching caster for the shadow map. */
export function columnMaterial<T extends MeshStandardMaterial | MeshDepthMaterial>(
	material: T,
	uniforms: ColumnUniforms,
	depthOnly = false
): T {
	material.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, uniforms);
		shader.vertexShader = shader.vertexShader.replace('#include <common>', VERTEX_PARS);
		if (depthOnly) {
			shader.vertexShader = shader.vertexShader.replace(
				'#include <begin_vertex>',
				/* glsl */ `
				vec3 transformed = uFoot + uAxis * alongRow(position.y)
					+ uSideX * position.x * uHalf.x + uSideZ * position.z * uHalf.y;`
			);
			return;
		}
		shader.vertexShader = shader.vertexShader
			.replace(
				'#include <uv_vertex>',
				/* glsl */ `
				gAlong = alongRow(position.y);
				#include <uv_vertex>
				#ifdef USE_MAP
					vMapUv = vec2(uv.x, gAlong / uDevice + uPhase);
				#endif`
			)
			.replace(
				'#include <beginnormal_vertex>',
				'vec3 objectNormal = uSideX * normal.x + uAxis * normal.y + uSideZ * normal.z;'
			)
			.replace(
				'#include <begin_vertex>',
				/* glsl */ `
				vec3 spine = uFoot + uAxis * gAlong;
				float away = max(-(viewMatrix * vec4(spine, 1.0)).z, 1e-4);
				vec2 halfSize = max(uHalf, vec2(0.5 * uMinPx * uPerPixel * away));
				vFlat = smoothstep(1.2, 5.0, halfSize.x / uHalf.x);
				vec3 transformed = spine + uSideX * position.x * halfSize.x + uSideZ * position.z * halfSize.y;
				vGlobe = uGlobeCam + transformed * uGlobeScale;`
			);
		shader.fragmentShader = shader.fragmentShader
			.replace(
				'#include <common>',
				/* glsl */ `#include <common>
				uniform vec3 uInk, uGlobeCam;
				uniform float uOpacity, uGlobe;
				varying float vFlat;
				varying vec3 vGlobe;
				${BEHIND_GLOBE}`
			)
			.replace(
				'#include <dithering_fragment>',
				/* glsl */ `#include <dithering_fragment>
				if (uGlobe > 0.5 && behindGlobe(vGlobe, uGlobeCam) > 0.5) discard;
				gl_FragColor.rgb = mix(gl_FragColor.rgb, sRGBTransferOETF(vec4(uInk, 1.0)).rgb, vFlat);
				gl_FragColor.a = uOpacity;`
			);
	};
	return material;
}
