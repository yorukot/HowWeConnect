/** Part 08, Scene 06, "The last mile", in Traditional Chinese as written in Taiwan. */
import type { Catalog, InfoSection } from '../../../types';

export const ui: Catalog['ui'] = {
	'lastmile.figure.beyond':
		'橘色代表模型推估住在訊號範圍外、沒有上網的人。深色代表有上網，灰色代表其餘沒上網的人。',
	'lastmile.figure.within':
		'橘色代表模型推估住在訊號範圍外的人。棕色代表收得到訊號卻沒上網的人，淡色代表有上網的人。'
};

export const cues: Catalog['narrative']['cues'] = {
	'lastmile.beyond': '有些人住的地方，收不到行動寬頻訊號。',
	'lastmile.beyond-count': '全球約有 {count}人住在這些地方，占總人口的 {share}，其中 {africa} 住在非洲。',
	'lastmile.within': '收得到訊號卻沒上網的人，還要多得多。',
	'lastmile.within-count': '至少有 {count}人。',

	'lastmile.phone':
		'在低所得和中所得國家，所得最低的兩成人口買一支入門款上網手機，平均要花掉月所得的 {share}。',

	'lastmile.reasons': '問起為什麼不上網，最常聽到的理由是用不到、不會用，或是負擔不起。',

	'lastmile.signal': '能上網之後，電信商又是怎麼把你的請求送到網站的？'
};

export const scenes: Catalog['narrative']['scenes'] = {
	'lastmile-gaps':
		'地球轉向非洲。橘點代表模型中住在行動寬頻範圍外的人。接著更多點變成棕色，代表住在範圍內卻沒有上網的人。',
	'lastmile-barriers': '圓點淡到背景，文字依序說明手機的費用和人們不上網的原因。',
	'lastmile-humanity':
		'代表人口的光點重新浮現。地球轉回現在的上網人口分布圖，深色代表有上網的人，灰色代表沒有上網的人。'
};

