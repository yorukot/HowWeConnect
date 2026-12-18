/** Part 08, Scene 02, "How fast is your Internet?", in Traditional Chinese as written in Taiwan. */
import type { Catalog, InfoSection } from '../../../types';

export const ui: Catalog['ui'] = {
	'atlas.few': '測試太少',
	'atlas.none': '沒有資料',
	'atlas.speed.fixed.download': '平均下載速度（經由 Wi-Fi 或乙太網路測試）',
	'atlas.speed.mobile.download': '平均下載速度（經由行動網路測試）',
	'atlas.speed.fixed.upload': '平均上傳速度（經由 Wi-Fi 或乙太網路測試）',
	'atlas.speed.mobile.upload': '平均上傳速度（經由行動網路測試）',
	'atlas.speed.fixed.latency': '無負載時的延遲（經由 Wi-Fi 或乙太網路測試）',
	'atlas.speed.mobile.latency': '無負載時的延遲（經由行動網路測試）',
	'atlas.speed.note': '測速資料來自 Speedtest® by Ookla®，由使用者自行在手機或平板上測試，無法代表所有家庭。',
	'unit.milliseconds': '{value} 毫秒',
	'speed.figure.median': '一半國家的平均速度超過',
	'speed.figure.median.note': '各國平均值的中位數；每個國家只算一次。',
	'speed.figure.clock': '下載開始後經過的時間',
	'speed.figure.clock.note': '理想下載時間為檔案大小除以各國平均下載速度。',
	'speed.info.row': '{speed}，{tests} 次測試：{time}',
	// Names in the pictures: the country, and under it what was measured there.
	'divide.speed-twn': '{speedNameTWN}\n{speedFixedTWN}',
	'divide.speed-ind': '{speedNameIND}\n{speedFixedIND}',
	'divide.speed-nga': '{speedNameNGA}\n{speedFixedNGA}',
	'divide.speed-deu': '{speedNameDEU}\n{speedFixedDEU}',
	'divide.speed-usa': '{speedNameUSA}\n{speedFixedUSA}',
	'divide.speed-bra': '{speedNameBRA}\n{speedFixedBRA}',
	'divide.speed-ind-mobile': '{speedNameIND}\n行動 {speedMobileIND} · 固定 {speedFixedIND}',
	'divide.speed-kor-mobile': '{speedNameKOR}\n行動 {speedMobileKOR} · 固定 {speedFixedKOR}',
	'divide.speed-deu-upload': '{speedNameDEU}\n下載 {speedFixedDEU} · 上傳 {speedUploadDEU}',
	'divide.speed-jpn-latency': '{speedNameJPN}\n{speedFixedJPN} · {speedLatencyJPN}',
	'divide.speed-twn-latency': '{speedNameTWN}\n{speedFixedTWN} · {speedLatencyTWN}',
	'divide.speed-race-usa': '{speedNameUSA}\n{speedFixedUSA}',
	'divide.speed-race-bra': '{speedNameBRA}\n{speedFixedBRA}',
	'divide.speed-race-nga': '{speedNameNGA}\n{speedFixedNGA}',
	'divide.speed-race-ind': '{speedNameIND}\n{speedFixedIND}',
	'divide.speed-race-twn': '{speedNameTWN}\n{speedFixedTWN}',
	'divide.speed-share-usa': '{speedNameUSA}\n{speedTimeUSA}',
	'divide.speed-share-bra': '{speedNameBRA}\n{speedShareBRA}',
	'divide.speed-share-nga': '{speedNameNGA}\n{speedShareNGA}',
	'divide.speed-share-ind': '{speedNameIND}\n{speedShareIND}',
	'divide.speed-share-twn': '{speedNameTWN}\n{speedShareTWN}',
	'divide.speed-time-bra': '{speedNameBRA}\n{speedTimeBRA}',
	'divide.speed-time-nga': '{speedNameNGA}\n{speedTimeNGA}',
	'divide.speed-time-ind': '{speedNameIND}\n{speedTimeIND}',
	'divide.speed-time-twn': '{speedNameTWN}\n{speedTimeTWN}'
};

