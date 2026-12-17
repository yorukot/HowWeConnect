/**
 * Draws the part `graph` of Part 08 (`src/lib/divide/graph.ts`): autonomous systems as points and their
 * observed links as lines, first at their anchors on the globe, then in the layout of the whole graph.
 *
 * Where each network is comes from three tables on the graphics card, one row per network in the order of
 * the files: its place in the layout, its anchor, and what it is (rings from AS15169, country, whether it
 * is chosen). Every draw reads them by row, so moving from the globe to the layout, revealing the first k
 * rows and choosing a network are uniforms or a few bytes, never new geometry.
 *
 * Draws: one `Points` for all networks; one `LineSegments` for each level of detail of the links, of which
 * the quality decides how many are drawn; one instanced draw for AS15169's links and the paths that the
 * scene names, which arc over the globe and straighten in the layout; the links of a chosen network; the
 * paper that hides the Earth; and a drawing of what a network is inside. Nothing is tested for depth: the
 * points know when the solid Earth is in front of them, and forget it as the Earth fades.
 *
 * Colours on paper: networks in ink, AS15169 in the restrained orange with a ring around it, its
 * neighbours and a chosen network's neighbours in the colour of data. Size grows with the logarithm of the
 * customer cone; nothing stands for traffic.
 */
import { asset } from '$app/paths';
import {
	BufferAttribute,
	BufferGeometry,
	Color,
	DataTexture,
	FloatType,
	Group,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	LineBasicMaterial,
	LineSegments,
	Mesh,
	NearestFilter,
	Points,
	PointsMaterial,
	RGBAFormat,
	ShaderMaterial,
	Vector3
} from 'three';
import shape from '../../data/divide-shape.json';
import { ANCHOR_LIFT, GRAPH_SCALE, type Graph } from '../../divide/graph';
import type { Divide } from '../../divide/state';
import {
	adjacencyOf,
	loadOpening,
	loadTopology,
	type Opening,
	TOPOLOGY_FILES,
	type Topology
} from '../../divide/topology';
import { EARTH_RADIUS } from '../../physics/facts';
import { ORIGIN } from '../../world/layout';
import { geoToUnit, saturate } from '../../world/math';
import { color } from '../palette';
import { type Daylight, skyColor } from '../shaders/space';
import type { TierSpec } from '../quality';
import type { View } from '../view';
import type { DivideActor, DivideKit } from './divide-kit';

/** Rows of the tables are this wide. */
const WIDTH = 512;
/** Points across a segment of an arc. */
const ARC = 32;
/** Ink that one link leaves, by level of detail: the more there are, the less each. */
const LINK_INK = [0.075, 0.045, 0.03] as const;
/** Diameter of a point in CSS pixels, from its customer cone. */
const pointSize = (cone: number) => 1.5 + 0.75 * Math.log10(Math.max(1, cone));

/** Levels of detail that a quality draws: low the tree of largest providers, medium all provider links, high peers too. */
export const tiersFor = (spec: TierSpec): number => (spec.triangles <= 100_000 ? 1 : spec.triangles <= 300_000 ? 2 : 3);

const GOOGLE_PATHS = shape.paths;

class Tables {
	readonly place: DataTexture;
	readonly anchor: DataTexture;
	readonly info: DataTexture;
	readonly rows: number;

	constructor(rows: number) {
		this.rows = rows;
		const height = Math.max(1, Math.ceil(rows / WIDTH));
		const make = () => {
			const t = new DataTexture(new Float32Array(WIDTH * height * 4), WIDTH, height, RGBAFormat, FloatType);
			t.minFilter = t.magFilter = NearestFilter;
			t.needsUpdate = true;
			return t;
		};
		this.place = make();
		this.anchor = make();
		this.info = make();
	}

	data(t: DataTexture): Float32Array {
		return t.image.data as Float32Array;
	}

	dispose(): void {
		this.place.dispose();
		this.anchor.dispose();
		this.info.dispose();
	}
}

