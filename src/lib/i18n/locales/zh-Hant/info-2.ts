import type { InfoSection } from '../../types';

/** Notes panel, second part: who is using the Internet. */
export const info2: readonly InfoSection[] = [
	{
		id: 'users',
		title: '誰在使用網際網路？',
		blocks: [
			{
				p: '這個部分依序呈現七個總數。每個總數分成 100 個單位；機器占比很小時，則分成 1,000 個。一個單位代表：'
			},
			{
				table: [
					['一個人', '全世界人口的 1%'],
					['一顆硬碟，「全球」', '全球行動連線的 1%'],
					['一顆硬碟，「比利時，SIM 卡」', '比利時 SIM 卡的 1%'],
					['一個方塊，「比利時，數據」', '比利時行動數據的 0.1%'],
					['一顆硬碟，「網頁」', '向 Cloudflare 請求的網頁的 1%'],
					['一顆硬碟，「所有檔案」', '向 Cloudflare 發出的所有請求的 1%'],
					['一顆硬碟，「AI 爬蟲」', 'AI 爬蟲請求的 1%']
				]
			},
			{
				p: '在兩個總數之間，單位會合攏成一塊素面的板子，因為這些總數彼此無關。一個人可能有兩張 SIM 卡，也可能一張都沒有。一條連線可能傳送很多資料，也可能什麼都不傳。一個請求可能只取回幾個位元組，也可能是一部電影。'
			},
			{ h: '估計、模型與測量' },
			{
				list: [
					'估計：上網人數（ITU）與全球行動連線數（Ericsson）。它們結合已申報的數字，以及針對無人申報部分的推算。',
					'測量：比利時的 SIM 卡與行動數據（由主管機關向業者蒐集），以及 Cloudflare 計算的請求。一個請求來自人還是機器，並不是觀察得來的，而是由規則與模型判定。',
					'模型：所有連網物品的數量。我們只在這些附註中提到它。'
				]
			},
			{ h: '兩種機器' },
			{
				p: '行動網路上的機器，是擁有自己連線的物品，例如汽車、儀表與攝影機。Ericsson 沒有列出它計算了哪些。網站流量中的機器，則是機器人：向網站請求網頁的程式。不同機構以不同方式計算它們。機器人不需要 SIM 卡，電錶也不會看新聞。這兩種占比既不能相加，也不能比較。'
			},
			{ h: '為什麼這些都不適用於全部網際網路流量' },
			{
				p: '第一部分的 {annual} 是資料量。人、連線與請求的占比，都不是資料量的占比。比利時的資料占比是資料量的占比，但只涵蓋一個國家的行動網路。'
			},
			{
				p: '許多機器人可能根本不在這 {annual} 之中。ITU 在用戶的連線上計算資料。一個在資料中心裡、讀取另一個資料中心網站的機器人，並不會經過這樣的連線。這是我們依定義得出的結論。我們找不到已公布的數字，說明全世界的資料有多少是由機器傳輸的。'
			},
			{ h: '人', id: 'users-people' },
			{
				p: 'ITU 估計，{year} 年有 {usersPeopleOnlineCount}人使用網際網路，占全體人口的 {usersPeopleOnlineOnline}。約 {usersPeopleOfflineCount}人沒有使用（[ITU, Facts and Figures 2026](source:itu-ff2026-internet-use)、[ITU 資料](source:itu-aggregates-nov-2026-people)）。'
			},
			{
				p: '「上網」指的是在過去三個月內，於任何地點、用任何裝置至少使用過一次網際網路。它不說明使用的頻率、速度或價格（[ITU 手冊](source:itu-hh-manual-2020)）。'
			},
			{
				p: '這個數字是在年底前做出的估計。197 個經濟體中，只有 {usersSurveyed} 申報了 2023 年或之後的調查結果。其餘的，ITU 以用戶數、價格與所得推算。調查很少詢問五歲以下兒童的情況。'
			},
			{
				p: '沒有上網不代表收不到訊號。{usersCovered} 的人住在至少有 3G 訊號的地方。所得造成很大的差異：'
			},
			{
				table: [
					['高所得國家', '{usersOnlineHighIncome} 上網'],
					['中高所得國家', '{usersOnlineUpperMiddleIncome} 上網'],
					['中低所得國家', '{usersOnlineLowerMiddleIncome} 上網'],
					['低所得國家', '{usersOnlineLowIncome} 上網']
				]
			},
			{ h: '連線', id: 'users-connections' },
			{
				p: 'Ericsson 估計，2026 年 12 月時有 {usersMobileConnectionsPersonalCount}個行動門號，以及約 {usersMobileConnectionsMachinesCount}個機器的行動連線。我們把兩者相加，機器約占 {usersMobileConnectionsMachines}（[Ericsson，門號](source:ericsson-mobility-report-nov-2026-devices)、[Ericsson，機器](source:ericsson-iot-outlook-nov-2026)）。'
			},
			{
				p: '門號不等於人。許多人有兩個門號，有些人共用一個，有些門號已不再使用。平板與行動路由器也算在內。'
			},
			{
				p: 'Ericsson 沒有說明機器是否已包含在門號之中。它自己的表格顯示不可能包含：扣除智慧型手機、平板、電腦與路由器後，只剩下 {usersOtherSubscriptionsCount}個門號。'
			},
			{
				p: '這個占比因國家而異。根據官方統計，我們算出德國 2025 年底為 {usersMachinesGermany}，中國 2026 年 10 月為 {usersMachinesChina}。光是中國就擁有這些機器的一半以上，因此世界其他地方的占比低於 {usersMobileConnectionsMachines}（[Bundesnetzagentur](source:bnetza-annual-report-2025)、[MIIT](source:miit-monthly-2026-10)）。'
			},
			{
				p: '只使用 Wi-Fi 或藍牙的物品不在這張圖中。所有連網物品的總數只有模型估算，2026 年底為 {usersThingsIotAnalyticsCount}個或 {usersThingsEricssonCount}個，而且這些物品並非全都連上網際網路（[IoT Analytics](source:iot-analytics-state-of-iot-2026)、[Ericsson](source:ericsson-iot-outlook-nov-2026)）。'
			},
			{ h: '機器傳送多少資料' },
			{
				p: '沒有人公布全世界的這個數字。Ericsson 的行動數據表格中，沒有機器這一列。那是一個缺少的數字，不是零。一份 2024 年的報告指出，連網物品只占行動網路下載量的 0.02%，但沒有說明計算了哪些物品（[Sandvine](source:sandvine-gipr-2024-iot)）。我們找到唯一公開的 SIM 卡及其資料量統計來自比利時，當地主管機關同時公布 SIM 卡數與其資料量。數字為 2024 年，占比是我們的計算（[BIPT](source:bipt-market-2024)）。'
			},
			{
				table: [
					['機器中的 SIM 卡', '{usersBelgiumSimsMachinesCount}張，{usersBelgiumSimsMachines}'],
					['其他所有 SIM 卡', '{usersBelgiumSimsPersonalCount}張，{usersBelgiumSimsPersonal}'],
					['機器的資料量', '{usersBelgiumDataMachinesCount} GB，{usersBelgiumDataMachines}'],
					['其他所有的資料量', '{usersBelgiumDataPersonalCount} GB，{usersBelgiumDataPersonal}'],
					['每台機器每月', '約 {usersDataPerMachine}'],
					['每張其他 SIM 卡每月', '約 {usersDataPerOtherCard}']
				]
			},
			{
				p: '機器的資料占比，不到 100 顆硬碟中一顆的三分之一。因此在這裡，每顆硬碟分成十個方塊。1,000 個方塊中的 3 個代表機器。'
			},
			{
				p: '這裡的機器，是指在幾乎或完全不需要人參與的情況下交換資料的設備。這只是一個國家，而且只涵蓋它的行動網路。家中使用 Wi-Fi 的攝影機與電視不包括在內。一年後，主管機關把 2024 年一項範圍更廣的連網物品統計下修了 7%。若做同樣的修正，機器將占 SIM 卡的 {usersBelgiumRevised}（[BIPT, 2026](source:bipt-market-2025)）。'
			},
			{ h: '網頁', id: 'users-pages' },
			{
				p: 'Cloudflare 經營一個位於網站與訪客之間的大型網路。它計算請求，並把請求分為來自人與來自機器。以下是 2025 年 1 月 1 日至 12 月 2 日間，它所有網頁請求的占比（[Cloudflare, 2025](source:cloudflare-radar-2025-year-in-review-bots)）。'
			},
			{
				table: [
					['人', '{usersPageRequestsPeople}'],
					['其他機器人', '{usersPageRequestsOtherBots}'],
					['Googlebot', '{usersPageRequestsGooglebot}'],
					['AI 機器人', '{usersPageRequestsAiBots}']
				]
			},
			{
				p: '由於各項都經過四捨五入，公布的占比加起來是 100.1%。標籤保留公布的數字。分配硬碟時，我們除以 100.1。'
			},
			{
				p: 'Cloudflare 為每個請求打一個 1 到 99 的分數，低於 30 就算作機器。分數來自規則與一個持續學習的模型。沒被發現的機器人會被算作人。Cloudflare 在此沒有提供錯誤率（[Cloudflare 文件](source:cloudflare-bot-score-docs)）。'
			},
			{
				list: [
					'「其他機器人」是既非 Googlebot、也不在 Cloudflare AI 機器人清單上的機器。Cloudflare 沒有說明它們做什麼。這並不表示它們有害。',
					'Googlebot 為 Google 搜尋蒐集網頁，也為 AI 蒐集，因此 Cloudflare 把它單獨列出。',
					'AI 機器人是依它們自報的名稱辨識的。沒有自報名稱的，不在這一組裡。'
				]
			},
			{ h: '為什麼 57% 與 30% 都對' },
			{
				p: '這兩個占比來自同一家公司、同一年，也用同一種方式區分機器與人。不同的只有計算的對象。'
			},
			{
				p: '為了顯示一個網頁，瀏覽器會先請求網頁本身，再請求它的圖片、字型與程式。每一項都是一個獨立的請求。機器人通常只請求網頁本身。以網頁計算，機器發出的請求占 {usersMachinesPages}，即每 100 個中有 57 個。以所有請求計算，則約占 {usersAllRequestsMachines}（[Cloudflare，2025 年 7 月](source:cloudflare-who-is-crawling-2025)）。'
			},
			{
				p: '第二個數字比較不精確。Cloudflare 寫的是「約 30%」，也沒有註明期間。人所占的 {usersAllRequestsPeople} 是剩下的部分。'
			},
			{
				p: '兩個數字都不是訪客數或資料量的占比，也都不適用於所有網站，因為 Cloudflare 只看得到客戶的網站。其他公司看到的是其他網站，公布的占比也不同，而且大多沒有確切說明計算的是什麼。'
			},
			{
				p: '維基百科及其姊妹計畫公開了同一問題的資料。2026 年 7 月至 11 月間，它們的網頁瀏覽中有 {usersWikimediaPeople} 未被辨識為自動化流量。這是不同的網站、不同的年份與不同的方法，因此只是第二個例子，而不是佐證（[Wikimedia](source:wikimedia-pageviews-api)）。'
			},
			{ h: 'AI 爬蟲', id: 'users-crawlers' },
			{
				p: '這裡的 100 顆硬碟，只代表截至 2025 年 7 月的 12 個月間，AI 爬蟲在 Cloudflare 網路上的請求（[Cloudflare，2025 年 8 月](source:cloudflare-crawl-to-click-2025)）。'
			},
			{
				table: [
					['訓練模型', '{usersCrawlerPurposeTraining}'],
					['搜尋', '{usersCrawlerPurposeSearch}'],
					['因為有人提問', '{usersCrawlerPurposeUserAction}']
				]
			},
			{
				p: '在最後一組中，有人向 AI 助理提問，助理便擷取一個網頁來回答。這是在那一刻代替人行動的機器。'
			},
			{
				list: [
					'用途是爬蟲擁有者自己聲明的。網頁之後被拿來做什麼，並沒有測量。',
					'沒有自報名稱的爬蟲不在其中。Googlebot 與 Bingbot 也被排除，儘管它們也為 AI 蒐集資料。',
					'若納入這兩者，Cloudflare 給出 2026 年 6 月用於訓練的占比為 {usersTraining2026}。總數不同，因此這並不代表下降（[Cloudflare, 2026](source:cloudflare-content-independence-2026)）。',
					'最後一組的占比因網路而異。競爭對手 Fastly 給出的 2026 年 5 月數字是 {usersUserActionFastly}（[Fastly](source:fastly-ai-traffic-2026-06)）。'
				]
			}
		]
	}
];
