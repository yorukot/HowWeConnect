/**
 * Values for the placeholders of Part 08, Scene 04 "The shape of the Internet": its sentences, the names
 * in its pictures, its notes and the topology explorer. Every number comes from
 * `src/lib/data/divide-shape.json` (scripts/part-08/build_shape.py), where each carries its sources.
 *
 * `src/lib/ui/values.ts` calls these as it calls those of the other scenes.
 */
import shape from '../data/divide-shape.json';
import type { CueKey } from '../i18n/types';
import type { Params, Translator } from '../i18n/translator';

type FigureId = keyof typeof shape.figures;
const value = (id: FigureId): number => shape.figures[id].value;
const as = (asn: number) => `AS${asn}`;
const [year, month] = shape.snapshot.split('-').map(Number) as [number, number];

/** Values for the sentences of the scene, or null for a sentence of another one. */
export function shapeCueParams(t: Translator, key: CueKey): { params: Params; count?: number } | null {
	const f = t.format;
	switch (key as string) {
		case 'shape.network':
			return { params: { as: as(15169) } };
		case 'shape.many':
			return { params: { count: f.large(value('networks'), 2) } };
		case 'shape.neighbors':
			return { params: { count: f.number(value('googleLinks')) }, count: value('googleLinks') };
		case 'shape.ring':
			return {
				params: { count: f.number(value('withinTwo')), share: f.percent(value('withinTwoShare'), 1) }
			};
		case 'shape.all':
			return { params: { count: f.number(value('networks')), month: f.month(year, month) } };
		case 'shape.registered':
			return { params: { count: f.number(value('noAnchor')) }, count: value('noAnchor') };
		case 'shape.google':
			return { params: { count: f.number(value('closerThanGoogle')) } };
		default:
			return key.startsWith('shape.') ? { params: {} } : null;
	}
}

/** Values for the names in the pictures: the AS numbers of the networks that the scene names. */
export const shapeNameParams = (_t: Translator): Params =>
	Object.fromEntries(
		shape.named.map(({ id, asn }) => [`shapeAs${id[0]!.toUpperCase()}${id.slice(1)}`, as(asn)])
	);

/**
 * Values for the notes: each number of `divide-shape.json` as `shape` and its name with a capital, such
 * as `{shapeNetworks}`; shares as percentages. Also the date of the data and the AS numbers.
 */
export function shapeInfoParams(t: Translator): Params {
	const f = t.format;
	const params: Params = {
		shapeSnapshot: f.date(shape.snapshot),
		shapeMonth: f.month(year, month),
		...shapeNameParams(t)
	};
	for (const { id, twoLinkPaths } of shape.paths)
		params[`shapeVia${id[0]!.toUpperCase()}${id.slice(1)}`] = f.number(twoLinkPaths);
	for (const [id, figure] of Object.entries(shape.figures)) {
		const name = `shape${id[0]!.toUpperCase()}${id.slice(1)}`;
		params[name] = figure.unit === 'share' ? f.percent(figure.value, 1) : f.number(figure.value);
	}
	// The source splits peers seen in BGP from those found only via exchange route servers.
	params.shapeLinksPeer = f.number(value('linksPeer') + value('linksExchange'));
	return params;
}
