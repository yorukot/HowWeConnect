/**
 * The neighbourhood of "How data travels": the home with its devices, the street and what is
 * under it, the houses around, the cell site and the exchange.
 *
 * Models arrive package by package and are drawn at the places they were modelled at. Parts
 * that cannot be seen are not drawn: the inside of the flat and of the hall only while they
 * are open, details only while they are large enough to be made out. The models stand on
 * paper and fade into it towards the edge, and behind the column of text.
 */
import {
	Color,
	Frustum,
	Group,
	InstancedBufferAttribute,
	InstancedMesh,
	Matrix4,
	Mesh,
	type MeshDepthMaterial,
	MeshStandardMaterial,
	PlaneGeometry,
	Quaternion,
	type Scene,
	ShaderMaterial,
	Sphere,
	Vector3
} from 'three';
import cellLayout from '../../travel/layout/cell.json';
import exchangeLayout from '../../travel/layout/exchange.json';
import homeLayout from '../../travel/layout/home.json';
import streetLayout from '../../travel/layout/street.json';
import { houses, type Placed, treesAround } from '../../travel/city';
import { QUARTER } from '../../travel/place';
import { isLink } from '../../travel/routes';
import type { Travel } from '../../travel/state';
import { DEG, lerp, loglerp, smoothstep } from '../../world/math';
import { sightline } from '../../world/layout';
import type { Model } from '../models';
import type { TierSpec } from '../quality';
import { PAPER, PAPER_MIDDLE, paperUniforms, setPaper } from '../shaders/paper';
import type { View } from '../view';
import { Assembly, type Copy, type Thing } from './assembly';
import { type Cut, cutAt, type Cuts, dissolvingDepth, DISSOLVE } from './cutaway';
import { PhoneScreen } from './screen';
import { TRAIN_TRIANGLES } from './waves';

export type PackageId = 'home' | 'devices' | 'street' | 'city' | 'cell' | 'exchange';

/** A footprint on the ground, in metres east and south. */
export interface Plot {
	x: number;
	z: number;
	width: number;
	depth: number;
	/** Degrees by which it is turned, clockwise from above. */
	turn?: number;
}

/** The bearing of the usual view, which the light belongs to. */
export const VIEW_BEARING = 150;
/** Axes of the key light for `Studio.update`: they stay with the houses, not with the camera. */
export const QUARTER_LIGHT = (() => {
	const s = sightline(VIEW_BEARING);
	const dir = (d: { east: number; north: number }) =>
		new Vector3().addScaledVector(QUARTER.east, d.east).addScaledVector(QUARTER.north, d.north);
	return { right: dir(s.right), up: QUARTER.up, toward: dir(s.away).negate() };
})();

type Opening = 'home' | 'ground' | 'hall' | 'trench';
const OPENING: Record<PackageId, Opening> = {
	home: 'home',
	devices: 'home',
	street: 'ground',
	city: 'ground',
	cell: 'ground',
	exchange: 'hall'
};

/**
 * The pieces of the road between the home and the exchange. They have an opening of their own,
 * along which one follows the other, so that the road can open ahead of the signal.
 */
const PIECE = /^cut-west-(\d+)$/;
const trenchCut = (name: string): Cut | null => {
	const i = Number(PIECE.exec(name)?.[1] ?? 0) - 1;
	const { pieces } = streetLayout.trench;
	const step = 1 / (pieces + 1);
	return i < 0
		? null
		: { move: [0, 1.2, 0], from: i * step, to: (i + 2) * step, fade: [(i + 0.7) * step, (i + 1.8) * step] };
};
const WEST = /^(cut-west|in-ducts-west)/;

/** What a layout file may say about the parts of its model. */
interface Layout {
	/** Places of a part that is modelled once and drawn many times: x, y, z and the turn in degrees. */
	places?: Readonly<Record<string, readonly (readonly number[])[]>>;
	cuts?: Cuts;
}
const LAYOUTS: Partial<Record<PackageId, Layout>> = {
	home: homeLayout as unknown as Layout,
	street: streetLayout as unknown as Layout,
	cell: cellLayout as unknown as Layout,
	exchange: exchangeLayout as unknown as Layout
};

