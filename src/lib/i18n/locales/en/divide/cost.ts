/** English text of Part 08, Scene 03, "How much does the Internet cost?". Keys: `ui` interface and figures, `cues` sentences, `scenes` descriptions for screen readers. */
import type { InfoSection } from '../../../types';

export const ui = {
	// Pieces of the names below. {gb} is an amount such as "10 GB", {days} such as "30 days".
	'cost.amount': '{gb} · {days}',
	// An allowance by the day, such as "2 GB a day · 90 days", and what comes once on top of it.
	'cost.daily': '{gb} a day · {days}',
	'cost.once': '+ {gb} once',
	// {budget} is "USD 10": the money buys no plan of four weeks.
	'cost.nothing': '{budget}: nothing',
	// The cheapest plan above the budget: its price, and what it gives.
	'cost.next': '{price}: {gb}',
	// A home connection: its price, such as "USD 5.43", and its advertised speed.
	'cost.monthly': '{price} a month · {speed}',
	// The speeds of a group of plans: "10 to 99 Mbps", and "100 Mbps or more".
	'cost.tier': '{from} to {to}',
	'cost.tier-up': '{from} or more',
	// A share of a month of income, such as "0.4%", and the blocks it takes.
	'cost.share': '{share} · {blocks}',
	'cost.blocks': { one: '{count} block', other: '{count} blocks' },
	// A country named in a sentence that needs an article in English, such as "the United Kingdom".
	'cost.the': 'the {place}',
	// A time such as "1 hr 10 min".
	'cost.hours-minutes': '{hours} {minutes}',
	// Rows of the tables in the notes.
	'cost.offer': '{gb} for {days}, {price} ({usd}).',
	'cost.offer-daily': '{gb} a day for {days}, and {once} once, {price} ({usd}).',
	'cost.offer-next': 'Next: {offer}',
	// A row of the table for a country where the budget buys nothing; {offer} is a whole sentence as above.
	'cost.offer-none': '{budget}: nothing. Next: {offer}',
	'cost.fixed-free': '{price} a month, {speed}, no installation charge.',
	'cost.fixed-install': '{price} a month, {speed}; installation {install} of the monthly price.',
	'cost.work-row': '{price} for {gb}, pay {wage} an hour ({year}): {time}.',

	// The names in the pictures. The first line names a place; the lines below are filled in.
	'divide.cost-ten-twn': 'Taiwan · Chunghwa\n{costTenTWN}',
	'divide.cost-ten-jpn': 'Japan · Docomo\n{costTenJPN}',
	'divide.cost-ten-sgp': 'Singapore · Singtel\n{costTenSGP}',
	'divide.cost-ten-ind': 'India · Jio\n{costTenIND}',
	'divide.cost-ten-tha': 'Thailand · True\n{costTenTHA}',
	'divide.cost-ten-zaf': 'South Africa · Vodacom\n{costTenZAF}',
	'divide.cost-ten-deu': 'Germany · O2\n{costTenDEU}',
	'divide.cost-ten-mex': 'Mexico · Movistar\n{costTenMEX}',
	'divide.cost-ten-bra': 'Brazil · Claro\n{costTenBRA}',
	'divide.cost-ten-usa': 'United States · Verizon\n{costTenUSA}',
	'divide.cost-home-ind': 'India\n{costHomeIND}',
	'divide.cost-home-zaf': 'South Africa\n{costHomeZAF}',
	'divide.cost-home-mex': 'Mexico\n{costHomeMEX}',
	'divide.cost-home-twn': 'Taiwan\n{costHomeTWN}',
	'divide.cost-home-deu': 'Germany\n{costHomeDEU}',
	'divide.cost-group-high': 'High income\n{costGroupHigh}',
	'divide.cost-group-upperMiddle': 'Upper-middle income\n{costGroupUpperMiddle}',
	'divide.cost-group-lowerMiddle': 'Lower-middle income\n{costGroupLowerMiddle}',
	'divide.cost-group-low': 'Low income\n{costGroupLow}',
	'divide.cost-target': 'Target: {costTarget} of income',
	'divide.cost-work-gbr': 'United Kingdom\n{costWorkGBR}',
	'divide.cost-work-idn': 'Indonesia\n{costWorkIDN}',
	'divide.cost-work-usa': 'United States\n{costWorkUSA}',
	'divide.cost-work-bra': 'Brazil\n{costWorkBRA}',
	'divide.cost-work-ind': 'India\n{costWorkIND}',
	'divide.cost-work-pak': 'Pakistan\n{costWorkPAK}',
	'divide.cost-work-mli': 'Mali\n{costWorkMLI}',
	'divide.cost-work-bfa': 'Burkina Faso\n{costWorkBFA}'
} as const;

