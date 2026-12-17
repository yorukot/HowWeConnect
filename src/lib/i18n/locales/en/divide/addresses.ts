/** English text of Part 08, Scene 05, "4,294,967,296". Keys: `ui` interface and figures, `cues` sentences, `scenes` descriptions for screen readers. */
import type { InfoSection } from '../../../types';

export const ui = {
	// Numbers beside the picture.
	'addresses.figure.placed': 'Addresses on the curve',
	'addresses.figure.not-public': 'Not for public use',
	'addresses.figure.not-public-share': 'Share of all IPv4 addresses',
	'addresses.figure.given': 'Blocks /8 given out by IANA',
	'addresses.figure.registry-arin': 'ARIN, North America',
	'addresses.figure.registry-ripencc': 'RIPE NCC, Europe, Middle East, Central Asia',
	'addresses.figure.registry-apnic': 'APNIC, Asia and the Pacific',
	'addresses.figure.registry-lacnic': 'LACNIC, Latin America and the Caribbean',
	'addresses.figure.registry-afrinic': 'AFRINIC, Africa',
	'addresses.figure.us': 'Registered to holders in the United States',
	'addresses.figure.us-share': 'Share of all registered addresses',
	'addresses.figure.dod': 'US Department of Defense, several registry records',
	'addresses.figure.apple': 'Apple Inc., all its records',
	'addresses.figure.vn': 'Viet Nam, all holders',
	'addresses.figure.four': 'Pakistan, Nigeria, Bangladesh and Ethiopia, all holders',
	'addresses.figure.amazon': 'Amazon, at least (two holder records)',
	'addresses.figure.gb': 'United Kingdom, all holders',
	'addresses.figure.free': 'Still free at the registries',
	'addresses.figure.private': 'Private addresses, reused in every network',
	'addresses.figure.spaces': 'Whole IPv4 spaces in the square',
	'addresses.figure.v6-world': 'World: Internet users able to use IPv6',
	// Names in the picture.
	'networks.addresses-first': '0.0.0.0',
	'networks.addresses-last': '255.255.255.255',
	'networks.addresses-public': 'For public use',
	'networks.addresses-multicast': 'Multicast',
	'networks.addresses-future': 'Reserved for future use',
	'networks.addresses-private': 'Private networks',
	'networks.addresses-loopback': 'Loopback',
	'networks.addresses-this': '“This network”',
	'networks.addresses-shared': 'Shared by carrier-grade NAT',
	'networks.addresses-legacy': 'To single organizations',
	'networks.addresses-arin': 'ARIN',
	'networks.addresses-ripencc': 'RIPE NCC',
	'networks.addresses-apnic': 'APNIC',
	'networks.addresses-lacnic': 'LACNIC',
	'networks.addresses-afrinic': 'AFRINIC',
	'networks.addresses-us': 'United States',
	'networks.addresses-dod': 'US Department of Defense',
	'networks.addresses-apple': 'Apple, {addrAppleBlock}',
	'networks.addresses-vn': 'Viet Nam, all its blocks side by side',
	'networks.addresses-four': 'Pakistan, Nigeria, Bangladesh, Ethiopia, side by side',
	'networks.addresses-amazon': 'Amazon',
	'networks.addresses-gb': 'United Kingdom',
	'networks.addresses-out-arin': 'ARIN: pool empty, {addrOutArinYear}',
	'networks.addresses-out-ripencc': 'RIPE NCC: last allocation, {addrOutRipenccOutYear}',
	'networks.addresses-out-apnic': 'APNIC: rationing from {addrOutApnicYear}',
	'networks.addresses-out-lacnic': 'LACNIC: last block reserved, {addrOutLacnicOutYear}',
	'networks.addresses-out-afrinic': 'AFRINIC: rationing from {addrOutAfrinic1Year}',
	'networks.illustrative-addresses-home': 'One home network,\nmade up for the picture',
	'networks.addresses-device-0': 'Router, 192.168.1.1',
	'networks.addresses-device-1': 'Laptop',
	'networks.addresses-device-2': 'Phone',
	'networks.addresses-device-3': 'Television',
	'networks.addresses-v4': 'All of IPv4',
	'networks.addresses-v6-fr': 'France {addrV6Fr}',
	'networks.addresses-v6-in': 'India {addrV6In}',
	'networks.addresses-v6-tw': 'Taiwan {addrV6Tw}',
	'networks.addresses-v6-ng': 'Nigeria {addrV6Ng}',
	'networks.addresses-v6-et': 'Ethiopia {addrV6Et}',
	'networks.addresses-v6-ru': 'Russia: few samples',
	// The legend of the countries.
	'atlas.ipv6.title': 'Internet users able to use IPv6',
	'atlas.ipv6.unit': '{value} %',
	'atlas.ipv6.few': 'Few samples',
	'atlas.ipv6.note': '(C) APNIC Pty/Ltd'
} as const;

