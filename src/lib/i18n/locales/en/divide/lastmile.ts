/** English text of Part 08, Scene 06, "The last mile". Keys: `ui` interface and figures, `cues` sentences, `scenes` descriptions for screen readers. */
import type { InfoSection } from '../../../types';

export const ui = {
	'lastmile.figure.beyond':
		'Orange: offline and beyond the reach of mobile broadband, shared out by our model. Dark: online. Grey: offline.',
	'lastmile.figure.within':
		'Orange: beyond the reach of mobile broadband, by our model. Brown: offline within reach. Faint: online.'
} as const;

export const cues = {
	'lastmile.cables': 'We have cables beneath the oceans.',
	'lastmile.satellites': 'Satellites in space.',
	'lastmile.networks': 'And networks that join them together.',
	'lastmile.question': 'So why are about {count} people still offline?',
	'lastmile.beyond': 'Some live beyond the reach of a mobile broadband network:',
	'lastmile.beyond-count': 'about {count} people, {share} of the world, {africa} of them in Africa.',
	'lastmile.within': 'Many more live within reach of a network they don’t use:',
	'lastmile.within-count': 'at least {count}.',
	'lastmile.price':
		'In low-income countries, {amount} of mobile data a month typically costs {share} of average income.',
	'lastmile.phone':
		'For the poorest fifth in low- and middle-income countries, the cheapest Internet phone costs {share} of a month’s income.',
	'lastmile.power': '{count} people have no electricity at home.',
	'lastmile.reasons':
		'Asked why they are not online, people most often name three reasons: no need, too few skills, the cost.',
	'lastmile.access': '{count} people live with a significant disability.',
	'lastmile.signal': 'Being connected takes more than a signal.'
} as const;

export const scenes = {
	lastmile:
		'Around the globe of the present the submarine cables return, then the satellites, then the networks between cities. The people stay as points, dark for those online and grey for those offline.',
	'lastmile-gaps':
		'The cables and satellites fade. The globe turns to Africa. A part of the grey points turns orange: people who live beyond the reach of a mobile broadband network, chosen away from large towns. Then the other grey points turn dark brown and the points of people online grow faint: those offline who live within reach of a network. They are many more.',
	'lastmile-barriers':
		'The orange and brown fade and all points step back. The globe stays still while short facts appear one after another: the price of mobile data, the price of a phone, electricity at home, the reasons people give, and disability. None of them is drawn as a part of the people offline.',
	'lastmile-humanity':
		'The points come forward again, and the globe turns back to the people of the present, dark for those online and grey for those offline.'
} as const;

