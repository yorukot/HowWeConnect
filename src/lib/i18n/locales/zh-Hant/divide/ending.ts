/** Part 08, Scene 07, "The Internet is us", the end of the tour, in Traditional Chinese as written in Taiwan. */
import type { Catalog, InfoSection } from '../../../types';

export const ui: Catalog['ui'] = {
	// The sentence above the time, for a visitor who did not start the tour at its beginning.
	'ending.arrived': '自從你來到這個網站……',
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
	'ending.you': '而在這一切之中的某處，有你。',
	'ending.since': '自從你開始這趟旅程……',
	'ending.time': '[[{duration}]]',
	'ending.transferred': '全世界已經傳輸了大約',
	'ending.amount': '[[{value}]] {unit}。',
	'ending.all': '這一切，都發生在你待在這裡的這段時間。',
	'ending.message': '一則訊息。',
	'ending.photograph': '一張照片。',
	'ending.idea': '一個想法。',
	'ending.together': '數十億人，由我們共同建造的網路連在一起。',
	// Word joiners (U+2060) keep 網際網路 on one line, so that the title breaks after 這就是.
	'ending.internet': '[[這就是網\u2060際\u2060網\u2060路。]]'
};

export const scenes: Catalog['narrative']['scenes'] = {
	'ending-home':
		'世界上的人們從地球上淡去。視角轉向太平洋，那裡有衛星、一架飛機、一艘船，以及台灣與加州之間的海纜，接著降到台灣上空，進入第四部分的城市、建築與家，來到電腦前。螢幕上顯示這個網站的開頭。',
	'ending-since':
		'視角離開電腦，升到第一個畫面中的地球。畫面顯示你的旅程持續了多久，以及這段時間全世界傳送了多少流量。接著出現一顆與第一部分相同的 1 TB 硬碟，再堆成一疊，一直長到那些流量的大小。',
	'ending-earth':
		'那疊硬碟淡去，整個地球重新出現，緩緩轉動，淡淡畫著它的人們、海纜、衛星與地面站。一則訊息沿著橫越太平洋的海纜傳送。最後一句話：這就是網際網路。'
};

export const info: readonly InfoSection[] = [
	{
		id: 'divide-ending',
		title: '網際網路就是我們',
		blocks: [
			{
				p: '最後一個場景回顧導覽中的各個地方：第七部分的人們，第六部分的飛機、船與衛星，第五部分橫越太平洋的海纜，以及第四部分的海岸、城市與家，一直回到開頭的那台電腦。每個畫面都是它所屬部分呈現的畫面，該部分的附註也適用於它。'
			},
			{
				p: '電腦螢幕上顯示的是這個網站第一個畫面的圖，以同一張地球影像製作。它不是你螢幕的複製，也沒有讀取你裝置上的任何內容。'
			},
			{ h: '你的旅程持續了多久', id: 'divide-ending-journey' },
			{
				p: '時間是實際觀看的時間。這個分頁可見時才計時，分頁隱藏、最小化或休眠時就停止。它從你在第一部分開始導覽時起算，並延續到其他部分、自由探索，以及在同一個分頁中重新載入頁面。'
			},
			{
				p: '它只保存在這個分頁中，在瀏覽器的工作階段儲存空間（session storage）裡：兩個以毫秒計的時間長度，一個從你來到網站起算，一個從導覽開始起算。沒有日期、沒有識別碼、沒有 Cookie，不會傳送到任何地方，關閉分頁就會清除。頁面重新載入期間不計時。'
			},
			{
				list: [
					'如果你不是從第一部分開始導覽，例如直接開啟了後面的部分，我們只知道你在網站上待了多久，句子也會這樣說。',
					'如果保存的內容無法讀取，就從那一刻重新計時。',
					'「重新開始」會把時間歸零。'
				]
			},
			{ h: '你旅程期間的流量', id: 'divide-ending-traffic' },
			{
				p: '流量採用第一部分的估計：{year} 年 {annual}，平均分攤到全年：'
			},
			{
				table: [
					['{year} 年的秒數', '{seconds}'],
					['{annual} ÷ 秒數', '每秒 {rate} TB'],
					['你的旅程', '每秒 {rate} TB × 旅程的秒數']
				]
			},
			{
				p: '這是全年平均值乘以你的時間，不是你在這裡時的流量測量：真實的流量隨時段與日子而變。單位採十進位，與第一部分相同：1 TB 是 10¹² 位元組，1 PB 是 10¹⁵，1 EB 是 10¹⁸，1 ZB 是 10²¹。數量無條件捨去，最多保留三位有效數字。'
			},
			{ h: '硬碟', id: 'divide-ending-drives' },
			{
				p: '這疊硬碟由第一部分的 1 TB 硬碟組成。硬碟數量是以位元組計的流量除以 10¹²。不足一顆的部分，畫成相應比例的高度。'
			},
			{
				p: '這些硬碟呈現流量能填滿多少儲存空間。流量是從一個連線移動到另一個連線的資料，它不會被保存，這疊硬碟也不代表有人儲存了它。'
			},
			{ h: '最後的畫面' },
			{
				p: '最後的地球以比各自部分更淡的方式，呈現第七部分的人們、第六部分的偏遠地點、衛星與地面站、第一個畫面的網路，以及第五部分的海纜。一則訊息經由海纜橫越太平洋。這是為了說明而畫的，並不呈現真實的流量。'
			}
		]
	}
];
