/**
 * One spacecraft from close by, its optical terminal in parts, and the dot that stands for both craft
 * from far away. Model: scripts/assets/build_spacecraft.py; sizes, places and their basis:
 * src/lib/space/layout/spacecraft.json.
 *
 * The parts that move on their own are one mesh: every corner knows its part, and the shader gets a
 * place for each. So the whole craft is three solid draw calls, one for glass, and one each for the
 * light and the dots. How fine the body, the wings and the terminals are follows from the size of a
 * millimetre on screen.
 *
 * In dark space the light is calculated in the shader: the Sun, hard and hidden in the shadow of the
 * Earth; the Earth as a wide lamp below, bright where the Sun shines on the ground that is seen; a
 * black sky. On paper it is the studio that lights everything else.
 */
import {
	BufferAttribute,
	BufferGeometry,
	Color,
	DynamicDrawUsage,
	Euler,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	InstancedMesh,
	Matrix3,
	Matrix4,
	Mesh,
	MeshDepthMaterial,
	MeshStandardMaterial,
	Points,
	Quaternion,
	RGBADepthPacking,
	type Scene,
	ShaderChunk,
	ShaderMaterial,
	type Texture,
	Vector2,
	Vector3
} from 'three';
import { EARTH_RADIUS } from '../../physics/facts';
import { aimOf, type AnchorId, headAt, headTurn, type Place } from '../../space/craft-views';
import LAYOUT from '../../space/layout/spacecraft.json';
import type { Craft } from '../../space/state';
import { DEG, lerp, saturate, smoothstep } from '../../world/math';
import type { Model } from '../models';
import { color } from '../palette';
import type { TierSpec } from '../quality';
import { RIBBON } from '../shaders/line';
import { type Daylight, inkAt, NIGHT } from '../shaders/space';
import type { View } from '../view';
import { DISSOLVE } from './cutaway';

const { wing: WING, terminals: TERMINALS, exhibit: ROW, dishes: DISHES } = LAYOUT;

// ── Parts that move ─────────────────────────────────────────────────────────

type PieceId = keyof typeof ROW.parts;
/** Terminals in the order of the layout; each has a head of three pieces. */
const HEADS = TERMINALS.places;
const OPENS = HEADS.findIndex((h) => h.id === TERMINALS.opens);
const HEAD_PIECES = ['cover', 'window', 'drum', 'shoe'] as const;
const INNER = ['telescope', 'fork', 'bench'] as const;
const X = TERMINALS.telescope.at[0]!;

/** Where the origin of each piece is in a closed terminal. */
const CLOSED: Record<PieceId, Vector3> = {
	cover: new Vector3(),
	shoe: new Vector3(),
	window: new Vector3(X, 0, 0.13),
	telescope: new Vector3(X, 0, 0),
	fork: new Vector3(X, 0, 0),
	drum: new Vector3(0, TERMINALS.cover[1]! / 2, 0),
	bench: new Vector3(X, 0, -0.3)
};
const pieceIndex = (head: number, piece: PieceId): number =>
	(INNER as readonly string[]).includes(piece)
		? HEADS.length * HEAD_PIECES.length + (INNER as readonly string[]).indexOf(piece)
		: head * HEAD_PIECES.length + (HEAD_PIECES as readonly string[]).indexOf(piece);
const PIECES = HEADS.length * HEAD_PIECES.length + INNER.length;

/** What a corner belongs to, for the moments at which one part is spoken about. */
const [BODY, ANTENNA, DISH, ARRAY, TERMINAL] = [0, 1, 2, 3, 4];
const REST = 5;
const CLASSES = 6;

// ── Levels ──────────────────────────────────────────────────────────────────

const LEVELS = ['', '-mid', '-low'] as const;
/** Metres per CSS pixel above which the next coarser level serves: body, wings, terminals. */
const COARSER = { body: [0.0062, 0.055], wing: [0.0052, 0.07], head: 0.012 } as const;
/** Below this one sees the telescope through the window, so the terminal has what is in it. */
const INSIDE = 0.0016;
/** The finest level that a device gets: body, wings, and the terminal that opens. */
const FINEST = {
	high: { body: 0, wing: 0, open: 0 },
	medium: { body: 1, wing: 1, open: 1 },
	low: { body: 2, wing: 2, open: 1 }
} as const;

// ── Anchors ─────────────────────────────────────────────────────────────────

interface Spot {
	/** A piece of the open terminal, a wing, or the craft itself. */
	on: PieceId | 'craft' | 'wing' | 'head';
	at: readonly [number, number, number];
}
const bench = TERMINALS.bench;
const SPOTS: Record<AnchorId, Spot> = {
	craft: { on: 'craft', at: [0, 0.1, 0] },
	body: { on: 'craft', at: [0.5, 0.1, 0.4] },
	antennas: { on: 'craft', at: [-0.66, -0.012, 0.7] },
	dish: { on: 'craft', at: DISHES.places[0]!.at as unknown as [number, number, number] },
	array: { on: 'wing', at: [7.5, 0.1, 0] },
	terminal: { on: 'head', at: [0, 0, 0.1] },
	window: { on: 'window', at: [0, 0, 0] },
	telescope: { on: 'telescope', at: [0, 0, 0.01] },
	steering: { on: 'drum', at: [0, 0.02, 0] },
	fast: { on: 'bench', at: [0, 0, 0] },
	detector: { on: 'bench', at: [bench.detector[0]!, 0, bench.detector[1]!] },
	transmitter: { on: 'bench', at: [bench.transmitter[0]!, 0, bench.transmitter[1]!] },
	cover: { on: 'cover', at: [0, 0, 0] }
};

// ── The actor ───────────────────────────────────────────────────────────────

/** Width of the craft in CSS pixels at which it takes the place of its dot, and at which the dot that
 * the body in the sunlight still is has gone. */
const DOT = { radius: 1.3, from: 5, to: 12, until: 90 } as const;

