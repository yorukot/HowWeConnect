/**
 * The models of "Beyond the reach of cables" at their places: aircraft with cabin and antennas,
 * ship, cabin in the mountains, station on the ice, satellites and ground stations.
 *
 * Nothing is remembered from frame to frame: where a thing is, how far it is open and which of its
 * versions is drawn follows from the state, the view and the time. There is one aircraft model; it
 * stands wherever the nearest of the three aircraft is, for they are never seen together.
 */
import { Color, type DirectionalLight, Matrix4, type Object3D, Quaternion, Vector3 } from 'three';
import aircabin from '../../remote/layout/aircabin.json';
import aircraft from '../../remote/layout/aircraft.json';
import antennas from '../../remote/layout/antennas.json';
import ice from '../../remote/layout/ice.json';
import mountain from '../../remote/layout/mountain.json';
import ship from '../../remote/layout/ship.json';
import space from '../../remote/layout/space.json';
import { CONSTELLATION } from '../../remote/orbits';
import { frameOf, type GatewayId, LOW_GATEWAYS, type SiteId, type VehicleId } from '../../remote/places';
import type { Remote } from '../../remote/state';
import { sunOf, type Surroundings } from '../../remote/surroundings';
import { TOWERS } from '../../remote/towers';
import { EARTH_RADIUS } from '../../physics/facts';
import { DEG, lerp, saturate, smoothstep, surfaceFrame } from '../../world/math';
import { disposeModel, type Model } from '../models';
import type { Tier, TierSpec } from '../quality';
import { type AirUniforms, skyColor } from '../shaders/haze';
import { type Dress, lookUniforms, remoteDepth } from '../shaders/remote';
import type { View } from '../view';
import type { Copy } from './assembly';
import { type Cut, cutAt, type Cuts } from './cutaway';
import { GATEWAY_LOOK } from './remote-courses';
import { type Detail, Kit } from './remote-kit';
import {
	antennaPart,
	CROWN,
	HIGH_POSE,
	highWings,
	LAYERS,
	lookOf,
	lowShown,
	lowWings,
	type Pointing,
	pointingOf,
	poseSatellite,
	poseVehicle,
	siteLook
} from './remote-layers';
import { ROWS_MORE } from './remote-flow';
import { towerModel } from './remote-tower';

export const REMOTE_PACKAGES = [
	'aircraft',
	'aircabin',
	'antennas',
	'space',
	'ship',
	'mountain',
	'ice'
] as const;
export type RemotePackage = (typeof REMOTE_PACKAGES)[number];
/** The towers are built here and need no file. */
type KitId = RemotePackage | 'tower';

// ── What a layout says about places ─────────────────────────────────────────

type Places = Readonly<Record<string, readonly (readonly number[])[]>>;
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const base = (name: string) => name.replace(/-(mid|low)$/, '');

/** Every thing of a model: at its places, around its pivot, or where it was modelled. */
function copies(
	model: Model,
	places: Places = {},
	tint?: (place: readonly number[]) => Copy['tint'],
	pivots: Readonly<Record<string, readonly number[]>> = {}
): Copy[] {
	return [...new Set([...model.keys()].map(base))].flatMap((thing): Copy[] => {
		const own = places[thing];
		if (!own) {
			const [x = 0, y = 0, z = 0] = pivots[thing] ?? [];
			return [{ thing, matrix: new Matrix4().makeTranslation(x, y, z) }];
		}
		return own.map((p) => {
			const [x = 0, y = 0, z = 0, turn = 0] = p;
			const color = tint?.(p);
			return {
				thing,
				matrix: new Matrix4().makeRotationY(turn * DEG).setPosition(x, y, z),
				...(color && { tint: color })
			};
		});
	});
}

const PAINTS = ship.containerColours.map((c) => new Color(c));
function painted([, , , , index, light]: readonly number[]): Copy['tint'] {
	const c = index === undefined ? undefined : PAINTS[index];
	const l = light ?? 1;
	return c && [c.r * l, c.g * l, c.b * l];
}

/** Trees and rocks: x, y, z in decimetres and the size in percent, one after the other. */
function scattered(model: Model, lists: Readonly<Record<string, unknown>>): Copy[] {
	const turned = new Quaternion();
	return Object.entries(lists).flatMap(([thing, list]) => {
		if (!Array.isArray(list) || !model.has(thing)) return [];
		const n = list as readonly number[];
		return Array.from({ length: Math.floor(n.length / 4) }, (_, i): Copy => {
			const [x, y, z, size] = n.slice(4 * i, 4 * i + 4);
			const matrix = new Matrix4().compose(
				new Vector3(x! / 10, y! / 10, z! / 10),
				turned.setFromAxisAngle(Y, i * 137.508 * DEG),
				new Vector3().setScalar(size! / 100)
			);
			return { thing, matrix };
		});
	});
}

