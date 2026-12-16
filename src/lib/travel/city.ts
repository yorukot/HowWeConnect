/**
 * The houses and trees around the home, as scripts/assets/build_city.py has laid them out.
 *
 * The layout file holds them as plain rows of whole numbers: for a house its place in
 * decimetres, its turn in degrees and one number that packs what stands on its roof, its
 * height and its colour; for a tree its place in metres and ten times its size.
 */
import layout from './layout/city.json';
import exchange from './layout/exchange.json';

/** One thing of the kit at its place. */
export interface Placed {
	/** Name of the part in the model. */
	thing: string;
	x: number;
	y: number;
	z: number;
	/** Degrees about the vertical, counter-clockwise from above; 0 faces south. */
	turn: number;
	/** Sizes across and upwards, in units of the model. */
	wide: number;
	high: number;
	/** Multiplies its colours. */
	tint?: string;
}

export interface House extends Placed {
	width: number;
	depth: number;
	/** Metres from the ground to the top of its walls. */
	top: number;
	onRoof: Placed[];
}

const DEG = Math.PI / 180;
/** No two houses of a type are exactly as high as each other. */
const rise = (step: number) => 0.955 + 0.01 * step;

const {
	houses: rows,
	size,
	spots,
	tops,
	tints,
	trees,
	roads
} = layout as unknown as {
	houses: Record<string, number[]>;
	size: Record<string, [number, number, number]>;
	spots: Record<string, [number, number, number][]>;
	tops: string[];
	tints: string[];
	trees: Record<string, number[]>;
	/** Width, then the corners of the middle line. */
	roads: number[][];
};

let made: House[] | null = null;
/** All houses, those near the home first within each type. */
export function houses(): readonly House[] {
	return (made ??= Object.entries(rows).flatMap(([thing, row]) => {
		const [width, depth, top] = size[thing]!;
		return Array.from({ length: row.length / 4 }, (_, i): House => {
			const [dx, dz, turn, packed] = row.slice(i * 4, i * 4 + 4) as [number, number, number, number];
			const [x, z, high] = [dx / 10, dz / 10, rise(Math.floor(packed / 10) % 10)];
			const [c, s] = [Math.cos(turn * DEG), Math.sin(turn * DEG)];
			const onRoof = spots[thing]!.flatMap(([u, v, y], k): Placed[] => {
				const which = Math.floor(packed / 100 / 10 ** k) % 10;
				if (!which) return [];
				return [
					{
						thing: tops[which - 1]!,
						x: x + u * c + v * s,
						y: y * high,
						z: z - u * s + v * c,
						turn,
						wide: 1,
						high: 1
					}
				];
			});
			return {
				thing,
				x,
				y: 0,
				z,
				turn,
				wide: 1,
				high,
				tint: tints[packed % 10]!,
				width,
				depth,
				top: top * high,
				onRoof
			};
		});
	}));
}

const { pit } = exchange;
/** Nothing grows where the yard of the exchange is dug up, or in front of it. */
const inYard = (x: number, z: number) => x > pit.x[0]! - 1 && x < pit.x[1]! + 3 && z > pit.z[0]! && z < 0;

/** Trees; their turn follows from their number, so that no two beside each other are alike. */
export const treesAround = (): Placed[] =>
	Object.entries(trees).flatMap(([thing, row]) =>
		Array.from({ length: row.length / 3 }, (_, i): Placed => {
			const [x, z, size10] = row.slice(i * 3, i * 3 + 3) as [number, number, number];
			const size = size10 / 10;
			return { thing, x, y: 0, z, turn: (i * 137.5) % 360, wide: size, high: size };
		}).filter(({ x, z }) => !inYard(x, z))
	);

/** Middle lines of the streets, with their widths in metres. */
export const streets = (): { width: number; line: [number, number][] }[] =>
	roads.map(([width, ...c]) => ({
		width: width!,
		line: Array.from({ length: c.length / 2 }, (_, i) => [c[2 * i]!, c[2 * i + 1]!])
	}));
