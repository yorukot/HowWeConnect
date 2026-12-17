/**
 * Values for the placeholders of Scene 05, "4,294,967,296": in its sentences, its names in the picture and
 * its notes. All of them begin with `addr`. Every number comes from `data/divide-addresses.json`; numbers
 * beyond what a JavaScript number holds exactly, such as 2¹²⁸, are written from their decimal strings with
 * `BigInt`, in the digits and groups of the visitor's language.
 */
import data from '../data/divide-addresses.json';
import type { Params, Translator } from '../i18n/translator';

const SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹';
/** A power such as 2³², the way it is written in mathematics in every language here. */
export const power = (base: number, exponent: number): string =>
	`${base}${[...String(exponent)].map((d) => SUPERSCRIPT[Number(d)]).join('')}`;

/**
 * An exact integer in the groups of the language, from its decimal string. A space of no width follows
 * each separator of groups, so that a number of 39 digits may break across lines.
 */
export function exact(t: Translator, decimal: string, breakable = false): string {
	const parts = new Intl.NumberFormat(t.format.locale).formatToParts(BigInt(decimal));
	return parts.map((p) => (breakable && p.type === 'group' ? `${p.value}​` : p.value)).join('');
}

/** log2 of an exact power of two given as a decimal string. */
export function log2(decimal: string): number {
	const n = BigInt(decimal);
	const bits = n.toString(2).length - 1;
	if (n !== 1n << BigInt(bits)) throw new Error(`not a power of two: ${decimal}`);
	return bits;
}

const step = (prefix: string) => data.ipv6.steps.find((s) => s.prefix === prefix)!;
const exhausted = (id: string) => data.exhaustion.find((e) => e.id === id)!.date;
const capitalised = (id: string) => id.charAt(0).toUpperCase() + id.slice(1);

