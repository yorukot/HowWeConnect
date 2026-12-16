/**
 * Cuts a plate of 10 × 10 places into one connected region per group.
 *
 * The plate is cut in two along a row or a column, then each part again, until every part
 * is one group; a cut may step once, so any number of units fits. Of all such patterns the
 * one with the shortest total boundary is kept, which gives compact regions without any
 * coordinates being written down anywhere. Groups that belong together are cut apart last,
 * so a parent is always one region as well.
 */

export interface Branch {
	readonly id: string;
	readonly units: number;
	readonly children?: readonly Branch[];
}

export interface Leaf {
	readonly id: string;
	readonly units: number;
	/** Ids from the outermost parent down to the leaf itself. */
	readonly path: readonly string[];
	/** Places it covers: row × columns + column, rows counted away from the viewer. */
	readonly cells: readonly number[];
}

/** Leaf `a` must stay on the lower side of leaf `b` along an axis. */
export interface Order {
	readonly a: number;
	readonly b: number;
	readonly touching: boolean;
}

export interface Partition {
	readonly columns: number;
	readonly rows: number;
	readonly leaves: readonly Leaf[];
	/** Index of the leaf that covers each place. */
	readonly leafOf: Int16Array;
	readonly alongColumns: readonly Order[];
	readonly alongRows: readonly Order[];
}

export interface PartitionOptions {
	columns?: number;
	rows?: number;
	/** Width and depth of one place; only their ratio matters. */
	cell?: readonly [number, number];
	/** Where the same leaves were before. Patterns that move them little are preferred. */
	prior?: Partition;
	/** The last column faces another plate, so that no name can stand beside it. */
	facing?: boolean;
}

/** A parent whose size is the sum of its children. */
export const branch = (id: string, children: readonly Branch[]): Branch => ({
	id,
	units: children.reduce((sum, c) => sum + c.units, 0),
	children
});

/** Places of a plate, one number per row with a bit for every column. */
type Region = readonly number[];

interface Cut {
	axis: 0 | 1;
	low: number[];
	high: number[];
}

interface Solution {
	cost: number;
	/** Leaf index and the places given to it. */
	parts: [number, Region][];
	cuts: Cut[];
}

/** Metres of boundary that a split region is worth, and a metre's distance from where the group was. */
const APART = 1.6;
const PULL = 1.2;
/** What it costs to wall a group in, where a name could only reach it across its neighbours. */
const WALLED_IN = 0.9;
/** Cuts tried at every division, the shortest first. */
const TRIES = 5;

