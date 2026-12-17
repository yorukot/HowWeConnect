/**
 * The satellites of the catalogue, one point each, and the chosen one with its orbit and its way
 * over the ground.
 *
 * The graphics card holds the orbit of every satellite and calculates all places from the clock, so
 * a frame costs the same on the main thread for ten satellites or for twenty thousand, and time can
 * jump or run backwards. No buffer changes after loading: groups are lit by uniforms.
 *
 * Nothing is left out on lower quality levels. What is drawn is not to scale, since a satellite would
 * be far too small to see: a point says where it is and not how large. Points are 1.2 to 2.6 pixels
 * wide, wider when nearer. They are dimmer on the far side of the Earth and, in dark space, in its
 * shadow, where satellites are in fact dark. From very far away the low orbits are thinned in tone,
 * never in number, so that the shell does not close to a white ring.
 */
import {
	BufferAttribute,
	BufferGeometry,
	Color,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	InterleavedBuffer,
	InterleavedBufferAttribute,
	Mesh,
	Points,
	type Scene,
	ShaderMaterial,
	Vector2,
	Vector3,
	Vector4
} from 'three';
import { EARTH_RADIUS } from '../../physics/facts';
import { placeAt, SATELLITE_GLSL, STRIDE } from '../../space/interpolate';
import { type Catalogue, GROUPS } from '../../space/state';
import { ORIGIN } from '../../world/layout';
import { lerp, saturate, smoothstep } from '../../world/math';
import { color } from '../palette';
import type { TierSpec } from '../quality';
import { BEHIND_GLOBE, RIBBON } from '../shaders/line';
import { type Daylight, IN_SUN, inkAt, NIGHT, OWN } from '../shaders/space';
import type { View } from '../view';

/** Where the chosen satellite is on screen, for its label. One object that changes with every update. */
export interface Mark {
	/** CSS pixels from the upper left corner. */
	x: number;
	y: number;
	/** 0 nothing to label, 1 in full view; less behind the Earth. */
	strength: number;
	/** The Earth is in front of it. */
	behind: boolean;
	/** Metres from the middle of the Earth, in the axes of the engine. */
	readonly at: Vector3;
}

const INK = color('ink');
const BLUE = color('data');
const LIGHT_INK = new Color(NIGHT.ink);
const LIGHT_BLUE = new Color(NIGHT.data);
/** Lines in CSS pixels: the orbit, and the way over the ground, which crosses a lighter one than the sky. */
const WIDTH = { path: 0.95, track: 0.85 } as const;
/** A model stands beside its ring between these widths in CSS pixels, and instead of it from the second on. */
const RING = { from: 10, to: 34 } as const;
/** Metres from the satellite within which its orbit fades: numbers of the graphics card are good to one metre. */
const CLOSE = { from: 4e4, to: 5e3 } as const;

/** Diameter of a point in CSS pixels, far away and near, and the distances in metres for both. */
const SIZE = { far: 1.2, near: 2.6, from: 7e7, to: 8e5 } as const;
/** The places for the pointer are kept up to date in this many parts, one with every question. */
const PARTS = 6;
/** How far night has fallen when the first point turns light, how much later the last one does, and how long each takes. */
const DUSK = { from: 0.32, spread: 0.22, turn: 0.06 } as const;
/** Metres that a satellite may have flown since, before all places are calculated at once. */
const FARTHEST = 1.5e6;
/**
 * No satellite moves faster than this in the frame that turns with the Earth, in metres per second.
 * The fastest of the catalogue reaches 12,563, at the lowest point of a long orbit.
 */
export const FASTEST = 13_000;

