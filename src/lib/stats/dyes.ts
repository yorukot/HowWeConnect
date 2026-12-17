/**
 * Colours of the groups, as dyes for anodised metal: they filter what the surface reflects
 * and leave the surface itself alone.
 *
 * Colour is rationed. The three largest families of a table get a clear hue, the next few a
 * greyed one, and everything smaller a blue-grey, dark, middle and light in turn, because names
 * and places tell those apart better than a rainbow would. What a table leaves unnamed stays plain metal, however
 * much of it there is. A family keeps its hue in every scene and on both networks, and its
 * members are lighter and darker shades of it.
 *
 * Blue is kept for what a scene is about. The hues are muted, so it is their lightness that
 * keeps them apart for red–green colour-blind readers. As seen on the metal the closest two
 * differ by about 6 in OKLab (× 100), which is enough only together with the gaps between
 * the groups and their names: colour must never be the only sign.
 */
import { Color } from 'three';
import { DYE } from './field';

export const DYES = {
	blue: ['#4b69ae', '#90a9d6', '#bccde6'],
	indigo: ['#776fa6', '#a49ec8', '#c8c4dd'],
	copper: ['#b07155', '#d0a48d', '#e2cabd'],
	teal: ['#93cecd', '#65a09f', '#b9dfde'],
	ochre: ['#cab17d', '#a8915f', '#e3d3ae'],
	plum: ['#6d485d', '#977286', '#c0a5b4'],
	slate: ['#8c9ead', '#aebbc5', '#cbd4da'],
	/** Connected things. */
	amber: ['#cf9444', '#dfb77f', '#ecd5b3'],
	/** Automated clients of the web. */
	orange: ['#c8673a', '#e6b091', '#8c4327']
} as const;

export type Family = keyof typeof DYES;

/** Untouched metal. */
export const PLAIN = [1, 1, 1, 0, 0] as const;

const _c = new Color();

/** A dye as the numbers a field holds. */
export function dye(hex: string, strength = 1, haze = 0): number[] {
	_c.set(hex);
	const out = [_c.r, _c.g, _c.b, strength, haze];
	if (out.length !== DYE) throw new Error('dye layout changed');
	return out;
}

/** Order in which hues are handed out; every family beyond it takes a shade of the last one. */
export const ORDER: readonly Family[] = ['indigo', 'copper', 'teal', 'ochre', 'plum', 'slate'];

/**
 * Gives every group a colour.
 * @param families groups by family, the most important family first; members likewise
 */
export function dyeFamilies(
	families: readonly (readonly string[])[],
	order: readonly Family[] = ORDER
): Map<string, string> {
	const out = new Map<string, string>();
	families.forEach((members, f) => {
		const last = order.length - 1;
		const shades = DYES[order[Math.min(f, last)]!];
		members.forEach((id, i) =>
			out.set(id, shades[f > last ? (f - last + i) % shades.length : Math.min(i, shades.length - 1)]!)
		);
	});
	return out;
}
