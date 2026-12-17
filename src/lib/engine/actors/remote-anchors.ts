/**
 * Where a label of "Beyond the reach of cables" belongs, like `webAnchor` of the web map: one
 * function for everything that has a name in the picture, whether it stands, flies or is being
 * taken apart.
 *
 *     remoteAnchor('steered:panel', remote, out)   // false while there is no such thing
 *
 * Positions are metres from the middle of the Earth.
 */
import { Vector3 } from 'three';
import aircabin from '../../remote/layout/aircabin.json';
import aircraft from '../../remote/layout/aircraft.json';
import ice from '../../remote/layout/ice.json';
import mountain from '../../remote/layout/mountain.json';
import ship from '../../remote/layout/ship.json';
import space from '../../remote/layout/space.json';
import { CONSTELLATION, type LowPlace, satelliteAt } from '../../remote/orbits';
import { type PlaceId, positionOf } from '../../remote/places';
import type { Remote } from '../../remote/state';
import { contactAt, phoneTop, towerFrame, towerTop } from '../../remote/towers';
import {
	CROWN,
	type ExplodedId,
	heightPoint,
	HIGH_POSE,
	LAYERS,
	layerShift,
	lowShown,
	satellitePlace,
	touchOf
} from './remote-layers';
import { handover, servedBefore } from './remote-lines';
import {
	fillWay,
	GROUND_NODES,
	makeWay,
	outOf,
	racers,
	radioEnd,
	type RadioPlace,
	signalAt,
	type SkyPlace
} from './remote-courses';

type Key<K extends ExplodedId> = K extends 'steered'
	? | 'radome'
		| 'panel'
		| 'turning-frame'
		| 'azimuth-bearing'
		| 'adapter-plate'
		| 'coaxial-cables'
		| 'fittings'
		| 'fuselage-skin'
		| 'frames'
	: | 'flat-radome'
		| 'cover'
		| 'radiating-elements'
		| 'board'
		| 'cooling-plate'
		| 'housing'
		| 'second-panel'
		| 'flat-plate'
		| 'cables'
		| 'fuselage-skin'
		| 'frames';

/**
 * - a place or a vehicle: its middle
 * - `antenna:…` where its radio link begins or ends
 * - `steered:…`, `flat:…` a layer of an antenna, wherever it is while the antenna is apart
 * - `cabin:…`, `ship:…`, `home:…`, `station:…`, `gateway:…` a thing there
 * - `satellite:high` and `satellite:low`, the one that is shown from close by; `satellite:first` …
 *   the one that serves this place, and `satellite:station-2` the second one on that way
 * - `height:high`, `height:low` halfway up the line that shows how high an orbit is
 * - `tower` the one in charge, `tower:0` … each of them; `mast:0`, `phone-mast:0` the middle of the
 *   antennas for aircraft and for phones there, `mast-foot:0` the ground below the first
 * - `node:0` … where fibres meet on the way from the ground station to the server
 * - `race:high`, `race:low` the two signals of the race; `signal:0` … the four of the story
 */
export type RemoteAnchorId =
	| PlaceId
	| `antenna:${RadioPlace}`
	| `steered:${Key<'steered'>}`
	| `flat:${Key<'flat'>}`
	| `cabin:${'device' | 'access-point' | 'network-server' | 'modem' | 'antenna-power-unit' | 'antenna' | 'antenna-ground'}`
	| `ship:${'terminal' | 'flat' | 'bridge' | 'common' | 'wake'}`
	| `home:${'terminal' | 'router' | 'laptop' | 'window'}`
	| `station:${'flat' | 'dish' | 'device' | 'modules'}`
	| `gateway:${'dish' | 'building' | 'fibre'}`
	| `satellite:${'high' | 'low' | 'station-2' | SkyPlace}`
	| `height:${'high' | 'low'}`
	| 'tower'
	| `${'tower' | 'mast' | 'phone-mast' | 'mast-foot'}:${0 | 1 | 2}`
	| `race:${'high' | 'low'}`
	| `node:${0 | 1 | 2}`
	| `signal:${0 | 1 | 2 | 3}`;

const v = (p: readonly number[], x = 0, y = 0, z = 0) => new Vector3(p[0]! + x, p[1]! + y, p[2]! + z);

