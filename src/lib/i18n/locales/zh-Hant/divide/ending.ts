/** Part 08, Scene 07, "The Internet is us", the end of the tour, in Traditional Chinese as written in Taiwan. */
import type { Catalog, InfoSection } from '../../../types';

export const ui: Catalog['ui'] = {
	// The sentence above the time, for a visitor who did not start the tour at its beginning.
	'ending.arrived': '從你開啟這個網站到現在，已經過了',
	// Units of the amount of traffic, decimal like those of part one, written as in part one.
	'ending.terabytes': { other: 'TB' },
	'ending.petabytes': { other: 'PB' },
	'ending.exabytes': { other: 'EB' },
	'ending.zettabytes': { other: 'ZB' },
	'ending.explore': '探索網際網路',
	'ending.again': '重新開始',
	'ending.actions': '導覽結束'
};

export const cues: Catalog['narrative']['cues'] = {
	'ending.you': '你也在這張網路裡。',
	'ending.since': '從你開始導覽到現在，已經過了',
	'ending.time': '[[{duration}]]',
	'ending.transferred': '這段時間，全球網路估計已傳送',
	'ending.amount': '[[{value}]] {unit}。',
	'ending.all': '就在你看導覽的這段時間裡。',
	'ending.message': '一則訊息。',
	'ending.photograph': '一張照片。',
	'ending.idea': '一個想法。',
	'ending.together': '我們一起建起的網路，把數十億人連在一起。',
	// Word joiners (U+2060) keep 網際網路 on one line, so that the title breaks after 這就是.
	'ending.internet': '[[這就是網\u2060際\u2060網\u2060路。]]'
};

export const scenes: Catalog['narrative']['scenes'] = {
	'ending-home':
		'地球上代表人口的光點逐漸淡去。鏡頭轉向太平洋，畫面中有衛星、飛機、船和連接台灣與加州的海纜。鏡頭再往台灣靠近，回到先前出現的城市和公寓，最後停在電腦前。螢幕顯示這個網站的開場畫面。',
	'ending-since':
		'鏡頭從電腦拉遠，回到開場的地球畫面。畫面顯示你已經看了多久，以及這段時間估計的全球網路流量。接著 1 TB 硬碟一顆顆疊起來，直到足以裝下這麼多資料。',
	'ending-earth':
		'硬碟淡去，地球再次出現，緩緩轉動，人口分布、海纜、衛星和地面站隱約可見。一則訊息沿著海纜橫越太平洋，最後出現「這就是網際網路」。'
};

export const info: readonly InfoSection[] = [
	{
		id: 'divide-ending',
		title: '網際網路就是我們',
		blocks: [
			{
				p: '最後一幕帶你沿著來時的路，從全球人口分布、飛機、船和衛星，回到跨太平洋海纜，再沿著海岸和城市裡的線路，回到家中的電腦前。各場景的資料和計算方式可參閱前面各章的附註。'
			},
			{
				p: '電腦螢幕上的開場畫面是用本站的地球影像製作的示意圖，沒有擷取你的螢幕或讀取裝置上的檔案。'
			},
			{ h: '你的旅程持續了多久', id: 'divide-ending-journey' },
			{
				p: '計時器只在分頁可見時累計時間。分頁隱藏、視窗最小化或裝置休眠時，計時就會暫停。從第一章開始導覽後，跳到其他章節、切換到自由探索，或在同一分頁重新載入，都會繼續累計。'
			},
			{
				p: '計時器只在這個分頁的工作階段儲存空間（session storage）記錄兩段時間，單位為毫秒，一段從開啟網站起算，另一段從開始導覽起算。計時器不記錄日期或識別碼，不使用 Cookie，也不會把計時資料傳出去。關閉分頁後，這些紀錄就會清除。重新載入網頁所花的時間不計入。'
			},
			{
				list: [
					'如果你直接從後面的章節開始，畫面就會顯示從開啟網站至今的時間。',
					'如果保存的內容無法讀取，就從那一刻重新計時。',
					'「重新開始」會把時間歸零。'
				]
			},
			{ h: '你旅程期間的流量', id: 'divide-ending-traffic' },
			{
				p: '我們採用第一章的全球網路流量估計值（{year} 年共 {annual}），除以全年秒數，算出平均每秒流量。'
			},
			{
				table: [
					['{year} 年的秒數', '{seconds}'],
					['{annual} ÷ 秒數', '每秒 {rate} TB'],
					['你的旅程', '每秒 {rate} TB × 旅程的秒數']
				]
			},
			{
				p: '這是用全年平均流量乘以觀看時間得到的估計值。實際流量每天、每個時段都不同。單位採十進位，1 TB 是 10¹² 位元組，1 PB 是 10¹⁵，1 EB 是 10¹⁸，1 ZB 是 10²¹。顯示數值採無條件捨去，最多保留三位有效數字。'
			},
			{ h: '硬碟', id: 'divide-ending-drives' },
			{
				p: '這疊硬碟由第一部分的 1 TB 硬碟組成。硬碟數量是以位元組計的流量除以 10¹²。不足一顆的部分，畫成相應比例的高度。'
			},
			{
				p: '硬碟只是讓你看出這麼多資料需要多少儲存空間。網路流量統計的是傳送的資料量，無法看出其中有多少被儲存下來。'
			},
			{ h: '最後的畫面' },
			{
				p: '最後的地球畫面把人口分布、偏遠地點、衛星、地面站、陸上網路和海纜都調淡，讓你能看清楚一則訊息經由海纜橫越太平洋的過程。這條路徑是示意圖，並未追蹤真實的訊息。'
			}
		]
	}
];