function copiesFor(id: KitId, model: Model): Copy[] {
	switch (id) {
		case 'aircraft':
			// The fan is there twice; where it is and how it turns is said for every frame.
			return [...copies(model), { thing: 'fan', matrix: new Matrix4() }];
		case 'aircabin': {
			const { aft, middle } = aircabin.seats.aircraft;
			// The seats of 200 passengers: the stretch that opens, and the rows in front of it.
			const more = middle.places.slice(-(ROWS_MORE * 3)).map((p) => ({
				thing: 'seat-group',
				matrix: new Matrix4().makeTranslation(p[0]!, p[1]!, p[2]!)
			}));
			const near = aft.places.filter((p) => !aircabin.places['seat-group'].some((q) => same(p, q)));
			// From afar the two groups in finer detail are like all others.
			const same_ = near.map((p) => ({
				thing: 'seat-group',
				matrix: new Matrix4().makeTranslation(p[0]!, p[1]!, p[2]!)
			}));
			const points = aircabin.equipment['access-points'].at
				.filter((p) => !aircabin.places['access-point'].some((q) => Math.abs(p[0]! - q[0]!) < 0.1))
				.map(([x, y, z]) => ({
					thing: 'access-point',
					matrix: new Matrix4().makeRotationY(z! < 0 ? Math.PI : 0).setPosition(x!, y!, z!)
				}));
			return [...copies(model, aircabin.places), ...more, ...same_, ...points];
		}
		case 'antennas':
			return copies(model);
		case 'ship':
			return copies(model, ship.places as Places, painted);
		case 'ice':
			return copies(model, ice.places as Places);
		case 'space':
		case 'tower':
			return copies(model);
		case 'mountain': {
			const { lists } = mountain.places;
			const kit = scattered(model, lists);
			const used = new Set([...Object.keys(lists), ...kit.map((c) => c.thing)]);
			return [...copies(model).filter((c) => !used.has(c.thing)), ...kit];
		}
	}
}
const same = (p: readonly number[], q: readonly number[]) =>
	Math.abs(p[0]! - q[0]!) < 0.01 && Math.abs(p[2]! - q[2]!) < 0.01;

// ── How fine ────────────────────────────────────────────────────────────────

/** Metres per pixel up to which the full and the middle version of a package are drawn. */
const DETAIL: Record<KitId, Detail> = {
	aircraft: [0.013, 0.1],
	aircabin: [0.006, 0.03],
	antennas: [0.0035, 0.014],
	space: [0.014, 0.07],
	ship: [0.03, 0.17],
	mountain: [0.02, 0.1],
	ice: [0.022, 0.11],
	tower: [0.03, 0.14]
};
/** From here on the whole aircraft is one simple thing. */
const FAR_AIRCRAFT = 0.3;
const FINENESS: Record<Tier, number> = { high: 1, medium: 0.62, low: 0.3 };
/** Things smaller than this many pixels are left out. */
const SMALLEST: Record<Tier, number> = { high: 1.3, medium: 2.2, low: 4 };
/** Distance of the camera from its subject up to which things cast shadows. */
const SHADOWS_WITHIN = 130;

const SHELL: Readonly<Record<string, Cut>> = {
	'shell-crown': { move: [0, 3, 0], from: 0, to: 0.3, fade: [0.15, 0.3] },
	'shell-starboard': { move: [0, 0, 3.2], from: 0, to: 0.3, fade: [0.15, 0.3] }
};
const INSIDE: Readonly<Record<string, string>> = {
	'shell-crown': 'inside-crown',
	'shell-starboard': 'inside-starboard'
};
/** What the signal of the story uses on board. */
const EQUIPMENT =
	/^(access-point|network-server|modem|antenna-power-unit|lan-|coax-|antenna-power|antenna-control|phone|laptop)/;
/** Nothing of these is seen before the shell is off. */
const BEHIND_LINING =
	/^(frames|cable-trays|crown-systems|equipment-rails|insulation|access-point|antenna-|lan-|coax-|lower-deck|racks|network-server|modem|floor-beams)/;

/** The bearing of the usual view of each subject, which the studio light belongs to. */
const VIEW_FROM: Record<'aircraft' | 'site', Vector3> = {
	aircraft: new Vector3(Math.cos(42 * DEG), 0, Math.sin(42 * DEG)),
	site: new Vector3(-0.45, 0, 0.89).normalize()
};

