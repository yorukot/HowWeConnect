/** Part 08, Scene 03, "How much does the Internet cost?", in Traditional Chinese as written in Taiwan. */
import type { Catalog, InfoSection } from '../../../types';

export const ui: Catalog['ui'] = {
	// Pieces of the names below. {gb} is an amount such as "10 GB", {days} such as "30 天".
	'cost.amount': '{gb} · {days}',
	'cost.daily': '每天 {gb} · {days}',
	'cost.once': '+ 一次性 {gb}',
	'cost.nothing': '{budget}：買不到',
	'cost.next': '{price}：{gb}',
	'cost.monthly': '每月 {price} · {speed}',
	'cost.tier': '{from} 至 {to}',
	'cost.tier-up': '{from} 或以上',
	'cost.share': '{share} · {blocks}',
	'cost.blocks': { other: '{count} 個方塊' },
	// Chinese needs no article before a country.
	'cost.the': '{place}',
	'cost.hours-minutes': '{hours} {minutes}',
	// Rows of the tables in the notes.
	'cost.offer': '{gb}，效期 {days}，{price}（{usd}）。',
	'cost.offer-daily': '每天 {gb}，效期 {days}，另有一次性 {once}，{price}（{usd}）。',
	'cost.offer-next': '下一級：{offer}',
	'cost.fixed-free': '每月 {price}，{speed}，免安裝費。',
	'cost.fixed-install': '每月 {price}，{speed}；安裝費為月費的 {install}。',
	'cost.work-row': '{gb} 售價 {price}，時薪 {wage}（{year} 年）：{time}。',

	// The names in the pictures. The first line names a place; the lines below are filled in.
	'divide.cost-ten-twn': '台灣 · 中華電信\n{costTenTWN}',
	'divide.cost-ten-jpn': '日本 · Docomo\n{costTenJPN}',
	'divide.cost-ten-sgp': '新加坡 · Singtel\n{costTenSGP}',
	'divide.cost-ten-ind': '印度 · Jio\n{costTenIND}',
	'divide.cost-ten-tha': '泰國 · True\n{costTenTHA}',
	'divide.cost-ten-zaf': '南非 · Vodacom\n{costTenZAF}',
	'divide.cost-ten-deu': '德國 · O2\n{costTenDEU}',
	'divide.cost-ten-mex': '墨西哥 · Movistar\n{costTenMEX}',
	'divide.cost-ten-bra': '巴西 · Claro\n{costTenBRA}',
	'divide.cost-ten-usa': '美國 · Verizon\n{costTenUSA}',
	'divide.cost-home-ind': '印度\n{costHomeIND}',
	'divide.cost-home-zaf': '南非\n{costHomeZAF}',
	'divide.cost-home-mex': '墨西哥\n{costHomeMEX}',
	'divide.cost-home-twn': '台灣\n{costHomeTWN}',
	'divide.cost-home-deu': '德國\n{costHomeDEU}',
	'divide.cost-group-high': '高所得\n{costGroupHigh}',
	'divide.cost-group-upperMiddle': '中高所得\n{costGroupUpperMiddle}',
	'divide.cost-group-lowerMiddle': '中低所得\n{costGroupLowerMiddle}',
	'divide.cost-group-low': '低所得\n{costGroupLow}',
	'divide.cost-target': '目標：所得的 {costTarget}',
	'divide.cost-work-gbr': '英國\n{costWorkGBR}',
	'divide.cost-work-idn': '印尼\n{costWorkIDN}',
	'divide.cost-work-usa': '美國\n{costWorkUSA}',
	'divide.cost-work-bra': '巴西\n{costWorkBRA}',
	'divide.cost-work-ind': '印度\n{costWorkIND}',
	'divide.cost-work-pak': '巴基斯坦\n{costWorkPAK}',
	'divide.cost-work-mli': '馬利\n{costWorkMLI}',
	'divide.cost-work-bfa': '布吉納法索\n{costWorkBFA}'
};

