/** Part 08, Scene 04, "The shape of the Internet", in Traditional Chinese as written in Taiwan. */
import type { Catalog, InfoSection } from '../../../types';

export const ui: Catalog['ui'] = {
	'shape.figure.neighbors': '與 Google 主要網路相連的網路',
	'shape.figure.neighbors.note': '直接相連，見於公開路由資料（CAIDA）',
	'shape.figure.networks': '畫出的網路',
	'shape.figure.networks.note': '在公開路由資料所見的全部網路之中（CAIDA）',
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
	'views.topology': '網路與彼此的連結',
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
	'shape.website': '以打開 google.com 為例。你的請求先進入電信商的網路。',
	'shape.network': 'Google 也有自己的網路，主要的網路編號是 {as}。',
	'shape.as': '能自己決定資料走哪條路的網路，叫做「自治系統」。',
	'shape.many': '網際網路上，約有 {count} 個自治系統互相交換路由資訊。',
	'shape.link': '一條連結：兩個網路直接交換路由。',
	'shape.anchor': '每個網路都位於它註冊的國家，而不是設備所在的地方。',
	'shape.neighbors': { other: '在公開的路由資料中，有 {count} 個網路與它直接相連。' },
	'shape.not-cable': '連結表示兩個網路交換路由。它不是纜線，也無法說明流量有多少。',
	'shape.two': 'Cloudflare、Amazon、Microsoft 與 Meta 不在其中。它們各相隔兩條連結，這裡經由 Lumen。',
	'shape.unseen': '公開收集器看不到的連結都缺漏了。沒有觀測到，不代表沒有相連。',
	'shape.ring': '這些網路又各自連到其他網路。兩條連結之內共有 {count} 個網路，占全部的 {share}。',
	'shape.all': '{month}，公開路由資料中總共看到 {count} 個網路。',
	'shape.registered': {
		other: '每一塊是註冊在同一個國家的網路。這裡有 {count} 個網路沒有國家。'
	},
	'shape.question': '如果沒有地理，網際網路會是什麼樣子？',
	'shape.answer': '網際網路是由網路組成的網路。',
	'shape.layout': '現在只有連結決定網路的位置：相連的網路畫得彼此靠近。距離既不是公里，也不是延遲。',
	'shape.google':
		'Google 的網路位於稠密的中央，是因為那裡許多網路與它相連，而不是因為流量經過它。另有 {count} 個網路與中央一樣近或更近。'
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
	'shape-return': '網路之雲折回地球上，逐漸淡去，帶著人們的地球重新出現。'
};