export function partition(root: Branch, options: PartitionOptions = {}): Partition {
	const { columns = 10, rows = 10, cell = [0.1136, 0.159], prior, facing = false } = options;
	const total = columns * rows;
	if (columns > 30) throw new RangeError('a row must fit into the bits of a number');
	if (root.units !== total) throw new RangeError(`${root.units} units do not fill ${total} places`);

	const leaves: { id: string; units: number; path: string[]; cells: number[] }[] = [];
	const indexOf = new Map<Branch, number>();
	const visit = (node: Branch, path: string[]) => {
		if (node.children) for (const child of node.children) visit(child, [...path, child.id]);
		else {
			indexOf.set(node, leaves.length);
			leaves.push({ id: node.id, units: node.units, path, cells: [] });
		}
	};
	visit(root, []);

	const list = (region: Region): number[] => {
		const cells: number[] = [];
		for (let r = 0; r < rows; r++)
			for (let c = 0; c < columns; c++) if ((region[r]! >> c) & 1) cells.push(r * columns + c);
		return cells;
	};
	/** Number of connected pieces: every piece is flooded from its first place. */
	const pieces = (region: Region) => {
		const left = region.slice();
		let count = 0;
		for (let r = 0; r < rows; r++)
			while (left[r]) {
				count++;
				const flood = new Array<number>(rows).fill(0);
				flood[r] = left[r]! & -left[r]!;
				for (let grown = true; grown;) {
					grown = false;
					for (let k = 0; k < rows; k++) {
						const f = flood[k]!;
						const next = (f | (f << 1) | (f >> 1) | (flood[k - 1] ?? 0) | (flood[k + 1] ?? 0)) & region[k]!;
						if (next !== f) {
							flood[k] = next;
							grown = true;
						}
					}
				}
				for (let k = 0; k < rows; k++) left[k]! &= ~flood[k]!;
			}
		return count;
	};
	const sides = 1 | (facing ? 0 : 1 << (columns - 1));
	const onRim = (region: Region) => !!(region[0] || region[rows - 1]) || region.some((row) => row & sides);
	const centre = (cells: readonly number[]) => {
		let [c, r] = [0, 0];
		for (const i of cells) {
			c += (i % columns) * cell[0];
			r += Math.floor(i / columns) * cell[1];
		}
		return [c / cells.length, r / cells.length] as const;
	};
	const before = leaves.map((leaf) => {
		const cells = prior?.leaves.find((l) => l.id === leaf.id)?.cells;
		return cells?.length ? centre(cells) : null;
	});
	/** What a finished group costs beyond its boundary: being in pieces, or far from before. */
	const worth = (region: Region, leaf: number) => {
		let cost = APART * (pieces(region) - 1);
		if (!onRim(region)) cost += WALLED_IN;
		const was = before[leaf];
		if (was) {
			const [c, r] = centre(list(region));
			cost += PULL * Math.hypot(c - was[0], r - was[1]) * Math.sqrt(leaves[leaf]!.units);
		}
		return cost;
	};
	/** Length of the cut between two regions, counted once for each side. */
	const cutLength = (a: Region, b: Region) => {
		let [across, along] = [0, 0];
		for (let r = 0; r < rows; r++) {
			across += bits(((a[r]! << 1) & b[r]!) | ((b[r]! << 1) & a[r]!));
			if (r) along += bits((a[r]! & b[r - 1]!) | (b[r]! & a[r - 1]!));
		}
		return 2 * (across * cell[1] + along * cell[0]);
	};

	const perimeter = (region: Region) => {
		let [across, along] = [0, 0];
		for (let r = 0; r < rows; r++) {
			const row = region[r]!;
			across += bits(row & ~(row << 1)) + bits(row & ~(row >> 1));
			along += bits(row & ~(region[r - 1] ?? 0)) + bits(row & ~(region[r + 1] ?? 0));
		}
		return across * cell[1] + along * cell[0];
	};
	/** No group can have a shorter outline than the tightest rectangle that holds it. */
	const tightest = Array.from({ length: total + 1 }, (_, n) => {
		let least = Infinity;
		for (let c = 1; c <= columns; c++) {
			const r = Math.ceil(n / c);
			if (r <= rows) least = Math.min(least, 2 * (c * cell[0] + r * cell[1]));
		}
		return n ? least : 0;
	});
	const outlines = (nodes: readonly Branch[]): number =>
		nodes.reduce((sum, b) => sum + (b.children ? outlines(b.children) : tightest[b.units]!), 0);
	/** Every cut adds its length twice to the outlines, so a region cannot be divided for less. */
	const least = (nodes: readonly Branch[], region: Region) =>
		Math.max(0, outlines(nodes) - perimeter(region) - 1e-9);

	/** Solved regions, and for unsolved ones the cost they are known to exceed. */
	const memo = new Map<string, Solution | number>();
	/** The cheapest way to divide a region among groups, or null if none costs less than `limit`. */
	const solve = (
		nodes: readonly Branch[],
		region: Region,
		limit: number,
		outermost = false
	): Solution | null => {
		if (nodes.length === 1) {
			const node = nodes[0]!;
			if (node.children)
				return solve(
					node.children.filter((c) => c.units > 0),
					region,
					limit,
					outermost
				);
			const leaf = indexOf.get(node)!;
			const cost = worth(region, leaf);
			return cost < limit ? { cost, parts: [[leaf, region]], cuts: [] } : null;
		}
		const key = `${nodes[0]!.id}|${nodes.length}|${region.join()}`;
		const known = memo.get(key);
		if (typeof known === 'object') return known.cost < limit ? known : null;
		if (known !== undefined && known >= limit) return null;

		const options: {
			cost: number;
			at: number;
			cut: Pick<Cut, 'axis'>;
			mirrored: boolean;
			a: Region;
			b: Region;
		}[] = [];
		const seen = new Set<string>();
		for (const at of splits(nodes)) {
			const want = nodes.slice(0, at).reduce((n, b) => n + b.units, 0);
			for (const axis of [0, 1] as const)
				for (const mirrored of [false, true]) {
					// The first cut runs front to back with the larger groups on the left, where the text is.
					if (outermost && (axis === 1 || mirrored)) continue;
					for (const turned of [false, true]) {
						const [a, b] = take(region, want, axis, mirrored, turned);
						const same = `${at}|${a.join()}`;
						if (seen.has(same)) continue;
						seen.add(same);
						options.push({ cost: cutLength(a, b), at, cut: { axis }, mirrored, a, b });
					}
				}
		}
		options.sort((a, b) => a.cost - b.cost);
		let best: Solution | null = null;
		let bound = limit;
		for (const o of options.slice(0, TRIES)) {
			if (o.cost >= bound) break;
			const [first, second] = [nodes.slice(0, o.at), nodes.slice(o.at)];
			const rest = least(second, o.b);
			if (o.cost + least(first, o.a) + rest >= bound) continue;
			const one = solve(first, o.a, bound - o.cost - rest);
			if (!one) continue;
			const two = solve(second, o.b, bound - o.cost - one.cost);
			if (!two) continue;
			const low = (o.mirrored ? two : one).parts.map(([leaf]) => leaf);
			const high = (o.mirrored ? one : two).parts.map(([leaf]) => leaf);
			bound = o.cost + one.cost + two.cost;
			best = {
				cost: bound,
				parts: [...one.parts, ...two.parts],
				cuts: [{ axis: o.cut.axis, low, high }, ...one.cuts, ...two.cuts]
			};
			bound -= 1e-9;
		}
		memo.set(key, best ?? limit);
		return best;
	};

	/** Takes `want` places from one side of a region, line by line. */
	const take = (region: Region, want: number, axis: 0 | 1, mirrored: boolean, turned: boolean) => {
		const a = new Array<number>(rows).fill(0);
		const lines = axis === 0 ? columns : rows;
		let left = want;
		for (let l = 0; l < lines && left > 0; l++) {
			const line = mirrored ? lines - 1 - l : l;
			let here = axis === 1 ? bits(region[line]!) : 0;
			if (axis === 0) for (let r = 0; r < rows; r++) here += (region[r]! >> line) & 1;
			if (axis === 1 && here <= left) a[line] = region[line]!;
			else if (axis === 1)
				for (let k = 0, n = 0; n < left; k++) {
					const place = region[line]! & (1 << (turned ? columns - 1 - k : k));
					a[line]! |= place;
					if (place) n++;
				}
			else
				for (let k = 0, n = 0; k < rows && n < left; k++) {
					const r = turned ? rows - 1 - k : k;
					const place = region[r]! & (1 << line);
					a[r]! |= place;
					if (place) n++;
				}
			left -= here;
		}
		return [a, region.map((row, r) => row & ~a[r]!)] as const;
	};

	const solution = solve([root], new Array<number>(rows).fill((1 << columns) - 1), Infinity, true)!;
	const leafOf = new Int16Array(total).fill(-1);
	for (const [leaf, region] of solution.parts)
		for (const i of list(region)) {
			leafOf[i] = leaf;
			leaves[leaf]!.cells.push(i);
		}
	return { columns, rows, leaves, leafOf, ...orders(solution.cuts, leafOf, columns, rows) };
}

