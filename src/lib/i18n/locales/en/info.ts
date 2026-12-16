/**
 * Text of the notes panel. Links are written [label](target): a target starting with
 * `source:` points to a record in the source list, and one starting with `asset:` to a file in
 * `static/`. {placeholders} come from the computed
 * facts, so no number is typed twice.
 */
import type { InfoSection } from '../../types';

export const info: readonly InfoSection[] = [
	{
		id: 'about',
		title: 'About',
		blocks: [
			{
				p: 'How We Connect shows how large everyday Internet use has become. It starts with one published number and compares it with things whose size you already know.'
			},
			{
				p: 'All of it happens in one space at one scale. The hard drive, Taipei 101, the Earth and the Moon stand at their true sizes and distances from each other. Only the viewpoint moves, unless a note here says otherwise.'
			},
			{
				p: 'The second part uses the same drives for another question: what do people download? There they are no longer a measure of size. Each of 100 drives stands for 1%.'
			},
			{
				p: 'The third part asks who is using the Internet. There, a person, a drive or a block stands for a share of something else in almost every scene. The notes on each scene say of what.'
			},
			{
				p: 'The fourth part follows a signal from a flat in Taipei to the coast. It passes through the equipment that carries data. The island and the city are real, the street and the networks are invented.'
			},
			{
				p: 'The fifth part follows a submarine cable from Taiwan to the deep sea and then shows how many cables there are. The sixth part looks for places that no cable reaches: an aircraft, a ship, a mountain and Antarctica.'
			}
		]
	},
	{
		id: 'sources',
		title: 'Data sources',
		blocks: [
			{ p: 'Each figure on the page comes from one of these documents or is calculated from them.' },
			{ h: 'Internet traffic' },
			{
				sources: [
					'itu-ff2026-pdf',
					'itu-ff2026-internet-traffic-page',
					'itu-aggregates-nov-2026',
					'itu-handbook-2026'
				]
			},
			{ h: 'Storage devices' },
			{
				sources: [
					'seagate-barracuda-datasheet-ds2131-2',
					'seagate-barracuda-manual-100804187-rev-h',
					'sata-revision-3-0-gold',
					'kingston-dtx-datasheet',
					'kingston-flash-memory-guide',
					'usb-3-1-legacy-cable-connector-rev-1-0'
				]
			},
			{ h: 'Things for comparison' },
			{
				sources: [
					'cdc-nchs-body-measurements',
					'nsw-apartment-design-guide-part-4',
					'cvu-taipei-101',
					'chang-taipei-101-structural-slides',
					'nasa-descent-fuel-cruise-altitude',
					'airbus-a320neo',
					'nasa-iss-facts-and-figures'
				]
			},
			{ h: 'Earth, Moon and orbits' },
			{
				sources: [
					'nssdca-earth-fact-sheet',
					'nssdca-moon-fact-sheet',
					'nasa-space-place-moon-distance',
					'esa-types-of-orbits',
					'space-com-starlink-lowering',
					'newspaceeconomy-constellations-2026',
					'ses-o3b-mpower-factsheet'
				]
			},
			{ h: 'Maps and network' },
			{
				sources: [
					'noaa-etopo-2022',
					'natural-earth-vectors',
					'aws-terrain-tiles',
					'nasa-svs-cgi-moon-kit',
					'cables-openstreetmap',
					'cables-noaa',
					'cables-acma',
					'cables-emodnet',
					'cables-british-columbia',
					'geonames',
					'wikipedia-cable-systems',
					'wikidata-place-coordinates'
				]
			},
			{ h: 'What people download' },
			{
				sources: [
					'sandvine-gipr-2024-traffic-mix',
					'applogic-gipr-via-satellite-2026',
					'ericsson-short-form-video-2025',
					'arcep-interconnexion-2026',
					'bipt-mobile-media-share-2026'
				]
			},
			{ h: 'Who owns the apps' },
			{
				sources: [
					'meta-10k-2023',
					'alphabet-10k-2023',
					'tiktok-scotus-application-2024',
					'snap-10k-2022',
					'netflix-10k-2023',
					'disney-10k-2023',
					'telegram-privacy-2024',
					'x-corp-scotus-2024',
					'amazon-10k-2023',
					'microsoft-ar-2023',
					'tiktok-usds-jv-2026',
					'xai-x-merger-2025',
					'xai-joins-spacex-2026',
					'disney-10k-2026'
				]
			},
			{ h: 'People and connected machines' },
			{
				sources: [
					'itu-ff2026-internet-use',
					'itu-aggregates-nov-2026-people',
					'itu-hh-manual-2020',
					'ericsson-mobility-report-nov-2026-devices',
					'ericsson-iot-outlook-nov-2026',
					'bipt-market-2024',
					'bipt-market-2025',
					'bnetza-annual-report-2025',
					'miit-monthly-2026-10',
					'iot-analytics-state-of-iot-2026'
				]
			},
			{ h: 'Bots and crawlers on the web' },
			{
				sources: [
					'cloudflare-radar-2025-year-in-review-bots',
					'cloudflare-who-is-crawling-2025',
					'cloudflare-bot-score-docs',
					'cloudflare-crawl-to-click-2025',
					'cloudflare-content-independence-2026',
					'fastly-ai-traffic-2026-06',
					'wikimedia-pageviews-api'
				]
			},
			{ h: 'Connections at home' },
			{
				sources: [
					'ieee-802-3',
					'ieee-802-11',
					'rfc-1812',
					'microsoft-wifi-help',
					'fcc-68-500',
					'tripplite-n201',
					'tplink-archer-ax55',
					'cht-wx3400-manual',
					'kbro-wifi-modem',
					'itu-t-g984-1',
					'wikipedia-fttx',
					'ncc-broadband-accounts',
					'cht-hinet-light',
					'building-rule-2021',
					'ncc-fibre-loop-study-2013'
				]
			},
			{ h: 'Base stations' },
			{
				sources: [
					'ncc-base-stations',
					'ncc-cositing',
					'itu-r-m2412',
					'itu-t-k97',
					'itu-t-k112',
					'itu-t-gstr-tn5g',
					'ericsson-mwo-2025',
					'commons-zhulin-2021'
				]
			},
			{ h: 'Providers and their equipment' },
			{
				sources: [
					'cht-20f-2025',
					'itu-t-g984-1-networks',
					'etsi-en-300-119-2',
					'hubersuhner-ngr-900',
					'huawei-ma5800',
					'arista-7800r3',
					'intertubes-2015',
					'wikipedia-opgw',
					'nist-speed-of-light'
				]
			},
			{ h: 'Buildings and streets' },
			{
				sources: ['whe-report-61', 'whe-report-63', 'taipei-road-excavation-ordinance']
			},
			{ h: 'Networks and exchange points' },
			{
				sources: [
					'isoc-critical-properties-2020',
					'rfc4271',
					'rfc7311',
					'rfc9234',
					'ripe-as-numbers',
					'cidr-report-2026-12-16',
					'potaroo-bgp-table-2026-12-16',
					'huston-bgp-2025',
					'nro-delegated-stats-2026-12-16',
					'pch-survey-2021',
					'linx-private-interconnect',
					'ixf-ixp-definition',
					'pch-ixp-directory',
					'peeringdb-ix-2026-12-16',
					'tpix-site',
					'cht-twix'
				]
			},
			{ h: 'The cable across the Pacific' },
			{
				sources: [
					'fcc-da-22-141',
					'fcc-da-21-1128',
					'moda-plan-2022',
					'moda-damage-report-2025',
					'moda-cable-faults-2026-12-15',
					'pldc-landing-2018',
					'pldc-home',
					'icpc-unep-2009',
					'icpc-glossary',
					'itu-t-g972-2024'
				]
			},
			{ h: 'The sea' },
			{
				sources: ['gebco-2026', 'noaa-ocean-light', 'pope-fry-1997']
			},
			{ h: 'Cables and light' },
			{
				sources: [
					'icpc-unep-2009-fig24',
					'icpc-unep-2009-text',
					'itu-g978-2025',
					'itu-g654-2024',
					'subcom-us11977267',
					'itu-gsup39-2025',
					'lightera-scuba-125',
					'hengtong-wo2021003805',
					'rp-fiber-communications',
					'nasa-visible-light',
					'wikipedia-submarine-cable',
					'tricoflex-tricogreen',
					'cmc-ntd10-1981',
					'cmc-ntd10-2011',
					'wikipedia-pencil'
				]
			},
			{ h: 'All cables and records' },
			{
				sources: [
					'stf-report-15',
					'stf-report-15-capacity',
					'tg-how-many-2026',
					'tg-faq',
					'tg-myth-99',
					'itu-iab-2026',
					'fcc-capacity-2025',
					'epsg-7030',
					'meta-2020',
					'meta-2021',
					'meta-2025',
					'2africa-site',
					'land-gr',
					'tg-redsea-2024',
					'tg-hormuz-2026',
					'capacity-pearls-2026',
					'smw3-operator',
					'dcd-smw3-2024',
					'meta-waterworth-2025'
				]
			},
			{ h: 'Equipment of aircraft' },
			{
				sources: [
					'boeing-787-planning',
					'airbus-a350-planning',
					'kontron-a201',
					'kontron-4608',
					'kontron-4780',
					'viasat-gat-5520',
					'satcom-guru-848',
					'astronics-aeroshield',
					'astronics-f310',
					'us-8760354',
					'hughes-fdx',
					'ses-esa',
					'thinkom-ka2517',
					'cfr-47-22-925',
					'ecc-report-233',
					'gogo-atg',
					'viasat-ean',
					'delta-wifi',
					'qantas-wifi',
					'qatar-press-2026-08',
					'tap-wifi'
				]
			},
			{ h: 'Satellites and delay' },
			{
				sources: [
					'bipm-metre',
					'soler-eisemann-1994',
					'mcdowell-constellations-2026-12-14',
					'eoportal-alphasat',
					'ookla-inflight-2025q1',
					'raman-2023',
					'asad-ullah-2025',
					'mohan-2024',
					'huston-starlink-2024'
				]
			},
			{ h: 'Ship, mountains and Antarctica' },
			{
				sources: [
					'marinelink-hugo-2004',
					'maib-g-washington-2020',
					'natural-earth-10m',
					'sailor-900-manual',
					'intellian-v100nx',
					'ilo-mlc-compendium-2026',
					'ilo-mlc-dates',
					'seafarers-happiness-q3-2026',
					'us-cfr-47-80-gmdss',
					'terrain-tiles',
					'bc-data-catalogue',
					'ised-national-broadband-data',
					'ised-satellite-licences',
					'starlink-standard-spec',
					'awi-neumayer-iii',
					'hba-halley-vi',
					'antarctic-cable-workshop-2021',
					'nsf-morale-2023',
					'antarctica-nz-2023',
					'aad-satellite-history',
					'wikipedia-tristan',
					'itu-coverage-2025'
				]
			}
		]
	},
	{
		id: 'methodology',
		title: 'Methodology',
		blocks: [
			{ h: 'What counts as Internet traffic', id: 'traffic' },
			{
				p: 'The International Telecommunication Union (ITU) estimates two figures for {year}: {fixed} over fixed broadband and {mobile} over mobile broadband. It does not publish their sum. We add them and get {annual}. [ITU, Facts and Figures 2026](source:itu-ff2026-pdf).'
			},
			{
				p: 'ITU counts what people and organizations send and receive at their own connection, uploads and downloads together. A phone on Wi-Fi counts as fixed traffic. Traffic that never reaches such a connection, for example between data centers, is not part of the definition as we read it. [ITU handbook, 2026](source:itu-handbook-2026).'
			},
			{ h: 'How the picture is built' },
			{
				list: [
					'The drives stand at a point in Taipei. The stack grows straight up from there, and the maps under it are real elevation data.',
					'The chain of USB drives runs alongside the line from the Earth to the Moon, {offset} to one side. It starts level with the center of the Earth and the Moon is shown at its mean distance.',
					'The camera moves at an even pace in powers of ten. Distances on screen are true at every moment, and the bar at the bottom right gives the scale.',
					'Close-up models are used while a drive is large on screen. Farther away, one textured shape stands for all of them.'
				]
			},
			{ h: 'Where the shares of downloads come from' },
			{
				p: 'One report supplies every share in the second part: the Global Internet Phenomena Report, published in March 2024 by Sandvine, now AppLogic Networks. The company sells software that recognizes traffic in the networks of operators. The data are from 2023; the report does not say which months. [Sandvine, 2024](source:sandvine-gipr-2024-traffic-mix).'
			},
			{
				p: 'Newer editions exist. The one of 2025 has no shares of this kind, and the full one of 2026 was not openly available when we checked.'
			},
			{
				list: [
					'Who was measured: “tens of millions” of subscribers of “dozens” of operators, all customers of the company. Their names and countries are not given.',
					'What was measured: data per subscriber and day, averaged over everyone, including people who do not use a given app.',
					'Downloads, which the report calls downstream, are data sent to the subscriber. Uploads, or upstream, go the other way. The shares here count downloads only.',
					'Fixed networks are cable, fiber, DSL and fixed wireless. A subscriber is a household with everything on its Wi-Fi.',
					'Mobile networks are 3G, 4G and 5G. A subscriber is one phone user.'
				]
			},
			{ h: 'How traffic is sorted' },
			{
				list: [
					'By content: what the data is, such as on-demand streaming or a video call. The report has eleven groups. It names them but does not define them.',
					'By application: which app or service the data belongs to. The software recognizes apps by patterns in their traffic. The report says that it classifies more than 95% of all traffic.',
					'By application category: whole apps in 14 groups, such as social media or video.',
					'By company: our own step. We add up the listed apps of each owner.'
				]
			},
			{
				p: 'These are separate ways to sort the same data. The report does not say how much of each kind of content came through each app. That is why the drives lose their colors before they are sorted in a new way.'
			},
			{
				p: 'A share of downloads counts bytes. It is not a share of people, of time or of requests. A minute of video moves far more data than a minute of text messages, so a small share does not mean little use.'
			}
		]
	},
	{
		id: 'calculations',
		title: 'Calculations',
		blocks: [
			{
				p: 'Units are decimal: 1 TB is 10¹² bytes and 1 ZB is 10²¹ bytes. All results are computed with exact arithmetic.'
			},
			{ h: 'From one zettabyte to devices', id: 'devices' },
			{
				table: [
					['1 ZB ÷ 1 TB', '{hddCount} hard drives'],
					['1 ZB ÷ 128 GB', '{usbCount} USB flash drives']
				]
			},
			{ h: 'The stack of hard drives', id: 'stack' },
			{
				p: 'One drive is 19.99 mm high, the maximum in the data sheet of a Seagate BarraCuda 1 TB. [Data sheet](source:seagate-barracuda-datasheet-ds2131-2).'
			},
			{
				table: [
					['{hddCount} × 19.99 mm', '{stack}'],
					['Compared with the Earth’s diameter', '{stackEarths} times'],
					['Drives to pass Taipei 101 (508 m)', '{tower}'],
					['Drives to reach a cruising airliner (11 km)', '{airliner}'],
					['Drives to reach the Space Station (about 400 km)', '{station}'],
					['Drives to leave low Earth orbit (2,000 km)', '{orbit}']
				]
			},
			{ h: 'The chain of USB flash drives', id: 'chain' },
			{
				p: 'One drive is 67.3 mm long, cap and keyring loop included. [Kingston data sheet](source:kingston-dtx-datasheet).'
			},
			{
				table: [
					['{usbCount} × 67.3 mm', '{chain}'],
					['Mean distance to the Moon, center to center', '{moon}'],
					['Chain ÷ distance to the Moon', '{chainMoons}'],
					['Mean distance between the surfaces', '{moonSurface}']
				]
			},
			{ h: 'A whole year', id: 'year' },
			{
				table: [
					['{annual} ÷ 128 GB', '{usbYear} USB flash drives'],
					['Laid end to end', '{chainYear}, {chainYearMoons} times the distance to the Moon'],
					['{annual} ÷ 1 TB', '{hddYear} hard drives'],
					['Stacked', '{stackYear}']
				]
			},
			{ h: 'Every second', id: 'second' },
			{
				table: [
					['Seconds in {year}', '{seconds}'],
					['{annual} ÷ seconds', '{rate} TB per second'],
					['Counter', '{rateGb} GB per second × time since this page opened']
				]
			},
			{
				p: 'Each block in the scene holds 292 drives. The counter is this average multiplied by your own clock. It does not measure live traffic.'
			},
			{ h: 'Shares of downloads', id: 'shares' },
			{
				p: 'A share is the published volume divided by all downloads on the same network, both per subscriber and day. For mobile networks we add up the 14 groups of Table 3, because the printed total, 1.6 GB, is too coarse. For fixed networks we use the printed total of Table 2.'
			},
			{
				table: [
					[
						'Streaming, mobile',
						'({contentOnDemandStreamingVolume} + {contentLiveStreamingVolume}) ÷ {mobileTotal} = {figureStreaming}'
					],
					['Messaging, mobile', '{contentMessagingVolume} ÷ {mobileTotal} = {figureMessaging}'],
					['The three largest apps, mobile', '{figureTopAppsVolume} ÷ {mobileTotal} = {figureTopApps}'],
					[
						'Apps of {nameMeta}, {nameAlphabet} and {nameBytedance}, mobile',
						'{figureTopCompaniesVolume} ÷ {mobileTotal} = {figureTopCompanies}'
					],
					['{nameNetflix}, mobile', '{mobileNetflixVolume} ÷ {mobileTotal} = {figureNetflixMobile}'],
					['{nameNetflix}, fixed', '{fixedNetflixVolume} ÷ {fixedTotal} = {figureNetflixFixed}'],
					['Everything else', 'all downloads − the listed rows']
				]
			},
			{
				p: 'Sums are made before rounding, so they can differ in the last digit from a sum of the rounded shares.'
			},
			{ h: 'People and machines', id: 'user-shares' },
			{
				p: 'Each line has its own total. Amounts are those the sources print.'
			},
			{
				table: [
					['People offline', '100% − {usersPeopleOnlineOnline} = {usersPeopleOnlineOffline}'],
					[
						'Machines among mobile connections, world',
						'{usersMobileConnectionsMachinesAmount} ÷ ({usersMobileConnectionsPersonalAmount} + {usersMobileConnectionsMachinesAmount}) billion = {usersMobileConnectionsMachines}'
					],
					[
						'Machines among SIM cards, Belgium',
						'{usersBelgiumSimsMachinesAmount} ÷ ({usersBelgiumSimsPersonalAmount} + {usersBelgiumSimsMachinesAmount}) million = {usersBelgiumSimsMachines}'
					],
					[
						'Machines in mobile data, Belgium',
						'{usersBelgiumDataMachinesAmount} ÷ ({usersBelgiumDataPersonalAmount} + {usersBelgiumDataMachinesAmount}) million GB = {usersBelgiumDataMachines}'
					],
					[
						'Machines in requests for web pages',
						'{usersPageRequestsOtherBots} + {usersPageRequestsGooglebot} + {usersPageRequestsAiBots} = {usersMachinesPages}'
					],
					['People in all requests', '100% − {usersAllRequestsMachines} = {usersAllRequestsPeople}']
				]
			},
			{ h: 'The journey of a signal', id: 'journey' },
			{
				table: [
					[
						'Lines with fiber (FTTx), Taiwan',
						'{travelLinesFttxPart} ÷ {travelLinesFttxWhole} = {travelLinesFttx}'
					],
					[
						'Networks at the end of a path',
						'{travelNetworksAtTheEndPart} ÷ {travelNetworksAtTheEndWhole} = {travelNetworksAtTheEnd}'
					],
					['Computer to the provider’s building', '{travelWay}'],
					['{travelWay} ÷ {travelLightSpeed}', '{travelWayTime} millionths of a second'],
					['Taipei to Los Angeles', '{travelPacific}']
				]
			},
			{
				p: 'The speed is that of light in empty space, so the time is the shortest possible one. The distance between the cities is measured along the surface of a globe with a radius of 6,371 km.'
			},
			{ h: 'Across the ocean' },
			{
				table: [
					['{oceanExample} ÷ {oceanRoundSpeed}', '{oceanTime}'],
					['Upper limit of the way to California', '{oceanTrunk} + {oceanBranch} = about {oceanLongestWay}'],
					[
						'{oceanWavelengths} wavelengths × {oceanWavelengthRate} gigabits per second',
						'{oceanPairCapacity} terabits per second'
					],
					['{oceanPairCapacity} terabits ÷ 8 bits per byte', '{oceanPairTerabytes} terabytes'],
					['{oceanLengthElsewhere} million km ÷ {oceanEquator}', 'more than {oceanTrips} trips around Earth'],
					['{oceanLength} ÷ {oceanEquator}', 'about {oceanTripsReported} trips around Earth'],
					['{oceanRecord} ÷ {oceanEquator}', 'about {oceanRecordOverEquator} more than one trip'],
					['{oceanMapLength} on our map ÷ {oceanLength}', '{oceanMapShare}']
				]
			},
			{ h: 'Through space' },
			{
				table: [
					['{remoteHighWay} ÷ {oceanVacuum}', '{remoteHighTime}'],
					['{remoteLowWay} ÷ {oceanVacuum}', '{remoteLowTime}'],
					['Data for each active passenger', '{remoteCapacity} Mbps ÷ number of active passengers']
				]
			},
			{
				p: 'Each way has four parts: up to the satellite, down to the ground station, and the same for the answer. The positions are those of the picture. For these distances Earth is a sphere with a radius of 6,371 km. Its real shape is slightly flattened. That changes the results by little more than a tenth of a percent.'
			}
		]
	},
	{
		id: 'online',
		title: 'What we do online',
		blocks: [
			{
				p: 'The drives now stand for percent, not for terabytes. Imagine 100 GB of mobile downloads: each of the 100 drives is 1% of them.'
			},
			{
				p: 'The 100 GB are an example. They are not a part of the {annual} from the beginning. That figure estimates uploads and downloads of the whole world in {year}. The shares come from a sample of networks in 2023 and count downloads only. Multiplying one by the other would not give a measured result, so we do not do it.'
			},
			{
				table: [
					['Report', 'Global Internet Phenomena Report'],
					['Publisher', 'Sandvine, March 2024'],
					['Data from', '2023'],
					['Shares', 'Tables 5, 6 and 7'],
					['All downloads', 'Tables 2 and 3'],
					['Mobile, per subscriber and day', '{mobileTotal}'],
					['Fixed, per subscriber and day', '{fixedTotal}']
				]
			},
			{ h: 'How 100 drives are shared out' },
			{
				p: 'Shares are rarely whole numbers, but drives are. First, each group gets the whole drives that its share covers. The drives left over go one by one to the groups with the largest fractions. This is the largest remainder method. It always uses exactly 100 drives.'
			},
			{
				p: 'The labels show the share, not the number of drives, so the two can differ a little. {nameDisneyPlus} has {mobileDisneyPlus} of mobile downloads and gets one drive.'
			},
			{ h: 'Streaming and the rest', id: 'online-streaming' },
			{
				p: 'Here the report sorts mobile downloads by content (Table 5). Each row gives the data per subscriber and day, its share of all downloads, and the percentage printed in the report. The two agree when rounded.'
			},
			{
				table: [
					[
						'On-demand streaming',
						'{contentOnDemandStreamingVolume}, {contentOnDemandStreaming} (printed {contentOnDemandStreamingPrinted})'
					],
					[
						'File delivery',
						'{contentFileDeliveryVolume}, {contentFileDelivery} (printed {contentFileDeliveryPrinted})'
					],
					[
						'Live streaming',
						'{contentLiveStreamingVolume}, {contentLiveStreaming} (printed {contentLiveStreamingPrinted})'
					],
					['Games', '{contentGamingVolume}, {contentGaming} (printed {contentGamingPrinted})'],
					[
						'Video calls',
						'{contentVideoCallsVolume}, {contentVideoCalls} (printed {contentVideoCallsPrinted})'
					],
					[
						'Web browsing',
						'{contentWebBrowsingVolume}, {contentWebBrowsing} (printed {contentWebBrowsingPrinted})'
					],
					['Messaging', '{contentMessagingVolume}, {contentMessaging} (printed {contentMessagingPrinted})'],
					[
						'Voice calls',
						'{contentVoiceCallsVolume}, {contentVoiceCalls} (printed {contentVoiceCallsPrinted})'
					],
					['Other', '{contentOtherVolume}, {contentOther}']
				]
			},
			{
				p: 'Streaming is the sum of on-demand and live: {figureStreamingVolume} of {mobileTotal}, or {figureStreaming}. It is not only films and series. The report says that on-demand streaming is larger than the video apps alone mainly because of social media.'
			},
			{
				p: '“Other” is what remains when the rows above are taken from the total. Nearly all of it is a group of the same name in the report, which does not explain it. It also holds two groups far below 0.01%: machines talking to machines (68 KB) and augmented and virtual reality (1 KB).'
			},
			{
				p: 'The report contradicts itself on this table. Its appendix repeats the same numbers in the same order, but five of the labels have changed places. There, live streaming has 11% and file delivery 7%, instead of 7% and 11%. The labels in the appendix follow the order of the table for fixed networks, so they were probably copied from it by mistake. We use Table 5. With the labels of the appendix, streaming would be 68% instead of 64%. Both are about two-thirds.'
			},
			{ h: 'Apps', id: 'online-apps' },
			{
				p: 'Table 7 lists the ten apps with the most mobile downloads. Each row gives the data per subscriber and day, its share of all downloads, and the percentage printed in the report.'
			},
			{
				table: [
					['{nameYoutube}', '{mobileYoutubeVolume}, {mobileYoutube} (printed {mobileYoutubePrinted})'],
					['{nameFacebook}', '{mobileFacebookVolume}, {mobileFacebook} (printed {mobileFacebookPrinted})'],
					['{nameTiktok}', '{mobileTiktokVolume}, {mobileTiktok} (printed {mobileTiktokPrinted})'],
					[
						'{nameInstagram}',
						'{mobileInstagramVolume}, {mobileInstagram} (printed {mobileInstagramPrinted})'
					],
					['{nameSnapchat}', '{mobileSnapchatVolume}, {mobileSnapchat} (printed {mobileSnapchatPrinted})'],
					['{nameNetflix}', '{mobileNetflixVolume}, {mobileNetflix} (printed {mobileNetflixPrinted})'],
					[
						'{nameDisneyPlus}',
						'{mobileDisneyPlusVolume}, {mobileDisneyPlus} (printed {mobileDisneyPlusPrinted})'
					],
					['{nameWhatsapp}', '{mobileWhatsappVolume}, {mobileWhatsapp} (printed {mobileWhatsappPrinted})'],
					['{nameTelegram}', '{mobileTelegramVolume}, {mobileTelegram} (printed {mobileTelegramPrinted})'],
					['{nameX}', '{mobileXVolume}, {mobileX} (printed {mobileXPrinted})'],
					['All other apps', '{mobileOtherVolume}, {mobileOther}']
				]
			},
			{
				p: 'Our shares are lower than the printed ones because they are shares of everything. {mobileYoutubeVolume} for {nameYoutube} is {mobileYoutube} of the {mobileTotal} that a mobile subscriber downloads in a day. The report prints {mobileYoutubePrinted}. Its percentages only fit a smaller total of about 1,130 MB, which it does not explain.'
			},
			{
				p: 'The report itself shows that the printed values cannot be shares of all downloads. Five of the ten apps are social media, and their printed values add up to 48%. For all social media together, the report gives 35%.'
			},
			{
				p: 'We therefore divide the printed volumes by all downloads. This way 100% means the same in every step.'
			},
			{
				p: '“All other apps” is the total minus the ten listed apps. It also holds traffic that the software did not recognize. An app that is not listed is not zero. It had at most as much as the tenth, {mobileXVolume}.'
			},
			{ h: 'Companies', id: 'online-companies' },
			{
				p: 'Here the apps of Table 7 are grouped by the company that owned them in 2023.'
			},
			{
				table: [
					['{nameMeta}: {nameFacebook}, {nameInstagram}, {nameWhatsapp}', '{figureMetaVolume}, {figureMeta}'],
					['{nameAlphabet}: {nameYoutube}', '{figureAlphabetVolume}, {figureAlphabet}'],
					['{nameBytedance}: {nameTiktok}', '{figureBytedanceVolume}, {figureBytedance}'],
					['The three together', '{figureTopCompaniesVolume}, {figureTopCompanies}']
				]
			},
			{
				p: 'The sums contain only apps that the table lists. {nameMeta} also runs Messenger and {nameAlphabet} also runs Google Search, for example. These are part of “All other apps”, because their volumes are not in the table. So a sum here is not all the traffic of a company.'
			},
			{
				table: [
					['{nameSnapchat}', '{nameSnap}'],
					['{nameDisneyPlus}', '{nameDisney}'],
					['{nameX}', '{nameXCorp}'],
					['{nameAmazonPrime} (listed for fixed networks)', '{nameAmazon}'],
					['{nameXboxLive} (listed for fixed networks)', '{nameMicrosoft}']
				]
			},
			{
				p: '{nameNetflix} has no parent company. {nameTelegram} belongs to Telegram Group Inc., which is private. The owners come from annual reports, court papers and, for {nameTelegram}, its privacy policy. Three things changed in 2023 or later:'
			},
			{
				list: [
					'{nameTiktok}: since January 2026 a joint venture runs the app in the United States. {nameBytedance} keeps 19.9% of it. [TikTok](source:tiktok-usds-jv-2026).',
					'{nameX}: the company was Twitter, Inc. until it became {nameXCorp} in March 2023. xAI bought it in March 2025, and SpaceX bought xAI in February 2026. [TechCrunch](source:xai-x-merger-2025), [xAI](source:xai-joins-spacex-2026).',
					'{nameDisneyPlus}: the Indian business of {nameDisney} went into a joint venture in November 2024. {nameDisney} holds 37% of it. [Disney](source:disney-10k-2026).'
				]
			},
			{
				p: 'The report also has a table of brands with all their services (Table 1). It gives {nameMeta} 22%, {nameAlphabet} 20% and {nameTiktok} 12% of mobile traffic. It does not say whether uploads are included, and it is a different measure, so we do not mix the two.'
			},
			{ h: 'Mobile and fixed networks', id: 'online-networks' },
			{
				p: 'The two groups of 100 drives compare kinds of network, not places. A phone on Wi-Fi counts as fixed. The same phone on 5G counts as mobile, also at home.'
			},
			{
				table: [
					['{nameNetflix}', 'mobile {figureNetflixMobile}, fixed {figureNetflixFixed}'],
					[
						'{nameFacebook}, {nameTiktok}, {nameInstagram} and {nameSnapchat} together',
						'mobile {figureSocialMobile}, fixed {figureSocialFixed}'
					]
				]
			},
			{
				p: 'For the whole category of social media, which has more apps in it, the report gives 35% on mobile and 18% on fixed networks.'
			},
			{
				p: 'Both sides have 100 drives, but not the same amount of data. A fixed connection downloads {fixedTotal} a day, about nine times as much as a mobile subscriber with {mobileTotal}. So a larger share does not always mean more data. {nameFacebook} has a larger share on mobile networks, {mobileFacebook} against about {fixedFacebook}, but more data on fixed ones: {fixedFacebookVolume} against {mobileFacebookVolume}.'
			},
			{ p: 'The ten largest apps on fixed networks (Table 6), as above:' },
			{
				table: [
					['{nameYoutube}', '{fixedYoutubeVolume}, {fixedYoutube} (printed {fixedYoutubePrinted})'],
					['{nameNetflix}', '{fixedNetflixVolume}, {fixedNetflix} (printed {fixedNetflixPrinted})'],
					['{nameFacebook}', '{fixedFacebookVolume}, {fixedFacebook} (printed {fixedFacebookPrinted})'],
					['{nameTiktok}', '{fixedTiktokVolume}, {fixedTiktok} (printed {fixedTiktokPrinted})'],
					[
						'TV services of network operators',
						'{fixedOperatorContentVolume}, {fixedOperatorContent} (printed {fixedOperatorContentPrinted})'
					],
					[
						'{nameAmazonPrime}',
						'{fixedAmazonPrimeVolume}, {fixedAmazonPrime} (printed {fixedAmazonPrimePrinted})'
					],
					[
						'{nameDisneyPlus}',
						'{fixedDisneyPlusVolume}, {fixedDisneyPlus} (printed {fixedDisneyPlusPrinted})'
					],
					['{nameXboxLive}', '{fixedXboxLiveVolume}, {fixedXboxLive} (printed {fixedXboxLivePrinted})'],
					['{nameInstagram}', '{fixedInstagramVolume}, {fixedInstagram} (printed {fixedInstagramPrinted})'],
					['{nameSnapchat}', '{fixedSnapchatVolume}, {fixedSnapchat} (printed {fixedSnapchatPrinted})'],
					['All other apps', '{fixedOtherVolume}, {fixedOther}']
				]
			},
			{
				p: 'These shares are whole percents. The report prints the three largest volumes in tenths of a gigabyte, so their shares are only known to within half a point.'
			},
			{
				p: 'The two lists do not hold the same apps. One that is missing from a list is outside the ten largest, not zero. The TV services are a group of many operators and have no single owner. {nameAmazonPrime} means the video service, not the membership.'
			},
			{
				p: 'A newer table by the same company, published in July 2026, gives {nameYoutube} 13% and {nameNetflix} 10% on fixed networks, as here. It does not say whether uploads are included, so we use it only to check ours. [Via Satellite](source:applogic-gipr-via-satellite-2026).'
			},
			{ h: 'One video, several labels' },
			{ p: 'Take a single Reel on {nameInstagram}. It can be counted as:' },
			{
				table: [
					['Application', '{nameInstagram}'],
					['Company', '{nameMeta}'],
					['Application category', 'Social media'],
					['Content category', 'On-demand streaming'],
					['Network', 'Mobile on 5G, fixed on Wi-Fi']
				]
			},
			{
				p: 'These are different questions about the same data, so their answers must not be added together. The report does not mention Reels. Counting them as on-demand streaming is our reading of it.'
			},
			{ h: 'Why studies disagree' },
			{
				list: [
					'They divide by different totals. {mobileYoutubeVolume} of {nameYoutube} is {mobileYoutubePrinted} of one total and {mobileYoutube} of another, in the same report.',
					'They define groups differently. In a model for Belgium, media have 3% or 19% of mobile data, depending only on the definition. [BIPT, 2026](source:bipt-mobile-media-share-2026).',
					'They sort the same video differently. Ericsson counts part of the video in {nameInstagram} as social networking, not as video. [Ericsson, 2025](source:ericsson-short-form-video-2025).',
					'They measure at different points. In France, Arcep counts by the network that delivers the data. {nameBytedance} has only 1.1% there, because others deliver most of the traffic of {nameTiktok}. [Arcep, 2026](source:arcep-interconnexion-2026).',
					'They cover different people, years and directions.'
				]
			},
			{ p: 'Compare shares only within one study.' }
		]
	},
	{
		id: 'users',
		title: 'Who is using it?',
		blocks: [
			{
				p: 'This part shows seven totals, one after the other. Each is divided into 100 units, or into 1,000 where the machines’ share is very small. One unit stands for:'
			},
			{
				table: [
					['A person', '1% of the people in the world'],
					['A drive, “connections”', '1% of mobile connections, worldwide'],
					['A drive, “SIM cards”', '1% of the SIM cards in Belgium'],
					['A block, “mobile data”', '0.1% of the mobile data in Belgium'],
					['A drive, “web pages”', '1% of the pages requested from Cloudflare'],
					['A drive, “every file”', '1% of all requests to Cloudflare'],
					['A drive, “AI crawlers”', '1% of the requests of AI crawlers']
				]
			},
			{
				p: 'Between two totals the units close into one plain plate, because the totals have nothing to do with each other. A person can have two SIM cards or none. A connection can send much or nothing. A request can fetch a few bytes or a film.'
			},
			{ h: 'Estimates, models and measurements' },
			{
				list: [
					'Estimates: the people online (ITU) and the mobile connections of the world (Ericsson). They combine reported numbers with calculations for what nobody reports.',
					'Measurements: the SIM cards and mobile data of Belgium, which the regulator collects from the operators, and the requests that Cloudflare counts. Whether a request came from a person or a machine is not observed. Rules and a model decide it.',
					'Models: the number of all connected things. We mention it in these notes only.'
				]
			},
			{ h: 'Two kinds of machines' },
			{
				p: 'The machines on mobile networks are things with a connection of their own, such as cars, meters and cameras. Ericsson does not list which ones it counts. The machines on the web are bots: programs that request pages from websites. Different organizations count them in different ways. A bot needs no SIM card, and an electricity meter does not read the news. The two shares can be neither added nor compared.'
			},
			{ h: 'Why none of this applies to all Internet traffic' },
			{
				p: 'The {annual} of the first part are data. Shares of people, connections and requests are not shares of data. The share of data in Belgium is one, but only for the mobile networks of one country.'
			},
			{
				p: 'Many bots are probably not in the {annual} at all. ITU counts data at the connection of the subscriber. A bot in a data center that reads a website in another data center does not pass one. This is our conclusion from the definition. We found no published figure for how much of the world’s data machines move.'
			},
			{ h: 'People', id: 'users-people' },
			{
				p: 'ITU estimates that {usersPeopleOnline} billion people use the Internet in {year}. This is {usersPeopleOnlineOnline} of everyone. About {usersPeopleOffline} billion do not use it. [ITU, Facts and Figures 2026](source:itu-ff2026-internet-use), [ITU data](source:itu-aggregates-nov-2026-people).'
			},
			{
				p: 'Online means having used the Internet at least once in the last three months, from any place and on any device. It says nothing about how often, how fast or at what price. [ITU manual](source:itu-hh-manual-2020).'
			},
			{
				p: 'The number is an estimate, made before the end of the year. Only {usersSurveyed} of 197 economies have reported survey results for 2023 or later. For the others, ITU calculates from subscriptions, prices and income. Surveys rarely ask about children under five.'
			},
			{
				p: 'Offline does not mean out of reach. {usersCovered} of people live where there is at least a 3G signal. Income makes a large difference:'
			},
			{
				table: [
					['High-income countries', '{usersOnlineHighIncome} online'],
					['Upper-middle-income countries', '{usersOnlineUpperMiddleIncome} online'],
					['Lower-middle-income countries', '{usersOnlineLowerMiddleIncome} online'],
					['Low-income countries', '{usersOnlineLowIncome} online']
				]
			},
			{ h: 'Connections', id: 'users-connections' },
			{
				p: 'For December 2026, Ericsson estimates {usersMobileConnectionsPersonalAmount} billion mobile subscriptions and about {usersMobileConnectionsMachinesAmount} billion mobile connections of machines. We add the two. Machines then have about {usersMobileConnectionsMachines}. [Ericsson, subscriptions](source:ericsson-mobility-report-nov-2026-devices), [Ericsson, machines](source:ericsson-iot-outlook-nov-2026).'
			},
			{
				p: 'Subscriptions are not people. Many people have two, some share one, and some are no longer used. Tablets and mobile routers are included.'
			},
			{
				p: 'Ericsson does not say whether the machines are already part of the subscriptions. Its own table shows that they cannot be. Without smartphones, tablets, computers and routers, only {usersOtherSubscriptions} million subscriptions are left.'
			},
			{
				p: 'The share differs between countries. From official counts we calculate {usersMachinesGermany} for Germany at the end of 2025 and {usersMachinesChina} for China in October 2026. China alone has more than half of these machines, so the share in the rest of the world is smaller than {usersMobileConnectionsMachines}. [Bundesnetzagentur](source:bnetza-annual-report-2025), [MIIT](source:miit-monthly-2026-10).'
			},
			{
				p: 'Things that use only Wi-Fi or Bluetooth are missing from this picture. For all connected things together there are only models. They give {usersThingsIotAnalytics} or {usersThingsEricsson} billion for the end of 2026, and not all of these things are on the Internet. [IoT Analytics](source:iot-analytics-state-of-iot-2026), [Ericsson](source:ericsson-iot-outlook-nov-2026).'
			},
			{ h: 'How much the machines send' },
			{
				p: 'Nobody reports this for the world. Ericsson’s table of mobile data has no line for machines. That is a missing number, not a zero. The only open count we found is from Belgium, where the regulator publishes both the cards and their data. The figures are for 2024, the shares are our calculation. [BIPT](source:bipt-market-2024).'
			},
			{
				table: [
					['SIM cards in machines', '{usersBelgiumSimsMachinesAmount} million, {usersBelgiumSimsMachines}'],
					['All other SIM cards', '{usersBelgiumSimsPersonalAmount} million, {usersBelgiumSimsPersonal}'],
					['Data of machines', '{usersBelgiumDataMachinesAmount} million GB, {usersBelgiumDataMachines}'],
					['Data of all others', '{usersBelgiumDataPersonalAmount} million GB, {usersBelgiumDataPersonal}'],
					['One machine, per month', 'about {usersDataPerMachine}'],
					['One other card, per month', 'about {usersDataPerOtherCard}']
				]
			},
			{
				p: 'The share of the data is less than a third of one drive in 100. That is why each drive divides into ten blocks here. Three of the 1,000 blocks stand for the machines.'
			},
			{
				p: 'A machine here is equipment that exchanges data with little or no help from people. This is one country, and only its mobile networks. Cameras and televisions on Wi-Fi at home are not included. A year later the regulator lowered a wider count of connected things for 2024 by 7%. With the same correction, machines would have {usersBelgiumRevised} of the cards. [BIPT, 2026](source:bipt-market-2025).'
			},
			{ h: 'Web pages', id: 'users-pages' },
			{
				p: 'Cloudflare runs a large network that stands between websites and their visitors. It counts the requests and sorts them into people and machines. These are its shares of all requests for web pages from 1 January to 2 December 2025. [Cloudflare, 2025](source:cloudflare-radar-2025-year-in-review-bots).'
			},
			{
				table: [
					['People', '{usersPageRequestsPeople}'],
					['Other bots', '{usersPageRequestsOtherBots}'],
					['Googlebot', '{usersPageRequestsGooglebot}'],
					['AI bots', '{usersPageRequestsAiBots}']
				]
			},
			{
				p: 'The printed shares add up to 100.1% because each is rounded. The labels keep them as printed. For the drives we divide by 100.1.'
			},
			{
				p: 'Cloudflare gives each request a score from 1 to 99. Below 30 it counts as a machine. The score comes from rules and a model that keeps learning. A bot that is not noticed counts as a person. Cloudflare gives no error rate here. [Cloudflare documentation](source:cloudflare-bot-score-docs).'
			},
			{
				list: [
					'“Other bots” are machines that are neither Googlebot nor on Cloudflare’s list of AI bots. Cloudflare does not say what they do. It does not follow that they do harm.',
					'Googlebot collects pages for Google’s search and also for AI, so Cloudflare shows it on its own.',
					'AI bots are known by the name they give. Those that give none are not in this group.'
				]
			},
			{ h: 'Why 57% and 30% are both right' },
			{
				p: 'The two shares come from the same company, the same year and the same way of telling machines from people. Only the thing that is counted differs.'
			},
			{
				p: 'To show one page, a browser asks for the page and then for its images, its fonts and its programs. Each of these is a request of its own. Bots often ask for the page alone. Counted by pages, machines make {usersMachinesPages} of the requests, or 57 in 100. Counted by every request, they make around {usersAllRequestsMachines}. [Cloudflare, July 2025](source:cloudflare-who-is-crawling-2025).'
			},
			{
				p: 'The second number is less exact. Cloudflare writes “around 30%” and gives no period. The {usersAllRequestsPeople} for people are what remains.'
			},
			{
				p: 'Neither number is a share of visitors or of data. Neither is true for the whole web, because Cloudflare sees only the websites of its customers. Other companies see other websites and publish other shares, and most do not say exactly what they count.'
			},
			{
				p: 'Wikipedia and its sister projects publish open data on the same question. From July to November 2026, {usersWikimediaPeople} of their page views were not recognized as automated. These are other sites, another year and another method, so this is a second example and not a confirmation. [Wikimedia](source:wikimedia-pageviews-api).'
			},
			{ h: 'AI crawlers', id: 'users-crawlers' },
			{
				p: 'Here the 100 drives are only the requests of AI crawlers on Cloudflare’s network, in the twelve months to July 2025. [Cloudflare, August 2025](source:cloudflare-crawl-to-click-2025).'
			},
			{
				table: [
					['To train models', '{usersCrawlerPurposeTraining}'],
					['For search', '{usersCrawlerPurposeSearch}'],
					['Because someone asked', '{usersCrawlerPurposeUserAction}']
				]
			},
			{
				p: 'In the last group, a person asks an assistant a question and the assistant fetches a page to answer it. This is a machine that acts for a person at that moment.'
			},
			{
				list: [
					'The purpose is the one that the owner of the crawler states. What happens to the pages afterwards is not measured.',
					'Crawlers that do not give their name are missing. Googlebot and Bingbot are left out too, although they also collect for AI.',
					'With those two included, Cloudflare gives {usersTraining2026} for training in June 2026. The total is a different one, so this is not a decline. [Cloudflare, 2026](source:cloudflare-content-independence-2026).',
					'The last group differs between networks. Fastly, a competitor, gives {usersUserActionFastly} for May 2026. [Fastly](source:fastly-ai-traffic-2026-06).'
				]
			}
		]
	},
	{
		id: 'travel',
		title: 'How data travels',
		blocks: [
			{
				p: 'This part follows a signal from a flat in Taipei to the coast of the Pacific. The kinds of equipment are real, and so is the order in which they are connected. The street, the provider and the networks are invented.'
			},
			{
				table: [
					['Taiwan, Taipei and the coast', 'real maps, simplified'],
					['The street and its buildings', 'invented, with typical dimensions'],
					['The base station', 'invented, with typical dimensions'],
					['The provider’s building', 'invented, its size is our estimate'],
					['Networks, links and routes', 'invented'],
					['The blue signal', 'an illustration, slowed down']
				]
			},
			{
				p: 'Nothing here shows where equipment really stands or where a cable really runs. The way shown is one example. It is not a measurement of your own connection, which may take a different way. That depends on your provider and on the state of the networks.'
			},
			{ h: 'The blue signal', id: 'travel-signal' },
			{
				p: 'The moving light stands for data on their way. In reality one cable or one radio channel carries many signals at once, and none of them can be seen. The tour shows them in one direction only. Real connections carry data both ways.'
			},
			{
				p: 'Real signals are also far faster. From the computer to the provider’s building the line is {travelWay} long here. Light in empty space would cover that in less than a millionth of a second. In a cable it takes a little longer. [NIST](source:nist-speed-of-light).'
			},
			{ h: 'Ethernet', id: 'travel-ethernet' },
			{
				p: 'Ethernet is the common standard for wired networks in homes and offices. [IEEE 802.3](source:ieee-802-3). Here it is the cable between the computer and the router. It is about {travelEthernetLength} long and runs along the wall. Its way through the room is our choice.'
			},
			{
				p: 'The cable is {travelEthernetWidth} thick, and its plug has eight contacts, like real ones. [Cable](source:tripplite-n201), [plug](source:fcc-68-500).'
			},
			{ h: 'Wi-Fi', id: 'travel-wifi' },
			{
				p: 'Wi-Fi is a radio connection over a short distance, within a home or a building. [IEEE 802.11](source:ieee-802-11). Radio waves cannot be seen, and they spread in all directions. The arcs show only the part between the laptop and the router.'
			},
			{
				p: 'Wi-Fi is not the Internet. It only reaches the router. A laptop can be connected to Wi-Fi and still have no Internet access. [Microsoft](source:microsoft-wifi-help).'
			},
			{ h: 'The router', id: 'travel-router' },
			{
				p: 'A router joins networks and passes data on from one to the other. [RFC 1812](source:rfc-1812). The box at home usually also contains a small switch for cables and a Wi-Fi access point. [Example](source:tplink-archer-ax55). So the computer and the laptop can share one connection to the Internet.'
			},
			{ h: 'The fiber-optic terminal', id: 'travel-terminal' },
			{
				p: 'This device is the end of the provider’s optical fiber in the home. Its full name is optical network terminal. It changes light into electrical signals for the Ethernet cable, and back. [ITU-T G.984.1](source:itu-t-g984-1), [Wikipedia](source:wikipedia-fttx).'
			},
			{
				p: 'The terminal and the router can be two devices, as here, or one. Both exist in Taiwan, and we found no figures for how common each is. [Two devices](source:cht-wx3400-manual), [one device](source:kbro-wifi-modem). Where they stand in the flat is our choice.'
			},
			{ h: 'Fiber to the home', id: 'travel-fiber' },
			{
				p: 'Fiber to the home means that the optical fiber runs all the way into the flat or house. With fiber to the building it ends in the building, and another cable covers the rest. [ITU-T G.984.1](source:itu-t-g984-1).'
			},
			{
				p: 'Not every home has a fiber. Taiwan had {travelLines} million fixed broadband lines in October 2026, homes and businesses together. The shares are our calculation. [NCC](source:ncc-broadband-accounts).'
			},
			{
				table: [
					['Fiber for all or part of the way (FTTx)', '{travelLinesFttx}'],
					['Cable modem', '{travelLinesCable}'],
					['Telephone line (ADSL)', '{travelLinesAdsl}']
				]
			},
			{
				p: 'The first line is not the share of homes with fiber in the flat. A fiber service can also end in the building or in a cabinet in the street, with a copper cable for the rest. [Chunghwa Telecom](source:cht-hinet-light).'
			},
			{
				p: 'Buildings differ too. New residential blocks in Taiwan must be wired with fiber. [Regulation](source:building-rule-2021). Many older ones were wired with copper only. [Study, 2013](source:ncc-fibre-loop-study-2013). The tidy riser in the picture is that of a newer or refitted building.'
			},
			{ h: '4G and 5G', id: 'travel-cellular' },
			{
				p: 'A phone can also use a mobile network. Then its signal goes to an antenna outside and not to the router at home. 4G and 5G are two generations of these networks, and both are in use. On 30 November 2026, Taiwan had about {travelLicences4g} licenses for large 4G base stations and about {travelLicences5g} for 5G. [NCC](source:ncc-base-stations).'
			},
			{
				p: 'These are not numbers of places. A license covers one station of one company and one generation. Most stations share their building or mast with another one. [NCC](source:ncc-cositing).'
			},
			{ h: 'Base stations', id: 'travel-station' },
			{
				p: 'A base station links the phones around it with the network of their operator. The antennas on the roof each cover one direction. The cabinet holds the equipment that processes the signals, and the power supply. [ITU-T K.97](source:itu-t-k97), [ITU-T K.112](source:itu-t-k112).'
			},
			{
				p: 'This one is invented. Its parts have the size of published models, and their arrangement follows photographs of roofs in Taiwan. [Example](source:commons-zhulin-2021). Real roofs are often more crowded, because several operators share them. The antennas stand {travelAntennaHeight} above the street and {travelAntennaDistance} from the phone. For tests of networks in dense cities, the ITU assumes {travelSiteSpacing} from one station to the next. [ITU-R M.2412](source:itu-r-m2412).'
			},
			{ h: 'The line behind the antenna', id: 'travel-backhaul' },
			{
				p: 'Radio covers only the way between the phone and the antenna. From the base station the data travel on to the network of the operator. This part is called backhaul. [ITU-T](source:itu-t-gstr-tn5g). Here it is an optical fiber that runs down the building and into the ground.'
			},
			{ h: 'Other ways to connect an antenna', id: 'travel-backhaul-other' },
			{
				p: 'Not every base station has a fiber. Many use a microwave link, which is radio from one dish to another, and a few use copper. Ericsson estimates that in 2025 mobile backhaul was about half microwave and half fiber in the world without North East Asia. For China and North East Asia it gives about {travelBackhaulRadioHere} microwave. [Ericsson, 2025](source:ericsson-mwo-2025).'
			},
			{
				p: 'We read these values from charts. Ericsson sells microwave equipment and does not publish its method. We found no figure for Taiwan alone.'
			},
			{ h: 'Under the street', id: 'travel-ducts' },
			{
				p: 'The fibers of many homes are joined at splitters, in buildings or in the street. From there they share one fiber to the provider’s building. The standard GPON calls up to {travelSplit} subscribers on one fiber realistic. [ITU-T G.984.1](source:itu-t-g984-1-networks). How providers in Taiwan divide their fibers is not known to us.'
			},
			{
				p: 'The lines of the homes and of the base station take separate ways here. That need not be so. One company can run both and use the same buildings for them. [Chunghwa Telecom](source:cht-20f-2025).'
			},
			{ h: 'Internet service providers', id: 'travel-provider' },
			{
				p: 'An Internet service provider sells access to the Internet. It collects the connections of its customers and links them to other networks. The line can belong to another company than the Internet service. [Chunghwa Telecom](source:cht-20f-2025).'
			},
			{
				p: 'The equipment room is representative. We found no open description of a real one in Taiwan. The signal passes three things in it:'
			},
			{
				list: [
					'The distribution frame. The cables from outside end here, and short patch cords lead on. [Example](source:hubersuhner-ngr-900).',
					'The line terminal. It is the counterpart of the terminals in the homes. [Example](source:huawei-ma5800).',
					'A router. Routers like it link the buildings of the provider with each other and with other networks. [Example](source:arista-7800r3).'
				]
			},
			{
				p: 'We took the sizes from these data sheets and from a standard for racks. [ETSI](source:etsi-en-300-119-2). That does not mean that a provider in Taiwan uses these products.'
			},
			{ h: 'Independent networks', id: 'travel-internet' },
			{
				p: 'Nobody runs the Internet as a whole. It consists of networks that decide for themselves. [Internet Society](source:isoc-critical-properties-2020). Engineers call them autonomous systems: a network, or a group of networks, with one routing policy of its own. [RFC 4271](source:rfc4271), [RIPE NCC](source:ripe-as-numbers).'
			},
			{
				p: 'On 16 December 2026, about {travelNetworks} of them were visible from one observation point. [CIDR Report](source:cidr-report-2026-12-16). No point sees them all, so other counts differ. [Huston](source:huston-bgp-2025). The numbers that identify such networks belong to about {travelNetworkHolders} holders. [NRO](source:nro-delegated-stats-2026-12-16).'
			},
			{
				p: 'Most of them are not Internet service providers. A survey of 2021 counted {travelCarriers} providers and carriers. [PCH](source:pch-survey-2021). Companies, universities and public offices have networks too. {travelNetworksAtTheEnd} of the visible networks are only ever the end of a path. They carry no traffic for others. [Huston](source:potaroo-bgp-table-2026-12-16).'
			},
			{
				p: 'The six networks in the picture are invented. We name no real company there, because a name beside a line would say something about its contracts and routes.'
			},
			{ h: 'Peering', id: 'travel-peering' },
			{
				p: 'In peering, two networks exchange traffic for each other’s customers. It does not give access to the rest of the Internet. [PCH](source:pch-survey-2021), [RFC 9234](source:rfc9234). They can use a direct connection between the two, or meet at an exchange point. [LINX](source:linx-private-interconnect).'
			},
			{
				p: 'Most agreements have the same terms for both sides. [PCH](source:pch-survey-2021). But some networks charge for it. [Price list of one provider](source:cht-twix). Peering can make a connection faster, but it need not.'
			},
			{ h: 'Transit', id: 'travel-transit' },
			{
				p: 'In transit, a network pays another one to reach the rest of the Internet. [PCH](source:pch-survey-2021). In the picture, Network C does this. It reaches all the others through Network D.'
			},
			{ h: 'Internet exchange points', id: 'travel-exchange-point' },
			{
				p: 'An Internet exchange point is a shared facility where at least three independent networks can connect and exchange traffic. It does not sell access to the Internet, and it does not run the networks that meet there. [IX-F](source:ixf-ixp-definition).'
			},
			{
				p: 'Such a place consists of switches, not of one central computer. It can be spread over several buildings. [PeeringDB](source:peeringdb-ix-2026-12-16). A member does not automatically exchange traffic with every other member. [TPIX](source:tpix-site).'
			},
			{
				p: 'On 16 December 2026 one directory listed about {travelExchangePoints} active exchange points in the world. [PCH](source:pch-ixp-directory). Another, which the operators fill in themselves, had about {travelExchangeRecords} entries. [PeeringDB](source:peeringdb-ix-2026-12-16). TPIX and TWIX are two in Taiwan. [TPIX](source:tpix-site), [TWIX](source:cht-twix). The one in the picture is neither of them.'
			},
			{ h: 'How a path is found', id: 'travel-bgp' },
			{
				p: 'Networks tell each other which destinations they can reach. They do so with the Border Gateway Protocol, or BGP. [RFC 4271](source:rfc4271).'
			},
			{
				p: 'Each network then chooses among the paths it is offered, by rules of its own. Cost and contracts are examples. BGP does not compare distances or delays between networks, so the chosen path is not always the shortest or the fastest. [RFC 7311](source:rfc7311).'
			},
			{ h: 'Between cities', id: 'travel-backbone' },
			{
				p: 'Between cities, data travel through cables with many optical fibers. One fiber can carry several wavelengths of light at once. [Chunghwa Telecom](source:cht-20f-2025). Such cables often run beside roads and railways. [Study for the United States](source:intertubes-2015). They can also hang from power lines. [Wikipedia](source:wikipedia-opgw).'
			},
			{
				p: 'The lines on the map are not the routes of real cables. In greater Taipei they follow main roads that we chose. Between cities they only show the general direction.'
			},
			{ h: 'The coast and the ocean', id: 'travel-coast' },
			{
				p: 'The beach is an unnamed place on the east coast. The line fades out there because the story pauses. No building or cable is meant.'
			},
			{
				p: 'Los Angeles is an example of a destination on the other side of the Pacific, about {travelPacific} away. Not everything comes from that far. Some content is kept in Taiwan and sent from there. [Chunghwa Telecom](source:cht-20f-2025).'
			},
			{ h: 'Physical and logical view', id: 'travel-views' },
			{
				p: 'The physical view shows buildings, equipment and cables. The logical view shows networks and which of them are connected.'
			},
			{
				p: 'A line in the logical view is a connection, not a cable. It can lead through many cables, and one cable can carry many connections. Its course on the map is not a route. Marks of the same city are drawn some kilometers apart so that they can be told apart.'
			},
			{ h: 'The illustrated route', id: 'travel-assumptions' },
			{
				p: 'The invented street stands at a point in Taipei, so that the camera can come down to it from space. What is really there is not shown. These are our own choices:'
			},
			{
				table: [
					['Stories of the home building', '{travelHomeStoreys}'],
					['Height of its roof', '{travelHomeHeight}'],
					['Ethernet cable', '{travelEthernetLength}'],
					['Phone to antenna', '{travelAntennaDistance}'],
					['Cable under the road', '{travelStreetLength}']
				]
			},
			{
				p: 'The buildings follow descriptions of typical ones in Taiwan. [Walk-up buildings](source:whe-report-61), [high buildings](source:whe-report-63). The ducts lie as deep as Taipei asks for new ones under a road this wide. [Ordinance](source:taipei-road-excavation-ordinance).'
			}
		]
	},
	{
		id: 'ocean',
		title: 'Beneath the Ocean',
		blocks: [
			{
				p: 'This part follows one cable from the coast of Taiwan down to the deep sea. Then it looks at all the cables together. The cable system is real. The landing station, the beach and much of what you see underwater are invented.'
			},
			{
				table: [
					['The cable system', 'real'],
					['Its line on the map', 'simplified'],
					['The landing station and the beach', 'invented'],
					['The depth of the sea', 'from a public model of the sea floor'],
					['The cable that is cut open', 'a typical design, not that of this system'],
					['{oceanExample} of fiber', 'our example'],
					['The blue light', 'an illustration, real signals are invisible'],
					['The loops around Earth', 'a way to show a total length']
				]
			},
			{
				p: 'These notes keep four kinds of number apart: measured, published by an owner or an industry database, calculated by us, and chosen by us as an example. Where a number includes cables that are not finished, the text says so.'
			},
			{ h: 'A cable across the Pacific', id: 'ocean-crossing' },
			{
				p: 'The blue line is the Pacific Light Cable Network. It connects Toucheng, on the northeastern coast of Taiwan, with the Los Angeles area. This connection has been in use since the spring of 2020. [Taiwan’s digital ministry](source:moda-plan-2022). At first it ran under a temporary permission of the United States. [FCC, 2021](source:fcc-da-21-1128). The license followed in January 2022. [FCC, 2022](source:fcc-da-22-141).'
			},
			{
				p: 'An earthquake damaged it in December 2025. [Report on cable damage](source:moda-damage-report-2025). On 15 December 2026 it was not on the official list of faults. [List of faults](source:moda-cable-faults-2026-12-15).'
			},
			{
				p: 'The cable is an example. Other cables leave Taiwan too, and your own data may take any of them or none. The story leaves out the branch to the Philippines and the units on the seabed where branches begin. The line on the map is simplified and does not show where the cable really lies.'
			},
			{ h: 'Where a cable comes ashore', id: 'ocean-landing' },
			{
				p: 'Only the town is real here. The building, the beach and the way below the sand are invented. They say nothing about where real equipment stands.'
			},
			{
				p: 'This much is true for most cables: near the coast, the cable has steel armor and is commonly buried in the seabed. At the top of the beach it is joined to a cable on land, usually in a concrete chamber. From there a land cable runs to the landing station. [ICPC, 2009](source:icpc-unep-2009), [ICPC glossary](source:icpc-glossary), [ITU-T G.972](source:itu-t-g972-2024).'
			},
			{ h: 'How long the way is', id: 'ocean-length' },
			{
				p: 'The exact length of the fiber between Toucheng and California is not in the public documents that we read. They describe a main cable of about {oceanTrunk}. It ends where the branch to the Philippines leaves it. A branch of about {oceanBranch} leads to Taiwan, and it leaves the main cable earlier. [FCC](source:fcc-da-22-141). So we can only give two limits. Our example is a round number between them.'
			},
			{
				table: [
					['Shortest line over Earth, calculated', 'about {oceanShortestWay}'],
					['Our example', '{oceanExample}'],
					['Both parts together, calculated', 'about {oceanLongestWay}']
				]
			},
			{ h: 'Down to the deep sea', id: 'ocean-descent' },
			{
				p: 'The depths come from GEBCO_2026, a public model of the sea floor. It joins measured depths with estimates from satellite data. [GEBCO](source:gebco-2026). It is not a survey of this cable.'
			},
			{
				p: 'The depth on screen is the true depth of the camera at that moment. The distance is not true. Stretches where the sea floor rises again are left out, and the rest of the way is drawn about {oceanCompression} times shorter. So slopes look steeper than they are. The large shapes follow the model. Rocks, gullies and ripples are invented.'
			},
			{
				p: 'The story meets the cable at a depth of about {oceanDepth}, in the Philippine Sea. Along our line this is {oceanDistance} from the coast. The place is our choice.'
			},
			{
				p: 'Water takes away daylight, and red light first. [Pope and Fry, 1997](source:pope-fry-1997). Below {oceanDaylightWeak} there is rarely much light. Some can be detected down to about {oceanDaylightGone}. [NOAA](source:noaa-ocean-light). We show more light than there is, or the picture would be black. The lamp at the bottom does not exist.'
			},
			{ h: 'Inside a deep-sea cable', id: 'ocean-cable' },
			{
				p: 'The cable that is cut open has a typical design for the deep sea. We built it after a life-size drawing that the International Cable Protection Committee published in 2009. [ICPC](source:icpc-unep-2009-fig24). The drawing does not name the maker. How the Pacific Light Cable Network is built inside was not in the documents that we found. From the outside to the inside:'
			},
			{
				table: [
					['Polyethylene, protects and insulates', '{oceanSheath} across'],
					['Copper tube, carries electric current', '{oceanCopper} across'],
					['Steel wires, give strength', '{oceanWires}'],
					['Steel tube with jelly, protects the fibers', '{oceanTube} across'],
					['Optical fibers', '{oceanFibers}, each {oceanFiber} across']
				]
			},
			{
				p: 'The diameters of the layers are published. We measured the wires in the drawing and made some of them slightly thinner, so that they fit. The number of fibers is our choice. The current in the copper feeds the amplifiers along the way. The copper carries no data.'
			},
			{
				p: 'Only some cables are as thin as a garden hose. A common half-inch hose is {oceanHose} thick on the outside. [Data sheet](source:tricoflex-tricogreen). The plain disc in the picture is as large as a Taiwanese 10-dollar coin, {oceanCoin}. [Central Mint](source:cmc-ntd10-1981). The pencil is {oceanPencil} thick. [Wikipedia](source:wikipedia-pencil).'
			},
			{
				p: 'Near the coast, steel armor is added. Cables of the same family are then {oceanSingleArmor} thick with one layer of armor and {oceanDoubleArmor} with two. [ICPC](source:icpc-unep-2009-fig24). Two layers are usual down to {oceanDoubleArmorTo}, one layer down to {oceanSingleArmorTo}. Cables without armor are used below {oceanNoArmorFrom}. [ITU-T G.978](source:itu-g978-2025). Down to a depth of about {oceanBuriedFrom} to {oceanBuriedTo} m, cables are commonly buried. [ICPC, 2009](source:icpc-unep-2009).'
			},
			{ h: 'Light in a fiber', id: 'ocean-light' },
			{
				p: 'Nobody could see this light. It is infrared, with wavelengths between about {oceanBandFrom} and {oceanBandTo} nanometers. [ITU-T](source:itu-gsup39-2025). The eye sees about {oceanVisibleFrom} to {oceanVisibleTo}. [NASA](source:nasa-visible-light). Blue is our color for data in the whole story. The other colors stand for other wavelengths, which are just as invisible.'
			},
			{
				p: 'The glass of a fiber is {oceanGlass} thick. The light fills about a tenth of that, in the middle. [Data sheet](source:lightera-scuba-125). It is guided along the fiber and does not bounce from side to side like a ball.'
			},
			{
				p: 'A moving pulse in the picture is a marker. It shows where the light is, not one bit. Real equipment changes a steady beam of light billions of times a second. One such change is only about {oceanSymbol} long in the fiber, by our calculation. [ITU-T](source:itu-gsup39-2025), [RP Photonics](source:rp-fiber-communications).'
			},
			{ h: 'How fast the light is', id: 'ocean-speed' },
			{
				p: 'In empty space, light moves at {oceanVacuum}. [NIST](source:nist-speed-of-light). In glass it is slower. The data sheet of one fiber for submarine cables says by how much: {oceanGroupIndex} times. [Data sheet](source:lightera-scuba-125). That makes about {oceanGlassSpeed}. We round it to {oceanRoundSpeed}. For {oceanExample} this means:'
			},
			{
				table: [
					['One way, with the rounded speed', '{oceanTime}'],
					['One way, with the data sheet', '{oceanTimeDataSheet}'],
					['There and back, with the rounded speed', '{oceanTimeBack}']
				]
			},
			{
				p: 'We calculated these times for the light alone. Nobody measured them. A real connection across the Pacific takes longer, because the data also travel over land and pass through a lot of equipment. The first pulse on screen takes as long as the calculated time. The second one is {oceanSlower} times slower, so that you can follow it.'
			},
			{ h: 'Many signals at once', id: 'ocean-capacity' },
			{
				p: 'One fiber carries many wavelengths of light at the same time. The picture shows only a few. Two fibers form a pair, one for each direction. [Wikipedia](source:wikipedia-submarine-cable). Every {oceanAmplifierFrom} to {oceanAmplifierTo} kilometers, an amplifier on the seabed makes the light stronger again. [ICPC, 2009](source:icpc-unep-2009-text), [patent, 2021](source:hengtong-wo2021003805).'
			},
			{
				p: 'The license of the Pacific Light Cable Network states at least {oceanPairCapacity} terabits per second for each pair of fibers in the main cable. [FCC](source:fcc-da-22-141). In 2018 the company behind it planned {oceanWavelengths} wavelengths with {oceanWavelengthRate} gigabits per second each, which gives the same number. [Pacific Light Data Communication](source:pldc-landing-2018).'
			},
			{
				p: 'This is a design capacity: what the cable was built for. It is not the amount of data that passes through it, which we did not find published. The main cable has {oceanPairsBuilt} pairs of fibers. The license allows {oceanPairsAllowed} of them to operate, and one of these leads to Taiwan. [FCC](source:fcc-da-22-141).'
			},
			{
				p: 'Eight bits make one byte, so {oceanPairCapacity} terabits are {oceanPairTerabytes} terabytes. The hard drives only show this number in another form. A real drive could not take in data nearly that fast. [SATA](source:sata-revision-3-0-gold).'
			},
			{ h: 'All the cables', id: 'ocean-planet' },
			{
				p: 'Two industry databases count the cables. SubTel Forum lists {oceanSystems} systems in operation or ready for service on 25 October 2026. [SubTel Forum](source:stf-report-15). TeleGeography counts {oceanSystemsElsewhere} in service in September 2026. [TeleGeography](source:tg-how-many-2026). Each has its own rules. A system counts once, however many branches it has. Cables that are only planned are not included.'
			},
			{
				p: 'Both put the length of the cables in service above {oceanLengthElsewhere} million kilometers. SubTel Forum adds up the reported lengths of {oceanSystemsWithLength} systems and gets {oceanLength}. [SubTel Forum](source:stf-report-15). TeleGeography gives an estimate. [TeleGeography](source:tg-faq). Nobody has surveyed them all. This is the length of cables, not of fibers. One cable holds many fibers.'
			},
			{ h: 'Around Earth', id: 'ocean-loops' },
			{
				p: 'One trip around the equator is {oceanEquator} long. [WGS 84](source:epsg-7030). {oceanLengthElsewhere} million kilometers are enough for more than {oceanTrips} trips. The real total is larger, so the last loop stays open. With the reported length it would be about {oceanTripsReported}.'
			},
			{
				p: 'No cable really lies like this. The loops are drawn side by side so that you can count them, and each one counts as one trip around the equator. They show the published total, not the sum of the lines on our map. For that, all our lines are stretched by the same share.'
			},
			{ h: 'What our map leaves out', id: 'ocean-map' },
			{
				p: 'The map shows {oceanMapSystems} cable systems that we collected from open sources. Our lines measure about {oceanMapLength} in total. That is {oceanMapShare} of the length that SubTel Forum reports for all cables in service.'
			},
			{
				p: 'The gap has two reasons. Some cables are missing, because we found no open source for the places where they land or could not tell whether they are in service. And our lines are shorter than the real cables, which have more bends and some slack. The data behind the best-known maps of submarine cables are not free to reuse. So we did not use them, not even for a comparison.'
			},
			{
				p: 'Do not compare our number of systems with those of the databases. Each list has its own rules for what counts as one system. More about our map is under [Submarine cables](#cables).'
			},
			{
				p: 'Some lines follow open charts. For the others, a program looks for a likely way through the water. The real cable can lie somewhere else. All lines are drawn far wider than the cables. At true scale you could not see a single one.'
			},
			{ h: 'The longest cable system', id: 'ocean-records' },
			{
				p: '2Africa was announced in 2020 as a cable of {oceanRecordCore} around Africa. [Meta, 2020](source:meta-2020). A year later its owners added an extension to the Persian Gulf, Pakistan and India, called Pearls. [Meta, 2021](source:meta-2021). The complete project is {oceanRecord} long. [Meta, 2025](source:meta-2025). That is about {oceanRecordOverEquator} more than the equator.'
			},
			{
				p: 'It is not finished. The owners declared the core complete in November 2025. [Meta, 2025](source:meta-2025). But the part in the southern Red Sea has not been laid, because of attacks on ships and missing permits. [TeleGeography, 2024](source:tg-redsea-2024), [2026](source:tg-hormuz-2026). Work on Pearls stopped in March 2026 because of the war. [Capacity](source:capacity-pearls-2026). Nobody has published how many kilometers are in use today.'
			},
			{
				p: 'The longest system that we know to have been complete and in service was SEA-ME-WE 3, with {oceanRetiredLength}. [Operator](source:smw3-operator). That is a little less than the equator. It was retired in December 2024. [DCD](source:dcd-smw3-2024). An even longer project has been announced, but it consists of several cables and is only planned. [Meta](source:meta-waterworth-2025).'
			},
			{ h: 'How many countries it connects', id: 'ocean-countries' },
			{
				p: 'By 16 December 2026, 2Africa had come ashore in {oceanCountries} countries. This is our count. The owners’ map of November 2025 shows {oceanCountriesOnMap} of them. [2Africa](source:2africa-site). Greece, where Vodafone reported a landing, is missing there. [Vodafone](source:land-gr). Another {oceanCountriesPlanned} are planned: Gabon, Sudan and Iraq. The owners speak of {oceanCountriesStated} countries, which is the whole project. [Meta, 2025](source:meta-2025).'
			},
			{
				p: 'A country counts once, however many landings it has. It counts as soon as a landing is documented, even if that landing is not in use. Territories are listed apart. We follow the list of ISO 3166-1. This is a rule for counting, not a statement on sovereignty.'
			},
			{
				p: 'This is not a world record. SEA-ME-WE 3 also reached {oceanCountriesRetired} countries by the same rules. [Operator](source:smw3-operator). 2Africa only has the most among the systems in service that we recorded.'
			},
			{ h: 'Why no cable is called the busiest', id: 'ocean-busiest' },
			{
				p: 'Which cable carries the most data? Nobody has published an answer. The owners know how much passes through their cables, but they do not publish it for each cable.'
			},
			{
				p: 'Reports often name the cable with the highest capacity. That is what it could carry, not what it does carry. One industry report says it like this: “Traffic is the data carried over time and answers a different question.” [SubTel Forum](source:stf-report-15-capacity).'
			},
			{
				p: 'Capacity does not even give a clear order. The United States publishes totals for the cables between it and other countries. At the end of 2025 they were, in terabits per second: [FCC](source:fcc-capacity-2025).'
			},
			{
				table: [
					['Atlantic', '{oceanLitAtlantic} switched on, of {oceanHeldAtlantic}'],
					['Pacific', '{oceanLitPacific} switched on, of {oceanHeldPacific}'],
					['Americas', '{oceanLitAmericas} switched on, of {oceanHeldAmericas}']
				]
			},
			{
				p: 'By capacity that is switched on, the Americas come last. By all capacity, they come first. Neither number is traffic, and neither says anything about cables that do not touch the United States.'
			},
			{ h: 'How much goes through cables', id: 'ocean-share' },
			{
				p: 'Nearly all data between continents travel through submarine cables. “Over 99 percent” is often quoted, also by the International Telecommunication Union, which names no source for it. [ITU, 2026](source:itu-iab-2026). TeleGeography looked for the origin of the number in 2023. It believes that the statement is true, but could not calculate the share, because numbers about satellites are missing. [TeleGeography](source:tg-myth-99). So the tour does not use it.'
			},
			{ h: 'An aircraft above the ocean', id: 'ocean-above' },
			{
				p: 'The aircraft in the last picture is invented, and so is its route. 35,000 feet are {remoteAltitude}, a usual height for airliners. [NASA](source:nasa-descent-fuel-cruise-altitude). No cable can reach an aircraft in flight. The next part shows what does.'
			}
		]
	},
	{
		id: 'remote',
		title: 'Beyond the Reach of Cables',
		blocks: [
			{
				p: 'This part visits four places that no cable reaches: an aircraft, a ship, a cabin in the mountains and a research station in Antarctica. All four are invented. So are the satellites, the towers and the ground stations. No airline, operator or maker is meant. A name in these notes only says where a fact comes from.'
			},
			{
				table: [
					['The aircraft, the ship, the cabin and the station', 'invented, with typical dimensions'],
					['Where they are', 'chosen by us'],
					['The mountains around the cabin', 'real, from elevation data'],
					['Towers and ground stations', 'invented, no real sites'],
					['Satellites', 'invented, at real or likely heights'],
					['Travel times of the signals', 'calculated by us'],
					['{remoteCapacity} Mbps for one aircraft', 'our example'],
					['The blue line', 'stands for radio waves, which are invisible']
				]
			},
			{
				p: 'Four kinds of number appear here: measured by someone independent, advertised by a provider, calculated by us from distances, and chosen by us as an example. The notes always say which kind it is.'
			},
			{ h: 'The aircraft', id: 'remote-aloft' },
			{
				p: 'The aircraft is no existing type. It is {remoteAircraftLength} long, as much as large airliners with two engines. [Boeing](source:boeing-787-planning), [Airbus](source:airbus-a350-planning). It flies at 35,000 feet, which is {remoteAltitude}, on an invented route from Taiwan to California.'
			},
			{
				p: 'Not every aircraft has Internet access. Where there is a service, it can have gaps on the way. One airline names parts of Alaska, for example. [Delta](source:delta-wifi).'
			},
			{ h: 'From the device to the roof', id: 'remote-onboard' },
			{
				p: 'It starts as it does at home, with Wi-Fi. A device talks to an access point above the ceiling. [Example](source:kontron-a201). But this Wi-Fi only joins the network of the aircraft. That is not yet the Internet. Behind the access point, the data pass through:'
			},
			{
				list: [
					'A server below the floor. It runs the network of the cabin. [Example](source:kontron-4608).',
					'A satellite modem in the same rack. It prepares the signal for the antenna.',
					'Two cables to the roof, one for sending and one for receiving.',
					'The antenna, with a unit beside it that supplies power and control.'
				]
			},
			{
				p: 'The order follows the diagram of one maker. [System diagram](source:viasat-gat-5520). Other aircraft join some of these units in one box. [Example](source:kontron-4780). The place of the rack, the way of the cables and the number of access points are our choice. We found no published number of access points for an aircraft of this size.'
			},
			{
				p: 'A phone on board does not reach a satellite or a tower by itself. In the United States, cellular phones must not use the cellular network in flight. [Federal rule](source:cfr-47-22-925).'
			},
			{ h: 'The antenna under its cover', id: 'remote-radome' },
			{
				p: 'The cover on the roof is called a radome. It protects the antenna from wind, ice and lightning. Radio waves pass through it. [Satcom Guru](source:satcom-guru-848). Ours is {remoteRadomeLength} long and {remoteRadomeHeight} high, like a published one. [Data sheet](source:astronics-aeroshield). We made it a little wider, so that our antenna has room to turn.'
			},
			{
				p: 'The antenna below it is moved by motors. It turns all the way around and tilts up and down. [Example](source:astronics-f310). So it keeps pointing at the satellite while the aircraft turns. [Patent](source:us-8760354). In level flight these movements are tiny. We show them faster. The parts are pulled apart only so that you can see each one.'
			},
			{ h: 'Towers for aircraft', id: 'remote-towers' },
			{
				p: 'Some aircraft connect to antennas on the ground instead. Such networks exist in North America and in Europe. [Gogo](source:gogo-atg), [Viasat](source:viasat-ean). They are built for aircraft. The antennas on the ground are tilted up, and those of the aircraft are below its body.'
			},
			{
				p: 'The towers in the picture are invented. How far one reaches differs from network to network. A study for planning in Europe assumes {remoteCellFrom} to {remoteCellTo} km. [CEPT](source:ecc-report-233). We let the connection end at {remoteTowerReach}. The curve of Earth alone would allow about {remoteTowerHorizon} from this height, by our calculation.'
			},
			{
				p: 'There are no such towers on the open ocean. Islands can have towers, but those are far apart.'
			},
			{ h: 'A satellite that seems to stand still', id: 'remote-relay' },
			{
				p: 'This satellite is geostationary. It flies {remoteHighAltitude} above the equator and needs one day for one turn, just like Earth. So it always stays above the same place. [ESA](source:esa-types-of-orbits). The aircraft is far north of the equator. That makes the distance between the two a little longer: {remoteHighDistance}, by our calculation.'
			},
			{
				p: 'The satellite is invented, and so is its place above the Pacific. Its shape and size follow several real ones. [Example](source:eoportal-alphasat). The distances are true. Where you can see an aircraft or a satellite from far away, it is drawn much larger than it is.'
			},
			{ h: 'Back to the ground', id: 'remote-gateway' },
			{
				p: 'The satellite passes the signal on to a ground station. Stations for such satellites can have antennas {remoteDishFrom} to {remoteDishTo} m wide. [Example](source:eoportal-alphasat). Ours is invented and stands at no real site. From there the data go through fiber, first in the network of the operator and then in the Internet. We drew this last way freely.'
			},
			{
				p: 'In the picture the answer comes back the same way. That need not be so in reality.'
			},
			{
				p: 'One low satellite could not do this job in the middle of the ocean. The ground station is about {remoteGatewayDistance} away. A satellite at {remoteLowAltitude} can link two places that are up to {remoteLowBridge} apart, by our calculation. But several low satellites can pass a signal on from one to the next. This has been measured on a flight over the Pacific. [Study, 2025](source:asad-ullah-2025).'
			},
			{ h: 'Two orbits', id: 'remote-distance' },
			{
				table: [
					['Geostationary orbit', '{remoteHighAltitude}'],
					['Upper limit of low orbits', '{remoteLowLimit}'],
					['Low satellites for Internet access in December 2026', '{remoteLowFrom} to {remoteLowTo}'],
					['The low satellites in the picture', '{remoteLowAltitude}, chosen by us']
				]
			},
			{
				p: 'The limit is that of ESA. [ESA](source:esa-types-of-orbits). The heights in use come from a catalog of satellites. [McDowell](source:mcdowell-constellations-2026-12-14). All heights are above the ground, not distances from the aircraft.'
			},
			{ h: 'Two signals, one clock', id: 'remote-delay' },
			{
				p: 'Both signals move at the speed of light, {oceanVacuum}. [BIPM](source:bipm-metre). Only the length of the way differs. Each one goes from its aircraft to a satellite, down to a ground station, and back.'
			},
			{
				table: [
					['Through the geostationary satellite', '{remoteHighWay}, {remoteHighTime}'],
					['Through the low satellite', '{remoteLowWay}, {remoteLowTime}']
				]
			},
			{
				p: 'One way is about {remoteWayRatio} times as long as the other. We calculated these times from the positions in the picture. They are not measured. A low satellite moves, so its time is that of one moment. On screen both signals are {remoteSlowed} times slower than in reality, by the same clock.'
			},
			{
				p: 'This is travel time only. It leaves out the way from the ground station to the server, the work of the equipment, waiting in line, and Wi-Fi.'
			},
			{ h: 'What people measured', id: 'remote-latency' },
			{
				p: 'Latency is the time until an answer begins to arrive. The file itself can take longer. These are medians, so half of the tests were faster and half slower:'
			},
			{
				table: [
					['In aircraft, a provider in low orbit', '{remoteLowAir}'],
					['In aircraft, all other providers', '{remoteOtherAirFrom} to {remoteOtherAirTo} ms'],
					['On the ground, geostationary satellites', '{remoteHighGround}'],
					['On the ground, low orbit, the faster of two services', '{remoteLowGround}']
				]
			},
			{
				p: 'The first two come from tests that passengers started in early 2025. Most of the other providers use geostationary satellites, but not all. [Ookla](source:ookla-inflight-2025q1). The last two come from tests between January 2021 and April 2023. [Raman and others](source:raman-2023).'
			},
			{
				p: 'Why can even a message take seconds? A new secure connection needs several exchanges: to find the address, to open the connection, to agree on the encryption, and for the request itself. If each one takes {remoteExchange}, an example close to the measured values, the first answer arrives after {remoteNewConnection} seconds. A connection that is already open needs only one exchange.'
			},
			{ h: 'One connection for everyone on board', id: 'remote-sharing' },
			{
				p: 'The {remoteCapacity} Mbps are our example, and so are the {remotePassengers} passengers. We assume that every active passenger asks for data all the time and that the connection is divided equally. Then each one gets:'
			},
			{
				table: [
					['1 active passenger', '{remoteShare1} Mbps'],
					['10 active passengers', '{remoteShare10} Mbps'],
					['50 active passengers', '{remoteShare50} Mbps'],
					['100 active passengers', '{remoteShare100} Mbps'],
					['200 active passengers', '{remoteShare200} Mbps']
				]
			},
			{
				p: 'Real networks do not divide equally. They share by demand, and plans set limits. One airline has a plan for messages only. [TAP](source:tap-wifi). A satellite is shared too, by many aircraft, ships and homes at once.'
			},
			{
				p: 'Our example is in a likely range. In early 2025, passengers measured these medians with one device. [Ookla](source:ookla-inflight-2025q1).'
			},
			{
				table: [
					['A provider in low orbit', '{remoteDeviceLow} Mbps'],
					['A provider with geostationary satellites', '{remoteDeviceHigh} Mbps'],
					['A network of towers in Europe', '{remoteDeviceTowers} Mbps']
				]
			},
			{
				p: 'The towers had the shortest way of all three and still the slowest downloads. Short distance and high speed are two different things.'
			},
			{
				p: 'Advertised numbers are higher. One airline promises up to {remoteClaim} Mbps. [Qatar Airways](source:qatar-press-2026-08). One operator states {remoteAntennaFrom} to {remoteAntennaTo} Mbps for each antenna, as quoted in a study. [Study, 2025](source:asad-ullah-2025). We found no independent measurement for a whole aircraft.'
			},
			{ h: 'Same aircraft, different antenna', id: 'remote-equipment' },
			{
				p: 'One antenna in the picture is moved by motors. The other has no moving parts. It consists of many small elements that steer the signal together. [Example](source:hughes-fdx), [SES](source:ses-esa). Two such panels on a large airliner are our choice.'
			},
			{
				p: 'The shape does not tell which satellites an antenna uses. Some flat ones do have moving parts, and one of these is offered for high and for low satellites. [Example](source:thinkom-ka2517). A newer antenna is not always a faster connection.'
			},
			{
				p: 'The equipment is only one reason for a difference. The route, the capacity of the network and the plan count too. One airline lists five types of aircraft under two different services. [Delta](source:delta-wifi). We found no numbers for how many aircraft carry which antenna.'
			},
			{ h: 'A ship on the open ocean', id: 'remote-adrift' },
			{
				p: 'The ship is invented. Its hull has the size of a real class of container ships, {remoteShipLength} long. [Trade press, 2004](source:marinelink-hugo-2004). It is {remoteShipCoast} from the nearest coast, by our calculation. [Natural Earth](source:natural-earth-10m). Ships from Asia to Los Angeles can come through here when they keep south because of the weather. [Example](source:maib-g-washington-2020). The shortest way lies farther north.'
			},
			{
				p: 'The antenna stands under a radome, high above the deck. Motors cancel the movement of the ship, so that it keeps pointing at the satellite. [Manual](source:sailor-900-manual). Its size is that of a common model. [Data sheet](source:intellian-v100nx).'
			},
			{
				p: 'Not every ship has such a connection, and crews cannot always use it as they like. An international convention has named social connectivity among the facilities for seafarers since December 2024. [ILO](source:ilo-mlc-compendium-2026), [date](source:ilo-mlc-dates). In a survey of 2026, seafarers still complained about limits, speed and price. [Seafarers Happiness Index](source:seafarers-happiness-q3-2026).'
			},
			{
				p: 'Calls for help do not depend on this antenna. Ships carry separate radios for them. [Federal rule](source:us-cfr-47-80-gmdss).'
			},
			{ h: 'A cabin in the mountains', id: 'remote-mountains' },
			{
				p: 'The cabin is invented. The mountains are real: the northern Selkirk Mountains in Canada. [Elevation data](source:terrain-tiles). The cabin stands about {remoteCabinHeight} above the sea. The nearest building on the official map is {remoteCabinBuilding} away. [Map data](source:bc-data-catalogue). The nearest areas with a reported service are even farther:'
			},
			{
				table: [
					['Any Internet service', '{remoteCabinInternet}'],
					['Mobile network', '{remoteCabinMobile}'],
					['Fiber to the home', '{remoteCabinFiber}']
				]
			},
			{
				p: 'We calculated these distances from data of the Canadian government from June 2026. [Canada](source:ised-national-broadband-data). The data only cover areas where people live. They do not prove that there is no signal at this spot.'
			},
			{
				p: 'A clear view of the sky is not enough. The antenna also needs a service that covers the place, permission to transmit, electricity and a subscription. [Permission in Canada](source:ised-satellite-licences). The maker of one such antenna states {remotePowerFrom} to {remotePowerTo} watts. [Data sheet](source:starlink-standard-spec). The solar panels on the cabin stand for that.'
			},
			{ h: 'A station on the ice', id: 'remote-ice' },
			{
				p: 'The station is invented, and no real one stands at this place. It is {remoteStationCoast} from the coast, on ice that lies on land. Its legs follow real stations. The wind can carry snow away below the building, and the building can be raised. [Neumayer Station III](source:awi-neumayer-iii), [Halley VI](source:hba-halley-vi).'
			},
			{
				p: 'No submarine cable reaches Antarctica. [Workshop report, 2021](source:antarctic-cable-workshop-2021). Stations use satellites, and they differ. Some use low ones, some geostationary ones, some both. [McMurdo](source:nsf-morale-2023), [Scott Base](source:antarctica-nz-2023), [Casey, Davis and Mawson](source:aad-satellite-history).'
			},
			{
				p: 'Seen from here, a geostationary satellite stands at most {remoteStationSky}° above the horizon. Beyond about {remoteHighLimit}° south, none can be seen at all. [Study, 1994](source:soler-eisemann-1994). Low satellites in orbits tilted by {remoteLowTilt}° never rise above the horizon south of about {remoteTiltLimit}°. So the station in the picture uses satellites that pass near the poles. One of them cannot see another continent at the same time. It passes the signal on to a second satellite.'
			},
			{
				p: 'Even so, the connection in our model has gaps during the day. They come from our illustration and say nothing about a real system. We do not claim that low satellites cover all of Antarctica all the time.'
			},
			{ h: 'All four together', id: 'remote-together' },
			{
				p: 'These places are beyond the reach of cables. Their connections are not. Each one comes down at a ground station and goes on through fiber, often below an ocean.'
			},
			{
				p: 'Other places like these are thinly settled mountains, forests and deserts, and some small islands. [Example](source:wikipedia-tristan). In 2025 an estimated {remoteUncovered} million people, {remoteUncoveredShare} of the world population, lived outside the reach of a 3G or better mobile signal. [ITU](source:itu-coverage-2025). This is not the number of people without Internet access, and it says nothing about cables.'
			},
			{ h: 'When a satellite moves on', id: 'remote-lookup' },
			{
				p: 'A low satellite does not stay. At the height in the picture it can serve one place for about {remoteLowPass} minutes at most, by our calculation. Then another one has to take over. The connection can be interrupted for a short time. [Study, 2024](source:mohan-2024), [APNIC](source:huston-starlink-2024), [Qantas](source:qantas-wifi).'
			},
			{
				p: 'Time runs {remoteLapse} times faster here. A geostationary satellite moves as well, but together with Earth.'
			},
			{
				p: 'Please do not count the satellites in the picture. Their number is ours and describes no real system. It does not answer the question at the end.'
			}
		]
	},
	{
		id: 'cables',
		title: 'Submarine cables',
		blocks: [
			{
				p: 'The globe shows {cables} submarine fiber-optic cables, with {cableLandings} landing points and {cableLength} km of line. We collected them one by one from licenses, operators, open maps, encyclopedias and the press. The details of each cable link to its source. The list is that of {updated}.'
			},
			{ h: 'The landing points' },
			{
				p: 'A landing point is the place where a cable comes ashore. For {cableLandingsExact} of them we know the beach or the station. For the other {cableLandingsTown} the dot only marks the town. The details of a cable say which is which.'
			},
			{ h: 'The lines' },
			{
				p: 'Only a small part of the lines follows published charts, because open charts exist for few waters. All the rest is computed. A program looks for a short way that avoids land and prefers deep water. Each line also gets a small random change, so that cables in the same passage can be told apart.'
			},
			{
				table: [
					['Computed', '{cableComputed}'],
					['Charts of NOAA, waters of the United States', '{cableFromNoaa}'],
					['Charts of ACMA, waters of Australia', '{cableFromAcma}'],
					['OpenStreetMap', '{cableFromOsm}'],
					['EMODnet, waters of Europe', '{cableFromEmodnet}'],
					['Strips of seabed granted by British Columbia', '{cableFromBritishColumbia}']
				]
			},
			{
				p: 'A computed line is approximate. The real cable can lie far from it. The place where a branch leaves the main line is rarely published either, so we chose it. Do not use these lines for navigation or for work at sea.'
			},
			{ h: 'What is missing' },
			{
				p: 'This is not every cable. Cables between countries are covered best. Short cables within one country are covered unevenly, because only some countries publish them. The domestic cables of China, Thailand and Vietnam are missing almost completely. We expect further large gaps on coasts with many islands or fjords, such as those of Norway, Greece, Japan, Indonesia and the Philippines.'
			},
			{
				p: 'Around the Indian Ocean, in the Gulf and in South-East Asia we found {cableOpen} further systems or parts of systems whose landings or present state we could not establish. They are not drawn. Among them are FLAG Europe-Asia, which seems to be retired, the cable between the islands of the Seychelles, which is planned, and the landings of PEACE at Mogadishu and Bosaso.'
			},
			{
				list: [
					'For {cableYearUnknown} cables we found no year in which service began. They are marked “Year not known”.',
					'Some older cables may have been switched off without a notice that we could find.',
					'Power cables, cables to oil and gas platforms, and cables that are planned, unfinished or retired are left out on purpose.',
					'Commercial cable maps know more. Their data are not free, so we did not use them.'
				]
			}
		]
	},
	{
		id: 'assumptions',
		title: 'Assumptions',
		blocks: [
			{
				list: [
					'The estimate of {annual} is spread evenly over the year. Real traffic rises and falls every day.',
					'Every drive is filled to its nominal capacity. Formatting would leave slightly less room.',
					'The drives stack and line up without gaps. No real column could carry that weight or stand that tall.',
					'The person is 1.75 m tall, the average for men in the United States. [CDC](source:cdc-nchs-body-measurements). The worldwide average for adults is lower.',
					'The six-story building is an example built to common story heights, 20 m in total.',
					'Airliners cruise at different heights. 11 km is typical. The International Space Station is drawn at 400 km and usually flies between 370 and 460 km.'
				]
			},
			{ h: 'Shares of downloads' },
			{
				list: [
					'The imagined 100 GB are divided like the average mobile downloads in the sample. No single person’s use looks like this.',
					'The report does not define its units. We take 1 GB as 1,000 MB.',
					'It does not define downstream and upstream either. We use the common meaning, to and from the subscriber.',
					'Where the report contradicts itself, we take the labels of Table 5 to be the right ones.'
				]
			},
			{ h: 'People and machines' },
			{
				list: [
					'The hundred people stand for everyone in the world, small children included. ITU divides by the whole population.',
					'Ericsson’s machines are added to its subscriptions and not counted as part of them.',
					'All requests that Cloudflare does not class as automated are shown as people.'
				]
			},
			{ h: 'The journey of a signal' },
			{
				list: [
					'The home has optical fiber into the flat, a terminal and a router in two devices, and a computer with a cable. Other homes have other arrangements.',
					'One company provides the line and the Internet service.',
					'The base station is connected by optical fiber.',
					'The five networks at the exchange point have all agreed to exchange traffic with each other.',
					'Which path a network prefers is made up.'
				]
			},
			{ h: 'Beneath the ocean' },
			{
				list: [
					'{oceanExample} of fiber is a round number between two limits. It is not the length of the Pacific Light Cable Network.',
					'Light moves at the same speed along the whole fiber. Amplifiers and equipment on land add nothing.',
					'The capacity of a pair of fibers is its design capacity. What it really carries is not published.'
				]
			},
			{ h: 'Beyond the reach of cables' },
			{
				list: [
					'The low satellites fly at {remoteLowAltitude}. A connection is possible when the satellite stands at least 25° above the horizon.',
					'All {remotePassengers} passengers share {remoteCapacity} Mbps equally. Nothing is reserved and nothing is lost.',
					'Radio waves travel at the speed of light in empty space, also in the air.'
				]
			}
		]
	},
	{
		id: 'limitations',
		title: 'Scientific limitations',
		blocks: [
			{ h: 'The traffic estimate' },
			{
				list: [
					'It is a projection made in November 2026, without a stated margin of error. ITU lowered its first estimate for 2025 by 8.3% a year later.',
					'Other definitions give other totals. Sandvine estimated about 12 ZB a year in 2024 with a different method.',
					'Adding fixed and mobile traffic can count some data twice, for example when one user sends directly to another.'
				]
			},
			{ h: 'The drives' },
			{
				list: [
					'Seagate’s product manual gives 20.20 mm for the same drive. With that value the stack would be 1.05% taller.',
					'That the length of the USB drive includes its cap and loop is our reading of the data sheet photo.'
				]
			},
			{ h: 'The shares of downloads' },
			{
				list: [
					'They come from one sample of one company that sells the software used for the count. The company calls the sample representative. It is not the world, and neither operators, countries, weights nor a margin of error are given.',
					'They describe 2023, not {year}.',
					'They leave out uploads, which are between 7 and 8% of the traffic in the report and are made up differently.',
					'The report says how much traffic the software classifies, but not how often it is wrong.',
					'Some volumes in the report cannot all be right. On mobile networks, {nameFacebook} and {nameTiktok} have less data per user than per subscriber. Shares are safer than amounts.',
					'Small differences mean little. The gap between {nameYoutube} on mobile and on fixed networks is only one to two points, so we do not point it out.'
				]
			},
			{ h: 'People and machines' },
			{
				list: [
					'The totals come from different years, places and publishers. They follow each other as a story, not as a calculation.',
					'“Machines make 57% of the requests” is true for pages on one network in 2025. It does not mean that more than half of the Internet is bots.',
					'“Machines cause {usersBelgiumDataMachines} of the data” is true for mobile networks in Belgium in 2024. No such figure exists for the world.',
					'We show no growth, because the methods behind several of these numbers have changed.',
					'Ericsson sells equipment for mobile networks, and Cloudflare sells protection against bots. Both publish these numbers also to promote their business.'
				]
			},
			{ h: 'What is not to scale' },
			{
				list: [
					'The stack and the chains are far too thin to see from a distance. They are drawn as lines of constant width. Their length is true.',
					'The airliner, the Space Station and the satellites are enlarged. Their height above the ground is true.',
					'Satellites are a small sample of orbits used for Internet service, and they move 60 times faster than in reality.',
					'Most of the lines of the submarine cables are computed and approximate, and not every cable is shown. See [Submarine cables](#cables). The moving light on them is an illustration, not a measurement.',
					'Hills around the Taipei basin are at true height. On the globe, shading makes relief easier to see.',
					'The distance to the Moon varies between about 363,300 and 405,500 km. The chain is longer than both.'
				]
			},
			{ h: 'The journey of a signal' },
			{
				list: [
					'Near by, devices and cables have their true size. From farther away, cables and signals are drawn much wider than they are, or they could not be seen.',
					'The waves of Wi-Fi and of the mobile network are symbols. Real ones are invisible, and their number, distance and speed are different.',
					'No source describes the equipment room of a provider in Taiwan. Its layout is ours.',
					'The counts of networks and exchange points change every day. They are those of 16 December 2026.',
					'Buildings, cables and equipment differ between places, companies and years.'
				]
			},
			{ h: 'Beneath the ocean' },
			{
				list: [
					'The databases of cables depend on what owners publish. Their numbers are close to each other, but they do not count the same systems.',
					'A landing of 2Africa means that the cable has come ashore. It does not mean that people there already use it.',
					'The depth of the sea between measured places is an estimate. Near the coast of Taiwan most of it is.',
					'The cable that is cut open shows one family of cables as of 2009. Newer ones can hold more fibers.',
					'Sea water, mud and daylight look different at every place and hour. Ours are typical, not observed.'
				]
			},
			{ h: 'Beyond the reach of cables' },
			{
				list: [
					'The calculated times contain only the way through space. They are not what a passenger notices.',
					'The speed tests in aircraft were started by passengers. They are no random sample, and most describe one device and not the whole aircraft.',
					'Services in aircraft and orbits of satellites change quickly. Each source describes its own date.',
					'The four places are examples. They do not show how common such connections are.',
					'What we say about Antarctica holds for the stations that we name, at the time of each source.'
				]
			}
		]
	},
	{
		id: 'credits',
		title: 'Credits',
		blocks: [
			{
				p: 'Traffic data: ITU, Measuring digital development: Facts and Figures 2026, CC BY-NC-SA 3.0 IGO. Total and rates calculated by How We Connect. ITU does not endorse this page.'
			},
			{
				p: 'Shares of downloads: Sandvine, The Global Internet Phenomena Report, March 2024, © 2024 Sandvine Corporation. Shares of all downloads and company sums calculated by How We Connect from the published volumes. Sandvine and AppLogic Networks do not endorse this page.'
			},
			{
				p: 'People online: ITU, Facts and Figures 2026, CC BY-NC-SA 3.0 IGO. Connections: Ericsson Mobility Report, November 2026, © Ericsson 2026. Belgium: BIPT. Germany: Bundesnetzagentur, CC BY 4.0. Requests: Cloudflare and Fastly. Wikipedia: Wikimedia Foundation, CC0. Shares marked as our calculation are by How We Connect. None of these publishers endorses this page.'
			},
			{
				p: 'Product and company names are trademarks of their owners and are used here only to identify them. This page is not affiliated with or endorsed by any of them.'
			},
			{
				p: 'The journey of a signal: the sources of each number are listed under data sources. Open data: National Communications Commission, Taiwan, under the Open Government Data License, version 1.0. Exchange points: Packet Clearing House. The models are generic. None of the publishers and makers named in the notes endorses this page.'
			},
			{
				p: 'Submarine cables: numbers from SubTel Forum, TeleGeography, the FCC, the ITU and the owners of the cables, each named where it is used. Satellites and aircraft: heights from [Jonathan McDowell](https://planet4589.org), CC BY, and speed tests from Ookla. A part of the route of the ship comes from a report that contains public sector information licensed under the Open Government Licence v3.0 (United Kingdom). None of these publishers endorses this page.'
			},
			{ h: 'Maps and terrain', id: 'map-credits' },
			{
				list: [
					'Coastlines, the maps of Taipei and Taiwan, the beach, and some cables and landing points: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/) (ODbL). Simplified by us. The cables and landing points taken from it, with our changes, are free to [download as GeoJSON](asset:assets/cables/openstreetmap.geojson) under the same license.',
					'Coastlines, lakes and land on the globe: [Natural Earth](https://www.naturalearthdata.com/), public domain.',
					'Relief of the globe and a part of the sea floor: NOAA National Centers for Environmental Information, 2022: ETOPO 2022 Global Relief Model. [doi:10.25921/fd45-gt74](https://doi.org/10.25921/fd45-gt74).',
					'Sea floor near Taiwan: GEBCO Bathymetric Compilation Group 2026, The GEBCO_2026 Grid. [doi:10.5285/4f68d5c7-45eb-f999-e063-7086abc036fa](https://doi.org/10.5285/4f68d5c7-45eb-f999-e063-7086abc036fa). Not for navigation.',
					'Relief of East Asia, Taiwan, the Taipei basin and the Selkirk Mountains: [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) by Mapzen. SRTM data courtesy of the U.S. Geological Survey. GMTED2010 data courtesy of the U.S. Geological Survey. ETOPO1: National Centers for Environmental Information, NESDIS, NOAA, U.S. Department of Commerce. Contains information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada). [All sources of the tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).',
					'Land around the beach at Toucheng: produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.',
					'Heights at the coast of Yilan: Ministry of the Interior, Taiwan. 內政部 2025, 2025年版全臺灣20公尺網格數值地形模型DTM資料, and 內政部 2020, 2020年版全臺灣及部分離島20公尺網格數值地形模型DTM資料. Made available under the [Open Government Data License](https://data.gov.tw/license), version 1.0.',
					'Glaciers, lakes and vegetation around the cabin: contains information licensed under the [Open Government Licence – British Columbia](https://www2.gov.bc.ca/gov/content/data/policy-standards/open-data/open-government-licence-bc).',
					'Moon: NASA’s Scientific Visualization Studio, [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720), from LRO and LOLA data.'
				]
			},
			{ h: 'Lines and landings of the cables', id: 'cable-credits' },
			{
				p: 'Most lines were calculated by us. Others follow open charts. We joined, filtered and simplified these charts, so our lines are not official and not for navigation. None of the publishers endorses this page. OpenStreetMap is named above. The others are:'
			},
			{
				list: [
					'Office for Coastal Management, 2026: [Submarine Cables](source:cables-noaa), NOAA and BOEM, MarineCadastre.gov. Public domain. Changed, not official government material.',
					'[Australian Communications and Media Authority](https://www.arcgis.com/home/item.html?id=bc1e7fb37fca40faa5dafbc8a5a4dc3c), © Commonwealth of Australia, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed.',
					'[EMODnet Human Activities](https://emodnet.ec.europa.eu/en/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed. The data originator is Cogea Srl. Providers: SIGCables (Orange ©), Shom, Bundesamt für Seeschifffahrt und Hydrographie (BSH), IOI-MOC, University of Malta, and CICA.',
					'This work includes [Toitū Te Whenua Land Information New Zealand](https://data.linz.govt.nz/layer/50546/) data, which are licensed for re-use under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed.',
					'[Korea Hydrographic and Oceanographic Agency](https://www.data.go.kr/data/15130167/fileData.do), without restriction.',
					'Province of British Columbia, [Crown tenures](source:cables-british-columbia): contains information licensed under the [Open Government Licence – British Columbia](https://www2.gov.bc.ca/gov/content/data/policy-standards/open-data/open-government-licence-bc). Changed.',
					'Places of towns: [GeoNames](https://www.geonames.org/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Others come from public registers and permits of other countries.'
				]
			},
			{ h: 'Models, typefaces and software' },
			{
				p: 'Every 3D model was made for this page from published dimensions. They show generic devices and carry no manufacturer’s marks. Product names are used only to cite measurements.'
			},
			{
				p: 'Typefaces: Instrument Serif, Inter and IBM Plex Mono, SIL Open Font License. Software: three.js, d3-geo, Svelte and Blender. Full texts: [Licenses of software and fonts](asset:licenses.txt).'
			}
		]
	},
	{
		id: 'updated',
		title: 'Last updated',
		blocks: [{ p: 'Data and sources were last checked on {updated}.' }]
	}
];
