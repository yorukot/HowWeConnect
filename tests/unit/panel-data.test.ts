import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import ocean from '#lib/data/ocean.json';
import remote from '#lib/data/remote.json';
import sources from '#lib/data/sources.json';
import space from '#lib/data/space.json';
import { en } from '#lib/i18n/locales/en/index.ts';
import { interpolate, Translator } from '#lib/i18n/translator.ts';
import type { InfoBlock } from '#lib/i18n/types.ts';
import { TOTAL_LOOPS } from '#lib/ocean/lengths.ts';
import { HIGH } from '#lib/remote/places.ts';
import { capacityOf, DEMO, DIRECTIONS, ONE, shareOf, WANTED } from '#lib/space/capacity.ts';
import { BAND, STAGES, TEACHING } from '#lib/space/constellation.ts';
import { LAPSE } from '#lib/space/cover-views.ts';
import { ORBITS_LAPSE } from '#lib/space/height-views.ts';
import { resultOf, SLOWED } from '#lib/space/race.ts';
import {
	DEPARTURE,
	LICENSED,
	LOS_ANGELES,
	networkOf,
	pacificCable,
	TAIPEI,
	throughSpace
} from '#lib/space/route.ts';
import { LIMIT } from '#lib/space/visibility.ts';
import { cueParams, infoParams } from '#lib/ui/values.ts';

interface Figure {
	value: number;
	kind: string;
	date: string;
	sources: string[];
	scenes: string[];
}
type Part = 'ocean' | 'remote' | 'space';
const FIGURES: Record<Part, Record<string, Figure>> = {
	ocean: ocean.figures,
	remote: remote.figures,
	// The numbers of this part are typed in the notes; `SAID` below works them out again.
	space: {}
};

const t = new Translator('en', 'ltr', en);
const params = infoParams(t);
const strings = (block: InfoBlock): string[] => {
	if ('p' in block) return [block.p];
	if ('h' in block) return [block.h];
	if ('list' in block) return [...block.list];
	if ('table' in block) return block.table.map((row) => row.join(': '));
	return [];
};
const blocksOf = (id: string) => t.info.find((s) => s.id === id)!.blocks as readonly InfoBlock[];
const textsOf = (id: string) => blocksOf(id).flatMap(strings);
const plain = (text: string) => interpolate(text, params).replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
const panel = t.info.flatMap((s) => s.blocks as readonly InfoBlock[]);
const all = panel.flatMap(strings);
const listed = new Set(panel.flatMap((b) => ('sources' in b ? b.sources : [])));

/** The headings that a step of the tour can open. */
const OPENED = {
	ocean: ['crossing', 'descent', 'light', 'capacity', 'planet', 'records', 'above'],
	remote: 'aloft onboard radome towers relay gateway distance adrift mountains ice together lookup'.split(
		' '
	),
	space: 'dots heights orbits cover demand owners spacecraft lasers paths race both message offline'.split(
		' '
	)
};

