/**
 * Draws the part `downloads` of Part 08 (`src/lib/divide/downloads.ts`): five plates of a hundred
 * drives, one for each country of the experiment, that fill with the file at the speed of their
 * country, and a thin line from each country to its plate.
 *
 * Every drive is one instance of a box; a plate fills from its front row to its back row, each row
 * from left to right, and the drive being filled fills from its left end. One draw call for all
 * drives and one for the lines. Nothing is fetched: the speeds come with the code.
 */
import {
	BoxGeometry,
	BufferAttribute,
	BufferGeometry,
	Color,
	DynamicDrawUsage,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	LineBasicMaterial,
	LineSegments,
	Mesh,
	ShaderMaterial,
	Vector3
} from 'three';
import type { Divide } from '../../divide/state';
import {
	COLUMNS,
	groundOf,
	pathPoint,
	plateAt,
	plateHome,
	plateSize,
	PITCH,
	PLATE,
	RACE_AXES,
	RACERS,
	received,
	TILT,
	UNITS
} from '../../divide/downloads';
import { EARTH_RADIUS } from '../../physics/facts';
import { UNIT } from '../../stats/field';
import { ORIGIN } from '../../world/layout';
import { DEG, saturate } from '../../world/math';
import { color } from '../palette';
import { type Daylight, dusk, NIGHT } from '../shaders/space';
import type { View } from '../view';
import type { DivideActor, DivideKit } from './divide-kit';

const PLATES = RACERS.length;
/** Segments of each line from a country to its plate. */
const SEGMENTS = 48;

/** Colours on paper and in the dark: the empty drive, its edges, the drive that holds data. */
const TONES = {
	empty: [new Color('#dcdcd5'), new Color('#39414a')],
	edge: [new Color('#8d918b'), new Color('#7d8a94')],
	full: [color('data'), new Color(NIGHT.data)],
	line: [color('ink'), new Color(NIGHT.ink)]
} as const;

export function create(kit: DivideKit): DivideActor {
	// ── Drives ──
	const box = new BoxGeometry(1, 1, 1);
	const geometry = new InstancedBufferGeometry();
	geometry.index = box.index;
	geometry.setAttribute('position', box.getAttribute('position'));
	geometry.setAttribute('normal', box.getAttribute('normal'));
	const cells = new Float32Array(PLATES * UNITS * 2);
	for (let p = 0; p < PLATES; p++)
		for (let c = 0; c < UNITS; c++) cells.set([p, c], (p * UNITS + c) * 2);
	geometry.setAttribute('aCell', new InstancedBufferAttribute(cells, 2));
	geometry.instanceCount = PLATES * UNITS;
	const vectors = () => Array.from({ length: PLATES }, () => new Vector3());
	const uniforms = {
		uCentre: { value: vectors() },
		uScale: { value: new Array<number>(PLATES).fill(1) },
		uFill: { value: new Array<number>(PLATES).fill(0) },
		uRight: { value: new Vector3() },
		uNormal: { value: new Vector3() },
		uFront: { value: new Vector3() },
		uMetre: { value: 1 },
		uPresence: { value: 0 },
		uEmpty: { value: new Color() },
		uEdge: { value: new Color() },
		uFull: { value: new Color() }
	};
	const material = new ShaderMaterial({
		uniforms,
		transparent: true,
		depthTest: true,
		depthWrite: true,
		vertexShader: VERTEX,
		fragmentShader: FRAGMENT
	});
	const drives = new Mesh(geometry, material);
	drives.frustumCulled = false;
	drives.renderOrder = 3;
	drives.visible = false;
	kit.far.add(drives);

	// ── Lines ──
	const points = new Float32Array(PLATES * SEGMENTS * 2 * 3);
	const lineGeometry = new BufferGeometry();
	const position = new BufferAttribute(points, 3).setUsage(DynamicDrawUsage);
	lineGeometry.setAttribute('position', position);
	const lineMaterial = new LineBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false });
	const lines = new LineSegments(lineGeometry, lineMaterial);
	lines.frustumCulled = false;
	lines.renderOrder = 2.6;
	lines.visible = false;
	kit.far.add(lines);

	const ground = new Vector3();
	const home = new Vector3();
	const a = new Vector3();
	const b = new Vector3();
	let drawn = '';

	/** The lines as far as the plates have risen. */
	function trace(tall: number, rise: number): void {
		const key = `${tall.toFixed(4)} ${rise.toFixed(4)}`;
		if (key === drawn) return;
		drawn = key;
		for (let i = 0; i < PLATES; i++) {
			groundOf(i, ground).multiplyScalar(1.003);
			plateHome(i, tall, home);
			// The line ends at the front edge of the plate, below its middle.
			const { at, scale } = plateAt(i, tall, rise, new Vector3());
			const reach = Math.min(1, Math.max(0, rise));
			for (let s = 0; s < SEGMENTS; s++) {
				pathPoint(ground, home, (s / SEGMENTS) * reach, a);
				pathPoint(ground, home, ((s + 1) / SEGMENTS) * reach, b);
				if (s === SEGMENTS - 1) b.copy(at).addScaledVector(uniforms.uNormal.value, -0.02 * scale);
				points.set([a.x, a.y, a.z, b.x, b.y, b.z], (i * SEGMENTS + s) * 6);
			}
		}
		position.needsUpdate = true;
	}

	return {
		update(view: View, divide: Divide, light: Daylight | undefined) {
			const state = divide.downloads;
			const presence = saturate(state.presence);
			const shown = presence > 0.002;
			drives.visible = shown;
			lines.visible = shown && state.lines > 0.002;
			if (!shown) return;
			const night = saturate(light?.night ?? 0);
			const tall = saturate(state.tall);
			const size = plateSize(tall);
			// The axes of the plates: to the right, out of their face, and towards the viewer along it.
			const { right, up, back } = RACE_AXES;
			const lean = (90 - TILT) * DEG;
			uniforms.uRight.value.copy(right);
			uniforms.uNormal.value.copy(back).multiplyScalar(Math.sin(lean)).addScaledVector(up, Math.cos(lean));
			uniforms.uFront.value.crossVectors(uniforms.uRight.value, uniforms.uNormal.value).normalize();
			uniforms.uMetre.value = size / PLATE.width;
			for (let i = 0; i < PLATES; i++) {
				const { at, scale } = plateAt(i, tall, state.rise, uniforms.uCentre.value[i]!);
				uniforms.uCentre.value[i] = at;
				uniforms.uScale.value[i] = scale;
				uniforms.uFill.value[i] = received(RACERS[i]!, state.clock) * UNITS;
			}
			uniforms.uPresence.value = presence;
			dusk(TONES.empty[0], TONES.empty[1], night, uniforms.uEmpty.value);
			dusk(TONES.edge[0], TONES.edge[1], night, uniforms.uEdge.value);
			dusk(TONES.full[0], TONES.full[1], night, uniforms.uFull.value);
			view.place(drives, ORIGIN, null, view.farUnit, EARTH_RADIUS);
			if (lines.visible) {
				trace(tall, state.rise);
				dusk(TONES.line[0], TONES.line[1], night, lineMaterial.color);
				lineMaterial.opacity = 0.55 * presence * saturate(state.lines);
				view.place(lines, ORIGIN, null, view.farUnit, EARTH_RADIUS);
			}
		},
		dispose() {
			drives.removeFromParent();
			lines.removeFromParent();
			box.dispose();
			geometry.dispose();
			material.dispose();
			lineGeometry.dispose();
			lineMaterial.dispose();
		}
	};
}