export const cues = {
	'addresses.need': 'Networks need addresses to reach one another. Every device on a network has one.',
	'addresses.count': '[[{addrTotal}]]',
	'addresses.exist': 'That’s how many IPv4 addresses exist.',
	'addresses.curve':
		'Here are all {addrPower32} of them, on one line that folds through the square. Neighboring addresses stay together, so each block of {addrBlock} is a square.',
	'addresses.public': 'And not all of them are available for public use.',
	'addresses.reserved':
		'{addrNotPublicShare} are set aside: for private networks, for multicast, for a computer to reach itself, for the future.',
	'addresses.history':
		'From {addrHistoryFirst} to {addrHistoryLast}, IANA gave the space out in blocks of {addrBlock}: at first to single organizations, then to five regional registries.',
	'addresses.registries':
		'Today the registries hold it for their regions and register it to networks there. Registered does not mean used.',
	'addresses.uneven': 'These addresses weren’t distributed evenly.',
	'addresses.us':
		'Holders in the United States have {addrUsShare} of all registered addresses: {addrUsPerPerson} for each person there, against {addrWorldPerPerson} for each person in the world.',
	'addresses.dod':
		'The US Department of Defense alone, in several registry records, holds {addrDod}. Only the United States and China have more.',
	'addresses.question': 'Can one company hold more IPv4 addresses than an entire country?',
	'addresses.apple':
		'Apple’s one block, {addrAppleBlock}, holds slightly more addresses than all holders in Viet Nam together, a country of {addrVnPeople} people.',
	'addresses.four':
		'It is also more than everything registered in Pakistan, Nigeria, Bangladesh and Ethiopia, home to {addrFourPeople} people.',
	'addresses.amazon':
		'Amazon holds at least {addrAmazonLarge}: more than all the organizations of the United Kingdom together.',
	'addresses.out': 'What happens when the available addresses run out?',
	'addresses.pools':
		'IANA gave out its last blocks on {addrOutIana}. The registries then rationed theirs, from {addrOutFirst}; the last registry reserved its last block on {addrOutLast}.',
	'addresses.sharing': 'The network keeps working because addresses are shared.',
	'addresses.nat':
		'Inside a home, devices take private addresses like these, which every home reuses. The router lets them all reach the Internet through one public address.',
	'addresses.v6': 'IPv6 gives us {addrV6Bits} bits.',
	'addresses.v6-96': 'This whole square, all of IPv4, is the size of one small block of IPv6, a {addrP96}.',
	'addresses.v6-80': 'A {addrP80} holds {addrV80Spaces} squares like it.',
	'addresses.v6-64':
		'A {addrP64}, the usual block for one single network, holds {addrV64Power} addresses: {addrV64Spaces} times all of IPv4.',
	'addresses.v6-all': 'All of IPv6: {addrV6Power}, or {addrV6Total} addresses.',
	'addresses.v6-handed': 'So far the registries have handed out {addrV6Handed} of them.',
	'addresses.v6-imagine': 'The difference is difficult to imagine.',
	'addresses.transition': 'The transition is still happening.',
	'addresses.capable':
		'In the {addrV6Days} days to {addrV6End}, {addrV6World} of the Internet users that APNIC Labs measured could use IPv6.',
	'addresses.nobody': 'And an address, however many there are, brings nobody online.'
} as const;

