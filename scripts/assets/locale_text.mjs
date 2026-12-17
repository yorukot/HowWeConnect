/**
 * Prints every distinct character that the page in one locale can show, as one UTF-8 string,
 * sorted by code point. subset_fonts.py reads it to know which glyphs a font subset must keep.
 *
 * Two sources: every character in the files of src/lib/i18n/locales/<code>/ (keys and code are
 * ASCII, which the fonts leave to Instrument Sans and Newsreader), and what `Intl` writes at run time
 * with the options of src/lib/i18n/formats.ts: numbers, units, months, dates, lists and the names
 * of countries.
 *
 * Run:  node scripts/assets/locale_text.mjs zh-Hant           all characters
 *       node scripts/assets/locale_text.mjs zh-Hant --json    {"core": …, "panel": …}
 *
 * With --json, `panel` holds the characters that occur only in the notes (info*.ts) and
 * `core` all others, including those of Intl. A missing catalog folder gives the Intl text alone.
 */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');

/** ISO 3166-1 alpha-2, the 249 officially assigned codes. */
const REGIONS = `AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ
BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC
EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM
HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI
LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE
NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC
SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW
TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW`.split(/\s+/);

const UNITS = [
	'kilometer',
	'meter',
	'centimeter',
	'millimeter',
	'terabyte',
	'gigabyte',
	'petabyte',
	'megabit-per-second',
	'gigabit-per-second',
	'kilometer-per-hour',
	'millisecond',
	'second',
	'minute',
	'hour',
	'day',
	'year'
];

/** Values that reach every plural category, whole and with decimals. */
const COUNTS = [0, 1, 2, 3, 4, 5, 6, 10, 11, 12, 19, 20, 21, 22, 100, 101, 102, 1000, 1e6, 0.5, 1.5, 2.25];
const MANTISSAS = [1, 1.5, 2, 3, 5, 9.04, 11, 25, 99.9, 120];

/** What `Intl` can write in this locale. */
function generated(locale) {
	const out = [];
	const number = (options, values) => {
		const f = new Intl.NumberFormat(locale, options);
		for (const v of values) out.push(f.format(v));
	};
	number({}, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
	number({ maximumFractionDigits: 3 }, [1234567.891, -42.5, 0.25, 1e9]);
	number({ minimumFractionDigits: 2, maximumFractionDigits: 2 }, [1234.5, -0.5]);
	number({ style: 'percent', maximumFractionDigits: 1 }, [0.573, 1, -0.104, 0.005]);
	const compact = { notation: 'compact', compactDisplay: 'long', maximumSignificantDigits: 3 };
	for (let e = 0; e <= 15; e++) {
		const values = MANTISSAS.map((m) => m * 10 ** e);
		number(compact, values);
	}
	for (const unit of UNITS)
		for (const unitDisplay of ['short', 'long'])
			for (const digits of [0, 2])
				number(
					{ style: 'unit', unit, unitDisplay, minimumFractionDigits: digits, maximumFractionDigits: digits },
					COUNTS
				);

	const date = (options, ms) =>
		out.push(new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options }).format(ms));
	for (let m = 0; m < 12; m++) {
		const ms = Date.UTC(2026, m, 15 + m, 13, 5);
		date({ month: 'long' }, ms);
		date({ month: 'short' }, ms);
		date({ year: 'numeric', month: 'long' }, ms);
		date({ dateStyle: 'long' }, ms);
		date(
			{
				year: 'numeric',
				month: 'short',
				day: 'numeric',
				hour: '2-digit',
				minute: '2-digit',
				hourCycle: 'h23',
				timeZoneName: 'short'
			},
			ms
		);
	}

	const list = new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' });
	out.push(list.format(['A', 'B']), list.format(['A', 'B', 'C']));

	const regions = new Intl.DisplayNames(locale, { type: 'region' });
	for (const code of REGIONS) out.push(regions.of(code) ?? '');
	return out.join('');
}

async function files(folder) {
	const entries = await readdir(folder, { recursive: true, withFileTypes: true }).catch((e) => {
		if (e.code === 'ENOENT') return [];
		throw e;
	});
	return entries
		.filter((e) => e.isFile())
		.map((e) => path.join(e.parentPath, e.name))
		.sort();
}

const sorted = (set) => [...set].sort((a, b) => a.codePointAt(0) - b.codePointAt(0)).join('');

const [code, flag] = process.argv.slice(2);
if (!code) {
	console.error('Usage: node scripts/assets/locale_text.mjs <code> [--json]');
	process.exit(1);
}
const core = new Set(generated(code));
const notes = new Set();
for (const file of await files(path.join(root, 'src/lib/i18n/locales', code))) {
	const into = path.basename(file).startsWith('info') ? notes : core;
	for (const c of await readFile(file, 'utf8')) into.add(c);
}
const panel = new Set([...notes].filter((c) => !core.has(c)));

if (flag === '--json') process.stdout.write(JSON.stringify({ core: sorted(core), panel: sorted(panel) }));
else process.stdout.write(sorted(new Set([...core, ...panel])));