const f = (x: number) => x.toFixed(5);

const VERTEX = /* glsl */ `
attribute vec2 aCell;
uniform vec3 uCentre[${PLATES}];
uniform float uScale[${PLATES}];
uniform float uFill[${PLATES}];
uniform vec3 uRight, uNormal, uFront;
uniform float uMetre;
varying vec3 vLocal;
varying vec3 vNormal;
varying float vFill;
void main() {
	int plate = int(aCell.x + 0.5);
	float cell = aCell.y;
	float row = floor(cell / ${COLUMNS}.0);
	float column = cell - row * ${COLUMNS}.0;
	// Metres of the plate before scaling: x to the right, z towards the front, the first row in front.
	vec3 size = vec3(${f(UNIT.width)}, ${f(UNIT.height)}, ${f(UNIT.depth)});
	vec2 middle = vec2(
		(column - ${f((COLUMNS - 1) / 2)}) * ${f(PITCH.x)},
		(${f((UNITS / COLUMNS - 1) / 2)} - row) * ${f(PITCH.z)});
	vec3 local = position * size;
	vLocal = position + 0.5;
	vNormal = normal;
	// Drives already full, the one being filled with its share, and the empty ones.
	vFill = clamp(uFill[plate] - cell, 0.0, 1.0);
	float scale = uMetre * uScale[plate];
	vec3 p = uCentre[plate]
		+ uRight * (middle.x + local.x) * scale
		+ uNormal * (local.y + ${f(UNIT.height / 2)}) * scale
		+ uFront * (middle.y + local.z) * scale;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 uEmpty, uEdge, uFull;
uniform float uPresence;
varying vec3 vLocal;
varying vec3 vNormal;
varying float vFill;
void main() {
	// Full up to the share of this drive, along its width.
	float full = step(vLocal.x, vFill) * step(0.0005, vFill);
	vec3 c = mix(uEmpty, uFull, full);
	// The top in full light, the front a little darker, the sides darker still.
	float shade = vNormal.y > 0.5 ? 1.0 : vNormal.z > 0.5 ? 0.8 : 0.68;
	c *= shade;
	// A fine edge around every face, about a pixel wide.
	vec3 w = fwidth(vLocal);
	vec3 e = smoothstep(vec3(0.0), w * 1.2, vLocal) * smoothstep(vec3(0.0), w * 1.2, 1.0 - vLocal);
	float inner = vNormal.y > 0.5 ? e.x * e.z : vNormal.z > 0.5 ? e.x * e.y : e.y * e.z;
	c = mix(full > 0.5 ? uFull * 0.72 : uEdge, c, inner);
	gl_FragColor = vec4(c, uPresence);
	#include <colorspace_fragment>
}`;
