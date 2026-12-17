import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import people from '#lib/data/divide-people.json';
import {
	HUMANITY_NOW,
	HUMANITY_STILL,
	interpolatedAt,
	momentOf,
	PRESENT,
	YEARS,
	yearAt
} from '#lib/divide/humanity.ts';
import {
	fileFor,
	HUMANITY_FILES,
	type HumanityMap,
	rankOf,
	readHumanity,
	rowAt,
	shareAt
} from '#lib/divide/humanity-points.ts';
import { TIERS } from '#lib/engine/quality.ts';

const load = (file: string): HumanityMap => {
	const bytes = gunzipSync(readFileSync(`static/${file}`));
	return readHumanity(
		bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
	);
};
const MAPS = { fine: load(HUMANITY_FILES.fine), coarse: load(HUMANITY_FILES.coarse) } as const;
const INFO = { fine: people.points['10k'], coarse: people.points['100k'] } as const;
/** How far the online points of an economy may be from its share, in points: the ranks are drawn, not spaced. */
const TOLERANCE = { fine: 8, coarse: 5 } as const;

/** The world row of ITU's estimates for 2026, as research/part-08 has written it down. */
const world = (() => {
	const [head, ...rows] = readFileSync('data/processed/part-08/divide/coverage-usage.csv', 'utf8')
		.trim()
		.split('\n');
	const names = head!.split(',');
	const row = rows.map((r) => r.split(',')).find((r) => r[0] === 'world' && r[2] === '2026')!;
	return Object.fromEntries(names.map((n, i) => [n, Number(row[i])])) as Record<
		| 'online_m'
		| 'online_pct'
		| 'offline_m'
		| 'offline_pct'
		| 'pop_basis_online_m'
		| 'beyond_3g_m'
		| 'beyond_3g_pct'
		| 'beyond_4g_m'
		| 'offline_within_3g_min_m'
		| 'online_urban_pct'
		| 'online_rural_pct',
		number
	>;
})();

/** Points of an economy online at a whole moment of the timeline. */
function onlineAt(map: HumanityMap, e: number, moment: number): number {
	const economy = map.economies[e]!;
	const share = shareAt(economy, moment);
	if (share === null) return 0;
	let online = 0;
	for (let j = 0; j < economy.alive[moment]!; j++)
		if (rankOf(map.ranks[2 * (economy.start + j)]!) < share) online++;
	return online;
}

describe('the points of humanity', () => {
	it('are read whole, with the numbers that the data gives', () => {
		for (const name of ['fine', 'coarse'] as const) {
			const [map, info] = [MAPS[name], INFO[name]];
			expect(map.count, name).toBe(info.count);
			expect(map.each, name).toBe(info.each);
			expect(map.years).toEqual(YEARS);
			expect(
				map.economies.reduce((sum, e) => sum + e.alive[PRESENT]!, 0),
				name
			).toBe(info.alive2026);
			for (const e of map.economies) {
				expect(e.alive.length).toBe(YEARS.length);
				expect(e.flag.length).toBe(YEARS.length);
				expect(Math.max(...e.alive), e.iso3).toBeLessThanOrEqual(e.count);
			}
		}
	});
	it('are the file of 10,000 on high quality only, of 100,000 on the others', () => {
		expect(fileFor(TIERS.high)).toBe('fine');
		expect(fileFor(TIERS.medium)).toBe('coarse');
		expect(fileFor(TIERS.low)).toBe('coarse');
	});
	it('put as many points of each economy online as its share says, in every year', () => {
		for (const name of ['fine', 'coarse'] as const) {
			const map = MAPS[name];
			let worst = 0;
			for (const [e, economy] of map.economies.entries())
				for (let m = 0; m < YEARS.length; m++) {
					const share = shareAt(economy, m);
					if (share === null) continue;
					worst = Math.max(worst, Math.abs(onlineAt(map, e, m) - share * economy.alive[m]!));
				}
			expect(worst, name).toBeLessThan(TOLERANCE[name]);
		}
	});
	it('have as many people online in the present as ITU estimates, within a thousandth, Taiwan apart', () => {
		for (const name of ['fine', 'coarse'] as const) {
			const map = MAPS[name];
			const online = map.economies.reduce(
				(sum, e, i) => sum + (e.flag[PRESENT] === 's' ? 0 : onlineAt(map, i, PRESENT) * e.peoplePerPoint),
				0
			);
			expect(Math.abs(online / (world.online_m * 1e6) - 1), name).toBeLessThan(1e-3);
			expect(online, name).toBeCloseTo(INFO[name].online2026People, -3);
		}
	});
	it('never draw a missing value as offline: its points are without data', () => {
		for (const map of Object.values(MAPS))
			for (const economy of map.economies)
				for (let m = 0; m < YEARS.length; m++) {
					const missing = economy.flag[m] === 'm';
					expect(shareAt(economy, m) === null, `${economy.iso3} ${YEARS[m]}`).toBe(missing);
					// Known 0: the drawing weighs offline by it, so these points are pale, never grey.
					expect(rowAt(economy, m)[2], `${economy.iso3} ${YEARS[m]}`).toBe(missing ? 0 : 1);
				}
	});
	it('draw Taiwan from its national survey for the years it covers, and without data in the others', () => {
		for (const map of Object.values(MAPS)) {
			const taiwan = map.economies.find((e) => e.iso3 === 'TWN')!;
			expect(taiwan.count).toBeGreaterThan(200);
			const surveyed = people.figures.taiwan.years.map((y) => (y === 2025 ? 2026 : y));
			for (const [m, year] of YEARS.entries())
				expect(taiwan.flag[m], String(year)).toBe(surveyed.includes(year) ? 's' : 'm');
			expect(shareAt(taiwan, PRESENT)).toBeCloseTo(people.figures.taiwan.value, 9);
			// No other economy is drawn from a survey of its own.
			expect(map.economies.filter((e) => e.flag.includes('s')).map((e) => e.iso3)).toEqual(['TWN']);
		}
		const moda = readFileSync('data/processed/part-08/adoption/taiwan-moda.csv', 'utf8').trim().split('\n');
		const last = moda.at(-1)!.split(',');
		expect(last[0]).toBe('2025');
		expect(Number(last[3]) / 100).toBeCloseTo(people.figures.taiwan.value, 9);
	});
	it('blend two years between their moments', () => {
		const china = MAPS.fine.economies.find((e) => e.iso3 === 'CHN')!;
		const [a, b, half] = [rowAt(china, 20), rowAt(china, 21), rowAt(china, 20.5)];
		expect(half[0]).toBeCloseTo((a[0] + b[0]) / 2, 9);
		expect(half[1]).toBeCloseTo((a[1] + b[1]) / 2, 9);
		expect(rowAt(china, PRESENT)).toEqual(rowAt(china, PRESENT + 0.5));
	});
	it('draw beyond the reach of a network only people offline in the present, as many as the model gives', () => {
		for (const name of ['fine', 'coarse'] as const) {
			const map = MAPS[name];
			let people = 0;
			for (const economy of map.economies) {
				const share = shareAt(economy, PRESENT) ?? 0;
				let beyond = 0;
				for (let j = 0; j < economy.count; j++) {
					const i = economy.start + j;
					if (map.ranks[2 * i + 1]! < 256) continue;
					beyond++;
					expect(j, economy.iso3).toBeLessThan(economy.alive[PRESENT]!);
					expect(rankOf(map.ranks[2 * i]!), economy.iso3).toBeGreaterThanOrEqual(share);
				}
				expect(beyond, economy.iso3).toBe(economy.beyond);
				people += beyond * economy.peoplePerPoint;
			}
			expect(Math.abs(people - INFO[name].beyondPeople), name).toBeLessThan(1);
			// A drawing model, which may not reach every person: never more than ITU's number, nearly all of it.
			expect(people / (world.beyond_3g_m * 1e6), name).toBeGreaterThan(0.97);
			expect(people / (world.beyond_3g_m * 1e6), name).toBeLessThanOrEqual(1.001);
		}
	});
});

