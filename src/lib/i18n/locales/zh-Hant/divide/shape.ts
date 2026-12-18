/** Part 08, Scene 04, "The shape of the Internet", in Traditional Chinese as written in Taiwan. */
import type { Catalog, InfoSection } from '../../../types';

export const ui: Catalog['ui'] = {
	'shape.figure.neighbors': '與 Google 主網路直接相連的網路',
	'shape.figure.neighbors.note': '依 CAIDA 整理的公開路由資料統計',
	'shape.figure.networks': '已顯示的網路',
	'shape.figure.networks.note': '占 CAIDA 公開路由資料中的網路總數',
	'networks.shape-domain': 'google.com',
	'networks.shape-google': 'Google · {shapeAsGoogle}',
	'networks.shape-google-graph': 'Google · {shapeAsGoogle}',
	'networks.shape-google-below': 'Google · {shapeAsGoogle}',
	'networks.shape-lumen': 'Lumen · {shapeAsLumen}',
	'networks.shape-arelion': 'Arelion · {shapeAsArelion}',
	'networks.shape-sparkle': 'Sparkle · {shapeAsSparkle}',
	'networks.shape-angola': 'Angola Cables · {shapeAsAngola}',
	'networks.shape-cloudflare': 'Cloudflare · {shapeAsCloudflare}',
	'networks.shape-amazon': 'Amazon · {shapeAsAmazon}',
	'networks.shape-microsoft': 'Microsoft · {shapeAsMicrosoft}',
	'networks.shape-meta': 'Meta · {shapeAsMeta}',
	'explore.networks': '網路連結圖',
	'views.topology': '網路互連方式',
	'view.network-map': '所有網路',
	'view.network-map.about':
		'每個點代表公開路由資料中的一個自治系統（AS），也就是能自行決定資料路徑的網路。彼此相連的網路會畫得比較近，圖上的距離不代表實際里程或延遲。選擇一個網路即可查看它的連結。',
	'view.network-map.about.chosen':
		'圖中與這個網路相連的線條會特別標示，其他網路則會淡化。按 Esc 鍵可取消選取。',
	'network.find': '搜尋網路',
	'network.list': '網路清單',
	'network.search': 'AS 編號或名稱',
	'network.count': { other: '{n} 個網路' },
	'network.some': '這裡列出導覽中提到的網路。其他網路可用 AS 編號或名稱搜尋。',
	'network.nothing': '圖中找不到符合這個編號或名稱的網路。',
	'network.closeList': '關閉清單',
	'network.close': '關閉網路資料',
	'network.number': 'AS 編號',
	'network.country': '註冊地',
	'network.country.none': '未註明',
	'network.country.note': '註冊地和設備所在地可能不同，設備可以設在世界各地。',
	'network.organization': '組織',
	'network.google': '這是 Google 列出的自有網路之一。',
	'network.links': '相連的網路（關係類型由 CAIDA 推斷）',
	'network.counts':
		'依 CAIDA 的資料，上游網路有 {providers} 個、客戶網路有 {customers} 個、對等網路有 {peers} 個。',
	'network.shown': '共 {all} 個網路，這裡顯示其中 {shown} 個。完整清單請參閱 CAIDA 的資料。',
	'network.provider': '推斷為上游網路',
	'network.customer': '推斷為客戶網路',
	'network.peer': '推斷為對等網路',
	'network.path': '從 Google 主要網路出發的觀測路徑',
	'network.path.self': '這就是 Google 的主要網路。',
	'network.path.longer': '圖中能找到的最短路徑，比 CAIDA 資料中的最短路徑更長。',
	'network.path.none': '圖中顯示的連結無法從 Google 的主要網路連到這個網路。',
	'network.path.note':
		'這是公開路由資料中觀測到的路徑，流量實際經過的路線可能不同。沒有觀測到，不代表沒有相連。',
	'network.snapshot': '自治系統之間的關係取自 CAIDA 於 {date} 的資料。AS 名稱依註冊機構的紀錄顯示。',
	'network.notes': '資料說明',
	'network.credits': '致謝'
};