/** What the research does not support, each with a pattern that finds it. */
const FORBIDDEN: Record<Part, readonly (readonly [string, RegExp])[]> = {
	ocean: [
		['The cable carries 144 terabits per second.', /\b(144|120|48) ?(terabit|tbps|tbit)/i],
		['The cable is 13,000 km long.', /13,000 (km|kilo)/i],
		['This cable carries your data.', /\bcarr(y|ies) your data\b/i],
		['There are 709 cables.', /\b(694|709)\b/],
		['571 of 607 cables are on our map.', /\b571 of\b/i],
		['The core of 2Africa is 45,000 km long.', /\bcore\b[^.]*45,000/i],
		['2Africa connects 33 countries today.', /\b(connects|reaches) 33 countries/i],
		['It holds the world record.', /(?<!not a )\bworld record\b/i],
		['The Pacific is the busiest ocean.', /\bis the busiest|\bcarries the most (data|traffic)(?!\?)/i],
		['1.5 million kilometers of fiber lie in the sea.', /million (km|kilometers) of fiber/i],
		['It is 1.46 times slower.', /\b1\.46\b/]
	],
	remote: [
		['Passengers wait 504 ms.', /\b(passengers?|you|people) (wait|notice)[^.]*504/i],
		['The connection never breaks.', /\b(never (breaks|stops)|seamless|without (any )?interruption)/i],
		['All ships are connected.', /\b(all|every) (ships?|crews?|stations?|aircraft) (is|are|has|have)\b/i],
		['The satellite takes 12.4 ms.', /\b12\.4\b/],
		['There are 10,000 satellites.', /\d[\d,]* satellites\b/i],
		['312 million people have no Internet.', /312 million[^.]*(without|no|lack) (the )?internet/i],
		['Low satellites cover all of Antarctica.', /^(?!.*\bnot\b).*\bcover all of antarctica/i],
		['Flat antennas have no moving parts.', /\bflat (antennas?|ones)\b[^.]*\bno moving/i],
		['No geostationary satellite can be seen in Antarctica.', /no geostationary satellite/i]
	],
	space: [
		['The picture is live.', /(?<!not )\blive\b|\breal[- ]time\b|\bright now\b/i],
		['11,149 satellites are in service.', /\d satellites (are )?in service/i],
		['Starlink flies at 550 km.', /\b(starlink|they|satellites) (now )?fl(y|ies) at (about )?550/i],
		[
			'The satellites reach everyone.',
			/(?<!not )\b(reach|cover|connect)(es|s)? (everyone|everywhere|the whole)/i
		],
		['616 satellites are enough for the world.', /\b616\b[^.]*\b(enough|needed|required)\b/i],
		['Twice the satellites, twice the capacity.', /\btwice the (satellites|capacity)/i],
		['One satellite sends 600 gigabits per second.', /\b600 (gigabits|gbps)/i],
		[
			'Every satellite has lasers.',
			/(?<!not )\b(every|each|all) satellites? (has|have|carr(y|ies))[^.]*\blasers/i
		],
		['The beam is visible.', /\bbeams? (is|are) visible/i],
		[
			'Starlink is available in Taiwan.',
			/\bstarlink (is|has been) [^.]*\b(available|sold|offered) in taiwan/i
		],
		['Amazon Leo is in service.', /\b(amazon leo|qianfan|guowang) (is|are) (available|in service)/i],
		['There will be 12,992 satellites.', /\bwill (be|have) [\d,]+ satellites/i],
		['Geostationary satellites do not move.', /\bgeostationary satellites? (does not|do not|never) move/i],
		[
			'Satellites carry 1% of all traffic.',
			/\b(0\.5|0\.525|1|99)% of (the |all )*(internet|traffic|data|web)/i
		],
		['42 petabytes a day travel over lasers.', /petabyte|\b700 (terabits|tbps)/i],
		[
			'Satellite Internet is faster than fiber.',
			/\b(satellite internet|satellites|space) (is|are) (faster|quicker)/i
		],
		['The Moon is 384,400 km above the ground.', /384,400 km (above|high|away)/i],
		['It costs 50 dollars per month.', /[$€]|\bdollars?\b|\bper month\b/i]
	]
};

describe.each(['ocean', 'remote', 'space'] as const)('notes on %s', (part) => {
	const own = textsOf(part);
	const heads = blocksOf(part).flatMap((b) => ('h' in b && b.id ? [b.id] : []));
	it('have a place for every step of the tour', () => {
		expect(new Set(heads).size).toBe(heads.length);
		for (const id of heads) expect(id).toMatch(new RegExp(`^${part}-`));
		for (const step of OPENED[part]) expect(heads).toContain(`${part}-${step}`);
		const code = [`src/lib/tour/${part}.ts`, `src/lib/tour/${part}-poses.ts`]
			.filter((file) => existsSync(file))
			.map((file) => readFileSync(file, 'utf8'))
			.join();
		const ids = /_STEPS = (\[[^\]]+\]) as const/.exec(code) ?? /export type \w+StepId =([^;]+);/.exec(code);
		if (!ids) return;
		const steps = ids[1]!.matchAll(/'([^']+)'/g);
		expect([...steps].map((m) => m[1])).toEqual(OPENED[part]);
	});
	it('know where every figure comes from', () => {
		for (const [id, figure] of Object.entries(FIGURES[part])) {
			expect(figure.date, id).toMatch(/\d{4}|^(independent of time|constant)$/);
			if (!['calculation', 'decision'].includes(figure.kind)) expect(figure.sources, id).not.toEqual([]);
			for (const source of figure.sources) expect(listed, id).toContain(source);
		}
	});
	it('use every figure', () => {
		const used = new Set(all.flatMap((text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!)));
		const name = (id: string) =>
			part +
			id
				.split('-')
				.map((w) => w[0]!.toUpperCase() + w.slice(1))
				.join('');
		expect(Object.keys(FIGURES[part]).filter((id) => !used.has(name(id)))).toEqual([]);
	});
	it('cite only sources that are listed', () => {
		const cited = own.flatMap((text) => [...text.matchAll(/\]\(source:([^)]+)\)/g)].map((m) => m[1]!));
		expect(cited.length).toBeGreaterThan(40);
		for (const id of cited) {
			expect(sources).toHaveProperty([id]);
			expect(listed, id).toContain(id);
		}
	});
	it.each(FORBIDDEN[part])('never say: %s', (claim, pattern) => {
		expect(claim).toMatch(pattern);
		const sentences = own.map(plain).flatMap((text) => text.split(/(?<=[.?!])\s/));
		expect(sentences.filter((s) => !/^Not every\b/.test(s) && pattern.test(s))).toEqual([]);
	});
});

