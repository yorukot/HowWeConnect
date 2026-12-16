/**
 * Architectural cutaways: parts of a model that move aside and dissolve.
 *
 * A cut is a number from 0 (closed) to 1 (open). What a part does on the way is written in
 * the layout file of its model, so that a roof, a road and a wall all open by the same rules
 * and close again by reading them backwards. A part dissolves by leaving out pixels, not by
 * becoming transparent: nothing has to be sorted, and its shadow thins out with it.
 */
import { MeshDepthMaterial, RGBADepthPacking, type Vector3 } from 'three';
import { easeInOut, smoothstep } from '../../world/math';

export interface Cut {
	/** Metres east, up and south by which the part moves. */
	move: readonly number[];
	/** Openings between which it moves. */
	from: number;
	to: number;
	/** Openings between which it dissolves; it stays if this is missing. */
	fade?: readonly number[];
}
export type Cuts = Readonly<Record<string, Cut>>;

/**
 * Where a part is and how much of it is left at an opening.
 * @returns 1 for a whole part, 0 for one that is gone
 */
export function cutAt(cut: Cut, open: number, offset: Vector3): number {
	const way = easeInOut((open - cut.from) / Math.max(1e-6, cut.to - cut.from));
	offset.set(cut.move[0]! * way, cut.move[1]! * way, cut.move[2]! * way);
	return cut.fade ? 1 - smoothstep(cut.fade[0]!, cut.fade[1]!, open) : 1;
}

/** Leaves out pixels so that a share of `solid` of them remains, evenly spread. */
export const DISSOLVE = /* glsl */ `
bool dissolved(float solid) {
	return solid < 0.999 &&
		fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) >= solid;
}
`;

/** Depth as the light sees it, for batches whose parts dissolve. */
export function dissolvingDepth(): MeshDepthMaterial {
	const material = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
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
			.replace('#include <common>', `#include <common>\nvarying float vSolid;\n${DISSOLVE}`)
			.replace(
				'#include <clipping_planes_fragment>',
				'#include <clipping_planes_fragment>\nif (dissolved(vSolid)) discard;'
			);
	};
	return material;
}