const _origin = new Vector3();
const _quat = new Quaternion();
const _turn = new Quaternion();
const _tip = new Quaternion();
const _shift = new Vector3();
const _sun = new Vector3();
const _dir = new Vector3();
const _side = new Vector3();
const _key = new Vector3();
const _a = new Matrix4();
const _b = new Matrix4();
const _tint = new Color();
const _look: Pointing = { azimuth: 0, elevation: 0 };
const PLAIN = new Color(0xfffaf2);

const vec = (p: readonly number[]) => new Vector3(p[0]!, p[1]!, p[2]!);
const FANS = aircraft.engines.fans.map(({ at, axis }) => ({
	at: vec(at),
	turn: new Quaternion().setFromUnitVectors(X, vec(axis).normalize())
}));
const TIP = aircraft.span / 2;
const flexAt = (z: number) => saturate((Math.abs(z) - aircraft.wing.side) / (TIP - aircraft.wing.side)) ** 2;
/** Trees, bushes and rocks of the mountain. */
const PLANTS = /^(fir|snag|rock|tuft|shrub)/;
const FAR_TREES: Record<Tier, number> = { high: 1, medium: 0.6, low: 0.25 };
const DRESS: Partial<Record<KitId, Dress>> = {
	aircraft: { flex: { tip: TIP, side: aircraft.wing.side, from: -16 }, skin: 'aircraft-skin' },
	aircabin: { indoors: 0.82 },
	mountain: { edge: mountain.land.dissolve as [number, number] },
	ice: { baked: 'snow-near', bright: { by: 1.45, from: 700, to: 8500 } }
};
const CUTS = aircabin.cuts as unknown as Cuts;
const WIDE = aircabin.wide as unknown as Cuts;
const HATCH = aircabin.hatch.seats;
const GEO = space.geostationary.objects;
const LOW = space.low.objects;
const SITE = space.gateway.objects;
const SHIP = ship.parts.pivots;
const ICE = ice.parts.pivots;
const CUT_SOUTH = vec(mountain.parts.cuts['cut-south'].move);

const AIRCRAFT: readonly Extract<VehicleId, 'first' | 'second' | 'overland'>[] = [
	'first',
	'second',
	'overland'
];

/** Light of the stage as it is when none of this is on show. */
interface KeptLight {
	color: Color;
	intensity: number;
}

export class RemoteModels {
	readonly look = lookUniforms();
	readonly #kits = new Map<KitId, Kit>();
	readonly #depth = remoteDepth();
	readonly #parent: Object3D;
	readonly #air: AirUniforms;
	#tier: Tier = 'high';
	/** What the light stands beside, and whether the sun or the studio lights it. */
	readonly #toward = new Vector3(0, 0, 1);
	readonly #up = new Vector3(0, 1, 0);
	#kept: KeptLight | null = null;
	#shadows = false;

	constructor(parent: Object3D, spec: TierSpec, air: AirUniforms) {
		this.#parent = parent;
		this.#air = air;
		this.spec = spec;
	}

	set spec({ triangles }: TierSpec) {
		this.#tier = triangles >= 500_000 ? 'high' : triangles >= 200_000 ? 'medium' : 'low';
	}

	add(id: RemotePackage, model: Model): void {
		this.#add(id, model);
	}
	#add(id: KitId, model: Model): void {
		if (this.#kits.has(id)) return;
		const list = copiesFor(id, model).filter((c) => model.has(c.thing));
		const many = id === 'mountain' ? PLANTS : null;
		const dress = DRESS[id];
		this.#kits.set(id, new Kit(this.#parent, model, list, this.look, this.#air, this.#depth, dress, many));
	}
	has(id: RemotePackage): boolean {
		return this.#kits.has(id);
	}

