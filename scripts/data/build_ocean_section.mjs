/**
 * The cross-section through land, beach, shelf, slope and plain along the course, with true and drawn
 * proportions: src/lib/ocean/layout/section.json, for the cut at the coast.
 *
 * All numbers come from src/lib/ocean/profile.ts (sea) and data/processed/ocean/landing.json (land).
 * Run: node scripts/data/build_ocean_section.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const root = new URL('../../', import.meta.url).pathname;
const server = await createServer({
	root,
	configFile: false,
	logLevel: 'error',
	server: { middlewareMode: true, watch: null, ws: false },
	optimizeDeps: { noDiscovery: true }
});
const p = await server.ssrLoadModule('/src/lib/ocean/profile.ts');
await server.close();

const land = JSON.parse(readFileSync(`${root}data/processed/ocean/landing.json`, 'utf8')).inland.points;
const round = (v, n = 0) => Number(v.toFixed(n));
const angle = (slope) => round((Math.atan(slope) * 180) / Math.PI, slope < 0.1 ? 2 : 1);

/** Enlargement of heights in the view in which the coast is cut open. Chosen. */
const CUT = { enlargement: 6, landKm: 9, seaKm: 45 };

// Depths at which one part of the way ends and the next begins. The shelf ends where the floor begins to fall
// faster, the trough floor where the way leaves out the rise over the arc, the last slope at the plain.
const [arc] = p.LEFT_OUT;
const end = p.DEEP.depth;
const foot = end - 40;
const ZONES = [
	['shallow-water', 'Shallow water', 0, 20],
	['shelf', 'Continental shelf', 20, 100],
	['upper-slope', 'Slope into the Okinawa Trough', 100, 1000],
	['trough', 'Floor of the Okinawa Trough', 1000, arc.depth],
	['outer-slope', 'Outer slope of the Ryukyu Arc', arc.depth, foot],
	['plain', 'Plain of the Shikoku Basin', foot, end]
];
const zones = ZONES.map(([id, name, from, to]) => {
	const a = p.atDepth(from);
	const b = p.atDepth(to);
	// Where a part begins with a gap, it begins behind the gap.
	const gap = p.LEFT_OUT.find((g) => Math.abs(g.depth - from) < 0.5);
	const fromKm = gap ? gap.toKm : a.km;
	const left = p.LEFT_OUT.filter((g) => g.fromKm >= fromKm - 1e-6 && g.toKm <= b.km + 1e-6);
	const gaps = left.reduce((s, g) => s + g.toKm - g.fromKm, 0);
	// The plain is the way over it, which the descent leaps.
	const shown = id === 'plain' ? b.km - fromKm : b.km - fromKm - gaps;
	const drawn = b.x - a.x;
	const slope = (to - from) / (shown * 1000);
	return {
		id,
		name,
		depth: [round(from), round(to)],
		km: [round(fromKm, 1), round(b.km, 1)],
		leftOutKm: id === 'plain' ? 0 : round(gaps, 1),
		trueSlope: round(slope, 5),
		trueDegrees: angle(slope),
		x: [round(a.x), round(b.x)],
		drawnDegrees: angle((to - from) / drawn),
		shortened: round((shown * 1000) / drawn, 1)
	};
});

/** The fewest points of a line that keep it within `slack` (Douglas-Peucker on heights). */
function thin(points, slack) {
	const keep = new Set([0, points.length - 1]);
	const stack = [[0, points.length - 1]];
	while (stack.length) {
		const [a, b] = stack.pop();
		let worst = 0;
		let at = -1;
		for (let i = a + 1; i < b; i++) {
			const t = (points[i][0] - points[a][0]) / (points[b][0] - points[a][0]);
			const off = Math.abs(points[a][1] + t * (points[b][1] - points[a][1]) - points[i][1]);
			if (off > worst) [worst, at] = [off, i];
		}
		if (worst > slack) {
			keep.add(at);
			stack.push([a, at], [at, b]);
		}
	}
	return [...keep].sort((a, b) => a - b).map((i) => points[i]);
}

const inland = land
	.filter(([d]) => d <= CUT.landKm * 1000)
	.map(([d, h]) => [-d / 1000, Math.max(0, h)])
	.reverse();
const sea = [];
for (let km = 0.1; km <= CUT.seaKm; km += 0.1) sea.push([km, -p.depthAt(km)]);
const cut = thin([...inland, ...sea], 6).map(([km, h]) => [round(km, 2), round(h)]);

const drawnLine = [];
for (let x = -800; x <= p.LENGTH + 1; x += 20) drawnLine.push([x, -p.drawnAt(x)]);
const way = thin(drawnLine, 3).map(([x, h]) => [round(x), round(h, 1)]);

const section = {
	note: 'Written by scripts/data/build_ocean_section.mjs. Heights in true meters above the sea, depths negative. The land is that behind the beach of Toucheng; the sea floor is GEBCO_2026 along the generalized course, which leaves the coast some kilometers north of it.',
	cut: {
		what: 'Mountains, plain, beach, shelf and slope in one uniform scale. Points: kilometers from the waterline (land negative), height in meters.',
		enlargement: CUT.enlargement,
		trueProportion: round(
			((CUT.landKm + CUT.seaKm) * 1000) /
				(Math.max(...cut.map((c) => c[1])) - Math.min(...cut.map((c) => c[1]))),
			1
		),
		points: cut
	},
	way: {
		what: 'The way down as it is drawn: heights true, horizontal distances shortened. Points: drawn meters from the waterline, height in meters.',
		length: round(p.LENGTH),
		km: round(p.DEEP.km, 1),
		shortened: { all: round(p.COMPRESSION.all), shown: round(p.COMPRESSION.shown) },
		points: way
	},
	zones,
	leftOut: p.LEFT_OUT.filter((g) => g.toKm - g.fromKm > 20).map((g) => ({
		km: [round(g.fromKm, 1), round(g.toKm, 1)],
		depth: round(g.depth),
		shallowest: round(
			Math.min(
				...Array.from({ length: 400 }, (_, i) => p.depthAt(g.fromKm + ((g.toKm - g.fromKm) * i) / 399))
			)
		)
	}))
};
const text = JSON.stringify(section, null, '\t').replace(/\[\s+(-?[\d.]+),\s+(-?[\d.]+)\s+\]/g, '[$1, $2]');
writeFileSync(`${root}src/lib/ocean/layout/section.json`, text + '\n');
console.log(`${text.length} bytes, ${cut.length} + ${way.length} points`);
console.table(
	zones.map(({ id, depth, km, trueDegrees, drawnDegrees, shortened, x }) => ({
		id,
		depth: depth.join('-'),
		km: km.join('-'),
		trueDegrees,
		drawnDegrees,
		shortened,
		x: x.join('-')
	}))
);