export const info: readonly InfoSection[] = [
	{
		id: 'divide-shape',
		title: '網際網路的形狀',
		blocks: [
			{
				p: '網際網路不是單一網路，而是數以萬計的網路，各由自己的營運者經營，並同意彼此傳遞流量。這個場景畫出這些網路，以及從外部看得到的網路之間的連結，依據的是 CAIDA 從 {shapeMonth} 的公開路由資料推斷出的結果。'
			},
			{ h: '什麼是自治系統', id: 'divide-shape-as' },
			{
				p: '自治系統（AS）是在單一路由政策下的一個網路或一組網路。每個自治系統都有一個編號。網路之間以 BGP 協定互相宣告自己能到達哪些位址。一家公司可能經營好幾個自治系統；一個自治系統也可能服務許多公司。'
			},
			{
				p: '{shapeAsGoogle} 是 Google 的主要網路。註冊機構 ARIN 把它分配給 Google LLC（[ARIN](source:arin-rdap-as15169)），Google 自己的對等互連頁面也指向它（[Google](source:google-peering-infrastructure)）。它不是 Google 的全部：Google 列出 {shapeGoogleOwn} 個網路為自己所有（[PeeringDB](source:peeringdb-net-433)），另有 {shapeGoogleNamedAsns} 個 AS 編號位於 {shapeGoogleNamedOrgs} 筆名稱含有 Google 的組織紀錄中，其中 {shapeGoogleNamedInGraph} 個在這份資料裡。並非每項 Google 服務都經過 {shapeAsGoogle}。Google 也把伺服器放在其他網路內部，這些伺服器傳送的資料從不經過 {shapeAsGoogle} 的任何連結。'
			},
			{
				p: '第一個畫面中圓圈裡的路由器圖，只是概念的示意，不是 Google 的網路。'
			},
			{ h: '這張圖呈現什麼', id: 'divide-shape-graph' },
			{
				p: '一個點是一個 AS。一條線是一條連結：在至少一條觀測到的路由中，兩個網路彼此相鄰。資料包含 {shapeNetworks} 個網路與 {shapeLinks} 條連結。'
			},
			{
				list: [
					'連結是邏輯上的，不是纜線：兩個網路可能在許多建築內、經由許多纜線，或透過交換中心相接。',
					'連結無法說明其上有多少流量，也無法說明速度或延遲。',
					'連結不是合約。它的類型是推斷的：一個網路是另一個的客戶（{shapeLinksCustomer} 條連結），或兩者互為對等（{shapeLinksPeer} 條連結）。演算法可能出錯。',
					'一個網路的連結數不是它的規模，也不是它傳輸的流量。'
				]
			},
			{
				p: '{shapeAsGoogle} 在這份資料中有 {shapeGoogleLinks} 條連結：{shapeGooglePeers} 條連到對等網路，{shapeGoogleCustomers} 條連到推斷的客戶（其中 {shapeGoogleOwnCustomers} 個是 Google 其他的網路），以及 {shapeGoogleProviders} 條連到演算法推斷為其上游的網路。最後這個標籤值得懷疑：在某些交換中心，Google 與交換中心自己的網路相接，看起來就像向它購買轉接服務（[Google](source:google-peering-options)），而 {shapeGoogleProviders} 個推斷的上游之中，有一個是註冊在荷蘭的非常小的網路。{shapeAsGoogle} 的對等網路註冊在 {shapeGooglePeerCountries} 個國家。'
			},
			{
				p: '相鄰的網路依客戶錐的大小出現，最大的最先：客戶錐是經由一個網路的客戶能到達的網路數量，包括它自己。Google 自己的客戶錐為 {shapeGoogleCone}；資料中最大的是 {shapeLargestCone}。'
			},
			{ h: '相隔兩條連結', id: 'divide-shape-google' },
			{
				p: '在這份資料中，Cloudflare（{shapeAsCloudflare}）、Amazon（{shapeAsAmazon}）、Microsoft（{shapeAsMicrosoft}）與 Meta（{shapeAsMeta}）都不是 {shapeAsGoogle} 直接相鄰的網路。它們各相隔兩條連結，經由許多不同的相鄰網路：Cloudflare 經由 {shapeViaCloudflare} 個，Amazon 經由 {shapeViaAmazon} 個，Microsoft 經由 {shapeViaMicrosoft} 個，Meta 經由 {shapeViaMeta} 個。畫面為每個呈現一條經由 Lumen（{shapeAsLumen}）的路徑。'
			},
			{
				p: '這不代表它們沒有相連。兩個私下互連的大型網路，常把彼此之間的路由只留給自己與客戶，所以公開收集器永遠看不到這條連結。沒有觀測到，不代表沒有相連。資料只說明看到了什麼。'
			},
			{
				p: '與 {shapeAsGoogle} 相隔一條連結的有 {shapeRing1} 個網路；兩條以內有 {shapeWithinTwo} 個，占全部的 {shapeWithinTwoShare}；相隔三條連結的另有 {shapeRing3} 個。有 {shapeRingFar} 個網路更遠，最遠的相隔 {shapeFarthest} 條連結。這些是觀測到的最短路徑，不是流量實際走的路由。'
			},
			{ h: '連結是如何找到的', id: 'divide-shape-inference' },
			{
				p: '志願參與的網路，其路由器會與公開收集器分享路由。CAIDA 取用了 {shapeCollectors} 個收集器在 {shapeMonth}初 {shapeDays} 天內看到的路由（RouteViews 的 {shapeCollectorsRouteviews} 個與 RIPE RIS 的 {shapeCollectorsRis} 個），並加入 {shapeLookingGlasses} 個交換中心路由伺服器回報的對等連結（{shapeLinksExchange} 條連結）。它移除了交換中心的 {shapeExchangesRemoved} 個網路，從一組 {shapeClique} 個彼此全都對等互連的大型網路開始，再依路徑的形狀推斷每條連結的類型。'
			},
			{
				p: '收集器只看得到相鄰網路選擇分享的路由，所以許多連結都缺漏了，尤其是邊緣網路之間的對等連結。我們檢查了結果在多大程度上取決於觀察的位置：{shapeSnapshot}，單一 RouteViews 收集器看到 {shapeRouteviewsNetworks} 個網路，卻只看到 {shapeRouteviewsLinks} 條連結，占 CAIDA 資料中路由所見連結的 {shapeRouteviewsShare}，而 {shapeAsGoogle} 的連結只看到 {shapeRouteviewsGoogle}。其中每一條都在 CAIDA 的清單中（[RouteViews](source:routeviews-rib-route-views2-20261201)）。收集器越多，看到的連結越多，但永遠不會是全部。'
			},
			{ h: '網路在地球上的位置', id: 'divide-shape-anchors' },
			{
				p: '在拿掉地理之前，每個網路都位於一個代表性的錨點，而不是它營運的地方。一個國家的錨點分布在該國某一點周圍的圓盤內（取自 [Natural Earth](source:natural-earth-countries)），客戶錐最大的網路位於中央。圓盤隨註冊在當地的網路數量而變大，光是美國就有 {shapeUsNetworks} 個。國家是 CAIDA 資料中持有該編號的組織所屬的國家，總共 {shapeAnchorCountries} 個國家。'
			},
			{
				p: '因此 Google、Lumen、Cloudflare、Amazon、Microsoft 與 Meta 都位於美國中部，儘管它們各自在世界各地都有設備；一個服務整個大洲的網路，也只位於一個國家。有 {shapeNoAnchor} 個網路沒有錨點：其中 {shapeNoOrganisation} 個沒有組織紀錄，其他的則註冊在某個區域，或註冊在地圖併入另一國的屬地。它們只在進入布局的途中出現。'
			},
			{ h: '沒有地理的布局', id: 'divide-shape-layout' },
			{
				p: '布局只知道連結，從不知道國家。它以固定的方法事先計算一次，每次得到的結果都相同：'
			},
			{
				list: [
					'只有一條連結的 {shapeLeaves} 個網路先放在一旁；其他 {shapeCore} 個先放置。',
					'初步位置來自每個網路與 {shapePivots} 個參考網路的距離，以兩者之間最短路徑上的連結數計算（AS 跳數）。',
					'接著是 {shapeLayoutSteps} 步的力學模型：相連的網路互相吸引，所有網路互相排斥。這個模型會把連結稠密的群組聚在一起。',
					'每個只有一條連結的網路，放在它唯一的相鄰網路附近。',
					'與中央的每個距離都換成其平方根，讓稠密的中央展開。這是呈現上的選擇，不是資料。',
					'整體盡可能轉向與地球相符的方向，讓點在轉換時移動得較少。'
				]
			},
			{
				p: '布局中的距離不是地理距離，不是延遲，也不是流量。點的大小隨客戶錐的對數增加。{shapeAsGoogle} 位於稠密的中央，是因為那裡許多網路與它相連，而不是因為流量經過它；有 {shapeCloserThanGoogle} 個網路與中央一樣近或更近。並沒有單一的中心。'
			},
			{ h: '各畫質畫出了什麼', id: 'divide-shape-drawn' },
			{
				p: '並非每條連結都畫出，本頁面的檔案也不包含 CAIDA 的完整清單。低畫質畫出每個網路到其客戶錐最大的推斷上游的連結（{shapeDrawnTier0} 條）；中畫質加上到其他推斷上游的連結（{shapeDrawnTier1} 條）；高畫質再加上在路由中看到的、兩個客戶錐各至少有 {shapeDrawnPeerCone} 個網路的網路之間的對等連結，以及 {shapeAsGoogle} 與畫面中路徑的連結（{shapeDrawnTier2} 條）。合計為 {shapeLinks} 條中的 {shapeDrawnLinks} 條。只從交換中心路由伺服器得知的對等連結沒有畫出，有 {shapeDrawnNone} 個網路完全沒有畫出的連結。在「自由探索」中選擇一個網路時，會在 CAIDA 對其全部連結的統計旁，列出它在這些連結中的相鄰網路。完整清單屬於 CAIDA，見下方。'
			},
			{ h: '限制', id: 'divide-shape-limits' },
			{
				list: [
					'資料呈現的是公開收集器在 {shapeDays} 天內看到的內容。私有連結、同一公司內部的連結，以及邊緣的大多數對等連結都缺漏了。',
					'關係類型是推斷的，有些是錯的。',
					'地球上的錨點是示意。註冊地不是所在地。',
					'這個布局只是許多可能的布局之一。它的形狀取決於方法，不過在所有布局中，相連的網路最後都會彼此靠近。',
					'註冊資料說明誰持有一個編號，而不是誰經營這個網路，或網路上運行什麼。'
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
