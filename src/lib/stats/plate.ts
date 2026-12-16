/**
 * A plate of a hundred units cut along the groups of one table.
 *
 * Unit `first + i` lies on place `i` for good. Pieces of the plate part, rise and close
 * again, and nothing else ever moves, so the same hundred can be seen in every cut.
 */
import type { Apportionment } from './apportion';
import { type Change, dyeing, passage, type Passage, travel } from './choreography';
import { dye, PLAIN } from './dyes';
import { CAPACITY, copyField, DYE, type Field, makeField, PITCH } from './field';
import { type Branch, branch, type Partition, piecesOf, pull } from './partition';

/** Groups that are looked at together, such as the applications of one kind. */
export interface Bundle {
	readonly id: string;
	readonly members: readonly string[];
}

/** Which of the two plates is meant; the first is the one for mobile networks. */
export type Network = 'mobile' | 'fixed';
export type Side = 'left' | 'right' | 'far' | 'near';

/** A set of units with a name; names are ids that the locale files translate. */
export interface UnitGroup {
	readonly id: string;
	readonly network: Network;
	readonly units: readonly number[];
	/** Published share, or the sum of published shares, in percent. */
	readonly share: number;
	/** Decimals of the share that the source supports, if a name should show all of them. */
	readonly digits?: number;
	/** Ids of the groups it is made of, if it is a sum. */
	readonly parts?: readonly string[];
	/**
	 * Where a name belongs: the units of the group that lie on the rim of the plate, and the
	 * side on which they do. `open` is false for a group that other groups surround.
	 */
	readonly edge: { readonly side: Side; readonly units: readonly number[]; readonly open: boolean };
}

export interface LabelCue {
	readonly group: UnitGroup;
	readonly from: number;
	readonly to?: number;
	/** The figure of the scene rather than a name beside a group. */
	readonly sum?: boolean;
}

export interface Arrangement {
	readonly field: Field;
	readonly groups: readonly UnitGroup[];
}

type Colour = readonly number[];

/** How a plate is opened, raised and coloured. Anything left out stays flat, closed, plain. */
export interface Stance {
	/** Space between two groups beyond the usual spacing, from their ids and their parents'. */
	gap?: (a: readonly string[], b: readonly string[]) => number;
	lift?: (id: string) => number;
	dye?: (id: string) => Colour;
	/** Metres to the right of the middle of the floor. */
	x?: number;
}

export const SIZE = 100;
const COLUMNS = 10;
export const GAP = 0.066;
export const RAISED = 0.085;
/** Space between a raised group and a flat one. */
const CLEAR = 0.105;
/** Space between two plates. */
export const AISLE = 0.34;
/** How much of its colour a group takes; the rest stays the colour of the metal. */
const TINT = 0.68;
/** Haze over groups that are not being talked about. */
const FADED = 0.36;

export class Plate {
	readonly first: number;

	/**
	 * @param counts the published table and the units given to each group
	 * @param residual the group that holds everything the table does not name
	 * @param aisle side on which the other plate lies when both are on show; no name stands there
	 * @param digits decimals that the published shares support
	 */
	constructor(
		readonly partition: Partition,
		readonly counts: Apportionment,
		readonly network: Network,
		readonly residual?: string,
		readonly aisle?: Side,
		readonly digits?: number
	) {
		this.first = network === 'fixed' ? SIZE : 0;
	}

	/** @param parts ids of the groups it is made of, if it is a sum */
	group(id: string, parts?: readonly string[]): UnitGroup {
		const ids = parts ?? [id];
		const cells = this.partition.leaves.filter((l) => ids.includes(l.id)).flatMap((l) => l.cells);
		const edge = rim(cells, this.aisle);
		const share = (of: string) => this.counts.portions.find((p) => p.id === of)?.share ?? 0;
		return {
			id,
			network: this.network,
			units: cells.map((c) => this.first + c),
			edge: { ...edge, units: edge.cells.map((c) => this.first + c) },
			share: Math.round(ids.reduce((sum, p) => sum + share(p), 0) * 1e6) / 1e6,
			...(parts ? { parts } : {}),
			...(this.digits === undefined ? {} : { digits: this.digits })
		};
	}

	/** Groups that have units, the largest first and the rest last. */
	groups(): UnitGroup[] {
		return ranked(this.counts, this.residual)
			.filter((g) => g.units > 0)
			.map((g) => this.group(g.id));
	}