export const cues: Catalog['narrative']['cues'] = {
	// The question stands above the amount, which is shown large below it.
	'cost.question': '用大約這筆錢，能買到多少行動數據？',
	'cost.budget': '[[{budget}]]',
	'cost.cube': '每個方塊是這筆錢能買到、效期至少 {days} 的 1 GB。',
	'cost.empty': '空的方框：沒有這麼便宜的方案。',
	'cost.cents': '有時，幾分錢就決定你能不能買到一個月的數據。',
	'cost.same': '同樣的錢，能買到的網際網路差異極大。',
	'cost.home': '家中的連線，每個月都要付費。',
	'cost.home-range': '{tier} 的方案：從{lowPlace}的 {low}，到{highPlace}的 {high}。',
	'cost.worth': '但 {budget} 在各地的價值並不相同。',
	'cost.income': '以一個月的平均所得為例。',
	'cost.units': '[[{units}]] 個相同的方塊',
	'cost.basket': '每月至少 {gb} 的最便宜行動方案，要花掉其中這麼多個：',
	'cost.twenty': '同樣的基本方案，在低所得經濟體占所得的比例，約是高所得經濟體的 {ratio} 倍。',
	'cost.work': '一個月的行動數據，要工作多久才付得起？',
	'cost.employee': '在{shortPlace}，一般受僱者需要 {short}；在{longPlace}，需要 {long}。',
	'cost.close': '網路可以到達一個地方，當地的人卻仍然負擔不起。'
};

export const scenes: Catalog['narrative']['scenes'] = {
	'cost-ten':
		'地球從亞洲經太平洋轉到美洲，再經歐洲與非洲轉回來。在十個國家，凡是約十美元能向一家業者買到至少四週行動數據的地方，就升起 1 GB 的藍色方塊：印度是一大片小堆，三個月方案的每一天各一堆，旁邊另有一堆代表一次性的數據；巴西、泰國、南非與台灣是小堆；德國只有一個方塊。日本、新加坡、墨西哥與美國仍是空的方框。每個地方的名稱說明這筆錢在當地能買到什麼，以及高於這個金額的最便宜方案要多少錢。',
	'cost-home':
		'方塊沉下去。地球上的名稱標出印度、南非、台灣與德國速度相近的家用連線月費；最貴的是最便宜的好幾倍。',
	'cost-income':
		'視角降到一片地面，一個月的平均所得在那裡排成一千個相同的金屬方塊，每排二十個。橘色方塊升起，代表四組國家中基本行動方案的價格，從高所得經濟體的幾個，到低所得經濟體的四排。第一排之後的一條線，標示所得占比的目標。',
	'cost-work':
		'方塊沉下，八捲分鐘刻度並排盤繞升起，每一圈代表支付一個月行動數據所需的一小時工作：英國不到一圈，馬利與布吉納法索則有許多圈。接著視角升回地球。'
};

