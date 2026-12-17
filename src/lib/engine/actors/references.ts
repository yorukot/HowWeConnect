import { type Color, Group, type Material, Mesh, Quaternion, type Scene, Vector3 } from 'three';
import { BUILDING, CRUISE_ALTITUDE, ISS_ALTITUDE, PERSON, TAIPEI_101 } from '../../physics/facts';
import { BLOCK_BEARING, SITE, beside } from '../../world/layout';
import { DEG, lookFrom, smoothstep } from '../../world/math';
import type { Model } from '../models';
import { Contact } from '../studio';
import type { View } from '../view';
import { Silhouette } from './silhouette';

export type ReferenceId = 'person' | 'building' | 'tower' | 'airliner' | 'station';

interface Spec {
	id: ReferenceId;
	/** Metres to the right of the stack, behind it, and above the ground. */
	right: number;
	away: number;
	up: number;
	/** Compass heading of the model's own front. */
	heading: number;
	/** Nose-up angle of the model, in degrees, to show its recognisable side. */
	tilt?: number;
	tint?: string;
	/** Characteristic size in metres. */
	size: number;
	/** Flying objects are held at a visible width; their altitude stays true. */
	minPx: number;
	footprint?: [number, number, number];
}

export const REFERENCES: readonly Spec[] = [
	{
		id: 'person',
		right: 0.78,
		away: 0.1,
		up: 0,
		heading: BLOCK_BEARING,
		size: PERSON,
		minPx: 0,
		footprint: [0.13, 0.03, 0.12]
	},
	{
		id: 'building',
		right: 12.6,
		away: 5,
		up: 0,
		heading: BLOCK_BEARING + 28,
		size: BUILDING,
		minPx: 0,
		footprint: [9, 6.5, 4]
	},
	{
		id: 'tower',
		right: 215,
		away: 60,
		up: 0,
		heading: BLOCK_BEARING + 24,
		size: TAIPEI_101,
		minPx: 0,
		footprint: [32, 32, 40]
	},
	{
		id: 'airliner',
		right: 3600,
		away: 0,
		up: CRUISE_ALTITUDE,
		heading: BLOCK_BEARING + 64,
		tilt: 8,
		tint: '#7f8c96',
		size: 37.57,
		minPx: 104
	},
	{
		id: 'station',
		right: 118_000,
		away: 0,
		up: ISS_ALTITUDE,
		heading: BLOCK_BEARING - 14,
		tilt: 52,
		size: 109,
		minPx: 96
	}
];

function tinted(material: Material, tint: string): Material {
	const copy = material.clone();
	if ('color' in copy) (copy.color as Color).set(tint);
	return copy;
}

/** Things of familiar size, standing beside the stack where their size can be compared. */
export class References {
	readonly #tinted: Material[] = [];
	/** The person is only a measure: a flat outline, always in front of plain paper. */
	readonly #person = new Silhouette();
	readonly #items: { spec: Spec; group: Group; contact: Contact | null; at: Vector3; quat: Quaternion }[] =
		[];

	constructor(scene: Scene, model: Model) {
		for (const spec of REFERENCES) {
			const group = new Group();
			if (spec.id === 'person') group.add(new Mesh(this.#person.geometry, this.#person.material));
			else
				for (const part of model.get(spec.id) ?? []) {
					// A white aircraft would vanish against the paper; it is drawn in grey instead.
					const material = spec.tint ? tinted(part.material, spec.tint) : part.material;
					if (spec.tint) this.#tinted.push(material);
					const mesh = new Mesh(part.geometry, material);
					mesh.castShadow = mesh.receiveShadow = true;
					group.add(mesh);
				}
			group.visible = false;
			scene.add(group);
			this.#items.push({
				spec,
				group,
				contact: spec.footprint ? new Contact(scene) : null,
				at: beside(BLOCK_BEARING, spec.right, spec.away, spec.up),
				quat: lookFrom(SITE, spec.heading, 0).multiply(
					new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), (spec.tilt ?? 0) * DEG)
				)
			});
		}
	}

	/** @param alone show only the person, beside the blocks of drives */
	update(view: View, presence: number, alone: boolean): void {
		const perPixel = view.metresPerPixel();
		// The person has gone before the camera passes by.
		const there = smoothstep(0.75, 1, presence);
		this.#person.show(there);
		for (const { spec, group, contact, at, quat } of this.#items) {
			const distance = at.distanceTo(view.position);
			const px = spec.size / view.metresPerPixel(distance);
			let scale = 1;
			let visible = presence > 0.01 && !(alone && spec.id !== 'person') && distance < view.dist * 400;
			if (!spec.minPx) visible &&= px > 1.6;
			if (spec.id === 'person') visible &&= there > 0.01;
			if (spec.minPx) {
				// A symbol at the right altitude while that altitude is worth reading.
				const reach = spec.up / perPixel;
				const window = smoothstep(90, 190, reach) * (1 - smoothstep(2600, 5200, reach)) * presence;
				const wanted = (view.width < 700 ? 0.72 : 1) * spec.minPx * window;
				scale = Math.max(px > 4 ? 1 : 0, wanted / px);
				visible &&= window > 0.02 && distance < view.dist * 4;
			}
			group.visible = visible;
			if (contact) contact.mesh.visible = visible && px > 8;
			if (!visible) continue;
			view.place(group, at, quat, view.nearUnit, scale);
			if (contact && spec.footprint) {
				view.place(contact.mesh, at, quat, view.nearUnit);
				contact.set(...spec.footprint, spec.id === 'person' ? 0.22 * there : 0.3);
			}
		}
	}

	dispose(): void {
		for (const { group, contact } of this.#items) {
			group.removeFromParent();
			contact?.dispose();
		}
		for (const material of this.#tinted) material.dispose();
		this.#person.dispose();
	}
}