/** Writes a row of the tables. */
function setRow(
	tables: Tables,
	row: number,
	layout: ArrayLike<number>,
	at: number,
	lat: number,
	lon: number,
	cone: number,
	hops: number,
	country: number,
	flags: number
): void {
	const [place, anchor, info] = [tables.place, tables.anchor, tables.info].map((t) => tables.data(t));
	const i = 4 * row;
	place![i] = layout[3 * at]! * GRAPH_SCALE;
	place![i + 1] = layout[3 * at + 1]! * GRAPH_SCALE;
	place![i + 2] = layout[3 * at + 2]! * GRAPH_SCALE;
	place![i + 3] = pointSize(cone);
	if (Number.isNaN(lat) || Number.isNaN(lon)) anchor!.fill(0, i, i + 4);
	else {
		const u = geoToUnit(lat, lon, _u).multiplyScalar(1 + ANCHOR_LIFT);
		anchor![i] = u.x;
		anchor![i + 1] = u.y;
		anchor![i + 2] = u.z;
		anchor![i + 3] = 1;
	}
	info![i] = hops;
	info![i + 1] = country;
	info![i + 2] = flags;
	info![i + 3] = 0;
}
const _u = new Vector3();

class Drawing implements DivideActor {
	readonly #kit: DivideKit;
	readonly #group = new Group();
	readonly #tables: Tables;
	readonly #uniforms;
	readonly #points: Points<BufferGeometry, ShaderMaterial>;
	/** The same points for a few rows drawn again over all others: AS15169, the paths, the chosen network. */
	readonly #top: Points<BufferGeometry, ShaderMaterial>;
	readonly #web: LineSegments<BufferGeometry, ShaderMaterial>[] = [];
	readonly #arcs: LineSegments<InstancedBufferGeometry, ShaderMaterial>;
	#chosen: LineSegments<BufferGeometry, ShaderMaterial> | null = null;
	readonly #veil: Mesh<BufferGeometry, ShaderMaterial>;
	readonly #inside: Group;
	readonly #insideLines: LineSegments<BufferGeometry, LineBasicMaterial>;
	readonly #insideDots: Points<BufferGeometry, PointsMaterial>;
	#opening: Opening | null = null;
	#topology: Topology | null = null;
	#loading = false;
	#tiers: number;
	#selected = -1;
	#disposed = false;

	constructor(kit: DivideKit) {
		this.#kit = kit;
		this.#tiers = tiersFor(kit.spec);
		this.#tables = new Tables(shape.figures.networks.value);
		const t = this.#tables;
		this.#uniforms = {
			uPlace: { value: t.place },
			uAnchor: { value: t.anchor },
			uInfo: { value: t.info },
			uCam: { value: new Vector3() },
			uPresence: { value: 0 },
			uReveal: { value: 0 },
			uMorph: { value: 0 },
			uEarth: { value: 1 },
			uRing: { value: 0 },
			uGoogle: { value: 0 },
			uPaths: { value: 0 },
			uSpokes: { value: 0 },
			uDim: { value: 0 },
			uFocus: { value: 0 },
			uCountry: { value: -1 },
			uShown: { value: 0 },
			uSize: { value: 1 },
			uDpr: { value: 1 },
			uInk: { value: color('ink') },
			uGrey: { value: color('steel') },
			uData: { value: color('data') },
			uAccent: { value: color('accent') },
			uTop: { value: 0 }
		};
		this.#group.visible = false;
		kit.far.add(this.#group);

		// The paper that hides the Earth: over all that the far scene drew before, under the graph.
		const triangle = new BufferGeometry();
		triangle.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
		this.#veil = new Mesh(
			triangle,
			new ShaderMaterial({
				transparent: true,
				depthTest: false,
				depthWrite: false,
				uniforms: { uPaper: { value: new Color() }, uVeil: { value: 0 } },
				vertexShader: /* glsl */ `void main() { gl_Position = vec4(position.xy, 0.999999, 1.0); }`,
				fragmentShader: /* glsl */ `
					uniform vec3 uPaper;
					uniform float uVeil;
					void main() {
						gl_FragColor = vec4(uPaper, uVeil);
						#include <colorspace_fragment>
					}`
			})
		);
		this.#veil.frustumCulled = false;
		this.#veil.renderOrder = 60;
		this.#veil.visible = false;
		kit.far.add(this.#veil);

		this.#points = new Points(
			new BufferGeometry(),
			new ShaderMaterial({
				transparent: true,
				depthTest: false,
				depthWrite: false,
				uniforms: this.#uniforms,
				vertexShader: POINT_VERTEX,
				fragmentShader: POINT_FRAGMENT
			})
		);
		this.#points.geometry.setAttribute('aRow', new BufferAttribute(new Float32Array(1), 1));
		this.#points.renderOrder = 63;
		this.#points.frustumCulled = false;
		this.#group.add(this.#points);