function bits(n: number): number {
	let count = 0;
	for (; n; n &= n - 1) count++;
	return count;
}

/** The same pattern seen in a mirror: what was on the left is on the right. */
export function mirror(plate: Partition): Partition {
	const { columns, rows, alongColumns } = plate;
	const over = (i: number) => i - (i % columns) + columns - 1 - (i % columns);
	return {
		columns,
		rows,
		leaves: plate.leaves.map((leaf) => ({
			...leaf,
			cells: leaf.cells.map(over).sort((a, b) => a - b)
		})),
		leafOf: plate.leafOf.map((_, i) => plate.leafOf[over(i)]!),
		alongColumns: alongColumns.map(({ a, b, touching }) => ({ a: b, b: a, touching })),
		alongRows: plate.alongRows
	};
}

/** Positions at which a row of groups may be divided: the two most even ones, and after the first. */
function splits(nodes: readonly Branch[]): number[] {
	const half = nodes.reduce((n, b) => n + b.units, 0) / 2;
	let sum = 0;
	const at = nodes.slice(0, -1).map((b, i) => ({ i: i + 1, off: Math.abs((sum += b.units) - half) }));
	at.sort((a, b) => a.off - b.off || a.i - b.i);
	return [...new Set([...at.slice(0, 2).map((s) => s.i), 1])];
}

