/**
 * The signal: one blue pulse that runs along the cables.
 *
 * Every line it can take is laid out once as a ribbon that faces the camera and lies on the
 * surface of its cable. Where the pulse is, how long its tail and which way is marked are
 * a few numbers for the shader, so nothing is built while it moves. The pulse keeps its size
 * on screen over four orders of magnitude, but is never as wide as the cable it runs on.
 *
 * The ribbon is drawn twice: once where it can be seen, and once, fainter and with its lines
 * broken as in a technical drawing, where something stands in front of it.
 */
import {
	BufferAttribute,
	GreaterDepth,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	LessEqualDepth,
	Mesh,
	type Scene,
	ShaderMaterial,
	Vector2,
	Vector3,
	Vector4
} from 'three';
import { type Branch, branches } from '../../travel/branches';
import { inQuarter, QUARTER } from '../../travel/place';
import { FOOT, isLink, leg, route, type RouteId } from '../../travel/routes';
import type { Travel } from '../../travel/state';
import { clamp, DEG, smoothstep } from '../../world/math';
import { FOV_DEG } from '../../world/pose';
import { color } from '../palette';
import { RIBBON } from '../shaders/line';
import { PAPER, paperUniforms, setPaper } from '../shaders/paper';
import type { View } from '../view';
import { inHall } from './quarter';

const ROUTES: readonly RouteId[] = ['home', 'mobile'];
const SIGNALS = 3;
/** Length of the pulse with its tail, in CSS pixels. */
const LENGTH = 150;
/** Metres between the signals of other homes, and how fast they go in metres a second. */
const SPACING = 64;
const SPEED = 26;
/** A house sends every so many signals that its street carries. */
const EVERY = 4;

