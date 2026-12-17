/** English text of Part 08, Scene 03, "How much does the Internet cost?". Keys: `ui` interface and figures, `cues` sentences, `scenes` descriptions for screen readers. */
import type { InfoSection } from '../../../types';

export const ui = {
	'cost.tier': '{from} to {to}',
	'cost.tier-up': '{from} or more',
	'cost.the': 'the {place}',
	// A time such as "1 hr 10 min".
	'cost.hours-minutes': '{hours} {minutes}',
	// Rows of the tables in the notes.
	'cost.offer': '{gb} for {days}, {price} ({usd}).',
	'cost.offer-daily': '{gb} a day for {days}, and {once} once, {price} ({usd}).',
	'cost.offer-next': 'Next: {offer}',
	// A row of the table for a country where the budget buys nothing; {offer} is a whole sentence as above.
	'cost.offer-none': '{budget}: nothing. Next: {offer}',
	// Two sentences in one cell of the table, one after the other: in English with a space between them.
	'cost.cell': '{first} {second}',
	'cost.fixed-free': '{price} a month, {speed}, no installation charge.',
	'cost.fixed-install': '{price} a month, {speed}; installation {install} of the monthly price.',
	'cost.work-row': '{price} for {gb}, pay {wage} an hour ({year}): {time}.',

	// The names in the pictures. The first line names a place; the lines below are filled in.
	'divide.cost-group-high': 'High income\n{costGroupHigh}',
	'divide.cost-group-upperMiddle': 'Upper-middle income\n{costGroupUpperMiddle}',
	'divide.cost-group-lowerMiddle': 'Lower-middle income\n{costGroupLowerMiddle}',
	'divide.cost-group-low': 'Low income\n{costGroupLow}',
	'divide.cost-target': 'Target < {costTarget}',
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
	'cost.basket': 'How much of a month’s income buys a basic mobile plan of at least {gb}?',
	'cost.twenty': 'The low-income group’s median is about {ratio} times the high-income group’s.',
	'cost.work': 'At the local median wage, how much work pays for a month of mobile data?',
	'cost.employee': 'About {short} in {shortPlace} and {long} in {longPlace}.',
	'cost.close': 'A network can reach a place and still be out of reach for the people there.'
} as const;

export const scenes = {
	'cost-income':
		'Four orange bars start at the same point. The share of monthly income needed for mobile data rises from 0.4% in the high-income group through 1.2% and 2.8% to 8% in the low-income group. A vertical line marks the 2% target.',
	'cost-work':
		'Eight clocks replace the bars. Each full turn represents an hour of work, from less than one turn in the United Kingdom to many in Mali and Burkina Faso. The camera returns to Earth.'
} as const;

export const info: readonly InfoSection[] = [
	{
		id: 'divide-cost',
		title: 'How much does the Internet cost?',
		blocks: [
			{
				p: 'The chart compares the price of mobile data as a share of income. The clocks show how much work pays for a month of data. The tables below also list offers around {costBudget} from individual operators and prices for home connections. These examples vary in duration and data limits.'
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
				p: 'Prices in other currencies are converted at the noon buying rates in New York of {costRateDate}. [Federal Reserve, H.10](source:fed-h10-2026-12-14). Some offers lie within a few percent of the budget, so a small move of the dollar changes the result: Mexico’s plan of four weeks is only a few cents above it.'
			},
			{
				list: [
					'One operator per country, on one day. Other operators and their other brands may sell more for less. We chose the operator with the most subscriptions where we could. In Mexico and Brazil the largest operators did not let our program read their pages, so the offers are those of Movistar and Claro, which are not the largest. They do not stand for their countries.',
					'United States: the price of Verizon Prepaid excludes taxes and fees, so the real price is higher. Verizon’s cheaper brands were not checked, so this example cannot represent all US operators.',
					'Japan: Docomo sells no prepaid data plan to consumers that we could find; the next step is its online plan ahamo, a monthly contract.',
					'Mexico: {costShortMEX} This lasts {costShortDaysMEX}, less than four weeks, so it does not count.',
					'In India the plan has a daily allowance for {costDaysIND} and a separate one-time allowance. Unused daily data expires each day.',
					'Brazil: a question and answer on the same page counts the YouTube data inside the amount, which would leave less for general use. We follow the offer itself.',
					'Thailand: the cheap pack comes with a discount code of a restaurant chain. Many Thai packs limit the speed to a few megabits per second.',
					'Validity differs: the plan of India lasts {costDaysIND}, that of Taiwan {costDaysTWN}, the others about four weeks. A gigabyte says nothing about speed either.',
					'Taxes are included where the page says so (Japan, Singapore, Thailand, South Africa, Germany); in Taiwan, India, Mexico and Brazil the page does not say.',
					'These are published offers, not what people use or pay on a typical bill. Offers change often.'
				]
			},
			{
				p: 'In {costWorldMedianYear} the median price of ITU’s basic mobile plan was {costWorldMedian}, over the {costPriced} economies with a price in US dollars: {costBelow} below it, {costAtMedian} exactly at it and {costAbove} above. [ITU](source:itu-ipb-2008-2025), [ITU](source:itu-ipb-2025-baskets).'
			},
			{ h: 'A connection at home', id: 'divide-cost-home' },
			{
				p: 'The prices of home connections are those of the fixed-broadband basket of ITU for 2025: the cheapest plan of the largest operator with at least 5 GB a month, taxes included, in US dollars. [ITU](source:itu-ipb-2025-baskets). The cheapest plan of one country may have a thousand times the speed of another’s, so the tables group plans by advertised speed. Advertised speed is not measured speed.'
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
				p: 'Each bar shows the median price as a share of monthly income in one group of economies. For each economy, monthly income is annual gross national income per person divided by twelve. It includes children in the population count.'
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
				p: 'The line is a target, not a measurement: entry-level broadband for less than {costTarget} of monthly income. [Broadband Commission](source:broadband-commission-target-2). In {costIncomeYear}, {costMeets} of {costOf} economies meet it for mobile data, and {costMeetsFixed} of {costOfFixed} for a home connection, where the medians are higher still:'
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
				p: 'A typical employee is the median employee, half earn less and half more. Employees are only part of those who work: {costEmployeesMLI} in Mali and {costEmployeesBFA} in Burkina Faso, against {costEmployeesGBR} in the United Kingdom. [ILOSTAT](source:ilostat-emp-ste-2026-12). Farmers, traders and family workers are not in the median. Earnings are survey estimates and change from year to year: with the median pay of one year earlier, a month of data would take {costTimeYearBeforeBFA} instead of {costTimeBFA} in Burkina Faso, and {costTimeYearBeforeMLI} instead of {costTimeMLI} in Mali. At the mean wage, which high earners pull up, the times would be shorter. [ILOSTAT](source:ilostat-ear-ehra-2026-12). Hours are those reported by employees in each country. [ILOSTAT](source:ilostat-how-xees-2026-12), [ILOSTAT](source:ilostat-ear-emtm-2026-12).'
			},
			{ h: 'Sources and rights' },
			{
				p: 'Values of ITU come from two publications. The ICT Price Baskets, December 2025 release, state no license, and ITU’s website reserves all rights: we cite their values as facts, with credit, and do not pass on the files. Facts and Figures 2026 is published under the CC BY-NC-SA 3.0 IGO license: we show its values with credit on this noncommercial site. Offers are facts read from the operators’ pages, named with a link. ILOSTAT and the World Bank publish under CC BY 4.0. The exchange rates of the Federal Reserve are in the public domain.'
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
