import type { InfoSection } from '../../types';

/** Notes panel, third part: how data travels. */
export const info3: readonly InfoSection[] = [
	{
		id: 'travel',
		title: '資料如何傳送',
		blocks: [
			{
				p: '這個部分跟著一道訊號，從台北的一戶公寓前往太平洋岸。設備的種類是真實的，它們的連接順序也是。街道、業者與網路則是虛構的。'
			},
			{
				table: [
					['台灣、台北與海岸', '真實地圖，經過簡化'],
					['街道與兩旁的建築', '虛構，採用典型尺寸'],
					['基地台', '虛構，採用典型尺寸'],
					['業者機房', '虛構，大小為我們的估計'],
					['網路、連線與路由', '虛構'],
					['藍色訊號', '示意，已放慢']
				]
			},
			{
				p: '這裡沒有任何東西顯示設備實際的位置或纜線實際的走向。畫面中的路徑只是一個例子，不是你自己連線的測量結果；你的連線可能走不同的路徑，這取決於你的業者與網路的狀態。'
			},
			{ h: '藍色訊號', id: 'travel-signal' },
			{
				p: '移動的光代表傳送中的資料。實際上，一條纜線或一個無線電頻道同時承載許多訊號，而且都看不見。導覽只呈現單一方向；真實的連線是雙向傳送資料的。'
			},
			{
				p: '真實的訊號也快得多。在這裡，從電腦到業者機房的線路長 {travelWay}。光在真空中走完這段距離不到百萬分之一秒，在纜線中則稍久一些（[NIST](source:nist-speed-of-light)）。'
			},
			{ h: '乙太網路', id: 'travel-ethernet' },
			{
				p: '乙太網路是家庭與辦公室有線網路的通用標準（[IEEE 802.3](source:ieee-802-3)）。在這裡，它是電腦與路由器之間的網路線，長約 {travelEthernetLength}，沿著牆面佈線。它在房間裡的走向是我們決定的。'
			},
			{
				p: '這條網路線粗 {travelEthernetWidth}，接頭有八個接點，與真實的相同（[網路線](source:tripplite-n201)、[接頭](source:fcc-68-500)）。'
			},
			{ h: 'Wi-Fi', id: 'travel-wifi' },
			{
				p: 'Wi-Fi 是在住家或建築物內短距離的無線電連線（[IEEE 802.11](source:ieee-802-11)）。無線電波看不見，而且會向四面八方擴散。畫面中的圓圈是對此的描繪，圓圈的間距與速度是我們決定的。'
			},
			{
				p: 'Wi-Fi 不等於網際網路，它只連到路由器。一台筆電可能連上了 Wi-Fi，卻仍然無法上網（[Microsoft](source:microsoft-wifi-help)）。'
			},
			{ h: '路由器', id: 'travel-router' },
			{
				p: '路由器連接不同的網路，並把資料從一個網路轉送到另一個（[RFC 1812](source:rfc-1812)）。家中的這台機器通常也內建一個供網路線使用的小型交換器，以及一個 Wi-Fi 存取點（[範例](source:tplink-archer-ax55)）。因此電腦與筆電可以共用一條網際網路連線。'
			},
			{ h: '光纖終端設備', id: 'travel-terminal' },
			{
				p: '這台設備是業者光纖在住家內的終點，全名為光網路終端設備。它把光轉換成供乙太網路線使用的電訊號，反之亦然（[ITU-T G.984.1](source:itu-t-g984-1)、[維基百科](source:wikipedia-fttx)）。'
			},
			{
				p: '光纖終端設備與路由器可以是兩台設備（如這裡），也可以合而為一。兩種在台灣都有，我們找不到各自普及程度的數字（[兩台設備](source:cht-wx3400-manual)、[一台設備](source:kbro-wifi-modem)）。它們在公寓裡的位置是我們決定的。'
			},
			{ h: '光纖到府', id: 'travel-fiber' },
			{
				p: '光纖到府是指光纖一路接進公寓或住宅內。若是光纖到樓，光纖終止於大樓內，其餘部分由另一條纜線連接（[ITU-T G.984.1](source:itu-t-g984-1)）。'
			},
			{
				p: '並非每戶都有光纖。2026 年 10 月，台灣共有 {travelLinesCount}條固定寬頻線路，含住家與企業。占比是我們的計算（[NCC](source:ncc-broadband-accounts)）。'
			},
			{
				table: [
					['全程或部分使用光纖（FTTx）', '{travelLinesFttx}'],
					['纜線數據機', '{travelLinesCable}'],
					['電話線（ADSL）', '{travelLinesAdsl}']
				]
			},
			{
				p: '第一列並不是光纖接進屋內的住家占比。光纖服務也可能終止於大樓內或街邊的機箱，其餘部分以銅纜連接（[中華電信](source:cht-hinet-light)）。'
			},
			{
				p: '建築物也各不相同。台灣的新建住宅必須佈設光纖（[法規](source:building-rule-2021)）。許多較舊的建築只有銅線（[2013 年研究](source:ncc-fibre-loop-study-2013)）。畫面中整齊的管道間，屬於較新或經過翻修的建築。'
			},
			{ h: '4G 與 5G', id: 'travel-cellular' },
			{
				p: '手機也可以使用行動網路。這時它的訊號會傳到戶外的天線，而不是家中的路由器。4G 與 5G 是這類網路的兩個世代，目前都在使用。2026 年 11 月 30 日，台灣約有 {travelLicences4g} 張大型 4G 基地台執照，5G 約有 {travelLicences5g} 張（[NCC](source:ncc-base-stations)）。'
			},
			{
				p: '這些不是地點的數量。一張執照涵蓋一家公司、一個世代的一座基地台。大多數基地台與其他基地台共用建築物或鐵塔（[NCC](source:ncc-cositing)）。'
			},
			{ h: '基地台', id: 'travel-station' },
			{
				p: '基地台把周圍的手機連上其電信業者的網路。屋頂上的每副天線各涵蓋一個方向。機櫃內有處理訊號的設備與電源（[ITU-T K.97](source:itu-t-k97)、[ITU-T K.112](source:itu-t-k112)）。'
			},
			{
				p: '這座基地台是虛構的。各部件的尺寸取自已公布的機型，配置則參考台灣屋頂的照片（[範例](source:commons-zhulin-2021)）。真實的屋頂通常更擁擠，因為有好幾家業者共用。天線距街面 {travelAntennaHeight}，距手機 {travelAntennaDistance}。在測試人口密集城市的網路時，ITU 假設基地台之間相距 {travelSiteSpacing}（[ITU-R M.2412](source:itu-r-m2412)）。'
			},
			{ h: '天線後方的線路', id: 'travel-backhaul' },
			{
				p: '無線電只負責手機與天線之間的路段。資料從基地台繼續傳到業者的網路，這一段稱為回傳（[ITU-T](source:itu-t-gstr-tn5g)）。在這裡，它是一條沿著建築物往下、再進入地下的光纖。'
			},
			{ h: '天線的其他連接方式', id: 'travel-backhaul-other' },
			{
				p: '並非每座基地台都有光纖。許多基地台使用微波鏈路，也就是在兩個碟形天線之間傳送的無線電，少數則使用銅線。Ericsson 估計，2025 年在東北亞以外的地區，行動回傳約一半是微波、一半是光纖。對中國與東北亞，它給出的微波比例約為 {travelBackhaulRadioHere}（[Ericsson, 2025](source:ericsson-mwo-2025)）。'
			},
			{
				p: '這些數值是我們從圖表中讀出的。Ericsson 販售微波設備，且沒有公布其方法。我們找不到台灣單獨的數字。'
			},
			{ h: '街道下方', id: 'travel-ducts' },
			{
				p: '許多住家的光纖在大樓內或街上的分光器匯合，再從那裡共用一根光纖連到業者機房。GPON 標準認為一根光纖最多接 {travelSplit} 個用戶是可行的（[ITU-T G.984.1](source:itu-t-g984-1-networks)）。我們不知道台灣的業者如何分配他們的光纖。'
			},
			{
				p: '在這裡，住家與基地台的線路各走各的路，但不一定如此。同一家公司可以同時經營兩者，並使用同樣的機房（[中華電信](source:cht-20f-2025)）。'
			},
			{ h: '網際網路服務供應商', id: 'travel-provider' },
			{
				p: '網際網路服務供應商販售網際網路的接取服務。它匯集客戶的連線，並把它們連到其他網路。線路與網際網路服務可能屬於不同的公司（[中華電信](source:cht-20f-2025)）。'
			},
			{
				p: '這間機房是具代表性的示意。我們找不到台灣真實機房的公開描述。訊號在其中經過三樣東西：'
			},
			{
				list: [
					'配線架。外部的纜線在這裡終結，再由短跳線接出（[範例](source:hubersuhner-ngr-900)）。',
					'線路終端設備。它與住家中的終端設備相對應（[範例](source:huawei-ma5800)）。',
					'路由器。這類路由器把業者的各個機房彼此相連，也連到其他網路（[範例](source:arista-7800r3)）。'
				]
			},
			{
				p: '尺寸取自這些規格書，以及一項機架標準（[ETSI](source:etsi-en-300-119-2)）。這不代表台灣的業者使用這些產品。其他纜線畫得比實際淡，好讓你找到帶著訊號的那一條。'
			},
			{ h: '獨立的網路', id: 'travel-internet' },
			{
				p: '沒有人經營整個網際網路。它由各自做決定的網路組成（[Internet Society](source:isoc-critical-properties-2020)）。工程師稱之為自治系統：擁有自己單一路由政策的一個網路或一群網路（[RFC 4271](source:rfc4271)、[RIPE NCC](source:ripe-as-numbers)）。'
			},
			{
				p: '2026 年 12 月 16 日，從一個觀測點可以看到約 {travelNetworks} 個這樣的網路（[CIDR Report](source:cidr-report-2026-12-16)）。沒有任何觀測點能看到全部，因此其他統計的數字不同（[Huston](source:huston-bgp-2025)）。用來識別這些網路的編號，分屬約 {travelNetworkHolders} 個持有者（[NRO](source:nro-delegated-stats-2026-12-16)）。'
			},
			{
				p: '除了網路服務供應商，企業、大學和政府機關也能經營自己的網路。2021 年的一項調查統計出 {travelCarriers} 家網路和電信業者（[PCH](source:pch-survey-2021)）。在這個觀測點的 IPv4 路由表中，{travelNetworksAtTheEnd} 的網路只出現在路徑末端，未觀察到它們為其他網路轉送的路由（[Huston](source:potaroo-bgp-table-2026-12-16)）。'
			},
			{
				p: '畫面中的六個網路是虛構的。我們不在那裡標示任何真實的公司，因為線旁的名稱會透露它的合約與路由。最後出現的網路與交換中心也是虛構的。'
			},
			{ h: '對等互連', id: 'travel-peering' },
			{
				p: '在對等互連中，兩個網路為彼此的客戶交換流量。它不提供通往網際網路其他部分的接取（[PCH](source:pch-survey-2021)、[RFC 9234](source:rfc9234)）。兩個網路可以使用彼此之間的直接連線，或在交換中心相會（[LINX](source:linx-private-interconnect)）。'
			},
			{
				p: '大多數協議對雙方條件相同（[PCH](source:pch-survey-2021)）。但有些網路會收費（[某業者的價目表](source:cht-twix)）。對等互連可能讓連線變快，但不一定。'
			},
			{ h: '轉接', id: 'travel-transit' },
			{
				p: '在轉接（transit）中，一個網路付費給另一個網路，以連到網際網路的其他部分（[PCH](source:pch-survey-2021)）。許多網路同時使用轉接、直接連線與交換中心。'
			},
			{ h: '網際網路交換中心', id: 'travel-exchange-point' },
			{
				p: '網際網路交換中心是一個共用設施，至少三個獨立網路可以在這裡連接並交換流量。它不販售網際網路接取，也不經營在此交會的網路（[IX-F](source:ixf-ixp-definition)）。'
			},
			{
				p: '這樣的地方由交換器組成，而不是一台中央電腦，而且可以分散在好幾棟建築中（[PeeringDB](source:peeringdb-ix-2026-12-16)）。成員不會自動與其他每個成員交換流量（[TPIX](source:tpix-site)）。'
			},
			{
				p: '2026 年 12 月 16 日，一份名錄列出全球約 {travelExchangePoints} 個運作中的交換中心（[PCH](source:pch-ixp-directory)）。另一份由營運者自行填寫的名錄，約有 {travelExchangeRecords} 筆資料（[PeeringDB](source:peeringdb-ix-2026-12-16)）。TPIX 與 TWIX 是台灣的兩個交換中心（[TPIX](source:tpix-site)、[TWIX](source:cht-twix)）。畫面中的交換中心不是其中任何一個。'
			},
			{ h: '路徑如何找到', id: 'travel-bgp' },
			{
				p: '網路會互相告知自己能到達哪些目的地。它們使用邊界閘道協定，簡稱 BGP（[RFC 4271](source:rfc4271)）。'
			},
			{
				p: '每個網路再依自己的規則，考量成本、合約等因素，從收到的路由中選擇一條。BGP 選出的路徑不保證距離最短或延遲最低（[RFC 7311](source:rfc7311)）。'
			},
			{ h: '城市之間', id: 'travel-backbone' },
			{
				p: '在城市之間，資料經由含有許多光纖的纜線傳送。一根光纖可以同時承載多個波長的光（[中華電信](source:cht-20f-2025)）。這類纜線常沿著道路與鐵路鋪設（[美國的研究](source:intertubes-2015)），也可以掛在電力線上（[維基百科](source:wikipedia-opgw)）。'
			},
			{
				p: '地圖上的線不是真實纜線的路線。在大台北地區，它們沿著我們挑選的主要道路；在城市之間，它們只表示大致的方向。'
			},
			{ h: '海岸與海洋', id: 'travel-coast' },
			{
				p: '來自城市的線終止於東海岸的一個地點，因為故事在那裡暫停。下一部分會呈現這樣的地點可能有什麼。這並不指任何真實的建築或纜線。'
			},
			{
				p: '洛杉磯是太平洋彼岸目的地的一個例子，距離約 {travelPacific}。並非所有內容都來自那麼遠。有些內容存放在台灣，並從台灣送出（[中華電信](source:cht-20f-2025)）。'
			},
			{ h: '實體與邏輯檢視', id: 'travel-views' },
			{
				p: '實體檢視呈現建築、設備與纜線。邏輯檢視呈現網路，以及哪些網路彼此相連。沒有實體內容可呈現的畫面，就不提供這個選項。'
			},
			{
				p: '邏輯檢視中的一條線代表一條連線，而不是一條纜線。它可能經過許多纜線，而一條纜線也可能承載許多連線。網路以示意圖呈現，與地圖分開；它們在圖中的位置與大小沒有意義。'
			},
			{ h: '示意的路線', id: 'travel-assumptions' },
			{
				p: '這條虛構的街道位於台北的一個地點，讓鏡頭可以從太空降落到那裡。那裡實際有什麼並沒有呈現。以下是我們自己的選擇：'
			},
			{
				table: [
					['住家大樓的樓層數', '{travelHomeStoreys}'],
					['屋頂高度', '{travelHomeHeight}'],
					['乙太網路線', '{travelEthernetLength}'],
					['手機到天線', '{travelAntennaDistance}'],
					['道路下方的纜線', '{travelStreetLength}']
				]
			},
			{
				p: '建築物參考台灣典型建築的描述（[公寓](source:whe-report-61)、[高樓](source:whe-report-63)）。管道的埋設深度，依台北市對這種寬度道路下新設管道的要求（[自治條例](source:taipei-road-excavation-ordinance)）。'
			}
		]
	}
];
