import { readdirSync, readFileSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import data from '#lib/data/divide-addresses.json';
import { addressParams, exact, log2, power } from '#lib/divide/address-values.ts';
import { CELLS, cellPlaces, readAddressMap } from '#lib/divide/address-map.ts';
import { ADDRESSES_STILL, blendAddresses } from '#lib/divide/addresses.ts';
import { addressNumber, d2xy, parsePrefix, prefixRect, SIDE, xy2d } from '#lib/divide/hilbert.ts';
import { en } from '#lib/i18n/locales/en/index.ts';
import {
	cues as addressCues,
	info as addressInfo,
	scenes,
	ui as addressUi
} from '#lib/i18n/locales/en/divide/addresses.ts';
import { interpolate, Translator } from '#lib/i18n/translator.ts';
import type { CueKey } from '#lib/i18n/types.ts';
import { ADDRESS_PLACES, ADDRESSES } from '#lib/tour/divide-addresses.ts';
import { hub } from '#lib/tour/divide-common.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { SEQUENCE } from '#lib/tour/sequence.ts';
import { cueParams, infoParams, nameParams } from '#lib/ui/values.ts';
import { cameraPosition } from '#lib/world/pose.ts';
import { EARTH_RADIUS } from '#lib/physics/facts.ts';
import { expectChain, expectSame, expectSteps } from '../support/divide-steps';

vi.setConfig({ testTimeout: 60_000 });

const english = new Translator('en', 'ltr', en);
const frames = [makeFrame(1440, 900), makeFrame(390, 844), makeFrame(844, 390), makeFrame(768, 1024)];
const RESEARCH = 'data/processed/part-08/addresses';
const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

const map = () => {
	const bytes = gunzipSync(readFileSync('static/data/divide/addresses/ipv4-map.bin'));
	return readAddressMap(
		bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
	);
};

describe('the Hilbert curve of the map of addresses', () => {
	const vectors = json(`${RESEARCH}/hilbert-test-vectors.json`) as {
		points: { address: string; index: number; x: number; y: number }[];
		prefixes: { prefix: string; x: number; y: number; width: number; height: number }[];
	};

	it('places every test point where the research does, both ways', () => {
		expect(vectors.points.length).toBeGreaterThan(20);
		for (const p of vectors.points) {
			expect(addressNumber(p.address), p.address).toBe(p.index);
			expect(d2xy(SIDE, p.index), p.address).toEqual([p.x, p.y]);
			expect(xy2d(SIDE, p.x, p.y), p.address).toBe(p.index);
		}
	});

	it('draws every test prefix as the research does', () => {
		for (const p of vectors.prefixes)
			expect(prefixRect(parsePrefix(p.prefix)), p.prefix).toEqual({
				x: p.x,
				y: p.y,
				width: p.width,
				height: p.height
			});
	});

	it('keeps neighbouring addresses neighbours, and blocks /8 and /16 squares', () => {
		for (const d of [0, 1, 255, 65535, 65536, 2 ** 24 - 1, 2 ** 31, 2 ** 32 - 2]) {
			const [a, b] = [d2xy(SIDE, d), d2xy(SIDE, d + 1)];
			expect(Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]), String(d)).toBe(1);
		}
		for (const k of [0, 17, 127, 255]) {
			const [x, y] = d2xy(16, k);
			expect(prefixRect(parsePrefix(`${k}.0.0.0/8`))).toEqual({
				x: x * 4096,
				y: y * 4096,
				width: 4096,
				height: 4096
			});
		}
		expect(() => parsePrefix('10.0.0.1/8')).toThrow();
	});
});

describe('the shipped map of IPv4', () => {
	const m = map();

	it('sums to the totals of the research, and to 2³²', () => {
		const summary = json(`${RESEARCH}/ipv4-summary.json`);
		expect(m.header.cells * 65536).toBe(2 ** 32);
		const registered = m.planes.registered as Uint32Array;
		expect(registered.length).toBe(CELLS);
		expect(registered.reduce((a, b) => a + b, 0)).toBe(data.registered.value);
		expect(Object.values(m.header.sums.categories).reduce((a, b) => a + b, 0)).toBe(2 ** 32);
		const text = JSON.stringify(summary);
		for (const value of [data.registered.value, data.notPublic.value, data.free.value])
			expect(text, String(value)).toContain(String(value));
	});

	it('has as many cells of a highlighted set as its total needs, and no more', () => {
		// Shares are rounded up to 1/255 of a cell: drawn, they are never less than the truth.
		const sum = (id: 'us' | 'vn' | 'four' | 'gb' | 'amazon' | 'dod') =>
			(m.planes[id] as Uint8Array).reduce((a, b) => a + (b / 255) * 65536, 0);
		const truth = {
			us: data.us.registered,
			vn: data.vietnam.registered,
			four: data.four.registered,
			gb: data.uk.registered,
			amazon: data.amazon.registered,
			dod: data.dod.registered
		};
		for (const [id, value] of Object.entries(truth)) {
			const drawn = sum(id as keyof typeof truth);
			expect(drawn, id).toBeGreaterThanOrEqual(value * 0.999);
			expect(drawn, id).toBeLessThan(value * 1.02 + 65536 * 300);
		}
	});

	it('names the colours of history on blocks of the right kind', () => {
		expect(m.header.slash8.kind[ADDRESS_PLACES.LEGACY_BLOCK]).toBe('legacy');
		for (const [id, n] of Object.entries(data.lastSlash8)) expect(m.header.slash8.kind[n], id).toBe(id);
		for (const id of ['arin', 'ripencc', 'apnic', 'lacnic', 'afrinic'] as const)
			expect(m.header.slash8.kind[data.anchors[id]], id).toBe(id);
	});

	it('puts every cell in one place of the picture', () => {
		const places = cellPlaces();
		expect(new Set(places).size).toBe(CELLS);
		const [x, y] = d2xy(256, 17 * 256);
		expect(places[17 * 256]).toBe(y * 256 + x);
	});
});

