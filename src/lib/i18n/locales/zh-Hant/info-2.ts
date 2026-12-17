import type { InfoSection } from '../../types';

/** Notes panel, second part: what we do online, and who is using it. */
export const info2: readonly InfoSection[] = [
	{
		id: 'online',
		title: '我們上網做什麼',
		blocks: [
			{
				p: '這裡的硬碟代表百分比，不再代表 TB。想像 100 GB 的行動下載量：100 顆硬碟中的每一顆，就是其中的 1%。'
			},
			{
				p: '這 100 GB 只是一個例子，不是開頭那 {annual} 的一部分。那個數字估計的是 {year} 年全世界的上傳與下載量。這裡的占比則來自 2023 年的一個網路樣本，而且只計算下載。把兩者相乘得不到實測的結果，因此我們不這麼做。'
			},
			{
				table: [
					['報告', 'Global Internet Phenomena Report'],
					['發布者', 'Sandvine，2024 年 3 月'],
					['資料年份', '2023 年'],
					['占比', '表 5、表 6 與表 7'],
					['全部下載量', '表 2 與表 3'],
					['行動網路，每位用戶每天', '{mobileTotal}'],
					['固定網路，每位用戶每天', '{fixedTotal}']
				]
			},
			{ h: '100 顆硬碟如何分配' },
			{
				p: '占比很少是整數，但硬碟一定是整顆。首先，每一組分到它的占比所涵蓋的整顆硬碟。剩下的硬碟再一顆顆分給小數部分最大的幾組。這就是最大餘額法，它總是剛好用掉 100 顆硬碟。'
			},
			{
				p: '標籤顯示的是占比，不是硬碟數，所以兩者可能略有差異。{nameDisneyPlus} 占行動下載量的 {mobileDisneyPlus}，分到一顆硬碟。'
			},
			{ h: '串流與其他', id: 'online-streaming' },
			{
				p: '這裡，報告依內容分類行動下載量（表 5）。每一列列出每位用戶每天的資料量、它占全部下載量的比例，以及報告印出的百分比。兩者四捨五入後一致。'
			},
			{
				table: [
					[
						'隨選串流',
						'{contentOnDemandStreamingVolume}，{contentOnDemandStreaming}（報告印出 {contentOnDemandStreamingPrinted}）'
					],
					[
						'檔案傳輸',
						'{contentFileDeliveryVolume}，{contentFileDelivery}（報告印出 {contentFileDeliveryPrinted}）'
					],
					[
						'直播串流',
						'{contentLiveStreamingVolume}，{contentLiveStreaming}（報告印出 {contentLiveStreamingPrinted}）'
					],
					['遊戲', '{contentGamingVolume}，{contentGaming}（報告印出 {contentGamingPrinted}）'],
					[
						'視訊通話',
						'{contentVideoCallsVolume}，{contentVideoCalls}（報告印出 {contentVideoCallsPrinted}）'
					],
					[
						'網頁瀏覽',
						'{contentWebBrowsingVolume}，{contentWebBrowsing}（報告印出 {contentWebBrowsingPrinted}）'
					],
					['即時通訊', '{contentMessagingVolume}，{contentMessaging}（報告印出 {contentMessagingPrinted}）'],
					[
						'語音通話',
						'{contentVoiceCallsVolume}，{contentVoiceCalls}（報告印出 {contentVoiceCallsPrinted}）'
					],
					['其他所有', '{contentOtherVolume}，{contentOther}']
				]
			},
			{
				p: '串流是隨選與直播的總和：{mobileTotal} 中的 {figureStreamingVolume}，即 {figureStreaming}。它不只是電影與影集。報告指出，隨選串流之所以比單純影音應用程式的流量大，主要是因為社群媒體。'
			},
			{
				p: '「其他所有」是從總量中扣除上列各項後剩下的部分。其中幾乎全部是報告中同名的一類，報告沒有加以說明。它也包含兩個遠低於 0.01% 的類別：機器對機器的通訊（68 KB），以及擴增實境與虛擬實境（1 KB）。'
			},
			{
				p: '報告在這張表上自相矛盾。附錄以相同順序重複了同樣的數字，但其中五個標籤換了位置。在附錄中，直播串流是 11%、檔案傳輸是 7%，而不是 7% 與 11%。附錄的標籤順序與固定網路的表格相同，因此很可能是誤從該表複製而來。我們採用表 5。若採用附錄的標籤，串流會是 68% 而不是 64%。兩者都約為三分之二。'
			},
			{ h: '應用程式', id: 'online-apps' },
			{
				p: '表 7 列出行動下載量最大的十款應用程式。每一列列出每位用戶每天的資料量、它占全部下載量的比例，以及報告印出的百分比。'
			},
			{
				table: [
					['{nameYoutube}', '{mobileYoutubeVolume}，{mobileYoutube}（報告印出 {mobileYoutubePrinted}）'],
					['{nameFacebook}', '{mobileFacebookVolume}，{mobileFacebook}（報告印出 {mobileFacebookPrinted}）'],
					['{nameTiktok}', '{mobileTiktokVolume}，{mobileTiktok}（報告印出 {mobileTiktokPrinted}）'],
					[
						'{nameInstagram}',
						'{mobileInstagramVolume}，{mobileInstagram}（報告印出 {mobileInstagramPrinted}）'
					],
					['{nameSnapchat}', '{mobileSnapchatVolume}，{mobileSnapchat}（報告印出 {mobileSnapchatPrinted}）'],
					['{nameNetflix}', '{mobileNetflixVolume}，{mobileNetflix}（報告印出 {mobileNetflixPrinted}）'],
					[
						'{nameDisneyPlus}',
						'{mobileDisneyPlusVolume}，{mobileDisneyPlus}（報告印出 {mobileDisneyPlusPrinted}）'
					],
					['{nameWhatsapp}', '{mobileWhatsappVolume}，{mobileWhatsapp}（報告印出 {mobileWhatsappPrinted}）'],
					['{nameTelegram}', '{mobileTelegramVolume}，{mobileTelegram}（報告印出 {mobileTelegramPrinted}）'],
					['{nameX}', '{mobileXVolume}，{mobileX}（報告印出 {mobileXPrinted}）'],
					['其他所有應用程式', '{mobileOtherVolume}，{mobileOther}']
				]
			},
			{
				p: '我們的占比低於報告印出的數字，因為它們是占全部下載量的比例。{nameYoutube} 的 {mobileYoutubeVolume}，是一位行動用戶每天下載的 {mobileTotal} 中的 {mobileYoutube}。報告印出的是 {mobileYoutubePrinted}。報告的百分比只符合一個約 1,130 MB 的較小總量，而報告並未說明這個總量。'
			},
			{
				p: '報告本身就顯示，印出的數值不可能是占全部下載量的比例。十款應用程式中有五款是社群媒體，它們印出的數值加起來是 48%。但報告給所有社群媒體合計的數字是 35%。'
			},
			{
				p: '因此，我們把印出的資料量除以全部下載量。這樣一來，每一步中的 100% 都代表同樣的東西。'
			},
			{
				p: '「其他所有應用程式」是總量減去所列的十款應用程式，其中也包含軟體無法辨識的流量。未列出的應用程式並不等於零，只是最多與第十名一樣多，即 {mobileXVolume}。'
			},
			{ h: '五款 App 的行動網路下載量', id: 'online-companies' },
			{
				p: '我們依照 2023 年的公司歸屬，把 [Sandvine 2024 年報告第 11 頁](source:sandvine-gipr-2024-traffic-mix)表 7 的 App 分組。{nameAlphabet} 旗下只有 {nameYoutube} 上榜。每位用戶每天透過 {nameYoutube} 下載 {mobileYoutubeVolume}，除以表 3 各類下載量合計約 {mobileTotal}，得到 {mobileYoutube}，圖中四捨五入為 {mobileYoutubeRounded}。'
			},
			{
				table: [
					['{nameMeta}：{nameFacebook}、{nameInstagram}、{nameWhatsapp}', '{figureMetaVolume}，{figureMeta}'],
					['{nameYoutube}（{nameAlphabet}）', '{figureAlphabetVolume}，{figureAlphabet}'],
					['{nameTiktok}（{nameBytedance}）', '{figureBytedanceVolume}，{figureBytedance}'],
					['五款 App 合計', '{figureTopCompaniesVolume} ÷ {mobileTotal} = {figureTopCompanies}']
				]
			},
			{
				p: '這裡無法算出整家公司的下載量。報告沒有單獨列出 Google 搜尋和 Messenger 的下載量，因此它們仍算在「其他所有應用程式」裡。'
			},
			{
				table: [
					['{nameSnapchat}', '{nameSnap}'],
					['{nameDisneyPlus}', '{nameDisney}'],
					['{nameX}', '{nameXCorp}'],
					['{nameAmazonPrime}（列於固定網路）', '{nameAmazon}'],
					['{nameXboxLive}（列於固定網路）', '{nameMicrosoft}']
				]
			},
			{
				p: '{nameNetflix} 沒有母公司。{nameTelegram} 屬於未上市的 Telegram Group Inc.。擁有者的資料來自年報、法院文件，{nameTelegram} 則來自其隱私權政策。2023 年及之後有三項變動：'
			},
			{
				list: [
					'{nameTiktok}：自 2026 年 1 月起，這款應用程式在美國的業務由一家合資企業經營。{nameBytedance} 保留其中 19.9% 的股份（[TikTok](source:tiktok-usds-jv-2026)）。',
					'{nameX}：這家公司原為 Twitter, Inc.，2023 年 3 月改為 {nameXCorp}。xAI 於 2025 年 3 月收購它，SpaceX 又於 2026 年 2 月收購 xAI（[TechCrunch](source:xai-x-merger-2025)、[xAI](source:xai-joins-spacex-2026)）。',
					'{nameDisneyPlus}：{nameDisney} 的印度業務於 2024 年 11 月併入一家合資企業，{nameDisney} 持有其中 37%（[Disney](source:disney-10k-2026)）。'
				]
			},
			{
				p: '報告還有一張列出各品牌所有服務的表格（表 1）。它給 {nameMeta} 行動流量的 22%、{nameAlphabet} 20%、{nameTiktok} 12%。它沒有說明是否包含上傳，而且是不同的衡量方式，因此我們不把兩者混用。'
			},
			{ h: '行動網路與固定網路', id: 'online-networks' },
			{
				p: '這兩組 100 顆硬碟比較的是網路的種類，不是地點。使用 Wi-Fi 的手機算作固定網路。同一支手機使用 5G 時算作行動網路，即使人在家裡也一樣。'
			},
			{
				table: [
					['{nameNetflix}', '行動網路 {figureNetflixMobile}，固定網路 {figureNetflixFixed}'],
					[
						'{nameFacebook}、{nameTiktok}、{nameInstagram} 與 {nameSnapchat} 合計',
						'行動網路 {figureSocialMobile}，固定網路 {figureSocialFixed}'
					]
				]
			},
			{
				p: '對於包含更多應用程式的整個社群媒體類別，報告給出的數字是行動網路 35%、固定網路 18%。'
			},
			{
				p: '兩邊都有 100 顆硬碟，但資料量並不相同。一條固定連線每天下載 {fixedTotal}，約為行動用戶 {mobileTotal} 的九倍。因此，占比較大不一定代表資料較多。{nameFacebook} 在行動網路上的占比較大，{mobileFacebook} 對約 {fixedFacebook}；但在固定網路上的資料量較多：{fixedFacebookVolume} 對 {mobileFacebookVolume}。'
			},
			{ p: '固定網路上最大的十款應用程式（表 6），格式同上：' },
			{
				table: [
					['{nameYoutube}', '{fixedYoutubeVolume}，{fixedYoutube}（報告印出 {fixedYoutubePrinted}）'],
					['{nameNetflix}', '{fixedNetflixVolume}，{fixedNetflix}（報告印出 {fixedNetflixPrinted}）'],
					['{nameFacebook}', '{fixedFacebookVolume}，{fixedFacebook}（報告印出 {fixedFacebookPrinted}）'],
					['{nameTiktok}', '{fixedTiktokVolume}，{fixedTiktok}（報告印出 {fixedTiktokPrinted}）'],
					[
						'網路業者的電視服務',
						'{fixedOperatorContentVolume}，{fixedOperatorContent}（報告印出 {fixedOperatorContentPrinted}）'
					],
					[
						'{nameAmazonPrime}',
						'{fixedAmazonPrimeVolume}，{fixedAmazonPrime}（報告印出 {fixedAmazonPrimePrinted}）'
					],
					[
						'{nameDisneyPlus}',
						'{fixedDisneyPlusVolume}，{fixedDisneyPlus}（報告印出 {fixedDisneyPlusPrinted}）'
					],
					['{nameXboxLive}', '{fixedXboxLiveVolume}，{fixedXboxLive}（報告印出 {fixedXboxLivePrinted}）'],
					['{nameInstagram}', '{fixedInstagramVolume}，{fixedInstagram}（報告印出 {fixedInstagramPrinted}）'],
					['{nameSnapchat}', '{fixedSnapchatVolume}，{fixedSnapchat}（報告印出 {fixedSnapchatPrinted}）'],
					['其他所有應用程式', '{fixedOtherVolume}，{fixedOther}']
				]
			},
			{
				p: '這些占比是整數百分比。報告印出的前三大資料量只精確到 0.1 GB，因此它們的占比只能精確到半個百分點以內。'
			},
			{
				p: '兩份清單列出的應用程式不同。某份清單中沒有的應用程式，只是不在前十名之內，並不是零。電視服務是許多業者的合計，沒有單一擁有者。{nameAmazonPrime} 指的是影音服務，不是會員方案。'
			},
			{
				p: '同一家公司在 2026 年 7 月發布的較新表格，給 {nameYoutube} 固定網路的 13%、{nameNetflix} 10%，與這裡相同。它沒有說明是否包含上傳，因此我們只用它來核對我們的數字（[Via Satellite](source:applogic-gipr-via-satellite-2026)）。'
			},
			{ h: '一支影片，多種標籤' },
			{ p: '以 {nameInstagram} 上的一支 Reel 為例。它可以被計為：' },
			{
				table: [
					['應用程式', '{nameInstagram}'],
					['公司', '{nameMeta}'],
					['應用程式類別', '社群媒體'],
					['內容類別', '隨選串流'],
					['網路', '用 5G 時為行動網路，用 Wi-Fi 時為固定網路']
				]
			},
			{
				p: '這些是針對同一批資料的不同問題，因此它們的答案不能相加。報告沒有提到 Reels。把它們算作隨選串流，是我們自己的解讀。'
			},
			{ h: '為什麼研究結果不一致' },
			{
				list: [
					'它們除以不同的總數。在同一份報告中，{nameYoutube} 的 {mobileYoutubeVolume} 占某個總數的 {mobileYoutubePrinted}，卻占另一個總數的 {mobileYoutube}。',
					'它們對類別的定義不同。在一個比利時的模型中，媒體占行動數據的 3% 或 19%，差別只在於定義（[BIPT, 2026](source:bipt-mobile-media-share-2026)）。',
					'它們對同一支影片的分類不同。Ericsson 把 {nameInstagram} 中的部分影片算作社群網路，而不是影音（[Ericsson, 2025](source:ericsson-short-form-video-2025)）。',
					'它們在不同的位置測量。在法國，Arcep 依遞送資料的網路計算。{nameBytedance} 在那裡只占 1.1%，因為 {nameTiktok} 的大部分流量是由其他網路遞送的（[Arcep, 2026](source:arcep-interconnexion-2026)）。',
					'它們涵蓋的人、年份與傳輸方向不同。'
				]
			},
			{ p: '只在同一份研究之內比較占比。' }
		]
	},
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
