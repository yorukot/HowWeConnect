/** Part 08, Scene 06, "The last mile", in Traditional Chinese as written in Taiwan. */
import type { Catalog, InfoSection } from '../../../types';

export const ui: Catalog['ui'] = {
	'lastmile.figure.beyond':
		'橘色：沒有上網，且在行動寬頻涵蓋範圍之外，依我們的模型分配。深色：上網。灰色：沒有上網。',
	'lastmile.figure.within':
		'橘色：在行動寬頻涵蓋範圍之外，依我們的模型。棕色：在涵蓋範圍內卻沒有上網。淡色：上網。'
};

export const cues: Catalog['narrative']['cues'] = {
	'lastmile.cables': '我們有海底的纜線。',
	'lastmile.satellites': '太空中的衛星。',
	'lastmile.networks': '還有把它們連在一起的網路。',
	'lastmile.question': '那麼，為什麼仍有約 {count}人沒有上網？',
	'lastmile.beyond': '有些人住在行動寬頻網路的涵蓋範圍之外：',
	'lastmile.beyond-count': '約 {count}人，占世界的 {share}，其中 {africa} 在非洲。',
	'lastmile.within': '更多人住在網路的涵蓋範圍內，卻沒有使用：',
	'lastmile.within-count': '至少 {count}人。',
	'lastmile.price': '在低所得國家，每月 {amount} 的行動數據，通常要花掉平均所得的 {share}。',
	'lastmile.phone': '對中低所得國家最貧窮的五分之一人口而言，最便宜的上網手機要花掉一個月所得的 {share}。',
	'lastmile.power': '{count}人家中沒有電。',
	'lastmile.reasons': '問到為什麼不上網時，人們最常提出三個原因：不需要、技能不足、費用。',
	'lastmile.access': '{count}人有顯著的身心障礙。',
	'lastmile.signal': '要連上網，需要的不只是訊號。'
};

export const scenes: Catalog['narrative']['scenes'] = {
	lastmile:
		'現在的地球周圍，海底電纜重新出現，接著是衛星，然後是城市之間的網路。人們仍是一個個點，上網的人是深色，沒有上網的人是灰色。',
	'lastmile-gaps':
		'海纜與衛星淡去。地球轉向非洲。一部分灰色的點變成橘色：住在行動寬頻網路涵蓋範圍之外的人，選自遠離大城鎮的地方。接著其他灰色的點變成深棕色，上網的人的點則變淡：這些是住在網路涵蓋範圍內卻沒有上網的人。他們多得多。',
	'lastmile-barriers':
		'橘色與棕色淡去，所有的點都退到背景。地球靜止不動，同時一則則簡短的事實依序出現：行動數據的價格、手機的價格、家中的電力、人們提出的原因，以及身心障礙。這些都沒有畫成沒有上網人口的一部分。',
	'lastmile-humanity': '這些點再次回到前景，地球轉回現在的人們，上網的人是深色，沒有上網的人是灰色。'
};