export const scenes = {
	ipv4: 'The camera moves from the Earth to a square that stands in space beside it. A line fills the square from its top left corner, folding back and forth, while a counter runs up to the number of all IPv4 addresses. Then the line is drawn coarsely, through a grid of smaller squares, each a block of addresses.',
	reserved:
		'The square takes colors by what the addresses are for. Most of it is for public use. A large square at the top, right of the middle, is multicast, the one beside it in the corner is reserved for future use, and smaller squares are private networks, loopback and “this network”.',
	registries:
		'The blocks of the square fill in the order in which IANA gave them out, from the early 1990s until IANA ran out, first in grey for single organizations, then in the colors of the five regional registries. Then the square shows which registry holds each part today.',
	uneven:
		'Everything registered to holders in the United States stands out in blue, a large part of the square. Inside it, whole blocks and many smaller pieces of the US Department of Defense turn dark.',
	holders:
		'Apple’s single block stands out as one square. The many small blocks of Viet Nam light up, scattered over the square, and beside Apple’s block they are gathered into one square of the same number of addresses, almost as large. Then the same for Pakistan, Nigeria, Bangladesh and Ethiopia together: a smaller square. Then Amazon’s blocks beside those of the United Kingdom.',
	exhaustion:
		'The last five blocks that IANA gave out are outlined, one for each registry, with the year in which each began to ration or gave out its last addresses. The few addresses still free light up. Then the private ranges light up and the camera zooms into one of them, down to single addresses of one home network: a router and three devices.',
	ipv6: 'The square of all IPv4 addresses shrinks into the corner of a larger square, one block of IPv6, then into ever larger ones, until the whole of IPv6 is reached and one IPv4 space is far too small to be seen.',
	'ipv6-adoption':
		'The camera returns to the Earth, where countries are colored by the share of their Internet users that can use IPv6: high in France and India, low in much of Africa. Then the colors fade and the people of the world are there again.'
} as const;

