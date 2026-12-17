/** English text of Part 08, Scene 01, "Who is online?". Keys: `ui` interface and figures, `cues` sentences, `scenes` descriptions for screen readers. */
import type { InfoSection } from '../../../types';

export const ui = {
	'who.figure.point.plain': 'All of one country; roughly, as countries differ a little.',
	'who.figure.point.note':
		'Dark: used the Internet in the last three months. Grey: did not. Pale: no data. Which points of a country are dark is drawn by lot.',
	'who.figure.year': 'Year',
	'who.figure.year.interpolated': 'Some values interpolated between two years',
	'who.figure.year.estimate': 'Estimate for the present, shared out among countries by us',
	'who.either': '{fine} or {coarse}, by quality',
	'who.history.sum': 'Sum of countries: {sum}',
	'who.history.both': 'Sum of countries: {sum}; ITU: {itu}',
	'divide.who-taiwan': 'Taiwan: national survey, not ITU',
	'divide.who-africa': 'Africa: {whoAfrica} online',
	'divide.who-europe': 'Europe: {whoEurope} online'
} as const;

export const cues = {
	'who.question': 'How many people are online?',
	'who.online': '{share} of humanity use the Internet: about {count} people.',
	'who.offline': 'About {count} have not used it in the last three months.',
	'who.past': 'It wasn’t always this way.',
	'who.start': 'In {year}, hardly anyone was online.',
	'who.spread': 'Then it spread, country by country.',
	'who.today': 'Even today, being online means very different things in different places.'
} as const;

export const scenes = {
	who: 'The cables fade from the globe. The large points of the part before give way to a much finer layer, each point a group of people of one country, dense along rivers and coasts, sparse in deserts. Then most points turn dark, for the people who use the Internet, and the others turn to a lighter grey. Parts of Africa and South Asia stay light.',
	'who-history':
		'A small year in the corner runs back to the time when almost nobody was online, while the globe turns west. Fewer points exist, and almost none are dark: a few in North America and Europe. Then the years run forward to the present. Dark points spread from North America and Europe over East Asia and Latin America, and later over South Asia and Africa.',
	'who-today':
		'The globe of the present, its people online in dark and offline in grey. Names mark Africa and Europe with the share of their people online. Taiwan is marked: its points follow a national survey.'
} as const;