	#begin(id: KitId, view: View, origin: Vector3, quat: Quaternion): Kit | null {
		const kit = this.#kits.get(id);
		if (!kit) return null;
		const k = FINENESS[this.#tier];
		const [fine, middle] = DETAIL[id];
		_detail[0] = fine * k;
		_detail[1] = middle * k;
		kit.begin(view, origin, quat, _detail, this.#tier === 'low' ? 1 : 0, SMALLEST[this.#tier]);
		return kit;
	}

	/** @param time seconds, for what turns by itself */
	update(view: View, r: Remote, s: Surroundings, time: number): void {
		for (const kit of this.#kits.values()) kit.visible = false;
		this.look.uUnit.value = view.nearUnit;
		this.#up.copy(view.position).normalize();
		sunOf(s, _sun);
		this.#shadows = view.dist < SHADOWS_WITHIN && this.#tier !== 'low';
		const near = 1 - smoothstep(18, 60, view.dist);
		const opened = Math.max(r.shell, r.radome, r.flat, 0.55 * r.house) * near;
		const outside = this.#air.uAirNatural.value;
		this.look.uStudio.value = 1 - outside * (1 - saturate(Math.max(r.quiet, opened)));
		this.#toward.copy(view.back);
		this.#aircraft(view, r, time);
		this.#ship(view, r, time);
		this.#home(view, r);
		this.#station(view, r);
		this.#space(view, r);
		this.#tower(view, r);
		this.#sky(s);
	}

	// ── Aircraft ────────────────────────────────────────────────────────────

	/** The aircraft that the camera is nearest to, or none. */
	#nearest(view: View, r: Remote): (typeof AIRCRAFT)[number] | null {
		let best: (typeof AIRCRAFT)[number] | null = null;
		let least = Infinity;
		for (const id of AIRCRAFT) {
			if (r[id] < 0.004) continue;
			poseVehicle(id, id === 'second' ? r.orbit : r.flown, _origin, _quat);
			const d = _origin.distanceTo(view.position);
			if (d < least) [best, least] = [id, d];
		}
		return best;
	}

	#aircraft(view: View, r: Remote, time: number): void {
		const id = this.#nearest(view, r);
		if (!id) return;
		const t = id === 'second' ? r.orbit : r.flown;
		poseVehicle(id, t, _origin, _quat);
		const distance = _origin.distanceTo(view.position);
		const pixel = view.metresPerPixel(distance);
		if (aircraft.length / pixel < 2 || view.behindEarth(_origin)) return;
		const kit = this.#begin('aircraft', view, _origin, _quat);
		if (!kit) return;
		if (distance < 400) this.#toward.copy(VIEW_FROM.aircraft).applyQuaternion(_quat);
		const there = r[id];
		const k = FINENESS[this.#tier];
		const far = smoothstep(0.91, 1.09, pixel / (FAR_AIRCRAFT * k));
		const simple = kit.all('aircraft-far')[0];
		if (simple && far > 0) kit.draw(simple, there < 1 ? there : far > 0.996 ? 1 : -far);
		if (far > 0.996) return kit.end();
		const solid = there < 1 ? there : 1 - far;
		const flex = (this.look.uFlex.value = 0.22 * Math.sin(time * 0.9) + 0.1 * Math.sin(time * 1.7 + 1));

		const shell = id === 'first' ? r.shell : 0;
		const apart = id === 'first' ? r.radome : id === 'second' ? r.flat : 0;
		const inside =
			this.#kits.has('aircabin') && (shell > 0.002 || distance < (this.#tier === 'high' ? 60 : 34));
		const all = shell * r.sharing;
		// Everything that the scene is not about steps back.
		const rest = saturate(0.72 * r.quiet + 0.35 * r.equipment);
		const body = Math.max(rest, 0.5 * apart);

		const outline = all > 0.002 ? solid * (1 - 0.94 * smoothstep(0.1, 0.9, all)) : solid;
		kit.drawAll('aircraft-fuselage', outline, body);
		for (const name of ['aircraft-tail', 'aircraft-wings', 'aircraft-engines'])
			kit.drawAll(name, solid, body);
		const fans = kit.all('fan');
		FANS.forEach(({ at, turn }, i) => {
			const fan = fans[i];
			if (!fan) return;
			_turn.setFromAxisAngle(X, (time * 0.45 * 2 * Math.PI) % (2 * Math.PI)).premultiply(turn);
			_shift.copy(at);
			_shift.y += flex * flexAt(at.z);
			kit.draw(fan, solid, body, _a.compose(_shift, _turn, ONE));
		});
		for (const name in SHELL) {
			const left = cutAt(SHELL[name]!, shell, _shift);
			_a.makeTranslation(_shift);
			for (const item of kit.all(name)) kit.draw(item, solid * left, body, _a);
			if (shell > 0.002) for (const item of kit.all(INSIDE[name]!)) kit.draw(item, solid * left, body, _a);
		}
		const port = 1 - smoothstep(0, 0.7, all);
		kit.drawAll('shell-port', solid * port, body);
		if (shell > 0.002) {
			kit.drawAll('inside-port', solid * port, body);
			kit.drawAll('opening', outline, body);
		}
		if (!inside)
			for (const name of ['opening-deck', 'blind-starboard', 'blind-port']) kit.drawAll(name, solid, body);
		kit.drawAll('antenna-ground', solid, id === 'overland' ? 0 : body);
		const antenna = this.#kits.has('antennas') && distance < 160;
		if (id === 'first' && !(antenna && apart > 0.002)) {
			_a.makeTranslation(CROWN);
			for (const name of ['radome', 'radome-plate'])
				for (const item of kit.all(name)) kit.draw(item, solid, rest, _a);
		} else if (id === 'overland' || (id === 'second' && !antenna)) kit.drawAll('passage-covers', solid, body);
		kit.end();

		if (inside) this.#cabin(view, r, shell, all, solid, rest);
		if (antenna && id !== 'overland' && (id === 'second' || apart > 0.002))
			this.#antenna(view, id, t, apart, time, solid, rest);
	}

	#cabin(view: View, r: Remote, shell: number, all: number, solid: number, rest: number): void {
		const kit = this.#begin('aircabin', view, _origin, _quat);
		if (!kit) return;
		const open = shell > 0.002;
		const haze = Math.max(rest, 0.6 * r.equipment, 0.45 * all);
		const far = view.dist > 20;
		for (const item of kit.items) {
			const { name } = item;
			if (!open && BEHIND_LINING.test(name)) continue;
			const x = item.base.elements[12];
			const z = item.base.elements[14];
			let left = solid;
			_shift.set(0, 0, 0);
			if (name === 'seat-group' || name === 'seat-group-near') {
				const front = x > aircraft.opening.x[1]!;
				if (front) left *= smoothstep(0.2, 0.8, all);
				else if (HATCH.some((h) => Math.abs(h[0]! - x) < 0.01 && Math.abs(h[2]! - z) < 0.01))
					left *= lerp(cutAt(CUTS['seats-hatch']!, shell, _shift), 1, smoothstep(0, 0.6, all));
				const near = kit.has('seat-group-near') && NEAR.some((h) => Math.abs(h[0]! - x) < 0.01 && h[2] === z);
				// The finer version of a group and the plain one stand in the same place.
				if (near && (name === 'seat-group') !== far) continue;
				_shift.multiplyScalar(1 - all);
			} else {
				const cut = CUTS[name];
				if (cut && shell > cut.from) left *= cutAt(cut, shell, _shift);
				const wide = WIDE[name];
				if (wide && all > wide.from) left *= cutAt(wide, all, _shift);
				// For all the seats the floor is closed again.
				if (name === 'floor-hatch' && all > 0) left = Math.max(left, solid * smoothstep(0.1, 0.6, all));
			}
			if (left < 0.004) continue;
			const own = EQUIPMENT.test(name) ? 0 : haze;
			kit.draw(item, left, own, _a.makeTranslation(_shift).multiply(item.base));
		}
		kit.end();
	}