	/** Arranges the plate within a field. */
	set(field: Field, { gap = () => 0, lift = () => 0, dye: colour, x = 0 }: Stance = {}): Field {
		const { leaves, leafOf, alongColumns, alongRows } = this.partition;
		// Small groups stand closer together, or the plate would fall apart into crumbs.
		const room = (a: number, b: number) =>
			0.45 + 0.55 * Math.min(1, (Math.min(leaves[a]!.units, leaves[b]!.units) - 1) / 5);
		const between = (a: number, b: number) => {
			const g = gap(leaves[a]!.path, leaves[b]!.path);
			return g === GAP ? g * room(a, b) : g;
		};
		const piece = piecesOf(this.partition, between);
		const dx = pull(leaves.length, alongColumns, between, piece);
		const dz = pull(leaves.length, alongRows, between, piece);
		for (let cell = 0; cell < SIZE; cell++) {
			const unit = this.first + cell;
			const leaf = leafOf[cell]!;
			const { id } = leaves[leaf]!;
			const [cx, cz] = placeOf(cell);
			field.at.set([x + cx + dx[leaf]!, lift(id), cz - dz[leaf]!], unit * 3);
			field.dye.set(colour?.(id) ?? PLAIN, unit * DYE);
			field.present[unit] = 1;
		}
		return field;
	}

	/**
	 * Cuts the plate along its groups one after the other. Every step is an arrangement in
	 * which the groups so far are free and the rest is still one piece.
	 * @param free groups that are cut loose already
	 * @param base what everything else in the field looks like meanwhile
	 */
	reveal(
		order: readonly UnitGroup[],
		at: number,
		beat: number,
		free: readonly string[],
		stance: Stance & { hidden: (id: string) => Colour; colours: ReadonlyMap<string, string> },
		labels: LabelCue[],
		base: Field
	): Change[] {
		return order.flatMap((group, k) => {
			const shown = new Set([...free, ...order.slice(0, k + 1).map((g) => g.id)]);
			const field = makeField();
			copyField(base, field);
			this.set(field, {
				...stance,
				gap: (a, b) => (shown.has(a.at(-1)!) || shown.has(b.at(-1)!) ? GAP : 0),
				dye: (id) => (shown.has(id) ? full(stance.colours.get(id)) : stance.hidden(id))
			});
			const start = at + k * beat;
			labels.push({ group, from: start + 1 });
			return [travel(field.at, start, 1.5), dyeing(field.dye, start + 0.1, 0.9)];
		});
	}
}

/** A move from whatever is on show to a settled composition. */
export function passageTo(from: Field, to: Arrangement, seconds = 1.8): Passage {
	const groupOf = new Int16Array(CAPACITY).fill(-1);
	to.groups.forEach((g, k) => g.units.forEach((u) => (groupOf[u] = k)));
	return passage(from, to.field, seconds, groupOf);
}

/** Some groups raised in full colour, the others in haze. */
export function spotlight(
	ids: readonly string[],
	colours: ReadonlyMap<string, string>,
	colour?: (id: string) => Colour
): Stance {
	const raised = (path: readonly string[]) => ids.includes(path.at(-1)!);
	return {
		// Seen from above the front, a raised group would hide the edge of the one behind it.
		gap: (a, b) => (raised(a) !== raised(b) ? CLEAR : GAP),
		lift: (id) => (ids.includes(id) ? RAISED : 0),
		dye: (id) => (ids.includes(id) ? (colour?.(id) ?? full(colours.get(id))) : faded(colours.get(id)))
	};
}

/** Groups by size, with the unnamed rest always last. */
export function ranked(counts: Apportionment, residual?: string): Branch[] {
	return counts.portions
		.map((p, i) => ({ id: p.id, units: p.units, i }))
		.sort((a, b) => +(a.id === residual) - +(b.id === residual) || b.units - a.units || a.i - b.i)
		.map(({ id, units }) => ({ id, units }));
}

/** Puts groups with the same parent into one branch, in the order in which parents appear. */
export function gather(groups: readonly Branch[], parent: (id: string) => string, always = false): Branch[] {
	const parents = new Map<string, Branch[]>();
	for (const group of groups) {
		const id = parent(group.id);
		parents.set(id, [...(parents.get(id) ?? []), group]);
	}
	return [...parents].map(([id, members]) =>
		always || members.length > 1 ? branch(id, members) : members[0]!
	);
}

/** Middle of a place on a closed plate: metres right of its centre and towards the viewer. */
export function placeOf(cell: number): [number, number] {
	return [
		((cell % COLUMNS) - (COLUMNS - 1) / 2) * PITCH.x,
		((COLUMNS - 1) / 2 - Math.floor(cell / COLUMNS)) * PITCH.z
	];
}

