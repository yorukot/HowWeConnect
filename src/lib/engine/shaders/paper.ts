/**
 * How the neighbourhood goes over into the paper it stands on: towards its edge, behind the
 * text, and as a whole while it appears. Shared by the models, the ground and the signal.
 */
import { Vector2, Vector3, Vector4 } from 'three';
import { color } from '../palette';
import { clamp } from '../../world/math';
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
	uMargin: { value: new Vector4(0, 0, 0.1, 0) },
	/** The bulge of the margin around a sentence: how far it goes, its middle from the top, half its height. */
	uSentence: { value: new Vector3(0, 0.3, 0.1) }
});
export type PaperUniforms = ReturnType<typeof paperUniforms>;

/** The clear strip of paper behind the text, which is on the left or above. */
export function setMargin(m: Vector4, { width, height }: View, margin: number): void {
	if (width / height < 0.95) m.set(1, 0.2, 0.4, margin);
	else if (height < 520) m.set(0, 0.2, 0.46, margin);
	else m.set(0, Math.min(0.3, 230 / width), Math.min(0.5, 560 / width), margin);
}

/** In a wide window the sentences reach further into the picture than the strip (`ui/Captions.svelte`). */
export function setSentence(s: Vector3, { width, height }: View): void {
	const beside = width / height >= 0.95 && height >= 520;
	const top = clamp(0.23 * height, 112, 260);
	s.set(beside ? Math.min(170 / width, 0.14) : 0, (top + 50) / height, 95 / height);
}

/** @param margin strength of the clear paper behind the text, which is on the left or above */
export function setPaper(u: PaperUniforms, view: View, presence: number, margin: number): void {
	const { width, height, dpr } = view;
	u.uPresence.value = presence;
	u.uWindow.value.set(width * dpr, height * dpr);
	setMargin(u.uMargin.value, view, margin);
	setSentence(u.uSentence.value, view);
}

/** How much of a pixel belongs to the paper behind the text. */
export const BEHIND_TEXT = /* glsl */ `
uniform vec2 uWindow;
uniform vec4 uMargin;
uniform vec3 uSentence;
float behindText() {
	vec2 at = gl_FragCoord.xy / uWindow;
	float off = (1.0 - at.y - uSentence.y) / uSentence.z;
	float bulge = uSentence.x * exp(-off * off);
	float across = uMargin.x > 0.5 ? 1.0 - at.y : at.x;
	return (1.0 - smoothstep(uMargin.y + bulge, uMargin.z + 0.5 * bulge, across)) * uMargin.w;
}
`;

/** Needs a varying `vPlace` with the position in the metres of the neighbourhood. */
export const PAPER = /* glsl */ `
uniform vec3 uPaper;
uniform float uPresence;
uniform vec2 uMiddle, uRim;
${BEHIND_TEXT}
float beyondRim() {
	return smoothstep(uRim.x, uRim.y, length(vPlace.xz - uMiddle));
}
float inPaper() {
	return 1.0 - (1.0 - beyondRim()) * (1.0 - behindText()) * smoothstep(0.1, 1.0, uPresence);
}
`;
