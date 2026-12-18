import type { InfoSection } from '../../types';

/** Notes panel, last part: the cable map, assumptions, limitations, credits and the date. */
export const info7: readonly InfoSection[] = [
	{
		id: 'cables',
		title: '海底電纜',
		blocks: [
			{
				p: '地球上呈現 {cables} 條海底光纖電纜，共有 {cableLandings} 個登陸點，線段總長 {cableLength} 公里。我們從執照、營運者、開放地圖、百科全書與新聞報導中逐一蒐集。每條海纜的詳細資料都連結到它的來源。這是 {updated} 的清單。'
			},
			{ h: '登陸點' },
			{
				p: '登陸點是海纜上岸的地方。其中 {cableLandingsExact} 個，我們知道確切的海灘或登陸站。其餘 {cableLandingsTown} 個，圓點只標示所在的城鎮。每條海纜的詳細資料會註明是哪一種。'
			},
			{ h: '線段' },
			{
				p: '只有一小部分線段依照已公開的海圖，因為有開放海圖的水域很少。其餘全部是計算得出的：程式會尋找一條避開陸地、偏好深水的短路徑。每條線也加上一點隨機變化，讓同一條水道中的海纜可以分辨。'
			},
			{
				table: [
					['計算得出', '{cableComputed}'],
					['NOAA 海圖，美國水域', '{cableFromNoaa}'],
					['ACMA 海圖，澳洲水域', '{cableFromAcma}'],
					['OpenStreetMap', '{cableFromOsm}'],
					['EMODnet，歐洲水域', '{cableFromEmodnet}'],
					['卑詩省核准的海床帶狀用地', '{cableFromBritishColumbia}']
				]
			},
			{
				p: '計算得出的線是近似的，真實的海纜可能離它很遠。分支離開主線的位置也很少公開，所以由我們選定。請勿把這些線用於航行或海上作業。'
			},
			{ h: '缺少的部分' },
			{
				p: '這不是所有的海纜。國與國之間的海纜涵蓋得最完整。一國境內的短程海纜涵蓋不均，因為只有部分國家公布。中國、泰國與越南的國內海纜幾乎完全缺漏。我們預期在島嶼或峽灣眾多的海岸還有其他大的缺漏，例如挪威、希臘、日本、印尼與菲律賓。'
			},
			{
				p: '在印度洋周邊、波斯灣與東南亞，我們另外找到 {cableOpen} 個系統或系統的一部分，但無法確定它們的登陸地點或目前狀態，因此沒有畫出。其中包括似乎已退役的 FLAG Europe-Asia、仍在規劃中的塞席爾群島島間海纜，以及 PEACE 在摩加迪休與博薩索的登陸點。'
			},
			{
				list: [
					'有 {cableYearUnknown} 條海纜，我們找不到開始營運的年份。它們標示為「年份不明」。',
					'有些較舊的海纜可能已經關閉，而我們找不到相關公告。',
					'電力電纜、通往油氣平台的纜線，以及規劃中、未完工或已退役的海纜，都刻意排除。',
					'商業海纜地圖知道得更多。它們的資料不是免費的，所以我們沒有使用。'
				]
			}
		]
	},
	{
		id: 'assumptions',
		title: '假設',
		blocks: [
			{
				list: [
					'{annual} 的估計值平均分攤到全年。真實的流量每天都有起伏。',
					'每顆硬碟都裝到標示容量。格式化後，可用空間會稍微少一些。',
					'硬碟堆疊與排列時沒有任何縫隙。沒有任何真實的柱子承受得了這樣的重量，或立得這麼高。',
					'人形輪廓高 1.75 公尺，是美國男性的平均身高（[CDC](source:cdc-nchs-body-measurements)）。全球成人的平均身高較低。',
					'六層樓的建築是依常見樓層高度建造的示例，總高 20 公尺。',
					'客機的巡航高度各不相同，11 公里是典型值。國際太空站畫在 400 公里，通常在 370 至 460 公里之間飛行。'
				]
			},
			{ h: '人與機器' },
			{
				list: [
					'這一百個人代表世界上所有的人，包括幼兒。ITU 以總人口作為分母。',
					'估算機器連線占比時，我們假設 Ericsson 公布的行動物聯網連線和行動門號分開統計，將兩者相加作為總數。兩類數字仍可能部分重疊。',
					'Cloudflare 未歸為自動化的請求，在圖中一律視為由人發出。'
				]
			},
			{ h: '訊號的旅程' },
			{
				list: [
					'這個家庭有光纖拉進屋內，終端設備與路由器是兩台裝置，電腦以纜線連接。其他家庭有其他配置。',
					'同一家公司提供線路與網際網路服務。',
					'基地台以光纖連接。',
					'交換中心的六個網路都已同意彼此交換流量。',
					'哪些網路彼此相連是虛構的。'
				]
			},
			{ h: '海面之下' },
			{
				list: [
					'{oceanExample} 的光纖是介於上下限之間的整數，不是 Pacific Light Cable Network 的長度。',
					'光在整條光纖中以相同速度前進。放大器與陸上設備不增加任何時間。',
					'一對光纖的容量是它的設計容量。它實際傳輸多少並未公布。'
				]
			},
			{ h: '纜線到不了的地方' },
			{
				list: [
					'低軌道衛星在 {remoteLowAltitude} 飛行。衛星位於地平線上至少 25° 時，才可能連線。',
					'全部 {remotePassengers} 位乘客平均分享 {remoteCapacity} Mbps。沒有保留，也沒有損失。',
					'無線電波以真空中的光速前進，在空氣中也是。'
				]
			},
			{ h: '來自太空的網際網路' },
			{
				list: [
					'當一顆衛星在一份編目中的名稱，以及在另一份編目中的計畫都顯示如此時，它就歸屬於某個網路。',
					'教學用衛星星座中的衛星間隔均勻，而且沒有任何一顆故障。',
					'所有活躍用戶在同一時刻都想要 100 Mbps，而且都分得相同的份額。',
					'在競賽中，天線就位於兩座城市本身。訊號可以使用任何位於地平線上至少 25° 的衛星。'
				]
			}
		]
	},
	{
		id: 'limitations',
		title: '科學上的限制',
		blocks: [
			{ h: '流量估計' },
			{
				list: [
					'這是 2026 年 11 月做出的推估，沒有註明誤差範圍。ITU 在一年後把 2025 年的初次估計下修了 8.3%。',
					'不同的定義會得出不同的總數。Sandvine 以不同的方法，估計 2024 年約為每年 12 ZB。',
					'把固定與行動流量相加，可能會把部分資料重複計算，例如一位用戶直接傳送給另一位用戶時。'
				]
			},
			{ h: '硬碟' },
			{
				list: ['Seagate 的產品手冊對同一款硬碟寫的是 20.20 公釐。若用這個數值，堆疊會高 1.05%。']
			},
			{ h: '人與機器' },
			{
				list: [
					'各場景的統計年份、地區和資料來源不同，無法串成同一套計算。',
					'57% 指的是 Cloudflare 在 2025 年統計的 HTML 網頁請求中，機器人發出的請求占比。這個比例不能套用到全球網路流量。',
					'機器占行動網路流量的 {usersBelgiumDataMachines}，是比利時 2024 年的統計結果。我們找不到對應的全球統計。',
					'我們不呈現成長，因為其中幾個數字背後的方法已經改變。',
					'Ericsson 銷售行動網路設備，Cloudflare 銷售防禦機器人的服務。兩者發布這些數字，也是為了推廣自己的業務。'
				]
			},
			{ h: '未依比例呈現的部分' },
			{
				list: [
					'從遠處看，堆疊細得看不見，所以畫成一條固定寬度的線。它的高度是真實的。',
					'客機、太空站與衛星都經過放大。它們離地的高度是真實的。',
					'衛星只是用於網際網路服務的軌道的一小部分樣本，移動速度是實際的 60 倍。',
					'海底電纜的線段大多是計算得出的近似值，也沒有呈現所有海纜，詳見「[海底電纜](#cables)」。線上移動的光是示意，不是測量。',
					'台北盆地周圍的山是真實高度。在地球上，陰影讓地形更容易看出。',
					'月球的距離會變動。平均而言，最近約 363,300 公里，最遠約 405,500 公里。'
				]
			},
			{ h: '訊號的旅程' },
			{
				list: [
					'近看時，設備與纜線是真實大小。從較遠處看，纜線與訊號畫得比實際寬得多，否則會看不見。',
					'Wi-Fi 與行動網路的波是符號。真實的波看不見，數量、距離與速度也不同。',
					'沒有任何資料描述台灣業者的機房。它的配置是我們設計的。',
					'網路與交換中心的數量每天都在變。這裡是 2026 年 12 月 16 日的數字。',
					'建築、纜線與設備因地點、公司與年份而異。'
				]
			},
			{ h: '海面之下' },
			{
				list: [
					'海纜資料庫取決於擁有者公布的內容。它們的數字彼此接近，但計算的系統並不相同。',
					'2Africa 的登陸，代表海纜已經上岸，不代表當地的人已經在使用它。',
					'實測地點之間的海洋深度是估計值。在台灣沿岸，大部分深度都是估計的：最初 60 公里內，只有約十分之一的網格經過實測。',
					'被剖開的海纜呈現的是 2009 年時的一個海纜系列。較新的海纜可以容納更多光纖。',
					'海水、泥沙與日光，在每個地點、每個時刻看起來都不同。我們畫的是典型樣貌，不是觀測結果。'
				]
			},
			{ h: '纜線到不了的地方' },
			{
				list: [
					'計算出的時間只包含穿過太空的路程，並不是乘客感受到的時間。',
					'飛機上的速度測試是由乘客啟動的。它們不是隨機樣本，而且大多描述單一裝置，而不是整架飛機。',
					'飛機上的服務與衛星的軌道變化很快。每個來源描述的都是它自己的日期。',
					'這四個地點是示例，並不顯示這類連線有多普遍。',
					'我們對南極洲的描述，只適用於我們提到的研究站，以及各來源的時間點。'
				]
			},
			{ h: '來自太空的網際網路' },
			{
				list: [
					'編目呈現的是某一天。2026 年 12 月 16 日之後的發射與損失都沒有包含。',
					'衛星是否運作中是一種判斷。有 403 顆只在第一份編目中為運作中，895 顆只在第二份中。第二份的作者表示，他自己的狀態常常是推測。',
					'CelesTrak 沒有說明它的狀態代碼能否轉載。因此我們只公布數量，單靠這個頁面的檔案無法重建我們的分組。',
					'我們找不到針對單一衛星或單一雷射鏈路能傳輸多少資料的獨立測量。這些數字來自營運者或假設。',
					'覆蓋、需求與競賽都是使用整數的模型。它們無法預測任何網路在任何地點的服務。'
				]
			}
		]
	},
	{
		id: 'credits',
		title: '致謝與授權',
		blocks: [
			{
				p: 'How We Connect 的原創程式碼（© 2026 Yorukot）採用 [MIT 授權](asset:licenses.txt)。[資料](https://github.com/yorukot/HowWeConnect/blob/main/DATA-LICENSES.md)與[視覺素材和字型](https://github.com/yorukot/HowWeConnect/blob/main/ASSETS-LICENSES.md)各有適用的授權條款。'
			},
			{
				p: '流量資料：ITU, [Measuring digital development: Facts and Figures 2026](source:itu-ff2026-pdf) (© ITU 2026), [CC BY-NC-SA 3.0 IGO](https://creativecommons.org/licenses/by-nc-sa/3.0/igo/)。總量與速率由 How We Connect 計算。ITU 並不為本頁面背書。'
			},
			{
				p: '上網人數：ITU, Facts and Figures 2026, [CC BY-NC-SA 3.0 IGO](https://creativecommons.org/licenses/by-nc-sa/3.0/igo/)。連線：Ericsson Mobility Report, November 2026, © Ericsson 2026。比利時：BIPT。德國：Bundesnetzagentur, CC BY 4.0。請求：Cloudflare 與 Fastly。維基百科：Wikimedia Foundation, CC0。標示為我們計算的占比，由 How We Connect 計算。這些發布者都不為本頁面背書。'
			},
			{
				p: '產品與公司名稱為其所有者的商標，在此僅用於識別。本頁面與它們均無關聯，也未獲它們背書。'
			},
			{
				p: '訊號的旅程：每個數字的來源都列在「資料來源」中。開放資料：國家通訊傳播委員會（台灣），依[政府資料開放授權條款](https://data.gov.tw/license)第 1 版。交換中心：Packet Clearing House。模型都是通用的。附註中提到的發布者與製造商，都不為本頁面背書。'
			},
			{
				p: '海底電纜：數字來自 SubTel Forum、TeleGeography、FCC、ITU 與各海纜的擁有者，各自在使用處註明。衛星與飛機：高度來自 [Jonathan McDowell](https://planet4589.org)，CC BY；速度測試來自 Ookla。船的部分航線取自一份報告，其中包含依 Open Government Licence v3.0（英國）授權的公部門資訊。這些發布者都不為本頁面背書。'
			},
			{
				p: '數位落差：每個數字的來源都在其場景的附註中註明。上網人口：ITU，經由世界銀行與 Our World in Data，CC BY 4.0，以及 ITU Facts and Figures 2026，[CC BY-NC-SA 3.0 IGO](https://creativecommons.org/licenses/by-nc-sa/3.0/igo/)。台灣：數位發展部，CC0 1.0。人口：聯合國，World Population Prospects 2024，[CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/)。測速：Speedtest by Ookla Global Fixed and Mobile Network Performance Maps，[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)；Ookla trademarks used under license and reprinted with permission. Measurement Lab，CC0 1.0。價格：ITU ICT Price Baskets，引用其數值。所得：世界銀行，CC BY 4.0。位址：IANA，CC0 1.0，以及區域註冊機構 AFRINIC、APNIC、ARIN、LACNIC 與 RIPE NCC。IPv6：APNIC Labs，© APNIC。網路：The CAIDA UCSD AS Relationships Dataset 與 The CAIDA UCSD AS Organizations Dataset，2026-12-01，路由資料來自 RouteViews 與 RIPE RIS，依 [CAIDA’s Acceptable Use Agreement](https://www.caida.org/about/legal/aua/public_aua/) 使用。這些發布者都不為本頁面背書。'
			},
			{ h: '地圖與地形', id: 'map-credits' },
			{
				list: [
					'海岸線、台北與台灣的地圖、海灘，以及部分海纜與登陸點：© [OpenStreetMap 貢獻者](https://www.openstreetmap.org/copyright)，依 [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/)（ODbL）提供。由我們簡化。所有步驟：[地圖的製作方式](asset:openstreetmap-method.txt)。從中取得並經我們修改的海纜與登陸點，可依相同授權自由[下載為 GeoJSON](asset:assets/cables/openstreetmap.geojson)。',
					'地球上的海岸線、湖泊與陸地：[Natural Earth](https://www.naturalearthdata.com/)，公有領域。',
					'地球的地形與部分海床：NOAA National Centers for Environmental Information, 2022: ETOPO 2022 Global Relief Model. [doi:10.25921/fd45-gt74](https://doi.org/10.25921/fd45-gt74)。',
					'台灣附近的海床：GEBCO Bathymetric Compilation Group 2026, The GEBCO_2026 Grid. [doi:10.5285/4f68d5c7-45eb-f999-e063-7086abc036fa](https://doi.org/10.5285/4f68d5c7-45eb-f999-e063-7086abc036fa)。不可用於航行。',
					'東亞、台灣、台北盆地與塞爾扣克山脈的地形：Mapzen 的 [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)。SRTM 資料由美國地質調查局（U.S. Geological Survey）提供。GMTED2010 資料由美國地質調查局提供。ETOPO1：National Centers for Environmental Information, NESDIS, NOAA, U.S. Department of Commerce。包含依 [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada) 授權的資訊。[圖磚的所有來源](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)。',
					'頭城海灘周圍的陸地：produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. 依法或受委託負責 Copernicus 計畫的機構，對 Copernicus WorldDEM-30 的任何使用均不承擔責任。 [Copernicus 授權條款](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf#page=2)',
					'宜蘭海岸的高度：內政部（台灣）。內政部 2025, 2025年版全臺灣20公尺網格數值地形模型DTM資料，以及內政部 2020, 2020年版全臺灣及部分離島20公尺網格數值地形模型DTM資料。依[政府資料開放授權條款](https://data.gov.tw/license)第 1 版提供。',
					'山屋周圍的冰河、湖泊與植被：包含依 [Open Government Licence – British Columbia](https://www2.gov.bc.ca/gov/content/data/policy-standards/open-data/open-government-licence-bc) 授權的資訊。',
					'月球：NASA’s Scientific Visualization Studio，[CGI Moon Kit](https://svs.gsfc.nasa.gov/4720)，使用 LRO 與 LOLA 資料。'
				]
			},
			{ h: '海纜的線段與登陸點', id: 'cable-credits' },
			{
				p: '大多數線段由我們計算，其他則依照開放海圖。我們合併、篩選並簡化了這些海圖，所以我們的線並非官方資料，也不可用於航行。這些發布者都不為本頁面背書。OpenStreetMap 已列於上方，其他的是：'
			},
			{
				list: [
					'Office for Coastal Management, 2026: [Submarine Cables](source:cables-noaa), NOAA and BOEM, MarineCadastre.gov。公有領域。經修改，並非官方政府資料。',
					'[Australian Communications and Media Authority](https://www.arcgis.com/home/item.html?id=bc1e7fb37fca40faa5dafbc8a5a4dc3c)，© Commonwealth of Australia，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。經修改。',
					'[EMODnet Human Activities](https://emodnet.ec.europa.eu/en/)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。經修改。資料原始提供者為 Cogea Srl。提供者：SIGCables (Orange ©)、Shom、Bundesamt für Seeschifffahrt und Hydrographie (BSH)、IOI-MOC、University of Malta 與 CICA。',
					'本作品包含 [Toitū Te Whenua Land Information New Zealand](https://data.linz.govt.nz/layer/50546/) 的資料，依 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授權再利用。經修改。',
					'[Korea Hydrographic and Oceanographic Agency](https://www.data.go.kr/data/15130167/fileData.do)，無使用限制。',
					'Province of British Columbia，[Crown tenures](source:cables-british-columbia)：包含依 [Open Government Licence – British Columbia](https://www2.gov.bc.ca/gov/content/data/policy-standards/open-data/open-government-licence-bc) 授權的資訊。經修改。',
					'城鎮的位置：[GeoNames](https://www.geonames.org/)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。其他資料來自其他國家的公開登記與許可。'
				]
			},
			{ h: '衛星與恆星', id: 'space-credits' },
			{
				list: [
					'軌道資料：US Space Command，[Space-Track.org](source:space-track-redistribution)，經由 [CelesTrak](https://celestrak.org/)，截至 2026 年 12 月 16 日。由我們轉換為較簡短的格式。',
					'用途、計畫與營運者，以及各網路的數量：資料來自 [GCAT](https://planet4589.org/space/gcat/)（J. McDowell, planet4589.org/space/gcat），[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。由我們分類與統計。',
					'恆星：David Nash 的 [HYG database](source:hyg-database) 4.4，[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。我們取最亮的恆星，並將數值四捨五入。我們的清單依相同授權提供。',
					'太陽的位置：我們的公式已與 NASA 噴射推進實驗室的 [Horizons 系統](source:jpl-horizons)比對，使用 2026 年 12 月 17 日的資料。',
					'軌道程式碼：移植自 Brandon Rhodes 的 Python 函式庫 [sgp4](source:python-sgp4)，MIT License。全文見[軟體與字型的授權](asset:licenses.txt)。',
					'代表人的點：聚落取自 [GeoNames](source:geonames-cities500)，人口與上網比例取自[世界銀行](source:worldbank-population)，兩者皆為 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。由我們合併、調整到符合 ITU 的總數，並轉換為點。德里周圍的建成區由同樣的聚落計算。',
					'網頁請求：Cloudflare Radar，[CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)。網路的使用者：APNIC。沒有上網的人：ITU。'
				]
			},
			{
				p: '這些發布者以及任何衛星營運者，都不為本頁面背書。'
			},
			{ h: '模型、字型與軟體' },
			{
				p: '每個 3D 模型都是為本頁面製作的，大多依據公布的尺寸。它們沒有任何製造商的標誌，幾乎全部呈現通用或虛構的物件。太空站與導航衛星依照真實的樣貌，海灘與山脈依照真實的地形。產品名稱只用於引用測量數據。'
			},
			{
				p: '字型：Newsreader 與 Instrument Sans，SIL Open Font License。軟體：three.js、d3-geo、Svelte 與 Blender。全文：[軟體與字型的授權](asset:licenses.txt)。'
			},
			{
				p: '中文與日文字型：昭源黑體、昭源宋體、Noto Sans JP 與 Noto Serif JP，SIL Open Font License 1.1。它們取自 GitHub 上的 Google Fonts 儲存庫，並縮減為各語言在此使用的字元。'
			}
		]
	},
	{
		id: 'updated',
		title: '最後更新',
		blocks: [{ p: '資料與來源最後檢查於 {updated}。' }]
	}
];