export class Spacecraft {
	/** Solid triangles and draw calls of the last frame, without shadows. */
	readonly cost = { triangles: 0, calls: 0 };
	readonly #shared = uniforms();
	readonly #finest: (typeof FINEST)[keyof typeof FINEST];
	readonly #body: Mesh[] = [];
	readonly #wings: InstancedMesh[] = [];
	readonly #heads: Mesh[] = [];
	readonly #open: Mesh;
	/** Corners at the end of `#open` that a closed terminal hides. */
	readonly #hidden: number;
	readonly #glass: Mesh;
	readonly #light: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #dots: Points<BufferGeometry, ShaderMaterial>;
	readonly #made: { dispose(): void }[] = [];
	/** Places of the pieces and of the wings, in the axes of the craft. */
	readonly #pieces = Array.from({ length: PIECES }, () => new Matrix4());
	readonly #solid = new Float32Array(PIECES);
	readonly #wing = [new Matrix4(), new Matrix4()];
	readonly #head = new Matrix4();
	readonly #place = { origin: new Vector3(1, 0, 0), quat: new Quaternion() };

	constructor(scene: Scene, model: Model, spec: TierSpec) {
		this.#finest = FINEST[spec.triangles >= 800_000 ? 'high' : spec.triangles >= 300_000 ? 'medium' : 'low'];
		const source = model.get('body')![0]!.material as MeshStandardMaterial;
		for (const map of [source.map, source.normalMap, source.roughnessMap] as Texture[]) {
			map.anisotropy = spec.shadows ? 8 : 2;
			map.needsUpdate = true;
		}
		const solid = craftMaterial(source, this.#shared, false);
		const pieces = craftMaterial(source, this.#shared, true);
		const depth = craftDepth(this.#shared, false);
		const pieceDepth = craftDepth(this.#shared, true);
		const glass = glassMaterial(this.#shared);
		this.#made.push(solid, pieces, depth, pieceDepth, glass);
		source.dispose();

		const add = <T extends Mesh>(mesh: T, shade: MeshDepthMaterial): T => {
			mesh.frustumCulled = false;
			mesh.castShadow = mesh.receiveShadow = spec.shadows;
			mesh.customDepthMaterial = shade;
			mesh.visible = false;
			scene.add(mesh);
			return mesh;
		};
		const part = (name: string, level: number, glassy = false) => {
			const found = model.get(`${name}${glassy ? '-glass' : ''}${LEVELS[level]}`)![0]!;
			return found.geometry;
		};
		for (let level = 0; level < 3; level++) {
			this.#body.push(add(new Mesh(classed(part('body', level)), solid), depth));
			const wing = new InstancedMesh(classed(part('wing', level), ARRAY), solid, 2);
			wing.instanceMatrix.setUsage(DynamicDrawUsage);
			this.#wings.push(add(wing, depth));
		}
		// All three terminals closed, for a middle distance and for far away. The motor is out of sight then.
		const closed = (level: number, others: number) =>
			HEADS.flatMap((_, h) =>
				HEAD_PIECES.map((id) => {
					const own = h === OPENS ? level : others;
					return [part(id, id === 'drum' ? 2 : own), pieceIndex(h, id)] as const;
				})
			);
		const simple = this.#finest.body === 2;
		for (const list of [closed(1, simple ? 2 : 1), closed(2, 2)])
			this.#heads.push(add(new Mesh(merged(list), pieces), pieceDepth));
		const fine = this.#finest.open;
		const others = HEADS.flatMap((_, h) =>
			HEAD_PIECES.map((id) => {
				const level = h === OPENS ? fine : h === 0 && !simple && id !== 'drum' ? 1 : 2;
				return [part(id, level), pieceIndex(h, id)] as const;
			})
		);
		// The telescope can be seen through the window; what comes after it only once the cover is off.
		const inner = INNER.map((id) => [part(id, fine), pieceIndex(OPENS, id)] as const);
		this.#hidden = part('fork', fine).index!.count + part('bench', fine).index!.count;
		this.#open = add(new Mesh(merged([...others, ...inner]), pieces), pieceDepth);
		const clear = [
			...HEADS.map(
				(_, h) => [part('window', h === OPENS ? fine : 1, true), pieceIndex(h, 'window')] as const
			),
			[part('telescope', fine, true), pieceIndex(OPENS, 'telescope')] as const,
			[part('bench', fine, true), pieceIndex(OPENS, 'bench')] as const
		];
		this.#glass = new Mesh(merged(clear), glass);
		this.#glass.renderOrder = 3;
		this.#light = new Mesh(pathGeometry(), lightMaterial());
		this.#light.renderOrder = 4;
		this.#dots = new Points(dotGeometry(), dotMaterial());
		this.#dots.renderOrder = 5;
		for (const o of [this.#glass, this.#light, this.#dots]) {
			o.frustumCulled = false;
			o.visible = false;
			scene.add(o);
			this.#made.push(o.geometry, o.material as ShaderMaterial);
		}
		for (const mesh of [...this.#body, ...this.#wings, ...this.#heads, this.#open])
			this.#made.push(mesh.geometry);
	}

	/**
	 * @param place where the craft stands and its partner, from `craftPlace` or `standing` (craft-views.ts)
	 * @param light `Heavens.light`
	 */
	update(view: View, state: Craft, place: Place, light: Daylight): void {
		const there = state.presence > 0.003;
		for (const mesh of this.#all()) mesh.visible = false;
		this.cost.triangles = this.cost.calls = 0;
		if (!there) return;
		this.#place.origin.copy(place.origin);
		this.#place.quat.copy(place.quat);
		this.#shine(view, state, place, light);
		this.#arrange(state, place, light);

		// How large the craft is, and how large a millimetre of each part.
		const eye = _eye.copy(view.position).sub(place.origin).applyQuaternion(_q.copy(place.quat).invert());
		const across = (2 * WING.to) / view.metresPerPixel(Math.max(1, eye.length()));
		const model = smoothstep(DOT.from, DOT.to, across);
		const shown = !view.behindEarth(place.origin);
		const glint = lerp(1 - model, 1 - smoothstep(DOT.to, DOT.until, across), light.night);
		this.#dot(view, state, place, light, shown ? glint : 0);
		if (model <= 0 || !shown) return;
		this.#shared.uSolid.value = Math.min(1, state.presence) * model;

		const open = state.opened > 0.001;
		const opened = _p.setFromMatrixPosition(this.#head);
		const size = (at: Vector3, reach: number) =>
			view.metresPerPixel(Math.max(0.2, eye.distanceTo(at) - reach));
		const f = this.#finest;
		const pick = (mpp: number, [a, b]: readonly [number, number], finest: number) =>
			Math.max(finest, mpp > b ? 2 : mpp > a ? 1 : 0);
		// Behind an open terminal the body is only a dim ground.
		const plain = state.opened > 0.45 ? 1 : 0;
		const body = this.#body[pick(size(_a.set(0, 0, 0), 2), COARSER.body, Math.max(plain, f.body))]!;
		// Each wing for itself. The finest only beside it: from the body one sees no more than its root.
		for (const mesh of this.#wings) mesh.count = 0;
		for (const w of [0, 1]) {
			const along = w ? -eye.x : eye.x;
			const near = Math.min(Math.max(along, WING.from), WING.to);
			const level = pick(
				size(_b.set(w ? -near : near, WING.axis, 0), 1),
				COARSER.wing,
				along > WING.from ? f.wing : Math.max(1, f.wing)
			);
			const mesh = this.#wings[level]!;
			mesh.setMatrixAt(mesh.count++, this.#wing[w]!);
			mesh.instanceMatrix.needsUpdate = true;
		}
		const mpp = size(opened, 0.2);
		const inside = open || mpp < INSIDE;
		const head = inside ? this.#open : this.#heads[mpp > COARSER.head ? 1 : 0]!;
		const all = this.#open.geometry.index!.count;
		this.#open.geometry.setDrawRange(0, state.opened > ROW.parts.cover.from ? all : all - this.#hidden);
		const shown_: Mesh[] = [body, head, ...this.#wings.filter((mesh) => mesh.count)];
		if (mpp < 0.006) shown_.push(this.#glass);
		for (const mesh of shown_) {
			mesh.visible = true;
			view.place(mesh, place.origin, place.quat, view.nearUnit);
			this.cost.calls++;
			const corners = Math.min(mesh.geometry.drawRange.count, mesh.geometry.index!.count);
			this.cost.triangles += (corners / 3) * (mesh instanceof InstancedMesh ? mesh.count : 1);
		}
		this.#beam(view, state, place, light);
	}

	*#all(): Generator<{ visible: boolean }> {
		yield* this.#body;
		yield* this.#wings;
		yield* this.#heads;
		yield this.#open;
		yield this.#glass;
		yield this.#light;
		yield this.#dots;
	}

	/** Where the Sun and the Earth are, seen from the craft, and what stands out. */
	#shine(view: View, state: Craft, place: Place, light: Daylight): void {
		const u = this.#shared;
		const r = place.origin.length();
		const up = u.uUp.value.copy(place.origin).divideScalar(r);
		u.uSun.value.copy(light.sun);
		u.uNight.value = light.night;
		u.uFill.value = light.fill;
		u.uRadius.value = r / EARTH_RADIUS;
		// In the shadow of the Earth; its edge is as wide as the air and the disc of the Sun make it.
		const height = up.dot(light.sun);
		const beside = Math.sqrt(Math.max(0, 1 - height * height)) * (r / EARTH_RADIUS);
		u.uDay.value = height > 0 ? 1 : smoothstep(0.994, 1.012, beside);
		// What surrounds the terminal goes further back than the rest of the craft around its large parts.
		const [antennas, array, terminal] = [0.76 * state.antennas, 0.76 * state.array, state.terminal];
		const most = Math.max(antennas, array, terminal);
		const quiet = u.uQuiet.value;
		quiet[BODY] = most;
		quiet[ANTENNA] = most - antennas;
		quiet[DISH] = most - antennas;
		quiet[ARRAY] = most - array;
		quiet[TERMINAL] = most - terminal;
		// The other two terminals are spoken about as well, but not once this one is open.
		quiet[REST] = Math.max(most - terminal, smoothstep(0.1, 0.5, state.opened));
		u.uUnit.value = view.nearUnit;
	}

	/** Puts the pieces of the terminals and the wings in their places, in the axes of the craft. */
	#arrange(state: Craft, place: Place, light: Daylight): void {
		const turned = _q.copy(place.quat).invert();
		const sun = _a.copy(light.sun).applyQuaternion(turned);
		const aim = _b.copy(place.aim).applyQuaternion(turned);
		// Wings have one axis: they turn until the cells look at the Sun as well as they can.
		const pitch = Math.atan2(sun.z, sun.y);
		for (const w of [0, 1]) {
			const m = this.#wing[w]!.makeRotationX(pitch);
			if (w) m.multiply(_m.makeRotationY(Math.PI));
			m.setPosition(0, WING.axis, 0);
		}
		HEADS.forEach((head, h) => {
			const own = h === OPENS;
			const { turn, tilt } = own ? aimOf(aim, head.facing) : { turn: h === 0 ? -14 : 22, tilt: -3 };
			const look = headTurn(head.facing, turn, tilt, _q);
			const o = own ? state.opened : 0;
			const at = own ? headAt(o, look, _p) : _p.fromArray(head.at);
			const base = _m.compose(at, look, ONE);
			if (own) this.#head.copy(base);
			for (const id of HEAD_PIECES) this.#put(h, id, base, o);
			if (own) for (const id of INNER) this.#put(h, id, base, o);
		});
		const u = this.#shared;
		this.#pieces.forEach((m, i) => {
			u.uPiece.value[i]!.copy(m);
			u.uPieceTurn.value[i]!.setFromMatrix4(m);
		});
		u.uPieceSolid.value.set(this.#solid);
	}

	#put(head: number, id: PieceId, base: Matrix4, opened: number): void {
		const i = pieceIndex(head, id);
		const { s, up, out, roll, from, to } = ROW.parts[id];
		const t = easeBoth(saturate((opened - from) / (to - from)));
		const at = _c.copy(CLOSED[id]).lerp(_d.set(X - out, up, s), t);
		if (id === 'bench') {
			// From the body up into the row, over what stands at the edge.
			const end = _d.set(X - out, up, s).applyMatrix4(base);
			_c.fromArray(ROW.home).lerp(end, t);
			_c.y += 0.16 * Math.sin(Math.PI * t);
			_s.setFromRotationMatrix(base).multiply(_r.setFromAxisAngle(Z, roll * DEG));
			this.#pieces[i]!.compose(_c, _r.identity().slerp(_s, t), ONE);
			this.#solid[i] = t > 0 ? 1 : 0;
			return;
		}
		// The fork and the drum turn until the axis of the drum lies in the row.
		const tip = id === 'fork' || id === 'drum' ? -90 * t : 0;
		_r.setFromAxisAngle(Z, roll * t * DEG).multiply(_s.setFromAxisAngle(AXIS_X, tip * DEG));
		this.#pieces[i]!.compose(at, _r, ONE).premultiply(base);
		this.#solid[i] = 1;
	}

	/** Where a part is in the world, and which way the terminal looks there. False if it is not shown. */
	anchor(id: AnchorId, out: Vector3, toward?: Vector3): boolean {
		const spot = SPOTS[id];
		const m =
			spot.on === 'craft'
				? IDENTITY
				: spot.on === 'wing'
					? this.#wing[0]!
					: spot.on === 'head'
						? this.#head
						: this.#pieces[pieceIndex(OPENS, spot.on)]!;
		out.fromArray(spot.at).applyMatrix4(m).applyQuaternion(this.#place.quat).add(this.#place.origin);
		toward?.set(0, 0, 1).transformDirection(this.#head).applyQuaternion(this.#place.quat);
		return true;
	}

	/** The way of the light through the open terminal, and a short way on towards the partner. */
	#beam(view: View, state: Craft, place: Place, light: Daylight): void {
		const strength = state.light * state.presence * smoothstep(0.96, 1, state.opened);
		if (strength <= 0.003) return;
		const mesh = this.#light;
		const u = mesh.material.uniforms;
		mesh.visible = true;
		view.place(mesh, place.origin, place.quat, view.nearUnit);
		u.uBench!.value.copy(this.#pieces[pieceIndex(OPENS, 'bench')]!);
		u.uHead!.value.copy(this.#head);
		u.uStrength!.value = strength;
		u.uWidth!.value = 1.5 * view.dpr;
		u.uViewport!.value.set(view.width * view.dpr, view.height * view.dpr);
		u.uColor!.value.copy(color('data')).lerp(DATA, light.night);
		this.cost.calls++;
		this.cost.triangles += mesh.geometry.instanceCount * 2;
	}

	#dot(view: View, state: Craft, place: Place, light: Daylight, strength: number): void {
		const { light: pale, strength: ink } = inkAt(light.night);
		const partner = view.behindEarth(place.partner) ? 0 : state.partner * state.presence * ink;
		const own = strength * state.presence * ink;
		if (own < 0.004 && partner < 0.004) return;
		const dots = this.#dots;
		dots.visible = true;
		const at = dots.geometry.getAttribute('position') as BufferAttribute;
		[place.origin, place.partner].forEach((p, i) => {
			const v = _a.copy(p).sub(view.position);
			// In front of the body, or it would hide its own dot.
			if (i === 0) v.multiplyScalar(Math.max(0, 1 - 3 / v.length()));
			// Beyond the far end of the near scene only the direction counts.
			const far = v.length() / view.nearUnit;
			v.multiplyScalar(Math.min(1, 3000 / far) / view.nearUnit);
			at.setXYZ(i, v.x, v.y, v.z);
		});
		at.needsUpdate = true;
		const u = dots.material.uniforms;
		u.uStrength!.value.set(own, partner);
		u.uRadius!.value = DOT.radius * view.dpr;
		u.uInk!.value.copy(pale ? INK : color('ink')).lerp(pale ? DATA : color('data'), state.tint);
		this.cost.calls++;
	}

	dispose(): void {
		for (const mesh of [
			...this.#body,
			...this.#wings,
			...this.#heads,
			this.#open,
			this.#glass,
			this.#light,
			this.#dots
		])
			mesh.removeFromParent();
		for (const wing of this.#wings) wing.dispose();
		for (const thing of this.#made) thing.dispose();
	}
}

const INK = new Color(NIGHT.ink);
const DATA = new Color(NIGHT.data);
const IDENTITY = new Matrix4();
const ONE = new Vector3(1, 1, 1);
const Z = new Vector3(0, 0, 1);
const AXIS_X = new Vector3(1, 0, 0);
const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();
const _d = new Vector3();
const _p = new Vector3();
const _eye = new Vector3();
const _m = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const _s = new Quaternion();
const easeBoth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const _e = new Euler();

// ── Geometry ────────────────────────────────────────────────────────────────

/** Where the sheet has the mirror film, as shares from its left and top edge: see FIELD in the build script. */
const FILM = { left: 1472 / 2048, bottom: 576 / 2048 } as const;

/** The same geometry with the number of the class that every corner belongs to. */
function classed(geometry: BufferGeometry, all?: number): BufferGeometry {
	const at = geometry.getAttribute('position');
	const uv = geometry.getAttribute('uv');
	const out = new Float32Array(at.count).fill(all ?? BODY);
	if (all === undefined)
		for (let i = 0; i < at.count; i++) {
			if (uv.getX(i) > FILM.left && uv.getY(i) < FILM.bottom) out[i] = ANTENNA;
			else
				for (const dish of DISHES.places) {
					const far = Math.hypot(at.getX(i) - dish.at[0]!, at.getZ(i) - dish.at[2]!);
					if (far < 0.55 || (far < 0.95 && at.getY(i) > 0.2)) out[i] = DISH;
				}
		}
	geometry.setAttribute('aClass', new BufferAttribute(out, 1));
	return geometry;
}

/** Several pieces in one geometry; every corner keeps the number of its piece. */
function merged(parts: readonly (readonly [BufferGeometry, number])[]): BufferGeometry {
	const out = new BufferGeometry();
	const corners = parts.reduce((n, [g]) => n + g.getAttribute('position').count, 0);
	const faces = parts.reduce((n, [g]) => n + g.index!.count, 0);
	const piece = new Float32Array(corners);
	const index = corners > 65535 ? new Uint32Array(faces) : new Uint16Array(faces);
	const copy = { position: 3, normal: 3, uv: 2, color: 3 } as const;
	for (const [key, size] of Object.entries(copy)) {
		const bytes = key === 'color';
		const array = bytes ? new Uint8Array(corners * size) : new Float32Array(corners * size);
		let at = 0;
		for (const [g] of parts) {
			// Glass has no place in the sheet of colours.
			const from = g.getAttribute(key)?.array as Float32Array | undefined;
			if (from) array.set(from, at);
			at += g.getAttribute('position').count * size;
		}
		out.setAttribute(key, new BufferAttribute(array, size, bytes));
	}
	let [first, filled] = [0, 0];
	for (const [g, id] of parts) {
		const n = g.getAttribute('position').count;
		piece.fill(id, first, first + n);
		const from = g.index!;
		for (let i = 0; i < from.count; i++) index[filled + i] = from.getX(i) + first;
		first += n;
		filled += from.count;
	}
	out.setAttribute('aPiece', new BufferAttribute(piece, 1));
	out.setIndex(new BufferAttribute(index, 1));
	return out;
}

/** A dot for the craft itself and one for its partner. */
function dotGeometry(): BufferGeometry {
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(new Float32Array(6), 3));
	geometry.setAttribute('aWhich', new BufferAttribute(new Float32Array([0, 1]), 1));
	return geometry;
}

/** Corners of the way of the light. The last number: 0 in the row, 1 on the bench. */
type Corner = readonly [number, number, number, 0 | 1];

/**
 * The light in the open terminal, for the model of the build script: in through the window, from the
 * large mirror to the small one and through the hole, along the row to the fast mirror, then part of
 * it to the detector and part into the glass fibre. What leaves comes from the second fibre, over a
 * mirror that aims a little ahead, and takes the same way out.
 */
function lightPath(): { a: Corner; b: Corner; from: number; to: number }[] {
	const { telescope, mirrors } = TERMINALS;
	const { window, telescope: tube, bench: table } = ROW.parts;
	const main = tube.s + telescope.back + 0.033 + 0.0017;
	const small = tube.s + telescope.front - 0.0305;
	const lines: { a: Corner; b: Corner; from: number; to: number }[] = [];
	const add = (points: readonly Corner[], from = 1, to = 1) =>
		points.slice(1).forEach((b, i) => lines.push({ a: points[i]!, b, from, to }));
	// Both run through the opening of the tube, whose middle is at 20 degrees before it is rolled.
	for (const degrees of [20 + tube.roll - 38, 20 + tube.roll + 38]) {
		const [c, s] = [Math.cos(degrees * DEG), Math.sin(degrees * DEG)];
		const at = (r: number, z: number): Corner => [X + r * c, r * s, z, 0];
		const wide = mirrors.main * 0.72;
		add([at(wide, window.s + 0.45), at(wide, window.s + 0.07)], 0, 1);
		add([
			at(wide, window.s + 0.07),
			at(wide, main),
			at(mirrors.small * 0.72, small),
			at(0.0004, main - 0.01)
		]);
	}
	add([
		[X, 0, main - 0.01, 0],
		[X, 0, table.s, 0]
	]);
	const on = ([x, z]: readonly number[]): Corner => [x!, 0, z!, 1];
	const b = TERMINALS.bench;
	add([on(b.fast), on(b.divider), on(b.splitter), on(b.detector)]);
	add([on(b.splitter), on([b.receiver[0]! + 0.0135, b.receiver[1]!])]);
	add([on([b.transmitter[0]!, b.transmitter[1]! + 0.0135]), on(b.second), on(b.divider)]);
	return lines;
}

function pathGeometry(): InstancedBufferGeometry {
	const geometry = new InstancedBufferGeometry();
	geometry.setAttribute(
		'position',
		new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)
	);
	geometry.setIndex([0, 1, 2, 0, 2, 3]);
	const lines = lightPath();
	geometry.setAttribute('aA', new InstancedBufferAttribute(new Float32Array(lines.flatMap((l) => l.a)), 4));
	geometry.setAttribute('aB', new InstancedBufferAttribute(new Float32Array(lines.flatMap((l) => l.b)), 4));
	geometry.setAttribute(
		'aFade',
		new InstancedBufferAttribute(new Float32Array(lines.flatMap((l) => [l.from, l.to])), 2)
	);
	geometry.instanceCount = lines.length;
	return geometry;
}

// ── Materials ───────────────────────────────────────────────────────────────

const uniforms = () => ({
	uPiece: { value: Array.from({ length: PIECES }, () => new Matrix4()) },
	uPieceTurn: { value: Array.from({ length: PIECES }, () => new Matrix3()) },
	uPieceSolid: { value: new Float32Array(PIECES).fill(1) },
	uQuiet: { value: new Float32Array(CLASSES) },
	uUp: { value: new Vector3(0, 1, 0) },
	uSun: { value: new Vector3(1, 0, 0) },
	uNight: { value: 0 },
	uFill: { value: 0 },
	/** Distance from the middle of the Earth, in radii of the Earth. */
	uRadius: { value: 1.08 },
	/** 1 in the light of the Sun, 0 in the shadow of the Earth. */
	uDay: { value: 1 },
	uSolid: { value: 1 },
	uUnit: { value: 1 },
	uPaper: { value: color('paper') }
});
type Shared = ReturnType<typeof uniforms>;

const PIECE_PARS = /* glsl */ `
attribute float aPiece;
uniform mat4 uPiece[${PIECES}];
uniform mat3 uPieceTurn[${PIECES}];
uniform float uPieceSolid[${PIECES}];
`;
/** The terminal that opens, with all that is in it, or one of the others. */
const PIECE_CLASS = `aPiece > ${pieceIndex(OPENS, 'cover') - 0.5} && aPiece < ${pieceIndex(OPENS, 'shoe') + 0.5} || aPiece > ${HEADS.length * HEAD_PIECES.length - 0.5} ? ${TERMINAL} : ${REST}`;
const PIECE_PLACE = 'vec3 transformed = (uPiece[int(aPiece + 0.5)] * vec4(position, 1.0)).xyz;';

/** Radiance and light of dark space around a satellite: the lit Earth below, black above. */
const ORBIT = /* glsl */ `
uniform vec3 uUp, uSun;
uniform float uNight, uFill, uRadius, uDay;
/** Light of the Sun on a surface that faces it, in the units of the scene. */
#define SUN_LIGHT 4.1
#define BLACKS 0.8
float hash3(vec3 p) {
	p = fract(p * 0.3183099 + 0.1);
	p *= 17.0;
	return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float lumps(vec3 x) {
	vec3 i = floor(x), f = fract(x);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
		mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float dayOn(vec3 n) {
	float h = dot(n, uSun);
	return 0.5 * (h + sqrt(h * h + 0.012));
}
/** The sunlit ground, and the share that is lit only for the picture. */
vec3 groundLight(vec3 n, float cloud) {
	vec3 tint = mix(vec3(0.074, 0.117, 0.168), vec3(0.50, 0.52, 0.53), cloud);
	return tint * (dayOn(n) * SUN_LIGHT * 0.3183 + uFill * 0.2);
}
/** A wide weak lamp from the upper left of the viewer, see \`Daylight.fill\`. Direction in view space. */
const vec3 LAMP = vec3(-0.52, 0.66, 0.54);
/** And a soft one from where the viewer is, a fifth of the Sun: nothing that faces us is black on black. */
#define FRONT (0.2 * SUN_LIGHT * 0.3183)
vec3 orbitIrradiance(vec3 normal, vec3 w) {
	float down = dot(w, -uUp);
	float seen = pow(clamp((down + 0.92) / 1.92, 0.0, 1.0), 1.75) * 0.85;
	vec3 side = w + uUp * down;
	vec3 earth = groundLight(normalize(uUp + side * 0.22), 0.45) * seen;
	float lamp = 0.5 + 0.5 * dot(normal, LAMP);
	float front = 0.35 + 0.65 * max(normal.z, 0.0);
	return PI * (earth + vec3(0.82, 0.90, 1.0) * uFill * (0.11 + 0.38 * lamp * lamp) + uFill * FRONT * front + 0.004);
}
vec3 orbitRadiance(vec3 r, vec3 w, float roughness) {
	float mu = dot(w, -uUp);
	float edge = sqrt(1.0 - 1.0 / (uRadius * uRadius));
	float soft = 0.004 + 0.55 * roughness * roughness + 0.10 * roughness;
	float share = smoothstep(edge - soft, edge + soft * 0.8, mu);
	// Where the ray meets the ground, or passes it most closely.
	vec3 p = uUp * uRadius;
	float b = dot(p, w);
	float disc = b * b - (uRadius * uRadius - 1.0);
	vec3 n = normalize(p + w * (-b - sqrt(max(disc, 0.0))));
	float clear = 1.0 - smoothstep(0.05, 0.45, roughness);
	float cloud = 0.28;
	if (clear > 0.0) {
		vec3 q = n * 26.0;
		float f = 0.7 * lumps(q + 1.5 * lumps(q * 0.5)) + 0.3 * lumps(q * 2.7);
		cloud = mix(cloud, 0.08 + 0.5 * smoothstep(0.35, 0.75, f), clear);
	}
	vec3 earth = groundLight(n, cloud);
	// The air as a bright line where the ground ends, and a veil before it.
	float rim = exp(-abs(mu - edge) / (0.006 + soft * 0.5)) * (0.006 / (0.006 + soft * 0.5));
	vec3 air = vec3(0.30, 0.52, 0.95) * (dayOn(n) * SUN_LIGHT * 0.25 + uFill * 0.10);
	vec3 light = earth * share + air * (rim * 0.9 + share * 0.35 * exp(-(mu - edge) / 0.09));
	float lamp = smoothstep(0.30 - 0.5 * roughness, 1.0, dot(r, LAMP));
	float front = smoothstep(-0.2, 1.0, r.z) * roughness;
	return light + vec3(0.80, 0.88, 1.0) * uFill * (0.85 * lamp * lamp + 0.03) + uFill * FRONT * front + 0.002;
}
`;

const IBL = /* glsl */ `
${ShaderChunk.envmap_physical_pars_fragment
	.replace('vec3 getIBLIrradiance(', 'vec3 studioIrradiance(')
	.replace('vec3 getIBLRadiance(', 'vec3 studioRadiance(')}
${ORBIT}
#ifdef USE_ENVMAP
	vec3 getIBLIrradiance(const in vec3 normal) {
		return mix(studioIrradiance(normal), orbitIrradiance(normal, transformNormalByInverseViewMatrix(normal, viewMatrix)), uNight);
	}
	vec3 getIBLRadiance(const in vec3 viewDir, const in vec3 normal, const in float roughness) {
		vec3 r = normalize(mix(reflect(-viewDir, normal), normal, pow4(roughness)));
		return mix(studioRadiance(viewDir, normal, roughness), orbitRadiance(r, transformDirectionByInverseViewMatrix(r, viewMatrix), roughness), uNight);
	}
#endif
`;

/** Parts that are not spoken about step back: into the dark, or into the paper. */
const STEP_BACK = /* glsl */ `#include <dithering_fragment>
	gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(sRGBTransferOETF(vec4(uPaper, 1.0)).rgb, gl_FragColor.rgb * 0.24, uNight), vQuiet * mix(0.62, 0.8, uNight));`;

function craftMaterial(source: MeshStandardMaterial, shared: Shared, pieces: boolean): MeshStandardMaterial {
	const material = new MeshStandardMaterial({
		map: source.map,
		normalMap: source.normalMap,
		roughnessMap: source.roughnessMap,
		metalnessMap: source.metalnessMap,
		metalness: 1,
		roughness: 1,
		vertexColors: true
	});
	material.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, shared);
		shader.vertexShader = shader.vertexShader
			.replace(
				'#include <common>',
				`#include <common>
				uniform float uQuiet[${CLASSES}];
				varying float vQuiet, vSolid;
				varying vec3 vLocal;
				${pieces ? PIECE_PARS : 'attribute float aClass;'}`
			)
			.replace(
				'#include <beginnormal_vertex>',
				pieces
					? 'vec3 objectNormal = uPieceTurn[int(aPiece + 0.5)] * normal;'
					: '#include <beginnormal_vertex>'
			)
			.replace(
				'#include <begin_vertex>',
				`${pieces ? PIECE_PLACE : '#include <begin_vertex>'}
				vLocal = position;
				vSolid = ${pieces ? 'uPieceSolid[int(aPiece + 0.5)]' : '1.0'};
				vQuiet = uQuiet[${pieces ? PIECE_CLASS : 'int(aClass + 0.5)'}];`
			);
		shader.fragmentShader = shader.fragmentShader
			.replace(
				'#include <common>',
				`#include <common>
				uniform float uSolid;
				uniform vec3 uPaper;
				varying float vQuiet, vSolid;
				varying vec3 vLocal;
				${DISSOLVE}`
			)
			.replace('#include <envmap_physical_pars_fragment>', IBL)
			.replace(
				'#include <clipping_planes_fragment>',
				'#include <clipping_planes_fragment>\nif (dissolved(min(vSolid, uSolid))) discard;'
			)
			.replace(
				'#include <color_fragment>',
				/* glsl */ `
				// From far away a pixel covers so much of the sheet that neighbours of the solar cells run into
				// them. Their mean is known. Place of the cells on the sheet: FIELD in the build script.
				vec2 wide_ = fwidth(vMapUv);
				float far_ = smoothstep(0.006, 0.02, max(wide_.x, wide_.y)) * step(vMapUv.x, 0.508) * step(vMapUv.y, 0.4375);
				diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.0105, 0.0120, 0.0170), far_);
				diffuseColor.rgb *= vColor.g * 1.59375;
				// The tone curve takes most from what is darkest: in space black cloth gets some of it back.
				diffuseColor.rgb *= 1.0 + BLACKS * uNight * (1.0 - smoothstep(0.02, 0.22, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))));
				// Coats of paint and castings are never quite even. Gone where it would be finer than a pixel.
				float grain = 0.0;
				if (vColor.b > 0.02) {
					vec3 step_ = fwidth(vLocal);
					float size = max(step_.x, max(step_.y, step_.z));
					float fine = 1.0 - smoothstep(0.0006, 0.0022, size), wide = 1.0 - smoothstep(0.010, 0.04, size);
					if (wide > 0.0) grain += (lumps(vLocal * 23.0) - 0.5) * wide * 0.45;
					if (fine > 0.0) grain += (lumps(vLocal * 430.0) - 0.5) * fine * 0.5;
					grain *= vColor.b;
				}
				diffuseColor.rgb *= 1.0 + 0.16 * grain;`
			)
			.replace(
				'#include <roughnessmap_fragment>',
				// The lamps of the paper look have sharp edges, which a mirror would tear into patches.
				'#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * (1.0 + 0.42 * grain), mix(0.17, 0.03, uNight), 1.0);\nroughnessFactor = mix(roughnessFactor, 0.3, far_);'
			)
			.replace(
				'#include <metalnessmap_fragment>',
				'#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - far_;'
			)
			.replace(
				'#include <aomap_fragment>',
				/* glsl */ `
				float open_ = vColor.r;
				float dotNV = saturate(dot(geometryNormal, geometryViewDir));
				reflectedLight.indirectDiffuse *= open_;
				reflectedLight.indirectSpecular *= saturate(pow(dotNV + open_, exp2(-16.0 * material.roughness - 1.0)) - 1.0 + open_);
				// Where no shadows are drawn, what lies deep gets less of the Sun.
				float sunlit = mix(1.0, uDay * SUN_LIGHT / 2.1, uNight)
				// Where it only grazes a face, a shadow map cannot tell light from shadow.
				#if NUM_DIR_LIGHTS > 0
					* smoothstep(0.01, 0.13, dot(geometryNormal, directionalLights[0].direction))
				#endif
				#ifndef USE_SHADOWMAP
					* smoothstep(0.3, 0.92, open_)
				#endif
				;
				reflectedLight.directDiffuse *= sunlit;
				reflectedLight.directSpecular *= sunlit;`
			)
			.replace('#include <dithering_fragment>', STEP_BACK);
	};
	material.customProgramCacheKey = () => `spacecraft${pieces ? '-pieces' : ''}`;
	return material;
}

/** Depth as the Sun sees it, for pieces that stand elsewhere than in the model, or dissolve. */
function craftDepth(shared: Shared, pieces: boolean): MeshDepthMaterial {
	const material = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
	material.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, shared);
		shader.vertexShader = shader.vertexShader
			.replace('#include <common>', `#include <common>\nvarying float vSolid;\n${pieces ? PIECE_PARS : ''}`)
			.replace(
				'#include <begin_vertex>',
				`${pieces ? PIECE_PLACE : '#include <begin_vertex>'}\nvSolid = ${pieces ? 'uPieceSolid[int(aPiece + 0.5)]' : '1.0'};`
			);
		shader.fragmentShader = shader.fragmentShader
			.replace(
				'#include <common>',
				`#include <common>\nuniform float uSolid;\nvarying float vSolid;\n${DISSOLVE}`
			)
			.replace(
				'#include <clipping_planes_fragment>',
				'#include <clipping_planes_fragment>\nif (dissolved(min(vSolid, uSolid))) discard;'
			);
	};
	material.customProgramCacheKey = () => `spacecraft-depth${pieces ? '-pieces' : ''}`;
	return material;
}

/** Coated glass: hardly there, except where it mirrors. The thin layer in a divider shines golden. */
function glassMaterial(shared: Shared): MeshStandardMaterial {
	const material = new MeshStandardMaterial({
		roughness: 0.03,
		vertexColors: true,
		metalness: 0,
		transparent: true,
		depthWrite: false
	});
	material.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, shared);
		shader.vertexShader = shader.vertexShader
			.replace(
				'#include <common>',
				`#include <common>\nuniform float uQuiet[${CLASSES}];\nvarying float vQuiet, vSolid;\n${PIECE_PARS}`
			)
			.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = uPieceTurn[int(aPiece + 0.5)] * normal;')
			.replace(
				'#include <begin_vertex>',
				`${PIECE_PLACE}\nvSolid = uPieceSolid[int(aPiece + 0.5)];\nvQuiet = uQuiet[${PIECE_CLASS}];`
			);
		shader.fragmentShader = shader.fragmentShader
			.replace(
				'#include <common>',
				'#include <common>\nuniform float uSolid;\nuniform vec3 uPaper;\nvarying float vQuiet, vSolid;'
			)
			.replace('#include <envmap_physical_pars_fragment>', IBL)
			.replace('#include <color_fragment>', 'float coat = 1.0 - smoothstep(0.35, 0.55, vColor.g);')
			.replace(
				'#include <opaque_fragment>',
				/* glsl */ `
				float sunlit = mix(1.0, uDay * SUN_LIGHT / 2.1, uNight);
				vec3 shine = reflectedLight.directSpecular * sunlit + reflectedLight.indirectSpecular * vec3(0.86, 1.0, 0.95);
				// Cubes are marked by a higher tone: thick glass with ground edges is easier to see than a window.
				float cube = smoothstep(0.7, 0.85, vColor.g);
				float body_ = mix(mix(0.07, 0.24, cube), 0.55, coat);
				vec3 own = mix(mix(vec3(0.16, 0.20, 0.23), vec3(0.42, 0.50, 0.54), cube), vec3(0.46, 0.33, 0.16), coat);
				float cover_ = clamp(max(shine.r, max(shine.g, shine.b)) + body_, 0.0, 1.0);
				outgoingLight = (own * body_ + shine) / max(cover_, 1e-3);
				diffuseColor.a = cover_ * min(vSolid, uSolid) * (1.0 - 0.8 * vQuiet);
				#include <opaque_fragment>`
			);
	};
	material.customProgramCacheKey = () => 'spacecraft-glass';
	return material;
}

const lightMaterial = () =>
	new ShaderMaterial({
		transparent: true,
		depthWrite: false,
		uniforms: {
			uBench: { value: new Matrix4() },
			uHead: { value: new Matrix4() },
			uViewport: { value: new Vector2(1, 1) },
			uWidth: { value: 1.5 },
			uStrength: { value: 0 },
			uColor: { value: new Color() }
		},
		vertexShader: /* glsl */ `
			attribute vec4 aA, aB;
			attribute vec2 aFade;
			uniform mat4 uBench, uHead;
			uniform float uWidth;
			varying float vEdge, vFade;
			${RIBBON}
			vec4 at(vec4 p) {
				vec4 clip = projectionMatrix * modelViewMatrix * (p.w > 0.5 ? uBench : uHead) * vec4(p.xyz, 1.0);
				clip.z -= 0.00002 * clip.w;
				return clip;
			}
			void main() {
				vFade = mix(aFade.x, aFade.y, position.x);
				gl_Position = ribbon(at(aA), at(aB), position.x, position.y, uWidth, vEdge);
			}`,
		fragmentShader: /* glsl */ `
			varying float vEdge, vFade;
			uniform vec3 uColor;
			uniform float uStrength, uWidth;
			${RIBBON.slice(RIBBON.indexOf('float coverage'))}
			void main() {
				float a = coverage(vEdge, uWidth) * vFade * uStrength;
				if (a < 0.004) discard;
				gl_FragColor = vec4(uColor, a);
				#include <colorspace_fragment>
			}`
	});

/** The same dot as those of the catalogue. */
const dotMaterial = () =>
	new ShaderMaterial({
		transparent: true,
		depthWrite: false,
		uniforms: { uStrength: { value: new Vector2() }, uRadius: { value: 1.3 }, uInk: { value: new Color() } },
		vertexShader: /* glsl */ `
			attribute float aWhich;
			uniform vec2 uStrength;
			uniform float uRadius;
			varying float vTone;
			void main() {
				vTone = aWhich < 0.5 ? uStrength.x : uStrength.y;
				gl_Position = vTone < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(position, 1.0);
				gl_PointSize = 2.0 * uRadius + 2.0;
			}`,
		fragmentShader: /* glsl */ `
			varying float vTone;
			uniform float uRadius;
			uniform vec3 uInk;
			void main() {
				float d = length(gl_PointCoord - 0.5) * (2.0 * uRadius + 2.0);
				float a = clamp(uRadius + 0.5 - d, 0.0, 1.0) * vTone;
				if (a < 0.004) discard;
				gl_FragColor = vec4(uInk, a);
				#include <colorspace_fragment>
			}`
	});