export const cues = {
	'cost.question': 'How much mobile data can you buy with about',
	// {budget} is "USD 10", shown large.
	'cost.budget': '[[{budget}?]]',
	// {days} is "28 days".
	'cost.cube': 'Each cube is one gigabyte that the money buys for at least {days}.',
	'cost.empty': 'An empty square: no such plan costs that little.',
	'cost.cents': 'Sometimes a few cents decide whether you can buy a month of data at all.',
	'cost.same': 'The same money buys a very different amount of Internet.',
	'cost.home': 'A connection at home is paid for every month.',
	// {tier} is "10 to 99 Mbps"; the two places are the cheapest and the dearest of that group.
	'cost.home-range': 'For plans of {tier}: from {low} in {lowPlace} to {high} in {highPlace}.',
	'cost.worth': 'But {budget} is not worth the same everywhere.',
	'cost.income': 'Take one month of average income.',
	'cost.units': '[[{units}]] equal blocks',
	// {gb} is "5 GB".
	'cost.basket': 'The cheapest mobile plan with at least {gb} a month takes this many of them:',
	// {ratio} is "20".
	'cost.twenty':
		'The same basic plan takes about {ratio} times the share of income in low-income economies as in high-income ones.',
	'cost.work': 'How long would you have to work for one month of mobile data?',
	'cost.employee': 'A typical employee in {shortPlace}: {short}. In {longPlace}: {long}.',
	'cost.close': 'A network can reach a place and still be out of reach for the people there.'
} as const;

export const scenes = {
	'cost-ten':
		'The Earth turns from Asia over the Pacific to the Americas and back over Europe and Africa. In ten countries, blue cubes of one gigabyte rise where about ten US dollars buy at least four weeks of mobile data from one operator: in India a wide field of small stacks, one for each day of a plan of three months, with a pile beside it for the data that comes once; small piles in Brazil, Thailand, South Africa and Taiwan; a single cube in Germany. In Japan, Singapore, Mexico and the United States the place stays an empty square. The name of each place says what the money buys there, and what the cheapest plan above it costs.',
	'cost-home':
		'The cubes sink. Names on the Earth give the monthly price of a home connection of similar speed in India, South Africa, Taiwan and Germany; the dearest costs several times the cheapest.',
	'cost-income':
		'The view goes down to a floor where a month of average income lies as a thousand equal metal blocks, twenty in each row. Orange blocks rise for the price of a basic mobile plan in four groups of countries, from a few in high-income economies to four rows in low-income economies. A line after the first row marks the target share of income.',
	'cost-work':
		'The blocks sink, and eight coils of minute marks wind up beside each other, one turn for every hour of work that pays for one month of mobile data: less than one turn in the United Kingdom, many turns in Mali and Burkina Faso. Then the view rises back to the Earth.'
} as const;