export const info: readonly InfoSection[] = [
	{
		id: 'divide-who',
		title: 'Who is online',
		blocks: [
			{
				p: 'The last part begins with the people of the world: who uses the Internet today, and since when. The numbers of ITU are estimates. Which points stand for people online is drawn, not observed.'
			},
			{ h: 'What a point says', id: 'divide-who-points' },
			{
				p: 'Here a point stands for about {whoEachNow} people of one country. On high quality it is one for about {whoEachFine} people, {whoCountFine} points in all; on low and medium quality one for about {whoEachCoarse}, {whoCountCoarse} points. The exact number differs a little between countries, because every country has a whole number of points. Countries with fewer than half a point of people have none.'
			},
			{
				p: 'Population: UN, [World Population Prospects 2024](source:un-wpp-2024-countries), CC BY 3.0 IGO, for every year from {whoFirst} to {whoNow}. Within a country the points stand at the settlements of [GeoNames](source:geonames-cities500), as in the part about space. Only about half of all people are in that list, so the countryside looks emptier than it is.'
			},
			{
				p: 'A point does not mark a village or a house. Whether it is online says nothing about the place where it stands.'
			},
			{ h: 'Online and offline', id: 'divide-who-online' },
			{
				p: 'ITU estimates that {whoOnlineCount} people use the Internet in {whoNow}, {whoOnlineShare} of the world, and that about {whoOfflineCount} do not. [ITU, Facts and Figures 2026](source:itu-ff2026-internet-use). [ITU, November 2026](source:itu-aggregates-nov-2026-people). The value of {whoNow} is a nowcast, made before the year was over, without a range of error.'
			},
			{
				p: 'Online means: used the Internet in the last three months, from any place and on any device. [ITU, manual](source:itu-hh-manual-2020). It is not a subscription, a household or a connection. Offline does not mean “never”: many of the people offline have used the Internet before.'
			},
			{
				p: 'Each country starts from its latest published share. [World Bank](source:worldbank-internet-users). Within each of the six regions of ITU the shares are then moved together until the region has ITU’s estimate for {whoNow}, as in the part about space. These are our calculations. They decide only how many points of a country are online; we never state them as the value of a country. On the globe, without Taiwan, {whoPointsOnline} people are online; ITU says {whoOnlineCount}.'
			},
			{
				p: 'Within a country every person has the same chance to be drawn online. In truth more people are online in cities and towns ({whoUrban}) than in rural areas ({whoRural}). [ITU, Facts and Figures 2026](source:itu-ff2026-internet-use). The picture does not show this.'
			},
			{
				p: 'Pale points belong to places without a value: no data is never drawn as offline. Western Sahara and some small territories are among them. American Samoa, the Northern Mariana Islands and the Turks and Caicos Islands have no value since a zero of {whoFirst}; we draw them as without data, too.'
			},
			{
				p: 'Taiwan has no value of ITU or the World Bank that we may pass on. Its points follow the survey of digital access of its [Ministry of Digital Affairs](source:moda-digital-access-2025) (MODA), CC0 1.0: in {whoTaiwanYear}, {whoTaiwan} of nationals aged 12 and older used the Internet in the last three months. That is a national survey, not an ITU value: it asks other people, in another way. Taiwan’s points use it for the years of the survey ({whoTaiwanYears}; its latest stands for the present), and have no data in the other years. It is in no number of the world or of a region here.'
			},
			{ h: 'Through time', id: 'divide-who-history' },
			{
				p: 'From {whoFirst} to {whoLast} every country has the share of its people online in that year, where one is published: the World Development Indicators of the World Bank from {whoWdiFrom} [World Bank](source:worldbank-internet-users), and the same indicator through [Our World in Data](source:owid-internet-share) for the years before, CC BY 4.0. The original data are ITU’s. Then the timeline goes straight to {whoNow}.'
			},
			{
				p: 'Between two published values of a country we interpolate on a straight line. Use grew in nearly every country, but not evenly, so these values are a smooth guess. Beside the year stands “{whoInterpolatedLabel}” when at least one in 100 people with a value has an interpolated one. In {whoInterpolatedYear} that is {whoInterpolatedShare} of them. Before the first and after the last published value of a country nothing is invented: its points are drawn as without data.'
			},
			{
				p: 'The year changes two things apart from each other. Population decides how many points of a country exist. The share decides how many of them are online. The map of where people live is today’s for every year: in {whoFirst} a city has the same part of its country’s points as now, although cities grew faster than the countryside.'
			},
			{
				p: 'ITU’s own series for the world begins in {whoItuFrom}. Before that, the shares of the world below are only our sum of the countries with a value. Where a value is missing, the share is that of the people with one.'
			},
			{
				table: [
					['{whoHistory0Year}', '{whoHistory0}'],
					['{whoHistory1Year}', '{whoHistory1}'],
					['{whoHistory2Year}', '{whoHistory2}'],
					['{whoHistory3Year}', '{whoHistory3}'],
					['{whoHistory4Year}', '{whoHistory4}'],
					['{whoHistory5Year}', '{whoHistory5}'],
					['{whoHistory6Year}', '{whoHistory6}'],
					['{whoHistory7Year}', '{whoHistory7}']
				]
			},
			{
				p: 'Some series break. China’s recent values count people who use apps such as WeChat without calling it the Internet; India’s latest value comes from a survey of people aged 15 and older. Surveys ask people of different ages in different countries.'
			},
			{ h: 'Today', id: 'divide-who-today' },
			{
				p: 'Shares of people online in the six regions of ITU, {whoNow}. [ITU, November 2026](source:itu-aggregates-nov-2026-regions). They are regions of ITU and not exactly continents: Egypt and Sudan belong to the Arab States.'
			},
			{
				table: [
					['Europe', '{whoRegionEurope}'],
					['Commonwealth of Independent States', '{whoRegionCis}'],
					['Americas', '{whoRegionAmericas}'],
					['Asia-Pacific', '{whoRegionAsiaPacific}'],
					['Arab States', '{whoRegionArabStates}'],
					['Africa', '{whoRegionAfrica}']
				]
			},
			{ sources: ['owid-internet-share', 'moda-digital-access-2025'] }
		]
	}
];
