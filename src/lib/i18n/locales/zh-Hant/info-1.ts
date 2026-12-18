import type { InfoSection } from '../../types';

/** Notes panel, first part: about, sources, methodology and calculations. */
export const info1: readonly InfoSection[] = [
	{
		id: 'about',
		title: '關於',
		blocks: [
			{
				p: '我們每天上網，究竟傳送了多少資料？How We Connect 把國際電信聯盟（ITU）對固定寬頻和行動寬頻流量的估計值相加，再用日常生活中熟悉的物品，帶你看懂這個數字有多大。'
			},
			{
				p: '硬碟、台北 101、地球和月球都放在同一個空間裡，大小和距離按實際比例呈現。除非附註另有說明，畫面中的大小變化都來自鏡頭的移動。'
			},
			{
				p: '第二章探討誰在使用網際網路。畫面中的人、硬碟和方塊，在不同場景中代表不同的統計單位。各場景的附註會說明如何解讀。'
			},
			{
				p: '第三章帶你跟著訊號，從台北的一戶人家出發，沿途經過各種網路設備，最後來到海岸。島嶼和城市取自真實地理資料，街道與網路則以虛構示例呈現。'
			},
			{
				p: '第四章沿著海纜從台灣一路潛入深海，再拉遠鏡頭看全球海纜的規模。第五章帶你到纜線難以抵達的地方，看看飛機、船、山屋和南極研究站怎麼上網。'
			},
			{
				p: '第六章從太空看網際網路。我們依照衛星目錄重現某一天的衛星分布，看看為什麼需要這麼多衛星，再比較光訊號經由海纜和衛星傳送的速度。'
			}
		]
	},
	{
		id: 'sources',
		title: '資料來源',
		blocks: [
			{ p: '本頁的每個數字都來自下列文件之一，或由這些文件計算而得。' },
			{ h: '網際網路流量' },
			{
				sources: [
					'itu-ff2026-pdf',
					'itu-ff2026-internet-traffic-page',
					'itu-aggregates-nov-2026',
					'itu-handbook-2026'
				]
			},
			{ h: '儲存裝置' },
			{
				sources: [
					'seagate-barracuda-datasheet-ds2131-2',
					'seagate-barracuda-manual-100804187-rev-h',
					'sata-revision-3-0-gold'
				]
			},
			{ h: '用來比較的物體' },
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
			{ h: '地球、月球與軌道' },
			{
				sources: [
					'nssdca-earth-fact-sheet',
					'nssdca-moon-fact-sheet',
					'nasa-space-place-moon-distance',
					'esa-types-of-orbits',
					'mcdowell-constellations-2026-12-14',
					'space-com-starlink-lowering',
					'newspaceeconomy-constellations-2026',
					'ses-o3b-mpower-factsheet'
				]
			},
			{ h: '地圖與網路' },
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
			{ h: '人與連網的機器' },
			{
				sources: [
					'itu-ff2026-internet-use',
					'itu-aggregates-nov-2026-people',
					'itu-hh-manual-2020',
					'ericsson-mobility-report-nov-2026-devices',
					'ericsson-iot-outlook-nov-2026',
					'sandvine-gipr-2024-iot',
					'bipt-market-2024',
					'bipt-market-2025',
					'bnetza-annual-report-2025',
					'miit-monthly-2026-10',
					'iot-analytics-state-of-iot-2026'
				]
			},
			{ h: '網站上的機器人與爬蟲' },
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
			{ h: '家中的連線' },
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
			{ h: '基地台' },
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
			{ h: '業者與其設備' },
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
			{ h: '建築與街道' },
			{
				sources: ['whe-report-61', 'whe-report-63', 'taipei-road-excavation-ordinance']
			},
			{ h: '網路與交換中心' },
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
			{ h: '橫越太平洋的海纜' },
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
			{ h: '海洋' },
			{
				sources: ['gebco-2026', 'noaa-ocean-light', 'pope-fry-1997']
			},
			{ h: '海纜與光' },
			{
				sources: [
					'icpc-unep-2009-fig24',
					'icpc-unep-2009-fig25',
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
					'wikipedia-wdm',
					'tricoflex-tricogreen',
					'cmc-ntd10-1981',
					'cmc-ntd10-2011',
					'wikipedia-pencil'
				]
			},
			{ h: '所有海纜與紀錄' },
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
			{ h: '飛機的設備' },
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
			{ h: '衛星與延遲' },
			{
				sources: [
					'bipm-metre',
					'soler-eisemann-1994',
					'eoportal-alphasat',
					'ookla-inflight-2025q1',
					'raman-2023',
					'asad-ullah-2025',
					'mohan-2024',
					'huston-starlink-2024'
				]
			},
			{ h: '船、山區與南極洲' },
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
			},
			{ h: '衛星的編目與軌道' },
			{
				sources: [
					'celestrak-gp-active-2026-12-16',
					'celestrak-satcat-status',
					'space-track-redistribution',
					'gcat-2026-12-15',
					'vallado-2006',
					'python-sgp4',
					'esa-environment-statistics-2026-11',
					'wikipedia-satellite-internet-constellation',
					'fcc-21-48',
					'fcc-26-36',
					'cfr-47-2-1',
					'gps-gov-space-segment',
					'nasa-iss-reference',
					'hyg-database',
					'jpl-horizons'
				]
			},
			{ h: '衛星營運者' },
			{
				sources: [
					'celestrak-copy-2026-12-16',
					'mcdowell-starlink-2026-12-14',
					'mcdowell-oneweb-2026-12-14',
					'mcdowell-leo-2026-12-14',
					'mcdowell-qianfan-2026-12-14',
					'mcdowell-guowang-2026-12-14',
					'spacex-10q-2026q3',
					'eutelsat-renewal-2026-12-07',
					'oneweb-bmw-2020',
					'amazon-oisl-2023-12-14',
					'amazon-leo-uzbekistan-2026-09-22',
					'amazon-leo-blue-origin-2026-12-03',
					'ars-fcc-waiver-2026-06-08',
					'cnbc-leo-4500-2026-02-10',
					'spacenews-qianfan-2024-08-06',
					'xinhua-telebras-2024-11-21',
					'spacenews-guowang-2021',
					'ars-guowang-2025-08-20',
					'cht-oneweb-2023-11-22',
					'tvbs-oneweb-licence-2025-06',
					'cht-annual-report-2025-satellite',
					'starlink-map-2026-12-17'
				]
			},
			{ h: '容量、太空船與雷射' },
			{
				sources: [
					'meinrath-2025',
					'fcc-26-26',
					'fcc-24-27',
					'spacex-fcc-2022-10',
					'starlink-technology',
					'heo-v2mini-2023',
					'ieee-spectrum-2025',
					'nasa-mascot-2021',
					'carrasco-casado-2020',
					'eoportal-iridium-next',
					'esa-edrs'
				]
			},
			{ h: '光與經由太空的流量' },
			{
				sources: [
					'handley-2018',
					'mohan-2024-reunion',
					'wondernetwork-taipei-los-angeles',
					'hackaday-laser-2024',
					'cf-yir2026-ipv4-networks',
					'apnic-aspop-2026-12-14',
					'apnic-method-2024',
					'itu-aggregates-nov-2026-regions',
					'geonames-cities500',
					'worldbank-population',
					'worldbank-internet-users',
					'fcc-csr-2003',
					'fcc-csr-2013',
					'fcc-capacity-2015'
				]
			}
		]
	},
	{
		id: 'methodology',
		title: '研究方法',
		blocks: [
			{ h: '什麼算是網際網路流量', id: 'traffic' },
			{
				p: '國際電信聯盟（ITU）估計，{year} 年固定寬頻流量為 {fixed}，行動寬頻流量為 {mobile}。我們將兩者相加，得到全球網路流量的估計值 {annual}（[ITU, Facts and Figures 2026](source:itu-ff2026-pdf)）。'
			},
			{
				p: 'ITU 統計的是個人與機構透過用戶端連線上傳和下載的資料總量。手機透過家用 Wi-Fi 使用固定寬頻時，流量計入固定網路。依我們對定義的理解，未經用戶端連線的流量，例如資料中心之間直接傳送的資料，不在統計範圍內。ITU 也排除業者在封閉網路上提供的電視服務（[ITU 手冊，2026](source:itu-handbook-2026)）。'
			},
			{ h: '畫面如何建構' },
			{
				list: [
					'畫面中的硬碟從台北向上堆疊，下方地圖依實際地形高程繪製。',
					'地球與月球之間採用兩者的平均距離。',
					'鏡頭每拉遠十倍，所花的時間都一樣。右下角的比例尺顯示畫面對應的實際距離。',
					'近看時，硬碟以細緻的模型呈現。鏡頭拉遠後，整疊硬碟改用一個加上表面紋理的模型表示。'
				]
			}
		]
	},
	{
		id: 'calculations',
		title: '計算',
		blocks: [
			{
				p: '單位採十進位：1 TB 為 10¹² 位元組，1 ZB 為 10²¹ 位元組。所有結果都以精確算術計算。'
			},
			{ h: '從 1 ZB 到硬碟', id: 'devices' },
			{
				table: [['1 ZB ÷ 1 TB', '{hddCount} 顆硬碟']]
			},
			{ h: '硬碟堆', id: 'stack' },
			{
				p: '一顆硬碟高 19.99 公釐，這是 Seagate BarraCuda 1 TB 規格書中的最大值（[規格書](source:seagate-barracuda-datasheet-ds2131-2)）。'
			},
			{
				table: [
					['{hddCount} × 19.99 公釐', '{stack}'],
					['與地球直徑相比', '{stackEarths} 倍'],
					['超過台北 101（508 公尺）所需的硬碟', '{tower}'],
					['到達巡航客機（11 公里）所需的硬碟', '{airliner}'],
					['到達太空站（約 400 公里）所需的硬碟', '{station}'],
					['超出低地球軌道（2,000 公里）所需的硬碟', '{orbit}']
				]
			},
			{ h: '一整年', id: 'year' },
			{
				table: [
					['{annual} ÷ 1 TB', '{hddYear} 顆硬碟'],
					['疊起來', '{stackYear}']
				]
			},
			{ h: '到月球的距離', id: 'moon' },
			{
				table: [
					['平均距離，中心到中心', '{moon}'],
					['表面之間的平均距離', '{moonSurface}']
				]
			},
			{ h: '每一秒', id: 'second' },
			{
				table: [
					['{year} 年的秒數', '{seconds}'],
					['{annual} ÷ 秒數', '每秒 {rate} TB'],
					['計數器', '每秒 {rateGb} GB × 開啟本頁後經過的時間']
				]
			},
			{
				p: '要存下全球網路平均一秒傳輸的資料，需要 292 顆 1 TB 硬碟。畫面中每秒多出一組這樣的硬碟。計數器用全年平均每秒流量乘以你開啟網頁後經過的秒數，估算這段時間的全球網路流量。'
			},
			{ h: '人與機器', id: 'user-shares' },
			{
				p: '每一列各有自己的總數。數量為資料來源所印出的數字。'
			},
			{
				table: [
					['沒有上網的人', '100% − {usersPeopleOnlineOnline} = {usersPeopleOnlineOffline}'],
					[
						'全球行動連線中的機器',
						'{usersMobileConnectionsMachinesAmount} ÷ ({usersMobileConnectionsPersonalAmount} + {usersMobileConnectionsMachinesAmount})（單位：十億）= {usersMobileConnectionsMachines}'
					],
					[
						'比利時 SIM 卡中的機器',
						'{usersBelgiumSimsMachinesAmount} ÷ ({usersBelgiumSimsPersonalAmount} + {usersBelgiumSimsMachinesAmount})（單位：百萬）= {usersBelgiumSimsMachines}'
					],
					[
						'比利時行動數據中的機器',
						'{usersBelgiumDataMachinesAmount} ÷ ({usersBelgiumDataPersonalAmount} + {usersBelgiumDataMachinesAmount})（單位：百萬 GB）= {usersBelgiumDataMachines}'
					],
					[
						'網頁請求中的機器',
						'{usersPageRequestsOtherBots} + {usersPageRequestsGooglebot} + {usersPageRequestsAiBots} = {usersMachinesPages}'
					],
					['所有請求中的人', '100% − {usersAllRequestsMachines} = {usersAllRequestsPeople}']
				]
			},
			{ h: '訊號的旅程', id: 'journey' },
			{
				table: [
					[
						'使用光纖的線路（FTTx），台灣',
						'{travelLinesFttxPart} ÷ {travelLinesFttxWhole} = {travelLinesFttx}'
					],
					[
						'位於路徑末端的網路',
						'{travelNetworksAtTheEndPart} ÷ {travelNetworksAtTheEndWhole} = {travelNetworksAtTheEnd}'
					],
					['電腦到業者機房', '{travelWay}'],
					['{travelWay} ÷ {travelLightSpeed}', '{travelWayTime} 微秒'],
					['台北到洛杉磯', '{travelPacific}']
				]
			},
			{
				p: '速度採用光在真空中的速度，因此這是最短的可能時間。城市之間的距離，是沿著半徑 6,371 公里的球面測量的。'
			},
			{ h: '橫越海洋' },
			{
				table: [
					['{oceanExample} ÷ {oceanRoundSpeed}', '{oceanTime}'],
					['到加州路程的上限', '{oceanTrunk} + {oceanBranch} = 約 {oceanLongestWay}'],
					['{oceanWavelengths} 個波長 × {oceanWavelengthRate} Gbps', '{oceanPairCapacity} Tbps'],
					['{oceanPairCapacity} Tb ÷ 每位元組 8 位元', '{oceanPairTerabytes} TB'],
					['{oceanLengthElsewhere} 百萬公里 ÷ {oceanEquator}', '繞地球超過 {oceanTrips} 圈'],
					['{oceanLength} ÷ {oceanEquator}', '繞地球約 {oceanTripsReported} 圈'],
					['{oceanRecord} ÷ {oceanEquator}', '比一圈多約 {oceanRecordOverEquator}'],
					['{oceanRecord} − {oceanEquator}', '{oceanRecordMore}'],
					['我們地圖上的 {oceanMapLength} ÷ {oceanLength}', '{oceanMapShare}']
				]
			},
			{ h: '穿越太空' },
			{
				table: [
					['{remoteHighWay} ÷ {oceanVacuum}', '{remoteHighTime}'],
					['{remoteLowWay} ÷ {oceanVacuum}', '{remoteLowTime}'],
					['每位上網乘客可分得的頻寬', '{remoteCapacity} Mbps ÷ 上網乘客人數']
				]
			},
			{
				p: '每條路徑都有四段：上到衛星、下到地面站，回應再重複一次。位置取自畫面。計算這些距離時，地球視為半徑 6,371 公里的球體。地球實際的形狀略扁，對結果的影響僅略多於千分之一。'
			},
			{ h: '衛星與光' },
			{
				table: [
					['11,149 ÷ 16,963 顆運作中衛星', '65.7%'],
					['22 個軌道面各 28 顆衛星', '616 顆衛星'],
					['城市上空有 n 顆衛星', '8 × 6 Gbps × (1 − (7/8)ⁿ)'],
					['12,082 公里 ÷ {oceanGlassSpeed}', '59.0 毫秒'],
					['12,579 公里 ÷ {oceanVacuum}', '42.0 毫秒'],
					['17 毫秒 ÷ 24 顆衛星', '每顆 0.7 毫秒'],
					['Starlink 消費型訂閱 1,360 萬條 ÷ 全球固定寬頻訂閱 17.41 億條', '0.8%']
				]
			},
			{
				p: '真實衛星的位置以 SGP4 計算，這是公開軌道資料常用的模型。我們的程式碼移植自一個 Python 函式庫（[sgp4](source:python-sgp4)）。教學用的衛星星座與競賽中的衛星，沿著圓形軌道繞行一個半徑 6,371 公里的球體。'
			}
		]
	}
];