export const info: readonly InfoSection[] = [
	{
		id: 'divide-cost',
		title: 'How much does the Internet cost?',
		blocks: [
			{
				p: 'The scene asks three different questions about price. What does about {costBudget} buy from one operator in ten countries? What share of average income does a basic mobile plan take in four groups of countries? And how long does a typical employee work for it in eight economies? None of them is the price of "the Internet".'
			},
			{ h: 'What the same money buys', id: 'divide-cost-ten' },
			{
				p: 'For each country we read the tariff pages of one operator on {costChecked} and took, from its standard offers, the purchase that gives the most data for the budget. It must last at least {costMinDays}, the four weeks of the price baskets of ITU. [ITU](source:itu-ipb-manual-2025). It must be open to any adult with a prepaid SIM card of the operator: no promotion, no age group, no offer for those who bring their number from another operator. Data only at night, data for one app such as YouTube, and bonuses are not counted. If several packages may run at once, they count as often as the budget allows; if the page says nothing, once. This is our rule, not a standard.'
			},
			{
				table: [
					['Taiwan, Chunghwa Telecom', '{costTableTWN}'],
					['Japan, NTT Docomo (ahamo)', '{costTableJPN}'],
					['Singapore, Singtel (hi!)', '{costTableSGP}'],
					['India, Jio', '{costTableIND}'],
					['Thailand, True', '{costTableTHA}'],
					['South Africa, Vodacom', '{costTableZAF}'],
					['Germany, O2', '{costTableDEU}'],
					['Mexico, Movistar', '{costTableMEX}'],
					['Brazil, Claro', '{costTableBRA}'],
					['United States, Verizon Prepaid', '{costTableUSA}']
				]
			},
			{
				p: 'The offers as published: [Chunghwa Telecom](source:twn-cht-prepaid-recharge-2026-12-17), [ahamo](source:jpn-ahamo-plan-2026-12-17), [hi! by Singtel](source:sgp-singtel-hi-2026-12-17), [Jio](source:ind-jio-prepaid-list-2026-12-17), [True](source:tha-true-package-2026-12-17), [Vodacom](source:zaf-vodacom-prepaid-data-2026-12-17), [O2](source:deu-o2-prepaid-pricelist-2026-07), [Movistar](source:mex-movistar-recarga-2026-12-17), [Claro](source:bra-claro-prezao-2026-12-17), [Verizon](source:usa-verizon-prepaid-plans-2026-12-17).'
			},
			{
				p: 'Prices in other currencies are converted at the noon buying rates in New York of {costRateDate}. [Federal Reserve, H.10](source:fed-h10-2026-12-14). Some offers lie within a few percent of the budget, so a small move of the dollar changes the result: Mexico’s plan of four weeks is only a few cents above it. That is why the scene says "about".'
			},
			{
				list: [
					'One operator per country, on one day. Other operators and their other brands may sell more for less. We chose the operator with the most subscriptions where we could. In Mexico and Brazil the largest operators did not let our program read their pages, so the offers are those of Movistar and Claro, which are not the largest. They do not stand for their countries.',
					'United States: the price of Verizon Prepaid excludes taxes and fees, so the real price is higher. Verizon’s cheaper brands were not checked, so the scene says nothing about all American operators.',
					'Japan: Docomo sells no prepaid data plan to consumers that we could find; the next step is its online plan ahamo, a monthly contract.',
					'Mexico: {costShortMEX} This lasts {costShortDaysMEX}, less than four weeks, so it does not count.',
					'India: the plan gives so much a day over {costDaysIND}, and some data once. It is drawn as a stack of cubes for each day and a pile beside them, never as one block: data not used on one day is gone the next, and no four weeks of it hold the whole amount.',
					'Brazil: a question and answer on the same page counts the YouTube data inside the amount, which would leave less for general use. We follow the offer itself.',
					'Thailand: the cheap pack comes with a discount code of a restaurant chain. Many Thai packs limit the speed to a few megabits per second.',
					'Validity differs: the plan of India lasts {costDaysIND}, that of Taiwan {costDaysTWN}, the others about four weeks. A gigabyte says nothing about speed either.',
					'Taxes are included where the page says so (Japan, Singapore, Thailand, South Africa, Germany); in Taiwan, India, Mexico and Brazil the page does not say.',
					'These are published offers, not what people use or pay on a typical bill. Offers change often.'
				]
			},
			{
				p: 'Each cube is one gigabyte, and a pile has as many cubes as gigabytes, so its volume is proportional to the data, never its edge. The cubes are drawn far larger than real places: a pile stands on its capital and may cover neighbors. In {costWorldMedianYear} the median price of ITU’s basic mobile plan was {costWorldMedian}, over the {costPriced} economies with a price in US dollars: {costBelow} below it, {costAtMedian} exactly at it and {costAbove} above. [ITU](source:itu-ipb-2008-2025), [ITU](source:itu-ipb-2025-baskets).'
			},
			{ h: 'A connection at home', id: 'divide-cost-home' },
			{
				p: 'The prices of home connections are those of the fixed-broadband basket of ITU for 2025: the cheapest plan of the largest operator with at least 5 GB a month, taxes included, in US dollars. [ITU](source:itu-ipb-2025-baskets). The cheapest plan of one country may have a thousand times the speed of another’s, so the scene compares plans only within one group of advertised speed. Advertised speed is not measured speed.'
			},
			{ p: 'Plans of {costTierLow}, without a cap:' },
			{
				table: [
					['India', '{costHomeTableIND}'],
					['South Africa', '{costHomeTableZAF}'],
					['Mexico', '{costHomeTableMEX}'],
					['Taiwan', '{costHomeTableTWN}'],
					['Germany', '{costHomeTableDEU}']
				]
			},
			{ p: 'Plans of {costTierHigh}, without a cap:' },
			{
				table: [
					['Thailand', '{costHomeTableTHA}'],
					['Japan', '{costHomeTableJPN}'],
					['United States', '{costHomeTableUSA}'],
					['Singapore', '{costHomeTableSGP}']
				]
			},
			{
				p: 'Brazil’s plan slows down after {costCapBRA}, so it is in neither group: {costHomeTableBRA} Installation charges are not in the monthly price; the tables give them as a share of it. The length of the contract is not known.'
			},
			{ h: 'A month of income', id: 'divide-cost-income' },
			{
				p: 'The {costUnits} blocks are one month of average income: gross national income per person, divided by twelve. It is the income of a whole country divided by everyone, children included. It is not a wage, and not a household budget. Each block is {costUnit} of it.'
			},
			{
				p: 'The price is the data-only mobile basket of ITU: the cheapest published plan with at least {costBasketGb} a month from the largest operator of each economy, in {costIncomeYear}. ITU gives the median for each World Bank income group, over {costEconomies} economies. A median of a group is the middle of its countries, not an average and not any one country. [ITU, Facts and Figures {costIncomeYear}](source:itu-ff2026-affordability).'
			},
			{
				table: [
					['High-income economies', '{costIncomeHigh}'],
					['Upper-middle-income economies', '{costIncomeUpperMiddle}'],
					['Lower-middle-income economies', '{costIncomeLowerMiddle}'],
					['Low-income economies', '{costIncomeLow}'],
					['The world', '{costWorld}']
				]
			},
			{
				p: 'ITU rounds the medians to one decimal. The low-income median is {costRatio} times the high-income one, but before rounding it could be anything from {costRatioMin} to {costRatioMax} times, so the scene says "about". The plans in the basket differ in data, speed and coverage: the same basic plan is not the same Internet.'
			},
			{
				p: 'The line is a target, not a measurement: entry-level broadband for less than {costTarget} of monthly income, {costTargetUnits}. [Broadband Commission](source:broadband-commission-target-2). In {costIncomeYear}, {costMeets} of {costOf} economies meet it for mobile data, and {costMeetsFixed} of {costOfFixed} for a home connection, where the medians are higher still:'
			},
			{
				table: [
					['High-income economies', '{costFixedHigh}'],
					['Upper-middle-income economies', '{costFixedUpperMiddle}'],
					['Lower-middle-income economies', '{costFixedLowerMiddle}'],
					['Low-income economies', '{costFixedLow}']
				]
			},
			{ h: 'Working time', id: 'divide-cost-work' },
			{
				p: 'The time is the monthly price of the data-only mobile basket of ITU for 2025 in local currency, divided by the median gross hourly earnings of employees in the same currency. [ITU](source:itu-ipb-2025-baskets), [ILOSTAT](source:ilostat-ear-ehrm-2026-12). No exchange rate is needed. Prices include taxes; earnings are before income tax in all eight and of the latest year with data. Times are rounded to five minutes, and to the hour above ten hours.'
			},
			{
				table: [
					['United Kingdom', '{costWorkTableGBR}'],
					['Indonesia', '{costWorkTableIDN}'],
					['United States', '{costWorkTableUSA}'],
					['Brazil', '{costWorkTableBRA}'],
					['India', '{costWorkTableIND}'],
					['Pakistan', '{costWorkTablePAK}'],
					['Mali', '{costWorkTableMLI}'],
					['Burkina Faso', '{costWorkTableBFA}']
				]
			},
			{
				p: 'The economies are the two most populous of each World Bank income group among those whose data pass our checks: recent earnings for the whole country, in the same currency as the price. [World Bank](source:worldbank-income-fy2027), [World Bank](source:worldbank-gni-atlas-2025), [World Bank](source:worldbank-population). There are no comparable earnings for Taiwan, so it is not among them.'
			},
			{
				p: 'A typical employee is the median employee, half earn less and half more. Employees are only part of those who work: {costEmployeesMLI} in Mali and {costEmployeesBFA} in Burkina Faso, against {costEmployeesGBR} in the United Kingdom. [ILOSTAT](source:ilostat-emp-ste-2026-12). Farmers, traders and family workers are not in the median. Earnings are survey estimates: in Mali and Burkina Faso one year of pay more or less moves the time by hours. At the mean wage, which high earners pull up, the times would be shorter. [ILOSTAT](source:ilostat-ear-ehra-2026-12). Hours are those reported by employees in each country. [ILOSTAT](source:ilostat-how-xees-2026-12), [ILOSTAT](source:ilostat-ear-emtm-2026-12).'
			},
			{ h: 'Sources and rights' },
			{
				p: 'Values of ITU come from the ICT Price Baskets, December 2025 release, and from Facts and Figures 2026, which ITU publishes under the CC BY-NC-SA 3.0 IGO license; we show them with credit on this noncommercial site and do not pass on the files. Offers are facts read from the operators’ pages, named with a link. ILOSTAT and the World Bank publish under CC BY 4.0. The exchange rates of the Federal Reserve are in the public domain.'
			},
			{
				sources: [
					'itu-ipb-manual-2025',
					'itu-ipb-2008-2025',
					'itu-ipb-2025-baskets',
					'itu-ff2026-affordability',
					'broadband-commission-target-2',
					'fed-h10-2026-12-14',
					'twn-cht-prepaid-recharge-2026-12-17',
					'jpn-ahamo-plan-2026-12-17',
					'sgp-singtel-hi-2026-12-17',
					'ind-jio-prepaid-list-2026-12-17',
					'tha-true-package-2026-12-17',
					'zaf-vodacom-prepaid-data-2026-12-17',
					'deu-o2-prepaid-pricelist-2026-07',
					'mex-movistar-recarga-2026-12-17',
					'bra-claro-prezao-2026-12-17',
					'usa-verizon-prepaid-plans-2026-12-17',
					'ilostat-ear-ehrm-2026-12',
					'ilostat-ear-ehra-2026-12',
					'ilostat-ear-emtm-2026-12',
					'ilostat-how-xees-2026-12',
					'ilostat-emp-ste-2026-12',
					'worldbank-income-fy2027',
					'worldbank-gni-atlas-2025'
				]
			}
		]
	}
];
