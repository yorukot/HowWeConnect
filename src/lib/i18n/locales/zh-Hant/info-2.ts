import type { InfoSection } from '../../types';

/** Notes panel, second part: who is using the Internet. */
export const info2: readonly InfoSection[] = [
	{
		id: 'users',
		title: '誰在使用網際網路？',
		blocks: [
			{
				p: '這一章有七種統計，每種都分成 100 等份。為了看清楚機器占比極低的那一項，我們把它細分成 1,000 等份。下表列出每種圖示代表的數量。'
			},
			{
				table: [
					['一個人', '全世界人口的 1%'],
					['一顆硬碟，「全球」', '全球行動連線的 1%'],
					['一顆硬碟，「比利時，SIM 卡」', '比利時 SIM 卡的 1%'],
					['一個方塊，「比利時，數據」', '比利時行動數據的 0.1%'],
					['一顆硬碟，「網頁」', 'Cloudflare 收到的 HTML 網頁請求總數的 1%'],
					['一顆硬碟，「所有請求」', 'Cloudflare 收到的 HTTP 請求總數的 1%'],
					['一顆硬碟，「AI 爬蟲」', 'AI 爬蟲請求的 1%']
				]
			},
			{
				p: '切換統計項目時，圖示會先合成一塊空白底板，提醒你計算的對象變了。一個人可能有兩張 SIM 卡，也可能一張都沒有。一條連線可能傳送大量資料，也可能完全閒置。一次請求取回的資料，可能只有幾個位元組，也可能是一整部電影。'
			},
			{ h: '估計、模型與測量' },
			{
				list: [
					'估計值包括 ITU 的上網人數和 Ericsson 的全球行動連線數。兩者都以申報數字為基礎，缺少資料的部分則靠推估。',
					'實際統計的項目包括比利時主管機關向業者蒐集的 SIM 卡數與行動網路流量，以及 Cloudflare 收到的請求數。至於請求來自人還是機器，則由規則與模型判斷。',
					'連網裝置總數來自模型，只在附註中提及。'
				]
			},
			{ h: '兩種機器' },
			{
				p: '行動網路上的「機器」是指有獨立連線的設備，例如汽車、電錶和攝影機。Ericsson 沒有詳列納入統計的設備種類。瀏覽網頁的「機器人」則是會自動向網站發出請求的程式。機器人不需要 SIM 卡，電錶也不會看新聞。兩者的統計對象不同，占比無法直接比較或相加。'
			},
			{ h: '這些占比能代表全球網路流量嗎？' },
			{
				p: '第一章的 {annual} 是資料量。這一章多半是在算人數、連線數或請求次數，只有比利時的案例計算了流量占比，範圍也僅限該國的行動網路。'
			},
			{
				p: '依 ITU 的定義，{annual} 只計入經過用戶連線的資料。假如機器人在資料中心讀取另一座資料中心的網站，流量可能完全不經過用戶端，因此不在統計範圍內。我們找不到機器占全球網路流量多少的公開統計。'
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
				p: 'Ericsson 沒有明說行動門號是否包含機器連線。依它公布的表格，扣除智慧型手機、平板、電腦和路由器後，只剩 {usersOtherSubscriptionsCount}個門號。估算時我們假設兩類連線分開統計，但仍無法排除部分重疊的可能。'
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
				p: '如果用 100 顆硬碟代表全部流量，機器用掉的還不到三分之一顆。所以我們把每顆硬碟再分成十個方塊，用 1,000 個方塊裡的 3 個表示機器的流量。'
			},
			{
				p: '這裡的機器，是指在幾乎或完全不需要人參與的情況下交換資料的設備。這只是一個國家，而且只涵蓋它的行動網路。家中使用 Wi-Fi 的攝影機與電視不包括在內。一年後，主管機關把 2024 年一項範圍更廣的連網物品統計下修了 7%。若做同樣的修正，機器將占 SIM 卡的 {usersBelgiumRevised}（[BIPT, 2026](source:bipt-market-2025)）。'
			},
			{ h: '網頁', id: 'users-pages' },
			{
				p: 'Cloudflare 在網站和訪客之間提供網路服務，統計收到的請求數，並判斷請求來自人或機器人。下表是 2025 年 1 月 1 日至 12 月 2 日期間，Cloudflare 收到的 HTML 網頁請求按來源分類的占比（[Cloudflare, 2025](source:cloudflare-radar-2025-year-in-review-bots)）。'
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
				p: '各項數值都經過四捨五入，公布的占比加起來是 100.1%。標籤保留原始數字。分配硬碟時，我們把各項占比除以占比總和 100.1%，再換算成顆數。'
			},
			{
				p: 'Cloudflare 依規則和持續學習的模型，為每個請求打出 1 到 99 分，低於 30 分的歸為機器人。未被辨識出的機器人可能被算作人。這份統計沒有公布誤判率（[Cloudflare 文件](source:cloudflare-bot-score-docs)）。'
			},
			{
				list: [
					'「其他機器人」是既非 Googlebot、也不在 Cloudflare AI 機器人清單上的機器。Cloudflare 沒有說明它們做什麼。這並不表示它們有害。',
					'Googlebot 為 Google 搜尋蒐集網頁，也為 AI 蒐集，因此 Cloudflare 把它單獨列出。',
					'AI 機器人是依它們自報的名稱辨識的。沒有自報名稱的，不在這一組裡。'
				]
			},
			{ h: '為什麼一份統計是 57%，另一份卻只有約 30%？' },
			{
				p: '這兩個比例來自 Cloudflare 在 2025 年公布的兩份統計。一份只計算要求取得 HTML 網頁的請求，另一份涵蓋所有 HTTP 請求。兩份統計的範圍不同，不能當成同一批資料換個算法的結果。'
			},
			{
				p: '瀏覽器開啟網頁時，會先請求網頁本身，再分別請求圖片、字型和程式等檔案。機器人往往只讀取網頁本身。我們將前表中的 Googlebot、AI 機器人和其他機器人三類相加，得到機器人占 HTML 網頁請求的 {usersMachinesPages}。另一份統計涵蓋所有 HTTP 請求，機器人約占 {usersAllRequestsMachines}（[Cloudflare，2025 年 7 月](source:cloudflare-who-is-crawling-2025)）。'
			},
			{
				p: '第二份統計只寫「約 30%」，未註明統計期間。圖中歸為人發出的請求占 {usersAllRequestsPeople}，是從總數扣除機器人占比後的估計值。'
			},
			{
				p: '兩份統計都以請求次數計算，無法說明訪客人數或流量的占比。Cloudflare 只能統計使用其服務的網站，結果不宜推廣至所有網站。其他業者涵蓋的網站不同，公布的比例也有差異，而且多半沒有說明詳細的計算方式。'
			},
			{
				p: '另一個例子是維基百科和姊妹計畫。2026 年 7 月至 11 月間，這些網站有 {usersWikimediaPeople} 的網頁瀏覽次數未被歸為自動化流量。由於網站、年份和統計方法都不同，這組數字無法用來驗證 Cloudflare 的結果（[Wikimedia](source:wikimedia-pageviews-api)）。'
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
				p: '最後一類是由使用者的操作觸發，例如有人向 AI 助理提問，助理為了回答而擷取網頁。'
			},
			{
				list: [
					'這些分類依據爬蟲營運者聲明的用途，無法確認擷取的網頁最後如何使用。',
					'沒有自報名稱的爬蟲不在其中。Googlebot 與 Bingbot 也被排除，儘管它們也為 AI 蒐集資料。',
					'Cloudflare 在 2026 年 6 月的統計中納入了這兩種爬蟲，歸為模型訓練的請求占 {usersTraining2026}。由於統計範圍不同，不能據此斷定占比下降（[Cloudflare, 2026](source:cloudflare-content-independence-2026)）。',
					'Fastly 在 2026 年 5 月的統計中，將 AI 機器人請求中的 {usersUserActionFastly} 歸為 AI 擷取程式（AI fetchers）發出的請求。這個分類與 Cloudflare 的「使用者觸發」定義不盡相同，無法直接比較（[Fastly](source:fastly-ai-traffic-2026-06)）。'
				]
			}
		]
	}
];
