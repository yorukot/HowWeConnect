/**
 * Heights at true scale, and three kinds of orbit under one clock.
 *
 * The line from the sea to the Moon with a mark at each height, the orbits with a few satellites, the
 * geostationary one with its line down to the ground, and three machines at true size: airliner, space
 * station and navigation satellite. Nothing is enlarged but the points that stand for satellites, and
 * those keep their size on screen, which is how one knows them for marks.
 *
 * Lines lie in the far layer and are tested against the sphere of the Earth by calculation, without the
 * depth buffer: one of them runs from a few hundred metres before the camera to the Moon.
 */
import {
	BufferAttribute,
	BufferGeometry,
	Color,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	Matrix4,
	Mesh,
	MeshDepthMaterial,
	type MeshStandardMaterial,
	Points,
	Quaternion,
	type Scene,
	ShaderMaterial,
	Vector2,
	Vector3
} from 'three';
import { EARTH_RADIUS } from '../../physics/facts';
import aircraft from '../../remote/layout/aircraft.json';
import { EARTH_SPIN } from '../../remote/orbits';
import {
	COURSES,
	type Kind,
	MACHINES,
	MOON_SURFACE,
	momentAfter,
	onLine,
	STANDS_OVER,
	STOP_IDS,
	STOPS
} from '../../space/height-views';
import layout from '../../space/layout/orbiters.json';
import { GEO_RADIUS, positionAt } from '../../space/orbit';
import type { Heights } from '../../space/state';
import { DEG, geoToUnit, lerp, saturate, smoothstep, surfaceFrame } from '../../world/math';
import type { Model } from '../models';
import { color } from '../palette';
import type { TierSpec } from '../quality';
import { BEHIND_GLOBE, RIBBON } from '../shaders/line';
import { type Daylight, inkAt, NIGHT, sunDirection } from '../shaders/space';
import type { View } from '../view';
import { Assembly, type Copy } from './assembly';

const INK = color('ink');
const LIGHT_INK = new Color(NIGHT.ink);

const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();
const _d = new Vector3();
const _s = new Vector3();
const X = new Vector3(1, 0, 0);

/** What all lines and points know about the camera. Lengths in units of the far layer. */
const shared = () => ({
	uViewport: { value: new Vector2(1, 1) },
	uInk: { value: INK.clone() },
	/** The camera in radii of the Earth, and one unit of the layer in the same measure. */
	uCam: { value: new Vector3() },
	uScale: { value: 1 },
	uDpr: { value: 1 }
});
type Shared = ReturnType<typeof shared>;

const HEAD = /* glsl */ `
uniform vec3 uInk, uCam;
uniform float uScale, uDpr;
${BEHIND_GLOBE}
`;
const line = (uniforms: Record<string, { value: unknown }>, vertexShader: string, fragmentShader: string) =>
	new ShaderMaterial({
		transparent: true,
		depthTest: false,
		depthWrite: false,
		uniforms,
		vertexShader,
		fragmentShader
	});

// ── Straight lines ──────────────────────────────────────────────────────────

/** Straight strokes of constant width on screen, given anew for every picture. */
class Strokes {
	readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #looks: InstancedBufferAttribute;
	#count = 0;

	constructor(scene: Scene, uniforms: Shared, most: number) {
		const g = new InstancedBufferGeometry();
		g.setAttribute(
			'position',
			new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)
		);
		g.setIndex([0, 1, 2, 0, 2, 3]);
		this.#looks = new InstancedBufferAttribute(new Float32Array(most * 3), 3);
		g.setAttribute('aA', new InstancedBufferAttribute(new Float32Array(most * 3), 3));
		g.setAttribute('aB', new InstancedBufferAttribute(new Float32Array(most * 3), 3));
		g.setAttribute('aLook', this.#looks);
		this.mesh = new Mesh(
			g,
			line(
				uniforms,
				/* glsl */ `
				attribute vec3 aA, aB, aLook;
				varying vec3 vP;
				varying float vEdge, vWidth, vTone;
				uniform vec3 uCam;
				uniform float uScale, uDpr;
				${RIBBON}
				void main() {
					vec4 a = projectionMatrix * vec4(mat3(viewMatrix) * aA, 1.0);
					vec4 b = projectionMatrix * vec4(mat3(viewMatrix) * aB, 1.0);
					vWidth = aLook.x * uDpr;
					vTone = aLook.y;
					vP = uCam + mix(aA, aB, position.x) * aLook.z * uScale;
					gl_Position = ribbon(a, b, position.x, position.y, vWidth, vEdge);
					// The test against the Earth is made below, so no near plane may cut the line.
					gl_Position.z = 0.0;
				}`,
				/* glsl */ `
				${HEAD}
				varying vec3 vP;
				varying float vEdge, vWidth, vTone;
				${RIBBON.slice(RIBBON.indexOf('float coverage'))}
				void main() {
					if (behindGlobe(vP, uCam) > 0.5) discard;
					gl_FragColor = vec4(uInk, coverage(vEdge, vWidth) * vTone);
					#include <colorspace_fragment>
				}`
			)
		);
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = 6;
		scene.add(this.mesh);
	}

