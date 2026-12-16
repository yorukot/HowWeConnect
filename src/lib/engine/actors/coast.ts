/**
 * The shore at which the land ends in "How data travels": hills, a plain, a beach and the
 * open sea as far as the horizon, with nothing on it that has to do with networks.
 *
 * The land is a model (`scripts/assets/build_coast.py`) in metres around 24.86° N, 121.83° E.
 * The sea is a disc with the curve of the Earth. It ends where haze and paper meet, so there
 * is a horizon, but no hard one. The last kilometres of the line from the city are drawn here
 * again, because here the ground has heights that the map does not know.
 *
 * It is drawn in the near layer, over the map of the far one, and comes and goes as a whole.
 */
import {
	BufferAttribute,
	BufferGeometry,
	Color,
	InstancedBufferAttribute,
	type InstancedBufferGeometry,
	InstancedMesh,
	Matrix4,
	Mesh,
	type Scene,
	ShaderMaterial,
	Vector2,
	Vector3,
	Vector4
} from 'three';
import layout from '../../data/travel-coast.json';
import { EARTH_RADIUS } from '../../physics/facts';
import { type Web, webPath } from '../../travel/topology';
import { DEG, loglerp, surfaceFrame } from '../../world/math';
import type { Model } from '../models';
import { color } from '../palette';
import type { Tier, TierSpec } from '../quality';
import { RIBBON } from '../shaders/line';
import type { View } from '../view';
import { NETWORK_COLOURS, PULSE_PARS, pulseLength, quads, setMargin } from './webmap';

export const COAST_FRAME = surfaceFrame(layout.origin[0]!, layout.origin[1]!, EARTH_RADIUS);

/** The place where the line ends, in Earth-centred metres. */
export const shoreAt = (out = new Vector3()): Vector3 => {
	const [x, y, z] = layout.shore as [number, number, number];
	return out
		.copy(COAST_FRAME.origin)
		.addScaledVector(COAST_FRAME.east, x)
		.addScaledVector(COAST_FRAME.up, y)
		.addScaledVector(COAST_FRAME.north, -z);
};

interface Level {
	suffix: '' | '-mid' | '-low';
	trees: number;
	/** Rings and sectors of the sea. */
	sea: readonly [number, number];
	/** Metres from the place to the end of the strip of surf. */
	surf: number;
}
const LEVELS: Record<Tier, Level> = {
	high: { suffix: '', trees: 751, sea: [36, 88], surf: 4200 },
	medium: { suffix: '-mid', trees: 130, sea: [26, 60], surf: 3000 },
	low: { suffix: '-low', trees: 70, sea: [16, 40], surf: 1900 }
};
const tierOf = (t: TierSpec): Tier =>
	t.triangles <= 100_000 ? 'low' : t.triangles <= 300_000 ? 'medium' : 'high';

/** Haze hides half of what is this far away, in metres. */
const CLEAR = 13_000;

const SURROUND = /* glsl */ `
uniform vec3 uPaper, uEye;
uniform vec2 uWindow;
uniform vec4 uMargin;
uniform float uThere;
float behindText() {
	vec2 at = gl_FragCoord.xy / uWindow;
	float across = uMargin.x > 0.5 ? 1.0 - at.y : at.x;
	return (1.0 - smoothstep(uMargin.y, uMargin.z, across)) * uMargin.w;
}
float hazeAt(vec3 p) { return 1.0 - exp(-pow(distance(p, uEye) / ${CLEAR.toFixed(1)}, 1.6) * 0.693); }
float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
}
/** Fades a pattern out before it becomes finer than the pixels. */
float seen(vec2 p) { vec2 w = fwidth(p); return 1.0 - smoothstep(0.25, 0.8, max(w.x, w.y)); }
vec3 toLight(vec3 c) { return pow(c, vec3(2.2)); }
`;

