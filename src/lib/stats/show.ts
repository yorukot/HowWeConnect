/**
 * The compositions of "What we do online" and the moves between them.
 *
 * One idea runs through all of them: the hundred units are a single plate, and every table
 * is another way of cutting it. A unit never changes its place on the plate; pieces part,
 * rise and close again, so each discovery is already there in the picture before it.
 * Between two unrelated tables the plate closes and loses its colour, because nobody
 * measured which drive of one table is which drive of the next. Applications of one company
 * are a real relation: they are cut apart last and lie next to each other, so their pieces
 * only have to close up to become the company.
 *
 * Nothing here knows a particular figure, or how many groups there are.
 */
import { apportion, type Apportionment, type Share } from './apportion';
import { type Act, type Change, dyeing, finish, makeAct, type Passage, play, travel } from './choreography';
import { dyeFamilies, PLAIN } from './dyes';
import { CAPACITY, copyField, type Field, makeField, PITCH, UNIT } from './field';
import { sourceOf } from './floor';
import { branch, mirror, partition } from './partition';
import {
	AISLE,
	type Arrangement,
	arrival,
	type Bundle,
	byParent,
	faded,
	full,
	GAP,
	gather,
	type LabelCue,
	type Network,
	open,
	passageTo,
	Plate,
	RAISED,
	ranked,
	SIZE,
	spotlight,
	type Stance,
	sweep,
	type UnitGroup
} from './plate';

export type { Arrangement, Bundle, LabelCue, Network, Side, UnitGroup } from './plate';

export interface MixData {
	/** Kinds of content on mobile networks. */
	readonly content: readonly Share[];
	/** The kinds that are introduced first, as one group. */
	readonly lead: Bundle;
	/** Applications on mobile and on fixed networks. */
	readonly mobile: readonly Share[];
	readonly fixed: readonly Share[];
	/** Company behind each application. */
	readonly owners: Readonly<Record<string, string>>;
	/** Id of the group that holds everything a table does not name. */
	readonly residual: string;
	/** Size of the last digit of the shares, in percentage points. */
	readonly precision?: number;
	/** Decimals of the shares named beside the drives; a small group has one if nothing is given. */
	readonly digits?: Readonly<Partial<Record<Table, number>>>;
	/** What is set side by side at the end; the widest differences if not given. */
	readonly compared?: readonly Bundle[];
}

export type SceneId = 'matrix' | 'lead' | 'content' | 'apps' | 'owners' | 'compare' | 'closing';

/** What can be looked at in free exploration. */
export interface Look {
	by: 'plain' | 'content' | 'apps' | 'owners';
	network: Network | 'both';
	/** Groups brought forward; the others step back. */
	focus?: readonly string[];
}

type Table = 'content' | Network;

/** The network itself if the source has the table for it, or the one it has every table for. */
export const onOffer = (by: Look['by'], network: Look['network']): Look['network'] =>
	by === 'plain' || NETWORKS[by].includes(network) ? network : 'mobile';

/** Networks for which the source has a table, and which can be set side by side. */
export const NETWORKS: Readonly<Record<Exclude<Look['by'], 'plain'>, readonly Look['network'][]>> = {
	content: ['mobile'],
	apps: ['mobile', 'fixed', 'both'],
	owners: ['mobile', 'fixed']
};

/** Columns of a plate that one layer of a stack fills are two by two. */
const COLUMNS = 10;
/** What is left between the pieces of one company for a moment, before they close. */
const SEAM = 0.026;
/** Seconds between two groups of a table, and for each comparison. */
const BEAT = 0.4;
const SPELL = 3.8;
/** With two plates on show, only groups of so many drives are named; a table names all of them. */
const NAMED = 6;

export class Show {
	readonly counts: Record<Table, Apportionment>;
	/** Bundles compared at the end, in the order in which they are shown. */
	readonly compared: readonly Bundle[];
	readonly #data: MixData;
	readonly #colours: Record<'content' | 'apps', Map<string, string>>;
	readonly #plates = new Map<Table, Plate>();
	#apart = 0;
	readonly #acts = new Map<SceneId, { act: Act; labels: LabelCue[] }>();