export const cues: Catalog['narrative']['cues'] = {
	'shape.website': '以開啟 google.com 為例，你的請求會先進入電信商的網路。',
	'shape.network': 'Google 也有自己的網路，主網路的編號是 {as}。',
	'shape.as': '能自行決定資料傳送路徑的網路，叫做「自治系統」。',
	'shape.many': '網際網路上，約有 {count} 個自治系統互相交換路由資訊。',
	'shape.link': '圖中一條線，代表兩個網路直接交換路由資訊。',
	'shape.anchor': '圖上的位置依網路註冊地標示，實際設備可能設在其他地方。',
	'shape.neighbors': { other: '公開路由資料顯示，有 {count} 個網路直接連到 Google 的主網路。' },
	'shape.not-cable': '線條只表示網路之間的連結，看不出實際纜線的位置或流量大小。',
	'shape.two':
		'圖中看不到 Google 直連 Cloudflare、Amazon、Microsoft 或 Meta。經過 Lumen 中轉，走兩段就能到達。',
	'shape.unseen': '有些連線不會出現在公開路由資料中。圖上沒畫線，兩個網路仍可能直接相連。',
	'shape.ring': '從 Google 出發，最多走兩段，連 Google 本身在內共有 {count} 個網路，占總數的 {share}。',
	'shape.all': '{month}的公開路由資料共記錄了 {count} 個網路。',
	'shape.registered': {
		other: '同一區的網路註冊在同一國家。另有 {count} 個網路無法在地圖上標出註冊地。'
	},
	'shape.question': '拿掉地圖，只看網路之間的連結，會是什麼樣子？',
	'shape.answer': '一個個獨立的網路彼此相連，就形成了網際網路。',
	'shape.layout': '相連的網路畫得比較近。圖上的距離和實際里程、延遲無關。',
	'shape.google':
		'Google 連到許多靠近圖中央的網路，因此也排在中央附近。這和流量大小無關。另有 {count} 個網路離中央一樣近或更近。'
};

export const scenes: Catalog['narrative']['scenes'] = {
	'shape-google':
		'鏡頭從整個地球降到美國中部。一個小標籤寫著 google.com，接著換成一個帶圓環的橘色點，標示 Google 與它的網路編號。它周圍出現一個圓，圓內有幾個相連的點，並有線向外延伸：這是一個網路與其路由器、並連到其他網路的示意圖。',
	'shape-neighbours':
		'一道藍色弧線從 Google 的點延伸到附近一個標示 Lumen 的點。接著弧線越來越多：十條、五十條，然後是 Google 所有直接相鄰的網路，同時鏡頭升高，直到整個地球都在視野中。大多數弧線終止於北美與歐洲；有些延伸到南美、非洲與亞洲。一個數字計算相鄰網路的數量。',
	'shape-wider':
		'鏡頭回到美國中部。橘色的線從 Google 通往 Lumen，再通往四個標示 Cloudflare、Amazon、Microsoft 與 Meta 的點，每個都與 Google 相隔兩條連結。接著鏡頭再次升高，數以萬計的灰色點成塊出現，每個國家一塊，直到資料中的每個網路都出現在地球上。一個數字計算它們的數量。',
	'shape-topology':
		'地球淡化成一張白紙。這些點離開各自的國家，向內與向外移動，直到形成一團立體的雲：稠密的中央，周圍有分支與鬆散的群集，以細細的灰線相連。Google 帶圓環的橘色點位於稠密的中央，在許多其他的點之間。',
	'shape-return': '網路圖中的點回到地球上，連線逐漸淡去，代表人口的點再次出現。'
};

