/**
 * The compositions of "Who is using it?".
 *
 * The same hundred drives as before, now cut along other tables. Each table counts something
 * else, so between two of them the plate always closes and becomes plain metal again.
 *
 * What the drives cannot show is described by four numbers from 0 to 1 beside them: a
 * hundred people behind the plates, and the division of every drive into ten blocks for a
 * share that is smaller than one drive.
 */
import { apportion, type Share } from './apportion';
import { type Act, type Change, dyeing, finish, makeAct, type Passage, play, travel } from './choreography';
import { BLOCKS, LEAD, outermost } from './blocks';
import { DYES } from './dyes';
import { CAPACITY, copyField, DYE, type Field, makeField, PITCH } from './field';
import { branch, type Branch, mirror, partition } from './partition';
import {
	AISLE,
	type Arrangement,
	arrival,
	departure,
	faded,
	full,
	GAP,
	type LabelCue,
	open,
	passageTo,
	Plate,
	RAISED,
	SIZE,
	spotlight,
	type Stance,
	sweep,
	type UnitGroup
} from './plate';
import { smoothstep } from '../world/math';

/** A published table with what is needed to share it out among units. */
export interface Table {
	readonly shares: readonly Share[];
	/** Units that stand for the whole. */
	readonly units: number;
	/** Decimals the source prints. */
	readonly digits: number;
}

export interface UsersData {
	/** Of all people. */
	readonly people: Table;
	/** Of all connections on mobile networks, and of the SIM cards of one country. */
	readonly connections: Table;
	readonly sims: Table;
	/** Of that country's mobile data, in thousandths. */
	readonly data: Table;
	/** Of the requests to one network: for pages, and for files of any kind. */
	readonly pages: Table;
	readonly files: Table;
	/** Of the requests of AI crawlers, by what they are for. */
	readonly crawlers: Table;
}

type TableId = keyof UsersData;
type Cut = Exclude<TableId, 'people' | 'data'>;

const TABLES: Readonly<Record<TableId, string>> = {
	people: 'people-online',
	connections: 'mobile-connections',
	sims: 'belgium-sims',
	data: 'belgium-data',
	pages: 'page-requests',
	files: 'all-requests',
	crawlers: 'crawler-purpose'
};

interface Distribution {
	readonly shares: readonly (readonly (string | number)[])[];
	readonly units: number;
	readonly digits: number;
}

/** The tables as they come from the data file. */
export function usersData(distributions: Readonly<Record<string, Distribution>>): UsersData {
	const read = (id: TableId): Table => {
		const { shares, units, digits } = distributions[TABLES[id]]!;
		return {
			shares: shares.map(([name, share]) => ({
				// Machines that ask for files are bots, unlike those with a SIM card.
				id: id === 'files' && name === 'machines' ? 'bots' : String(name),
				share: Number(share)
			})),
			units,
			digits
		};
	};
	return {
		people: read('people'),
		connections: read('connections'),
		sims: read('sims'),
		data: read('data'),
		pages: read('pages'),
		files: read('files'),
		crawlers: read('crawlers')
	};
}

const counted = ({ shares, units, digits }: Table) => apportion(shares, units, { precision: 10 ** -digits });

/**
 * What can be looked at in free exploration; `both` is pages and files side by side, and
 * `data` the thousand blocks.
 */
export interface UsersLook {
	by: 'plain' | TableId | 'both';
	/** Groups brought forward, by their own id or that of their parent; the others step back. */
	focus?: readonly string[];
}

export type UsersSceneId = 'people' | 'connections' | 'quiet' | 'pages' | 'counting' | 'crawlers';

/** What stands beside the drives, or takes their place; every number from 0 to 1. */
export interface UsersWorld {
	/** People who have arrived: 0 none, 1 all hundred. */
	crowd: number;
	/** How far those who are not online have turned pale and stepped back. */
	offline: number;
	/** Drives divided into ten blocks each: 0 all whole; up to `LEAD` only the first; 1 all. */
	split: number;
	/** How far the blocks that stand for the machines' data have risen and taken their colour. */
	lit: number;
}