	constructor(data: MixData) {
		this.#data = data;
		const { residual, precision } = data;
		const count = (table: Table) => apportion(data[table], SIZE, { residual, precision });
		this.counts = { content: count('content'), mobile: count('mobile'), fixed: count('fixed') };
		this.compared =
			data.compared ?? mostDifferent(data.mobile, data.fixed, residual).map((id) => ({ id, members: [id] }));
		this.#colours = this.#dyes();
	}

	// ── Groups ────────────────────────────────────────────────────────────────

	/** The company behind an application; one that has none given stands for itself. */
	owner(app: string): string {
		return this.#data.owners[app] ?? app;
	}

	#dyes() {
		const { content, lead, mobile, fixed, residual } = this.#data;
		const kinds = content.filter((s) => s.id !== residual && !lead.members.includes(s.id));
		const largest = new Map<string, number>();
		const families = new Map<string, string[]>();
		for (const { id, share } of [...mobile, ...fixed]) {
			if (id === residual) continue;
			if (!largest.has(id)) families.set(this.owner(id), [...(families.get(this.owner(id)) ?? []), id]);
			largest.set(id, Math.max(largest.get(id) ?? 0, share ?? 0));
		}
		const weight = (ids: string[]) => ids.reduce((sum, id) => sum + largest.get(id)!, 0);
		const ordered = [...families.values()]
			.map((ids) => ids.sort((a, b) => largest.get(b)! - largest.get(a)!))
			.sort((a, b) => weight(b) - weight(a));
		return {
			content: dyeFamilies(
				[lead.members, ...kinds.map((s) => [s.id])],
				['blue', 'teal', 'ochre', 'plum', 'slate']
			),
			apps: dyeFamilies(ordered)
		};
	}

	#plate(table: Table): Plate {
		let plate = this.#plates.get(table);
		if (plate) return plate;
		const { residual } = this.#data;
		const groups = ranked(this.counts[table], residual);
		const { lead } = this.#data;
		const bundles =
			table === 'content'
				? gather(groups, (id) => (lead.members.includes(id) ? lead.id : 'rest'), true)
				: gather(groups, (id) => this.owner(id));
		// The named groups of a network lie on its left and the unnamed rest on its right. The
		// plate of fixed networks is the mirror image, so that when both are on show the names
		// of either stand outside the pair.
		const cut = partition(branch('plate', bundles), {
			cell: [PITCH.x, PITCH.z],
			facing: table !== 'content'
		});
		plate = new Plate(
			table === 'fixed' ? mirror(cut) : cut,
			this.counts[table],
			table === 'fixed' ? 'fixed' : 'mobile',
			residual,
			table === 'content' ? undefined : table === 'fixed' ? 'left' : 'right',
			this.#data.digits?.[table]
		);
		this.#plates.set(table, plate);
		return plate;
	}

	/** Companies with all their applications, the largest first and the rest last. */
	#companies(plate: Plate): UnitGroup[] {
		const { residual } = this.#data;
		return gather(
			ranked(plate.counts, residual).filter((g) => g.units > 0),
			(id) => this.owner(id),
			true
		)
			.map((b) =>
				plate.group(
					b.id,
					b.children!.map((c) => c.id)
				)
			)
			.sort((a, b) => +(a.id === residual) - +(b.id === residual) || b.units.length - a.units.length);
	}

	/** The three largest named groups. */
	#largest(groups: readonly UnitGroup[]): UnitGroup[] {
		return groups.filter((g) => g.id !== this.#data.residual).slice(0, 3);
	}

	// ── Placing ───────────────────────────────────────────────────────────────

	/** Distance of each plate from the middle of the floor when both are on show. */
	get apart(): number {
		return (this.#apart ||= Math.max(this.#reach('mobile'), this.#reach('fixed')) + AISLE / 2);
	}

	/** Half the width of a plate when it is fully open. */
	#reach(table: Network): number {
		const plate = this.#plate(table);
		const { at } = plate.set(makeField(), { gap: open });
		let reach = 0;
		for (let i = plate.first; i < plate.first + SIZE; i++) reach = Math.max(reach, Math.abs(at[i * 3]!));
		return reach + UNIT.width / 2;
	}

	#plain(): Field {
		return this.#plate('mobile').set(makeField());
	}

	/** Both plates side by side, the first one on the left. */
	#pair(stance: (network: Network) => Stance): Field {
		const field = makeField();
		for (const network of ['mobile', 'fixed'] as const)
			this.#plate(network).set(field, {
				...stance(network),
				x: network === 'fixed' ? this.apart : -this.apart
			});
		return field;
	}

	// ── Scenes ────────────────────────────────────────────────────────────────

	#scene(scene: SceneId) {
		let known = this.#acts.get(scene);
		if (!known) {
			const labels: LabelCue[] = [];
			const build: Record<SceneId, (labels: LabelCue[]) => Act> = {
				matrix: () => this.#dealOut(),
				lead: (l) => this.#introduce(l),
				content: (l) => this.#separate(l),
				apps: (l) => this.#recut(l),
				owners: (l) => this.#unite(l),
				compare: (l) => this.#compare(l),
				closing: () => this.#settle()
			};
			const act = build[scene](labels);
			const ofApps = scene === 'apps' || scene === 'owners' || scene === 'compare';
			known = { act, labels: ofApps ? labels.map((cue) => this.#unnamed(cue)) : labels };
			this.#acts.set(scene, known);
		}
		return known;
	}

	/** Between apps, the largest group is all the others: its name says so instead of "other". */
	#unnamed(cue: LabelCue): LabelCue {
		const { residual } = this.#data;
		if (cue.group.id !== residual) return cue;
		return { ...cue, group: { ...cue.group, id: `${residual}-apps`, parts: [residual] } };
	}

	act(scene: SceneId): Act {
		return this.#scene(scene).act;
	}

	/** The units at a moment of a scene. Pure: the same time always gives the same field. */
	sample(scene: SceneId, time: number, out: Field): Field {
		return play(this.act(scene), time, out);
	}

	/** Names to show in a scene, and when. */
	labels(scene: SceneId): readonly LabelCue[] {
		return this.#scene(scene).labels;
	}

	/**
	 * Layer by layer the drives slide off the first block, and every layer of two by two
	 * becomes one tile of the plate. The nearest tiles are laid first, in winding rows, so no
	 * layer has to cross another. These paths depend on no data; a test makes sure that the
	 * layers stay clear of each other.
	 */
	#dealOut(): Act {
		const end = this.#plain();
		const from = makeField();
		copyField(end, from);
		const layerOf = new Int16Array(CAPACITY);
		for (let unit = 0; unit < SIZE; unit++) {
			const [c, r] = [unit % COLUMNS, Math.floor(unit / COLUMNS)];
			const row = Math.floor(r / 2);
			const along = Math.floor(c / 2);
			const layer = row * (COLUMNS / 2) + (row % 2 ? COLUMNS / 2 - 1 - along : along);
			layerOf[unit] = layer;
			from.at.set(sourceOf(layer, c % 2, r % 2), unit * 3);
		}
		const move = travel(
			end.at,
			(i) => 0.5 + layerOf[i]! * 0.21,
			(i) => 2 - layerOf[i]! * 0.012,
			0.6
		);
		return makeAct(from, [move], 0.6);
	}

	/** The groups introduced first rise out of the plate as one, then part. */
	#introduce(labels: LabelCue[]): Act {
		const { lead } = this.#data;
		const plate = this.#plate('content');
		const colours = this.#colours.content;
		const inLead = (id: string) => lead.members.includes(id);
		const lift = (id: string) => (inLead(id) ? RAISED : 0);
		const from = plate.set(makeField());
		const one = plate.set(makeField(), {
			lift,
			gap: (a, b) => (a[0] !== b[0] ? GAP : 0),
			dye: (id) => (inLead(id) ? full(colours.get(lead.members[0]!)) : faded())
		});
		const two = plate.set(makeField(), {
			lift,
			gap: (a, b) => (a[0] !== b[0] || a[0] === lead.id ? GAP : 0),
			dye: (id) => (inLead(id) ? full(colours.get(id)) : faded())
		});
		const parted = 5.6;
		labels.push({ group: plate.group(lead.id, lead.members), from: 2.6, to: parted, sum: true });
		for (const id of lead.members) labels.push({ group: plate.group(id), from: parted + 1 });
		return makeAct(
			from,
			[
				dyeing(one.dye, (i) => 0.3 + sweep(i) * 0.9, 1.1),
				travel(one.at, 1.3, 2.1),
				travel(two.at, parted, 1.6),
				dyeing(two.dye, parted, 1.2)
			],
			0.4
		);
	}

	/** Everything else parts group by group, the largest first. */
	#separate(labels: LabelCue[]): Act {
		const { lead } = this.#data;
		const plate = this.#plate('content');
		const from = finish(this.act('lead'));
		const groups = plate.groups();
		const inLead = (id: string) => lead.members.includes(id);
		for (const group of groups) if (inLead(group.id)) labels.push({ group, from: 0 });
		const changes = plate.reveal(
			groups.filter((g) => !inLead(g.id)),
			0.5,
			BEAT,
			lead.members,
			{ lift: (id) => (inLead(id) ? RAISED : 0), hidden: () => faded(), colours: this.#colours.content },
			labels,
			from
		);
		return makeAct(from, changes, 0.4);
	}

	/** The plate closes, turns back into plain metal, and is cut along the applications. */
	#recut(labels: LabelCue[]): Act {
		const plate = this.#plate('mobile');
		const from = finish(this.act('content'));
		const plain = this.#plain();
		const groups = plate.groups();
		const start = 3.2;
		const changes: Change[] = [
			dyeing(plain.dye, (i) => 0.1 + sweep(i) * 0.9, 1.1),
			travel(plain.at, 0.5, 1.7),
			...plate.reveal(
				groups,
				start,
				BEAT * 0.85,
				[],
				{ hidden: () => PLAIN, colours: this.#colours.apps },
				labels,
				plain
			)
		];
		const settled = start + groups.length * BEAT * 0.85 + 1.8;
		const top = this.#largest(groups).map((g) => g.id);
		const last = plate.set(makeField(), spotlight(top, this.#colours.apps));
		changes.push(travel(last.at, settled, 1.6), dyeing(last.dye, settled, 1.2));
		labels.push({ group: plate.group('largest', top), from: settled + 1, sum: true });
		return makeAct(from, changes, 0.4);
	}

	/** Pieces of one company are lifted out, close up and become one; then all the others. */
	#unite(labels: LabelCue[]): Act {
		const plate = this.#plate('mobile');
		const from = finish(this.act('apps'));
		const colours = this.#colours.apps;
		const companies = this.#companies(plate);
		const family = companies.find((g) => g.parts!.length > 1);
		const parts = family?.parts ?? [];
		const ofCompany = (id: string) =>
			full(colours.get(companies.find((g) => g.parts!.includes(id))!.parts![0]!));
		const inFamily = (id: string) => parts.includes(id);
		const stage = (stance: Stance) => plate.set(makeField(), stance);
		const high = (id: string) => (inFamily(id) ? RAISED * 1.4 : 0);
		const ownColour = (id: string) => (inFamily(id) ? full(colours.get(id)) : faded(colours.get(id)));
		const changes: Change[] = [];
		const move = (to: Field, at: number, lasts: number) =>
			changes.push(travel(to.at, at, lasts), dyeing(to.dye, at, lasts * 0.75));

		const [gathering, merging, others, last] = [2.2, 4.8, 7.4, 10.2];
		move(stage({ gap: open, lift: high, dye: ownColour }), 0.2, 1.6);
		move(stage({ gap: (a, b) => (a[0] === b[0] ? SEAM : GAP), lift: high, dye: ownColour }), gathering, 1.8);
		move(
			stage({
				gap: (a, b) => (a[0] === b[0] ? 0 : GAP),
				lift: high,
				dye: (id) => (inFamily(id) ? ofCompany(id) : faded(colours.get(id)))
			}),
			merging,
			1.5
		);
		for (const id of parts) labels.push({ group: plate.group(id), from: 0.8, to: merging + 0.2 });
		if (family) labels.push({ group: family, from: merging + 1 });

		move(stage({ gap: byParent, dye: ofCompany }), others, 1.6);
		for (const group of companies) if (group !== family) labels.push({ group, from: others + 0.9 });

		const top = this.#largest(companies).flatMap((g) => g.parts!);
		move(stage({ ...spotlight(top, this.#colours.apps, ofCompany), gap: byParent }), last, 1.6);
		labels.push({ group: plate.group('largest', top), from: last + 1, sum: true });
		return makeAct(from, changes, 0.4);
	}

	/** The plate moves aside, a second one of the same size arrives, and both are compared. */
	#compare(labels: LabelCue[]): Act {
		const from = finish(this.act('owners'));
		const mobile = this.#plate('mobile');
		const fixed = this.#plate('fixed');
		const colours = this.#colours.apps;
		const all = (id: string) => full(colours.get(id));
		const both = this.#pair((n) => (n === 'mobile' ? { gap: open, dye: all } : {}));

		const changes = arrival(both, 0.2);
		for (const group of mobile.groups()) labels.push({ group, from: 2.4 });

		const cut = 4.6;
		const groups = fixed.groups();
		const beat = BEAT * 0.5;
		changes.push(
			...fixed.reveal(groups, cut, beat, [], { x: this.apart, hidden: () => PLAIN, colours }, labels, both)
		);
		let at = cut + groups.length * beat + 2.6;
		// The small groups stay without a name, and from then on only the compared ones have one.
		const named = labels.filter(({ group }) => group.units.length >= NAMED);
		labels.splice(
			0,
			labels.length,
			...(this.compared.length ? named.map((cue) => ({ ...cue, to: at })) : named)
		);
		for (const { id, members } of this.compared) {
			// Apps that are added up have one colour, so that one name can stand for all of them.
			const one = full(colours.get(members[0]!));
			const field = this.#pair(() => spotlight(members, colours, () => one));
			changes.push(travel(field.at, at, 1.5), dyeing(field.dye, at, 1.1));
			for (const plate of [mobile, fixed])
				labels.push({ group: plate.group(id, members), from: at + 0.8, to: at + SPELL, sum: true });
			at += SPELL;
		}
		return makeAct(from, changes, 0.4);
	}

	/** Both plates close and are hard drives again. */
	#settle(): Act {
		const plain = this.#pair(() => ({}));
		const wave = (i: number) => (plain.at[i * 3]! + 1.6) * 0.35;
		return makeAct(
			finish(this.act('compare')),
			[dyeing(plain.dye, (i) => 0.2 + wave(i), 1.4), travel(plain.at, 0.4, 2.4)],
			0.6
		);
	}

	// ── Free exploration ──────────────────────────────────────────────────────

	/** A settled composition for any choice of table, network and focus. */
	arrange({ by, network: wanted, focus = [] }: Look): Arrangement {
		const network = onOffer(by, wanted);
		const networks: Network[] = network === 'both' ? ['mobile', 'fixed'] : [network];
		const field = makeField();
		const groups: UnitGroup[] = [];
		for (const n of networks) {
			const x = networks.length > 1 ? (n === 'fixed' ? this.apart : -this.apart) : 0;
			const plate = this.#plate(by === 'content' ? 'content' : n);
			if (by === 'plain') {
				plate.set(field, { x });
				continue;
			}
			const own = by === 'owners' ? this.#companies(plate) : plate.groups();
			groups.push(...own);
			const company = (id: string) => own.find((g) => g.id === id || g.parts?.includes(id))!;
			const inFocus = (id: string) => focus.includes(id) || focus.includes(company(id).id);
			const colours = by === 'content' ? this.#colours.content : this.#colours.apps;
			// A company in focus shows the applications it is made of.
			const colour = (id: string) =>
				colours.get(by === 'owners' && !inFocus(id) ? company(id).parts![0]! : id);
			plate.set(field, {
				x,
				gap: (a, b) => (by !== 'owners' || a[0] !== b[0] ? GAP : focus.includes(a[0]!) ? SEAM : 0),
				lift: (id) => (inFocus(id) ? RAISED : 0),
				dye: (id) => (!focus.length || inFocus(id) ? full(colour(id)) : faded(colour(id)))
			});
		}
		return { field, groups };
	}

	/** A move from whatever is on show to a settled composition. */
	passage(from: Field, to: Arrangement, seconds = 1.8): Passage {
		return passageTo(from, to, seconds);
	}
}

/** The applications whose share grows and shrinks most from the first table to the second. */
export function mostDifferent(a: readonly Share[], b: readonly Share[], residual: string): string[] {
	const both = a.flatMap(({ id, share }) => {
		const other = b.find((s) => s.id === id)?.share;
		return id === residual || !share || !other ? [] : [{ id, more: other - share }];
	});
	both.sort((x, y) => y.more - x.more);
	return [...new Set([both[0], both.at(-1)].flatMap((d) => (d ? [d.id] : [])))];
}