/** Things that do not move in the axes of their place. */
const THINGS: Readonly<Record<string, readonly [PlaceId, Vector3]>> = {
	'cabin:device': ['first', v(aircabin.device.phone.at, 0, 0.02)],
	'cabin:access-point': ['first', v(aircabin.places['access-point'][0]!)],
	'cabin:network-server': ['first', v(aircabin.equipment['network-server'].at, 0, 0.1, 0.16)],
	'cabin:modem': ['first', v(aircabin.equipment.modem.at, 0, 0.1, 0.16)],
	'cabin:antenna-power-unit': ['first', v(aircabin.equipment['antenna-power-unit'].at)],
	'cabin:antenna': ['first', v(aircraft.radome.at, 0, aircraft.radome.height)],
	'cabin:antenna-ground': ['overland', v(aircraft.antennas.find((a) => a.name === 'ground-aft')!.at)],
	'ship:terminal': ['ship', v(ship.antennas.dish.at)],
	'ship:flat': ['ship', v(ship.antennas.flat.at)],
	'ship:bridge': ['ship', v(ship.rooms.bridge.rack)],
	'ship:common': ['ship', v(ship.rooms.common.accessPoint)],
	'ship:wake': ['ship', v(ship.water.wake.from, -60)],
	'home:terminal': ['home', v(mountain.terminal.at)],
	'home:router': ['home', v(mountain.room.router.middle)],
	'home:laptop': ['home', v(mountain.room.laptop.screen)],
	'home:window': ['home', new Vector3(2.4, 2.2, 3)],
	'station:flat': ['station', v(ice.antennas.flat.at)],
	'station:dish': ['station', v(ice.antennas.dish.axes)],
	'station:device': ['station', v(ice.device.at)],
	'station:modules': ['station', new Vector3(0, 12, 0)],
	'gateway:dish': ['gateway', v(space.gateway.objects['gateway-elevation'].pivot)],
	'gateway:building': ['gateway', new Vector3(16, 4.2, -14)],
	'gateway:fibre': ['gateway', v(space.gateway.fibre.points.at(-1)!)]
};

/** Share of the opening from which the layers of an antenna have names. */
const OPEN = 0.35;
const _shift = new Vector3();
const _way = makeWay();

/** Puts a point into `out`; false while the thing cannot be seen anywhere. */
export function remoteAnchor(id: RemoteAnchorId, r: Remote, out: Vector3): boolean {
	const thing = THINGS[id];
	if (thing) {
		outOf(thing[0], thing[1], r.flown, out);
		return true;
	}
	const cut = id.indexOf(':');
	if (cut < 0) {
		if (id === 'tower') {
			const { tower } = contactAt(r.flown);
			if (tower >= 0) towerTop(tower, out);
			return tower >= 0;
		}
		positionOf(id as PlaceId, id === 'second' ? r.orbit : r.flown, out);
		return true;
	}
	const [kind, name] = [id.slice(0, cut), id.slice(cut + 1)];
	switch (kind) {
		case 'antenna':
			radioEnd(name as RadioPlace, r, out);
			return true;
		case 'steered':
		case 'flat': {
			const layer = LAYERS[kind].find((l) => l.key === name);
			if (!layer) return false;
			const open = kind === 'flat' ? r.flat : r.radome;
			// The names of the parts go when the antenna closes.
			if (open < OPEN) return false;
			const at = layerShift(kind, layer.part, open, _shift).add(CROWN);
			const [x, y, z] = touchOf(layer);
			at.set(at.x + x!, at.y + y!, at.z + z!);
			const second = kind === 'flat';
			outOf(second ? 'second' : 'first', at, second ? r.orbit : r.flown, out);
			return true;
		}
		case 'satellite': {
			if (name === 'high' || name === 'low') return satellitePlace(name, r.orbit, out).lengthSq() > 0;
			const second = name === 'station-2';
			const place = second ? 'station' : (name as SkyPlace);
			const by = fillWay(place, r, _way).over[second ? 1 : 0];
			if (by === undefined) return false;
			if (by < 0) {
				out.copy(HIGH_POSE.origin);
				return true;
			}
			// Between two satellites there is nothing: a name goes at the one, where it still is while it
			// fades, and then comes at the other.
			const before =
				handover(place as LowPlace, r) < 0.5 ? servedBefore(place as LowPlace, r)[second ? 1 : 0] : undefined;
			const leaves = before !== undefined && before !== by;
			satelliteAt(CONSTELLATION[leaves ? before : by]!, r.orbit, out);
			return !leaves;
		}
		case 'height':
			if (name === 'low' && lowShown(r.orbit) < 0) return false;
			heightPoint(name as 'high' | 'low', 0.5, r.orbit, out);
			return true;
		case 'tower':
		case 'mast':
			towerTop(Number(name), out);
			return true;
		case 'phone-mast':
			phoneTop(Number(name), out);
			return true;
		case 'mast-foot':
			out.copy(towerFrame(Number(name)).origin);
			return true;
		case 'race':
			out.copy(racers(r.race)[name as 'high' | 'low'].position);
			return true;
		case 'node':
			out.copy(GROUND_NODES[Number(name)]!);
			return true;
		case 'signal': {
			const s = r.signals[Number(name) as 0];
			return s.on !== '' && s.glow > 0.004 && signalAt(s.on, s.at, r, out);
		}
	}
	return false;
}
