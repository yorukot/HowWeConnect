import { Vector3 } from 'three';
import {
	BUILDING,
	CRUISE_ALTITUDE,
	EARTH_RADIUS,
	ISS_ALTITUDE,
	HDD,
	HDD_STACK,
	LOW_ORBIT_LIMIT,
	MOON_RADIUS,
	PERSON,
	TAIPEI_101
} from '../physics/facts';
import { BLOCK_BEARING, MOON_POSITION, ORIGIN, beside } from '../world/layout';
import { smoothstep } from '../world/math';
import { standsTall, type World } from '../world/state';
import { REFERENCES } from './actors/references';
import type { View } from './view';

export type NoteId =
	'person' | 'building' | 'tower' | 'airliner' | 'station' | 'orbit' | 'zettabyte' | 'earth' | 'moon';

export interface Note {
	id: NoteId;
	x: number;
	y: number;
	opacity: number;
	/** Size of the labelled thing on screen, for keeping the text clear of it. */
	radius: number;
	/** Beside the subject, or above it where there is no room at the side. */
	placement: 'side' | 'above';
	/** Set to the left of the subject, when the right is taken. */
	left: boolean;
}

const spot = (id: string) => REFERENCES.find((r) => r.id === id)!;
const place = (id: string, height: number, dx = 0) => {
	const r = spot(id);
	return beside(BLOCK_BEARING, r.right + dx, r.away, r.up + height);
};

interface Anchor {
	id: NoteId;
	at: Vector3;
	/** Size in metres whose size on screen decides whether the label is worth showing. */
	size: number;
	/** Pixel sizes between which it is shown. */
	from: number;
	to: number;
	radius: number;
	group: 'site' | 'space' | 'stack';
	/** Top of the subject, for labels set above it. */
	top?: Vector3;
}

const ANCHORS: Anchor[] = [
	{
		id: 'person',
		at: place('person', PERSON * 0.93, 0.28),
		size: PERSON,
		from: 150,
		to: 1500,
		radius: 0,
		group: 'site',
		top: place('person', PERSON)
	},
	{
		id: 'building',
		at: place('building', BUILDING * 0.7, 11),
		size: BUILDING,
		from: 120,
		to: 1500,
		radius: 0,
		group: 'site',
		top: place('building', BUILDING + 1)
	},
	{
		id: 'tower',
		at: place('tower', TAIPEI_101 * 0.95, 34),
		size: TAIPEI_101,
		from: 120,
		to: 1500,
		radius: 0,
		group: 'site',
		top: place('tower', TAIPEI_101)
	},
	{
		id: 'airliner',
		at: place('airliner', 0),
		size: CRUISE_ALTITUDE,
		from: 190,
		to: 2200,
		radius: 34,
		group: 'site'
	},
	{
		id: 'station',
		at: place('station', 0),
		size: ISS_ALTITUDE,
		from: 190,
		to: 2200,
		radius: 36,
		group: 'site'
	},
	{
		id: 'orbit',
		at: beside(BLOCK_BEARING, 0, 0, LOW_ORBIT_LIMIT),
		size: LOW_ORBIT_LIMIT,
		// Still there at the end, when the stack is ten times as high, on a phone as well.
		from: 20,
		to: 1800,
		radius: 10,
		group: 'site'
	},
	{
		id: 'zettabyte',
		at: beside(BLOCK_BEARING, 0, 0, HDD_STACK),
		size: HDD_STACK,
		from: 16,
		to: 6000,
		radius: 8,
		group: 'stack'
	},
	{ id: 'earth', at: ORIGIN, size: 2 * EARTH_RADIUS, from: 5, to: 110, radius: 0, group: 'space' },
	{ id: 'moon', at: MOON_POSITION, size: 2 * MOON_RADIUS, from: 1.4, to: 260, radius: 0, group: 'space' }
];

const _p = new Vector3();

/** Top of the space a label needs, and the height of the buttons above, which it stays clear of. */
const LIFT = 46;
const HEADER = 44;
/** Width of the name of the building and its line; without that much room it would lie on the walls. */
const NAME = 160;

/** Positions and strengths of the labels that belong to the current picture. */
export function annotate(view: View, world: World, narrow: boolean, out: Note[]): Note[] {
	const perPixel = view.metresPerPixel();
	for (let i = 0; i < ANCHORS.length; i++) {
		const a = ANCHORS[i]!;
		const note = (out[i] ??= { id: a.id, x: 0, y: 0, opacity: 0, radius: 0, placement: 'side', left: false });
		const metres = a.group !== 'space' ? perPixel : view.metresPerPixel(a.at.distanceTo(view.position));
		const px = a.size / metres;
		let opacity = smoothstep(a.from, a.from * 1.5, px) * (1 - smoothstep(a.to * 0.7, a.to, px));
		const stack = 10 ** world.drives * HDD.height;
		// A stack that reaches far into space passes where the name of the Earth would stand.
		const tall = standsTall(world);
		const beside = narrow || tall;
		if (a.group === 'site') {
			opacity *= world.drivesOpacity * world.references;
			if (world.blocks > 0.001 || a.at.distanceTo(view.position) > view.dist * 4) opacity = 0;
			// A label appears once the stack has come within reach of what it names.
			const level = a.id === 'person' ? PERSON : a.size;
			opacity *= smoothstep(level * 0.32, level * 0.62, stack);
		} else if (a.group === 'stack') {
			// Where the stack ended, once it goes on.
			opacity *= world.drivesOpacity * smoothstep(a.size * 1.3, a.size * 2.2, stack);
			if (world.blocks > 0.001) opacity = 0;
		}
		// Close to the ground neither of them is the subject, and the Earth may hide the Moon.
		else if (view.altitude < 1.4e8 || (tall && a.id === 'moon')) opacity = 0;
		if (opacity > 0.01) {
			const above = a.group === 'space' ? !beside : a.group === 'site' && a.id !== 'orbit' && narrow;
			note.placement = above ? 'above' : 'side';
			note.left = beside && a.group === 'space';
			view.project((narrow && a.top) || a.at, _p);
			if (_p.z <= 0 || _p.x < -40 || _p.x > view.width + 40 || _p.y < 0 || _p.y > view.height) opacity = 0;
			else {
				note.x = _p.x;
				note.y = _p.y;
				note.radius = a.group === 'space' ? px / 2 : narrow ? a.radius * 0.5 : a.radius;
				const top = note.placement === 'above' ? _p.y - note.radius - LIFT : _p.y - 9;
				opacity *= smoothstep(HEADER, HEADER + 24, top);
				if (a.id === 'building' && !above) opacity *= smoothstep(NAME, NAME + 40, view.width - _p.x);
			}
		}
		note.opacity = opacity;
	}
	return out;
}