export class Coast {
	readonly #scene: Scene;
	readonly #level: Level;
	readonly #meshes: Mesh[] = [];
	readonly #sea: Mesh<BufferGeometry, ShaderMaterial>;
	readonly #line: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #uniforms = {
		uPaper: { value: color('paper') },
		uEye: { value: new Vector3() },
		uWindow: { value: new Vector2(1, 1) },
		uMargin: { value: new Vector4(0, 0, 0.1, 0) },
		uThere: { value: 0 },
		uBeat: { value: 0 },
		uSun: { value: new Vector3(-0.64, 0.6, -0.12).normalize() },
		uShallow: { value: color('shallow') },
		uDeep: { value: color('deep') },
		uViewport: { value: new Vector2(1, 1) },
		uDpr: { value: 1 },
		uUnit: { value: 1 },
		uBlue: { value: color('data') },
		uLine: { value: new Color(NETWORK_COLOURS.a) },
		uPulse: { value: new Vector4(0, 0, 0, 1) }
	};
	readonly #at = new Vector3();
	#ready = false;

	constructor(scene: Scene, tier: TierSpec) {
		this.#scene = scene;
		this.#level = LEVELS[tierOf(tier)];
		this.#sea = this.#put(new Mesh(disc(...this.#level.sea), this.#water()), 7);
		this.#line = this.#put(new Mesh(lineGeometry(), this.#lineMaterial()), 9);
	}

	#put<T extends Mesh>(mesh: T, order: number): T {
		mesh.frustumCulled = false;
		mesh.renderOrder = order;
		mesh.visible = false;
		this.#scene.add(mesh);
		this.#meshes.push(mesh);
		return mesh;
	}

	/** Takes over the package `coast-1k`. */
	setModel(model: Model): void {
		if (this.#ready) return;
		const part = (name: string) => model.get(name)?.[0]?.geometry;
		const { suffix, trees } = this.#level;
		const ground = this.#ground(false);
		// From the front to the back, so that while the shore fades in nothing is seen through
		// anything else: whatever is drawn first keeps its place.
		const add = (name: string, order: number, material: ShaderMaterial): void => {
			const geometry = part(name);
			if (!geometry) return;
			if (!name.startsWith('surf')) geometry.computeVertexNormals();
			this.#put(new Mesh(geometry, material), order);
		};
		const crown = part('tree');
		if (crown) {
			crown.computeVertexNormals();
			const mesh = new InstancedMesh(crown, this.#ground(true), trees);
			const m = new Matrix4();
			for (let i = 0; i < trees; i++) {
				const [x, y, z, tall] = layout.trees.slice(i * 4, i * 4 + 4) as [number, number, number, number];
				const size = tall / 10;
				m.makeRotationY(i * 2.4).scale(this.#at.set(size * 0.9, size, size * 0.9));
				mesh.setMatrixAt(i, m.setPosition(x, y / 10, z));
			}
			this.#put(mesh, 1);
		}
		add(`houses${suffix}`, 2, ground);
		const road = ground.clone();
		road.uniforms = ground.uniforms;
		road.polygonOffset = true;
		road.polygonOffsetFactor = road.polygonOffsetUnits = -6;
		add(`road${suffix}`, 3, road);
		add(`beach${suffix}`, 4, ground);
		add(`land${suffix}`, 5, ground);
		add('turtle', 6, ground);
		add(`surf${suffix}`, 8, this.#surf());
		this.#ready = true;
	}

	get ready(): boolean {
		return this.#ready;
	}

	#ground(trees: boolean): ShaderMaterial {
		return new ShaderMaterial({
			transparent: true,
			defines: { TREES: trees ? 1 : 0 },
			uniforms: this.#uniforms,
			vertexShader: /* glsl */ `
				attribute vec3 color;
				varying vec3 vPlace, vTint, vNormal;
				void main() {
					vec4 at = vec4(position, 1.0);
					vNormal = normal;
					vTint = color;
					#ifdef USE_INSTANCING
						at = instanceMatrix * at;
						vNormal = mat3(instanceMatrix) * vNormal;
						vTint = vec3(0.71, 0.748, 0.65) * color * (0.94 + 0.1 * fract(instanceMatrix[3].x * 0.37));
					#endif
					vPlace = at.xyz;
					gl_Position = projectionMatrix * modelViewMatrix * at;
				}`,
			fragmentShader: /* glsl */ `
				varying vec3 vPlace, vTint, vNormal;
				uniform vec3 uSun;
				${SURROUND}
				void main() {
					vec3 n = normalize(vNormal);
					vec3 tint = vTint;
					#if TREES
						// Leaves break the outline of the crown and its light.
						vec2 q = vec2(dot(vPlace.xz, vec2(0.8, 0.6)), vPlace.y * 1.1) * 1.5;
						float leaves = mix(0.5, noise(q) * 0.6 + noise(q * 2.7) * 0.4, seen(q));
						if (abs(dot(n, normalize(uEye - vPlace))) < 0.2 + 0.42 * leaves) discard;
						n = normalize(n + (vec3(leaves, noise(q + 9.0), noise(q + 31.0)) - 0.5) * 0.9 * seen(q));
						tint *= 0.86 + 0.3 * leaves;
					#else
						// What grows on the land, as a texture that stays in the background.
						float green = clamp((tint.g - tint.r) * 26.0 + 0.25, 0.0, 1.0);
						vec2 p = vPlace.xz;
						float grain = (noise(p / 9.0) - 0.5) * seen(p / 9.0) * 0.6 + (noise(p / 31.0) - 0.5) * seen(p / 31.0) * 0.55
							+ (noise(p / 120.0) - 0.5) * seen(p / 120.0) * 0.4 + (noise(p / 2.2) - 0.5) * seen(p / 2.2) * 0.4;
						tint *= 1.0 + grain * mix(0.05, 0.2, green);
					#endif
					float light = dot(n, uSun);
					vec3 c = toLight(tint) * mix(vec3(0.66, 0.72, 0.80), vec3(1.05, 1.035, 1.0), smoothstep(-0.25, 0.85, light));
					c = mix(c, uPaper, max(hazeAt(vPlace) * 0.96, behindText()));
					float alpha = uThere * (1.0 - smoothstep(6600.0, 7900.0, length(vPlace.xz) * step(vPlace.x, 9000.0)));
					if (alpha < 0.004) discard;
					gl_FragColor = vec4(c, alpha);
					#include <colorspace_fragment>
				}`
		});
	}

	#water(): ShaderMaterial {
		return new ShaderMaterial({
			transparent: true,
			uniforms: this.#uniforms,
			vertexShader: /* glsl */ `
				varying vec3 vPlace;
				void main() {
					vPlace = position;
					gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
				}`,
			fragmentShader: /* glsl */ `
				varying vec3 vPlace;
				uniform vec3 uShallow, uDeep;
				uniform float uBeat;
				${SURROUND}
				/** Where the coast runs beyond the model, in metres east at a distance to the north. */
				float coastline(float north) {
					float x = mix(-900.0, 900.0, smoothstep(-8500.0, -1500.0, north));
					x = mix(x, 6800.0, smoothstep(-500.0, 8200.0, north));
					x = mix(x, 18200.0, smoothstep(7600.0, 17000.0, north));
					return mix(x, 3800.0, smoothstep(-15000.0, -30000.0, north));
				}
				void main() {
					float far = length(vPlace.xz);
					float alpha = uThere;
					// Beyond the model the map below shows the land; the sea must not lie over it.
					alpha *= mix(1.0, smoothstep(-500.0, 700.0, vPlace.x - coastline(-vPlace.z)), smoothstep(5600.0, 6600.0, far));
					if (alpha < 0.004) discard;
					vec2 p = vPlace.xz;
					vec2 drift = vec2(-0.9, 0.35) * uBeat;
					vec2 a = (p + drift * 2.0) * vec2(0.021, 0.0062) , b = (p * mat2(0.94, -0.34, 0.34, 0.94) - drift) * vec2(0.083, 0.026);
					vec2 w = p / vec2(2600.0, 900.0);
					float swell = (noise(a) - 0.5) * seen(a) * 0.9 + (noise(b) - 0.5) * seen(b) * 0.7 + (noise(w) - 0.5) * 0.9;
					float out_ = clamp((vPlace.x - coastline(-vPlace.z)) / 5200.0, 0.0, 1.0);
					vec3 c = mix(uShallow, uDeep, 0.2 + 0.42 * sqrt(out_));
					c *= 1.0 + swell * 0.055;
					// The sea never quite becomes the sky: that edge is the horizon.
					c = mix(c, uPaper, max(hazeAt(vPlace) * 0.82, behindText()));
					gl_FragColor = vec4(c, alpha);
					#include <colorspace_fragment>
				}`
		});
	}

	#surf(): ShaderMaterial {
		return new ShaderMaterial({
			transparent: true,
			depthWrite: false,
			polygonOffset: true,
			polygonOffsetFactor: -4,
			polygonOffsetUnits: -4,
			uniforms: this.#uniforms,
			vertexShader: /* glsl */ `
				attribute vec3 color;
				varying vec3 vPlace;
				varying float vIn;
				void main() {
					vPlace = position;
					vIn = color.r;
					gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
				}`,
			fragmentShader: /* glsl */ `
				varying vec3 vPlace;
				varying float vIn;
				uniform vec3 uShallow;
				uniform float uBeat;
				${SURROUND}
				float crest(float at, float width) {
					float d = abs(vIn - at), soft = max(fwidth(vIn) * 1.2, width * 0.5);
					return (1.0 - smoothstep(width - soft * 0.5, width + soft, d)) * min(1.0, width * 2.5 / soft);
				}
				void main() {
					vec2 p = vPlace.xz;
					float bend = (noise(p / 46.0) - 0.5) * 0.12 + (noise(p / 13.0) - 0.5) * 0.05 * seen(p / 13.0);
					// Two low waves one after the other; each runs up, breaks and is gone.
					float foam = 0.0;
					for (int i = 0; i < 2; i++) {
						float t = fract(uBeat / 13.0 + float(i) * 0.5 + noise(p / 340.0) * 0.35);
						float at = mix(0.42, 0.9, t) + bend;
						float life = smoothstep(0.0, 0.35, t) * (1.0 - smoothstep(0.72, 1.0, t));
						foam = max(foam, crest(at, 0.018 + 0.022 * t) * life * (0.55 + 0.45 * noise(p / 21.0)));
					}
					foam = max(foam, crest(0.88 + bend * 0.6, 0.02) * 0.6);
					// Over the sand the water is lighter.
					float shoal = smoothstep(0.0, 0.8, vIn) * 0.6;
					vec3 c = mix(uShallow * vec3(1.0, 1.015, 1.0), vec3(0.96), foam);
					float alpha = max(shoal, foam) * step(vIn, 0.985);
					c = mix(c, uPaper, max(hazeAt(vPlace), behindText()));
					alpha *= uThere * (1.0 - hazeAt(vPlace)) * (1.0 - smoothstep(${(this.#level.surf * 0.75).toFixed(1)}, ${this.#level.surf.toFixed(1)}, length(p - vec2(${layout.shore[0]!.toFixed(1)}, ${layout.shore[2]!.toFixed(1)}))));
					if (alpha < 0.004) discard;
					gl_FragColor = vec4(c, alpha);
					#include <colorspace_fragment>
				}`
		});
	}

	#lineMaterial(): ShaderMaterial {
		return new ShaderMaterial({
			transparent: true,
			depthWrite: false,
			uniforms: this.#uniforms,
			vertexShader: /* glsl */ `
				attribute vec4 aA, aB;      // place, and the share of the whole way
				uniform float uDpr, uUnit;
				varying float vEdge, vRun;
				varying vec3 vPlace;
				${RIBBON}
				void main() {
					vec4 a = projectionMatrix * modelViewMatrix * vec4(aA.xyz, 1.0);
					vec4 b = projectionMatrix * modelViewMatrix * vec4(aB.xyz, 1.0);
					vRun = mix(aA.w, aB.w, position.x);
					vPlace = mix(aA.xyz, aB.xyz, position.x);
					gl_Position = ribbon(a, b, position.x, position.y, 11.0 * uDpr, vEdge);
					// It lies on the ground, which is a little uneven.
					float closer = gl_Position.w * 0.985;
					gl_Position.z = (projectionMatrix[3][2] / closer - projectionMatrix[2][2]) * gl_Position.w;
				}`,
			fragmentShader: /* glsl */ `
				varying float vEdge, vRun;
				varying vec3 vPlace;
				uniform vec3 uBlue, uLine;
				uniform vec4 uPulse;        // place of the head, strength of the line, glow, length
				uniform float uDpr;
				${PULSE_PARS}
				${SURROUND}
				void main() {
					float x = uPulse.x - vRun;
					vec4 s = signal(pulse(x, uPulse.w) * uPulse.z, 0.0);
					float body = clamp(1.15 * uDpr + 0.5 - abs(vEdge), 0.0, 1.0);
					float seam = clamp(2.6 * uDpr + 0.5 - abs(vEdge), 0.0, 1.0) * 0.6;
					float line = max(body, seam) * uPulse.y;
					vec3 c = mix(mix(uPaper, uLine, body), s.rgb, s.a);
					// The line fades before the water. It ends at nothing that could be a place.
					float alpha = max(s.a, line) * uThere * (1.0 - behindText());
					alpha *= 1.0 - smoothstep(0.0, 1.0, (vRun - (1.0 - 0.0016)) / 0.0015);
					if (alpha < 0.004) discard;
					gl_FragColor = vec4(c, alpha);
					#include <colorspace_fragment>
				}`
		});
	}

	update(view: View, web: Web): void {
		const on = this.#ready && web.presence > 0.002 && web.shore > 0.002;
		for (const mesh of this.#meshes) {
			mesh.visible = on;
			if (on) view.place(mesh, COAST_FRAME.origin, COAST_FRAME.quat, view.nearUnit);
		}
		if (!on) return;
		const u = this.#uniforms;
		u.uThere.value = web.shore * web.presence;
		u.uBeat.value = web.beat;
		u.uUnit.value = view.nearUnit;
		u.uDpr.value = view.dpr;
		u.uViewport.value.set(view.width * view.dpr, view.height * view.dpr);
		u.uWindow.value.copy(u.uViewport.value);
		setMargin(u.uMargin.value, view, web.margin);
		const d = this.#at.copy(view.position).sub(COAST_FRAME.origin);
		u.uEye.value.set(d.dot(COAST_FRAME.east), d.dot(COAST_FRAME.up), -d.dot(COAST_FRAME.north));
		const s = web.signals.find((q) => q.on === 'coast');
		const way = webPath('coast', 0).length;
		const length = Math.min(0.9, (pulseLength(view) * view.metresPerPixel()) / way);
		u.uPulse.value.set(s?.at ?? 0, web.backbone, s?.glow ?? 0, length);
		this.#line.visible = web.backbone > 0.004 || !!s;
	}

	dispose(): void {
		for (const mesh of this.#meshes) {
			mesh.removeFromParent();
			(mesh.material as ShaderMaterial).dispose();
			if (mesh instanceof InstancedMesh) mesh.dispose();
		}
		// The geometry of the land belongs to the model, which whoever loaded it disposes of.
		this.#sea.geometry.dispose();
		this.#line.geometry.dispose();
	}
}

