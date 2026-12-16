/**
 * Writes down what the scenes of "Beneath the ocean" and "Beyond the reach of cables" calculate, so
 * that the notes print the numbers of the picture and not a copy of them.
 *
 * Distances of a moving satellite change with every moment; those of the race are the ones of the
 * moment that the race shows. Reads src/lib/ocean and src/lib/remote, writes
 * data/calculations/scenes.json. Run it again after a change there; tests/unit/scenes.test.ts
 * says when that was forgotten. No network access.
 * Run:  node scripts/data/measure_scenes.mjs
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../..', import.meta.url));

/**
 * Rounded to a millionth, so that the file does not change with the last bits of a number.
 * @param {Record<string, number>} group
 */
const tidy = (group) => Object.fromEntries(Object.entries(group).map(([k, v]) => [k, Number(v.toFixed(6))]));

/** @param {(name: string) => Promise<any>} load loads a module of src/lib */
export async function measure(load) {
	const [profile, given, lengths, capacity, light] = await Promise.all(
		['profile', 'given', 'lengths', 'capacity', 'propagation'].map((n) => load(`ocean/${n}`))
	);
	const [orbits, places, race, sharing, towers] = await Promise.all(
		['orbits', 'places', 'propagation', 'sharing', 'towers'].map((n) => load(`remote/${n}`))
	);
	const { high, low } = race.RACE;
	const way = orbits.wayOf('first', 0);
	/** @type {(a: string, b: string) => number} Kilometers along the surface. */
	const across = (a, b) =>
		(places.positionOf(a).angleTo(places.positionOf(b)) * places.atSpot({ lat: 0, lon: 0, up: 0 }).length()) /
		1000;
	return {
		ocean: tidy({
			depth: profile.DEEP.depth,
			distance: profile.DEEP.km,
			compression: profile.COMPRESSION.shown,
			example: given.GIVEN.exampleFiber.value,
			fiber_speed: given.GIVEN.fiberSpeed.value,
			slower: light.SLOWER,
			total_km: lengths.TOTAL.km,
			trips: lengths.TOTAL_LOOPS.exact,
			pair_terabits: capacity.PAIR_DESIGN.tbps,
			pair_terabytes: capacity.terabytesPerSecond(capacity.PAIR_DESIGN)
		}),
		remote: tidy({
			flight_altitude: places.VOYAGES.first.up,
			high_altitude: places.HIGH.up / 1000,
			low_altitude: orbits.LOW_ORBIT / 1000,
			low_tilt: orbits.SHELLS.inclined.inclination,
			lowest_elevation: orbits.LIMIT,
			high_elevation: orbits.elevationOf(way[0], way[1]),
			high_distance: high.legs[0].length / 1000,
			high_ms: high.seconds * 1000,
			high_km: high.length / 1000,
			low_ms: low.seconds * 1000,
			low_km: low.length / 1000,
			slowed: race.SLOWED,
			lapse: orbits.SCENE.lapse,
			gateway_distance: across('first', 'gateway'),
			capacity: sharing.CAPACITY,
			passengers: sharing.STATES.at(-1),
			...Object.fromEntries(
				sharing.STATES.map((/** @type {number} */ n) => [`share_${n}`, sharing.shareOf(n)])
			),
			tower_reach: towers.REACH / 1000,
			tower_height: towers.TOWER_HEIGHT,
			tower_horizon: towers.horizon(places.VOYAGES.overland.up) / 1000
		})
	};
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const server = await createServer({
		root,
		configFile: false,
		server: { middlewareMode: true, watch: null },
		appType: 'custom',
		logLevel: 'error'
	});
	const scenes = await measure((name) => server.ssrLoadModule(`/src/lib/${name}.ts`));
	await server.close();
	const about =
		'Numbers of the scenes of Parts 05 and 06, as src/lib/ocean and src/lib/remote calculate them. Written by scripts/data/measure_scenes.mjs. Lengths in kilometers, heights of aircraft and towers and the depth in meters, times in milliseconds, rates in megabits per second unless the name says otherwise.';
	writeFileSync(
		`${root}/data/calculations/scenes.json`,
		JSON.stringify({ about, ...scenes }, null, '\t') + '\n'
	);
	console.log(scenes);
}