export const info: readonly InfoSection[] = [
	{
		id: 'divide-lastmile',
		title: 'The last mile',
		blocks: [
			{
				p: 'Cables, satellites and networks reach almost everyone. Still about {lastmileOffline} people are offline in {lastmileYear}. [ITU, Facts and Figures 2026](source:itu-ff2026-internet-use). This scene separates those who live beyond the reach of a network from those who live within it, and names some reasons that are measured. All numbers of people are ITU’s, for the same year and the same population, unless another source is named.'
			},
			{ h: 'Cables, satellites, networks', id: 'divide-lastmile-networks' },
			{
				p: 'The cables are those of the part beneath the ocean, the satellites those of the part about space, and the lines between cities those of the first part. They are shown again here, not measured again.'
			},
			{ h: 'Beyond reach', id: 'divide-lastmile-coverage' },
			{
				p: 'In {lastmileYear}, {lastmileBeyond} people, {lastmileBeyondShare} of the world, live beyond the reach of a mobile broadband signal; {lastmileBeyondAfrica} of them live in Africa. [ITU, November 2026](source:itu-aggregates-nov-2026-coverage). [ITU, Facts and Figures 2026](source:itu-ff2026-coverage). Mobile broadband means 3G or better, as ITU and GSMA use the word. Beyond the reach of 4G live {lastmileBeyond4g} people.'
			},
			{
				p: 'A person counts as covered when they live within the range of a signal, whether they use it or not. Coverage is the population, not the land. It is often calculated from the antennas, for the operator that reaches most people, and says nothing about the signal indoors, its speed, its price or how reliable it is. [ITU, handbook](source:itu-handbook-2026). ITU’s values for {lastmileYear} are predictions from past growth; there are none for single countries.'
			},
			{
				p: 'The orange points are a drawing, not a map of coverage. For each country we share out ITU’s total for its region by the latest coverage of the countries in it [ITU Data Hub via the World Bank](source:wb-ddh-itu-datahub), CC BY 4.0, and turn that into points, never more than the country has offline. The numbers of single countries in this model are ours and are not given anywhere. The points are chosen among the country’s offline points, those with the fewest people around them first, because ITU itself assumes that cities and towns are covered. A point with more than {lastmileLarge} people within {lastmileNear} is never chosen. In all, {lastmilePointsBeyond} people are drawn beyond reach. A point says nothing about where people without a signal live.'
			},
			{
				p: 'That most people without a signal live in the countryside is likely, but it is an assumption of ITU’s method, not a measurement: ITU calculates rural coverage by subtracting the people of cities and towns, counted as covered, from all people covered. It gives {lastmileCoveredRural} of rural people within reach of mobile broadband.'
			},
			{ h: 'Within reach', id: 'divide-lastmile-usage' },
			{
				p: 'At least {lastmileWithin} people offline live within reach of mobile broadband: more than {lastmileWithinTenths} in 10 of the people offline. We subtract the share of people beyond reach from the share of people offline, both ITU’s for {lastmileYear}, and multiply by ITU’s population. This is a lower bound: it assumes that nobody beyond reach is online. Some are, through satellites, fixed lines or a trip to town, so the true number is larger.'
			},
			{
				p: '{lastmileBeyond} and {lastmileWithin} do not add up to the people offline, and no other numbers here are parts of them.'
			},
			{
				p: 'GSMA measures something else: who uses mobile internet on a device of their own. By its count, {lastmileGsma} people, {lastmileGsmaShare} of the world, lived within reach of mobile broadband at the end of {lastmileGsmaYear} but did not use mobile internet. [GSMA](source:gsma-somic-2026). [Report of the release](source:gsma-somic-2026-developingtelecoms). That includes people who go online in other ways, on a shared phone, a computer or over Wi-Fi. So it is larger than ITU’s count of people offline. The two numbers measure different things: neither can be added to the other or subtracted from it.'
			},
			{ h: 'Why people stay offline', id: 'divide-lastmile-barriers' },
			{
				p: 'No source gives one global breakdown of why people are offline. The facts below measure different things, in different years. Their groups overlap in ways nobody knows, many of their members are online, and they are not parts of the people offline. Not every offline person faces the same barriers.'
			},
			{
				list: [
					'Price of data. The cheapest plan of {lastmileAmount} of mobile data a month of the largest operator costs a median {lastmilePrice} of the average monthly income in low-income economies. [ITU, Facts and Figures 2026](source:itu-ff2026-affordability). Average income (GNI per person) is not the income of the poor.',
					'Devices. An entry-level phone that can use the Internet costs the poorest fifth of people in low- and middle-income countries {lastmilePhone} of their monthly income, at the end of {lastmileGsmaYear}. This is GSMA’s calculation for the cheapest phone, not what people paid. [Reports of GSMA’s release](source:gsma-somic-2026-developingtelecoms). [Another](source:gsma-somic-2026-techtrends).',
					'Electricity. {lastmilePower} people had no electricity at home in {lastmilePowerYear}. [SEforALL](source:tracking-sdg7-2026-seforall). [World Bank](source:worldbank-pr-sdg7-2026). People without it may charge a phone elsewhere; it is not a count of people offline.',
					'Reasons people give. In household surveys, those who do not use the Internet most consistently name a lack of need, a lack of skills and the high cost of the service. [ITU, Global Connectivity Report 2025](source:itu-gcr-2025-ch2). There are no global percentages. “No need” can stand for what is offered, for not knowing about it, or for skills; it does not mean that people do not want the Internet.',
					'Skills. There is no global measure of digital skills. At least {lastmileLiteracy} young people and adults could not read and write in {lastmileLiteracyYear}. [UNESCO](source:unesco-literacy-2024). That is literacy, not digital skills.',
					'Accessibility. {lastmileAccess} people, {lastmileAccessShare} of the world, experience a significant disability. [WHO](source:who-disability-2026).'
				]
			},
			{
				p: 'The coverage gap is the smaller one: people offline within reach of a network outnumber those beyond it by at least {lastmileRatio} to one. A signal alone does not bring anyone online.'
			},
			{
				sources: [
					'itu-aggregates-nov-2026-coverage',
					'itu-ff2026-coverage',
					'wb-ddh-itu-datahub',
					'gsma-somic-2026',
					'gsma-somic-2026-developingtelecoms',
					'gsma-somic-2026-techtrends',
					'tracking-sdg7-2026-seforall',
					'worldbank-pr-sdg7-2026',
					'itu-gcr-2025-ch2',
					'unesco-literacy-2024',
					'who-disability-2026'
				]
			}
		]
	}
];
