/** The Internet Atlas, country profiles and comparisons in Traditional Chinese as written in Taiwan. */
import type { Catalog, InfoSection } from '../../../types';

export const ui: Catalog['ui'] = {
	'atlas.set': '各國資料',
	'atlas.set.none': '無',
	'atlas.group.people': '人口',
	'atlas.group.speed': '網路測速',
	'atlas.group.addresses': 'IP 位址',
	'atlas.layer.adoption': '網路使用率',
	'atlas.layer.coverage-3g': '3G 人口涵蓋率',
	'atlas.layer.coverage-4g': '4G 人口涵蓋率',
	'atlas.layer.fixed-download': '下載速度（Wi-Fi 或乙太網路）',
	'atlas.layer.mobile-download': '下載速度（行動網路）',
	'atlas.layer.fixed-upload': '上傳速度（Wi-Fi 或乙太網路）',
	'atlas.layer.mobile-upload': '上傳速度（行動網路）',
	'atlas.layer.fixed-latency': '延遲（Wi-Fi 或乙太網路）',
	'atlas.layer.mobile-latency': '延遲（行動網路）',
	'atlas.layer.ipv6': 'IPv6',
	'atlas.layer.ipv4': '每人平均 IPv4 位址數',
	'atlas.find': '搜尋國家',
	'atlas.legend': '各國顏色圖例',
	'atlas.from': '{value} 以上',
	'atlas.below': '低於 {value}',
	'atlas.source': '資料來源為 {source}',
	'atlas.license': '{period} · {license}',
	'atlas.notes': '資料說明',
	'atlas.prices': '國際電信聯盟（ITU）未授權轉載各國的資費資料，因此地圖上不顯示資費。',
	'atlas.year': '年份',
	'atlas.year.latest': '最新',
	'atlas.year.value': '{year} 年的數值',
	'atlas.year.latestValue': '各國最新數值',
	'atlas.percent': '{value}%',
	'atlas.adoption.title': '過去三個月內使用過網際網路的人口比例',
	'atlas.adoption.note': '只顯示已公布的數值，不補估缺漏資料。台灣採用國內調查結果。',
	'atlas.adoption.taiwan': '採用數位發展部（MODA）針對 12 歲以上國民的全國調查，統計方式與 ITU 不同',
	'atlas.coverage.3g.title': '居住地有 3G 或更高速行動網路訊號的人口比例',
	'atlas.coverage.4g.title': '居住地有 4G 或更高速行動網路訊號的人口比例',
	'atlas.coverage.note': '涵蓋範圍由電信業者回報。有訊號的地方，居民未必都有上網。',
	'atlas.ipv4.title': '登記在該國持有者名下的 IPv4 位址數，按人口平均',
	'atlas.ipv4.unit': '每人 {value} 個',
	'atlas.ipv4.few': '不顯示每人平均值',
	'atlas.ipv4.note': '依位址持有者的註冊地統計，位址可能在其他地方使用。',
	'atlas.ipv4.elsewhere': '多數位址屬於在當地註冊的公司，當地居民持有的較少，因此不顯示每人平均值。',
	'atlas.ipv4.small': '當地人口太少，每人平均值的參考意義有限，因此不顯示。',
	'atlas.source.adoption': '世界銀行（原始資料來自 ITU）、Our World in Data，台灣採用數位發展部的資料',
	'atlas.source.coverage': '世界銀行公布的 ITU 資料',
	'atlas.source.speed': 'Speedtest® by Ookla®',
	'atlas.source.ipv6': 'APNIC Labs',
	'atlas.source.ipv4': '五個區域網際網路註冊機構與聯合國人口資料',
	'atlas.list': '國家與地區',
	'atlas.search': '國家或地區名稱',
	'atlas.count': { other: '{n} 個國家與地區' },
	'atlas.nothing': '找不到這個名稱的國家或地區。',
	'atlas.closeList': '關閉清單',
	'atlas.close': '關閉國家資料',
	'atlas.metric.population': '人口',
	'atlas.metric.adoption': '網路使用率',
	'atlas.metric.fixed-download': '下載速度（Wi-Fi 或乙太網路）',
	'atlas.metric.mobile-download': '下載速度（行動網路）',
	'atlas.metric.ipv6': '能使用 IPv6 的使用者比例',
	'atlas.metric.fixed-upload': '上傳速度（Wi-Fi 或乙太網路）',
	'atlas.metric.mobile-upload': '上傳速度（行動網路）',
	'atlas.metric.fixed-latency': '延遲（Wi-Fi 或乙太網路）',
	'atlas.metric.mobile-latency': '延遲（行動網路）',
	'atlas.metric.coverage-3g': '3G 人口涵蓋率',
	'atlas.metric.coverage-4g': '4G 人口涵蓋率',
	'atlas.metric.ipv4-count': '已註冊的 IPv4 位址數',
	'atlas.metric.ipv4': '每人平均 IPv4 位址數',
	'atlas.metric.working-time': '支付一個月行動網路費所需的工時',
	'atlas.working.none': '未計算',
	'atlas.working.detail':
		'以時薪中位數和至少含 {gigabytes} GB 的方案計算。資費資料取自 {prices}，薪資資料取自 {wages} 年。',
	'atlas.loading': '載入中',
	'atlas.population.when': '{year} 年推估值',
	'atlas.quarter': '{year} 年第 {quarter} 季',
	'atlas.more': '顯示更多資料',
	'atlas.fewer': '收合資料',
	'atlas.compare': '與另一個國家比較',
	'atlas.compare.pick': '選擇要與{name}比較的國家',
	'atlas.compare.stop': '結束比較',
	'atlas.compare.both': '{a}與{b}',
	'atlas.compare.caption': '{a}與{b}的各項指標比較',
	'atlas.measure': '指標',
	'atlas.mark': '標有 * 的數值{mark}。',
	'atlas.tap': '按一下國家即可查看資料。',
	'atlas.tap.touch': '輕觸國家即可查看資料。'
};