export function addressParams(t: Translator): Params {
	const f = t.format;
	const { total, registered, notPublic, free, categories: c, registries, history: h } = data;
	const share = (value: number, digits = 1) => f.percent(value / total.value, digits);
	const perPerson = (code: 'US' | 'VN') => {
		const { registered, population } = data.countries[code];
		return f.number(registered / population, 2);
	};
	const [firstYear, firstMonth] = h.first.split('-').map(Number) as [number, number];
	const [lastYear, lastMonth] = h.last.split('-').map(Number) as [number, number];
	const prefix = (p: string) => `/${f.year(Number(p.slice(1)))}`;
	const v6 = data.ipv6;
	const { adoption } = data;
	const days = (Date.parse(adoption.period.end) - Date.parse(adoption.period.start)) / 86_400_000 + 1;
	const params: Params = {
		addrTotal: f.number(total.value),
		addrPower32: power(2, log2(String(total.value))),
		addrBits: f.number(data.bits.value),
		addrBlock: f.number(data.slash8.value),
		addrCell: f.number(data.cell.value),
		addrOrder: f.number(data.order),
		addrSide: f.number(2 ** data.order),
		addrBlocks: f.number(total.value / data.slash8.value),
		addrNotPublic: f.number(notPublic.value),
		addrNotPublicShare: share(notPublic.value),
		addrRegistered: f.number(registered.value),
		addrRegisteredShare: share(registered.value),
		addrFree: f.number(free.value),
		addrFreeShare: share(free.value, 2),
		addrMulticast: f.number(c.multicast.value),
		addrFuture: f.number(c['future-use'].value),
		addrPrivate: f.number(c.private.value),
		addrLoopback: f.number(c.loopback.value),
		addrThisNetwork: f.number(c['this-network'].value),
		addrShared: f.number(c.shared.value),
		addrLinkLocal: f.number(c['link-local'].value),
		addrDocumentation: f.number(c.documentation.value + c.benchmarking.value),
		addrRirReserved: f.number(c['rir-reserved'].value),
		addrIanaHeld: f.number(c['iana-available'].value),
		addrHistoryFirst: f.month(firstYear, firstMonth),
		addrHistoryLast: f.month(lastYear, lastMonth),
		addrGiven: f.number(h.given),
		addrLegacy: f.number(h.legacy),
		addrToRegistries: f.number(Object.values(h.toRegistries).reduce((a, b) => a + b, 0)),
		addrReservedBlocks: f.number(h.reserved),
		addrDate: f.date(data.registriesDate),
		addrChecked: f.date(data.checked),
		addrCountries: f.number(data.countriesWithRegistered),
		addrUs: f.number(data.us.registered),
		addrUsShare: f.percent(data.usShare.value, 1),
		addrUsPerPerson: perPerson('US'),
		addrWorldPerPerson: f.number(data.perPersonWorld.value, 2),
		addrDod: f.number(data.dod.registered),
		addrDodWhole: f.number(data.dod.wholeSlash8),
		addrDodChecked: f.number(data.dod.checkedRecords),
		addrHoldersChecked: f.number(data.holdersChecked),
		addrApple: f.number(data.apple.registered),
		addrAppleBlock: data.apple.block,
		addrAppleMore: f.number(data.apple.registered - data.vietnam.registered),
		addrVn: f.number(data.vietnam.registered),
		addrVnPeople: f.large(data.vietnam.population, 3),
		addrVnPerPerson: perPerson('VN'),
		addrFour: f.number(data.four.registered),
		addrFourPeople: f.large(data.four.population, 3),
		addrAmazon: f.number(data.amazon.registered),
		addrAmazonLarge: f.large(data.amazon.registered, 3),
		addrGb: f.number(data.uk.registered),
		addrAfrinic: f.number(data.afrinic.value),
		addrV6Bits: f.number(v6.bits),
		addrV6Total: exact(t, v6.total, true),
		addrV6Power: power(2, log2(v6.total)),
		addrV6Spaces: exact(t, v6.ipv4Spaces, true),
		addrV6SpacesPower: power(2, log2(v6.ipv4Spaces)),
		addrV64: exact(t, v6.slash64),
		addrV64Power: power(2, log2(v6.slash64)),
		addrV64Spaces: exact(t, v6.slash64Spaces),
		addrV80Spaces: exact(t, step('/80').ipv4Spaces),
		addrP96: prefix('/96'),
		addrP80: prefix('/80'),
		addrP64: prefix('/64'),
		addrV6Handed: f.percent(v6.registeredShare, 4),
		addrV6Unicast: v6.globalUnicast,
		addrV6World: f.percent(adoption.world / 100, 2),
		addrV6Fr: f.percent(adoption.examples.FR / 100, 1),
		addrV6In: f.percent(adoption.examples.IN / 100, 1),
		addrV6Tw: f.percent(adoption.examples.TW / 100, 1),
		addrV6Ng: f.percent(adoption.examples.NG / 100, 1),
		addrV6Et: f.percent(adoption.examples.ET / 100, 1),
		addrV6Later: f.percent(adoption.worldLater / 100, 2),
		addrV6Start: f.date(adoption.period.start),
		addrV6End: f.date(adoption.period.end),
		addrV6Days: f.number(days),
		addrV6Economies: f.number(adoption.economies),
		addrV6LowSample: f.number(adoption.lowSample),
		addrV6RussiaSamples: f.number(adoption.russiaSamples),
		addrV6Attribution: adoption.attribution,
		addrHomeNetwork: data.private.home,
		addrSharedPrefix: data.private.shared
	};
	for (const [id, { value }] of Object.entries(registries)) params[`addrRegistry${capitalised(id)}`] = f.number(value);
	for (const { id, date } of data.exhaustion) {
		const name = `addrOut${id.split('-').map(capitalised).join('')}`;
		params[name] = f.date(date);
		// The year alone, for names on the picture, which must be short on a phone.
		params[`${name}Year`] = f.year(Number(date.slice(0, 4)));
	}
	params.addrOutFirst = f.date(exhausted('apnic'));
	params.addrOutLast = f.date(exhausted('lacnic-out'));
	return params;
}

/** The values for a sentence of this scene, or nothing for those of other scenes. */
export const addressCueParams = (t: Translator, key: string): { params: Params } | undefined =>
	key.startsWith('addresses.') ? { params: addressParams(t) } : undefined;