/** The sea out to beyond any horizon that is needed, finer near its middle, curved like the Earth. */
function disc(rings: number, sectors: number): BufferGeometry {
	const position = new Float32Array(((rings + 1) * sectors + 1) * 3);
	const [first, last] = [300, 160_000];
	for (let i = 0, k = 3; i <= rings; i++) {
		const r = loglerp(first, last, i / rings);
		for (let j = 0; j < sectors; j++, k += 3) {
			const a = (j / sectors) * 360 * DEG;
			position.set([Math.cos(a) * r, -(r * r) / (2 * EARTH_RADIUS), Math.sin(a) * r], k);
		}
	}
	const index: number[] = [];
	for (let j = 0; j < sectors; j++) index.push(0, 1 + ((j + 1) % sectors), 1 + j);
	for (let i = 0; i < rings; i++)
		for (let j = 0; j < sectors; j++) {
			const a = 1 + i * sectors + j;
			const b = 1 + i * sectors + ((j + 1) % sectors);
			index.push(a, b, b + sectors, a, b + sectors, a + sectors);
		}
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(position, 3));
	geometry.setIndex(index);
	return geometry;
}

function lineGeometry(): InstancedBufferGeometry {
	const way = webPath('coast', 0).length;
	const a: number[] = [];
	const b: number[] = [];
	const at = (i: number) => {
		const [x, y, z, left] = layout.line.slice(i, i + 4) as [number, number, number, number];
		return [x, y, z, 1 - left / way];
	};
	for (let i = 4; i < layout.line.length; i += 4) {
		a.push(...at(i - 4));
		b.push(...at(i));
	}
	const geometry = quads();
	geometry.setAttribute('aA', new InstancedBufferAttribute(new Float32Array(a), 4));
	geometry.setAttribute('aB', new InstancedBufferAttribute(new Float32Array(b), 4));
	geometry.instanceCount = a.length / 4;
	return geometry;
}