/** One file of the archive, as far as a test looks into it. */
const archive = <T>(path: string): T => JSON.parse(readFileSync(`data/${path}`, 'utf8')) as T;

describe('the numbers in the notes on space', () => {
	const n = (value: number, digits = 0) =>
		value.toLocaleString('en', { minimumFractionDigits: digits, maximumFractionDigits: digits });
	const said = [...textsOf('space'), ...textsOf('calculations'), ...textsOf('limitations')].map(plain);
	const text = said.join('\n');
	const says = (...phrases: string[]) => {
		for (const phrase of phrases) expect(text).toContain(phrase);
	};
	const { active, drawn, withoutElements, networks, largestPercent } = space.catalog;

	it('count the catalog as the tour does', () => {
		const counts = archive<{
			activeWithoutElementsByReason: Record<string, number>;
			sharedElements: number;
			severalPurposes: number;
			any: Record<string, number>;
			shares: { share: number }[];
			secondSource: { onlyCelestrak: number; onlyGcat: number };
		}>('processed/space/counts.json');
		expect(space.catalog.date).toBe('2026-12-16');
		says(
			'as it stood on December 16, 2026',
			`Active satellites with public orbit data: ${n(active)}\n`,
			`Of these, drawn: ${n(drawn)}\n`,
			`Active, but without public orbit data: ${withoutElements}\n`,
			`Of the ${withoutElements} other active entries, ${counts.activeWithoutElementsByReason.NEA} have no orbital elements available, ${counts.activeWithoutElementsByReason['not around the Earth']} are outside Earth orbit and ${counts.activeWithoutElementsByReason.other} lack data`,
			`${counts.sharedElements} dots lie exactly on others`,
			`Navigation: ${counts.any.navigation}\n`,
			`Weather: ${counts.any.weather}\n`,
			`Earth observation: ${n(counts.any.observation!)}\n`,
			`Science: ${counts.any.science}\n`,
			`Communication: ${n(counts.any.communications!)}\n`,
			`Of these, for Internet access: ${n(counts.any.broadband!)}\n`,
			`${counts.severalPurposes} satellites have two purposes`,
			`has ${n(networks.starlink)} of the ${n(active)}. That is ${largestPercent}%`,
			`${n(networks.starlink)} ÷ ${n(active)} active satellites: ${largestPercent}%`,
			`${counts.secondSource.onlyCelestrak} satellites are active only in the first catalog, ${counts.secondSource.onlyGcat} only in the second`
		);
		const shares = counts.shares.map(({ share }) => Math.round(100 * share));
		says(`It is ${Math.min(...shares)}% of all tracked objects`, `and ${Math.max(...shares)}% of the active`);
	});
	it('tell active, at their height and planned apart', () => {
		interface Network {
			id: keyof typeof networks;
			counts: Record<'onStation' | 'onScreen' | 'working' | 'inOrbit', { value: number }>;
			planned: { value: number | string }[];
			derived: Record<string, number>;
		}
		const list = archive<{ networks: Network[] }>('processed/space/operators.json').networks;
		const NAMES: Record<keyof typeof networks, string> = {
			starlink: 'Starlink (SpaceX, United States)',
			oneweb: 'OneWeb (Eutelsat, France)',
			'amazon-leo': 'Amazon Leo (Amazon, United States)',
			qianfan: 'Qianfan (Shanghai Spacecom, China)',
			guowang: 'Guowang (China SatNet, China)'
		};
		const of = (id: string) => list.find((network) => network.id === id)!;
		for (const [id, name] of Object.entries(NAMES)) {
			const { counts, planned } = of(id);
			expect(counts.onScreen.value, id).toBe(networks[id as keyof typeof networks]);
			says(`${name}: ${n(counts.onScreen.value)} active, ${n(counts.onStation.value)} at their height`);
			const plans = blocksOf('space')
				.flatMap((b) => ('table' in b ? b.table : []))
				.find(([label, value]) => label === name.split(' (')[0] && !/km/.test(value));
			for (const { value } of planned)
				expect(plans?.[1], id).toContain(typeof value === 'number' ? n(value) : value);
		}
		const { inOrbit, working } = of('qianfan').counts;
		says(`Of Qianfan, ${inOrbit.value - working.value} satellites had failed`);
		says(
			`${n(of('starlink').derived.between460And486Km!)} of the ${n(networks.starlink)} satellites flew 460 to 486 km above the radius of the equator`
		);
	});
	it('calculate orbits, cover and capacity like the models', () => {
		const { orbits, footprints, delhi } = archive<{
			orbits: Record<string, { period_min: number; speed_km_s: number; above_equator_km: number }>;
			footprints: { altitude_km: number; limit_deg: number; radius_km: number }[];
			delhi: { first_satellite_s: [number, number] };
		}>('raw/space/mechanics.json');
		const time = (minutes: number) =>
			minutes < 120
				? `${n(minutes)} minutes`
				: `${Math.floor(Math.round(minutes) / 60)} hours ${Math.round(minutes) % 60} minutes`;
		for (const [name, id] of [
			['Starlink', 'starlink'],
			['GPS', 'gps'],
			['Geostationary satellites', 'geostationary']
		] as const)
			says(`${name}: ${time(orbits[id]!.period_min)}, at ${n(orbits[id]!.speed_km_s, 1)} km per second`);
		for (const [name, id, step] of [
			['The International Space Station', 'station', 10],
			['Starlink', 'starlink', 10],
			['OneWeb', 'oneweb', 100],
			['GPS', 'gps', 100]
		] as const)
			says(`${name}: about ${n(Math.round(orbits[id]!.above_equator_km / step) * step)} km`);
		says(`Time runs ${ORBITS_LAPSE} times faster`, `Time runs ${LAPSE.cover} times faster`);

		const share = (id: string) => STAGES.find((stage) => stage.id === id)!;
		expect([TEACHING.altitude, TEACHING.inclination, TEACHING.limit]).toEqual([480_000, 53, LIMIT]);
		says(
			`tilted by ${TEACHING.inclination}°`,
			`at least ${LIMIT}° above the horizon`,
			`${share('one').count} satellite: ${n(100 * share('one').globe, 1)}% of the surface`,
			`${share('plane').count} in one orbit: ${n(100 * share('plane').globe)}%`,
			`${share('seven').count} in ${share('seven').planes} orbits: ${n(100 * share('seven').globe)}%`,
			`${share('band').count} in ${share('band').planes} orbits: ${n(100 * share('band').globe)}%`,
			`With ${TEACHING.planes * TEACHING.perPlane} satellites, every place between ${BAND}° south and ${BAND}° north`,
			`${TEACHING.perPlane} satellites in each of ${TEACHING.planes} orbits: 616 satellites`
		);
		const circle = footprints.find((f) => f.altitude_km === 480 && f.limit_deg === LIMIT)!;
		says(`a radius of about ${n(Math.round(circle.radius_km / 10) * 10)} km`);
		expect(Math.round((2 * delhi.first_satellite_s[1]) / 60)).toBe(4);

		expect([ONE, DIRECTIONS, WANTED, DEMO.usersPerMark]).toEqual([6_000, 8, 100, 20]);
		says(`With ${n(DEMO.mostUsers)} active users`);
		for (const count of [1, 2, 4, 8])
			says(
				`${count} satellite${count > 1 ? 's' : ''}: ${n(capacityOf(count) / 1000, 1)} gigabits per second, ${n(shareOf(DEMO.mostUsers, count), 1)} megabits for each user`
			);
		expect(Math.round(capacityOf(8) / capacityOf(1))).toBe(5);
	});
	it('let the race end as the code does', () => {
		const { path } = throughSpace(networkOf(LICENSED), TAIPEI, LOS_ANGELES, DEPARTURE);
		const result = resultOf({ glass: pacificCable(), space: path! });
		const km = (metres: number) => `${n(metres / 1000)} km`;
		const ms = (seconds: number, digits = 1) => n(1000 * seconds, digits);
		const satellites = path!.satellites.length;
		says(
			`Through the cable: ${km(result.length.glass)}, ${ms(result.delay.glass)} ms`,
			`Over ${satellites} satellites: ${km(result.length.space)}, ${ms(result.delay.space)} ms`,
			`Difference: ${ms(result.difference, 0)} ms`,
			`If each of the ${satellites} satellites held the signal for ${ms(result.sparePerSatellite)} ms`,
			`${km(result.length.glass)} ÷ ${params.oceanGlassSpeed}: ${ms(result.delay.glass)} ms`,
			`${km(result.length.space)} ÷ ${params.oceanVacuum}: ${ms(result.delay.space)} ms`,
			`Light alone would need ${ms(2 * result.delay.glass, 0)} ms in our cable`,
			`${SLOWED} times slower`,
			`${n(LICENSED.planes * LICENSED.perPlane)} of them at ${LICENSED.altitude / 1000} km, in ${LICENSED.planes} orbits`
		);
		interface Times {
			leastMs: number;
			medianMs: number;
			mostMs: number;
		}
		const { facts, results } = archive<{
			facts: { id: string; value: number }[];
			results: {
				cable: { landKm: number[]; least: { ms: number }; most: { ms: number } };
				space: Times;
				altitudes: Record<string, Times>;
				breakEvenKm: Record<string, number[]>;
				pairs: Record<string, { shortestFiberMs: number; space: Times | null }>;
			};
		}>('raw/space/propagation.json');
		const { cable, altitudes, breakEvenKm, pairs } = results;
		const paris = pairs['London - Paris']!;
		says(
			`We add ${n(cable.landKm[0]! + cable.landKm[1]!)} km of fiber on land`,
			`between ${n(results.space.leastMs, 1)} and ${n(results.space.mostMs, 1)} ms during one orbit`,
			`the time in glass is ${n(cable.least.ms, 1)} to ${n(cable.most.ms, 1)} ms`,
			`at 480 km the typical time would be ${n(altitudes['480']!.medianMs, 1)} instead of ${n(results.space.medianMs, 1)} ms`,
			`Below about ${n(Math.round(breakEvenKm['550']![0]! / 10) * 10)} km`,
			`${n(paris.shortestFiberMs, 1)} ms in straight fiber and ${n(paris.space!.medianMs, 1)} ms over a satellite`,
			`took ${n(facts.find((fact) => fact.id === 'measured-round-trip')!.value)} ms over the ordinary Internet`
		);
	});
	it('count requests, customers and people as the archive does', () => {
		const { facts, unitedStates, calculated, offline } = archive<{
			facts: { id: string; value: number }[];
			unitedStates: { years: Record<string, { satelliteShareOfCableAndSatellitePercent: number }> };
			calculated: { id: string; value: number }[];
			offline: { regions: Record<string, { offlineMillionCalculated: number }> };
		}>('raw/space/traffic.json');
		const value = (list: { id: string; value: number }[], id: string) =>
			list.find((entry) => entry.id === id)!.value;
		const { whole, count, sharePercent, year } = space.requests;
		const lines = value(facts, 'starlink-lines-2026-09');
		const world = value(facts, 'fixed-broadband-2026');
		const satellites = (of: string, digits: number) =>
			n(unitedStates.years[of]!.satelliteShareOfCableAndSatellitePercent, digits);
		says(
			`IPv4 web requests in Cloudflare’s ${year} data, ${sharePercent}% came from Starlink, about ${count} of every ${n(whole)}`,
			`The other ${whole - count} requests`,
			`about ${n(value(calculated, 'share-of-people'))}%, a rough estimate`,
			`Starlink consumer lines compared with global fixed broadband subscriptions: ${n((100 * lines) / world, 1)}%`,
			`we divided ${n(lines, 1)} million consumer service lines`,
			`by ${n(world)} million fixed broadband subscriptions worldwide`,
			`${n(lines, 1)} million ÷ ${n(world)} million subscriptions: ${n((100 * lines) / world, 1)}%`,
			`${satellites('2000', 1)}% in 2000 and ${satellites('2013', 2)}% in 2013`,
			`with its reserves: ${value(calculated, 'us-satellite-share-2015')}%`,
			`About ${params.usersPeopleOffline} billion people do not use the Internet`
		);
		for (const [region, { offlineMillionCalculated }] of Object.entries(offline.regions))
			says(
				`${region === 'CIS' ? 'Commonwealth of Independent States' : region}: ${n(offlineMillionCalculated)} million`
			);
	});
	it('take the spacecraft from what is published', () => {
		const { facts, model } = archive<{
			facts: { id: string; value: number }[];
			model: { overall: { span: { value: number } } };
		}>('raw/space/optical.json');
		const value = (id: string) => facts.find((fact) => fact.id === id)!.value;
		expect([value('lasers-per-satellite'), value('laser-rate')]).toEqual([3, 200]);
		says(
			'SpaceX states three lasers for a satellite of this generation, with up to 200 gigabits per second each.',
			`From tip to tip it is about ${n(model.overall.span.value)} m`
		);
	});
	it('say openly what the pictures are not', () => {
		says(
			'The picture is not live.',
			'“Active” does not mean “in service”.',
			'Neither number says how many satellites serve customers.',
			'This is a line of sight and not yet a service.',
			'These satellites are a teaching model and no real network.',
			'The inside of the laser terminal is a teaching model.',
			'Both ways connect Taipei and Los Angeles, and both are illustrative.',
			'Nothing here is measured.',
			'Satellites above Taiwan do not mean service in Taiwan.',
			'We chose the route and slowed down the animation to show each stage.',
			'It cannot establish market share or the share of traffic.'
		);
		for (const kind of [
			'Observed',
			'Published specification',
			'Claim of an operator',
			'Derived by us',
			'Physical calculation',
			'Teaching model',
			'Illustrative route'
		])
			expect(text).toMatch(new RegExp(`^${kind}: `, 'm'));
	});
});

