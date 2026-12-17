/**
 * The people of the world on the globe, one point for every million.
 *
 * First all points are alike. Then those who are offline open into rings, pale inside like the unpainted
 * figures of "Who is using it?", and those who are online shrink and step back. So the two differ in
 * form and size and not only in tone. No blue, which belongs to signals, and no colour of alarm.
 *
 * One draw call. Nothing but uniforms changes after `set`.
 */
import { BufferAttribute, BufferGeometry, Color, Points, type Scene, ShaderMaterial, Vector3 } from 'three';
import { EARTH_RADIUS } from '../../physics/facts';
import type { PeopleMap } from '../../space/people';
import type { People as State } from '../../space/state';
import { ORIGIN } from '../../world/layout';
import { saturate } from '../../world/math';
import { color } from '../palette';
import { type Daylight, NIGHT, OWN } from '../shaders/space';
import type { View } from '../view';

const [INK, PAPER] = [color('ink'), color('paper')];
const [LIGHT, DARK] = [new Color(NIGHT.ink), new Color(NIGHT.space)];

/** Diameters in CSS pixels where the globe has a radius of `globe` pixels, and how far they may change. */
const SIZE = {
	globe: 350,
	all: 2,
	online: 1.5,
	offline: 4.3,
	least: 0.62,
	leastRing: 0.5,
	most: 2.4
} as const;
/** How dark a point is: while all are alike, and those online once the others stand out. */
const TONE = { all: 0.74, online: 0.38 } as const;
/** Between which values of `night` the points turn from dark to light, and how long one takes. */
const DUSK = { from: 0.42, spread: 0.3, turn: 0.06 } as const;

export class People {
	readonly #points: Points<BufferGeometry, ShaderMaterial>;
	#count = 0;

	constructor(readonly scene: Scene) {
		this.#points = new Points(
			new BufferGeometry(),
			new ShaderMaterial({
				transparent: true,
				depthTest: false,
				depthWrite: false,
				uniforms: {
					uCam: { value: new Vector3() },
					uInk: { value: INK },
					uPaper: { value: PAPER },
					uLight: { value: LIGHT },
					uDark: { value: DARK },
					uNight: { value: 0 },
					uPresence: { value: 0 },
					uDivided: { value: 0 },
					uScale: { value: 1 },
					uRing: { value: 1 },
					uDpr: { value: 1 }
				},
				vertexShader: VERTEX,
				fragmentShader: FRAGMENT
			})
		);
		// Over the map and the cables, under the satellites.
		this.#points.renderOrder = 3.5;
		this.#points.frustumCulled = false;
		this.#points.visible = false;
		scene.add(this.#points);
	}

	get count(): number {
		return this.#count;
	}

	/** Takes over the points, once, after loading. */
	set(map: PeopleMap): void {
		const geometry = new BufferGeometry();
		geometry.setAttribute('aPoint', new BufferAttribute(map.points, 4));
		geometry.setDrawRange(0, map.count);
		this.#points.geometry.dispose();
		this.#points.geometry = geometry;
		this.#count = map.count;
	}

	update(view: View, people: State, light: Daylight): void {
		const presence = saturate(people.presence);
		this.#points.visible = this.#count > 0 && presence > 0.002;
		if (!this.#points.visible) return;
		const u = this.#points.material.uniforms;
		u.uCam!.value.copy(view.position).divideScalar(EARTH_RADIUS);
		u.uNight!.value = light.night;
		u.uPresence!.value = presence;
		u.uDivided!.value = saturate(people.divided);
		// On a large globe all grow slowly. On a small one the rings keep their part of it, or they would
		// close over India; the small points shrink less, or they could not be seen.
		const globe = EARTH_RADIUS / view.metresPerPixel(view.position.length()) / SIZE.globe;
		const large = Math.min(globe ** 0.45, SIZE.most);
		u.uScale!.value = globe < 1 ? Math.max(globe ** 0.75, SIZE.least) : large;
		u.uRing!.value = globe < 1 ? Math.max(globe, SIZE.leastRing) : large;
		u.uDpr!.value = view.dpr;
		view.place(this.#points, ORIGIN, null, view.farUnit, EARTH_RADIUS);
	}

	dispose(): void {
		this.#points.removeFromParent();
		this.#points.geometry.dispose();
		this.#points.material.dispose();
	}
}

const f = (x: number) => x.toFixed(4);

const VERTEX = /* glsl */ `
attribute vec4 aPoint;
uniform vec3 uCam;
uniform float uPresence, uDivided, uScale, uRing, uDpr, uNight;
varying vec4 vForm;
varying float vLight;
${OWN}
void main() {
	gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
	gl_PointSize = 1.0;
	vForm = vec4(0.0);
	vLight = 0.0;
	vec3 p = aPoint.xyz;
	// On the far side of the globe; near its edge the points would run together, so they fade.
	float facing = dot(p, normalize(uCam - p));
	// Not all at the same moment, but each slowly: the land darkens, nothing flashes.
	float late = own(gl_VertexID) * 0.45;
	float there = smoothstep(late, late + 0.55, uPresence) * smoothstep(0.02, 0.2, facing);
	if (there < 0.004) return;

	float offline = aPoint.w;
	float turned = smoothstep(late * 0.6, late * 0.6 + 0.73, uDivided);
	float size = mix(${f(SIZE.all)} * uScale, mix(${f(SIZE.online)} * uScale, ${f(SIZE.offline)} * uRing, offline), turned);
	float wide = size * uDpr;
	float radius = 0.5 * max(wide, 1.3);
	// A point smaller than that is drawn lighter, and so is a ring too small to be seen as one. Else a
	// screen with few pixels would turn India into one patch.
	float thin = min(1.0, wide * wide / 1.69) * mix(1.0, smoothstep(0.6, 3.4, wide), offline * turned);
	// The ring keeps a line of about one pixel; before it opens, the point is full.
	float line = mix(radius, clamp(0.27 * radius, 0.55, 1.05 * uDpr), offline * smoothstep(0.15, 1.0, turned));
	// No tone can be seen on every grey between paper and night. So each point turns light at a moment of
	// its own, and at any time enough of them stand out.
	float dusk = ${f(DUSK.from)} + ${f(DUSK.spread)} * own(gl_VertexID + 9001);
	vLight = smoothstep(dusk, dusk + ${f(DUSK.turn)}, uNight);
	vForm = vec4(radius, line, there * thin * mix(${f(TONE.all)}, mix(${f(TONE.online)}, 1.0, offline), turned), offline * turned * there);
	gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
	gl_PointSize = 2.0 * radius + 2.0;
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 uInk, uPaper, uLight, uDark;
varying vec4 vForm;
varying float vLight;
void main() {
	float radius = vForm.x;
	float d = length(gl_PointCoord - 0.5) * (2.0 * radius + 2.0);
	float disc = clamp(radius + 0.5 - d, 0.0, 1.0);
	float hole = clamp(radius - vForm.y + 0.5 - d, 0.0, 1.0);
	float ink = (disc - hole) * vForm.z;
	// Paper inside the ring looks empty; in the dark a black spot would look like a thing of its own.
	float inside = hole * mix(0.92, 0.45, vLight) * vForm.w;
	float a = ink + inside;
	if (a < 0.004) discard;
	gl_FragColor = vec4((mix(uInk, uLight, vLight) * ink + mix(uPaper, uDark, vLight) * inside) / a, a);
	#include <colorspace_fragment>
}`;