export const cues: Catalog['narrative']['cues'] = {};
export const scenes: Catalog['narrative']['scenes'] = {};

export const info: readonly InfoSection[] = [
	{
		id: 'divide-atlas',
		title: '網際網路地圖集',
		blocks: [
			{
				p: '在「自由探索」的「各國資料」中，每次可以選一項指標，讓地球上的各個國家依數值顯示不同顏色。點選地圖上的國家，或從清單中搜尋，就能查看該國資料。再選一個國家，就能逐項比較。每個數值旁都標明年份或統計期間。缺少資料時，地球上會以斜線標示，國家資料中則顯示「沒有資料」。缺漏的數值一律留空，不當成零，也不另行推估。'
			},
			{ h: '網路使用率', id: 'divide-atlas-adoption' },
			{
				p: '網路使用率是過去三個月內使用過網際網路的人口比例，由國際電信聯盟（ITU）向各國統計機關蒐集。地圖顯示[世界銀行](source:worldbank-internet-users)公布的各國最新數值與年份。若世界銀行沒有該國的資料，就採用 [Our World in Data](source:owid-internet-share) 的資料。各國最新資料的年份可能不同。拖曳滑桿可以查看單一年度，只會顯示該年公布的數值。即使已知前後兩年的數值，缺少當年資料的國家仍會留空。'
			},
			{
				p: '上述資料表未收錄台灣。台灣的數值來自[數位發展部的數位近用調查](source:moda-digital-access-2025)，調查會詢問 12 歲以上國民在過去三個月內是否使用過網際網路。由於資料來源和調查對象都與 ITU 的統計不同，凡是顯示台灣數值的地方都會特別標註。'
			},
			{ h: '行動網路人口涵蓋率', id: 'divide-atlas-coverage' },
			{
				p: '這項指標衡量居住地有 3G 或 4G 行動網路訊號的人口比例。電信業者向 ITU 回報涵蓋範圍，地圖採用[世界銀行提供的 ITU Data Hub 資料](source:wb-ddh-itu-datahub)，各國取最新一年的數值。即使住在訊號涵蓋範圍內，上網仍需要手機、電力、操作技能，也要負擔得起行動網路費。'
			},
			{ h: '網速', id: 'divide-atlas-speed' },
			{
				p: '六張網速地圖使用與導覽相同的 [Ookla 開放資料](source:ookla-open-data-2026q3-fixed)，來自 2026 年第 3 季的 Speedtest 測速結果。上傳和下載速度取各國測試的平均值，延遲則先算出每個圖磚的平均值，再按測試次數取加權中位數。測試次數太少的國家以圓點標示。這一版資料未涵蓋古巴、北韓、伊朗、俄羅斯、白俄羅斯和敘利亞。計算方式詳見「網際網路有多快」。資料採用 CC BY-NC-SA 4.0 授權。'
			},
			{ p: '{speedAttribution}' },
			{ h: 'IP 位址', id: 'divide-atlas-addresses' },
			{
				p: 'IPv6 地圖顯示受測的使用者中能使用 IPv6 的比例。資料來自 [APNIC Labs](source:apnic-labs-ipv6-2026-11-15)，測量期間為 2026 年 10 月 17 日至 11 月 15 日。(C) APNIC Pty/Ltd.'
			},
			{
				p: 'IPv4 地圖採用五個區域網際網路註冊機構於 2026 年 12 月 16 日公布的[統計檔案](source:nro-delegated-stats-2026-12-16)，把登記在各國持有者名下的位址數，除以[聯合國推估](source:un-wpp-2024-countries)的該國 2026 年人口。位址依持有者的註冊地統計，公司可以在世界各地使用這些位址。塞席爾與模里西斯的位址大多屬於在當地註冊的公司，因此不顯示每人平均值。人口少於 100,000 人的地區也不顯示每人平均值。這些國家與地區的資料仍會列出位址總數。'
			},
			{ h: '地圖上未列出的資料', id: 'divide-atlas-prices' },
			{
				p: 'ITU 未授權轉載[資費檔案](source:itu-ipb-2025-baskets)，因此地圖不顯示各國的行動網路和固定寬頻資費，也不顯示民眾負擔這些費用的能力。只有導覽中「網際網路要花多少錢？」介紹的八個經濟體，會在各國資料中列出以時薪中位數計算、支付一個月行動網路費所需的工時。計算方式詳見該節說明。'
			},
			{
				p: '各國的輪廓取自 Natural Earth，屬於公眾領域。地圖上的界線不代表對各地管轄權的認定。'
			}
		]
	}
];
