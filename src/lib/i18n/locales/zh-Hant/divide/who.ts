/** Part 08, Scene 01, "Who is online?", in Traditional Chinese as written in Taiwan. */
import type { Catalog, InfoSection } from '../../../types';

export const ui: Catalog['ui'] = {
	'who.figure.point.plain': '每個點的人都屬於同一個國家；各國略有差異，故為約數。',
	'who.figure.point.note':
		'深色：過去三個月內使用過網際網路。灰色：沒有。淺色：沒有資料。一國之中哪些點是深色，以抽籤決定。',
	'who.figure.year': '年份',
	'who.figure.year.interpolated': '部分數值為兩個年份之間的內插值',
	'who.figure.year.estimate': '當前的估計值，由我們分配到各國',
	'who.either': '{fine} 或 {coarse}，依畫質而定',
	'who.history.sum': '各國合計：{sum}',
	'who.history.both': '各國合計：{sum}；ITU：{itu}',
	'divide.who-taiwan': '台灣：全國調查，不是 ITU 數值',
	'divide.who-africa': '非洲：{whoAfrica} 上網',
	'divide.who-europe': '歐洲：{whoEurope} 上網'
};

export const cues: Catalog['narrative']['cues'] = {
	'who.question': '有多少人在上網？',
	'who.online': '全人類有 {share} 使用網際網路，約 {count}人。',
	'who.offline': '約 {count}人在過去三個月內沒有使用過。',
	'who.past': '過去並非如此。',
	'who.start': '{year} 年時，幾乎沒有人上網。',
	'who.spread': '之後，它一國接一國地擴散。',
	'who.today': '即使在今天，上網在不同地方的意義也大不相同。'
};

export const scenes: Catalog['narrative']['scenes'] = {
	who: '海纜從地球上淡去。前一部分的大點換成細得多的一層：每幾千人一個點，沿著河流與海岸密集，在沙漠中稀疏。接著大多數的點變成深色，代表使用網際網路的人，其餘的點變成較淺的灰色。非洲與南亞的部分地區仍是淺色。',
	'who-history':
		'角落的小年份往回走，回到幾乎沒有人上網的時代，同時地球向西轉動。點變少了，而且幾乎沒有深色的點：只有北美與歐洲零星幾個。接著年份向前推進到現在。深色的點從北美與歐洲擴散到東亞與拉丁美洲，之後又擴散到南亞與非洲。',
	'who-today':
		'現在的地球，上網的人是深色，沒有上網的人是灰色。名稱標出非洲與歐洲，以及各自上網人口的比例。台灣也有標示：它的點依照全國調查。'
};

export const info: readonly InfoSection[] = [
	{
		id: 'divide-who',
		title: '誰在上網',
		blocks: [
			{
				p: '最後一部分從世界上的人開始：今天誰在使用網際網路，又是從何時開始。ITU 的數字是估計值。哪些點代表上網的人是抽籤決定的，不是觀測結果。'
			},
			{ h: '一個點代表什麼', id: 'divide-who-points' },
			{
				p: '這裡一個點代表一個國家中約 {whoEachNow} 人。在高畫質下，每點約 {whoEachFine} 人，共 {whoCountFine} 個點；在低與中畫質下，每點約 {whoEachCoarse} 人，共 {whoCountCoarse} 個點。確切人數在各國之間略有不同，因為每個國家的點數都是整數。人口不到半個點的國家沒有點。'
			},
			{
				p: '人口：聯合國，[World Population Prospects 2024](source:un-wpp-2024-countries)，CC BY 3.0 IGO，涵蓋 {whoFirst} 年至 {whoNow} 年的每一年。在國家內部，點位於 [GeoNames](source:geonames-cities500) 的聚落，與太空那一部分相同。這份清單只涵蓋約一半的人口，所以鄉間看起來比實際空曠。'
			},
			{
				p: '一個點並不標示某個村莊或某棟房子。它是否上網，與它所在的地點無關。'
			},
			{ h: '上網與沒有上網', id: 'divide-who-online' },
			{
				p: 'ITU 估計，{whoNow} 年有 {whoOnlineCount}人使用網際網路，占世界的 {whoOnlineShare}，約 {whoOfflineCount}人沒有使用（[ITU, Facts and Figures 2026](source:itu-ff2026-internet-use)、[ITU，2026 年 11 月](source:itu-aggregates-nov-2026-people)）。{whoNow} 年的數值是在年底前做出的即時推估，沒有誤差範圍。'
			},
			{
				p: '上網的意思是：過去三個月內，在任何地點、用任何裝置使用過網際網路（[ITU 手冊](source:itu-hh-manual-2020)）。它不是用戶、家戶或連線。沒有上網也不代表「從來沒有」：許多沒有上網的人以前曾經使用過。'
			},
			{
				p: '每個國家都從它最新公布的比例開始（[世界銀行](source:worldbank-internet-users)）。接著在 ITU 的六個地區內，各國比例一起調整，直到該地區符合 ITU 對 {whoNow} 年的估計，與太空那一部分相同。這些是我們的計算。它們只決定一個國家有多少點上網；我們從不把它們當作某個國家的數值。在地球上，不計台灣，有 {whoPointsOnline}人上網；ITU 的數字是 {whoOnlineCount}。'
			},
			{
				p: '在一個國家內，每個人被抽為上網的機會都相同。實際上，城鎮上網的人（{whoUrban}）比鄉村地區（{whoRural}）多（[ITU, Facts and Figures 2026](source:itu-ff2026-internet-use)）。畫面沒有呈現這一點。'
			},
			{
				p: '淺色的點屬於沒有數值的地方：沒有資料從不畫成沒有上網。西撒哈拉與一些小屬地都在其中。美屬薩摩亞、北馬利安納群島與土克斯及開科斯群島，自 {whoFirst} 年的一個零值之後就沒有數值；我們也把它們畫成沒有資料。'
			},
			{
				p: '台灣沒有可供我們轉載的 ITU 或世界銀行數值。它的點依照[數位發展部](source:moda-digital-access-2025)（MODA）的數位近用調查，CC0 1.0：{whoTaiwanYear} 年，12 歲以上的國民有 {whoTaiwan} 在過去三個月內使用過網際網路。這是全國調查，不是 ITU 的數值：它詢問的對象與方式都不同。台灣的點在調查年份（{whoTaiwanYears}；最新一次代表現在）使用它，其他年份則沒有資料。這裡任何世界或地區的數字都不包含台灣。'
			},
			{ h: '隨時間變化', id: 'divide-who-history' },
			{
				p: '從 {whoFirst} 年到 {whoLast} 年，每個國家都有當年上網人口的比例（若有公布）：{whoWdiFrom} 年起取自世界銀行的 World Development Indicators（[世界銀行](source:worldbank-internet-users)），更早的年份則取自 [Our World in Data](source:owid-internet-share) 的同一指標，CC BY 4.0。原始資料來自 ITU。之後時間軸直接跳到 {whoNow} 年。'
			},
			{
				p: '在一個國家兩個公布的數值之間，我們以直線內插。幾乎每個國家的使用率都在成長，但並不均勻，所以這些數值是平滑的推測。當有數值的人中，每 100 人至少有 1 人的數值是內插的，年份旁就會標示「{whoInterpolatedLabel}」。{whoInterpolatedYear} 年時，這個比例是 {whoInterpolatedShare}。在一個國家第一個公布值之前與最後一個之後，不會虛構任何數值：它的點畫成沒有資料。'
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