describe('the panel', () => {
	it('fills every placeholder and has none in a heading', () => {
		for (const text of all) expect(plain(text)).not.toMatch(/\{\w+\}|undefined|NaN/);
		for (const block of panel) if ('h' in block) expect(block.h).not.toMatch(/[{}]/);
	});
	it('lists every source once', () => {
		const ids = panel.flatMap((b) => ('sources' in b ? b.sources : []));
		expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
	});
	it('uses American spelling', () => {
		for (const text of all)
			if (!text.includes('Open Government Licence'))
				expect(plain(text)).not.toMatch(
					/\b(fibres?|kilomet(re|res)|met(res)|colou?rs?(?<!colors?)|licence[sd]?|centre)\b/i
				);
	});
	it('says the same numbers as the tour', () => {
		const said = (id: 'light.speed' | 'light.example' | 'planet.circle') =>
			Object.values(cueParams(t, id)?.params ?? {}).map(String);
		expect(said('light.speed')[0]).toContain(params.oceanRoundSpeed!.toString().split(' ')[0]);
		expect(said('light.example')[0]).toContain(params.oceanExample!.toString().split(' ')[0]);
		expect(params.oceanTime).toBe('60 ms');
		expect(said('planet.circle')).toEqual([params.oceanTrips]);
		expect(params.oceanTrips).toBe(String(TOTAL_LOOPS.whole));
		expect(params.remoteHighAltitude).toBe(`${(HIGH.up / 1000).toLocaleString('en')} km`);
		expect([params.remoteHighTime, params.remoteLowTime]).toEqual(['504 ms', '9.8 ms']);
	});
	it('says plainly what is invented', () => {
		const text = [...textsOf('ocean'), ...textsOf('remote')].map(plain).join('\n');
		for (const sentence of [
			'The landing station, the beach and much of what you see underwater are invented.',
			'Only the town is real here.',
			'A moving pulse in the picture is a marker.',
			'All lines are drawn far wider than the cables.',
			'No cable really lies like this.',
			'Nobody has published an answer.',
			'All four are invented. So are the satellites, the towers and the ground stations.',
			'We do not claim that low satellites cover all of Antarctica all the time.',
			'Please do not count the satellites in the picture.'
		])
			expect(text).toContain(sentence);
	});
});