/** 0 … 1 from the front left corner of a plate to its far right one. */
export const sweep = (unit: number) => {
	const [x, z] = placeOf(unit % SIZE);
	return (x / PITCH.x - 0.5 * (z / PITCH.z) + 6.75) / 13.5;
};

/** Every group apart from its neighbours. */
export const open = () => GAP;
/** Only the outermost groups apart, whatever they are made of. */
export const byParent = (a: readonly string[], b: readonly string[]) => (a[0] === b[0] ? 0 : GAP);
/** The colour of a group, or plain metal for one that has none. */
export const full = (hex?: string): Colour => (hex ? dye(hex, TINT) : PLAIN);
export const faded = (hex?: string): Colour => (hex ? dye(hex, 0.12, FADED) : [1, 1, 1, 0, FADED]);

/**
 * The second plate glides in from the far right, out of the paper, column by column, while
 * the first one moves aside. `both` is the field that has been reached then.
 */
export function arrival(both: Field, at: number): Change[] {
	const away = both.at.slice();
	for (let i = SIZE; i < CAPACITY; i++) away[i * 3] = away[i * 3]! + 2.1;
	const units = Array.from({ length: SIZE }, (_, i) => SIZE + i);
	const hidden = both.dye.slice();
	for (const i of units) hidden[i * DYE + DYE - 1] = 1;
	const enter = (i: number) => at + (i < SIZE ? 0.1 : 1 + (i % COLUMNS) * 0.11);
	return [
		{ kind: 'enter', at, units, from: away },
		dyeing(
			hidden,
			(i) => (i < SIZE ? at + 0.1 : 0),
			(i) => (i < SIZE ? 1.2 : 0)
		),
		travel(both.at, enter, (i) => (i < SIZE ? 2.4 : 2)),
		dyeing(both.dye, enter, 1.3)
	];
}

/** The other way round: the second plate leaves for the far right and the first takes the middle. */
export function departure(from: Field, alone: Field, at: number): Change[] {
	const away = alone.at.slice();
	const faint = alone.dye.slice();
	const units = Array.from({ length: SIZE }, (_, i) => SIZE + i);
	for (const i of units) {
		away.set(from.at.subarray(i * 3, i * 3 + 3), i * 3);
		away[i * 3] = away[i * 3]! + 2.1;
		faint.set(from.dye.subarray(i * DYE, i * DYE + DYE), i * DYE);
		faint[i * DYE + DYE - 1] = 1;
	}
	// The near columns of the second plate make room first, so the two never meet.
	const start = (i: number) => at + (i < SIZE ? 0.5 : (COLUMNS - 1 - (i % COLUMNS)) * 0.05);
	return [
		travel(away, start, 2.1),
		dyeing(faint, (i) => (i < SIZE ? at : start(i)), 1.3),
		{ kind: 'leave', at: at + 2.7, units }
	];
}

/**
 * The stretch of a group that faces out of the plate: on the side where most of it lies free,
 * and where that is even, on the side the group is closest to.
 */
export function rim(cells: readonly number[], aisle?: Side): { side: Side; cells: number[]; open: boolean } {
	const own = new Set(cells);
	const sides: [Side, (c: number, r: number) => boolean][] = [
		['right', (c) => c === COLUMNS - 1],
		['left', (c) => c === 0],
		['far', (_, r) => r === COLUMNS - 1],
		['near', (_, r) => r === 0]
	];
	let best: { side: Side; cells: number[]; open: boolean } | null = null;
	for (const [side, outermost] of sides) {
		const free = cells.filter((i) => outermost(i % COLUMNS, Math.floor(i / COLUMNS)));
		if (side !== aisle && free.length > (best?.cells.length ?? 0)) best = { side, cells: free, open: true };
	}
	if (best) return best;
	// Surrounded: the nearest rim, reached across the neighbours.
	const mean = (f: (i: number) => number) => cells.reduce((n, i) => n + f(i), 0) / Math.max(1, cells.length);
	const c = mean((i) => i % COLUMNS);
	const r = mean((i) => Math.floor(i / COLUMNS));
	const ways: [Side, number, number][] = [
		['right', COLUMNS - 1 - c, 1],
		['left', c, -1],
		['far', COLUMNS - 1 - r, COLUMNS],
		['near', r, -COLUMNS]
	];
	const [side, , step] = ways.filter(([s]) => s !== aisle).sort((a, b) => a[1] - b[1])[0]!;
	return { side, cells: cells.filter((i) => !own.has(i + step)), open: false };
}
