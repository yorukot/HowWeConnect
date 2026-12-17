import {
	BufferAttribute,
	BufferGeometry,
	type Color,
	CustomBlending,
	DynamicDrawUsage,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	Mesh,
	MinEquation,
	NormalBlending,
	OneFactor,
	Points,
	type Scene,
	ShaderMaterial,
	Vector2,
	Vector3
} from 'three';
import network from '../../data/network.json';
import { type Atlas, pack, type Pieces, type Strand, systemOf } from '../../ocean/atlas';
import { TOTAL_LOOPS } from '../../ocean/lengths';
import { CALM, type Globe } from '../../ocean/state';
import { ALONE, FLIGHT, pitchFor, placeOnLoops, RISE } from '../../ocean/winding';
import { type Shown, systemCalled, worldAtlas } from '../../ocean/world';
import { EARTH_RADIUS } from '../../physics/facts';
import { ORIGIN } from '../../world/layout';
import { DEG, geoToUnit, smoothstep } from '../../world/math';
import { FOV_DEG } from '../../world/pose';
import { type Cable, CABLES, FINE, type Segments, segments, shores } from '../cables';
import { color } from '../palette';
import { BEHIND_GLOBE, COURSE_FRAGMENT, COURSE_VERTEX, RIBBON } from '../shaders/line';
import type { View } from '../view';

export interface Hub {
	city: string;
	dir: Vector3;
}
export const HUBS: Hub[] = network.hubs.map((h) => ({ city: h.city, dir: geoToUnit(h.lat, h.lon) }));

const KM = 1 / 6371;
/** The ink of the atlas: that of the text, a little thinned, as fine lines are in print. */
const INK = color('ink').lerp(color('coast'), 0.22);
const BLUE = color('data');
/** Below this altitude every bend of a route is drawn, above it only what could be seen. */
const CLOSE = 5e6;

function quad(): InstancedBufferGeometry {
	const geometry = new InstancedBufferGeometry();
	geometry.setAttribute(
		'position',
		new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)
	);
	geometry.setIndex([0, 1, 2, 0, 2, 3]);
	return geometry;
}

function fill(geometry: InstancedBufferGeometry, s: Segments): void {
	geometry.setAttribute('aA', new InstancedBufferAttribute(s.a, 3));
	geometry.setAttribute('aB', new InstancedBufferAttribute(s.b, 3));
	geometry.setAttribute('aRun', new InstancedBufferAttribute(s.run, 4));
	geometry.instanceCount = s.count;
}

/** The part of the fine routes that is in view, repacked when the camera has moved on. */
class Window {
	readonly geometry = quad();
	readonly #all: Segments;
	readonly #capacity: number;
	readonly #centre = new Vector3();
	#radius = 0;
	#filled = false;