	begin(): void {
		this.#count = 0;
	}
	/** From one point to another, both relative to the camera in units of the layer. */
	add(a: Vector3, b: Vector3, width: number, tone: number): void {
		if (tone < 0.004 || this.#count >= this.#looks.count) return;
		const g = this.mesh.geometry;
		// A picture does not change with the size of everything in it. Measured by its far end, a line
		// that begins thirty metres away keeps clear of the least depth that `ribbon` can draw.
		const size = Math.max(a.length(), b.length());
		_s.copy(a)
			.divideScalar(size)
			.toArray(g.getAttribute('aA').array, this.#count * 3);
		_s.copy(b)
			.divideScalar(size)
			.toArray(g.getAttribute('aB').array, this.#count * 3);
		this.#looks.setXYZ(this.#count++, width, tone, size);
	}
	end(): void {
		const g = this.mesh.geometry;
		g.instanceCount = this.#count;
		this.mesh.visible = this.#count > 0;
		for (const key of ['aA', 'aB', 'aLook']) g.getAttribute(key).needsUpdate = true;
	}
	dispose(): void {
		this.mesh.removeFromParent();
		this.mesh.geometry.dispose();
		this.mesh.material.dispose();
	}
}

// ── Circles ─────────────────────────────────────────────────────────────────

/** Circles that can be drawn at once: the orbits, two outlines, one on the ground. */
const CIRCLES = COURSES.length + 3;

class Circles {
	readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	readonly #centres = Array.from({ length: CIRCLES }, () => new Vector3());
	readonly #p = Array.from({ length: CIRCLES }, () => new Vector3());
	readonly #q = Array.from({ length: CIRCLES }, () => new Vector3());
	/** Width in pixels, tone, and how much weaker the far half is. */
	readonly #looks = Array.from({ length: CIRCLES }, () => new Vector3());

	constructor(scene: Scene, uniforms: Shared, pieces: number) {
		const g = new InstancedBufferGeometry();
		g.setAttribute(
			'position',
			new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)
		);
		g.setIndex([0, 1, 2, 0, 2, 3]);
		const at = new Float32Array(CIRCLES * pieces * 2);
		for (let i = 0; i < CIRCLES * pieces; i++) at.set([Math.floor(i / pieces), (i % pieces) / pieces], i * 2);
		g.setAttribute('aAt', new InstancedBufferAttribute(at, 2));
		g.instanceCount = CIRCLES * pieces;
		this.mesh = new Mesh(
			g,
			line(
				{
					...uniforms,
					uCentres: { value: this.#centres },
					uP: { value: this.#p },
					uQ: { value: this.#q },
					uLooks: { value: this.#looks },
					uPiece: { value: 1 / pieces }
				},
				/* glsl */ `
				attribute vec2 aAt;
				uniform vec3 uCentres[${CIRCLES}], uP[${CIRCLES}], uQ[${CIRCLES}], uLooks[${CIRCLES}];
				uniform vec3 uCam;
				uniform float uPiece, uScale, uDpr;
				varying vec3 vP;
				varying float vEdge, vWidth, vTone;
				${RIBBON}
				void main() {
					int i = int(aAt.x + 0.5);
					vec3 look = uLooks[i];
					if (look.y < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
					// Pieces grow with the root of their distance from the camera, counted from the point that
					// is nearest to it: then each is as far from the true circle on screen as any other. Pieces
					// of equal length would show their corners where an orbit passes close by.
					vec3 eye = -uCentres[i];
					float radius = max(length(uP[i]), 1e-9);
					vec2 over = vec2(dot(eye, uP[i]), dot(eye, uQ[i])) / radius;
					float nearest = abs(over.x) + abs(over.y) > 1e-9 ? atan(over.y, over.x) : 0.0;
					float gap = max(distance(eye, uP[i] * cos(nearest) + uQ[i] * sin(nearest)) / radius, 1e-5);
					vec2 share = 2.0 * vec2(aAt.y, aAt.y + uPiece) - 1.0;
					vec2 root = sqrt(gap) + abs(share) * (sqrt(gap + 3.141592654) - sqrt(gap));
					vec2 angle = nearest + sign(share) * (root * root - gap);
					vec3 a = uCentres[i] + uP[i] * cos(angle.x) + uQ[i] * sin(angle.x);
					vec3 b = uCentres[i] + uP[i] * cos(angle.y) + uQ[i] * sin(angle.y);
					vec4 pa = projectionMatrix * vec4(mat3(viewMatrix) * a, 1.0);
					vec4 pb = projectionMatrix * vec4(mat3(viewMatrix) * b, 1.0);
					vec3 here = mix(a, b, position.x);
					// The far half of an orbit is drawn weaker than the near one.
					vec3 toward = normalize(-uCentres[i]);
					float front = dot(here - uCentres[i], toward) / max(length(uP[i]), 1e-9);
					vTone = look.y * (1.0 - look.z * smoothstep(0.35, -0.75, front));
					vWidth = look.x * uDpr;
					vP = uCam + here * uScale;
					gl_Position = ribbon(pa, pb, position.x, position.y, vWidth, vEdge);
					gl_Position.z = 0.0;
				}`,
				/* glsl */ `
				${HEAD}
				varying vec3 vP;
				varying float vEdge, vWidth, vTone;
				${RIBBON.slice(RIBBON.indexOf('float coverage'))}
				void main() {
					if (behindGlobe(vP, uCam) > 0.5) discard;
					gl_FragColor = vec4(uInk, coverage(vEdge, vWidth) * vTone);
					#include <colorspace_fragment>
				}`
			)
		);
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = 5;
		scene.add(this.mesh);
	}

	/** A circle with its middle relative to the camera and two radii at right angles, in units of the layer. */
	set(i: number, centre: Vector3, p: Vector3, q: Vector3, width: number, tone: number, depth: number): void {
		this.#centres[i]!.copy(centre);
		this.#p[i]!.copy(p);
		this.#q[i]!.copy(q);
		this.#looks[i]!.set(width, tone, depth);
	}
	end(): void {
		this.mesh.visible = this.#looks.some((l) => l.y >= 0.004);
	}
	dispose(): void {
		this.mesh.removeFromParent();
		this.mesh.geometry.dispose();
		this.mesh.material.dispose();
	}
}

// ── Points ──────────────────────────────────────────────────────────────────

/** Satellites as points that keep their size on screen. */
class Dots {
	readonly mesh: Points<BufferGeometry, ShaderMaterial>;
	#count = 0;

	constructor(scene: Scene, uniforms: Shared, most: number) {
		const g = new BufferGeometry();
		g.setAttribute('position', new BufferAttribute(new Float32Array(most * 3), 3));
		g.setAttribute('aLook', new BufferAttribute(new Float32Array(most * 3), 3));
		this.mesh = new Points(
			g,
			line(
				uniforms,
				/* glsl */ `
				attribute vec3 aLook;
				uniform vec3 uCam;
				uniform float uScale, uDpr;
				varying vec3 vP, vLook;
				void main() {
					vP = uCam + position * uScale;
					vLook = vec3(aLook.x * uDpr, aLook.y, aLook.z * uDpr);
					gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
					gl_Position.z = 0.0;
					gl_PointSize = 2.0 * max(vLook.x, vLook.z + 1.5 * uDpr) + 2.0;
				}`,
				/* glsl */ `
				${HEAD}
				varying vec3 vP, vLook;
				void main() {
					if (behindGlobe(vP, uCam) > 0.5) discard;
					float size = 2.0 * max(vLook.x, vLook.z + 1.5 * uDpr) + 2.0;
					float d = length(gl_PointCoord - 0.5) * size;
					float dotted = clamp(vLook.x + 0.5 - d, 0.0, 1.0);
					// A ring around the one that is spoken about.
					float ring = vLook.z > 0.0 ? clamp(0.55 * uDpr + 0.5 - abs(d - vLook.z), 0.0, 1.0) : 0.0;
					float a = max(dotted, ring) * vLook.y;
					if (a < 0.004) discard;
					gl_FragColor = vec4(uInk, a);
					#include <colorspace_fragment>
				}`
			)
		);
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = 7;
		scene.add(this.mesh);
	}

	begin(): void {
		this.#count = 0;
	}
	/** @param radius of the point and, if not 0, of a ring around it, in CSS pixels */
	add(at: Vector3, radius: number, tone: number, ring = 0): void {
		if (tone < 0.004) return;
		const g = this.mesh.geometry;
		at.toArray(g.getAttribute('position').array, this.#count * 3);
		(g.getAttribute('aLook') as BufferAttribute).setXYZ(this.#count++, radius, tone, ring);
	}
	end(): void {
		const g = this.mesh.geometry;
		g.setDrawRange(0, this.#count);
		this.mesh.visible = this.#count > 0;
		for (const key of ['position', 'aLook']) g.getAttribute(key).needsUpdate = true;
	}
	dispose(): void {
		this.mesh.removeFromParent();
		this.mesh.geometry.dispose();
		this.mesh.material.dispose();
	}
}

// ── Machines ────────────────────────────────────────────────────────────────

/**
 * Light on a machine in space. On paper it is the studio of the stage. In the dark the studio goes out:
 * what is left is its key light, which the stage turns towards the Sun, light that the day side of the
 * Earth sends up from below, and as much of `Daylight.fill` as the globe gets. Shadows are black in
 * reality; the fill keeps shapes readable and is not natural.
 */
export const spaceLight = () => ({
	uNight: { value: 0 },
	uFill: { value: 0 },
	/** In the axes of the camera: down to the Earth, and to the upper left. */
	uDown: { value: new Vector3(0, -1, 0) },
	uLeft: { value: new Vector3(-0.5, 0.55, 0.67).normalize() },
	/** How much light comes up from the ground below, 0 to 1. */
	uGround: { value: 1 }
});
type SpaceLight = ReturnType<typeof spaceLight>;

/** Sets it for a machine at `at`, or for everything near the camera. */
export function lightUp(u: SpaceLight, view: View, at: Vector3, light: Daylight): void {
	u.uNight.value = light.night;
	u.uFill.value = light.fill;
	const radius = at.length();
	_a.copy(at).divideScalar(radius);
	u.uDown.value.copy(_a).negate().applyQuaternion(_q.copy(view.quat).invert());
	// Light from below grows weaker with the part of the sky that the Earth fills.
	u.uGround.value = smoothstep(-0.1, 0.35, _a.dot(light.sun)) * (EARTH_RADIUS / radius) ** 2;
}

function inSpace(source: MeshStandardMaterial, light: SpaceLight): MeshStandardMaterial {
	const m = source.clone();
	m.vertexColors = true;
	m.transparent = false;
	m.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, light);
		shader.fragmentShader = shader.fragmentShader
			.replace(
				'#include <common>',
				/* glsl */ `#include <common>
				uniform float uNight, uFill, uGround;
				uniform vec3 uDown, uLeft;`
			)
			.replace(
				'#include <lights_fragment_begin>',
				/* glsl */ `#include <lights_fragment_begin>
				reflectedLight.directDiffuse *= mix(1.0, 1.75, uNight);
				reflectedLight.directSpecular *= mix(1.0, 1.4, uNight);`
			)
			.replace(
				'#include <lights_fragment_maps>',
				/* glsl */ `#include <lights_fragment_maps>
				{
					// The Earth fills more than a third of the sphere below a low orbit.
					vec3 blue = vec3(0.20, 0.27, 0.36) * uGround;
					vec3 fill = vec3(0.30, 0.31, 0.33) * uFill;
					vec3 all = blue * smoothstep(-0.75, 0.95, dot(geometryNormal, uDown));
					all += fill * smoothstep(-0.4, 1.0, dot(geometryNormal, uLeft)) + 0.018;
					iblIrradiance = mix(iblIrradiance, all * PI, uNight);
					vec3 r = reflect(-geometryViewDir, geometryNormal);
					float soft = 0.08 + material.roughness;
					vec3 seen = 1.15 * blue * smoothstep(-soft, soft, dot(r, uDown) - 0.25);
					seen += fill * smoothstep(0.75 - soft, 0.85 + 0.3 * soft, dot(r, uLeft)) + 0.006;
					radiance = mix(radiance, seen, uNight);
				}`
			);
	};
	m.customProgramCacheKey = () => 'in-space';
	return m;
}

/** A model at one place, in one of its three versions. */
export class Machine {
	readonly #assembly: Assembly;
	readonly #limits: readonly [number, number];
	readonly #size: number;
	readonly #finest: number;

	/**
	 * @param size metres across
	 * @param limits metres for one pixel up to which the finest and the middle version are drawn
	 */
	constructor(
		scene: Scene,
		model: Model,
		copies: readonly Copy[],
		light: SpaceLight,
		depth: MeshDepthMaterial,
		size: number,
		limits: readonly [number, number],
		finest: number
	) {
		this.#assembly = new Assembly(scene, model, copies, (m) => inSpace(m, light), depth);
		this.#assembly.visible = false;
		this.#size = size;
		this.#limits = limits;
		this.#finest = finest;
	}

	/**
	 * Returns how many pixels wide it is.
	 * @param moved things whose matrix in `copies` has changed
	 */
	update(
		view: View,
		origin: Vector3,
		quat: Quaternion,
		there: boolean,
		moved: readonly string[] = []
	): number {
		const pixel = view.metresPerPixel(
			Math.max(_a.copy(origin).sub(view.position).length() - this.#size * 0.3, 1)
		);
		const pixels = this.#size / pixel;
		const on = there && pixels > 1.5;
		this.#assembly.visible = on;
		if (!on) return 0;
		const level = Math.max(this.#finest, pixel < this.#limits[0] ? 0 : pixel < this.#limits[1] ? 1 : 2);
		for (const thing of this.#assembly.things) {
			this.#assembly.show(thing, level);
			if (moved.includes(thing.name))
				for (const { batch, instance } of thing.pieces)
					this.#assembly.meshes[batch]!.setMatrixAt(instance, thing.matrix);
		}
		for (const mesh of this.#assembly.meshes) view.place(mesh, origin, quat, view.nearUnit);
		return pixels;
	}

	get triangles(): number {
		return this.#assembly.meshes[0]?.visible ? this.#assembly.triangles : 0;
	}
	dispose(): void {
		this.#assembly.dispose();
	}
}

/** Axes of a thing that flies: x ahead, y up, z to the right. */
function attitude(up: Vector3, ahead: Vector3): Quaternion {
	const y = up.clone().normalize();
	const x = ahead.clone().addScaledVector(y, -ahead.dot(y)).normalize();
	return new Quaternion().setFromRotationMatrix(
		new Matrix4().makeBasis(x, y, new Vector3().crossVectors(x, y))
	);
}

// ── The actor ───────────────────────────────────────────────────────────────

export type HeightPackage = 'orbiters' | 'aircraft';
/** Places whose names move. */
type Anchor = 'low' | 'medium' | 'fixed' | 'ground';
const AIRCRAFT_PARTS = [
	'aircraft-fuselage',
	'shell-crown',
	'shell-starboard',
	'shell-port',
	'radome',
	'aircraft-tail',
	'aircraft-wings',
	'aircraft-engines'
] as const;

/** Widths in CSS pixels and tones of all lines. */
const LOOK = {
	line: [1.15, 0.9],
	tick: [1.15, 0.95],
	station: [0.9, 0.42],
	low: [1, 0.62],
	medium: [1, 0.62],
	ring: [1.15, 0.8],
	skin: [0.9, 0.5]
} as const satisfies Record<string, readonly [number, number]>;
/** Radius of the points in CSS pixels. */
const DOT = { station: 0, low: 2.5, medium: 2.8, ring: 3 } as const satisfies Record<Kind, number>;

export class Orbiters {
	readonly #shared = shared();
	readonly #strokes: Strokes;
	readonly #circles: Circles;
	readonly #dots: Dots;
	readonly #light = spaceLight();
	readonly #depth = new MeshDepthMaterial();
	readonly #near: Scene;
	readonly #finest: number;
	readonly #machines: Partial<Record<'station' | 'gps' | 'aircraft', Machine>> = {};
	readonly places: Readonly<Record<'station' | 'gps' | 'aircraft', { origin: Vector3; quat: Quaternion }>>;
	readonly #sun = new Vector3();
	/** Seconds after the epoch of the catalogue at which the orbits begin: the moment of `heights`. */
	readonly start: number;
	readonly #anchors: Record<Anchor, { at: Vector3; seen: boolean }> = {
		low: { at: new Vector3(), seen: false },
		medium: { at: new Vector3(), seen: false },
		fixed: { at: new Vector3(), seen: false },
		ground: { at: geoToUnit(STANDS_OVER.lat, STANDS_OVER.lon).multiplyScalar(EARTH_RADIUS), seen: false }
	};

	/** @param epoch milliseconds since 1970 at which the clock is 0, as for `Heavens` */
	constructor(far: Scene, near: Scene, spec: TierSpec, epoch: number) {
		const fine = spec.triangles > 500_000 ? 256 : spec.triangles > 200_000 ? 192 : 128;
		this.#circles = new Circles(far, this.#shared, fine);
		this.#strokes = new Strokes(far, this.#shared, 16 + STOP_IDS.length + 1);
		this.#dots = new Dots(far, this.#shared, 24);
		this.#near = near;
		this.#finest = spec.triangles > 200_000 ? 0 : 1;
		this.start = momentAfter(epoch);
		sunDirection(epoch / 1000 + this.start, this.#sun);

		const up = onLine(0).normalize();
		const { aircraft: plane, station, navigation } = MACHINES;
		// Navigation satellites turn around the line to the Earth until their wings can face the Sun.
		const wings = new Vector3().crossVectors(up, this.#sun).normalize();
		this.places = {
			aircraft: { origin: plane.origin, quat: attitude(up, plane.ahead) },
			station: { origin: station.origin, quat: attitude(up, station.ahead) },
			gps: { origin: navigation.origin, quat: attitude(up, new Vector3().crossVectors(up, wings)) }
		};
	}

	/** Takes a model that has been loaded: `orbiters-1k`, `orbiters-2k` or `aircraft-1k`. */
	add(id: HeightPackage, model: Model): void {
		const at = (thing: string, matrix = new Matrix4()): Copy => ({ thing, matrix });
		const make = (copies: readonly Copy[], size: number, limits: readonly [number, number]) =>
			new Machine(this.#near, model, copies, this.#light, this.#depth, size, limits, this.#finest);
		if (id === 'aircraft') {
			const fans = aircraft.engines.fans.map(({ at: p, axis }) =>
				at(
					'fan',
					new Matrix4()
						.makeRotationFromQuaternion(
							new Quaternion().setFromUnitVectors(X, _a.set(axis[0]!, axis[1]!, axis[2]!).normalize())
						)
						.setPosition(p[0]!, p[1]!, p[2]!)
				)
			);
			this.#machines.aircraft ??= make(
				[...AIRCRAFT_PARTS.map((n) => at(n)), ...fans],
				aircraft.span,
				[0.03, 0.2]
			);
			return;
		}
		const toSun = (id: 'station' | 'gps') =>
			_b.copy(this.#sun).applyQuaternion(new Quaternion().copy(this.places[id].quat).invert());
		const wing = toSun('station');
		const a = new Matrix4().makeRotationZ(Math.atan2(wing.y, wing.x));
		const { station, gps } = layout;
		const wings = station.wings.z.flatMap((z) =>
			[0, Math.PI].map((over) =>
				at('station-wing', a.clone().multiply(new Matrix4().makeRotationX(over).setPosition(0, 0, z)))
			)
		);
		this.#machines.station ??= make(
			[at('station-body'), at('station-starboard', a), at('station-port', a), ...wings],
			station.size[2]!,
			[0.2, 0.7]
		);
		const cell = toSun('gps');
		const b = new Matrix4().makeRotationZ(Math.atan2(-cell.x, cell.y));
		this.#machines.gps ??= make(
			[
				at('gps-body'),
				...gps.pivots.map(([x, y, z], i) =>
					at(
						'gps-wing',
						b
							.clone()
							.multiply(new Matrix4().makeRotationY(i * Math.PI))
							.setPosition(x!, y!, z!)
					)
				)
			],
			gps.size[2]!,
			[0.03, 0.12]
		);
	}

	/** @param clock seconds after the epoch, the clock of the whole part */
	update(view: View, state: Heights, clock: number, light: Daylight): void {
		const { line: lineOn, reach, station, low, medium, ring, fixed } = state;
		const any = Math.max(lineOn, station, low, medium, ring, fixed) > 0.002;
		const { light: bright, strength } = inkAt(light.night);
		const u = this.#shared;
		u.uInk.value.copy(bright ? LIGHT_INK : INK);
		u.uViewport.value.set(view.width * view.dpr, view.height * view.dpr);
		u.uCam.value.copy(view.position).divideScalar(EARTH_RADIUS);
		u.uScale.value = view.farUnit / EARTH_RADIUS;
		u.uDpr.value = view.dpr;

		this.#strokes.begin();
		this.#dots.begin();
		for (const a of Object.values(this.#anchors)) a.seen = false;
		if (any) {
			this.#drawLine(view, lineOn * strength, 10 ** reach);
			this.#drawOrbits(view, state, clock - this.start, strength);
		}
		this.#strokes.end();
		this.#dots.end();
		for (let i = any ? COURSES.length + 3 : 0; i < CIRCLES; i++) this.#hide(i);
		this.#circles.mesh.visible = any;
		if (any) this.#circles.end();
		this.#drawMachines(view, lineOn > 0.01, light);
	}

	#hide(i: number): void {
		this.#circles.set(i, _a.setScalar(0), _a, _a, 0, 0, 0);
	}

	/** A point relative to the camera, in units of the far layer. */
	#far(view: View, world: Vector3, out: Vector3): Vector3 {
		return out.copy(world).sub(view.position).divideScalar(view.farUnit);
	}

	#drawLine(view: View, tone: number, reach: number): void {
		if (tone < 0.004) return;
		const [width, strong] = LOOK.line;
		const top = Math.min(reach, MOON_SURFACE);
		// In pieces, each no more than some twenty times as far away at one end as at the other: from a
		// camera beside the line a single one would run from thirty metres to the Moon.
		const nearest = Math.min(top, Math.max(0, view.position.dot(onLine(1, _d).normalize()) - EARTH_RADIUS));
		const first = onLine(nearest, _c).distanceTo(view.position);
		for (const end of [0, top]) {
			const sign = Math.sign(end - nearest);
			let from = nearest;
			for (let away = first * 20; from !== end; away *= 20) {
				const to = away < Math.abs(end - nearest) ? nearest + sign * away : end;
				this.#strokes.add(
					this.#far(view, onLine(from, _c), _a),
					this.#far(view, onLine(to, _c), _b),
					width,
					strong * tone
				);
				from = to;
			}
		}
		// Marks across the line, of the same size on screen wherever they are.
		const up = onLine(1, _d).normalize();
		const low = view.project(onLine(0, _c), new Vector3());
		for (const id of STOP_IDS) {
			const height = STOPS[id];
			const shown = smoothstep(height * 0.82, height * 0.999, reach);
			if (shown <= 0) continue;
			const p = onLine(height, _c);
			const across = new Vector3().copy(view.position).sub(p);
			const depth = across.dot(view.back);
			if (depth <= 0) continue;
			const side = across.cross(up).normalize();
			const screen = view.project(p, new Vector3());
			// Close to the ground on screen the lower ones would lie on each other.
			const gap = low.z > 0 ? Math.hypot(screen.x - low.x, screen.y - low.y) : 1e3;
			const free = id === 'broadband' ? smoothstep(1, 4, gap) : smoothstep(4, 9, gap);
			const half = 6 * view.metresPerPixel(depth);
			const a = this.#far(view, p.clone().addScaledVector(side, -half), new Vector3());
			const b = this.#far(view, p.clone().addScaledVector(side, half), new Vector3());
			this.#strokes.add(a, b, LOOK.tick[0], LOOK.tick[1] * tone * shown * free);
		}
	}

	#drawOrbits(view: View, state: Heights, t: number, strength: number): void {
		const centre = this.#far(view, _c.set(0, 0, 0), new Vector3());
		const turn = EARTH_SPIN * t;
		const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
		/** From the axes of the stars, in which the plane of an orbit keeps still, into those of the Earth. */
		const placed = (v: Vector3, scale: number, out: Vector3) =>
			out.set(v.x * cos - v.z * sin, v.y, v.z * cos + v.x * sin).multiplyScalar(scale / view.farUnit);
		const p = new Vector3();
		const q = new Vector3();
		const at = new Vector3();
		const rel = new Vector3();
		COURSES.forEach(({ kind, orbit, ahead }, i) => {
			const on = state[kind] * strength;
			// From close by, a circle of straight pieces would pass beside the machine that flies on it.
			const far = smoothstep(0.02, 0.2, view.dist / orbit.radius);
			const [width, tone] = LOOK[kind];
			this.#circles.set(
				i,
				centre,
				placed(orbit.p, orbit.radius, p),
				placed(orbit.q, orbit.radius, q),
				width,
				tone * on * far,
				0.62
			);
			// In `heights` the orbits are there for their height; their satellites come when they move.
			const dots = on * (1 - state.line);
			if (dots < 0.004) return;
			ahead.forEach((angle, k) => {
				positionAt({ ...orbit, phase: orbit.phase + angle * DEG }, t, at);
				const chosen = kind === 'ring' && k === 0;
				const mark = chosen ? saturate(state.fixed * 2) : 0;
				this.#dots.add(this.#far(view, at, rel), DOT[kind] + 0.8 * mark, dots, 9 * mark * (2 - mark));
				const anchor = chosen
					? this.#anchors.fixed
					: k === 0 && kind === 'medium'
						? this.#anchors.medium
						: null;
				if (!anchor || anchor.seen) return;
				anchor.at.copy(at);
				anchor.seen = !view.behindEarth(at);
			});
			// A satellite close to the Earth would carry its name across it: the name stands above the orbit.
			const { low: top } = this.#anchors;
			if (kind !== 'low' || top.seen) return;
			const high = Math.atan2(q.dot(view.up), p.dot(view.up));
			top.at
				.copy(p)
				.multiplyScalar(Math.cos(high))
				.addScaledVector(q, Math.sin(high))
				.multiplyScalar(view.farUnit);
			top.seen = !view.behindEarth(top.at);
		});

		// The line from the satellite that stands still down to the place below it.
		const down = saturate(state.fixed * 2 - 1);
		const ground = this.#anchors.ground.at;
		const i = COURSES.length;
		if (down > 0.002 && this.#anchors.fixed.at.lengthSq() > 0) {
			const from = this.#far(view, this.#anchors.fixed.at, new Vector3());
			const to = this.#far(view, _c.copy(this.#anchors.fixed.at).lerp(ground, down), new Vector3());
			this.#strokes.add(from, to, 1.2, 0.95 * strength);
			this.#anchors.ground.seen = down > 0.9 && !view.behindEarth(_c.copy(ground).multiplyScalar(1.001));
			const radius = lerp(0.01, 0.034, down) * smoothstep(0.85, 1, down) * GEO_RADIUS * 0.6;
			const frame = surfaceFrame(STANDS_OVER.lat, STANDS_OVER.lon, EARTH_RADIUS);
			const middle = this.#far(view, _c.copy(ground).multiplyScalar(1.003), new Vector3());
			this.#circles.set(
				i,
				middle,
				frame.east.multiplyScalar(radius / view.farUnit),
				frame.north.multiplyScalar(radius / view.farUnit),
				1.2,
				0.95 * strength * smoothstep(0.85, 1, down),
				0
			);
		} else this.#hide(i);

		// How thin the layer of the low orbits is: the outline of a sphere at that height.
		const eye = view.position.length();
		[STOPS.broadband, STOPS.oneweb].forEach((height, k) => {
			const r = EARTH_RADIUS + height;
			const pixels = height / view.metresPerPixel(eye);
			const on =
				state.line * state.low * strength * smoothstep(0.35, 1, pixels) * (1 - smoothstep(40, 90, pixels));
			if (on < 0.004 || eye < r * 1.5) return this.#hide(i + 1 + k);
			const toward = _a.copy(view.position).divideScalar(eye);
			const radius = (r * Math.sqrt(1 - (r / eye) ** 2)) / view.farUnit;
			const x = p.crossVectors(view.up, toward).normalize();
			const y = q.crossVectors(toward, x).multiplyScalar(radius);
			x.multiplyScalar(radius);
			const middle = this.#far(view, _c.copy(toward).multiplyScalar((r * r) / eye), rel);
			this.#circles.set(i + 1 + k, middle, x, y, LOOK.skin[0], LOOK.skin[1] * on * (k ? 0.6 : 1), 0);
		});
	}

	#drawMachines(view: View, there: boolean, light: Daylight): void {
		lightUp(this.#light, view, view.position, light);
		for (const id of ['aircraft', 'station', 'gps'] as const) {
			const { origin, quat } = this.places[id];
			this.#machines[id]?.update(view, origin, quat, there);
		}
	}

	/** Triangles of the machines that are drawn. */
	get triangles(): number {
		return Object.values(this.#machines).reduce((n, m) => n + m.triangles, 0);
	}

	/**
	 * Where a thing is whose name moves: `low`, the highest point of a low orbit in the picture; `medium`,
	 * a satellite; `fixed`, the geostationary one; `ground`, the place below it. False while the Earth is
	 * in front of it.
	 */
	anchor(part: string, out: Vector3): boolean {
		const a = this.#anchors[part as Anchor];
		if (!a) return false;
		out.copy(a.at);
		return a.seen;
	}

	dispose(): void {
		for (const m of Object.values(this.#machines)) m.dispose();
		this.#strokes.dispose();
		this.#circles.dispose();
		this.#dots.dispose();
		this.#depth.dispose();
	}
}
const _q = new Quaternion();
