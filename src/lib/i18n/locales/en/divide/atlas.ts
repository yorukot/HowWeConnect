/** English text of the Internet Atlas of the Earth home (Part 08 in Explore): its colourings, the profile of a country and the comparison of two. */
import type { InfoSection } from '../../../types';

export const ui = {
	// The set of colourings among the switches of the Earth home.
	'atlas.set': 'Country data',
	'atlas.set.none': 'None',
	'atlas.group.people': 'People',
	'atlas.group.speed': 'Speed tests',
	'atlas.group.addresses': 'Addresses',
	'atlas.layer.adoption': 'Internet use',
	'atlas.layer.coverage-3g': '3G coverage',
	'atlas.layer.coverage-4g': '4G coverage',
	'atlas.layer.fixed-download': 'Download, Wi-Fi or Ethernet',
	'atlas.layer.mobile-download': 'Download, mobile networks',
	'atlas.layer.fixed-upload': 'Upload, Wi-Fi or Ethernet',
	'atlas.layer.mobile-upload': 'Upload, mobile networks',
	'atlas.layer.fixed-latency': 'Latency, Wi-Fi or Ethernet',
	'atlas.layer.mobile-latency': 'Latency, mobile networks',
	'atlas.layer.ipv6': 'IPv6',
	'atlas.layer.ipv4': 'IPv4 addresses per person',
	'atlas.find': 'Find a country',
	'atlas.legend': 'Colors of the countries',
	'atlas.from': 'from {value}',
	'atlas.below': 'below {value}',
	'atlas.source': 'Source: {source}',
	'atlas.license': '{period} · {license}',
	'atlas.notes': 'About these data',
	'atlas.prices':
		'Prices are not on the map: ITU’s price files for each country have no license that lets them be passed on.',
	'atlas.year': 'Year',
	'atlas.year.latest': 'Latest',
	'atlas.year.value': 'Values of {year}',
	'atlas.year.latestValue': 'Latest value of each country',
	// The legends of the layers of build_atlas_layers.py.
	'atlas.percent': '{value}%',
	'atlas.adoption.title': 'Share of people who used the Internet in the last three months',
	'atlas.adoption.note': 'Only published values, never filled in. Taiwan: its own survey.',
	'atlas.adoption.taiwan': 'National survey (MODA), ages 12 and older, not an ITU value',
	'atlas.coverage.3g.title': 'Share of people within reach of a 3G or faster mobile signal',
	'atlas.coverage.4g.title': 'Share of people within reach of a 4G or faster mobile signal',
	'atlas.coverage.note': 'Where a signal reaches, as operators report it. Coverage is not use.',
	'atlas.ipv4.title': 'IPv4 addresses registered to holders in the country, per person',
	'atlas.ipv4.unit': '{value} per person',
	'atlas.ipv4.few': 'Not shown per person',
	'atlas.ipv4.note': 'Counted where the holder of the addresses is registered, not where they are used.',
	'atlas.ipv4.elsewhere':
		'Not shown per person: most of these addresses belong to companies registered here, not to the people who live here.',
	'atlas.ipv4.small': 'Not shown per person: too few people for the number to mean much.',
	// What the layers say of their sources, in one line.
	'atlas.source.adoption': 'World Bank (from ITU), Our World in Data; Taiwan: MODA',
	'atlas.source.coverage': 'ITU, through the World Bank',
	'atlas.source.speed': 'Speedtest® by Ookla®',
	'atlas.source.ipv6': 'APNIC Labs',
	'atlas.source.ipv4': 'the five Regional Internet Registries; UN population',
	// The profile of a country.
	'atlas.list': 'Countries and territories',
	'atlas.search': 'Name of a country or territory',
	'atlas.count': { one: '{n} country or territory', other: '{n} countries and territories' },
	'atlas.nothing': 'No country or territory is called that.',
	'atlas.closeList': 'Close the list',
	'atlas.close': 'Close the country',
	'atlas.metric.population': 'People',
	'atlas.metric.adoption': 'Use the Internet',
	'atlas.metric.fixed-download': 'Download, Wi-Fi or Ethernet',
	'atlas.metric.mobile-download': 'Download, mobile networks',
	'atlas.metric.ipv6': 'Able to use IPv6',
	'atlas.metric.fixed-upload': 'Upload, Wi-Fi or Ethernet',
	'atlas.metric.mobile-upload': 'Upload, mobile networks',
	'atlas.metric.fixed-latency': 'Latency, Wi-Fi or Ethernet',
	'atlas.metric.mobile-latency': 'Latency, mobile networks',
	'atlas.metric.coverage-3g': 'Within reach of 3G',
	'atlas.metric.coverage-4g': 'Within reach of 4G',
	'atlas.metric.ipv4-count': 'IPv4 addresses registered',
	'atlas.metric.ipv4': 'IPv4 addresses per person',
	'atlas.metric.working-time': 'Work to pay for a month of mobile data',
	'atlas.working.none': 'Not worked out here',
	'atlas.working.detail':
		'At the median hourly wage, for at least {gigabytes} GB. Prices {prices}, wages {wages}.',
	'atlas.loading': 'Loading',
	'atlas.population.when': '{year}, projected',
	'atlas.quarter': 'Q{quarter} {year}',
	'atlas.more': 'More about it',
	'atlas.fewer': 'Less',
	'atlas.compare': 'Compare with another country',
	'atlas.compare.pick': 'Choose a country to compare with {name}',
	'atlas.compare.stop': 'Stop comparing',
	'atlas.compare.both': '{a} and {b}',
	'atlas.compare.caption': '{a} and {b}, measure by measure',
	'atlas.measure': 'Measure',
	'atlas.mark': 'Marked *: {mark}.',
	'atlas.tap': 'Click a country to read about it.',
	'atlas.tap.touch': 'Tap a country to read about it.'
} as const;

