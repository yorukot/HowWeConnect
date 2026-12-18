/** Part 08, Scene 01, "Who is online?", in Traditional Chinese as written in Taiwan. */
import type { Catalog, InfoSection } from '../../../types';

export const ui: Catalog['ui'] = {
	'who.figure.point.plain': '每個點只代表一國的人口，實際人數因國家而略有不同。',
	'who.figure.point.note':
		'深色代表過去三個月內上過網，灰色代表沒上網，淺色表示缺乏資料。各國的深色點隨機分布。',
	'who.figure.year': '年份',
	'who.figure.year.interpolated': '部分數值為兩個年份之間的內插值',
	'who.figure.year.estimate': '依最新估計值推算各國占比',
	'who.either': '{fine} 或 {coarse}，依畫質而定',
	'who.history.sum': '各國合計：{sum}',
	'who.history.both': '各國合計：{sum}；ITU：{itu}',
	'divide.who-taiwan': '台灣：全國調查，不是 ITU 數值',
	'divide.who-africa': '非洲：{whoAfrica} 上網',
	'divide.who-europe': '歐洲：{whoEurope} 上網'
};

export const cues: Catalog['narrative']['cues'] = {
	'who.online': '全球有 {share} 的人上網，約 {count}人。',
	'who.offline': '還有約 {count}人過去三個月都沒上網。',
	'who.past': '把時間往回推。',
	'who.start': '{year} 年，幾乎沒有人上網。',
	'who.spread': '後來，網際網路逐漸在各國普及。',
	'who.today': '直到今天，住在哪裡仍會影響你的上網體驗。'
};

export const scenes: Catalog['narrative']['scenes'] = {
	who: '海纜逐漸淡去，地球上浮現更細小的人口分布點。沿河和沿海的點密集，沙漠裡則較稀疏。多數點變成深色，代表有上網的人，灰色代表沒上網的人。非洲和南亞部分地區的顏色仍然較淺。',
	'who-history':
		'角落的小年份往回走，回到幾乎沒有人上網的時代，同時地球向西轉動。點變少了，而且幾乎沒有深色的點：只有北美與歐洲零星幾個。接著年份向前推進到現在。深色的點從北美與歐洲擴散到東亞與拉丁美洲，之後又擴散到南亞與非洲。',
	'who-today':
		'畫面回到今天。深色代表有上網的人，灰色代表沒上網的人。標籤列出非洲和歐洲的上網人口比例，台灣則另以全國調查資料標示。'
};