export class Population {
	readonly mark: Mark = { x: 0, y: 0, strength: 0, behind: false, at: new Vector3() };
	readonly #points: Points<BufferGeometry, ShaderMaterial>;
	readonly #orbit: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #track: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #marker: Points<BufferGeometry, ShaderMaterial>;
	readonly #cam = new Vector3();
	readonly #sun = new Vector3();
	/** Of the lines and the marks of the chosen one: dark on paper, light in the night. */
	readonly #ink = new Color();
	readonly #signal = new Color();
	/** Behind the sentences: across or down, where no point is, where all of them are, how strongly. */
	readonly #margin = new Vector4();
	readonly #levels = new Float32Array(GROUPS.length);
	/** How much larger the points of a group become while it is lit: the fewer, the more. */
	readonly #weights = new Float32Array(GROUPS.length);
	/** The orbit of the chosen one, counted from the moment that is shown. */
	readonly #now = {
		uA: { value: new Vector4() },
		uB: { value: new Vector4() },
		uC: { value: new Vector4() }
	};
	#elements: Float32Array<ArrayBuffer> = new Float32Array(0);
	#count = 0;
	#clock = 0;
	#rest = 1;
	#presence = 0;

	constructor(scene: Scene, spec: TierSpec) {
		const shared = {
			uCam: { value: this.#cam },
			uSun: { value: this.#sun },
			uNight: { value: 0 },
			uInk: { value: INK.clone() },
			uSignal: { value: BLUE.clone() },
			uDpr: { value: 1 }
		};
		const lines = { ...shared, uInk: { value: this.#ink }, uSignal: { value: this.#signal } };
		this.#points = new Points(
			new BufferGeometry(),
			new ShaderMaterial({
				transparent: true,
				depthTest: false,
				depthWrite: false,
				uniforms: {
					...shared,
					uTime: { value: 0 },
					uLevels: { value: this.#levels },
					uWeights: { value: this.#weights },
					uRest: { value: 1 },
					uTint: { value: 0 },
					uPresence: { value: 0 },
					uStress: { value: 0 },
					uSparse: { value: 0 },
					uShell: { value: 1 },
					uLightInk: { value: LIGHT_INK },
					uLightSignal: { value: LIGHT_BLUE },
					uMargin: { value: this.#margin },
					uWithout: { value: -1 }
				},
				vertexShader: POINT_VERTEX,
				fragmentShader: POINT_FRAGMENT
			})
		);
		this.#points.renderOrder = 4;

		const fine = spec.triangles > 500_000 ? 256 : spec.triangles > 200_000 ? 192 : 128;
		const line = (vertexShader: string, fragmentShader: string, pieces: number, uniforms: object) => {
			const material = new ShaderMaterial({
				transparent: true,
				depthTest: false,
				depthWrite: false,
				uniforms: {
					...lines,
					...this.#now,
					uViewport: { value: new Vector2(1, 1) },
					uWidth: { value: 1 },
					uOpacity: { value: 0 },
					...uniforms
				},
				vertexShader,
				fragmentShader
			});
			return new Mesh(pieceGeometry(pieces), material);
		};
		this.#orbit = line(PATH_VERTEX, PATH_FRAGMENT, fine, {});
		this.#orbit.renderOrder = 3;
		this.#track = line(TRACK_VERTEX, TRACK_FRAGMENT, fine * 2, { uSpan: { value: 1 } });
		this.#track.renderOrder = 2;

		const two = new BufferGeometry();
		two.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0]), 3));
		this.#marker = new Points(
			two,
			new ShaderMaterial({
				transparent: true,
				depthTest: false,
				depthWrite: false,
				uniforms: {
					...lines,
					uAt: { value: [new Vector3(), new Vector3()] },
					uStrength: { value: new Vector2() }
				},
				vertexShader: MARK_VERTEX,
				fragmentShader: MARK_FRAGMENT
			})
		);
		this.#marker.renderOrder = 5;
		for (const part of [this.#points, this.#orbit, this.#track, this.#marker]) {
			part.frustumCulled = false;
			part.visible = false;
			scene.add(part);
		}
	}

	get count(): number {
		return this.#count;
	}

	/**
	 * Takes over the satellites: `elements` as `src/lib/space/interpolate.ts` describes them. Once, after
	 * loading; the array becomes the buffer on the graphics card and is read for the pointer.
	 */
	set(elements: Float32Array<ArrayBuffer>): void {
		const buffer = new InterleavedBuffer(elements, STRIDE);
		const geometry = new BufferGeometry();
		for (const [k, name] of ['aA', 'aB', 'aC'].entries())
			geometry.setAttribute(name, new InterleavedBufferAttribute(buffer, 4, k * 4));
		this.#elements = elements;
		this.#count = elements.length / STRIDE;
		this.#weights.fill(0);
		for (let i = 0; i < this.#count; i++)
			for (let k = 0; k < GROUPS.length; k++) this.#weights[k]! += (elements[i * STRIDE + 10]! >> k) & 1;
		this.#weights.forEach((n, k) => (this.#weights[k] = 1 - smoothstep(2, 3.6, Math.log10(Math.max(n, 1)))));
		geometry.setDrawRange(0, this.#count);
		this.#points.geometry.dispose();
		this.#points.geometry = geometry;
		this.#known.fill(NaN);
		this.#places = new Float32Array(this.#count * 3);
	}

	/** Metres from the middle of the Earth in the axes of the engine, exactly where the point is drawn. */
	positionOf(index: number, clock: number, out: Vector3): Vector3 {
		return placeAt(this.#elements, index, clock, out);
	}

	/** @param stands CSS pixels that the model beside which the camera is takes up; 0 while there is none */
	update(view: View, sky: Catalogue, clock: number, light: Daylight, stands = 0): void {
		this.#clock = clock;
		this.#presence = saturate(sky.presence);
		this.#rest = saturate(sky.rest);
		const shown = this.#presence > 0.002 && this.#count > 0;
		const chosen = shown && sky.chosen >= 0 && sky.chosen < this.#count ? Math.round(sky.chosen) : -1;
		this.#points.visible = shown;
		this.#points.material.uniforms.uWithout!.value = stands > RING.from ? sky.guest : -1;
		this.#marker.visible = chosen >= 0;
		this.#orbit.visible = chosen >= 0 && sky.path > 0.002;
		this.#track.visible = chosen >= 0 && sky.track > 0.002;
		if (!shown) {
			this.mark.strength = 0;
			return;
		}
		this.#cam.copy(view.position).divideScalar(EARTH_RADIUS);
		this.#sun.copy(light.sun);
		const u = this.#points.material.uniforms;
		const ink = inkAt(light.night);
		u.uNight!.value = light.night;
		u.uDpr!.value = view.dpr;
		u.uTime!.value = clock;
		u.uPresence!.value = this.#presence;
		u.uRest!.value = this.#rest;
		u.uTint!.value = saturate(sky.tint);
		GROUPS.forEach((id, i) => (this.#levels[i] = saturate(sky[id])));
		u.uStress!.value = 1 - this.#rest;
		const aspect = view.width / view.height;
		const free = aspect < 0.95 ? 0.2 : Math.min(0.36, Math.max(0.25, 360 / view.width));
		this.#margin.set(aspect < 0.95 ? 1 : 0, free, free + 0.1, saturate(sky.margin));
		const radius = EARTH_RADIUS / view.metresPerPixel(view.position.length());
		// Around a small globe a small group is spread over much space, and needs larger points to be seen as one.
		u.uSparse!.value = 1.5 * (1 - smoothstep(60, 170, radius));
		u.uShell!.value = 1 - Math.exp(-(radius * radius) / (0.62 * this.#count));
		view.place(this.#points, ORIGIN, null, view.farUnit, EARTH_RADIUS);
		this.#ink.copy(ink.light ? LIGHT_INK : INK);
		this.#signal.copy(ink.light ? LIGHT_BLUE : BLUE);
		const ring = chosen === sky.guest ? 1 - smoothstep(RING.from, RING.to, stands) : 1;
		if (chosen >= 0) this.#choose(view, sky, chosen, ink.strength, ring);
		else this.mark.strength = 0;
	}

	#choose(view: View, sky: Catalogue, chosen: number, ink: number, ring: number): void {
		const [k, e, t] = [chosen * STRIDE, this.#elements, this.#clock];
		const [motion, drag] = [e[k + 7]!, e[k + 9]!];
		// Here in double precision, so that the lines go through the marker.
		const { uA, uB, uC } = this.#now;
		uA.value.set(
			e[k]! * (1 - ((4 / 3) * drag * t) / motion),
			e[k + 1]!,
			e[k + 2]!,
			(e[k + 3]! + e[k + 8]! * t) % TURN
		);
		uB.value.set(
			(e[k + 4]! + e[k + 6]! * t) % TURN,
			(e[k + 5]! + (motion + drag * t) * t) % TURN,
			e[k + 6]!,
			motion + 2 * drag * t
		);
		uC.value.set(e[k + 8]!, 0, 0, 0);
		const strength = this.#presence * ink;
		const mark = this.mark;
		this.positionOf(chosen, t, mark.at);
		const away = smoothstep(CLOSE.to, CLOSE.from, mark.at.distanceTo(view.position));
		for (const [line, level, width] of [
			[this.#orbit, sky.path * away, WIDTH.path],
			[this.#track, sky.track, WIDTH.track]
		] as const) {
			if (!line.visible) continue;
			const u = line.material.uniforms;
			u.uViewport!.value.set(view.width * view.dpr, view.height * view.dpr);
			u.uWidth!.value = width * view.dpr;
			u.uOpacity!.value = saturate(level) * strength;
			view.place(line, ORIGIN, null, view.farUnit, EARTH_RADIUS);
		}
		// One orbit back and one ahead.
		this.#track.material.uniforms.uSpan!.value = TURN / uB.value.w;

		mark.behind = view.behindEarth(mark.at);
		const p = view.project(mark.at, _p);
		mark.x = p.x;
		mark.y = p.y;
		mark.strength = p.z > 0 ? strength * (mark.behind ? 0.4 : 1) : 0;
		const u = this.#marker.material.uniforms;
		const ground = _ground.copy(mark.at).setLength(EARTH_RADIUS * 1.0006);
		const below = view.behindEarth(_p.copy(ground).multiplyScalar(1.0004)) ? 0 : 1;
		u.uAt!.value[0].copy(mark.at).sub(view.position).divideScalar(view.farUnit);
		u.uAt!.value[1].copy(ground).sub(view.position).divideScalar(view.farUnit);
		u.uStrength!.value.set(mark.strength * ring, strength * saturate(sky.track) * below);
	}

	// ── The pointer ──────────────────────────────────────────────────────────

	#places = new Float32Array(0);
	/** The moments for which each part of the places was calculated. */
	readonly #known = new Float64Array(PARTS).fill(NaN);
	#next = 0;

	/**
	 * The satellite nearest to a point on screen (CSS pixels), or −1 if none is within `reach` pixels.
	 * Only those that can be seen: in front of the Earth and not in a group that has been dimmed away.
	 * Cheap enough for every move of the pointer: it goes through rough places, of which each question
	 * renews a sixth, and calculates exactly only those that could be meant.
	 * A finger needs a `reach` of about 22.
	 */
	pick(view: View, x: number, y: number, reach = 12): number {
		if (this.#presence < 0.1 || this.#count === 0) return -1;
		this.#renew();
		const places = this.#places;
		const { position: eye, right, up, back } = view;
		const focal = 1 / view.metresPerPixel(1);
		const px = (x - view.width * (0.5 + view.shiftX)) / focal;
		const py = -(y - view.height * (0.5 - view.shiftY)) / focal;
		let best = -1;
		let nearest = reach * reach;
		for (let part = 0; part < PARTS; part++) {
			const drift = this.#flownSince(part);
			for (let i = this.#from(part); i < this.#from(part + 1); i++) {
				const dx = places[i * 3]! - eye.x;
				const dy = places[i * 3 + 1]! - eye.y;
				const dz = places[i * 3 + 2]! - eye.z;
				const depth = -(dx * back.x + dy * back.y + dz * back.z);
				if (depth + drift <= 0) continue;
				// Distance from the ray in metres, against the reach at this depth and the way flown since.
				const a = dx * right.x + dy * right.y + dz * right.z - px * depth;
				const b = dx * up.x + dy * up.y + dz * up.z - py * depth;
				const limit = (Math.sqrt(nearest) * Math.max(depth, 0)) / focal + 2 * drift;
				if (a * a + b * b > limit * limit) continue;
				if (this.#toneOf(i) < 0.15) continue;
				const p = view.project(this.positionOf(i, this.#clock, _p), _screen);
				const d = p.z > 0 ? (p.x - x) ** 2 + (p.y - y) ** 2 : Infinity;
				if (d >= nearest || view.behindEarth(_p)) continue;
				nearest = d;
				best = i;
			}
		}
		return best;
	}

	#from(part: number): number {
		return Math.floor((this.#count * part) / PARTS);
	}

	/** Metres, at most; endless for places that were never calculated. */
	#flownSince(part: number): number {
		const since = Math.abs(this.#clock - this.#known[part]!);
		return Number.isNaN(since) ? Infinity : since * FASTEST;
	}

	#renew(): void {
		let oldest = 0;
		for (let part = 0; part < PARTS; part++) oldest = Math.max(oldest, this.#flownSince(part));
		if (oldest === 0) return;
		if (oldest > FARTHEST) for (let part = 0; part < PARTS; part++) this.#locate(part);
		else {
			this.#locate(this.#next);
			this.#next = (this.#next + 1) % PARTS;
		}
	}

	#locate(part: number): void {
		const places = this.#places;
		for (let i = this.#from(part); i < this.#from(part + 1); i++) {
			placeAt(this.#elements, i, this.#clock, _p);
			places[i * 3] = _p.x;
			places[i * 3 + 1] = _p.y;
			places[i * 3 + 2] = _p.z;
		}
		this.#known[part] = this.#clock;
	}

	/** How bright a satellite is because of its groups, as in the shader. */
	#toneOf(index: number): number {
		const bits = this.#elements[index * STRIDE + 10]!;
		let lit = 0;
		for (let k = 0; k < this.#levels.length; k++) if ((bits >> k) & 1) lit = Math.max(lit, this.#levels[k]!);
		return lerp(this.#rest, 1, lit);
	}

	dispose(): void {
		for (const part of [this.#points, this.#orbit, this.#track, this.#marker]) {
			part.removeFromParent();
			part.geometry.dispose();
			part.material.dispose();
		}
	}
}

const TURN = 2 * Math.PI;
const _p = new Vector3();
const _screen = new Vector3();
const _ground = new Vector3();

/** Pieces of a line, each a share of its length. */
function pieceGeometry(pieces: number): InstancedBufferGeometry {
	const geometry = new InstancedBufferGeometry();
	const corners = new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]);
	geometry.setAttribute('position', new BufferAttribute(corners, 3));
	geometry.setIndex([0, 1, 2, 0, 2, 3]);
	const ends = new Float32Array(pieces * 2);
	for (let i = 0; i < pieces; i++) ends.set([i / pieces, (i + 1) / pieces], i * 2);
	geometry.setAttribute('aEnds', new InstancedBufferAttribute(ends, 2));
	geometry.instanceCount = pieces;
	return geometry;
}

const f = (x: number) => x.toFixed(3);

const POINT_VERTEX = /* glsl */ `
#define EARTH ${EARTH_RADIUS.toFixed(1)}
attribute vec4 aA, aB, aC;
uniform vec3 uCam, uSun, uInk, uSignal, uLightInk, uLightSignal;
uniform vec4 uMargin;
uniform float uLevels[${GROUPS.length}], uWeights[${GROUPS.length}];
/** The one in whose place a model stands. */
uniform int uWithout;
uniform float uTime, uRest, uTint, uPresence, uStress, uSparse, uShell, uNight, uDpr;
varying vec4 vColor;
varying float vRadius;
${SATELLITE_GLSL}
${IN_SUN}
${OWN}
void main() {
	int bits = int(aC.z + 0.5);
	float lit = 0.0, weight = 0.0;
	for (int k = 0; k < ${GROUPS.length}; k++)
		if (((bits >> k) & 1) == 1) {
			lit = max(lit, uLevels[k]);
			weight = max(weight, uLevels[k] * uWeights[k]);
		}
	float tone = uPresence * mix(uRest, 1.0, lit);
	gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
	gl_PointSize = 1.0;
	vColor = vec4(0.0);
	vRadius = 0.0;
	if (tone < 0.004 || gl_VertexID == uWithout) return;
	vec3 p = satellite(aA, aB, aC, uTime) / EARTH;

	// Behind the Earth: gone, over the last thousandths of its radius softly.
	vec3 ray = p - uCam;
	float far = length(ray);
	ray /= far;
	float ahead = -dot(uCam, ray);
	if (ahead > 0.0 && ahead < far) tone *= smoothstep(0.999, 1.003, length(uCam + ray * ahead));
	if (tone < 0.004) return;

	float depth = mix(0.5, 1.0, smoothstep(-1.4, 0.5, dot(p, normalize(uCam))));
	depth *= mix(1.0, mix(0.4, 1.0, inSun(p, uSun)), uNight);
	// The few that are spoken about give up less of their light.
	tone *= mix(depth, 1.0, 0.6 * weight * uStress);
	tone *= mix(uShell, 1.0, smoothstep(1.35, 2.2, aA.x / EARTH));
	float near = 1.0 - smoothstep(log2(${f(SIZE.to)}), log2(${f(SIZE.from)}), log2(far * EARTH));
	float size = mix(${f(SIZE.far)}, ${f(SIZE.near)}, near) + uStress * (0.25 * lit + 0.85 * weight);
	vRadius = 0.5 * (min(size, ${f(SIZE.near)}) + uSparse * uStress * weight) * uDpr;
	// No tone can be seen on every grey between paper and night. So each point turns light at a moment of
	// its own, and at any time most of them stand out.
	float dusk = ${f(DUSK.from)} + ${f(DUSK.spread)} * own(gl_VertexID);
	float light = smoothstep(dusk, dusk + ${f(DUSK.turn)}, uNight);
	gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
	// Also what is nearer than anything else of the far scene: beside a satellite that is all of them.
	gl_Position.z = 0.0;
	// None lies behind a sentence.
	vec2 place = 0.5 + 0.5 * vec2(gl_Position.x, -gl_Position.y) / gl_Position.w;
	tone *= mix(1.0, smoothstep(uMargin.y, uMargin.z, mix(place.x, place.y, uMargin.x)), uMargin.w);
	vColor = vec4(mix(mix(uInk, uSignal, uTint * lit), mix(uLightInk, uLightSignal, uTint * lit), light), tone);
	gl_PointSize = 2.0 * vRadius + 2.0;
}`;

const POINT_FRAGMENT = /* glsl */ `
varying vec4 vColor;
varying float vRadius;
void main() {
	float d = length(gl_PointCoord - 0.5) * (2.0 * vRadius + 2.0);
	float a = clamp(vRadius + 0.5 - d, 0.0, 1.0) * vColor.a;
	if (a < 0.004) discard;
	gl_FragColor = vec4(vColor.rgb, a);
	#include <colorspace_fragment>
}`;

const LINE_VERTEX = /* glsl */ `
attribute vec2 aEnds;
uniform vec4 uA, uB, uC;
uniform float uWidth;
varying vec3 vP;
varying float vEdge;
${RIBBON}
${SATELLITE_GLSL}
/** Radii from the middle of the Earth: \`along\` radians further on the orbit, \`later\` seconds after now. */
vec3 at(float along, float later) {
	return satellite(uA, uB + vec4(0.0, along, 0.0, 0.0), uC, later) / ${EARTH_RADIUS.toFixed(1)};
}
vec4 onScreen(vec3 p) { return projectionMatrix * modelViewMatrix * vec4(p, 1.0); }
`;
const LINE_FRAGMENT = /* glsl */ `
varying vec3 vP;
varying float vEdge;
uniform vec3 uCam, uInk, uSignal;
uniform float uWidth, uOpacity;
${BEHIND_GLOBE}
${RIBBON.slice(RIBBON.indexOf('float coverage'))}
`;

/** The whole orbit as it lies at this moment. */
const PATH_VERTEX = /* glsl */ `
${LINE_VERTEX}
void main() {
	vec3 a = at(aEnds.x * 6.283185307, 0.0);
	vec3 b = at(aEnds.y * 6.283185307, 0.0);
	vP = mix(a, b, position.x);
	gl_Position = ribbon(onScreen(a), onScreen(b), position.x, position.y, uWidth, vEdge);
	gl_Position.z = 0.0;
}`;
const PATH_FRAGMENT = /* glsl */ `
${LINE_FRAGMENT}
void main() {
	float tone = mix(0.92, 0.2, behindGlobe(vP, uCam));
	tone *= mix(0.6, 1.0, smoothstep(-1.4, 0.5, dot(vP, normalize(uCam))));
	gl_FragColor = vec4(uSignal, coverage(vEdge, uWidth) * tone * uOpacity);
	#include <colorspace_fragment>
}`;

/** The places on the ground below it: \`vWhen\` −1 one orbit ago, 0 now, 1 one orbit ahead. */
const TRACK_VERTEX = /* glsl */ `
${LINE_VERTEX}
uniform float uSpan;
varying float vWhen;
vec3 below(float share) {
	return normalize(at(0.0, (share * 2.0 - 1.0) * uSpan)) * 1.0008;
}
void main() {
	vec3 a = below(aEnds.x), b = below(aEnds.y);
	vP = mix(a, b, position.x);
	vWhen = mix(aEnds.x, aEnds.y, position.x) * 2.0 - 1.0;
	gl_Position = ribbon(onScreen(a), onScreen(b), position.x, position.y, uWidth, vEdge);
	gl_Position.z = 0.0;
}`;
/** Where it has been is a line; where it will be is broken into pieces of 1/90 of an orbit. */
const TRACK_FRAGMENT = /* glsl */ `
${LINE_FRAGMENT}
varying float vWhen;
void main() {
	if (behindGlobe(vP * 1.0004, uCam) > 0.5) discard;
	float limb = smoothstep(0.02, 0.22, dot(normalize(vP), normalize(uCam - vP)));
	float tone = pow(1.0 - abs(vWhen), 1.3);
	if (vWhen > 0.0) {
		float piece = vWhen * 90.0;
		float soft = max(fwidth(piece), 1e-4);
		tone *= clamp((0.32 - abs(fract(piece) - 0.5)) / soft + 0.5, 0.0, 1.0);
	}
	gl_FragColor = vec4(uInk, coverage(vEdge, uWidth) * tone * limb * uOpacity);
	#include <colorspace_fragment>
}`;

/** A ring around the chosen satellite, and a dot on the ground below it. */
const MARK_VERTEX = /* glsl */ `
uniform vec3 uAt[2];
uniform vec2 uStrength;
uniform float uDpr;
varying float vRing, vStrength;
varying float vBox;
void main() {
	vRing = 1.0 - position.x;
	vStrength = position.x < 0.5 ? uStrength.x : uStrength.y;
	gl_Position = projectionMatrix * viewMatrix * vec4(position.x < 0.5 ? uAt[0] : uAt[1], 1.0);
	gl_Position.z = 0.0;
	vBox = (vRing > 0.5 ? 18.0 : 7.0) * uDpr;
	gl_PointSize = vBox;
	if (vStrength < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const MARK_FRAGMENT = /* glsl */ `
varying float vRing, vStrength, vBox;
uniform vec3 uInk, uSignal;
uniform float uDpr;
float disc(float d, float r) { return clamp(r + 0.5 - d, 0.0, 1.0); }
void main() {
	float d = length(gl_PointCoord - 0.5) * vBox;
	float ring = clamp(0.6 * uDpr + 0.5 - abs(d - 6.5 * uDpr), 0.0, 1.0);
	float a = vRing > 0.5 ? max(ring, disc(d, 2.0 * uDpr)) : disc(d, 1.6 * uDpr);
	if (a * vStrength < 0.004) discard;
	gl_FragColor = vec4(vRing > 0.5 ? uSignal : uInk, a * vStrength);
	#include <colorspace_fragment>
}`;