/** Where every part of a model stands: at its places, or where it was modelled. */
export function copiesOf(model: Model, places: Layout['places'] = {}): Copy[] {
	const things = new Set([...model.keys()].map((name) => name.replace(/-(mid|low)$/, '')));
	return [...things].flatMap((thing) =>
		places[thing]
			? places[thing].map(([x = 0, y = 0, z = 0, turn = 0]) => ({
					thing,
					matrix: new Matrix4().makeRotationY(turn * DEG).setPosition(x, y, z)
				}))
			: [{ thing, matrix: new Matrix4() }]
	);
}

/** The kit of the city at its places; the ground and whatever else it brings stays where it is. */
function cityCopies(model: Model): Copy[] {
	const put = ({ thing, x, y, z, turn, wide, high, tint }: Placed): Copy => {
		const c = tint ? new Color(tint) : null;
		return {
			thing,
			matrix: new Matrix4()
				.makeRotationY(turn * DEG)
				.scale(new Vector3(wide, high, wide))
				.setPosition(x, y, z),
			...(c && { tint: [c.r, c.g, c.b] as const })
		};
	};
	const kit = [...houses().flatMap((h) => [h, ...h.onRoof]), ...treesAround()].map(put);
	const used = new Set(kit.map((c) => c.thing));
	return [...copiesOf(model).filter((c) => !used.has(c.thing)), ...kit];
}

/** Parts that are only there to be seen through an opening. */
const INSIDE: Partial<Record<PackageId, RegExp>> = {
	home: /^(in-|room|flat|desk|chair|table|sideboard|bed|shelf|furniture)/,
	devices: /./,
	street: /^(in-|duct|chamber|soil|handhole)/,
	exchange: /^(in-|hall|rack|frame|tray)/
};

type Tier = 'low' | 'medium' | 'high';
type Sizes = readonly [number, number];
/** Pixels across from which a thing is drawn in full and in its middle version. */
const FINE: Record<Tier, Sizes> = { high: [240, 60], medium: [460, 130], low: [1100, 320] };
/** The devices are what the close views are about. */
const FINE_DEVICES: Record<Tier, Sizes> = { high: [200, 60], medium: [260, 110], low: [340, 160] };
/** There are many houses, and most of what they have to show is in their middle version. */
const FINE_CITY: Record<Tier, Sizes> = { high: [430, 120], medium: [1100, 300], low: [6000, 620] };
/** How far the model goes before it fades and is gone, in metres from its middle. */
const RIM: Record<Tier, Sizes> = { high: [540, 880], medium: [480, 760], low: [300, 490] };
/** From high above the whole model is in the picture; further out it has gaps, so it ends before them. */
const EDGE_ALOFT = 475;
/** There the edge is a line, and the model is clear up to this part of it. */
const CLEAR_ALOFT = 0.82;
/** The other cables in the open hall are yellow and green, and step back behind the one of the signal. */
const MUTED = 0.8;
/** Half the size of a device, in metres. */
const DEVICE = 0.2;
/** Metres from which on only a strong machine draws the shadows of the model, and where they begin to go. */
const SHADE_ENDS = [900, 600] as const;
/** Things smaller than this many pixels are left out. */
const SMALLEST: Record<Tier, number> = { high: 1.6, medium: 3, low: 5 };
/**
 * Triangles of everything else in the picture on a weak machine: the globe near the ground, with
 * the maps from some hundred metres on, and with all their streets higher up, each with the
 * distances between which that comes; and the lines of the signal. The waves come on top.
 */
export const BESIDE = {
	ground: 30_500,
	maps: { triangles: 58_000, from: [560, 760] },
	streets: { triangles: 82_000, from: [1500, 2800] },
	lines: 8_200
} as const;
/** At most so much larger than usual must a thing be to be drawn as finely, to stay within the budget. */
const STRICTEST = 8;
/** How soon a package becomes simpler for that, as a power: the city first, the devices last. */
const YIELDS: Record<PackageId, number> = {
	city: 2,
	street: 1,
	cell: 1,
	home: 1,
	exchange: 1,
	devices: 0.5
};