/**
 * Which leaf has to stay before which. Neighbours must keep their gap along the axis they
 * touch; leaves on either side of a cut may never pass each other along it. Together this
 * is enough for the regions to be pulled apart to any width without overlapping.
 */
function orders(cuts: readonly Cut[], leafOf: Int16Array, columns: number, rows: number) {
	const collect = (axis: 0 | 1): Order[] => {
		const found = new Map<string, Order>();
		for (const cut of cuts)
			if (cut.axis === axis)
				for (const a of cut.low) for (const b of cut.high) found.set(`${a}<${b}`, { a, b, touching: false });
		const step = axis === 0 ? 1 : columns;
		for (let i = 0; i < columns * rows; i++) {
			if (axis === 0 ? i % columns === columns - 1 : i >= columns * (rows - 1)) continue;
			const a = leafOf[i]!;
			const b = leafOf[i + step]!;
			if (a !== b) found.set(`${a}<${b}`, { a, b, touching: true });
		}
		return [...found.values()];
	};
	return { alongColumns: collect(0), alongRows: collect(1) };
}

/** Leaves that touch without a gap are one piece: the number of the piece of every leaf. */
export function piecesOf(
	{ leaves, alongColumns, alongRows }: Partition,
	gap: (a: number, b: number) => number
): number[] {
	const piece = leaves.map((_, i) => i);
	for (const { a, b, touching } of [...alongColumns, ...alongRows]) {
		const [from, to] = [piece[b]!, piece[a]!];
		if (touching && from !== to && gap(a, b) === 0)
			piece.forEach((p, i) => {
				if (p === from) piece[i] = to;
			});
	}
	return piece;
}

/**
 * How far each leaf moves along one axis when every pair of neighbours is given its gap:
 * the middle between the arrangement pushed fully one way and fully the other, centred, so
 * the pieces move apart evenly and no further than they must.
 * @param piece leaves that share a number move as one, as long as the order allows it
 */
export function pull(
	count: number,
	pairs: readonly Order[],
	gap: (a: number, b: number) => number,
	piece?: readonly number[]
): Float64Array {
	const early = new Float64Array(count);
	const late = new Float64Array(count);
	const weights = pairs.map((p) => (p.touching ? gap(p.a, p.b) : 0));
	const ends = pairs.map(({ a, b }) => (piece ? ([piece[a]!, piece[b]!] as const) : ([a, b] as const)));
	for (let pass = 0; pass <= count; pass++) {
		let changed = false;
		ends.forEach(([a, b], i) => {
			if (early[a]! + weights[i]! > early[b]! + 1e-12) {
				early[b] = early[a]! + weights[i]!;
				changed = true;
			}
			if (late[b]! + weights[i]! > late[a]! + 1e-12) {
				late[a] = late[b]! + weights[i]!;
				changed = true;
			}
		});
		if (!changed) break;
		// A piece that reaches around another group has to give way to it.
		if (pass === count && piece) return pull(count, pairs, gap);
		if (pass === count) throw new Error('the order of the groups contradicts itself');
	}
	return early.map((_, i) => {
		const own = piece ? piece[i]! : i;
		return (early[own]! - late[own]!) / 2;
	});
}
