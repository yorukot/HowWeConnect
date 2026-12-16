/**
 * How the neighbourhood goes over into the paper it stands on: towards its edge, behind the
 * text, and as a whole while it appears. Shared by the models, the ground and the signal.
 */
import { Vector2, Vector4 } from 'three';
import { color } from '../palette';
import type { View } from '../view';

/** Middle of the model, in metres. */
export const PAPER_MIDDLE = new Vector2(-70, 0);

export const paperUniforms = () => ({
	uPaper: { value: color('paper') },
	uPresence: { value: 1 },
	uMiddle: { value: PAPER_MIDDLE },
	/** Distances from there at which the model fades and is gone. */
	uRim: { value: new Vector2(540, 880) },
	uWindow: { value: new Vector2(1, 1) },
	/** Across or down, where the margin ends, where the picture begins, how strong it is. */
	uMargin: { value: new Vector4(0, 0, 0.1, 0) }
});
export type PaperUniforms = ReturnType<typeof paperUniforms>;

/** @param margin strength of the clear paper behind the text, which is on the left or above */
export function setPaper(u: PaperUniforms, view: View, presence: number, margin: number): void {
	const { width, height, dpr } = view;
	u.uPresence.value = presence;
	u.uWindow.value.set(width * dpr, height * dpr);
	const m = u.uMargin.value;
	if (width / height < 0.95) m.set(1, 0.2, 0.4, margin);
	else if (height < 520) m.set(0, 0.2, 0.46, margin);
	else m.set(0, Math.min(0.3, 230 / width), Math.min(0.5, 560 / width), margin);
}

/** Needs a varying `vPlace` with the position in the metres of the neighbourhood. */
export const PAPER = /* glsl */ `
uniform vec3 uPaper;
uniform float uPresence;
uniform vec2 uMiddle, uRim, uWindow;
uniform vec4 uMargin;
float behindText() {
	vec2 at = gl_FragCoord.xy / uWindow;
	float across = uMargin.x > 0.5 ? 1.0 - at.y : at.x;
	return (1.0 - smoothstep(uMargin.y, uMargin.z, across)) * uMargin.w;
}
float beyondRim() {
	return smoothstep(uRim.x, uRim.y, length(vPlace.xz - uMiddle));
}
float inPaper() {
	return 1.0 - (1.0 - beyondRim()) * (1.0 - behindText()) * smoothstep(0.1, 1.0, uPresence);
}
`;