interface Amount {
	value: number;
}

interface Item {
	readonly thing: Thing;
	readonly cut: Cut | null;
	readonly inside: boolean;
	readonly opening: Opening;
	/** Pixels across at the moment, or −1 if it is not to be drawn at all. */
	size: number;
	/** It is in the picture, and not beside it. */
	seen: boolean;
}

interface Package {
	id: PackageId;
	assembly: Assembly;
	items: Item[];
	sizes: Sizes;
	/** Everything in its simplest version, because nobody can make out more. */
	plain: boolean;
	/** How far it steps back when the surroundings do. */
	haze: Amount;
	/** How far its vivid colours are taken back. */
	muted: Amount;
}

/** How much each package gives way to what the scene is about. */
const QUIET: Record<PackageId, number> = {
	home: 0.25,
	devices: 0,
	street: 0.45,
	city: 0.78,
	cell: 0.3,
	exchange: 0.3
};

export class Quarter {
	readonly group = new Group();
	readonly #packages = new Map<PackageId, Package>();
	readonly #depth: MeshDepthMaterial = dissolvingDepth();
	readonly #scene: Scene;
	readonly #shared = paperUniforms();
	/** Metres in one unit of the scene. */
	readonly #unit = { value: 1 };
	/** From high above the model stands on a map, not on paper, and dissolves instead of turning pale. */
	readonly #aloft = { value: 0 };
	readonly #frustum = new Frustum();
	readonly #toScreen = new Matrix4();
	readonly #ball = new Sphere();
	readonly #turn = new Quaternion();
	readonly #ground: Mesh<PlaneGeometry, MeshStandardMaterial>;
	#pools: InstancedMesh<PlaneGeometry, ShaderMaterial> | null = null;
	#plots: Plot[] = [];
	#phone: PhoneScreen | null = null;
	#spec: TierSpec;
	readonly #eye = new Vector3();
	readonly #move = new Vector3();