describe('the timeline', () => {
	it('runs through every year with values and then to the estimate of the present', () => {
		expect(YEARS[0]).toBe(1990);
		expect(YEARS.at(-2)).toBe(2024);
		expect(YEARS.at(-1)).toBe(2026);
		for (let i = 1; i < YEARS.length - 1; i++) expect(YEARS[i]! - YEARS[i - 1]!).toBe(1);
		expect(momentOf(2026)).toBe(PRESENT);
		expect(yearAt(momentOf(1990))).toBe(1990);
		expect(() => momentOf(2025)).toThrow();
	});
	it('says where at least one in a hundred people with a value has an interpolated one', () => {
		for (const [m, moment] of people.timeline.moments.entries())
			expect(interpolatedAt(m), String(moment.year)).toBe(moment.interpolated >= 0.01);
		expect(interpolatedAt(momentOf(1992))).toBe(true);
		expect(interpolatedAt(PRESENT)).toBe(false);
	});
	it('rests at the present, with nothing on show', () => {
		expect(HUMANITY_STILL.moment).toBe(PRESENT);
		expect(HUMANITY_STILL.presence).toBe(0);
		expect(HUMANITY_NOW).toMatchObject({
			presence: 1,
			divided: 1,
			moment: PRESENT,
			reach: 0,
			within: 0,
			back: 0
		});
	});
});

describe('the figures of humanity', () => {
	it('are those of ITU for the present, with their sources', () => {
		const f = people.figures;
		expect(f.online.value).toBeCloseTo(world.online_m * 1e6, -5);
		expect(f.online.share).toBeCloseTo(world.online_pct / 100, 6);
		expect(f.offline.value).toBeCloseTo(world.offline_m * 1e6, -5);
		expect(f.population.value).toBeCloseTo(world.pop_basis_online_m * 1e6, -5);
		expect(f.beyond.value).toBeCloseTo(world.beyond_3g_m * 1e6, -5);
		expect(f.beyond.share).toBeCloseTo(world.beyond_3g_pct / 100, 6);
		expect(f.withinReach.value).toBeCloseTo(world.offline_within_3g_min_m * 1e6, -5);
		expect(f.beyond4g.value).toBeCloseTo(world.beyond_4g_m * 1e6, -5);
		expect(f.urban.value).toBeCloseTo(world.online_urban_pct / 100, 6);
		expect(f.rural.value).toBeCloseTo(world.online_rural_pct / 100, 6);
		for (const [id, figure] of Object.entries(f)) expect(figure.sources.length, id).toBeGreaterThan(0);
	});
	it('agree with each other: the offline and the online make the population', () => {
		const f = people.figures;
		expect(f.online.value + f.offline.value).toBeCloseTo(f.population.value, -6);
		// Within reach at least: the share offline less the share beyond reach, as if none beyond were online.
		const least = (world.offline_pct - world.beyond_3g_pct) / 100;
		expect(f.withinReach.value).toBeCloseTo(least * f.population.value, -5);
	});
});