export const cues: Catalog['narrative']['cues'] = {
	'speed.question': '你住的地方，網速有多快？',
	'speed.fixed': '地圖顏色代表各國的平均下載速度，來自 {year} 年 7 至 9 月的 Wi-Fi 或乙太網路測速結果。',
	'speed.tests': '這些測試由手機或平板的使用者主動發起，無法代表每個家庭的網速。',
	'speed.half': '在測速次數足夠的 {count} 個國家中，有一半的平均下載速度超過 {median}。',
	'speed.mobile': '換成行動網路，下載速度會更快嗎？',
	'speed.faster': '在可比較的 {of} 個國家中，有 {count} 國的行動網路平均下載速度比 Wi-Fi 或乙太網路快。',
	'speed.upload': '上傳通常比下載慢。各國平均上傳速度與下載速度的比值，中位數為 {share}。',
	'speed.latency': '下載快，回應也快嗎？這張圖顯示訊號到測速伺服器來回一趟的時間，也就是延遲。',
	'speed.game': '下載一個 {size} 的遊戲要多久？',
	'speed.same': '讓五個國家按照各自的平均網速，同時開始下載同一個檔案。',
	'speed.first': '最快的只花了 {time}，其他四個還在下載。',
	'speed.last': '按五國中最慢的平均網速計算，下載要花 {time}。',
	'speed.ideal': '這是理想條件下的估算。實際下載時間會因網速、伺服器負載和網路壅塞而變長或縮短。',
	'speed.pay': '除了速度，上網還有一個問題。要花多少錢？'
};

export const scenes: Catalog['narrative']['scenes'] = {
	'speed-fixed':
		'代表人的點淡去，各國塗上顏色：測速平均下載較慢的地方是淺藍色，較快的地方是深藍色，每一級的速度加倍。圓點標示測試太少的國家，斜線標示沒有資料的國家。下方角落的圖例列出各級。名稱標出台灣、印度、奈及利亞與德國的平均值。接著地球轉向美洲，標出美國與巴西。',
	'speed-mobile':
		'顏色換成經由行動網路的測試，同時地球轉向亞洲。測試太少的國家變多了。印度與南韓標出兩種平均值：兩國都是行動網路的測試比較快。',
	'speed-upload':
		'顏色換成上傳速度，大多比下載的淺。德國標出兩者。接著地球轉向東亞，顏色換成延遲，以橘色表示，等待越久顏色越深：日本速度快，但等待的時間比台灣長。',
	'speed-race':
		'五塊各放一百顆硬碟的底板，每顆硬碟 1 GB，從美國、巴西、奈及利亞、印度與台灣升起，立在地球上方，各以一條細線連到自己的國家。它們從同一刻開始，以各國的平均速度一顆接一顆地填滿藍色，同時一個時鐘計算分鐘數。美國最先完成；其他的只填滿一部分，並標出各自的比例。接著時鐘加快，直到奈及利亞也取得整個檔案，並標出五國的時間。底板離開，帶著人們的地球重新出現。'
};