export class SignalLines {
	readonly #seen: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #hidden: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #uniforms = {
		...paperUniforms(),
		uViewport: { value: new Vector2(1, 1) },
		uFocal: { value: 1 },
		uUnit: { value: 1 },
		uDpr: { value: 1 },
		uBlue: { value: color('data') },
		uPulse: { value: Array.from({ length: SIGNALS }, () => new Vector4(-1, 0, 0, 1)) },
		uTrail: { value: [0, 0, 0] },
		uMark: { value: ROUTES.map(() => new Vector3()) },
		uTraffic: { value: 0 },
		uBeat: { value: 0 },
		uShort: { value: 1 },
		uDash: { value: 1 },
		uOpen: { value: 0 },
		/** Seen from afar, what lies under a street is drawn on it. */
		uRise: { value: 0 }
	};
	readonly #at = new Vector3();

	constructor(scene: Scene) {
		const geometry = ribbons(branches());
		const mesh = (hidden: boolean) => {
			const m = new Mesh(geometry, this.#material(hidden));
			m.frustumCulled = false;
			m.visible = false;
			m.renderOrder = hidden ? 5 : 6;
			scene.add(m);
			return m;
		};
		this.#hidden = mesh(true);
		this.#seen = mesh(false);
	}

	#material(hidden: boolean): ShaderMaterial {
		return new ShaderMaterial({
			transparent: true,
			depthWrite: false,
			depthFunc: hidden ? GreaterDepth : LessEqualDepth,
			defines: { HIDDEN: hidden ? 1 : 0 },
			uniforms: { ...this.#uniforms, uThrough: { value: 1 } },
			vertexShader: /* glsl */ `
				attribute vec4 aA, aB;
				attribute vec4 aRun;
				uniform float uFocal, uUnit, uDpr, uRise;
				varying vec3 vPlace;
				varying float vEdge, vRun, vHalf;
				flat varying vec2 vLine;
				${RIBBON}
				vec3 risen(vec3 p) { return vec3(p.x, p.y + max(0.3 - p.y, 0.0) * uRise, p.z); }
				void main() {
					vec3 a = (modelViewMatrix * vec4(risen(aA.xyz), 1.0)).xyz;
					vec3 b = (modelViewMatrix * vec4(risen(aB.xyz), 1.0)).xyz;
					vec2 run = aRun.xy;
					// What lies behind the camera is cut off here, so that distances stay right.
					float near = -0.02;
					if (a.z > near && b.z < near) {
						float k = (near - a.z) / (b.z - a.z);
						a = mix(a, b, k); run.x = mix(run.x, run.y, k);
					} else if (b.z > near && a.z < near) {
						float k = (near - b.z) / (a.z - b.z);
						b = mix(b, a, k); run.y = mix(run.y, run.x, k);
					}
					// On the side of the cable that faces the camera, and clear of its facets.
					vec3 along = normalize(b - a);
					vec3 lift = -a - along * dot(-a, along);
					lift = normalize(lift + 1e-7);
					vec4 pa = projectionMatrix * vec4(a + lift * aA.w * 1.1 / uUnit, 1.0);
					vec4 pb = projectionMatrix * vec4(b + lift * aB.w * 1.1 / uUnit, 1.0);
					float radius = mix(aA.w, aB.w, position.x) / uUnit;
					float depth = max(mix(pa.w, pb.w, position.x), 1e-4);
					vHalf = max(radius * uFocal / depth * 0.88, mix(3.1, aRun.z < ${ROUTES.length - 0.5} ? 3.8 : 2.4, uRise) * uDpr);
					vRun = mix(run.x, run.y, position.x);
					vLine = aRun.zw;
					vPlace = mix(aA.xyz, aB.xyz, position.x);
					gl_Position = ribbon(pa, pb, position.x, position.y, vHalf * 2.6 + 2.0 * uDpr, vEdge);
					// In the depth buffer it lies a little closer still, or the facets of the cable and
					// what it rests on would cut pieces out of it.
					float closer = gl_Position.w - min(gl_Position.w * 0.004, 0.25 / uUnit) - radius;
					gl_Position.z = (projectionMatrix[3][2] / closer - projectionMatrix[2][2]) * gl_Position.w;
				}`,
			fragmentShader: /* glsl */ `
				varying float vEdge, vRun, vHalf;
				varying vec3 vPlace;
				flat varying vec2 vLine;
				uniform vec3 uBlue;
				uniform vec4 uPulse[${SIGNALS}];
				uniform float uTrail[${SIGNALS}];
				uniform vec3 uMark[${ROUTES.length}];
				uniform float uTraffic, uBeat, uShort, uDash, uDpr, uThrough, uOpen, uRise;
				${PAPER}

				/** Brightness of a pulse, x metres behind its head; y is its short bright part. */
				vec2 pulse(float x, float tail) {
					float head = tail * 0.07;
					float rise = smoothstep(-head, 0.0, x);
					float fade = clamp(1.0 - x / tail, 0.0, 1.0);
					float core = (x - head * 0.9) / (tail * 0.12);
					return vec2(rise * fade * sqrt(fade), rise * exp(-core * core));
				}
				float strip(float halfWidth) {
					return clamp((halfWidth - abs(vEdge)) / uDpr + 0.5, 0.0, 1.0);
				}
				/** Lines that cannot be seen are broken; the strokes keep their length on screen. */
				float broken(float s) {
					#if HIDDEN
						float level = log2(uDash);
						float whole = floor(level);
						vec2 f = abs(fract(vec2(s) / exp2(vec2(whole, whole + 1.0))) - 0.5);
						vec2 on = smoothstep(vec2(0.16), vec2(0.22), f);
						return mix(on.x, on.y, level - whole);
					#else
						return 1.0;
					#endif
				}
				void main() {
					vec2 lit = vec2(0.0);
					float line = 0.0;
					bool own = vLine.x < ${ROUTES.length - 0.5};
					if (own) {
						for (int i = 0; i < ${SIGNALS}; i++) {
							vec4 p = uPulse[i];
							if (abs(p.x - vLine.x) > 0.5 || p.z < 0.004) continue;
							float x = p.y - vRun;
							lit = max(lit, pulse(x, p.w) * p.z);
							float trail = uTrail[i];
							if (trail > 0.0) line = max(line, p.z * step(0.0, x) * (1.0 - smoothstep(trail * 0.75, trail, x)));
						}
						vec3 mark = uMark[int(vLine.x + 0.5)];
						line = max(line, mark.z * step(mark.x, vRun) * step(vRun, mark.y));
					} else if (uTraffic > 0.004) {
						// The way to go counts down to the exchange, for all lines alike, so a signal that
						// comes out of a house goes on in the street.
						float house = floor(vLine.y);
						float gap = ${SPACING.toFixed(1)} * (house > 0.5 ? ${EVERY.toFixed(1)} : 1.0);
						float x = fract((uBeat * ${SPEED.toFixed(1)} + vRun) / gap + house / ${EVERY.toFixed(1)}) * gap;
						lit = pulse(x, uShort) * uTraffic * 0.8;
						line = uTraffic * mix(0.4, 0.9, sqrt(fract(vLine.y)));
					}
					if (max(lit.x, line) < 0.004) discard;
					float thin = max(vHalf * 0.26, (own ? 2.2 + 0.4 * uOpen : 0.8) * uDpr);
					float wide = vHalf * mix(0.42, own ? 1.0 : 0.82, lit.x) + lit.y * 0.4 * uDpr;
					float body = strip(wide) * smoothstep(0.0, 0.35, lit.x);
					float mark = strip(thin) * line * mix(0.8, 0.95, uOpen) * mix(broken(vRun), 1.0, own ? uOpen : 0.0);
					// A breath of light beside the head; not enough to turn the cable into a tube.
					float beside = abs(vEdge) / (vHalf * 2.4 + 1.5 * uDpr);
					float glow = own ? 0.38 * lit.y * pow(max(1.0 - beside, 0.0), 2.0) : 0.0;
					float alpha = max(max(body, mark), glow);
					// The middle of the pulse is lighter than its edge, like a light on the cable.
					float middle = lit.y * (1.0 - smoothstep(wide * 0.1, wide * 0.62, abs(vEdge)));
					vec3 c = mix(uBlue, vec3(0.82, 0.88, 1.0), middle * (own ? 0.62 : 0.3));
					alpha *= (1.0 - (own ? 0.8 : 1.0) * behindText()) * (1.0 - beyondRim());
					#if HIDDEN
						alpha *= own ? mix(uThrough, 0.92, uOpen) : uThrough * 0.24;
					#endif
					if (alpha < 0.004) discard;
					gl_FragColor = vec4(c, alpha);
					#include <colorspace_fragment>
				}`
		});
	}

	update(view: View, travel: Travel): void {
		const u = this.#uniforms;
		const marked = Math.max(travel.ethernet, travel.wifi, travel.cellular);
		const lit = travel.signals.some((s) => s.glow > 0.004 && s.on && !isLink(s.on));
		const on =
			travel.presence > 0.002 && view.dist < 6000 && (lit || marked > 0.004 || travel.traffic > 0.004);
		this.#seen.visible = this.#hidden.visible = on;
		if (!on) return;
		for (const mesh of [this.#seen, this.#hidden])
			view.place(mesh, QUARTER.origin, QUARTER.quat, view.nearUnit);
		setPaper(u, view, travel.presence, travel.margin);
		u.uViewport.value.set(view.width * view.dpr, view.height * view.dpr);
		u.uFocal.value = (view.height * view.dpr) / 2 / Math.tan((FOV_DEG / 2) * DEG);
		u.uUnit.value = view.nearUnit;
		u.uDpr.value = view.dpr;
		const length = LENGTH * clamp(Math.min(view.width, view.height) / 800, 0.62, 1.1);
		const perPixel = view.metresPerPixel();
		travel.signals.forEach((s, i) => {
			const p = u.uPulse.value[i]!;
			if (!s.on || isLink(s.on) || s.glow < 0.004) return void p.set(-1, 0, 0, 1);
			route(s.on).path.point(s.at, this.#at);
			const distance = inQuarter(this.#at.x, this.#at.y, this.#at.z, this.#at).distanceTo(view.position);
			const tail = length * view.metresPerPixel(clamp(distance, view.dist * 0.4, view.dist * 3));
			p.set(ROUTES.indexOf(s.on), s.at, s.glow, tail);
			u.uTrail.value[i] = s.trail;
		});
		// Both fixed ways share everything from the router on.
		const home = route('home').length;
		const shared = leg('home', 'in-router').from;
		u.uMark.value[0]!.set(
			travel.ethernet >= travel.wifi ? 0 : shared,
			home,
			Math.max(travel.ethernet, travel.wifi)
		);
		// Under a closed road nothing is drawn: there it would lie on the houses in front of it.
		u.uMark.value[1]!.set(0, travel.ground > 0.5 ? route('mobile').length : FOOT + 1.6, travel.cellular);
		u.uTraffic.value = travel.traffic;
		u.uBeat.value = travel.beat;
		u.uShort.value = clamp(0.55 * length * perPixel, 2, SPACING * 0.4);
		u.uDash.value = 13 * perPixel;
		u.uRise.value = smoothstep(70, 220, view.dist);
		// Close by a wall is a wall; from further away the line matters more than what is in front.
		this.#hidden.material.uniforms.uThrough!.value = 0.55 + 0.17 * smoothstep(22, 110, view.dist);
		// In the open hall trays and racks are all that is in front, and the line runs inside them.
		u.uOpen.value = inHall(travel, view);
	}

	dispose(): void {
		for (const mesh of [this.#seen, this.#hidden]) {
			mesh.removeFromParent();
			mesh.material.dispose();
		}
		this.#seen.geometry.dispose();
	}
}

/** One quad for every piece of every line. */
function ribbons(others: readonly Branch[]): InstancedBufferGeometry {
	const a: number[] = [];
	const b: number[] = [];
	const run: number[] = [];
	const lay = (
		p: Vector3,
		q: Vector3,
		radius: number,
		from: number,
		to: number,
		line: number,
		kind: number
	) => {
		a.push(p.x, p.y, p.z, radius);
		b.push(q.x, q.y, q.z, radius);
		run.push(from, to, line, kind);
	};
	ROUTES.forEach((id, k) => {
		const { path, legs } = route(id);
		for (let i = 1; i < path.points.length; i++) {
			const [from, to] = [path.at[i - 1]!, path.at[i]!];
			const radius = legs.find((l) => (from + to) / 2 <= l.to)?.radius ?? 0;
			lay(path.points[i - 1]!, path.points[i]!, radius, from, to, k, 0);
		}
	});
	for (const { points, from, to, load, house } of others) {
		const lengths = points.map((p, i) => (i ? p.distanceTo(points[i - 1]!) : 0));
		const scale = (to - from) / lengths.reduce((x, y) => x + y, 0);
		let at = from;
		// Which of the signals of the street is its own, and how many homes share the line.
		const kind = (house < 0 ? 0 : 1 + (house % EVERY)) + Math.min(0.99, load);
		points.forEach((q, i) => {
			if (!i) return;
			const end = at + lengths[i]! * scale;
			lay(points[i - 1]!, q, house < 0 ? 0.01 + 0.05 * Math.sqrt(load) : 0.006, at, end, ROUTES.length, kind);
			at = end;
		});
	}
	const geometry = new InstancedBufferGeometry();
	geometry.setAttribute(
		'position',
		new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)
	);
	geometry.setIndex([0, 1, 2, 0, 2, 3]);
	geometry.setAttribute('aA', new InstancedBufferAttribute(new Float32Array(a), 4));
	geometry.setAttribute('aB', new InstancedBufferAttribute(new Float32Array(b), 4));
	geometry.setAttribute('aRun', new InstancedBufferAttribute(new Float32Array(run), 4));
	geometry.instanceCount = run.length / 4;
	return geometry;
}