const PERSONAL = DYES.blue[0];
const THINGS = DYES.amber[0];
const [BOTS, LIGHT, DEEP] = DYES.orange;

/** Space needed around a drive whose blocks have moved apart, in both directions. */
const SPREAD = { x: 1 + 0.02 / PITCH.x, z: 1 + 0.042 / PITCH.z };

export class Users {
	/** Of a hundred people. */
	readonly online: number;
	/** Blocks that light up: the number of the drive times ten, plus the block's own. */
	readonly lit: readonly number[];
	/** Distance of each plate from the middle of the floor when both are on show. */
	readonly apart: number;
	readonly #data: UsersData;
	/** What the part before has left on the floor. */
	readonly start: Field;
	readonly #plates = new Map<Cut, Plate>();
	readonly #acts = new Map<UsersSceneId, { act: Act; labels: LabelCue[] }>();

	constructor(data: UsersData, start: Field) {
		this.#data = data;
		this.start = start;
		this.online = counted(data.people).portions[0]!.units;
		const machines = counted(data.data).portions[0]!.units;
		this.lit = Array.from({ length: machines }, (_, i) => outermost(i));
		this.apart = 5 * PITCH.x + GAP + AISLE / 2;
	}

	#plate(table: Cut): Plate {
		let plate = this.#plates.get(table);
		if (plate) return plate;
		const counts = counted(this.#data[table]);
		const leaf = (id: string): Branch => ({ id, units: counts.portions.find((p) => p.id === id)!.units });
		const ids = counts.portions.map((p) => p.id);
		const people: string[] = ids.filter((id) => id === 'people' || id === 'personal');
		const rest = ids.filter((id) => !people.includes(id)).map(leaf);
		rest.sort((a, b) => b.units - a.units);
		// Where bots are compared with people, the bots lie on the outer side of the pair.
		const pair = table === 'pages' || table === 'files';
		const machines = rest.length > 1 && people.length ? [branch('bots', rest)] : rest;
		const cut = partition(
			branch('plate', pair ? [...machines, ...people.map(leaf)] : [...people.map(leaf), ...machines]),
			{ cell: [PITCH.x, PITCH.z], facing: pair }
		);
		const second = table === 'files';
		plate = new Plate(
			second ? mirror(cut) : cut,
			counts,
			second ? 'fixed' : 'mobile',
			undefined,
			pair ? (second ? 'left' : 'right') : undefined,
			this.#data[table].digits
		);
		this.#plates.set(table, plate);
		return plate;
	}