	constructor(all: Segments, capacity: number) {
		this.#all = all;
		this.#capacity = Math.min(capacity, all.count);
		for (const [name, size] of [
			['aA', 3],
			['aB', 3],
			['aRun', 4]
		] as const) {
			const attribute = new InstancedBufferAttribute(new Float32Array(this.#capacity * size), size);
			attribute.setUsage(DynamicDrawUsage);
			this.geometry.setAttribute(name, attribute);
		}
		this.geometry.instanceCount = 0;
	}

	/** `at` is the point below the camera, `radius` how far one can see from it, in radians. */
	update(at: Vector3, radius: number): void {
		const moved = this.#centre.angleTo(at);
		if (this.#filled && moved + radius < this.#radius && radius > this.#radius * 0.35) return;
		this.#filled = true;
		this.#centre.copy(at);
		this.#radius = radius * 1.35 + 0.01;
		// Segments are at most a degree long, so testing one end with some slack is enough.
		const least = Math.cos(Math.min(Math.PI, this.#radius + 1.1 * DEG));
		const { a, b, run, count } = this.#all;
		const get = (name: string) => this.geometry.getAttribute(name) as InstancedBufferAttribute;
		const [A, B, R] = [get('aA'), get('aB'), get('aRun')];
		let n = 0;
		for (let i = 0; i < count && n < this.#capacity; i++) {
			const j = i * 3;
			if (a[j]! * at.x + a[j + 1]! * at.y + a[j + 2]! * at.z < least) continue;
			for (let k = 0; k < 3; k++) {
				A.array[n * 3 + k] = a[j + k]!;
				B.array[n * 3 + k] = b[j + k]!;
			}
			for (let k = 0; k < 4; k++) R.array[n * 4 + k] = run[i * 4 + k]!;
			n++;
		}
		for (const [attribute, size] of [
			[A, 3],
			[B, 3],
			[R, 4]
		] as const) {
			attribute.clearUpdateRanges();
			attribute.addUpdateRange(0, n * size);
			attribute.needsUpdate = true;
		}
		this.geometry.instanceCount = n;
	}
}

function fillPieces(geometry: InstancedBufferGeometry, p: Pieces): InstancedBufferGeometry {
	geometry.setAttribute('aA', new InstancedBufferAttribute(p.a, 3));
	geometry.setAttribute('aB', new InstancedBufferAttribute(p.b, 3));
	geometry.setAttribute('aSmoothA', new InstancedBufferAttribute(p.smoothA, 4, true));
	geometry.setAttribute('aSmoothB', new InstancedBufferAttribute(p.smoothB, 4, true));
	geometry.setAttribute('aGrow', new InstancedBufferAttribute(p.grow, 4));
	geometry.setAttribute('aWind', new InstancedBufferAttribute(p.wind, 4));
	geometry.setAttribute('aInfo', new InstancedBufferAttribute(p.info, 4));
	geometry.instanceCount = p.count;
	return geometry;
}

/** The line of the equator as a cable, so that it is drawn like one. */
const EQUATOR: Strand = {
	leg: new Float32Array(Array.from({ length: 121 }, (_, i) => geoToUnit(0, -180 + i * 3).toArray()).flat()),
	arrival: (along) => along / (2 * Math.PI),
	weight: 0,
	group: 0,
	kind: 0,
	main: true,
	laid: null,
	stretch: 0
};
/** A short line across it where a system that is laid along it begins, and where its first trip ends. */
const START: Strand = {
	...EQUATOR,
	leg: new Float32Array([-1, 0, 1].flatMap((k) => geoToUnit(k * ALONE.pitch, ALONE.start).toArray())),
	arrival: (along) => 0.9 + along / (20 * ALONE.pitch * DEG)
};

type CourseMesh = Mesh<InstancedBufferGeometry, ShaderMaterial>;

/** Ink for lines that are printed, and how strongly: fine local lines, and ocean crossings. */
const TONES = { wide: [0.4, 0.78], tall: [0.3, 0.72] } as const;
const WIDTHS = { wide: [0.55, 1.15], tall: [0.5, 1.0] } as const;

/** What the visitor has picked out, and how far the emphasis has faded in. */
interface Emphasis {
	mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	cable: number;
	level: number;
}

/** Submarine cables with slow pulses of traffic, and the cities where networks meet. */
export class Network {
	readonly #overview: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #closeup: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #window: Window;
	readonly #selected: Emphasis;
	readonly #hovered: Emphasis;
	readonly #hubs: Points<BufferGeometry, ShaderMaterial>;
	readonly #landings: Points<BufferGeometry, ShaderMaterial>;
	readonly #ends: Points<BufferGeometry, ShaderMaterial>;
	readonly #cam = new Vector3();
	readonly #viewport = new Vector2(1, 1);
	readonly #time = { value: 0 };
	readonly #at = new Vector3();
	/** Indices of the chosen cable and of the one under the pointer, or −1. */
	selected = -1;
	hovered = -1;

	// "Beneath the ocean": all cables in one ink, the one across the Pacific, one system.
	readonly #scene: Scene;
	readonly #small: boolean;
	#atlas: Atlas | null = null;
	#all: CourseMesh | null = null;
	#one: CourseMesh | null = null;
	#equator: CourseMesh | null = null;
	#system: {
		shown: Shown;
		mesh: CourseMesh;
		marks: Points<BufferGeometry, ShaderMaterial>;
	} | null = null;
	/** The state of that system, for the names that stand on it. */
	#globe: Globe = CALM.globe;

	constructor(scene: Scene, triangles: number) {
		const small = triangles < 200_000;
		this.#scene = scene;
		this.#small = small;
		const overview = quad();
		fill(overview, segments(CABLES, (small ? 14 : 6) * KM, 3.5 * DEG));
		this.#window = new Window(FINE, small ? 14_000 : 45_000);
		const line = this.#lineMaterial();
		this.#overview = new Mesh(overview, line);
		this.#closeup = new Mesh(this.#window.geometry, line);
		const emphasis = (): Emphasis => ({
			mesh: new Mesh(quad(), this.#lineMaterial()),
			cable: -1,
			level: 0
		});
		this.#hovered = emphasis();
		this.#selected = emphasis();
		this.#hubs = this.#dots(new Float32Array(HUBS.flatMap((h) => h.dir.toArray())), 'ink');
		this.#landings = this.#dots(shores(CABLES), 'data');
		this.#ends = this.#dots(new Float32Array(3), 'data');
		[
			this.#overview,
			this.#closeup,
			this.#landings,
			this.#hovered.mesh,
			this.#hubs,
			this.#selected.mesh,
			this.#ends
		].forEach((object, i) => {
			object.frustumCulled = false;
			object.renderOrder = 2 + i * 0.1;
			object.visible = false;
			scene.add(object);
		});
	}

	#lineMaterial(): ShaderMaterial {
		return new ShaderMaterial({
			transparent: true,
			depthTest: false,
			depthWrite: false,
			uniforms: {
				uCam: { value: this.#cam },
				uViewport: { value: this.#viewport },
				uTime: this.#time,
				uOpacity: { value: 1 },
				uActivity: { value: 0 },
				uWidth: { value: 1.2 },
				uCasing: { value: 0 },
				uBeyond: { value: 0 },
				uStrength: { value: 0 },
				uColor: { value: color('data') },
				uPaper: { value: color('paper') }
			},
			vertexShader: /* glsl */ `
				attribute vec3 aA, aB;
				attribute vec4 aRun;
				uniform float uWidth, uCasing;
				varying vec3 vP;
				varying float vEdge, vRun;
				varying vec2 vSeed;
				${RIBBON}
				void main() {
					vec4 a = projectionMatrix * modelViewMatrix * vec4(aA, 1.0);
					vec4 b = projectionMatrix * modelViewMatrix * vec4(aB, 1.0);
					vP = mix(aA, aB, position.x);
					vRun = mix(aRun.x, aRun.y, position.x);
					vSeed = aRun.zw;
					gl_Position = ribbon(a, b, position.x, position.y, uWidth + uCasing, vEdge);
				}`,
			fragmentShader: /* glsl */ `
				varying vec3 vP;
				varying float vEdge, vRun;
				varying vec2 vSeed;
				uniform vec3 uCam, uColor, uPaper;
				uniform float uOpacity, uTime, uActivity, uWidth, uCasing, uBeyond, uStrength;
				${BEHIND_GLOBE}
				${RIBBON.slice(RIBBON.indexOf('float coverage'))}
				void main() {
					vec3 n = normalize(vP);
					float hidden = behindGlobe(n * 1.0004, uCam);
					// The far side of a chosen cable shows faintly through the globe.
					if (hidden > 0.5 && uBeyond < 0.01) discard;
					float limb = smoothstep(0.02, 0.30, dot(n, normalize(uCam - n)));
					limb = hidden > 0.5 ? uBeyond : mix(limb, max(limb, 0.75), step(0.01, uBeyond));
					float phase = fract(vRun * vSeed.y / 0.55 - uTime * 0.07 + vSeed.x);
					float pulse = smoothstep(0.80, 0.97, phase) * (1.0 - smoothstep(0.97, 1.0, phase));
					float alpha = mix(mix(0.42, 0.62, uActivity), 1.0, pulse * mix(0.35, 1.0, uActivity));
					alpha = mix(alpha, 1.0, uStrength);
					float core = coverage(vEdge, uWidth);
					float casing = coverage(vEdge, uWidth + uCasing) * step(0.01, uCasing) * (1.0 - hidden) * 0.85;
					float a = max(core * alpha, casing);
					gl_FragColor = vec4(mix(uPaper, uColor, a > 0.0 ? core * alpha / a : 1.0), a * limb * uOpacity);
					#include <colorspace_fragment>
				}`
		});
	}

	/**
	 * Packs all cables for the atlas. Takes some tens of milliseconds, so it is called while the
	 * part before is still on screen; without it, it happens when the atlas is first shown.
	 * Cables that are not in service are told apart if their details are known, see `learn`.
	 */
	prepare(): void {
		const atlas = worldAtlas();
		if (atlas === this.#atlas) return;
		for (const mesh of [this.#all, this.#one, this.#equator]) this.#drop(mesh);
		this.#atlas = atlas;
		const rough = (this.#small ? 14 : 6) * KM;
		this.#all = this.#course(pack(atlas.strands, rough, 3.5 * DEG), true, 1.98);
		const first = atlas.one.map((s) => ({ ...s, group: 0 }));
		this.#one = this.#course(pack(first, 0, 1 * DEG), false, 2.12);
		this.#equator = this.#course(pack([EQUATOR, START], 0, 3 * DEG), false, 2.11);
		for (const mesh of [this.#all, this.#one])
			mesh.material.uniforms.uStart!.value = (((atlas.start % 360) + 360) % 360) * DEG;
	}

	/** Pieces of line that are drawn for all cables and for the one, for measurements. */
	get pieces(): readonly number[] {
		return [this.#all, this.#one].map((m) => m?.geometry.instanceCount ?? 0);
	}

	/** Length of all lines that are laid round the equator, as drawn, in kilometers. */
	get drawnKm(): number {
		return this.#atlas?.drawnKm ?? 0;
	}

	#course(pieces: Pieces, print: boolean, order: number): CourseMesh {
		const material = new ShaderMaterial({
			transparent: true,
			depthTest: false,
			depthWrite: false,
			uniforms: {
				uCam: { value: this.#cam },
				uViewport: { value: this.#viewport },
				uColor: { value: INK.clone() },
				uBlue: { value: color('data') },
				uPaper: { value: color('paper') },
				uWidths: { value: new Vector2(1, 1) },
				uTones: { value: new Vector2(1, 1) },
				uPrint: { value: print ? 1 : 0 },
				uOpacity: { value: 1 },
				uCasing: { value: 0 },
				uDash: { value: 1.3 * DEG },
				uShown: { value: 1 },
				uFull: { value: 0 },
				uYield: { value: 0.45 },
				uOpen: { value: 1 },
				uBeyond: { value: 0 },
				uPulse: { value: 0 },
				uGlow: { value: 0 },
				uTail: { value: 0.1 },
				uDot: { value: 3 },
				uWound: { value: 0 },
				uFlight: { value: FLIGHT },
				uRise: { value: RISE },
				uStart: { value: 0 },
				uPitch: { value: 0.01 },
				uMiddle: { value: TOTAL_LOOPS.exact / 2 },
				uHeight: { value: 0.035 }
			},
			vertexShader: COURSE_VERTEX,
			fragmentShader: COURSE_FRAGMENT
		});
		if (print)
			Object.assign(material, {
				blending: CustomBlending,
				blendEquation: MinEquation,
				blendSrc: OneFactor,
				blendDst: OneFactor
			});
		else material.blending = NormalBlending;
		const mesh = new Mesh(fillPieces(quad(), pieces), material);
		mesh.frustumCulled = false;
		mesh.renderOrder = order;
		mesh.visible = false;
		this.#scene.add(mesh);
		return mesh;
	}

	#drop(object: Mesh<BufferGeometry, ShaderMaterial> | Points<BufferGeometry, ShaderMaterial> | null): void {
		if (!object) return;
		object.removeFromParent();
		object.geometry.dispose();
		object.material.dispose();
	}

	/** Prepares the drawing of one system over the others. */
	#choose(id: string): void {
		const shown = systemCalled(id);
		// Once its details are known, it is another one, with another length.
		if (shown === (this.#system?.shown ?? null)) return;
		this.#drop(this.#system?.mesh ?? null);
		this.#drop(this.#system?.marks ?? null);
		this.#system = null;
		if (!shown) return;
		const { course, planned, trips, marks: countries } = shown;
		const mesh = this.#course(pack(systemOf(course, trips, planned), 0, 1 * DEG, trips), false, 2.2);
		const { uMiddle, uOpen, uYield, uBeyond, uStart } = mesh.material.uniforms;
		uMiddle!.value = trips / 2;
		uOpen!.value = 0;
		uYield!.value = 0;
		uBeyond!.value = 1;
		uStart!.value = ALONE.start * DEG;
		const positions = new Float32Array(countries.flatMap((m) => m.dir.toArray()));
		const marks = this.#dots(positions, 'data', true);
		marks.geometry.setAttribute(
			'aOrder',
			new BufferAttribute(new Float32Array(countries.map((m) => m.at)), 1)
		);
		marks.frustumCulled = false;
		marks.renderOrder = 2.25;
		marks.visible = false;
		this.#scene.add(marks);
		this.#system = { shown, mesh, marks };
	}

	/**
	 * Where a name on the system belongs, in metres: a country that has been reached, or the middle
	 * of what is left when the system has gone round the equator once. False while it is not there.
	 */
	anchor(part: string, out: Vector3): boolean {
		const { unrolled, countries, strength } = this.#globe;
		if (!this.#system || strength < 0.5) return false;
		const { trips, marks } = this.#system.shown;
		if (part === 'beyond') {
			if (trips <= 1 || unrolled < 0.97) return false;
			const { lat, lon } = placeOnLoops((1 + trips) / 2, ALONE.start, ALONE.pitch, trips);
			geoToUnit(lat, lon, out).multiplyScalar(EARTH_RADIUS);
			return true;
		}
		const mark = marks.find((m) => m.name === part);
		if (!mark || unrolled > 0.02 || countries <= mark.at) return false;
		out.copy(mark.dir).multiplyScalar(EARTH_RADIUS);
		return true;
	}

	/** How far the atlas has taken the place of the ordinary drawing of the network. */
	#drawOcean(view: View, g: Globe, low: number): void {
		const there = g.atlas > 0.002;
		this.#globe = there ? g : CALM.globe;
		if (there) this.prepare();
		if (there) this.#choose(g.system);
		for (const mesh of [this.#all, this.#one, this.#equator, this.#system?.mesh, this.#system?.marks])
			if (mesh) mesh.visible = false;
		if (!there || !this.#all || !this.#one || !this.#equator) return;

		const { dpr } = view;
		const tall = view.width < view.height;
		const [tones, widths] = [TONES[tall ? 'tall' : 'wide'], WIDTHS[tall ? 'tall' : 'wide']];
		const far = 1 - smoothstep(9e7, 2.2e8, view.altitude);
		// Closer, a line may be a little wider: it does not grow with the globe, but it is nearer.
		const near = 1 + 0.5 * (1 - smoothstep(2e6, 1.4e7, view.altitude));
		const set = (mesh: CourseMesh, values: Record<string, number | readonly [number, number]>) => {
			for (const [name, value] of Object.entries(values)) {
				const uniform = mesh.material.uniforms[name]!;
				if (typeof value === 'number') uniform.value = value;
				else (uniform.value as Vector2).set(...value);
			}
		};
		const show = (object: CourseMesh | Points, on: boolean) => {
			object.visible = on;
			if (on) view.place(object, ORIGIN, null, view.farUnit, EARTH_RADIUS);
		};
		const pitch = pitchFor(tall);
		// Dashes of about eight pixels, in steps, so that they keep still while the camera moves.
		const eight = (view.metresPerPixel(view.altitude) * 8) / EARTH_RADIUS;
		const dash = 2 ** (Math.round(Math.log2(eight) * 2) / 2);
		const step = 1 - 0.62 * g.quiet;
		const laid = smoothstep(0.1, 0.7, g.wound);
		const tone = (k: 0 | 1) => (tones[k] + (0.82 - tones[k]) * laid) * step;
		const width = (k: 0 | 1) => widths[k] * dpr * near * (1 + 0.1 * laid);

		show(this.#all, g.regions > 0.001 && low * far > 0.004);
		set(this.#all, {
			uOpacity: g.atlas * low * far,
			uTones: [tone(0), tone(1)],
			uWidths: [width(0), width(1)],
			uShown: g.regions,
			uDash: dash,
			uWound: g.wound,
			uPitch: pitch
		});

		// The one cable: alone it can be followed down to the coast.
		const own = smoothstep(1.2e4, 5e4, view.altitude) * far;
		const blue = g.emphasis;
		const plain = width(1) / dpr;
		const line = plain + (2.1 * near - plain) * blue;
		show(this.#one, g.line > 0.0001 && own > 0.004);
		(this.#one.material.uniforms.uColor!.value as Color).copy(INK).lerp(BLUE, blue);
		set(this.#one, {
			uOpacity: g.atlas * own * (1 - 0.55 * g.quiet * (1 - blue)),
			uTones: [1, tone(1) + (1 - tone(1)) * blue],
			uWidths: [line * dpr, line * dpr],
			uCasing: 1.4 * dpr * blue * (1 - laid),
			uShown: g.line,
			uPulse: g.pulse,
			uGlow: g.glow,
			uTail: Math.max(0.002, g.tail),
			uDot: 3.4 * dpr * near,
			uFull: g.glow > 0 ? 8.5 * dpr * near : line * dpr + 1.4 * dpr,
			uWound: g.wound,
			uPitch: pitch
		});

		show(this.#equator, g.equator > 0.001 && low * far > 0.004);
		set(this.#equator, {
			uOpacity: 0.9 * g.atlas * low * far,
			uTones: [0.75, 0.75],
			uWidths: [dpr, dpr],
			uShown: g.equator
		});

		const system = this.#system;
		if (!system) return;
		const strength = g.atlas * g.strength * far;
		show(system.mesh, strength > 0.004 && g.grown > 0);
		set(system.mesh, {
			uOpacity: strength,
			uTones: [1, 1],
			uWidths: [2 * dpr * near, 2 * dpr * near],
			uCasing: 1.3 * dpr,
			uFull: 5 * dpr * near,
			uShown: g.grown,
			uDash: dash,
			uWound: g.unrolled,
			uPitch: ALONE.pitch * DEG
		});
		system.mesh.material.uniforms.uColor!.value = BLUE;
		show(system.marks, strength > 0.004 && g.countries > 0);
		const m = system.marks.material.uniforms;
		m.uSize!.value = (tall ? 10 : 13) * dpr;
		m.uOpacity!.value = strength * smoothstep(0, 0.02, g.countries) * (1 - smoothstep(0, 0.2, g.unrolled));
		m.uLit!.value = g.countries;
	}

	#dots(
		positions: Float32Array,
		ink: 'ink' | 'data',
		ordered = false
	): Points<BufferGeometry, ShaderMaterial> {
		const geometry = new BufferGeometry();
		geometry.setAttribute('position', new BufferAttribute(positions, 3));
		const material = new ShaderMaterial({
			transparent: true,
			depthTest: false,
			depthWrite: false,
			defines: ordered ? { ORDERED: 1 } : {},
			uniforms: {
				uCam: { value: this.#cam },
				uOpacity: { value: 1 },
				uLit: { value: 0 },
				uSize: { value: 9 },
				uInk: { value: color(ink) },
				uPaper: { value: color('paper') }
			},
			vertexShader: /* glsl */ `
				uniform vec3 uCam;
				uniform float uSize, uLit;
				varying float vLimb, vLit;
				#ifdef ORDERED
				attribute float aOrder;
				#endif
				${BEHIND_GLOBE}
				void main() {
					vec3 n = position;
					float facing = dot(n, normalize(uCam - n));
					vLimb = smoothstep(0.04, 0.3, facing) * (1.0 - behindGlobe(n * 1.0004, uCam));
					gl_Position = projectionMatrix * modelViewMatrix * vec4(n, 1.0);
					gl_PointSize = uSize;
					vLit = 1.0;
					#ifdef ORDERED
					// Lit one after another; each is a little larger at the moment it lights.
					vLit = clamp((uLit - aOrder) / 0.02 + 0.2, 0.0, 1.0);
					gl_PointSize *= 1.0 + 0.5 * sin(3.14159 * vLit);
					#endif
				}`,
			fragmentShader: /* glsl */ `
				varying float vLimb, vLit;
				uniform vec3 uInk, uPaper;
				uniform float uOpacity, uSize;
				void main() {
					float r = length(gl_PointCoord - 0.5) * uSize;
					float outer = uSize * 0.36;
					float disc = 1.0 - smoothstep(outer - 0.8, outer + 0.4, r);
					float core = 1.0 - smoothstep(outer * 0.52 - 0.6, outer * 0.52 + 0.4, r);
					if (disc * vLimb < 0.01) discard;
					gl_FragColor = vec4(mix(uPaper, mix(vec3(0.2), uInk, vLit), core), disc * vLimb * uOpacity);
					#include <colorspace_fragment>
				}`
		});
		return new Points(geometry, material);
	}

	/** Moves an emphasis towards what is asked for; a different cable first fades the old one out. */
	#follow(e: Emphasis, wanted: number, dt: number, seconds: number): void {
		const step = dt > 0 ? dt / seconds : 1;
		if (e.cable !== wanted) {
			e.level = Math.max(0, e.level - step * 2);
			if (e.level > 0) return;
			e.cable = wanted;
			if (wanted >= 0) {
				const cable = CABLES[wanted]!;
				const old = e.mesh.geometry;
				e.mesh.geometry = quad();
				fill(e.mesh.geometry, segments([cable], 0, 1 * DEG));
				old.dispose();
				if (e === this.#selected) this.#setEnds(cable);
			}
		} else if (wanted >= 0) e.level = Math.min(1, e.level + step);
	}

	#setEnds(cable: Cable): void {
		this.#ends.geometry.dispose();
		const geometry = new BufferGeometry();
		geometry.setAttribute('position', new BufferAttribute(shores([cable]), 3));
		this.#ends.geometry = geometry;
	}

	/** Emphasis is still fading, so frames must keep coming. */
	get fading(): boolean {
		return [this.#selected, this.#hovered].some((e, i) => {
			const wanted = i === 0 ? this.selected : this.hovered;
			return e.cable !== wanted || (wanted >= 0 && e.level < 1);
		});
	}

	/** How far the rest of the world steps back behind a chosen cable. */
	get focus(): number {
		return smoothstep(0, 1, this.#selected.level);
	}

	/**
	 * `orbit` is true while the globe itself is the subject. On the way down to the site the
	 * network gives way to the landscape instead.
	 */
	update(
		view: View,
		emphasis: number,
		time: number,
		dt: number,
		orbit: boolean,
		globe: Globe = CALM.globe
	): void {
		this.#follow(this.#selected, this.selected, dt, 0.7);
		this.#follow(this.#hovered, this.hovered === this.selected ? -1 : this.hovered, dt, 0.12);
		const low = orbit ? 1 : smoothstep(4e5, 2.4e6, view.altitude);
		const ordinary = 1 - smoothstep(0, 1, globe.atlas);
		const opacity = low * ordinary * (1 - smoothstep(9e7, 2.2e8, view.altitude)) * Math.min(1, emphasis * 2);
		const visible = opacity > 0.004;
		this.#cam.copy(view.position).divideScalar(EARTH_RADIUS);
		this.#viewport.set(view.width * view.dpr, view.height * view.dpr);
		this.#drawOcean(view, globe, low);
		const close = view.altitude < CLOSE;
		const focus = this.focus;
		const nearby = opacity * (1 - smoothstep(2.5e6, 5.5e6, view.altitude));
		this.#overview.visible = visible && !close;
		this.#closeup.visible = visible && close;
		this.#hubs.visible = visible;
		this.#landings.visible = nearby > 0.01;
		this.#selected.mesh.visible = visible && this.#selected.level > 0;
		this.#ends.visible = this.#selected.mesh.visible;
		this.#hovered.mesh.visible = visible && this.#hovered.level > 0;
		if (!visible) return;

		this.#time.value = time;
		if (close) this.#window.update(this.#at.copy(view.position).normalize(), reach(view));
		for (const object of [
			this.#overview,
			this.#closeup,
			this.#hubs,
			this.#landings,
			this.#hovered.mesh,
			this.#selected.mesh,
			this.#ends
		])
			if (object.visible) view.place(object, ORIGIN, null, view.farUnit, EARTH_RADIUS);

		const busy = Math.max(0, emphasis * 2 - 1);
		const width = 0.95 * view.dpr + 0.35 * busy;
		const set = (m: ShaderMaterial, values: Record<string, number>) => {
			for (const [name, value] of Object.entries(values)) m.uniforms[name]!.value = value;
		};
		set(this.#overview.material, {
			uOpacity: opacity * (1 - 0.74 * focus),
			uActivity: busy,
			uWidth: width
		});
		set(this.#selected.mesh.material, {
			uOpacity: opacity * focus,
			uActivity: 0.6,
			uWidth: 2 * view.dpr,
			uCasing: 1.3 * view.dpr,
			uBeyond: 0.2,
			uStrength: 0.45
		});
		set(this.#hovered.mesh.material, {
			uOpacity: opacity * this.#hovered.level,
			uWidth: 1.6 * view.dpr,
			uStrength: 1
		});
		set(this.#hubs.material, {
			uSize: (6.4 + 1.6 * emphasis) * view.dpr,
			uOpacity: opacity * (1 - 0.7 * focus)
		});
		set(this.#landings.material, { uSize: 6 * view.dpr, uOpacity: nearby * (1 - 0.7 * focus) });
		set(this.#ends.material, { uSize: 11 * view.dpr, uOpacity: opacity * focus });
	}

	dispose(): void {
		for (const o of [
			this.#overview,
			this.#closeup,
			this.#hubs,
			this.#landings,
			this.#ends,
			this.#hovered.mesh,
			this.#selected.mesh
		]) {
			o.removeFromParent();
			o.geometry.dispose();
			o.material.dispose();
		}
		for (const o of [this.#all, this.#one, this.#equator, this.#system?.mesh, this.#system?.marks])
			this.#drop(o ?? null);
	}
}

/** Angle at the Earth's centre between the point below the camera and the corner of the view. */
export function reach(view: View): number {
	const tan = Math.tan((FOV_DEG / 2) * DEG);
	const x = tan * (view.width / view.height) * (1 + 2 * Math.abs(view.shiftX));
	const y = tan * (1 + 2 * Math.abs(view.shiftY));
	const half = Math.atan(Math.hypot(x, y));
	const distance = 1 + view.altitude / EARTH_RADIUS;
	const s = distance * Math.sin(half);
	return s >= 1 ? Math.acos(1 / distance) : Math.asin(s) - half;
}