export const info: readonly InfoSection[] = [
	{
		id: 'divide-lastmile',
		title: '最後一哩',
		blocks: [
			{
				p: 'ITU 估計，{lastmileYear} 年全球仍有約 {lastmileOffline}人沒有上網（[ITU, Facts and Figures 2026](source:itu-ff2026-internet-use)）。這裡分別看兩個問題。住家附近有沒有行動寬頻訊號？有了訊號，還有哪些原因讓人無法上網？ITU 估算訊號涵蓋率與上網率時，採用的人口基數略有不同。'
			},
			{ h: '涵蓋範圍之外', id: 'divide-lastmile-coverage' },
			{
				p: '{lastmileYear} 年，全球約有 {lastmileBeyond}人住在行動寬頻訊號涵蓋範圍外，占全球人口的 {lastmileBeyondShare}，其中 {lastmileBeyondAfrica}人住在非洲（[ITU，2026 年 11 月](source:itu-aggregates-nov-2026-coverage)、[ITU, Facts and Figures 2026](source:itu-ff2026-coverage)）。依 ITU 和 GSMA 的定義，行動寬頻包含 3G 及後續世代的行動網路。若只看 4G，住在涵蓋範圍外的有 {lastmileBeyond4g}人。'
			},
			{
				p: '一個人只要住在訊號的範圍內，無論是否使用，就算有涵蓋。涵蓋是以人口計，不是以土地計。它常依天線計算，取能涵蓋最多人的業者，並不說明室內的訊號、速度、價格或可靠程度（[ITU 手冊](source:itu-handbook-2026)）。ITU 對 {lastmileYear} 年的數值是依過去的成長所做的預測；沒有個別國家的數值。'
			},
			{
				p: '橘色的點是示意，不是涵蓋地圖。對每個國家，我們依該區域內各國最新的涵蓋率，分配 ITU 對該區域的總數（[ITU Data Hub，經由世界銀行](source:wb-ddh-itu-datahub)，CC BY 4.0），再換算成點，但從不超過該國沒有上網的點數。個別國家的數字是我們模型的結果，沒有任何來源公布。這些點從該國沒有上網的點中挑選，周圍人口最少的優先，因為 ITU 本身假設城市與城鎮都有涵蓋。{lastmileNear} 內有超過 {lastmileLarge}人的點，從不會被選中。總共有 {lastmilePointsBeyond}人被畫在涵蓋範圍之外。一個點並不說明沒有訊號的人住在哪裡。'
			},
			{
				p: 'ITU 假設所有都市和城鎮都有訊號，再從全體有訊號的人口中扣掉都市和城鎮的人口，估算出鄉村有 {lastmileCoveredRural} 的人口住在行動寬頻涵蓋範圍內。依照這個算法，收不到訊號的人自然集中在鄉村，這是計算前提，並未經過實測。'
			},
			{ h: '涵蓋範圍之內', id: 'divide-lastmile-usage' },
			{
				p: '我們將 ITU 對 {lastmileYear} 年的兩項比例換算到同一個人口基數，再從未上網人數扣除住在行動寬頻涵蓋範圍外的人數。即使假設範圍外的人全都沒上網，仍至少有 {lastmileWithin}人住在收得到訊號的地方卻沒有上網。換句話說，每 10 名沒上網的人中，就有超過 {lastmileWithinTenths} 人住在涵蓋範圍內。'
			},
			{
				p: '住在涵蓋範圍外的 {lastmileBeyond}人中，有些人可能透過衛星或固定網路上網，也有人到其他地方上網。因此，{lastmileWithin}人只是下限，不能把兩個人數直接相加當成未上網總人數。'
			},
			{
				p: 'GSMA 測量的是另一件事：誰用自己的裝置行動上網。依它的統計，{lastmileGsmaYear} 年底，有 {lastmileGsma}人，占世界的 {lastmileGsmaShare}，住在行動寬頻涵蓋範圍內，卻沒有行動上網（[GSMA](source:gsma-somic-2026)、[發布的報導](source:gsma-somic-2026-developingtelecoms)）。這包括以其他方式上網的人，例如用共用的手機、電腦或經由 Wi-Fi。所以它比 ITU 的沒有上網人數還大。這兩個數字測量的是不同的事：兩者既不能相加，也不能相減。'
			},
			{ h: '人們為什麼沒有上網', id: 'divide-lastmile-barriers' },
			{
				p: '目前沒有一份全球統計能把所有未上網人口按原因分類。下列資料的年份、調查對象和問題各有不同，而且一個人可能同時面臨多種障礙。調查也涵蓋部分已經上網的人，因此無法把各項數字相加。'
			},
			{
				list: [
					'數據的價格。在低所得經濟體，最大業者每月 {lastmileAmount} 行動數據的最便宜方案，價格中位數為平均月所得的 {lastmilePrice}（[ITU, Facts and Figures 2026](source:itu-ff2026-affordability)）。平均所得（每人國民所得毛額）不是窮人的所得。',
					'手機價格。GSMA 估計，{lastmileGsmaYear} 年底，在低所得和中所得國家，對所得最低的五分之一人口而言，入門款上網手機的價格平均占月所得的 {lastmilePhone}。這是以入門款手機價格估算的比率，個人實際支出可能不同（[GSMA 發布的報導](source:gsma-somic-2026-developingtelecoms)、[另一則報導](source:gsma-somic-2026-techtrends)）。',
					'電力。{lastmilePowerYear} 年，有 {lastmilePower}人家中沒有電（[SEforALL](source:tracking-sdg7-2026-seforall)、[世界銀行](source:worldbank-pr-sdg7-2026)）。沒有電的人可能在別處為手機充電；這不是沒有上網的人數。',
					'人們提出的原因。在家戶調查中，不使用網際網路的人最一致提出的是：沒有需要、缺乏技能，以及服務費用太高（[ITU, Global Connectivity Report 2025](source:itu-gcr-2025-ch2)）。沒有全球的百分比。「沒有需要」可能反映所提供的內容、不知道有這項服務，或技能問題；它不代表人們不想要網際網路。',
					'技能。沒有全球的數位技能衡量指標。{lastmileLiteracyYear} 年，至少有 {lastmileLiteracy}名青年與成人不會讀寫（[UNESCO](source:unesco-literacy-2024)）。這是識字能力，不是數位技能。',
					'無障礙。{lastmileAccess}人，占世界的 {lastmileAccessShare}，有顯著的身心障礙（[WHO](source:who-disability-2026)）。'
				]
			},
			{
				p: '住在訊號涵蓋範圍內卻沒上網的人，至少是住在範圍外的人數的 {lastmileRatio} 倍。除了擴大訊號覆蓋範圍，還得了解人們為什麼無法上網。'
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