	/** @param label the name of the mobile network on the phone, from the texts of the interface */
	constructor(
		scene: Scene,
		spec: TierSpec,
		readonly label: string
	) {
		this.#scene = scene;
		this.#spec = spec;
		this.group.visible = false;
		scene.add(this.group);
		// The panels of the studio turn with the light, so that reflections agree with it.
		this.#turn.setFromAxisAngle(new Vector3(0, 1, 0), 28 * DEG).premultiply(QUARTER.quat);

		const soil = new MeshStandardMaterial({ color: '#dedbd1', roughness: 1, transparent: true });
		this.#ground = new Mesh(new PlaneGeometry(1000, 1000).rotateX(-Math.PI / 2), soil);
		this.#paper(soil, { value: 0 }, { value: 0 }, true);
		this.#ground.position.set(PAPER_MIDDLE.x, -0.06, PAPER_MIDDLE.y);
		this.#ground.receiveShadow = true;
		this.#ground.renderOrder = -3;
		this.group.add(this.#ground);
		const of = ({ building }: { building: { x: number[]; z: number[] } }): Plot => ({
			x: (building.x[0]! + building.x[1]!) / 2,
			z: (building.z[0]! + building.z[1]!) / 2,
			width: building.x[1]! - building.x[0]!,
			depth: building.z[1]! - building.z[0]!
		});
		this.stand([of(homeLayout), of(cellLayout), of(exchangeLayout)]);
	}

	set spec(spec: TierSpec) {
		this.#spec = spec;
	}

	/**
	 * Adds a package when its model has arrived.
	 * @param copies where its parts stand, if not where its layout file says
	 * @param cuts what the openings do to its parts, if not what its layout file says
	 */
	add(id: PackageId, model: Model, copies?: readonly Copy[], cuts?: Cuts): void {
		if (this.#packages.has(id)) return;
		const layout = LAYOUTS[id] ?? {};
		const opens = cuts ?? layout.cuts ?? {};
		const haze = { value: 0 };
		const muted = { value: 0 };
		const screen = model.get('phone-screen')?.[0];
		if (screen) {
			this.#phone = new PhoneScreen(screen.geometry, homeLayout.devices.phone, this.label, this.#shared);
			this.group.add(this.#phone.mesh);
		}
		const rest: Model = new Map([...model].filter(([name]) => name !== 'phone-screen'));
		const dress = (material: MeshStandardMaterial) => {
			const own = material.clone();
			own.vertexColors = true;
			own.envMap = this.#scene.environment;
			own.envMapIntensity = 0.82;
			own.envMapRotation.setFromQuaternion(this.#turn);
			this.#paper(own, haze, muted, false);
			return own;
		};
		const places = copies ?? (id === 'city' ? cityCopies(rest) : copiesOf(rest, layout.places));
		const assembly = new Assembly(this.group, rest, places, dress, this.#depth);
		if (id === 'city') {
			this.stand(houses());
			// From here on there is a real one.
			this.#ground.visible = !model.has('ground');
		}
		this.#packages.set(id, {
			id,
			assembly,
			haze,
			muted,
			sizes: FINE.high,
			plain: false,
			items: assembly.things.map((thing) => ({
				thing,
				cut: trenchCut(thing.name) ?? opens[thing.name] ?? null,
				opening: id === 'street' && WEST.test(thing.name) ? 'trench' : OPENING[id],
				inside: INSIDE[id]?.test(thing.name) ?? false,
				size: -1,
				seen: false
			}))
		});
	}

	has(id: PackageId): boolean {
		return this.#packages.has(id);
	}

	/** Soft shade on the ground around buildings, which also stands in for shadow maps. */
	stand(plots: readonly Plot[]): void {
		this.#plots.push(...plots);
		this.#pools?.removeFromParent();
		this.#pools?.geometry.dispose();
		this.#pools?.dispose();
		const material = this.#pools?.material ?? this.#poolMaterial();
		const geometry = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
		const size = new InstancedBufferAttribute(new Float32Array(this.#plots.length * 2), 2);
		geometry.setAttribute('aHalf', size);
		const mesh = (this.#pools = new InstancedMesh(geometry, material, this.#plots.length));
		const m = new Matrix4();
		this.#plots.forEach(({ x, z, width, depth, turn = 0 }, i) => {
			size.setXY(i, width / 2, depth / 2);
			mesh.setMatrixAt(i, m.makeRotationY(-turn * DEG).setPosition(x, 0.02, z));
		});
		mesh.frustumCulled = false;
		mesh.renderOrder = -1;
		this.group.add(mesh);
	}

	#poolMaterial(): ShaderMaterial {
		return new ShaderMaterial({
			transparent: true,
			depthWrite: false,
			polygonOffset: true,
			polygonOffsetFactor: -1,
			polygonOffsetUnits: -4,
			uniforms: this.#shared,
			vertexShader: /* glsl */ `
				attribute vec2 aHalf;
				varying vec2 vP, vHalf;
				varying vec3 vPlace;
				const float REACH = 5.0;
				void main() {
					vHalf = aHalf;
					vP = position.xz * 2.0 * (aHalf + REACH);
					vec4 p = instanceMatrix * vec4(vP.x, 0.0, vP.y, 1.0);
					vPlace = p.xyz;
					gl_Position = projectionMatrix * modelViewMatrix * p;
				}`,
			fragmentShader: /* glsl */ `
				varying vec2 vP, vHalf;
				varying vec3 vPlace;
				${PAPER}
				void main() {
					vec2 q = abs(vP) - vHalf;
					float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
					float a = 0.34 * exp(-max(d, 0.0) / 1.5) * (1.0 - smoothstep(3.6, 5.0, d));
					gl_FragColor = vec4(0.16, 0.15, 0.13, a * (1.0 - inPaper()));
				}`
		});
	}

	/** Lets a material fade into the paper; things also dissolve, the ground becomes clear. */
	#paper(material: MeshStandardMaterial, haze: Amount, muted: Amount, ground: boolean): void {
		const glass = !ground && material.transparent;
		material.onBeforeCompile = (shader) => {
			Object.assign(shader.uniforms, this.#shared, {
				uHaze: haze,
				uMuted: muted,
				uUnit: this.#unit,
				uAloft: this.#aloft
			});
			shader.vertexShader = shader.vertexShader
				.replace('#include <common>', '#include <common>\nvarying vec3 vPlace;')
				.replace(
					'#include <project_vertex>',
					/* glsl */ `#include <project_vertex>
					vec4 place = vec4(transformed, 1.0);
					#ifdef USE_BATCHING
						place = batchingMatrix * place;
					#endif
					${ground ? `place.xz += vec2(${PAPER_MIDDLE.x.toFixed(1)}, ${PAPER_MIDDLE.y.toFixed(1)});` : ''}
					vPlace = place.xyz;`
				);
			shader.fragmentShader = shader.fragmentShader
				.replace(
					'#include <common>',
					`#include <common>\nvarying vec3 vPlace;\nuniform float uHaze, uMuted, uUnit, uAloft;\n${PAPER}\n${DISSOLVE}`
				)
				.replace(
					'#include <clipping_planes_fragment>',
					ground
						? `float gone = inPaper();
							if (gone > 0.995 ${HOLES}) discard;`
						: /* glsl */ `
							// First the edge dissolves where it is paper already, then the rest takes its colours back.
							float pale = 1.0 - smoothstep(0.5, 1.0, uAloft);
							float left = (1.0 - beyondRim() * smoothstep(0.0, 0.5, uAloft)) * mix(uPresence, smoothstep(0.0, 0.3, uPresence), pale);
							float gone = mix(behindText(), inPaper(), pale);
							#ifdef USE_COLOR_ALPHA
								left = min(left, vColor.a);
							#endif
							if (dissolved(left)) discard;`
				)
				.replace(
					'#include <dithering_fragment>',
					ground
						? `#include <dithering_fragment>
							gl_FragColor.a *= 1.0 - gone;`
						: /* glsl */ `#include <dithering_fragment>
							vec3 tone = gl_FragColor.rgb;
							float vivid = max(tone.r, max(tone.g, tone.b)) - min(tone.r, min(tone.g, tone.b));
							vec3 muted = mix(vec3(dot(tone, vec3(0.3, 0.59, 0.11))), vec3(0.8), 0.3);
							gl_FragColor.rgb = mix(tone, muted, uMuted * smoothstep(0.06, 0.24, vivid));
							gl_FragColor.rgb = mix(gl_FragColor.rgb, sRGBTransferOETF(vec4(uPaper, 1.0)).rgb,
								1.0 - (1.0 - gone) * (1.0 - uHaze));
							${glass ? '// A pane is not noticed on the way through it.\ngl_FragColor.a *= smoothstep(0.1, 1.5, length(vViewPosition) * uUnit);' : ''}`
				);
		};
		material.customProgramCacheKey = () => `quarter${ground ? '-ground' : glass ? '-glass' : ''}`;
	}

	update(view: View, travel: Travel): void {
		const { presence } = travel;
		const on = presence > 0.01 && view.dist < 6000 && this.#near(view);
		this.group.visible = on;
		if (!on) return;
		view.place(this.group, QUARTER.origin, QUARTER.quat, view.nearUnit);
		setPaper(this.#shared, view, presence, travel.margin);
		this.#unit.value = view.nearUnit;
		const eye = this.#eye;
		const tier = this.#tier;
		// From low down, near houses hide the far ones; only a strong machine draws them anyway.
		const low = tier === 'high' ? 1 : lerp(tier === 'low' ? 0.5 : 0.62, 1, smoothstep(40, 170, eye.y));
		// Where the map takes over a weak machine has both to draw, and lets go of the edge first.
		const near = low * (tier === 'low' ? lerp(1, 0.5, smoothstep(600, 1150, view.dist)) : 1);
		const [clear, gone] = RIM[tier];
		const aloft = smoothstep(700, 1300, view.dist);
		const edge = Math.min(gone * near, EDGE_ALOFT);
		const rim = this.#shared.uRim.value.set(
			lerp(clear * near, CLEAR_ALOFT * edge, aloft),
			lerp(gone * near, edge, aloft)
		);
		this.#aloft.value = smoothstep(900, 1600, view.dist);
		// A large window does not make the machine stronger: there things get larger, but not finer.
		const large = tier === 'high' ? 1 : Math.max(1, view.height / 900);
		const perPixel = view.metresPerPixel(1) * large;
		const indoors = travel.home > 0.002;
		for (const pack of this.#packages.values()) {
			const { id, assembly, items } = pack;
			assembly.visible = id !== 'devices' || indoors;
			pack.haze.value = QUIET[id] * travel.quiet;
			if (id === 'exchange') pack.muted.value = MUTED * inHall(travel, view);
			pack.sizes = (id === 'city' ? FINE_CITY : id === 'devices' ? FINE_DEVICES : FINE)[tier];
			// In front of the open hall its walls hide whatever stands behind them, and from the flat
			// hardly anything of the street is seen.
			pack.plain =
				view.dist < 20 &&
				((id === 'city' && travel.hall > 0.9) ||
					(id === 'street' && tier !== 'high' && travel.ground < 0.01));
			for (const item of items) {
				const { thing, cut, inside, opening } = item;
				const { center, radius } = thing.sphere;
				const open = travel[opening];
				const there =
					(id !== 'devices' || indoors) &&
					!(inside && open <= 0.002) &&
					!(cut && cutAt(cut, open, this.#move) < 0.002) &&
					!(
						id === 'city' && Math.hypot(center.x - PAPER_MIDDLE.x, center.z - PAPER_MIDDLE.y) > rim.y + radius
					);
				const distance = Math.max(center.distanceTo(eye) - radius, view.dist * 0.2);
				// A lead is long, but what there is to see on it is small.
				const width = 2 * (id === 'devices' ? Math.min(radius, DEVICE) : radius);
				item.size = there ? width / (perPixel * distance) : -1;
			}
		}
		this.#shade = tier === 'high' ? 1 : smoothstep(...SHADE_ENDS, view.dist);
		const strict = tier === 'low' ? this.#strictness(view, travel) : 1;
		for (const pack of this.#packages.values()) {
			for (const mesh of pack.assembly.meshes) mesh.castShadow = this.#shade > 0;
			for (const item of pack.items) {
				const { thing, cut, opening } = item;
				const solid = cut ? cutAt(cut, travel[opening], this.#move) : 1;
				pack.assembly.show(thing, this.#level(pack, item.size, strict), solid, cut ? this.#move : null);
			}
		}
		if (this.#phone) {
			this.#phone.mesh.visible = indoors && view.dist < 12;
			this.#phone.update(travel.phone);
		}
	}

	#shade = 1;
	/** How strong the shadows are that the model casts. */
	get shade(): number {
		return this.#shade;
	}

	/** How finely a thing of this many pixels is drawn; −1 not at all. */
	#level({ id, sizes, plain }: Package, size: number, strict: number): number {
		const k = strict === 1 ? 1 : strict ** YIELDS[id];
		if (size < SMALLEST[this.#tier] * k) return -1;
		return plain ? 2 : size > sizes[0] * k ? 0 : size > sizes[1] * k ? 1 : 2;
	}

	/**
	 * How much stricter than usual the levels of detail have to be, so that the whole picture stays
	 * within the triangles that a weak machine is given. It follows the camera without a step.
	 */
	#strictness(view: View, travel: Travel): number {
		this.group.updateMatrix();
		const { projectionMatrix, matrixWorldInverse } = view.near;
		this.#toScreen.multiplyMatrices(projectionMatrix, matrixWorldInverse).multiply(this.group.matrix);
		this.#frustum.setFromProjectionMatrix(this.#toScreen);
		for (const { items } of this.#packages.values())
			for (const item of items) {
				item.seen = item.size > 0;
				if (!item.seen) continue;
				const ball = this.#ball.copy(item.thing.sphere);
				// Where a part has been moved to while a wall or the street is open.
				if (item.cut) {
					cutAt(item.cut, travel[item.opening], this.#move);
					ball.center.add(this.#move);
				}
				item.seen = this.#frustum.intersectsSphere(ball);
			}
		const { ground, maps, streets, lines } = BESIDE;
		const mapped = lerp(ground, maps.triangles, smoothstep(maps.from[0], maps.from[1], view.dist));
		const beside = lerp(mapped, streets.triangles, smoothstep(streets.from[0], streets.from[1], view.dist));
		let budget = this.#spec.triangles - beside;
		let lined = Math.max(travel.ethernet, travel.wifi, travel.cellular, travel.traffic) > 0.004;
		for (const { on, glow } of travel.signals) {
			if (!on || glow <= 0.004) continue;
			if (isLink(on)) budget -= TRAIN_TRIANGLES;
			else lined = true;
		}
		if (lined) budget -= lines;
		const fits = (strict: number) => {
			let left = budget;
			for (const pack of this.#packages.values())
				for (const { thing, size, seen } of pack.items) {
					const level = seen ? this.#level(pack, size, strict) : -1;
					if (level >= 0) left -= thing.triangles[level]!;
				}
			return left >= 0;
		};
		if (fits(1)) return 1;
		let [loose, strict] = [1, STRICTEST];
		for (let i = 0; i < 7; i++) {
			const k = loglerp(loose, strict, 0.5);
			if (fits(k)) strict = k;
			else loose = k;
		}
		return strict;
	}

	get #tier(): Tier {
		return this.#spec.triangles > 500_000 ? 'high' : this.#spec.triangles > 200_000 ? 'medium' : 'low';
	}

	/** Finds the camera in the neighbourhood, and whether it is anywhere near it. */
	#near(view: View): boolean {
		const p = this.#move.copy(view.position).sub(QUARTER.origin);
		this.#eye.set(p.dot(QUARTER.east), p.dot(QUARTER.up), -p.dot(QUARTER.north));
		return p.lengthSq() < 1e8;
	}

	/** Triangles of the parts of every package that are on show, for tuning the levels of detail. */
	get triangles(): Partial<Record<PackageId, number>> {
		const shown = [...this.#packages.values()].filter(({ assembly }) => assembly.meshes[0]?.visible);
		return Object.fromEntries(shown.map(({ id, assembly }) => [id, assembly.triangles]));
	}

	dispose(): void {
		this.group.removeFromParent();
		for (const { assembly } of this.#packages.values()) assembly.dispose();
		this.#packages.clear();
		this.#depth.dispose();
		this.#ground.geometry.dispose();
		this.#ground.material.dispose();
		this.#pools?.geometry.dispose();
		this.#pools?.material.dispose();
		this.#pools?.dispose();
		this.#phone?.dispose();
	}
}

/** How far the camera is in the open hall of the exchange, where the equipment is what there is to see. */
export const inHall = (travel: Travel, view: View): number =>
	smoothstep(0.85, 1, travel.hall) * (1 - smoothstep(22, 40, view.dist));

/** The ground is left out where the street has its own, and where it is dug up. */
const HOLES = (() => {
	const { road, park } = streetLayout;
	const strip = (x: number[], z0: number, z1: number) =>
		`(vPlace.x > ${x[0]!.toFixed(1)} && vPlace.x < ${x[1]!.toFixed(1)} && vPlace.z > ${z0.toFixed(1)} && vPlace.z < ${z1.toFixed(1)})`;
	return `|| ${strip(road.x, road.pavement[0]!, road.farPavement[1]!)} || ${strip(park.x, park.z[0]!, park.z[1]!)}`;
})();