export const info: readonly InfoSection[] = [
	{
		id: 'divide-speed',
		title: '網際網路有多快',
		blocks: [
			{
				p: '地球上的顏色是測速的平均值，每個國家一個數值，期間從 {speedFrom} 到 {speedTo}。它們取自 [Ookla 的開放資料](source:ookla-open-data-2026q3-fixed)：這是我們找到唯一一個在同一季、以相同方式測量幾乎每個國家，且授權允許我們呈現的來源。'
			},
			{ h: '測量了什麼', id: 'divide-speed-statistic' },
			{
				p: '這一季，使用者在開啟定位的手機或平板上執行 Speedtest，透過 Wi-Fi 或乙太網路測速 {speedTestsFixed}次，透過行動網路測速 {speedTestsMobile}次。Ookla 把地圖分成許多小方格（圖磚），每格在赤道附近的邊長約為 {speedTile}。每個圖磚都公布了平均測速結果和測試次數。我們依圖磚位置歸入各國，按測試次數加權，算出各國的平均網速（[Ookla，圖磚說明](source:ookla-open-data-readme)）。'
			},
			{
				p: '這裡的「固定」是指手機或平板經由 Wi-Fi 或乙太網路進行的測試。連上 4G 或 5G 路由器 Wi-Fi 的手機也算固定。它不是通到每個家庭的纜線速度：Wi-Fi、裝置與伺服器都可能拖慢測試，而人們付費購買的速度又是另一個數字。'
			},
			{
				p: '這些數值是測試的平均值，不是中位數。少數非常快的測試會拉高平均值。經常測試的人占比較重，從不測試的人則完全不計。圖磚無法給出所有測試的中位數。'
			},
			{
				p: '顏色每一級加倍，分界在 {speedStops} Mbps，因為平均值的範圍很廣：從 {speedLowest} 到 {speedHighest}。在 Wi-Fi 或乙太網路測試的地圖上，六個級別依序有 {speedClassesFixed} 個國家。這一季測試少於 {speedMinimum} 次的國家以圓點標示：「測試太少」。沒有資料的國家以斜線標示。兩者都不會畫成速度慢。'
			},
			{
				p: '{speedMedianFixed} 這個參考值是各國平均值的中位數：在測試數足夠的 {speedMedianCountriesFixed} 個國家中，一半的平均值較高，一半較低。無論國家大小，每個國家只算一次。行動網路測試的中位數為 {speedMedianMobile}，涵蓋 {speedMedianCountriesMobile} 個國家。這些測試沒有經過驗證的全球中位數，兩個數字也都不是「世界的速度」。'
			},
			{ h: '行動網路', id: 'divide-speed-mobile' },
			{
				p: '行動網路的地圖使用經由行動網路的測試：同一個應用程式、同一季、同一種統計。這類測試較少，所以測試太少的國家更多。在兩種測試都足夠的 {speedMobileOf} 個國家中，有 {speedMobileFaster} 個國家的行動網路測試平均比 Wi-Fi 或乙太網路的更快。它們是不同的人在不同地點做的不同測試，所以兩張地圖只能粗略比較連線的種類（[Ookla，行動網路圖磚](source:ookla-open-data-2026q3-mobile)）。'
			},
			{ h: '上傳與延遲', id: 'divide-speed-upload' },
			{
				p: '我們先用各國的平均上傳速度除以平均下載速度，再取各國比值的中位數。Wi-Fi 或乙太網路的結果是 {speedUploadShareFixed}，行動網路則是 {speedUploadShareMobile}。以德國的 Wi-Fi 或乙太網路測試為例，平均下載速度為 {speedFixedDEU}，平均上傳速度為 {speedUploadDEU}。'
			},
			{
				p: '延遲是在沒有傳送其他資料時，到測速伺服器的往返時間，依 Ookla 的測量方式計算；它不是連到任何網站所需的時間。延遲方面，我們取圖磚平均值依測試次數加權的中位數，因為少數非常慢的測試會拉高平均值。它的地圖有自己的顏色，等待越久越深，分界在 {speedLatencyStops} 毫秒，每級加倍。日本的測試平均為 {speedFixedJPN}，延遲 {speedLatencyJPN}；台灣的測試平均為 {speedFixedTWN}，延遲 {speedLatencyTWN}。'
			},
			{ h: '一個檔案，五個國家', id: 'divide-speed-download' },
			{
				p: '五個國家在同一刻下載同一個 {speedFile} 的檔案，各以該國經由 Wi-Fi 或乙太網路測試的平均下載速度進行。台灣是本專案的起點，另外四國是世界上其他四個區域中人口最多的國家，因此沒有任何國家是因為速度而入選：美國、巴西、奈及利亞與印度。底板上的每顆硬碟是 1 GB。'
			},
			{
				p: '時間是以位元計的檔案大小，除以每秒位元數計的速度。以 {speedRefMbps1000} 計，檔案需要 {speedRef1000}；以 {speedRefMbps1} 計，需要 {speedRef1}。五個國家如下：'
			},
			{
				table: [
					['{speedNameUSA}', '{speedRowUSA}'],
					['{speedNameBRA}', '{speedRowBRA}'],
					['{speedNameTWN}', '{speedRowTWN}'],
					['{speedNameIND}', '{speedRowIND}'],
					['{speedNameNGA}', '{speedRowNGA}']
				]
			},
			{
				p: '圖中的時間只用檔案大小和各國平均測速結果推算。透過 Wi-Fi 測得的速度已經反映當時的無線連線情況。實際下載時，個人網速、遊戲商店的伺服器負載、網路壅塞和傳輸協定所需的額外流量都可能影響結果，因此下載時間可能更長，也可能更短。'
			},
			{ h: '與 M-Lab 比較', id: 'divide-speed-mlab' },
			{
				p: '為了驗證，我們把平均值與 M-Lab（NDT）的測試比較，其資料不受權利限制。在兩者都至少有 {speedMinimum} 次測試的 {speedMlabCountries} 個國家中，兩者對各國的排序大致相同：下載的 Spearman 相關係數為 {speedMlabSpearman}，上傳為 {speedMlabUploadSpearman}（涵蓋 {speedMlabUploadCountries} 個國家）。但在中位數國家，Ookla 的數值是 M-Lab 的 {speedMlabRatio} 倍。M-Lab 給出的是單一連線測試的中位數，連到其他伺服器，由其他人執行；一項配對研究發現，兩種工具在設計與使用的伺服器上都不同。兩者無法並列，所以 M-Lab 的數字沒有出現在地球上（[M-Lab, Monthly Stats](source:mlab-monthly-stats-2026q3)、[MacMillan 等人，2023](source:macmillan-2023-ookla-ndt7)）。'
			},
			{ h: '沒有顏色的國家', id: 'divide-speed-coverage' },
			{
				p: '經由 Wi-Fi 或乙太網路的測試：{speedMeasuredFixed} 個國家測試數足夠，{speedFewFixed} 個太少，{speedNoDataFixed} 個沒有任何測試，{speedNotCoveredFixed} 個不在這次發布的範圍內。經由行動網路的測試：依序為 {speedMeasuredMobile}、{speedFewMobile}、{speedNoDataMobile} 與 {speedNotCoveredMobile} 個。這次發布不涵蓋{speedNotCovered}；它們畫成沒有資料。'
			},
			{
				p: '國家的形狀取自 Natural Earth 的 1:50m 資料，屬公有領域。索馬利蘭與索馬利亞畫在一起，北賽普勒斯與賽普勒斯畫在一起，與測試的計算方式相同。法屬圭亞那、瓜德羅普、馬丁尼克、留尼旺與馬約特屬於法國，所以它們的測試計入法國的數值。直布羅陀太小，這些形狀無法呈現。邊界是 Natural Earth 所畫的，並不表示任何主張（[Natural Earth](source:natural-earth-admin0-50m)）。'
			},
			{ h: '來源與授權', id: 'divide-speed-sources' },
			{ p: '{speedAttribution}' },
			{
				p: '我們從這些資料導出的表格，以相同的授權 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 隨網站發布，僅供非商業用途。'
			},
			{
				sources: [
					'ookla-open-data-2026q3-fixed',
					'ookla-open-data-2026q3-mobile',
					'ookla-open-data-readme',
					'mlab-monthly-stats-2026q3',
					'macmillan-2023-ookla-ndt7'
				]
			}
		]
	}
];