export const info: readonly InfoSection[] = [
	{
		id: 'divide-shape',
		title: '網際網路的形狀',
		blocks: [
			{
				p: '全球有數以萬計的網路，靠著彼此交換資料，組成了網際網路。這張圖以 CAIDA 整理的 {shapeMonth} 公開路由資料為基礎，呈現從外部能觀察到的網路連結。'
			},
			{ h: '什麼是自治系統', id: 'divide-shape-as' },
			{
				p: '採用同一套路由政策的一個或多個網路，合稱一個自治系統（AS）。每個自治系統都有自己的編號，透過 BGP 協定告訴其他網路，哪些位址可以經由它到達。一家公司可能經營好幾個自治系統，一個自治系統也可能服務許多公司。'
			},
			{
				p: 'Google 的主要網路編號是 {shapeAsGoogle}，由 [ARIN](source:arin-rdap-as15169) 分配給 Google LLC。[Google 的對等互連說明](source:google-peering-infrastructure)也列出 {shapeAsGoogle}。Google 在 [PeeringDB](source:peeringdb-net-433) 列出了 {shapeGoogleOwn} 個自有網路。若按名稱查詢，{shapeGoogleNamedOrgs} 筆名稱含 Google 的組織紀錄共列出 {shapeGoogleNamedAsns} 個 AS 編號，其中 {shapeGoogleNamedInGraph} 個出現在圖中。Google 也把伺服器設在其他網路裡，使用者有時可以直接從這些伺服器取得資料，無須經過 {shapeAsGoogle}。'
			},
			{
				p: '開場時圓圈裡的路由器用來示意自治系統的運作方式，Google 的實際網路架構可能大不相同。'
			},
			{ h: '這張圖呈現什麼', id: 'divide-shape-graph' },
			{
				p: '每個點代表一個自治系統，每條線代表 CAIDA 根據路由資料推斷出的網路連結。資料集共收錄 {shapeNetworks} 個網路、{shapeLinks} 條連結。'
			},
			{
				list: [
					'一條線表示兩個網路可以直接交換資料。它們可能透過多條纜線，在不同機房或網路交換中心互連。',
					'單看一條線，無法得知有多少資料經過、傳輸多快或延遲多久。',
					'CAIDA 推估有 {shapeLinksCustomer} 條連結屬於客戶與上游業者的關係，另有 {shapeLinksPeer} 條屬於對等互連，後者包含只能從交換中心的路由伺服器得知的連結。實際合約通常不公開，分類可能有誤。',
					'連結多的網路，規模或流量未必更大。'
				]
			},
			{
				p: '{shapeAsGoogle} 在資料中有 {shapeGoogleLinks} 條連結。CAIDA 推斷其中 {shapeGooglePeers} 條連到對等網路，{shapeGoogleCustomers} 條連到客戶網路（其中 {shapeGoogleOwnCustomers} 個也屬於 Google），另有 {shapeGoogleProviders} 條連到上游業者。最後一類尤其難判斷。[Google](source:google-peering-options) 在某些交換中心會連到交換中心自己的網路，從路由紀錄看來，容易被誤判為向對方購買轉接服務。這 {shapeGoogleProviders} 個推定的上游網路中，甚至有一個規模很小、註冊在荷蘭的網路。與 {shapeAsGoogle} 對等互連的網路分別註冊在 {shapeGooglePeerCountries} 個國家。'
			},
			{
				p: '畫面會先顯示「客戶錐」較大的相鄰網路。從一個網路出發，沿著它的客戶、客戶的客戶一路往下找，所有能到達的網路加上它自己，就是它的客戶錐。Google 的客戶錐包含 {shapeGoogleCone} 個網路，這份資料中最大的客戶錐則有 {shapeLargestCone} 個。'
			},
			{ h: '經過一個中間網路就能到達', id: 'divide-shape-google' },
			{
				p: '在這張圖上，{shapeAsGoogle} 要經過一個中間網路，才能到達 Cloudflare（{shapeAsCloudflare}）、Amazon（{shapeAsAmazon}）、Microsoft（{shapeAsMicrosoft}）或 Meta（{shapeAsMeta}）。中間網路有很多選擇，通往 Cloudflare 的有 {shapeViaCloudflare} 個、Amazon 有 {shapeViaAmazon} 個、Microsoft 有 {shapeViaMicrosoft} 個、Meta 有 {shapeViaMeta} 個。畫面以 Lumen（{shapeAsLumen}）為例，示範其中一種走法。'
			},
			{
				p: '實際上，這些網路仍可能和 Google 直接互連。兩個大型網路私下互連時，往往只向彼此和各自的客戶公布相關路由，公開的路由收集器就看不到這條連線。'
			},
			{
				p: '在這張圖中，直接連到 {shapeAsGoogle} 的網路有 {shapeRing1} 個。從 Google 出發，走兩段以內能到達的網路連同 Google 本身，共有 {shapeWithinTwo} 個，占總數的 {shapeWithinTwoShare}。另有 {shapeRing3} 個網路相隔三段，{shapeRingFar} 個網路更遠，最遠相隔 {shapeFarthest} 段。這裡算的是圖上最短的路徑，實際流量可能走別條路。'
			},
			{ h: '怎麼找出這些連結？', id: 'divide-shape-inference' },
			{
				p: '有些網路自願把路由資料提供給公開的收集器。CAIDA 彙整了 {shapeMonth}初 {shapeDays} 天內 {shapeCollectors} 個收集器的紀錄，其中 {shapeCollectorsRouteviews} 個來自 RouteViews，{shapeCollectorsRis} 個來自 RIPE RIS。透過 {shapeLookingGlasses} 個交換中心路由伺服器，CAIDA 又找到 {shapeLinksExchange} 條對等連結。扣除交換中心本身的 {shapeExchangesRemoved} 個網路後，CAIDA 以 {shapeClique} 個彼此對等互連的大型網路為起點，根據路徑推斷各條連結的關係。'
			},
			{
				p: '每個收集器只能看到相鄰網路願意分享的路由。以 {shapeSnapshot} 的一個 RouteViews 收集器為例，它看到了 {shapeRouteviewsNetworks} 個網路、{shapeRouteviewsLinks} 條連結，連結數只占 CAIDA 從 BGP 路徑中找到的 {shapeRouteviewsShare}。其中有 {shapeRouteviewsGoogle} 條連到 {shapeAsGoogle}。這個收集器看到的連結都在 CAIDA 的清單中（[RouteViews](source:routeviews-rib-route-views2-20261201)）。增加收集器可以補足部分缺漏，仍很難看見所有對等連結，尤其是邊緣網路之間的連結。'
			},
			{ h: '網路在地球上的位置', id: 'divide-shape-anchors' },
			{
				p: '地球上的點按網路註冊地排列。依 CAIDA 的紀錄，持有這些編號的組織分布在 {shapeAnchorCountries} 個國家。我們用 [Natural Earth](source:natural-earth-countries) 的資料為每個國家選一個中心點，將註冊在當地的網路排進周圍的圓形區域，客戶錐最大的放在中央。網路越多，圓形區域就越大。光是美國就有 {shapeUsNetworks} 個網路。'
			},
			{
				p: 'Google、Lumen、Cloudflare、Amazon、Microsoft 和 Meta 在世界各地都有設備，圖上的點卻都落在美國中部。即使一個網路服務整個大洲，圖上也只標一個註冊地。有 {shapeNoAnchor} 個網路無法標在地球上，其中 {shapeNoOrganisation} 個缺少組織紀錄，其餘只登記了區域，或註冊在地圖併入其他國家的屬地。這些網路會在畫面轉為網路圖時才出現。'
			},
			{ h: '移開地球後，網路怎麼排列？', id: 'divide-shape-layout' },
			{
				p: '這張網路圖只依照網路之間的連結排列，計算時不考慮國家。各點的位置都用固定方法預先算好，每次顯示的結果相同。'
			},
			{
				list: [
					'先排好 {shapeCore} 個有多條連結的網路，剩下 {shapeLeaves} 個只有一條連結的網路留到最後再放。',
					'先選出 {shapePivots} 個參考網路，再依各網路到這些參考網路的最短路徑估算初始位置。距離以路徑上的連結數計算，也就是 AS 跳數。',
					'接著模擬各點之間的作用力，共計算 {shapeLayoutSteps} 次。所有點彼此排斥，有連結的點之間另有引力，連結密集的網路因此聚在一起。',
					'把只有一條連結的網路放在與它相連的網路旁邊。',
					'為了讓中央密集的點分散開來，我們把各點到中心的距離改為原距離的平方根。這是繪圖時的調整。',
					'最後旋轉整張圖，盡量讓各點靠近它們原先在地球上的位置，縮短動畫中的移動距離。'
				]
			},
			{
				p: '圖上兩點間的距離無法換算成實際里程、延遲或流量。點的大小取決於客戶錐大小的對數。{shapeAsGoogle} 靠近中央，是因為它和許多集中在那裡的網路相連，無法據此判斷有多少流量經過它。還有 {shapeCloserThanGoogle} 個網路離中心一樣近或更近。網際網路並沒有唯一的中心。'
			},
			{ h: '不同畫質會顯示哪些連結？', id: 'divide-shape-drawn' },
			{
				p: '低畫質只畫出各網路與客戶錐最大的推定上游之間的連結，共 {shapeDrawnTier0} 條。中畫質再加上其他推定的上游連結，共增加 {shapeDrawnTier1} 條。高畫質還會顯示 BGP 路徑中的部分對等連結，條件是雙方的客戶錐都至少有 {shapeDrawnPeerCone} 個網路。加上 {shapeAsGoogle} 和示範路徑用到的連結，高畫質額外顯示 {shapeDrawnTier2} 條。在全部 {shapeLinks} 條連結中，網站共顯示 {shapeDrawnLinks} 條。只從交換中心路由伺服器得知的對等連結不會畫出來。圖中有 {shapeDrawnNone} 個網路看不到任何連線。在「自由探索」選取網路後，可以查看圖中的相鄰網路，以及 CAIDA 統計的完整連結數。完整清單請參閱下方的 CAIDA 資料。'
			},
			{ h: '限制', id: 'divide-shape-limits' },
			{
				list: [
					'資料涵蓋 {shapeDays} 天的公開路由紀錄和交換中心提供的資訊，仍可能漏掉私下互連、公司內部網路和邊緣網路之間的對等連結。',
					'網路之間的商業關係由 CAIDA 推斷，可能與實際合約有出入。',
					'地球上的點只標示註冊地，設備可能在其他地方。',
					'我們採用的排列方式會讓相連的網路傾向聚在一起。換個算法，圖形也會改變。',
					'註冊紀錄只能證明誰持有編號，無法確認實際營運者或網路提供的服務。'
				]
			},
			{ h: '資料與引用', id: 'divide-shape-citation' },
			{
				p: '[The CAIDA UCSD AS Relationships Dataset - 2026-12-01, https://catalog.caida.org/dataset/as_relationships_serial_2](https://catalog.caida.org/dataset/as_relationships_serial_2)'
			},
			{
				p: '[The CAIDA UCSD AS Relationships Dataset (customer cones, serial-1) - 2026-12-01, https://catalog.caida.org/dataset/as_relationships_serial_1](https://catalog.caida.org/dataset/as_relationships_serial_1)'
			},
			{
				p: '[The CAIDA UCSD AS Organizations Dataset - 2026-12-01, https://catalog.caida.org/dataset/as_organizations](https://catalog.caida.org/dataset/as_organizations)'
			},
			{
				p: '路由資料來自 [RouteViews](https://www.routeviews.org/) 與 [RIPE RIS](https://www.ripe.net/analyse/internet-measurements/routing-information-service-ris/)。依 [CAIDA’s Acceptable Use Agreement](source:caida-public-aua) 使用。布局、錨點、出現順序與連結的挑選都是我們做的，{shapeAsGoogle} 周圍的各圈也是，由 CAIDA 的連結計算而來。CAIDA 並不為本頁面背書。'
			},
			{
				sources: [
					'caida-as-rel2-20261201',
					'caida-ppdc-20261201',
					'caida-as2org-20261201',
					'caida-public-aua',
					'routeviews-rib-route-views2-20261201',
					'arin-rdap-as15169',
					'google-peering-infrastructure',
					'google-peering-options',
					'peeringdb-net-433',
					'natural-earth-countries'
				]
			}
		]
	}
];