export const info: readonly InfoSection[] = [
	{
		id: 'divide-cost',
		title: '網際網路要花多少錢？',
		blocks: [
			{
				p: '這個場景就價格提出三個不同的問題。約 {costBudget} 在十個國家能向一家業者買到什麼？基本行動方案在四組國家中占平均所得多少？在八個經濟體中，一般受僱者要工作多久才付得起？這些都不是「網際網路」的價格。'
			},
			{ h: '同樣的錢能買到什麼', id: 'divide-cost-ten' },
			{
				p: '我們在 {costChecked} 查閱每個國家一家業者的資費頁面，從它的標準方案中，選出在預算內能得到最多數據的購買方式。它必須至少維持 {costMinDays}，也就是 ITU 價格籃的四週（[ITU](source:itu-ipb-manual-2025)）。任何持有該業者預付卡的成年人都必須能購買：不計促銷、特定年齡層的方案，以及給攜碼轉入者的優惠。只限夜間的數據、只限單一應用程式（如 YouTube）的數據，以及贈送的數據都不計入。若可同時使用多個方案，就依預算所及重複計算；若頁面沒有說明，就只計一次。這是我們的規則，不是標準。'
			},
			{
				table: [
					['台灣，中華電信', '{costTableTWN}'],
					['日本，NTT Docomo（ahamo）', '{costTableJPN}'],
					['新加坡，Singtel（hi!）', '{costTableSGP}'],
					['印度，Jio', '{costTableIND}'],
					['泰國，True', '{costTableTHA}'],
					['南非，Vodacom', '{costTableZAF}'],
					['德國，O2', '{costTableDEU}'],
					['墨西哥，Movistar', '{costTableMEX}'],
					['巴西，Claro', '{costTableBRA}'],
					['美國，Verizon Prepaid', '{costTableUSA}']
				]
			},
			{
				p: '公布的方案：[中華電信](source:twn-cht-prepaid-recharge-2026-12-17)、[ahamo](source:jpn-ahamo-plan-2026-12-17)、[hi! by Singtel](source:sgp-singtel-hi-2026-12-17)、[Jio](source:ind-jio-prepaid-list-2026-12-17)、[True](source:tha-true-package-2026-12-17)、[Vodacom](source:zaf-vodacom-prepaid-data-2026-12-17)、[O2](source:deu-o2-prepaid-pricelist-2026-07)、[Movistar](source:mex-movistar-recarga-2026-12-17)、[Claro](source:bra-claro-prezao-2026-12-17)、[Verizon](source:usa-verizon-prepaid-plans-2026-12-17)。'
			},
			{
				p: '其他貨幣的價格，以 {costRateDate} 紐約中午買入匯率換算（[聯準會，H.10](source:fed-h10-2026-12-14)）。有些方案與預算只差幾個百分點，所以美元稍有變動就會改變結果：墨西哥的四週方案只比預算高幾分錢。因此畫面上說「大約」。'
			},
			{
				list: [
					'每個國家一家業者，一天的資料。其他業者及其旗下其他品牌，可能用更少的錢賣更多數據。在可能的情況下，我們選擇用戶數最多的業者。在墨西哥與巴西，最大的業者不讓我們的程式讀取其頁面，所以採用 Movistar 與 Claro 的方案，它們並非最大的業者。它們不代表各自的國家。',
					'美國：Verizon Prepaid 的價格不含稅與費用，所以實際價格更高。我們沒有查閱 Verizon 較便宜的品牌，所以這個畫面並不說明所有美國業者的情況。',
					'日本：我們找不到 Docomo 向消費者銷售的預付數據方案；次一級是它的線上方案 ahamo，為月租合約。',
					'墨西哥：{costShortMEX} 它的效期為 {costShortDaysMEX}，不到四週，所以不計入。',
					'印度：這個方案在 {costDaysIND} 內每天提供一定的數據量，另有一次性的數據。它畫成每天一堆方塊，加上旁邊的一堆，從不畫成一整塊：某天沒用完的數據隔天就消失，任何四週都不會包含全部的數據量。',
					'巴西：同一頁面上的問答，把 YouTube 的數據算在總量之內，這樣一般用途可用的就更少。我們依照方案本身的說明。',
					'泰國：這個便宜的方案附有一家連鎖餐廳的折扣碼。許多泰國方案把速度限制在幾 Mbps。',
					'效期各不相同：印度的方案為 {costDaysIND}，台灣為 {costDaysTWN}，其他約為四週。1 GB 也無法說明速度。',
					'頁面註明含稅的，就是含稅（日本、新加坡、泰國、南非、德國）；台灣、印度、墨西哥與巴西的頁面沒有說明。',
					'這些是公布的方案，不是人們實際使用的，也不是一般帳單上支付的金額。方案經常變動。'
				]
			},
			{
				p: '每個方塊是 1 GB，一堆方塊的數量與 GB 數相同，所以與數據量成正比的是體積，而不是邊長。方塊畫得比真實地點大得多：一堆方塊立在首都上，可能蓋住鄰國。{costWorldMedianYear} 年，在 {costPriced} 個有美元價格的經濟體中，ITU 基本行動方案的中位數價格為 {costWorldMedian}：{costBelow} 個低於它，{costAtMedian} 個恰好等於它，{costAbove} 個高於它（[ITU](source:itu-ipb-2008-2025)、[ITU](source:itu-ipb-2025-baskets)）。'
			},
			{ h: '家中的連線', id: 'divide-cost-home' },
			{
				p: '家用連線的價格取自 ITU 2025 年的固定寬頻價格籃：最大業者每月至少 5 GB 的最便宜方案，含稅，以美元計（[ITU](source:itu-ipb-2025-baskets)）。一個國家最便宜方案的速度，可能是另一國的一千倍，所以這個畫面只在同一個廣告速度級距內比較方案。廣告速度不是實測速度。'
			},
			{ p: '{costTierLow}、不限量的方案：' },
			{
				table: [
					['印度', '{costHomeTableIND}'],
					['南非', '{costHomeTableZAF}'],
					['墨西哥', '{costHomeTableMEX}'],
					['台灣', '{costHomeTableTWN}'],
					['德國', '{costHomeTableDEU}']
				]
			},
			{ p: '{costTierHigh}、不限量的方案：' },
			{
				table: [
					['泰國', '{costHomeTableTHA}'],
					['日本', '{costHomeTableJPN}'],
					['美國', '{costHomeTableUSA}'],
					['新加坡', '{costHomeTableSGP}']
				]
			},
			{
				p: '巴西的方案（{costHomeTableBRA}）在 5 GB 後降速，所以不屬於任何一組。安裝費不含在月費中；表格以月費的比例列出。合約期長不明。'
			},
			{ h: '一個月的所得', id: 'divide-cost-income' },
			{
				p: '這 {costUnits} 個方塊代表一個月的平均所得：每人國民所得毛額除以十二。它是一個國家的總所得除以所有人，包括兒童。它不是工資，也不是家庭預算。每個方塊是其中的 {costUnit}。'
			},
			{
				p: '價格採用 ITU 的純數據行動價格籃：{costIncomeYear} 年各經濟體最大業者每月至少 {costBasketGb} 的最便宜公布方案。ITU 針對世界銀行的每個所得組別給出中位數，涵蓋 {costEconomies} 個經濟體。一組的中位數是其中各國的中間值，不是平均值，也不是任何一個國家（[ITU, Facts and Figures {costIncomeYear}](source:itu-ff2026-affordability)）。'
			},
			{
				table: [
					['高所得經濟體', '{costIncomeHigh}'],
					['中高所得經濟體', '{costIncomeUpperMiddle}'],
					['中低所得經濟體', '{costIncomeLowerMiddle}'],
					['低所得經濟體', '{costIncomeLow}'],
					['全世界', '{costWorld}']
				]
			},
			{
				p: 'ITU 把中位數四捨五入到小數點後一位。低所得組的中位數是高所得組的 {costRatio} 倍，但在四捨五入之前，可能介於 {costRatioMin} 到 {costRatioMax} 倍之間，所以畫面上說「約」。價格籃中的方案在數據量、速度與涵蓋範圍上各不相同：同樣的基本方案，不代表同樣的網際網路。'
			},
			{
				p: '這條線是目標，不是測量：入門寬頻的價格低於每月所得的 {costTarget}，即 {costTargetUnits}（[寬頻委員會](source:broadband-commission-target-2)）。{costIncomeYear} 年，行動數據方面，{costOf} 個經濟體中有 {costMeets} 個達到目標；家用連線方面，{costOfFixed} 個中有 {costMeetsFixed} 個，而其中位數還要更高：'
			},
			{
				table: [
					['高所得經濟體', '{costFixedHigh}'],
					['中高所得經濟體', '{costFixedUpperMiddle}'],
					['中低所得經濟體', '{costFixedLowerMiddle}'],
					['低所得經濟體', '{costFixedLow}']
				]
			},
			{ h: '工作時間', id: 'divide-cost-work' },
			{
				p: '時間是 ITU 2025 年純數據行動價格籃以當地貨幣計的月費，除以同一貨幣下受僱者每小時總收入的中位數（[ITU](source:itu-ipb-2025-baskets)、[ILOSTAT](source:ilostat-ear-ehrm-2026-12)）。不需要匯率。價格含稅；八個經濟體的收入都是扣除所得稅前的數字，並取有資料的最近一年。時間四捨五入到五分鐘，超過十小時則四捨五入到整小時。'
			},
			{
				table: [
					['英國', '{costWorkTableGBR}'],
					['印尼', '{costWorkTableIDN}'],
					['美國', '{costWorkTableUSA}'],
					['巴西', '{costWorkTableBRA}'],
					['印度', '{costWorkTableIND}'],
					['巴基斯坦', '{costWorkTablePAK}'],
					['馬利', '{costWorkTableMLI}'],
					['布吉納法索', '{costWorkTableBFA}']
				]
			},
			{
				p: '這些經濟體是在資料通過我們檢查的經濟體中，世界銀行各所得組別人口最多的兩個：有全國的近期收入資料，且與價格使用同一貨幣（[世界銀行](source:worldbank-income-fy2027)、[世界銀行](source:worldbank-gni-atlas-2025)、[世界銀行](source:worldbank-population)）。台灣沒有可比較的收入資料，所以不在其中。'
			},
			{
				p: '一般受僱者是指位居中位數的受僱者，一半人收入比他少，一半比他多。受僱者只是工作者的一部分：在馬利占 {costEmployeesMLI}，在布吉納法索占 {costEmployeesBFA}，在英國則占 {costEmployeesGBR}（[ILOSTAT](source:ilostat-emp-ste-2026-12)）。農民、商販與家庭工作者不在中位數之內。收入是調查估計值：在馬利與布吉納法索，採用早一年或晚一年的薪資資料，時間就會相差數小時。若用會被高收入者拉高的平均工資，時間會更短（[ILOSTAT](source:ilostat-ear-ehra-2026-12)）。工時是各國受僱者申報的數字（[ILOSTAT](source:ilostat-how-xees-2026-12)、[ILOSTAT](source:ilostat-ear-emtm-2026-12)）。'
			},
			{ h: '來源與權利' },
			{
				p: 'ITU 的數值取自 ICT Price Baskets 2025 年 12 月版，以及 Facts and Figures 2026，ITU 以 CC BY-NC-SA 3.0 IGO 授權發布；我們在這個非商業網站上註明出處呈現它們，並不轉載檔案。方案是從業者頁面讀取的事實，皆附連結註明。ILOSTAT 與世界銀行以 CC BY 4.0 發布。聯準會的匯率屬於公有領域。'
			},
			{
				sources: [
					'itu-ipb-manual-2025',
					'itu-ipb-2008-2025',
					'itu-ipb-2025-baskets',
					'itu-ff2026-affordability',
					'broadband-commission-target-2',
					'fed-h10-2026-12-14',
					'twn-cht-prepaid-recharge-2026-12-17',
					'jpn-ahamo-plan-2026-12-17',
					'sgp-singtel-hi-2026-12-17',
					'ind-jio-prepaid-list-2026-12-17',
					'tha-true-package-2026-12-17',
					'zaf-vodacom-prepaid-data-2026-12-17',
					'deu-o2-prepaid-pricelist-2026-07',
					'mex-movistar-recarga-2026-12-17',
					'bra-claro-prezao-2026-12-17',
					'usa-verizon-prepaid-plans-2026-12-17',
					'ilostat-ear-ehrm-2026-12',
					'ilostat-ear-ehra-2026-12',
					'ilostat-ear-emtm-2026-12',
					'ilostat-how-xees-2026-12',
					'ilostat-emp-ste-2026-12',
					'worldbank-income-fy2027',
					'worldbank-gni-atlas-2025'
				]
			}
		]
	}
];