	/** One closed, plain plate in the middle of the floor. */
	#plain(): Field {
		return this.#plate('connections').set(makeField());
	}

	/** Every drive with the space its ten blocks will need. */
	#loose(): Field {
		const field = this.#plain();
		for (let i = 0; i < SIZE; i++) {
			field.at[i * 3]! *= SPREAD.x;
			field.at[i * 3 + 2]! *= SPREAD.z;
		}
		return field;
	}

	#scene(scene: UsersSceneId) {
		let known = this.#acts.get(scene);
		if (!known) {
			const labels: LabelCue[] = [];
			const build: Record<UsersSceneId, (labels: LabelCue[]) => Act> = {
				people: () => this.#gather(),
				connections: (l) => this.#connect(l),
				quiet: (l) => this.#divide(l),
				pages: (l) => this.#request(l),
				counting: (l) => this.#count(l),
				crawlers: (l) => this.#crawl(l)
			};
			known = { act: build[scene](labels), labels };
			this.#acts.set(scene, known);
		}
		return known;
	}

	act(scene: UsersSceneId): Act {
		return this.#scene(scene).act;
	}

	labels(scene: UsersSceneId): readonly LabelCue[] {
		return this.#scene(scene).labels;
	}

	/** The drives at a moment of a scene. Pure: the same time always gives the same field. */
	sample(scene: UsersSceneId, time: number, out: Field): Field {
		return play(this.act(scene), time, out);
	}

	/** The drives make way for the people: both plates fade into the paper. */
	#gather(): Act {
		const { dye, present } = this.start;
		const faint = dye.slice();
		for (let i = 0; i < CAPACITY; i++) faint[i * DYE + DYE - 1] = 1;
		const units = [...present.keys()].filter((i) => present[i]! > 0.5);
		const changes: Change[] = [
			dyeing(faint, (i) => 0.3 + sweep(i) * 0.5, 1.1),
			{ kind: 'leave', at: 2, units }
		];
		return { ...makeAct(this.start, changes), duration: DURATION.people };
	}

	/** The plain plate, with whatever else is on show left where it is. */
	#alone(from: Field): Field {
		const field = makeField();
		copyField(from, field);
		return this.#plate('connections').set(field);
	}

	/** One plate comes back; then personal connections and machines part, and the machines rise. */
	#connect(labels: LabelCue[]): Act {
		const plate = this.#plate('connections');
		const plain = this.#plain();
		const units = [...plain.present.keys()].filter((i) => plain.present[i]! > 0.5);
		const changes: Change[] = [
			{ kind: 'enter', at: 0.7, units, from: plain.at },
			dyeing(plain.dye, (i) => 0.9 + sweep(i) * 0.6, 1.3),
			...this.#part(plate, 5.6, { personal: PERSONAL, machines: THINGS }, ['machines'], labels)
		];
		return { ...makeAct(finish(this.act('people')), changes), duration: DURATION.connections };
	}

	/** Cuts a plate along its outermost groups; some of them rise a moment later. */
	#part(
		plate: Plate,
		at: number,
		colours: Readonly<Record<string, string>>,
		raised: readonly string[],
		labels: LabelCue[],
		{ haze = false, to }: { haze?: boolean; to?: number } = {}
	): Change[] {
		const parent = (id: string) => plate.partition.leaves.find((l) => l.id === id)!.path[0]!;
		const colour = (id: string) =>
			haze && !raised.includes(parent(id)) ? faded(colours[parent(id)]) : full(colours[parent(id)]);
		const gap: Stance['gap'] = (a, b) => (a[0] === b[0] ? 0 : GAP * 1.3);
		const flat = plate.set(makeField(), { gap });
		const high = plate.set(makeField(), {
			gap,
			lift: (id) => (raised.includes(parent(id)) ? RAISED : 0)
		});
		const dye = plate.set(makeField(), { dye: colour }).dye;
		for (const group of this.#outer(plate)) labels.push({ group, from: at + 1.2, to });
		return [
			dyeing(dye, (i) => at + sweep(i) * 0.5, 1.1),
			travel(flat.at, at, 1.5),
			travel(high.at, at + 0.9, 1.6)
		];
	}

	#outer(plate: Plate) {
		const parents = new Map<string, string[]>();
		for (const { id, path } of plate.partition.leaves)
			parents.set(path[0]!, [...(parents.get(path[0]!) ?? []), id]);
		return [...parents].map(([id, ids]) => (ids.length > 1 ? plate.group(id, ids) : plate.group(id)));
	}

	/** Another base: forty cards of a hundred. And another: three blocks of a thousand. */
	#divide(labels: LabelCue[]): Act {
		const { from, cut, close, loosen, lit } = QUIET;
		const plain = this.#plain();
		const loose = this.#loose();
		const colours = { personal: PERSONAL, machines: THINGS };
		const plate = this.#plate('sims');
		const changes: Change[] = [
			dyeing(plain.dye, (i) => from + sweep(i) * 0.4, 1),
			travel(plain.at, from + 0.2, 1.6),
			...this.#part(plate, cut, colours, ['machines'], labels, { haze: true, to: close }),
			dyeing(plain.dye, (i) => close + sweep(i) * 0.4, 1),
			travel(plain.at, close + 0.2, 1.6),
			travel(loose.at, loosen, 1.6)
		];
		const unit = Math.floor(this.lit[0]! / BLOCKS);
		const units = [...new Set(this.lit.map((b) => Math.floor(b / BLOCKS)))];
		const { digits } = this.#data.data;
		const { id, share } = this.#data.data.shares[0]!;
		labels.push({
			group: {
				id,
				network: 'mobile',
				units,
				share: share ?? 0,
				digits,
				edge: { side: 'right', units: [unit], open: true }
			},
			from: lit + 0.8
		});
		return { ...makeAct(finish(this.act('connections')), changes), duration: DURATION.quiet };
	}

	/** Blocks become drives, the drives one plate; then machines, people, and three kinds of bots. */
	#request(labels: LabelCue[]): Act {
		const plate = this.#plate('pages');
		const plain = this.#plain();
		const apart = 8.4;
		const bots = plate.partition.leaves.filter((l) => l.path.length > 1).map((l) => l.id);
		const colours = { people: PERSONAL, bots: BOTS };
		const changes: Change[] = [
			travel(plain.at, 2.6, 1.6),
			...this.#part(plate, 5, colours, ['bots'], labels)
		];
		labels.forEach((cue, i) => {
			if (cue.group.parts) labels[i] = { ...cue, to: apart };
		});
		const kinds = plate.set(makeField(), {
			gap: (a, b) => (a[0] === b[0] ? GAP : GAP * 1.3),
			lift: (id) => (bots.includes(id) ? RAISED : 0),
			dye: (id) => full(bots.includes(id) ? this.#tone(bots, id) : PERSONAL)
		});
		changes.push(travel(kinds.at, apart, 1.6), dyeing(kinds.dye, apart, 1.2));
		for (const id of bots) labels.push({ group: plate.group(id), from: apart + 1.1 });
		return { ...makeAct(finish(this.act('quiet')), changes), duration: DURATION.pages };
	}

	/** A settled composition for any table. */
	arrange({ by, focus = [] }: UsersLook): Arrangement {
		const field = makeField();
		if (by === 'plain') return { field: this.#plate('connections').set(field), groups: [] };
		if (by === 'people') return { field: finish(this.act('people')), groups: [] };
		if (by === 'data')
			return { field: finish(this.act('quiet')), groups: [this.labels('quiet').at(-1)!.group] };
		const groups: UnitGroup[] = [];
		for (const table of by === 'both' ? (['pages', 'files'] as const) : [by]) {
			const plate = this.#plate(table);
			const ids = plate.partition.leaves.map((l) => l.id);
			const bots = ids.filter((id) => id !== 'people');
			const parent = (id: string) => plate.partition.leaves.find((l) => l.id === id)!.path[0]!;
			const inFocus = (id: string) => focus.includes(id) || focus.includes(parent(id));
			// Side by side both tables show what they have in common: machines and people.
			const colour = (id: string) =>
				id === 'people' || id === 'personal'
					? PERSONAL
					: table === 'connections' || table === 'sims'
						? THINGS
						: by === 'both'
							? BOTS
							: this.#tone(bots, id);
			groups.push(...(by === 'both' ? this.#outer(plate) : plate.groups()));
			plate.set(field, {
				x: by === 'both' ? (table === 'files' ? this.apart : -this.apart) : 0,
				gap: (a, b) => (by === 'both' && a[0] === b[0] ? 0 : GAP),
				lift: (id) => (inFocus(id) ? RAISED : 0),
				dye: (id) => (!focus.length || inFocus(id) ? full(colour(id)) : faded(colour(id)))
			});
		}
		return { field, groups };
	}

	/** A move from whatever is on show, also in the part before, to a settled composition. */
	passage(from: Field, to: Arrangement, seconds?: number): Passage {
		return passageTo(from, to, seconds);
	}

	/** Shades of one colour: the largest, the second, and the smallest the deepest. */
	#tone(ids: readonly string[], id: string): string {
		const i = ids.indexOf(id);
		return i === 0 ? BOTS : i === ids.length - 1 ? DEEP : LIGHT;
	}

	/** The same network, counted in two ways, side by side. */
	#count(labels: LabelCue[]): Act {
		const pages = this.#plate('pages');
		const files = this.#plate('files');
		const isBot = (id: string) => id !== 'people';
		const stance: Stance = {
			gap: (a, b) => (a[0] === b[0] ? 0 : GAP * 1.3),
			lift: (id) => (isBot(id) ? RAISED : 0),
			dye: (id) => full(isBot(id) ? BOTS : PERSONAL)
		};
		const both = pages.set(makeField(), { ...stance, x: -this.apart });
		files.set(both, { x: this.apart });
		const changes = arrival(both, 0.3);
		for (const group of this.#outer(pages)) labels.push({ group, from: 2.6 });
		const cut = makeField();
		copyField(both, cut);
		files.set(cut, { ...stance, x: this.apart });
		const flat = cut.at.slice();
		for (let i = SIZE; i < CAPACITY; i++) flat[i * 3 + 1] = 0;
		const at = 5;
		changes.push(
			dyeing(cut.dye, (i) => at + (1 - sweep(i)) * 0.5, 1.1),
			travel(flat, at, 1.5),
			travel(cut.at, at + 0.9, 1.6)
		);
		for (const group of this.#outer(files)) labels.push({ group, from: at + 1.2 });
		return { ...makeAct(finish(this.act('pages')), changes), duration: DURATION.counting };
	}

	/** One plate again, for another question. */
	#crawl(labels: LabelCue[]): Act {
		const from = finish(this.act('counting'));
		const plate = this.#plate('crawlers');
		const ids = plate.partition.leaves.map((l) => l.id);
		const colours = new Map(ids.map((id) => [id, this.#tone(ids, id)]));
		const closed = this.#plate('pages').set(makeField(), { x: -this.apart });
		this.#plate('files').set(closed, { x: this.apart });
		const [cut, last] = [4.8, 7.8];
		const asked = ids.at(-1)!;
		const changes: Change[] = [
			dyeing(closed.dye, 0.1, 1),
			travel(closed.at, 0.2, 1.3),
			...departure(closed, this.#alone(closed), 1.5)
		];
		const apart = plate.set(makeField(), { gap: open, dye: (id) => full(colours.get(id)) });
		changes.push(
			dyeing(apart.dye, (i) => cut + sweep(i) * 0.5, 1.1),
			travel(apart.at, cut, 1.6)
		);
		for (const group of plate.groups()) labels.push({ group, from: cut + 1.3 });
		const end = plate.set(makeField(), {
			...spotlight([asked], colours),
			// The others keep their colours, but step back a little.
			dye: (id) => [...full(colours.get(id)).slice(0, 4), id === asked ? 0 : 0.2]
		});
		changes.push(travel(end.at, last, 1.5), dyeing(end.dye, last, 1.5));
		return { ...makeAct(from, changes), duration: DURATION.crawlers };
	}
}

/** Seconds until everything in a scene, people, blocks and camera included, has come to rest. */
export const DURATION: Readonly<Record<UsersSceneId, number>> = {
	people: 9.4,
	connections: 8.6,
	quiet: 14.6,
	pages: 10.4,
	counting: 8,
	crawlers: 9.6
};

/** Moments of the scene in which the drives are divided; the camera keeps to them as well. */
export const QUIET = {
	from: 0.2,
	cut: 3.4,
	close: 6.6,
	loosen: 8.4,
	first: 9.6,
	all: 10.9,
	lit: 12.7
} as const;

/** People and blocks at a moment of a scene. */
export function usersWorld(scene: UsersSceneId, t: number): UsersWorld {
	const ramp = (from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
	switch (scene) {
		case 'people':
			return { crowd: ramp(2.7, 5.7), offline: ramp(6, 9), split: 0, lit: 0 };
		case 'connections':
			return { crowd: 1 - ramp(0.1, 1.7), offline: 1, split: 0, lit: 0 };
		case 'quiet': {
			const { first, all, lit } = QUIET;
			return {
				crowd: 0,
				offline: 1,
				split: LEAD * ramp(first, first + 1.4) + (1 - LEAD) * ramp(all, all + 2.1),
				lit: smoothstep(lit, lit + 1.3, t)
			};
		}
		case 'pages':
			return { crowd: 0, offline: 1, split: 1 - ramp(0.7, 3), lit: 1 - smoothstep(0.1, 1, t) };
		default:
			return { crowd: 0, offline: 1, split: 0, lit: 0 };
	}
}