export const cues = {} as const;

export const scenes = {} as const;

export const info: readonly InfoSection[] = [
	{
		id: 'divide-atlas',
		title: 'The Internet Atlas',
		blocks: [
			{
				p: 'In Explore the countries of the Earth can be colored by one measure at a time, chosen under “Country data”. Click or tap a country, or find it in the list, to read what is known about it, and choose a second one to compare the two. Every value has its year or its period beside it. Where there is none, it says so: hatched on the globe, “no data” in the profile. A missing value is never drawn as zero, and no value is filled in.'
			},
			{ h: 'Internet use', id: 'divide-atlas-adoption' },
			{
				p: 'The share of people who used the Internet in the last three months, as ITU collects it from national statistical offices. For each country the map shows the latest value that the [World Bank](source:worldbank-internet-users) published, or [Our World in Data](source:owid-internet-share) where the World Bank has none, with its year. The years differ from country to country. The slider shows one year at a time, with only the values published for that year: a country without one stays empty, even where the values of the years before and after are known.'
			},
			{
				p: 'Taiwan is not in these tables. Its value comes from the [survey of its Ministry of Digital Affairs](source:moda-digital-access-2025), which asks nationals aged 12 and older whether they used the Internet in the last three months. It is marked wherever it is shown, because it is not an ITU value and its people are counted in another way.'
			},
			{ h: 'Coverage', id: 'divide-atlas-coverage' },
			{
				p: 'The share of people who live within reach of a 3G or a 4G mobile signal, as operators report it to ITU, from the [ITU Data Hub through the World Bank](source:wb-ddh-itu-datahub), the latest year of each country. Being within reach of a signal is not using the Internet: a phone, money for data, electricity and skills are needed too.'
			},
			{ h: 'Speed', id: 'divide-atlas-speed' },
			{
				p: 'The six maps use [Ookla’s open data](source:ookla-open-data-2026q3-fixed) from the third quarter of 2026. Download and upload speeds are averages across tests. For latency we take the median of the map tiles’ averages, weighted by the number of tests in each tile. Countries with too few tests are dotted. The release does not cover Cuba, North Korea, Iran, Russia, Belarus and Syria. The notes on “How fast the Internet is” say how the values were made. The data are under the license CC BY-NC-SA 4.0:'
			},
			{ p: '{speedAttribution}' },
			{ h: 'Addresses', id: 'divide-atlas-addresses' },
			{
				p: 'IPv6: the share of tested users able to use IPv6, from [APNIC Labs](source:apnic-labs-ipv6-2026-11-15), measured from 17 October to 15 November 2026. (C) APNIC Pty/Ltd.'
			},
			{
				p: 'IPv4: the addresses that the five registries have registered to holders in each country, from their [statistics files](source:nro-delegated-stats-2026-12-16) of 16 December 2026, divided by the [UN’s projection](source:un-wpp-2024-countries) of the country’s people in 2026. A holder is counted where it is registered, not where the addresses are used: a company may use them anywhere. For the Seychelles and Mauritius no value per person is shown, because most of their addresses belong to companies registered there. Nor for territories of fewer than 100,000 people. The number of addresses is still in their profile.'
			},
			{ h: 'What is not on the map', id: 'divide-atlas-prices' },
			{
				p: 'Prices of mobile data and of fixed broadband, and how affordable they are, are not shown for each country. ITU’s [price files](source:itu-ipb-2025-baskets) have no license that lets them be passed on. Only for the eight economies of the scene on cost, the profile says how long someone earning the median wage works to pay for a month of mobile data; the notes of that scene say how.'
			},
			{
				p: 'The shapes of the countries are Natural Earth’s, in the public domain. Shapes say nothing about who governs a place.'
			}
		]
	}
];