describe('credits', () => {
	const credits = textsOf('credits').join('\n');
	it('ships the project license with the code and links the separate content terms', () => {
		const license = readFileSync('LICENSE', 'utf8').trim();
		expect(license).toContain('MIT License');
		expect(readFileSync('static/licenses.txt', 'utf8')).toContain(license);
		for (const file of ['DATA-LICENSES.md', 'ASSETS-LICENSES.md']) {
			expect(existsSync(file)).toBe(true);
			expect(credits).toContain(`/blob/main/${file})`);
		}
	});
	it('name the data that ask for it', () => {
		for (const name of [
			'https://creativecommons.org/licenses/by-nc-sa/3.0/igo/',
			'https://creativecommons.org/licenses/by/3.0/igo/',
			'https://creativecommons.org/licenses/by-nc-sa/4.0/',
			'https://www.caida.org/about/legal/aua/public_aua/',
			'© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)',
			'https://opendatacommons.org/licenses/odbl/1-0/',
			'by Mapzen',
			'SRTM data courtesy of the U.S. Geological Survey',
			'GMTED2010 data courtesy of the U.S. Geological Survey',
			'Open Government Licence – Canada',
			'GEBCO Bathymetric Compilation Group 2026',
			'ETOPO 2022',
			'Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018',
			'do not incur any liability for any use of the Copernicus WorldDEM-30',
			'2025年版全臺灣20公尺網格數值地形模型DTM資料',
			'Natural Earth',
			'NASA’s Scientific Visualization Studio',
			'GeoNames',
			'US Space Command',
			'[CelesTrak](https://celestrak.org/)',
			'(J. McDowell, planet4589.org/space/gcat), [CC BY 4.0]',
			'by David Nash, [CC BY-SA 4.0]',
			'Horizons system',
			'by Brandon Rhodes, MIT License',
			'Cloudflare Radar, [CC BY-NC 4.0]'
		])
			expect(credits).toContain(name);
	});
	it('name every chart that a line of the map follows', () => {
		const NAMES: Record<string, string> = {
			osm: 'OpenStreetMap contributors',
			'noaa-marine-cadastre': 'Office for Coastal Management',
			'acma-ga-2021': 'Australian Communications and Media Authority',
			'linz-hydro': 'Land Information New Zealand',
			'khoa-enc': 'Korea Hydrographic and Oceanographic Agency',
			'emodnet-sigcables': 'SIGCables (Orange ©)',
			'emodnet-bsh': 'Bundesamt für Seeschifffahrt und Hydrographie',
			'emodnet-malta': 'University of Malta',
			'emodnet-cica': 'CICA',
			'emodnet-nsta': 'North Sea Transition Authority',
			'bc-tenures': 'Province of British Columbia'
		};
		const file = 'src/lib/data/cable-facts.json';
		if (!existsSync(file)) return;
		const { chartedKm } = JSON.parse(readFileSync(file, 'utf8')) as { chartedKm: Record<string, number> };
		for (const id of Object.keys(chartedKm))
			expect(credits, id).toContain(NAMES[id] ?? `unknown chart ${id}`);
		expect(credits, 'the ODbL asks to offer the derived lines').toContain(
			'(asset:assets/cables/openstreetmap.geojson)'
		);
	});
	it('link only to files that exist', () => {
		const files = all.flatMap((text) => [...text.matchAll(/\]\(asset:([^)]+)\)/g)].map((m) => m[1]!));
		expect(files).toContain('licenses.txt');
		for (const file of files) expect(existsSync(`static/${file}`), file).toBe(true);
	});
});