		this.#top = new Points(
			new BufferGeometry(),
			new ShaderMaterial({
				transparent: true,
				depthTest: false,
				depthWrite: false,
				uniforms: { ...this.#uniforms, uTop: { value: 1 } },
				vertexShader: POINT_VERTEX,
				fragmentShader: POINT_FRAGMENT
			})
		);
		this.#top.renderOrder = 63.5;
		this.#top.frustumCulled = false;
		this.#group.add(this.#top);
		this.#setTop();

		this.#arcs = new LineSegments(
			arcGeometry(),
			new ShaderMaterial({
				transparent: true,
				depthTest: false,
				depthWrite: false,
				uniforms: this.#uniforms,
				vertexShader: ARC_VERTEX,
				fragmentShader: LINE_FRAGMENT
			})
		);
		this.#arcs.renderOrder = 62;
		this.#arcs.frustumCulled = false;
		this.#group.add(this.#arcs);

		const inside = insideDrawing();
		this.#insideLines = inside.lines;
		this.#insideDots = inside.dots;
		this.#inside = new Group();
		this.#inside.add(inside.lines, inside.dots);
		this.#inside.visible = false;
		kit.far.add(this.#inside);
	}

	async loadOpening(): Promise<void> {
		const opening = await loadOpening(asset(TOPOLOGY_FILES.open));
		if (this.#disposed) return;
		this.#opening = opening;
		for (let row = 0; row < opening.count; row++)
			setRow(
				this.#tables,
				row,
				opening.layout,
				row,
				opening.lat[row]!,
				opening.lon[row]!,
				opening.cone[row]!,
				row === 0 ? 0 : 1,
				opening.country[row]!,
				opening.flags[row]!
			);
		this.#tablesChanged();
		this.#setRows(opening.count);
		this.#setArcs();
	}

	/** The rest of the graph, once the scene has begun: before the first ring is complete it is not needed. */
	#loadRest(): void {
		if (this.#loading) return;
		this.#loading = true;
		loadTopology(asset(TOPOLOGY_FILES.nodes), asset(TOPOLOGY_FILES.links))
			.then((topology) => {
				if (this.#disposed) return;
				this.#take(topology);
				this.#kit.onChange();
			})
			.catch(() => (this.#loading = false));
	}

	#take(topology: Topology): void {
		this.#topology = topology;
		const { nodes, links } = topology;
		const onPath = new Set(GOOGLE_PATHS.flatMap((p) => p.rows.slice(1)));
		for (let row = 0; row < nodes.count; row++)
			setRow(
				this.#tables,
				row,
				nodes.layout,
				row,
				nodes.lat[row]!,
				nodes.lon[row]!,
				nodes.cone[row]!,
				nodes.hops[row]!,
				nodes.country[row]!,
				nodes.flags[row]! + (onPath.has(row) ? 2 : 0)
			);
		this.#tablesChanged();
		this.#setRows(nodes.count);
		this.#setArcs();
		for (const tier of links.tiers) {
			const rows = new Float32Array(2 * tier.count);
			for (let k = 0; k < tier.count; k++) {
				rows[2 * k] = tier.lo[k]!;
				rows[2 * k + 1] = tier.hi[k]!;
			}
			const geometry = new BufferGeometry();
			geometry.setAttribute('aRow', new BufferAttribute(rows, 1));
			const material = new ShaderMaterial({
				transparent: true,
				depthTest: false,
				depthWrite: false,
				uniforms: { ...this.#uniforms, uInk: { value: LINK_INK[0] }, uWeb: { value: 0 } },
				vertexShader: WEB_VERTEX,
				fragmentShader: LINE_FRAGMENT
			});
			const lines = new LineSegments(geometry, material);
			lines.renderOrder = 61;
			lines.frustumCulled = false;
			lines.visible = false;
			this.#web.push(lines);
			this.#group.add(lines);
		}
		if (this.#selected >= 0) this.#select(this.#selected, true);
	}

	/** Rows drawn over all others. */
	#setTop(): void {
		const rows = [0, ...GOOGLE_PATHS.flatMap((p) => p.rows.slice(1))];
		if (this.#selected > 0) rows.push(this.#selected);
		const geometry = new BufferGeometry();
		geometry.setAttribute('aRow', new BufferAttribute(new Float32Array(rows), 1));
		geometry.setDrawRange(0, rows.length);
		this.#top.geometry.dispose();
		this.#top.geometry = geometry;
	}

	#tablesChanged(): void {
		this.#tables.place.needsUpdate = true;
		this.#tables.anchor.needsUpdate = true;
		this.#tables.info.needsUpdate = true;
	}

	#setRows(count: number): void {
		const geometry = new BufferGeometry();
		geometry.setAttribute('aRow', new BufferAttribute(new Float32Array(count), 1));
		geometry.setDrawRange(0, count);
		this.#points.geometry.dispose();
		this.#points.geometry = geometry;
	}

	/** AS15169's links, one to each row of its ring, and the two links of each path that is named. */
	#setArcs(): void {
		const ring = shape.figures.ring1.value;
		const full = this.#topology !== null;
		const paths = full ? GOOGLE_PATHS : [];
		const count = ring + 2 * paths.length;
		const ends = new Float32Array(2 * count);
		const keys = new Float32Array(2 * count);
		for (let i = 0; i < ring; i++) {
			ends.set([0, i + 1], 2 * i);
			keys.set([i + 1, 0], 2 * i);
		}
		paths.forEach(({ rows: [a, b, c] }, p) => {
			const k = ring + 2 * p;
			ends.set([a!, b!, b!, c!], 2 * k);
			keys.set([0, 1, 1, 1], 2 * k);
		});
		// A new geometry: three.js keeps the number of instances of the first draw of one.
		this.#arcs.geometry.dispose();
		this.#arcs.geometry = arcGeometry(ends, keys);
	}

	setSpec(spec: TierSpec): void {
		this.#tiers = tiersFor(spec);
	}

	/** Marks the chosen network and its neighbours in the table, and draws its links. */
	#select(row: number, force = false): void {
		if (row === this.#selected && !force) return;
		const info = this.#tables.data(this.#tables.info);
		const topology = this.#topology;
		this.#chosen?.removeFromParent();
		this.#chosen?.geometry.dispose();
		this.#chosen?.material.dispose();
		this.#chosen = null;
		for (let i = 3; i < info.length; i += 4) info[i] = 0;
		this.#selected = row;
		if (row >= 0 && topology && row < topology.nodes.count) {
			const { start, other, relation } = adjacencyOf(topology);
			const [from, to] = [start[row]!, start[row + 1]!];
			const rows = new Float32Array(2 * (to - from));
			const kinds = new Float32Array(2 * (to - from));
			for (let k = from; k < to; k++) {
				const j = k - from;
				info[4 * other[k]! + 3] = 1;
				rows.set([row, other[k]!], 2 * j);
				kinds.set([relation[k]!, relation[k]!], 2 * j);
			}
			info[4 * row + 3] = 2;
			const geometry = new BufferGeometry();
			geometry.setAttribute('aRow', new BufferAttribute(rows, 1));
			geometry.setAttribute('aRelation', new BufferAttribute(kinds, 1));
			geometry.setDrawRange(0, rows.length);
			const lines = new LineSegments(
				geometry,
				new ShaderMaterial({
					transparent: true,
					depthTest: false,
					depthWrite: false,
					uniforms: this.#uniforms,
					vertexShader: CHOSEN_VERTEX,
					fragmentShader: LINE_FRAGMENT
				})
			);
			lines.renderOrder = 62.5;
			lines.frustumCulled = false;
			this.#chosen = lines;
			this.#group.add(lines);
		}
		this.#tables.info.needsUpdate = true;
		this.#setTop();
	}

	update(view: View, divide: Divide, light: Daylight | undefined): void {
		const graph: Graph = divide.graph;
		const presence = saturate(graph.presence);
		const veil = saturate(graph.veil) * presence;
		this.#veil.visible = veil > 0.002;
		if (this.#veil.visible) {
			const u = this.#veil.material.uniforms;
			skyColor(light?.night ?? 0, u.uPaper!.value as Color);
			u.uVeil!.value = veil;
		}
		this.#group.visible = presence > 0.002 && this.#opening !== null;
		this.#inside.visible = this.#group.visible && graph.inside > 0.002;
		if (!this.#group.visible) return;
		if (!this.#topology) this.#loadRest();
		const rows = this.#topology?.nodes.count ?? this.#opening!.count;
		const u = this.#uniforms;
		u.uCam.value.copy(view.position).divideScalar(EARTH_RADIUS);
		u.uPresence.value = presence;
		u.uReveal.value = Math.min(graph.reveal, rows);
		u.uMorph.value = saturate(graph.morph);
		// A light veil softens the globe; only as it closes does the solid Earth stop hiding what lies behind it.
		const veiled = saturate((graph.veil - 0.6) / 0.4);
		u.uEarth.value = 1 - veiled * veiled * (3 - 2 * veiled);
		u.uRing.value = saturate(graph.ring);
		u.uGoogle.value = saturate(graph.google);
		u.uPaths.value = saturate(graph.paths);
		u.uDim.value = saturate(graph.dim);
		u.uFocus.value = saturate(graph.focus);
		u.uCountry.value = graph.country;
		u.uShown.value = graph.country >= 0 ? saturate(graph.shown) : 0;
		u.uDpr.value = view.dpr;
		// Larger as the camera comes closer, but slower than the picture grows: points would run together.
		const across = EARTH_RADIUS / view.metresPerPixel(view.position.length()) / 350;
		u.uSize.value = Math.min(2.4, Math.max(0.75, across ** 0.5));
		if (graph.selected !== this.#selected) this.#select(graph.selected);
		// Paths show rows of the second ring before it is revealed: then every row is looked at.
		this.#points.geometry.setDrawRange(0, graph.paths > 0.002 ? rows : Math.min(rows, Math.ceil(graph.reveal)));
		const arcs = Math.max(graph.spokes, graph.paths) * presence > 0.002;
		this.#arcs.visible = arcs;
		u.uSpokes.value = saturate(graph.spokes);
		const reveal = Math.floor(Math.min(graph.reveal, rows));
		this.#web.forEach((lines, level) => {
			const tier = this.#topology!.links.tiers[level]!;
			lines.visible = level < this.#tiers && graph.web * presence > 0.002;
			const m = lines.material.uniforms;
			m.uWeb!.value = saturate(graph.web);
			m.uInk!.value = LINK_INK[this.#tiers - 1]!;
			lines.geometry.setDrawRange(0, 2 * tier.upTo[reveal]!);
		});
		if (this.#chosen) this.#chosen.visible = graph.focus > 0.002;
		for (const object of [this.#points, this.#top, this.#arcs, this.#chosen, ...this.#web])
			if (object) view.place(object, ORIGIN, null, view.farUnit, EARTH_RADIUS);
		if (this.#inside.visible) this.#placeInside(view, graph.inside);
	}

	/** Around AS15169's anchor, facing the camera, a hundred pixels or so across. */
	#placeInside(view: View, strength: number): void {
		const opening = this.#opening!;
		const at = geoToUnit(opening.lat[0]!, opening.lon[0]!, _at).multiplyScalar(EARTH_RADIUS * (1 + ANCHOR_LIFT));
		const distance = at.distanceTo(view.position);
		const radius = Math.min(68, 0.1 * view.height) * view.metresPerPixel(distance);
		view.place(this.#inside, at, view.quat, view.farUnit, radius);
		this.#insideLines.material.opacity = 0.75 * strength;
		this.#insideDots.material.opacity = 0.9 * strength;
		this.#insideDots.material.size = 5 * view.dpr;
	}

	dispose(): void {
		this.#disposed = true;
		this.#group.removeFromParent();
		this.#veil.removeFromParent();
		this.#inside.removeFromParent();
		for (const object of [this.#points, this.#top, this.#arcs, this.#chosen, this.#veil, ...this.#web]) {
			object?.geometry.dispose();
			object?.material.dispose();
		}
		for (const object of [this.#insideLines, this.#insideDots]) {
			object.geometry.dispose();
			object.material.dispose();
		}
		this.#tables.dispose();
	}
}
const _at = new Vector3();

/** One arc: `ARC` segments, each vertex knowing how far along the arc it is. */
function arcGeometry(ends = new Float32Array(0), keys = new Float32Array(0)): InstancedBufferGeometry {
	const geometry = new InstancedBufferGeometry();
	const s = new Float32Array(2 * ARC);
	for (let i = 0; i < ARC; i++) {
		s[2 * i] = i / ARC;
		s[2 * i + 1] = (i + 1) / ARC;
	}
	geometry.setAttribute('aS', new BufferAttribute(s, 1));
	geometry.setAttribute('aEnds', new InstancedBufferAttribute(ends, 2));
	geometry.setAttribute('aKey', new InstancedBufferAttribute(keys, 2));
	geometry.instanceCount = ends.length / 2;
	// No positions: the shader makes every point, so the count is given here.
	geometry.setDrawRange(0, 2 * ARC);
	return geometry;
}

/**
 * Routers within one boundary, and lines out of it: what a network is, drawn, not measured. In a unit
 * circle that faces the camera.
 */
function insideDrawing(): { lines: LineSegments<BufferGeometry, LineBasicMaterial>; dots: Points<BufferGeometry, PointsMaterial> } {
	const routers: [number, number][] = [
		[-0.42, 0.28],
		[0.05, 0.52],
		[0.48, 0.2],
		[0.36, -0.36],
		[-0.12, -0.5],
		[-0.55, -0.18],
		[0.02, 0.02]
	];
	const joined: readonly (readonly [number, number])[] = [
		[0, 1],
		[1, 2],
		[2, 3],
		[3, 4],
		[4, 5],
		[5, 0],
		[6, 0],
		[6, 2],
		[6, 4],
		[1, 6]
	];
	const out: number[] = [];
	const segments = 72;
	for (let i = 0; i < segments; i++) {
		const [a, b] = [(i / segments) * 2 * Math.PI, ((i + 1) / segments) * 2 * Math.PI];
		out.push(Math.cos(a), Math.sin(a), 0, Math.cos(b), Math.sin(b), 0);
	}
	for (const [a, b] of joined) out.push(...routers[a]!, 0, ...routers[b]!, 0);
	// Lines that leave the boundary: to other networks.
	for (const [r, angle] of [
		[1, 1.75],
		[2, 0.35],
		[4, -1.9],
		[5, 3.4]
	] as const) {
		const [x, y] = routers[r]!;
		out.push(x, y, 0, 1.45 * Math.cos(angle), 1.45 * Math.sin(angle), 0);
	}
	const lines = new LineSegments(
		new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(out), 3)),
		new LineBasicMaterial({ color: color('ink'), transparent: true, depthTest: false, depthWrite: false })
	);
	lines.renderOrder = 64;
	lines.frustumCulled = false;
	const dots = new Points(
		new BufferGeometry().setAttribute(
			'position',
			new BufferAttribute(new Float32Array(routers.flatMap(([x, y]) => [x, y, 0])), 3)
		),
		new PointsMaterial({
			color: color('data'),
			sizeAttenuation: false,
			transparent: true,
			depthTest: false,
			depthWrite: false
		})
	);
	dots.renderOrder = 64.5;
	dots.frustumCulled = false;
	return { lines, dots };
}

export async function create(kit: DivideKit): Promise<DivideActor> {
	const drawing = new Drawing(kit);
	try {
		await drawing.loadOpening();
	} catch (error) {
		drawing.dispose();
		throw error;
	}
	return drawing;
}

// ── Shaders ─────────────────────────────────────────────────────────────────

/** Where a row is at the moment, and whether the solid Earth is in front of it. */
const PLACE = /* glsl */ `
uniform sampler2D uPlace, uAnchor, uInfo;
uniform vec3 uCam;
uniform float uMorph, uEarth, uPresence, uDim;
ivec2 cell(int i) { return ivec2(i % ${WIDTH}, i / ${WIDTH}); }
// As morphOf in graph.ts: those nearest to AS15169 set out first.
float morphOf(float hops) {
	float start = 0.4 * min(hops, 4.0) / 4.0;
	return smoothstep(start, start + 0.6, uMorph);
}
// The place of row i; 'k' how far it has gone to the layout, 'has' whether it has an anchor.
vec3 placeOf(int i, out float k, out float has) {
	vec4 p = texelFetch(uPlace, cell(i), 0);
	vec4 a = texelFetch(uAnchor, cell(i), 0);
	k = morphOf(texelFetch(uInfo, cell(i), 0).x);
	has = a.w;
	return mix(a.w > 0.5 ? a.xyz : p.xyz, p.xyz, k);
}
// 1 where nothing solid is between the camera and p; the Earth counts as much as it can be seen.
float seen(vec3 p) {
	vec3 d = p - uCam;
	float t = clamp(-dot(uCam, d) / max(dot(d, d), 1e-9), 0.0, 1.0);
	float open = t > 0.999 ? smoothstep(0.985, 1.0, length(p)) : smoothstep(0.995, 1.008, length(uCam + t * d));
	return mix(1.0, open, uEarth);
}
`;

const POINT_VERTEX = /* glsl */ `
attribute float aRow;
uniform float uReveal, uRing, uGoogle, uPaths, uFocus, uCountry, uShown, uSize, uDpr, uTop;
uniform vec3 uInk, uGrey, uData, uAccent;
varying vec4 vColor;
varying vec4 vForm;
${PLACE}
void main() {
	gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
	gl_PointSize = 1.0;
	vColor = vec4(0.0);
	vForm = vec4(0.0);
	int i = uTop > 0.5 ? int(aRow + 0.5) : gl_VertexID;
	float row = float(i);
	vec4 info = texelFetch(uInfo, cell(i), 0);
	float path = mod(floor(info.z / 2.0), 2.0) * uPaths;
	// Drawn again on top only while it stands out; underneath, the same point is drawn as all others.
	if (uTop > 0.5 && !(row < 0.5 || path > 0.003 || info.w > 1.5)) return;
	// The newest rows come in over a short stretch of the count, not one by one.
	float there = max(clamp((uReveal - row) / max(1.0, 0.06 * uReveal), 0.0, 1.0), path);
	if (there * uPresence < 0.003) return;
	float k, has;
	vec3 p = placeOf(i, k, has);
	float seenHere = seen(p);
	if (seenHere < 0.003) return;
	float google = (row < 0.5 ? 1.0 : 0.0) * uGoogle;
	float neighbour = (row > 0.5 && row < 318.5 ? 1.0 : 0.0) * uRing;
	float chosen = step(1.5, info.w) * uFocus;
	float near = step(0.5, info.w) * step(info.w, 1.5) * uFocus;
	float country = (abs(info.y - uCountry) < 0.5 ? 1.0 : 0.0) * uShown;
	// Many points together turn from ink to grey and lighter, so that crowds keep their shape.
	float crowd = smoothstep(400.0, 30000.0, uReveal);
	vec3 tone = mix(mix(uInk, uGrey, 0.55 * crowd), uData, max(max(neighbour, near), country));
	tone = mix(tone, uAccent, max(max(google, path), chosen));
	float lit = max(max(max(google, path), max(chosen, near)), max(country, neighbour));
	float back = 1.0 - 0.88 * uDim * (1.0 - lit);
	// Without an anchor a network appears only on its way into the layout.
	float appear = has > 0.5 ? 1.0 : k;
	float alpha = mix(0.78, 0.4, crowd * (1.0 - max(lit, 0.0))) * there * appear * seenHere * back * uPresence;
	float cone = texelFetch(uPlace, cell(i), 0).w;
	float wide = (cone * uSize + 2.5 * max(google, max(chosen, path))) * uDpr;
	float radius = 0.5 * max(wide, 1.2);
	// A point smaller than a pixel leaves less ink, so the dense core does not turn into one blot.
	float thin = min(1.0, wide * wide / 1.4);
	vColor = vec4(tone, clamp(alpha * thin, 0.0, 1.0));
	// A thin ring a few pixels outside the point keeps the one that matters identifiable.
	float ring = max(google, chosen);
	float outer = ring > 0.003 ? radius + 4.5 * uDpr : 0.0;
	float size = 2.0 * max(radius, outer + 0.75 * uDpr) + 2.0;
	vForm = vec4(radius, outer, size, ring);
	gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
	gl_PointSize = size;
}`;

const POINT_FRAGMENT = /* glsl */ `
varying vec4 vColor;
varying vec4 vForm;
void main() {
	float d = length(gl_PointCoord - 0.5) * vForm.z;
	float disc = clamp(vForm.x + 0.5 - d, 0.0, 1.0);
	float circle = vForm.y > 0.0 ? clamp(0.9 - abs(d - vForm.y), 0.0, 1.0) * vForm.w : 0.0;
	float a = max(disc, circle) * vColor.a;
	if (a < 0.004) discard;
	gl_FragColor = vec4(vColor.rgb, a);
	#include <colorspace_fragment>
}`;

const LINE_FRAGMENT = /* glsl */ `
varying vec4 vColor;
void main() {
	if (vColor.a < 0.002) discard;
	gl_FragColor = vColor;
	#include <colorspace_fragment>
}`;

const WEB_VERTEX = /* glsl */ `
attribute float aRow;
uniform float uWeb, uFocus;
uniform float uInk;
uniform vec3 uData;
varying vec4 vColor;
${PLACE}
void main() {
	int i = int(aRow + 0.5);
	float k, has;
	vec3 p = placeOf(i, k, has);
	float appear = has > 0.5 ? 1.0 : k;
	// A chosen network's own links are drawn on their own; the rest steps back.
	float back = 1.0 - 0.85 * max(uDim, uFocus);
	vColor = vec4(vec3(0.09, 0.1, 0.1), uInk * uWeb * appear * seen(p) * back * uPresence);
	gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const ARC_VERTEX = /* glsl */ `
attribute float aS;
attribute vec2 aEnds;
attribute vec2 aKey;
uniform float uReveal, uPaths, uSpokes;
uniform vec3 uData, uAccent;
varying vec4 vColor;
${PLACE}
vec3 arc(vec3 a, vec3 b, float s) {
	vec3 m = mix(a, b, s);
	float l = length(m);
	vec3 dir = l > 1e-4 ? m / l : normalize(cross(a, vec3(0.0, 1.0, 0.0)));
	float angle = acos(clamp(dot(normalize(a), normalize(b)), -1.0, 1.0));
	float height = 0.003 + 0.14 * angle / 3.14159265;
	return dir * (length(a) + height * sin(3.14159265 * s));
}
void main() {
	int a = int(aEnds.x + 0.5);
	int b = int(aEnds.y + 0.5);
	bool path = aKey.y > 0.5;
	// A link of AS15169 grows when its neighbour is revealed; a path, link by link.
	float grow = path ? clamp(2.0 * uPaths - aKey.x, 0.0, 1.0) : clamp(uReveal - aKey.x, 0.0, 1.0);
	float s = min(aS, grow);
	vec4 pa = texelFetch(uPlace, cell(a), 0), pb = texelFetch(uPlace, cell(b), 0);
	vec4 qa = texelFetch(uAnchor, cell(a), 0), qb = texelFetch(uAnchor, cell(b), 0);
	float ka = morphOf(texelFetch(uInfo, cell(a), 0).x), kb = morphOf(texelFetch(uInfo, cell(b), 0).x);
	vec3 ga = qa.w > 0.5 ? qa.xyz : pa.xyz, gb = qb.w > 0.5 ? qb.xyz : pb.xyz;
	vec3 globe = arc(ga, gb, s);
	vec3 straight = mix(pa.xyz, pb.xyz, s);
	vec3 p = mix(globe, straight, mix(ka, kb, s));
	float strength = path ? uPaths : uSpokes * (1.0 - 0.75 * uPaths) * (1.0 - 0.85 * uDim);
	vec3 tone = path ? uAccent : uData;
	float anchored = min(qa.w, qb.w) > 0.5 ? 1.0 : max(ka, kb);
	vColor = vec4(tone, (path ? 0.95 : 0.34) * strength * step(0.0001, grow) * seen(p) * anchored * uPresence);
	gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const CHOSEN_VERTEX = /* glsl */ `
attribute float aRow;
attribute float aRelation;
uniform float uFocus;
uniform vec3 uInk, uData, uAccent;
varying vec4 vColor;
${PLACE}
void main() {
	int i = int(aRow + 0.5);
	float k, has;
	vec3 p = placeOf(i, k, has);
	// Providers in orange, customers in blue, peers in ink: the panel says the same in words.
	vec3 tone = aRelation > 1.5 ? uData : aRelation > 0.5 ? uAccent : uInk;
	vColor = vec4(tone, 0.6 * uFocus * seen(p) * uPresence);
	gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