describe('the numbers of "4,294,967,296"', () => {
	it('divide the space into categories that cover it once', () => {
		const sum = Object.values(data.categories).reduce((a, c) => a + c.value, 0);
		expect(sum).toBe(2 ** 32);
		expect(data.total.value).toBe(2 ** 32);
		const unicast = ['registered', 'rir-reserved', 'rir-available', 'iana-available'] as const;
		const pub = unicast.reduce((a, id) => a + data.categories[id].value, 0);
		expect(pub + data.notPublic.value).toBe(2 ** 32);
		expect(data.notPublic.value).toBe(592_709_632);
		expect(data.free.value).toBe(data.categories['rir-available'].value);
		expect(Object.values(data.registries).reduce((a, r) => a + r.value, 0)).toBe(data.registered.value);
	});

	it('put Apple slightly above Viet Nam, and say so with care', () => {
		expect(data.apple.registered).toBe(16_777_984);
		expect(data.vietnam.registered).toBe(16_505_344);
		const margin = data.apple.registered / data.vietnam.registered - 1;
		expect(margin).toBeGreaterThan(0);
		expect(margin).toBeLessThan(0.02);
		expect(addressCues['addresses.apple']).toMatch(/slightly more/);
		expect(data.four.registered).toBe(11_312_192);
		expect(data.four.registered).toBeLessThan(data.apple.registered);
		expect(data.amazon.atLeast).toBe(true);
		expect(data.amazon.registered).toBeGreaterThan(data.uk.registered);
		expect(addressCues['addresses.amazon']).toMatch(/at least/);
		expect(data.dod.countriesWithMore).toEqual(['US', 'CN']);
		const all = JSON.stringify([addressUi, addressCues, scenes, addressInfo]);
		expect(all).not.toMatch(/\b(owns|owned|owner|owners)\b/i);
		expect(all).not.toMatch(/times as many/i);
	});

	it('writes the sizes of IPv6 exactly, in every language of the site', () => {
		expect(data.ipv6.total).toBe((2n ** 128n).toString());
		expect(data.ipv6.ipv4Spaces).toBe((2n ** 96n).toString());
		expect(data.ipv6.slash64).toBe((2n ** 64n).toString());
		expect(log2(data.ipv6.total)).toBe(128);
		expect(power(2, 128)).toBe('2¹²⁸');
		expect(exact(english, data.ipv6.total)).toBe('340,282,366,920,938,463,463,374,607,431,768,211,456');
		expect(exact(english, data.ipv6.total, true).replaceAll('​', '')).toBe(
			'340,282,366,920,938,463,463,374,607,431,768,211,456'
		);
		for (const locale of ['es', 'ja', 'zh-TW']) {
			const words = new Translator(locale, 'ltr', en);
			const digits = exact(words, data.ipv6.total).replace(/\D/g, '');
			expect(digits, locale).toBe((2n ** 128n).toString());
		}
		expect(data.ipv6.registeredShare).toBeCloseTo(0.000116, 6);
	});

	it('gives every placeholder of the scene a value', () => {
		const params = addressParams(english);
		const texts = [
			...Object.values(addressCues),
			...Object.entries(addressUi)
				.filter(([id]) => !id.startsWith('atlas.'))
				.map(([, text]) => text),
			...addressInfo.flatMap((s) => JSON.stringify(s.blocks).match(/\{\w+\}/g) ?? [])
		];
		for (const text of texts)
			for (const [, name] of text.matchAll(/\{(\w+)\}/g))
				expect(params, `${name} in ${text}`).toHaveProperty(name!);
		for (const id of Object.keys(addressCues)) {
			const { params } = cueParams(english, id as CueKey);
			expect(interpolate(en.narrative.cues[id as CueKey] as string, params), id).not.toMatch(/\{\w+\}/);
		}
		const names = nameParams(english);
		for (const [id, text] of Object.entries(addressUi).filter(([id]) => !id.startsWith('atlas.')))
			expect(interpolate(text, names), id).not.toMatch(/\{\w+\}/);
		const notes = infoParams(english);
		for (const section of addressInfo)
			expect(interpolate(JSON.stringify(section.blocks), notes), section.id).not.toMatch(/\{\w+\}/);
		expect(params.addrTotal).toBe('4,294,967,296');
		expect(params.addrV6Attribution).toBe('(C) APNIC Pty/Ltd');
	});

	it('takes IPv6 adoption from APNIC Labs, marking the uncertain economies', () => {
		const layer = json('static/data/divide/atlas/ipv6.json');
		expect(layer.attribution).toBe('(C) APNIC Pty/Ltd');
		expect(layer.periodDates).toEqual(['2026-10-17', '2026-11-15']);
		expect(layer.world).toBe(44.41);
		expect(data.adoption.world).toBe(44.41);
		expect(layer.values.TWN).toBe(62.4);
		expect(layer.states.RUS).toBe('few');
		for (const [key, state] of Object.entries(layer.states))
			if (state === 'none') expect(layer.values[key], key).toBeNull();
		expect(addressCues['addresses.capable']).toMatch(/Internet users/);
		expect(JSON.stringify(addressCues)).not.toMatch(/traffic|of (all )?people/);
	});
});