export const info: readonly InfoSection[] = [
	{
		id: 'divide-who',
		title: '誰在上網',
		blocks: [
			{
				p: '這一章從全球人口分布談起，看看今天有多少人上網，以及網際網路如何在各地普及。ITU 公布的是估計值。圖中代表上網人口的點由程式隨機挑選，無法反映個別居民的上網情形。'
			},
			{ h: '一個點代表什麼', id: 'divide-who-points' },
			{
				p: '這裡一個點代表一個國家中約 {whoEachNow} 人。在高畫質下，每點約 {whoEachFine} 人，共 {whoCountFine} 個點；在低與中畫質下，每點約 {whoEachCoarse} 人，共 {whoCountCoarse} 個點。確切人數在各國之間略有不同，因為每個國家的點數都是整數。人口不到半個點的國家沒有點。'
			},
			{
				p: '人口：聯合國，[World Population Prospects 2024](source:un-wpp-2024-countries)，CC BY 3.0 IGO，涵蓋 {whoFirst} 年至 {whoNow} 年的每一年。在國家內部，點位於 [GeoNames](source:geonames-cities500) 的聚落，與太空那一部分相同。這份清單只涵蓋約一半的人口，所以鄉間看起來比實際空曠。'
			},
			{
				p: '每個點代表一群人，無法精確對應到特定村莊或住家。點的位置也不影響它是否歸為上網人口。'
			},
			{ h: '上網與沒有上網', id: 'divide-who-online' },
			{
				p: 'ITU 估計，{whoNow} 年有 {whoOnlineCount}人使用網際網路，占世界的 {whoOnlineShare}，約 {whoOfflineCount}人沒有使用（[ITU, Facts and Figures 2026](source:itu-ff2026-internet-use)、[ITU，2026 年 11 月](source:itu-aggregates-nov-2026-people)）。{whoNow} 年的數值是在年底前做出的即時推估，沒有誤差範圍。'
			},
			{
				p: '依 ITU 的定義，任何人在過去三個月內，無論身在何處、用哪種裝置，只要使用過一次網際網路就算上網（[ITU 手冊](source:itu-hh-manual-2020)）。統計單位是人，和門號、家戶、連線數都不同。歸在「沒有上網」的人，以前也可能上過網。'
			},
			{
				p: '每個國家都從它最新公布的比例開始（[世界銀行](source:worldbank-internet-users)）。接著在 ITU 的六個地區內，各國比例一起調整，直到該地區符合 ITU 對 {whoNow} 年的估計，與太空那一部分相同。這些是我們的計算。它們只決定一個國家有多少點上網；我們從不把它們當作某個國家的數值。在地球上，不計台灣，有 {whoPointsOnline}人上網；ITU 的數字是 {whoOnlineCount}。'
			},
			{
				p: '在一個國家內，每個人被抽為上網的機會都相同。實際上，城鎮上網的人比例（{whoUrban}）比鄉村地區（{whoRural}）高（[ITU, Facts and Figures 2026](source:itu-ff2026-internet-use)）。畫面沒有呈現這一點。'
			},
			{
				p: '淺色的點屬於沒有數值的地方：沒有資料從不畫成沒有上網。西撒哈拉與一些小屬地都在其中。美屬薩摩亞、北馬利安納群島與土克斯及開科斯群島，只有一個數值，即 {whoFirst} 年的零，之後就沒有數值；我們也把它們畫成沒有資料。'
			},
			{
				p: '台灣沒有可供我們轉載的 ITU 或世界銀行數值。它的點依照[數位發展部](source:moda-digital-access-2025)（MODA）的數位近用調查，CC0 1.0：{whoTaiwanYear} 年，12 歲以上的國民有 {whoTaiwan} 在過去三個月內使用過網際網路。這是全國調查，不是 ITU 的數值：它詢問的對象與方式都不同。台灣的點在調查年份（{whoTaiwanYears}；最新一次代表現在）使用它，其他年份則沒有資料。這裡任何世界或地區的數字都不包含台灣。'
			},
			{ h: '隨時間變化', id: 'divide-who-history' },
			{
				p: '從 {whoFirst} 年到 {whoLast} 年，每個國家都有當年上網人口的比例（若有公布）：{whoWdiFrom} 年起取自世界銀行的 World Development Indicators（[世界銀行](source:worldbank-internet-users)），更早的年份則取自 [Our World in Data](source:owid-internet-share) 的同一指標，CC BY 4.0。原始資料來自 ITU。之後時間軸直接跳到 {whoNow} 年。'
			},
			{
				p: '如果同一國家有兩年公布了數據，我們用線性內插估算兩年之間缺少的數值。實際上網率未必等速成長。當有資料的人口中，至少 1% 的人使用內插估計值時，年份旁會標示「{whoInterpolatedLabel}」。{whoInterpolatedYear} 年，這個比例是 {whoInterpolatedShare}。各國首筆資料之前和末筆資料之後的年份，都標為沒有資料。'
			},
			{
				p: '年份會分別改變兩件事：人口決定一個國家有多少點，比例決定其中多少點上網。人們居住地點的地圖，每一年都用今天的：在 {whoFirst} 年，一座城市占其國家點數的比例與現在相同，儘管城市成長得比鄉間快。'
			},
			{
				p: 'ITU 自己的全球序列從 {whoItuFrom} 年開始。在那之前，下表的全球比例只是我們對有數值的國家的加總。缺少數值時，比例只計有數值的人。'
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
				p: '有些序列有斷層。中國近年的數值，把使用微信等應用程式、卻不稱之為網際網路的人也算進去；印度最新的數值來自一項針對 15 歲以上人口的調查。各國調查詢問的年齡層也不同。'
			},
			{ h: '今天', id: 'divide-who-today' },
			{
				p: '{whoNow} 年，ITU 六個地區的上網人口比例（[ITU，2026 年 11 月](source:itu-aggregates-nov-2026-regions)）。這些是 ITU 的地區，並不完全等於各大洲：埃及與蘇丹屬於阿拉伯國家。'
			},
			{
				table: [
					['歐洲', '{whoRegionEurope}'],
					['獨立國家國協', '{whoRegionCis}'],
					['美洲', '{whoRegionAmericas}'],
					['亞太地區', '{whoRegionAsiaPacific}'],
					['阿拉伯國家', '{whoRegionArabStates}'],
					['非洲', '{whoRegionAfrica}']
				]
			},
			{ sources: ['owid-internet-share', 'moda-digital-access-2025'] }
		]
	}
];