export const info: readonly InfoSection[] = [
	{
		id: 'divide-lastmile',
		title: '最後一哩',
		blocks: [
			{
				p: '海纜、衛星與網路幾乎到達每個人。但在 {lastmileYear} 年，仍有約 {lastmileOffline}人沒有上網（[ITU, Facts and Figures 2026](source:itu-ff2026-internet-use)）。這個場景把住在網路涵蓋範圍之外的人，與住在範圍之內的人分開，並列出一些經過測量的原因。除非註明其他來源，所有人數都是 ITU 的數字，採用同一年份與同一人口。'
			},
			{ h: '纜線、衛星、網路', id: 'divide-lastmile-networks' },
			{
				p: '海纜是海面之下那一部分的海纜，衛星是太空那一部分的衛星，城市之間的線則是第一部分的。這裡只是再次呈現，並沒有重新測量。'
			},
			{ h: '涵蓋範圍之外', id: 'divide-lastmile-coverage' },
			{
				p: '{lastmileYear} 年，有 {lastmileBeyond}人，占世界的 {lastmileBeyondShare}，住在行動寬頻訊號的涵蓋範圍之外；其中 {lastmileBeyondAfrica}人住在非洲（[ITU，2026 年 11 月](source:itu-aggregates-nov-2026-coverage)、[ITU, Facts and Figures 2026](source:itu-ff2026-coverage)）。行動寬頻是指 3G 或更好，與 ITU 和 GSMA 的用法相同。住在 4G 涵蓋範圍之外的有 {lastmileBeyond4g}人。'
			},
			{
				p: '一個人只要住在訊號的範圍內，無論是否使用，就算有涵蓋。涵蓋是以人口計，不是以土地計。它常依天線計算，取能涵蓋最多人的業者，並不說明室內的訊號、速度、價格或可靠程度（[ITU 手冊](source:itu-handbook-2026)）。ITU 對 {lastmileYear} 年的數值是依過去的成長所做的預測；沒有個別國家的數值。'
			},
			{
				p: '橘色的點是示意，不是涵蓋地圖。對每個國家，我們依該區域內各國最新的涵蓋率，分配 ITU 對該區域的總數（[ITU Data Hub，經由世界銀行](source:wb-ddh-itu-datahub)，CC BY 4.0），再換算成點，但從不超過該國沒有上網的點數。這個模型中個別國家的數字是我們的，沒有任何地方公布。這些點從該國沒有上網的點中挑選，周圍人口最少的優先，因為 ITU 本身假設城市與城鎮都有涵蓋。{lastmileNear} 內有超過 {lastmileLarge}人的點，從不會被選中。總共有 {lastmilePointsBeyond}人被畫在涵蓋範圍之外。一個點並不說明沒有訊號的人住在哪裡。'
			},
			{
				p: '大多數沒有訊號的人住在鄉間，這很可能是真的，但它是 ITU 方法中的假設，不是測量：ITU 計算鄉村涵蓋率的方式，是從所有有涵蓋的人中，減去被算作有涵蓋的城市與城鎮人口。它得出鄉村人口有 {lastmileCoveredRural} 在行動寬頻涵蓋範圍內。'
			},
			{ h: '涵蓋範圍之內', id: 'divide-lastmile-usage' },
			{
				p: '至少有 {lastmileWithin}名沒有上網的人住在行動寬頻涵蓋範圍內：沒有上網的人中，每 10 人就有超過 {lastmileWithinTenths} 人。我們以沒有上網人口的比例，減去涵蓋範圍外人口的比例（兩者都是 ITU 對 {lastmileYear} 年的數字），再乘以 ITU 的人口數。這是下限：它假設涵蓋範圍外沒有人上網。其實有些人會透過衛星、固定線路，或到鎮上去上網，所以真實的數字更大。'
			},
			{
				p: '{lastmileBeyond}與 {lastmileWithin}加起來並不等於沒有上網的人數，這裡的其他數字也都不是其中的一部分。'
			},
			{
				p: 'GSMA 測量的是另一件事：誰在自己的裝置上使用行動網路。依它的統計，{lastmileGsmaYear} 年底，有 {lastmileGsma}人，占世界的 {lastmileGsmaShare}，住在行動寬頻涵蓋範圍內，卻沒有使用行動網路（[GSMA](source:gsma-somic-2026)、[發布的報導](source:gsma-somic-2026-developingtelecoms)）。這包括以其他方式上網的人，例如用共用的手機、電腦或經由 Wi-Fi。所以它比 ITU 的沒有上網人數多，兩者不可相加，也不可彼此對照。'
			},
			{ h: '人們為什麼沒有上網', id: 'divide-lastmile-barriers' },
			{
				p: '沒有任何來源提供全球統一的、人們沒有上網原因的分析。以下事實測量的是不同的事，年份也不同。它們的群體以無人知道的方式重疊，其中許多人有上網，它們也都不是沒有上網人口的一部分。並非每個沒有上網的人都面對相同的障礙。'
			},
			{
				list: [
					'數據的價格。在低所得經濟體，最大業者每月 {lastmileAmount} 行動數據的最便宜方案，價格中位數為平均月所得的 {lastmilePrice}（[ITU, Facts and Figures 2026](source:itu-ff2026-affordability)）。平均所得（每人國民所得毛額）不是窮人的所得。',
					'裝置。{lastmileGsmaYear} 年底，在中低所得國家，一支能上網的入門手機，要花掉最貧窮五分之一人口月所得的 {lastmilePhone}。這是 GSMA 對最便宜手機的計算，不是人們實際支付的金額（[GSMA 發布的報導](source:gsma-somic-2026-developingtelecoms)、[另一則](source:gsma-somic-2026-techtrends)）。',
					'電力。{lastmilePowerYear} 年，有 {lastmilePower}人家中沒有電（[SEforALL](source:tracking-sdg7-2026-seforall)、[世界銀行](source:worldbank-pr-sdg7-2026)）。沒有電的人可能在別處為手機充電；這不是沒有上網的人數。',
					'人們提出的原因。在家戶調查中，不使用網際網路的人最一致提出的是：沒有需要、缺乏技能，以及服務費用太高（[ITU, Global Connectivity Report 2025](source:itu-gcr-2025-ch2)）。沒有全球的百分比。「沒有需要」可能反映所提供的內容、不知道有這項服務，或技能問題；它不代表人們不想要網際網路。',
					'技能。沒有全球的數位技能衡量指標。{lastmileLiteracyYear} 年，至少有 {lastmileLiteracy}名青年與成人不會讀寫（[UNESCO](source:unesco-literacy-2024)）。這是識字能力，不是數位技能。',
					'無障礙。{lastmileAccess}人，占世界的 {lastmileAccessShare}，有顯著的身心障礙（[WHO](source:who-disability-2026)）。'
				]
			},
			{
				p: '涵蓋落差是比較小的那一個：住在網路涵蓋範圍內卻沒有上網的人，至少是範圍外的 {lastmileRatio} 倍。光有訊號，不會讓任何人上網。'
			},
			{
				sources: [
					'itu-aggregates-nov-2026-coverage',
					'itu-ff2026-coverage',
					'wb-ddh-itu-datahub',
					'gsma-somic-2026',
					'gsma-somic-2026-developingtelecoms',
					'gsma-somic-2026-techtrends',
					'tracking-sdg7-2026-seforall',
					'worldbank-pr-sdg7-2026',
					'itu-gcr-2025-ch2',
					'unesco-literacy-2024',
					'who-disability-2026'
				]
			}
		]
	}
];