describe('the steps of "4,294,967,296"', () => {
	it('stand together in the tour', () => {
		const at = SEQUENCE.findIndex((s) => s.id === ADDRESSES[0]!.id);
		expect(at).toBeGreaterThan(0);
		expect(SEQUENCE.slice(at, at + ADDRESSES.length).map((s) => s.id)).toEqual(ADDRESSES.map((s) => s.id));
		for (const step of ADDRESSES) {
			expect(step.packs, step.id).toContain('divide-addresses');
			expect(scenes, step.id).toHaveProperty(step.id);
		}
	});

	it('stop at finished pictures, in order, with every sentence in one of them', () =>
		expectSteps(ADDRESSES, 'networks'));

	// A name on the picture is looked up under the chapter of its step (see `engine/experience.ts`).
	it('have a name in English for every thing they point at', () => {
		for (const step of ADDRESSES)
			for (const mark of step.marks ?? [])
				expect(en.ui, `${step.id} ${mark.id}`).toHaveProperty([`${step.chapter}.${mark.id}`]);
	});

	it('begin and end at the picture between scenes', () => {
		for (const frame of frames) {
			expectSame(ADDRESSES[0]!.compose(0, frame), hub(frame), `start ${frame.width}`);
			const last = ADDRESSES.at(-1)!;
			expectSame(last.compose(last.duration, frame), hub(frame), `end ${frame.width}`);
		}
	});

	it('meet one another', () => expectChain(ADDRESSES, frames));

	it('keep the camera outside the Earth and the square from sliding while it is seen', () => {
		const out = { ...ADDRESSES_STILL };
		for (const frame of frames)
			for (const step of ADDRESSES)
				for (let t = 0; t <= step.duration; t += 0.1) {
					const moment = step.compose(t, frame);
					expect(cameraPosition(moment.pose, new Vector3()).length(), `${step.id} ${t}`).toBeGreaterThan(
						EARTH_RADIUS
					);
					const a = moment.divide!.addresses;
					if (a.presence > 0) expect(a.side, `${step.id} ${t}`).toBeGreaterThan(0);
				}
		const [a, b] = [ADDRESSES[1]!.compose(1, frames[0]!).divide!.addresses, { ...ADDRESSES_STILL }];
		blendAddresses(b, a, 0.5, out);
		expect([out.x, out.y, out.z, out.side]).toEqual([a.x, a.y, a.z, a.side]);
	});
});

describe('what is shipped', () => {
	it('holds no rows of the registries, only sums', () => {
		const files: string[] = [];
		const walk = (dir: string) => {
			for (const name of readdirSync(dir)) {
				const path = `${dir}/${name}`;
				if (statSync(path).isDirectory()) walk(path);
				else files.push(path);
			}
		};
		walk('static');
		const opaque = json(`${RESEARCH}/ipv4-holders.json`).holders.map((h: { opaqueId: string }) => h.opaqueId);
		const dotted = /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g;
		for (const path of files) {
			if (!/\.(json|csv|txt|bin|tsv)$/.test(path)) continue;
			let text = readFileSync(path);
			if (text[0] === 0x1f && text[1] === 0x8b) text = gunzipSync(text);
			const s = text.toString('latin1');
			expect((s.match(dotted) ?? []).length, path).toBeLessThan(20);
			for (const id of opaque) expect(s.includes(id), `${path} ${id}`).toBe(false);
			expect(s, path).not.toMatch(/\|(ipv4|asn|ipv6)\|/);
		}
		expect(files).toContain('static/data/divide/addresses/ipv4-map.bin');
		expect(readdirSync('static/data/divide/addresses')).toEqual(['ipv4-map.bin']);
		expect(statSync('static/data/divide/addresses/ipv4-map.bin').size).toBeLessThan(60_000);
	});
});