	#antenna(
		view: View,
		id: 'first' | 'second',
		t: number,
		apart: number,
		time: number,
		solid: number,
		rest: number
	): void {
		const kit = this.#begin('antennas', view, _origin, _quat);
		if (!kit) return;
		const kind = id === 'first' ? 'steered' : 'flat';
		lookOf(id, t, apart, time, _look);
		for (const { part } of LAYERS[kind]) {
			// The piece of the fuselage belongs to the exploded view; closed, the aircraft has its own.
			if (part.startsWith('fuselage') && apart < 0.002) continue;
			antennaPart(kind, part, apart, _look, _a);
			// Its corners lie elsewhere than those of the aircraft: on top of it, the two do not mix.
			if (part === 'fuselage-skin') _a.elements[13]! += 0.012;
			for (const item of kit.all(part))
				kit.draw(item, solid, part.startsWith('fuselage') ? 0.3 * rest : 0, _a);
			if (part !== 'radome') continue;
			const { direction, distance } = antennas.radome.section;
			const out = distance * smoothstep(0.55, 1, apart);
			_b.makeTranslation(direction[0]! * out, direction[1]! * out, direction[2]! * out).multiply(_a);
			for (const item of kit.all('radome-section')) kit.draw(item, solid, 0, _b);
		}
		kit.end();
	}

	// ── Ship ────────────────────────────────────────────────────────────────

	#ship(view: View, r: Remote, time: number): void {
		if (r.ship < 0.004) return;
		poseVehicle('ship', r.flown, _origin, _quat);
		if (!this.#large(view, _origin, ship.length)) return;
		const kit = this.#begin('ship', view, _origin, _quat);
		if (!kit) return;
		const haze = 0.7 * r.quiet;
		pointingOf(
			_dir.copy(HIGH_POSE.origin).sub(_origin).applyQuaternion(_turn.copy(_quat).invert()).normalize(),
			_look
		);
		const lift = view.dist < 60 ? smoothstep(0, 1, r.radome) : 0;
		for (const item of kit.items) {
			const { name } = item;
			const pivot = (SHIP as Readonly<Record<string, { at: number[] } | undefined>>)[name];
			if (!pivot) {
				kit.draw(item, r.ship, haze);
				continue;
			}
			_a.makeTranslation(pivot.at[0]!, pivot.at[1]!, pivot.at[2]!);
			let own = haze;
			if (name === 'radar-x') _a.multiply(_b.makeRotationY(time * 0.6 * 2 * Math.PI));
			else if (name === 'radar-s') _a.multiply(_b.makeRotationY(time * 0.4 * 2 * Math.PI + 1));
			else if (name === 'dome') _a.elements[13]! += SHIP.dome.lift[1]! * lift;
			else if (name.startsWith('dish-')) {
				if (lift < 0.002) continue;
				own = 0;
				this.#dish(name, SHIP['dish-azimuth'].at, SHIP['dish-level'].at, -_look.azimuth, _look.elevation, _a);
			}
			kit.draw(item, r.ship, own, _a);
		}
		kit.end();
	}

	/** A dish on a fork: the fork turns about the vertical, and what it carries tips in it. */
	#dish(
		name: string,
		foot: readonly number[],
		axis: readonly number[],
		turn: number,
		elevation: number,
		out: Matrix4
	): void {
		_turn.setFromAxisAngle(Y, turn * DEG);
		out.compose(_shift.set(foot[0]!, foot[1]!, foot[2]!), _turn, ONE);
		if (name === 'dish-azimuth') return;
		_tip.identity();
		if (name === 'dish-elevation') _tip.setFromAxisAngle(Z, elevation * DEG);
		out.multiply(_b.compose(_shift.set(axis[0]!, axis[1]!, axis[2]!), _tip, ONE));
	}

	// ── Houses ──────────────────────────────────────────────────────────────

	#large(view: View, origin: Vector3, size: number): boolean {
		const distance = origin.distanceTo(view.position);
		return size / view.metresPerPixel(distance) > 3 && !(distance > 1e6 && view.behindEarth(origin));
	}

	#home(view: View, r: Remote): void {
		if (r.home < 0.004) return;
		const { origin, quat } = frameOf('home');
		if (!this.#large(view, origin, 40_000)) return;
		const kit = this.#begin('mountain', view, origin, quat);
		if (!kit) return;
		const haze = 0.6 * r.quiet;
		const share = FAR_TREES[this.#tier];
		let i = 0;
		for (const item of kit.items) {
			if (PLANTS.test(item.name)) {
				// Evenly spread, the same ones for as long as the quality stays.
				if ((i++ * 0.618034) % 1 < share) kit.draw(item, r.home, haze);
			} else if (item.name === 'cut-south') {
				_shift.copy(CUT_SOUTH).multiplyScalar(smoothstep(0, 0.8, r.house));
				kit.draw(item, r.home * (1 - smoothstep(0.45, 0.9, r.house)), haze, _a.makeTranslation(_shift));
			} else if (item.name === 'terminal') {
				const [x, y, z] = mountain.parts.pivots.terminal.at;
				kit.draw(item, r.home, 0, _a.makeTranslation(x!, y!, z!));
			} else kit.draw(item, r.home, haze);
		}
		kit.end();
	}

	#station(view: View, r: Remote): void {
		if (r.station < 0.004) return;
		const { origin, quat } = frameOf('station');
		if (!this.#large(view, origin, 18_000)) return;
		const kit = this.#begin('ice', view, origin, quat);
		if (!kit) return;
		const haze = 0.6 * r.quiet;
		// The dish looks at the high satellite, which is hardly above the horizon here.
		_dir.copy(HIGH_POSE.origin).sub(origin).applyQuaternion(_turn.copy(quat).invert()).normalize();
		siteLook(_dir, _look);
		for (const item of kit.items) {
			const { name } = item;
			if (name === 'dome' || name === 'dish-azimuth' || name === 'dish-elevation') {
				const lift = view.dist < 80 ? smoothstep(0, 1, r.radome) : 0;
				if (name === 'dome') {
					const [x, y, z] = ICE.dome.at;
					_a.makeTranslation(x!, y! + ICE.dome.distance * lift, z!);
				} else {
					if (lift < 0.002) continue;
					const turn = 90 - _look.azimuth;
					this.#dish(name, ICE['dish-azimuth'].at, ICE['dish-elevation'].at, turn, _look.elevation, _a);
				}
				kit.draw(item, r.station, 0, _a);
			} else kit.draw(item, r.station, name === 'flat-terminal' ? 0 : haze);
		}
		kit.end();
	}

	// ── Satellites and ground stations ──────────────────────────────────────

	/** One package holds four things that are never near each other: the nearest one is drawn. */
	#space(view: View, r: Remote): void {
		if (!this.#kits.has('space')) return;
		let least = Infinity;
		let which = '';
		let solid = 0;
		const ask = (name: string, at: Vector3, there: number) => {
			if (there < 0.004) return;
			const d = at.distanceTo(view.position);
			if (d < least) [least, which, solid] = [d, name, there];
		};
		ask('high', HIGH_POSE.origin, r.high);
		const low = lowShown(r.orbit);
		if (r.low > 0.004 && low >= 0) {
			poseSatellite(CONSTELLATION[low]!, r.orbit, _origin, _quat);
			ask('low', _origin, r.low);
		}
		ask('gateway', frameOf('gateway').origin, r.gateway);
		for (const id of LOW_GATEWAYS) ask(id, frameOf(id).origin, r.gateways);
		if (which === 'high') this.#high(view, solid);
		else if (which === 'low') this.#low(view, solid, r.orbit, low);
		else if (which) this.#ground(view, which as GatewayId, solid, 0.5 * r.quiet);
	}

	#high(view: View, solid: number): void {
		const { origin, quat } = HIGH_POSE;
		if (!this.#large(view, origin, 40)) return;
		const kit = this.#begin('space', view, origin, quat)!;
		// There is no above and below out there: the light goes with the camera.
		if (view.dist < 5000) this.#toward.copy(view.back);
		_dir.copy(_sun).applyQuaternion(_turn.copy(quat).invert());
		_tip.setFromAxisAngle(Z, highWings(_dir));
		kit.drawAll('geo-body', solid);
		kit.drawAll('geo-reflectors', solid);
		for (const name of ['geo-wing-south', 'geo-wing-north'] as const) {
			const [x, y, z] = GEO[name].pivot;
			_a.compose(_shift.set(x!, y!, z!), _tip, ONE);
			for (const item of kit.all(name)) kit.draw(item, solid, 0, _a);
		}
		kit.end();
	}

	#low(view: View, solid: number, orbit: number, satellite: number): void {
		poseSatellite(CONSTELLATION[satellite]!, orbit, _origin, _quat);
		if (!this.#large(view, _origin, 30)) return;
		const kit = this.#begin('space', view, _origin, _quat)!;
		if (view.dist < 5000) this.#toward.copy(view.back);
		_dir.copy(_sun).applyQuaternion(_turn.copy(_quat).invert());
		_tip.setFromAxisAngle(X, lowWings(_dir));
		const pixel = view.metresPerPixel(_origin.distanceTo(view.position));
		const tiny = kit.all('low-satellite-tiny')[0];
		if (tiny && pixel > 0.35 * FINENESS[this.#tier]) kit.draw(tiny, solid);
		else {
			kit.drawAll('low-body', solid);
			for (const name of ['low-wing-fore', 'low-wing-aft'] as const) {
				const [x, y, z] = LOW[name].pivot;
				_a.compose(_shift.set(x!, y!, z!), _tip, ONE);
				for (const item of kit.all(name)) kit.draw(item, solid, 0, _a);
			}
		}
		kit.end();
	}

	#ground(view: View, id: GatewayId, solid: number, haze: number): void {
		const { origin: at, quat } = frameOf(id as SiteId);
		if (!this.#large(view, at, 60)) return;
		// A hand above the plain that is drawn around it, so that the two do not meet in the gravel.
		const origin = _origin.copy(at).addScaledVector(_dir.copy(at).normalize(), LIFT);
		const kit = this.#begin('space', view, origin, quat)!;
		if (view.dist < 2000) this.#toward.copy(VIEW_FROM.site).applyQuaternion(quat);
		if (id === 'gateway') {
			for (const name of ['gateway-ground', 'gateway-buildings', 'gateway-base'])
				kit.drawAll(name, solid, haze);
			_turn.setFromAxisAngle(Y, (90 - GATEWAY_LOOK.azimuth) * DEG);
			const [x, y, z] = SITE['gateway-azimuth'].pivot;
			_a.compose(_shift.set(x!, y!, z!), _turn, ONE);
			for (const item of kit.all('gateway-azimuth')) kit.draw(item, solid, 0, _a);
			_a.multiply(_b.makeRotationZ(GATEWAY_LOOK.elevation * DEG));
			for (const item of kit.all('gateway-elevation')) kit.draw(item, solid, 0, _a);
		} else for (const name of ['yard-ground', 'yard-domes', 'yard-building']) kit.drawAll(name, solid, haze);
		kit.end();
	}

	#tower(view: View, r: Remote): void {
		if (r.towers < 0.004) return;
		let least = Infinity;
		let best = 0;
		for (let i = 0; i < TOWERS.length; i++) {
			const d = FEET[i]!.origin.distanceTo(view.position);
			if (d < least) [least, best] = [d, i];
		}
		const { origin, quat } = FEET[best]!;
		if (!this.#large(view, origin, 30)) return;
		if (!this.#tower_) this.#add('tower', (this.#tower_ = towerModel()));
		const kit = this.#begin('tower', view, origin, quat)!;
		kit.drawAll('tower', r.towers, 0.4 * r.quiet);
		kit.end();
	}
	#tower_: Model | null = null;

	// ── Light ───────────────────────────────────────────────────────────────

	/** Light from all around: the sky as it is drawn, and what the ground below sends back. */
	#sky(s: Surroundings): void {
		const { uZenith, uHorizon, uBelow, uKey, uStudio } = this.look;
		const air = this.#air;
		const up = this.#up;
		skyColor(air, up, uZenith.value);
		_side.crossVectors(up, X).normalize();
		skyColor(air, _dir.copy(_side).addScaledVector(up, 0.06).normalize(), uHorizon.value);
		skyColor(air, _dir.copy(_side).negate().addScaledVector(up, 0.06).normalize(), _tint);
		uHorizon.value.lerp(_tint, 0.5);
		// Haze and clouds that are not drawn one by one take the edge off the blue, above all in the shade.
		for (const { value } of [uZenith, uHorizon]) {
			const grey = 0.3 * value.r + 0.55 * value.g + 0.15 * value.b;
			value.lerp(_tint.setRGB(grey, grey, grey), 0.45).lerp(air.uSkyLight.value, 0.3);
		}
		// Water swallows light, snow and clouds give it back.
		const height = air.uAirHeight.value;
		uBelow.value.setRGB(0.07, 0.115, 0.15);
		uBelow.value.lerp(_tint.setRGB(0.2, 0.19, 0.15), saturate(s.land));
		uBelow.value.lerp(_tint.setRGB(0.66, 0.7, 0.76), saturate(s.snow));
		uBelow.value.lerp(
			_tint.setRGB(0.6, 0.65, 0.7),
			0.6 * saturate(s.clouds) * smoothstep(1500, 6000, height)
		);
		// The key of the studio: above, on the left of the usual view, towards it.
		const from = this.#toward;
		_side.crossVectors(up, from).normalize();
		const below = smoothstep(0.02, -0.34, _dir.copy(from).dot(up));
		const lift = Math.sin(lerp(46, -62, below) * DEG);
		_key
			.copy(up)
			.multiplyScalar(lift)
			.addScaledVector(_side, -0.5)
			.addScaledVector(_dir.copy(from).addScaledVector(up, -from.dot(up)).normalize(), 0.36)
			.normalize();
		uKey.value.copy(_sun).lerp(_key, uStudio.value).normalize();
	}

	/**
	 * Sets the one light of the near layer. Call it after `Studio.update`, which puts the light at
	 * its usual place, and with `on` false when nothing of this part is there.
	 */
	light(key: DirectionalLight, on: boolean): void {
		const kept = (this.#kept ??= { color: key.color.clone(), intensity: key.intensity });
		const { shadow } = key;
		if (!on) {
			key.color.copy(kept.color);
			key.intensity = kept.intensity;
			shadow.autoUpdate = true;
			shadow.intensity = 1;
			return;
		}
		const studio = this.look.uStudio.value;
		key.color.copy(this.#air.uSunLight.value).lerp(PLAIN, studio);
		// Outside as bright as on the sea and the clouds, which multiply by the same light.
		key.intensity = lerp(Math.PI, 1.55, studio);
		key.position.copy(key.target.position).addScaledVector(this.look.uKey.value, 3);
		shadow.autoUpdate = this.#shadows;
		shadow.intensity = this.#shadows ? 1 : 0;
	}

	dispose(): void {
		for (const kit of this.#kits.values()) kit.dispose();
		if (this.#tower_) disposeModel(this.#tower_);
		this.#depth.dispose();
	}
}
const ONE = new Vector3(1, 1, 1);
const LIFT = 0.06;
const NEAR = aircabin.places['seat-group-near'];
const _detail: [number, number] = [0, 0];
const FEET = TOWERS.map(({ lat, lon }) => {
	const { east, up, north } = surfaceFrame(lat, lon, EARTH_RADIUS);
	const axes = new Matrix4().makeBasis(east, up, north.clone().negate());
	return {
		origin: up.clone().multiplyScalar(EARTH_RADIUS),
		quat: new Quaternion().setFromRotationMatrix(axes)
	};
});