export const info: readonly InfoSection[] = [
	{
		id: 'divide-addresses',
		title: 'The map of all IPv4 addresses',
		blocks: [
			{
				p: 'An IPv4 address is a number of {addrBits} bits, usually written as four numbers from 0 to 255. There are {addrPower32} of them: {addrTotal}.'
			},
			{
				p: 'The square holds all of them, one position for each, on a Hilbert curve of order {addrOrder}: a line through {addrSide} × {addrSide} positions that never jumps. The address read as a whole number is the position along the line. 0.0.0.0 is at the top left, 255.255.255.255 at the top right. Because the line never jumps, a block of addresses that share their first bits is a compact shape: a block of {addrBlock} (a /8) is a square, and so is every block whose prefix has an even number of bits. Blocks with an odd number are two squares side by side.'
			},
			{
				p: 'No address is stored. Where any address lies follows from arithmetic, and the page checks it against test points of our data work. The colors come from one table of the registries with one value for each block of {addrCell} addresses (a /16), the smallest square you see from afar. Inside such a square the table says how many addresses belong to each kind, registry or country, but not where they lie; shares inside a square are drawn as a part of it filled in curve order.'
			},
		]
	},
	{
		id: 'divide-addresses-kinds',
		title: 'What the addresses are for',
		blocks: [
			{
				p: 'IANA keeps a registry of addresses with special purposes, set by standards (RFCs). Where these overlap, the most specific entry counts. We add the blocks /8 that IANA’s own table reserves: multicast and the former class E. [IANA special-purpose registry](source:iana-ipv4-special-registry). [IANA IPv4 address space](source:iana-ipv4-address-space).'
			},
			{
				table: [
					['Multicast, 224.0.0.0/4: one sender, many receivers', '{addrMulticast}'],
					['Reserved for future use, 240.0.0.0/4 (former class E)', '{addrFuture}'],
					['Private networks: 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16', '{addrPrivate}'],
					['“This network”, 0.0.0.0/8', '{addrThisNetwork}'],
					['Loopback, 127.0.0.0/8: a computer reaching itself', '{addrLoopback}'],
					['Shared by carrier-grade NAT, 100.64.0.0/10', '{addrShared}'],
					['Link local, 169.254.0.0/16', '{addrLinkLocal}'],
					['Documentation and benchmarking', '{addrDocumentation}'],
					['All not for public use', '{addrNotPublic}']
				]
			},
			{
				p: 'That is {addrNotPublicShare} of all addresses. The rest, {addrRegistered} registered to holders and a little more kept by the registries ({addrRirReserved} reserved, {addrFree} free) and by IANA ({addrIanaHeld}), is for public use. Public does not mean used: no source counts the addresses that are in use.'
			},
			{
				sources: [
					'iana-ipv4-special-registry',
					'iana-ipv4-address-space'
				]
			}
		]
	},
	{
		id: 'divide-addresses-history',
		title: 'How the space was given out',
		blocks: [
			{
				p: 'IANA gave out the space in blocks /8 of {addrBlock} addresses. Its table gives each block a date from {addrHistoryFirst} to {addrHistoryLast}. {addrLegacy} blocks went out before the regional registries existed, to single organizations or for them; most are now administered by a registry. {addrToRegistries} went to the five registries. {addrReservedBlocks} are reserved. [IANA IPv4 address space](source:iana-ipv4-address-space).'
			},
			{
				p: 'The picture of history uses IANA’s dates. For the oldest blocks the date in IANA’s table can be later than the first use of the block. The dates in the registries’ own records are no clean history either: after a transfer they can be the date of the transfer.'
			},
			{
				p: 'What the registries hold today, {addrDate}, counted from their published files. Registered means allocated or assigned to a holder. [ARIN](source:arin-delegated-extended-2026-12-16), [RIPE NCC](source:ripencc-delegated-extended-2026-12-16), [APNIC](source:apnic-delegated-extended-2026-12-16), [LACNIC](source:lacnic-delegated-extended-2026-12-16), [AFRINIC](source:afrinic-delegated-extended-2026-12-16).'
			},
			{
				table: [
					['ARIN, North America', '{addrRegistryArin}'],
					['RIPE NCC, Europe, the Middle East and Central Asia', '{addrRegistryRipencc}'],
					['APNIC, Asia and the Pacific', '{addrRegistryApnic}'],
					['LACNIC, Latin America and the Caribbean', '{addrRegistryLacnic}'],
					['AFRINIC, Africa', '{addrRegistryAfrinic}']
				]
			},
			{
				p: 'From afar, each block of {addrCell} addresses takes the color of the registry that holds most of it.'
			},
			{
				sources: [
					'arin-delegated-extended-2026-12-16',
					'ripencc-delegated-extended-2026-12-16',
					'apnic-delegated-extended-2026-12-16',
					'lacnic-delegated-extended-2026-12-16',
					'afrinic-delegated-extended-2026-12-16'
				]
			}
		]
	},
	{
		id: 'divide-addresses-uneven',
		title: 'Registered by country',
		blocks: [
			{
				p: 'Each record of a registry names the country of its holder. We add up the registered addresses of each country: {addrCountries} economies have some. Holders in the United States have {addrUs}, {addrUsShare} of all registered addresses. Per person that is {addrUsPerPerson}; in the world {addrWorldPerPerson}, with the population of 2026 from the United Nations. [UN World Population Prospects 2024](source:un-wpp-2024-countries).'
			},
			{
				p: 'The country is where the holder is registered. It is not where the addresses are used, and it is not where the people are who use them. Many people in Nigeria reach the Internet through addresses registered elsewhere, and many share one address. A very small economy can have many addresses per person because companies are registered there; the Seychelles are an example, so we show no values per person for such places.'
			},
			{
				p: 'The US Department of Defense (several registry records): ARIN files them under one holder identifier, with records of four registrants, DNIC (the Department’s network information center), HEADQU-3 (the Army), NNICN-1 (the Navy) and UNOC (the Marine Corps). Together they hold {addrDod} addresses, among them {addrDodWhole} whole blocks /8. Only the United States as a whole and China have more; that stays true when only the records of DNIC itself are counted. We checked {addrDodChecked} of the records one by one in the registry’s lookup service (RDAP), every whole block among them. [RDAP lookups](source:rir-rdap-2026-12-17).'
			},
			{
				sources: [
					'un-wpp-2024-countries',
					'rir-rdap-2026-12-17'
				]
			}
		]
	},
	{
		id: 'divide-addresses-holders',
		title: 'One company and whole countries',
		blocks: [
			{
				p: 'The files of the registries give each record an opaque identifier. Their format says that all records with the same one are registered to the same holder. We summed the addresses of each identifier and looked up the largest {addrHoldersChecked} in the registries’ lookup service (RDAP): the largest record, every record of a whole block /8, and a few more at random. A holder is named only where all samples agree, or, as for the Department of Defense, where they name parts of one organization. The country totals come from the same files of the same day, so both sides are “registered” and nothing else.'
			},
			{
				table: [
					['Apple Inc., {addrAppleBlock} and small blocks, all its records checked', '{addrApple}'],
					['All holders in Viet Nam', '{addrVn}'],
					['All holders in Pakistan, Nigeria, Bangladesh and Ethiopia', '{addrFour}'],
					['Amazon, two holder records at ARIN, at least', '{addrAmazon}'],
					['All holders in the United Kingdom', '{addrGb}']
				]
			},
			{
				p: 'The blocks of Viet Nam, and then those of the four economies, lie scattered over the square; the picture also gathers them into one square of as many addresses beside Apple’s block. Its size is true; its place means nothing.'
			},
			{
				p: 'Apple’s lead over Viet Nam is narrow, {addrAppleMore} addresses, and true for the files of {addrDate}. The value for Amazon is a lower bound: further records of Amazon, also at other registries, are not added. Amazon’s addresses serve customers in many countries.'
			},
			{
				p: 'Some famous early blocks have changed hands. The block 3.0.0.0/8 of General Electric is Amazon’s today, and so are large parts of the blocks of MIT, DuPont, Merck and the US Postal Service. We name only holders that the registries name today. [Transfer logs](source:rir-transfer-logs-2026-12-17).'
			},
			{
				sources: [
					'rir-transfer-logs-2026-12-17'
				]
			}
		]
	},
	{
		id: 'divide-addresses-exhaustion',
		title: 'Running out, and sharing',
		blocks: [
			{
				p: 'IANA’s free pool was empty on {addrOutIana}, when it gave out its last five blocks, one to each registry. [NRO](source:nro-2011-ipv4-free-pool-depleted). Each registry then reached its own limits, as each announced them:'
			},
			{
				table: [
					['APNIC reaches its final /8; at most a /22 per member', '{addrOutApnic}'],
					['RIPE NCC starts on its last /8', '{addrOutRipenccLast}'],
					['LACNIC reaches its last /10', '{addrOutLacnicLast}'],
					['ARIN gives out the last addresses of its free pool', '{addrOutArin}'],
					['AFRINIC, exhaustion phase 1', '{addrOutAfrinic1}'],
					['RIPE NCC makes its final /22 allocation', '{addrOutRipenccOut}'],
					['AFRINIC, exhaustion phase 2', '{addrOutAfrinic2}'],
					['LACNIC reserves its last block', '{addrOutLacnicOut}']
				]
			},
			{
				p: 'Sources: [APNIC](source:apnic-2011-final-8), [RIPE NCC 2012](source:ripencc-2012-last-8), [LACNIC 2014](source:lacnic-2014-last-10), [ARIN](source:arin-2015-free-pool-zero), [AFRINIC](source:afrinic-ipv4-exhaustion-page), [RIPE NCC 2019](source:ripencc-2019-run-out), [LACNIC 2020](source:lacnic-2020-last-block). Rationing did not mean zero: on {addrDate} the registries still listed {addrFree} addresses as free, {addrFreeShare} of all. Addresses now move mainly by transfer between holders. [Geoff Huston, 2026](source:huston-ip-addresses-2025).'
			},
			{
				p: 'Many devices share one public address through network address translation (NAT). The private ranges ({addrPrivate} addresses) are reused in every home and office; the shared range {addrSharedPrefix} is reused inside the networks of providers. The home network in the picture, {addrHomeNetwork}, its router and its three devices, is made up.'
			},
			{
				sources: [
					'nro-2011-ipv4-free-pool-depleted',
					'apnic-2011-final-8',
					'ripencc-2012-last-8',
					'lacnic-2014-last-10',
					'arin-2015-free-pool-zero',
					'afrinic-ipv4-exhaustion-page',
					'ripencc-2019-run-out',
					'lacnic-2020-last-block',
					'huston-ip-addresses-2025'
				]
			}
		]
	},
	{
		id: 'divide-addresses-ipv6',
		title: 'The scale of IPv6',
		blocks: [
			{
				p: 'An IPv6 address has {addrV6Bits} bits. There are {addrV6Power} of them: {addrV6Total}. That is {addrV6SpacesPower} = {addrV6Spaces} times all of IPv4. All numbers here are exact; the page computes them with whole numbers of any length.'
			},
			{
				p: 'A block of IPv6 is named by how many bits are fixed. A {addrP96} leaves {addrBits} bits free: as many addresses as all of IPv4. A {addrP80} holds {addrV80Spaces} of them. A {addrP64} holds {addrV64Power} = {addrV64} addresses, {addrV64Spaces} times all of IPv4; a single network usually gets a {addrP64} however few devices it has.'
			},
			{
				p: 'The picture cannot draw this: from a {addrP80} on, a whole IPv4 space is smaller than a pixel. It shows the steps it can, and names the others.'
			},
			{
				p: 'Not every address is usable. Global unicast addresses come only from {addrV6Unicast}, one eighth of the space. The registries have registered {addrV6Handed} of all IPv6 to holders, counted from their files of {addrDate}. [IANA IPv6 address space](source:iana-ipv6-address-space). That is allocation, not use: a large registration says nothing about how many people reach the Internet over IPv6.'
			},
			{
				sources: [
					'iana-ipv6-address-space'
				]
			}
		]
	},
	{
		id: 'divide-addresses-adoption',
		title: 'Who can use IPv6',
		blocks: [
			{
				p: 'APNIC Labs places a small test in online advertisements, millions of them every day. The browser fetches test objects. “IPv6 capable” is the share of tested users whose browser fetched an object that exists only over IPv6. Results per economy are weighted by APNIC’s estimate of Internet users, so the world value, {addrV6World}, is an estimate for Internet users, not for all people, and not a share of traffic. [How APNIC measures](source:apnic-ipv6-method-2025).'
			},
			{
				p: 'The map uses the {addrV6Days} days from {addrV6Start} to {addrV6End}. In the days after that, the measurement for China broke: its share fell steeply for two weeks while its sample stayed large, which we cannot explain. The next window of the same length gives {addrV6Later} for the world. [APNIC Labs](source:apnic-labs-ipv6-2026-11-15).'
			},
			{
				p: '{addrV6LowSample} of the {addrV6Economies} economies had too few samples in the window to be reliable, and Russia had only {addrV6RussiaSamples} for its large population; they are marked as uncertain. Where APNIC has no value, the map shows no data, not zero.'
			},
			{
				p: 'Data: {addrV6Attribution}, re-use with attribution permitted.'
			},
			{
				sources: [
					'apnic-ipv6-method-2025',
					'apnic-labs-ipv6-2026-11-15',
					'apnic-labs-ipv6-2026-12-15'
				]
			}
		]
	},
	{
		id: 'divide-addresses-sources',
		title: 'Address data and its limits',
		blocks: [
			{
				p: 'IANA registries: CC0 1.0. Statistics of APNIC, LACNIC and AFRINIC: free to download and use. RIPE NCC allows its data for educational use if it is not modified; this page therefore shows only sums (per block of 65,536 addresses, per category, per registry, per country) and the blocks of holders we checked, not the records themselves. ARIN publishes no terms for its statistics; we show only sums and a few holder names. IPv6 adoption: {addrV6Attribution}.'
			},
			{
				list: [
					'Registration is not use. No source counts addresses in use, and part of the registered space is not even announced on the Internet’s routing system.',
					'The country of a registration is the country of the holder, not where the addresses or their users are.',
					'Holder records group what one registry registers to one holder. One company can have several, at several registries.',
					'From afar, each block of {addrCell} addresses shows the one category, registry or country with most of its addresses. Shares inside a block are drawn in curve order; where they really lie inside it is not shown.',
					'So few addresses are still free that, from afar, every block of {addrCell} with any of them is marked whole.',
					'The date in IANA’s table of blocks is used for history. It is not always the date of the first use of a block.'
				]
			},
			{
				p: 'Made with scripts/part-08/prepare_ipv4.py and build_addresses.py from the files of {addrDate}, checked on {addrChecked}.'
			},
			{
				sources: [
					'natural-earth-admin0-50m'
				]
			}
		]
	}
];
