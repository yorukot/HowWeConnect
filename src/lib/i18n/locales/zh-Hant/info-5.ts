import type { InfoSection } from '../../types';

/** Notes panel, fifth part: beyond the reach of cables. */
export const info5: readonly InfoSection[] = [
	{
		id: 'remote',
		title: '纜線到不了的地方',
		blocks: [
			{
				p: '這個部分造訪四個海纜到不了的地方：一架飛機、一艘船、一間山屋，以及南極洲的一座研究站。四者都是虛構的，衛星、基地台與地面站也是。這裡並不指任何航空公司、營運者或製造商。附註中出現的名稱，只是說明事實的來源。'
			},
			{
				table: [
					['飛機、船、山屋與研究站', '虛構，採用典型尺寸'],
					['它們的位置', '由我們選定'],
					['山屋周圍的山', '真實，取自高程資料'],
					['基地台與地面站', '虛構，並非真實站址'],
					['衛星', '虛構，位於真實或可能的高度'],
					['訊號的傳輸時間', '由我們計算'],
					['一架飛機 {remoteCapacity} Mbps', '我們的示例'],
					['藍線', '代表看不見的無線電波']
				]
			},
			{
				p: '這裡出現四種數字：由獨立第三方實測的、由業者宣傳的、由我們依距離計算的，以及由我們選作示例的。附註都會說明是哪一種。'
			},
			{ h: '飛機', id: 'remote-aloft' },
			{
				p: '這架飛機不是任何現有機型。它長 {remoteAircraftLength}，與大型雙引擎客機相當（[Boeing](source:boeing-787-planning)、[Airbus](source:airbus-a350-planning)）。它在 35,000 英尺（即 {remoteAltitude}）的高度，沿一條從台灣到加州的虛構航線飛行。'
			},
			{
				p: '並非每架飛機都能上網。即使有服務，途中也可能中斷。例如，一家航空公司就列出了阿拉斯加的部分地區（[Delta](source:delta-wifi)）。'
			},
			{ h: '從裝置到機頂', id: 'remote-onboard' },
			{
				p: '一開始就和在家裡一樣，透過 Wi-Fi。裝置與天花板上方的存取點通訊（[範例](source:kontron-a201)）。但這個 Wi-Fi 只連上飛機的網路，還不是網際網路。資料在存取點之後，會經過：'
			},
			{
				list: [
					'地板下方的一台伺服器，負責運作客艙網路（[範例](source:kontron-4608)）。',
					'同一個機架中的衛星數據機，為天線準備訊號。',
					'兩條通往機頂的纜線，一條傳送、一條接收。',
					'天線，以及旁邊負責供電與控制的單元。'
				]
			},
			{
				p: '這個順序依照一家製造商的圖（[系統圖](source:viasat-gat-5520)）。其他飛機會把其中部分單元整合在一個盒子裡（[範例](source:kontron-4780)）。機架的位置、纜線的走向與存取點的數量，都是我們決定的。我們找不到這種尺寸飛機的存取點數量的公開資料。'
			},
			{
				p: '機上的手機本身連不到衛星或基地台。在美國，行動電話在飛行中不得使用行動網路（[聯邦法規](source:cfr-47-22-925)）。'
			},
			{ h: '外罩下的天線', id: 'remote-radome' },
			{
				p: '機頂的外罩稱為天線罩，它保護天線免受風、結冰與雷擊，無線電波則可穿透（[Satcom Guru](source:satcom-guru-848)）。我們的天線罩長 {remoteRadomeLength}、高 {remoteRadomeHeight}，與一款已公布的產品相同（[規格書](source:astronics-aeroshield)）。我們把它畫得稍寬，好讓天線有轉動的空間。'
			},
			{
				p: '下方的天線由馬達驅動，可以轉動一整圈，也可以上下傾斜（[範例](source:astronics-f310)）。因此飛機轉向時，它仍能持續對準衛星（[專利](source:us-8760354)）。平飛時這些動作非常細微，我們以較快的速度呈現。零件被拆開，只是為了讓你看清楚每一件。'
			},
			{ h: '供飛機用的基地台', id: 'remote-towers' },
			{
				p: '有些飛機改為連到地面的天線。這類網路存在於北美與歐洲（[Gogo](source:gogo-atg)、[Viasat](source:viasat-ean)），是專為飛機建造的。地面的天線朝上傾斜，飛機的天線則位於機身下方。'
			},
			{
				p: '畫面中的基地台是虛構的。一座基地台能涵蓋多遠，因網路而異。歐洲的一項規劃研究假設為 {remoteCellFrom} 至 {remoteCellTo} 公里（[CEPT](source:ecc-report-233)）。畫面中的圓圈呈現其典型值 {remoteTowerReach}，我們讓連線在那裡中斷。依我們的計算，若只考慮地球的曲率，從這個高度約可達 {remoteTowerHorizon}。'
			},
			{
				p: '遼闊的海洋上沒有這樣的基地台。島嶼上可以有，但彼此相距很遠。'
			},
			{ h: '看似靜止的衛星', id: 'remote-relay' },
			{
				p: '這是一顆地球靜止軌道衛星。它在赤道上空 {remoteHighAltitude} 處飛行，繞一圈需要一天，和地球自轉一樣，因此總是位於同一地點上空（[ESA](source:esa-types-of-orbits)）。飛機位於赤道以北很遠的地方，使兩者之間的距離稍長一些：依我們的計算為 {remoteHighDistance}。'
			},
			{
				p: '這顆衛星是虛構的，它在太平洋上空的位置也是。它的形狀與大小參考了幾顆真實的衛星（[範例](source:eoportal-alphasat)）。距離是真實的。從遠處看得到飛機或衛星的地方，它們都畫得比實際大得多。'
			},
			{ h: '回到地面', id: 'remote-gateway' },
			{
				p: '衛星把訊號轉送到地面站。這類衛星的地面站，天線寬度可達 {remoteDishFrom} 至 {remoteDishTo} 公尺（[範例](source:eoportal-alphasat)）。我們的地面站是虛構的，不位於任何真實站址。資料從那裡經由光纖傳送，先在營運者的網路中，再進入網際網路。這最後一段是我們自由畫出的。'
			},
			{
				p: '在畫面中，回應沿原路返回。實際上不一定如此。'
			},
			{
				p: '在大洋中央，單一顆低軌道衛星無法完成這項任務。地面站在約 {remoteGatewayDistance} 之外。若衛星必須在兩地的地平線上至少 25°，一顆位於 {remoteLowAltitude} 的衛星最多只能連接相距 {remoteLowBridge} 的兩地，這是我們的計算。但多顆低軌道衛星可以把訊號一顆接一顆地傳下去，這已在一次飛越太平洋的航班上測得（[2025 年研究](source:asad-ullah-2025)）。'
			},
			{ h: '兩種軌道', id: 'remote-distance' },
			{
				table: [
					['地球靜止軌道', '{remoteHighAltitude}'],
					['低軌道的上限', '{remoteLowLimit}'],
					['2026 年 12 月提供網際網路接取的低軌道衛星', '{remoteLowFrom} 至 {remoteLowTo}'],
					['畫面中的低軌道衛星', '{remoteLowAltitude}，由我們選定']
				]
			},
			{
				p: '上限依照 ESA 的定義（[ESA](source:esa-types-of-orbits)）。實際使用的高度取自一份衛星編目（[McDowell](source:mcdowell-constellations-2026-12-14)）。所有高度都是離地高度，不是與飛機的距離。'
			},
			{ h: '兩道訊號，一個時鐘', id: 'remote-delay' },
			{
				p: '兩道訊號都以光速 {oceanVacuum} 前進（[BIPM](source:bipm-metre)），只有路程長度不同。每道訊號都從各自的飛機傳到衛星，再下到地面站，然後返回。'
			},
			{
				table: [
					['經由地球靜止軌道衛星', '{remoteHighWay}，{remoteHighTime}'],
					['經由低軌道衛星', '{remoteLowWay}，{remoteLowTime}']
				]
			},
			{
				p: '一條路程約是另一條的 {remoteWayRatio} 倍。這些時間是我們依畫面中的位置計算的，並非實測。低軌道衛星會移動，所以它的時間只代表某一刻。在畫面上，兩道訊號使用同一個時鐘，比實際慢 {remoteSlowed} 倍，最初幾秒又更慢。經由低軌道時，每收到一個回應，就立刻送出新的請求，畫面會計算這些回應的數量。'
			},
			{
				p: '這只是傳輸時間，不包括從地面站到伺服器的路程、設備的處理、排隊等候，以及 Wi-Fi。'
			},
			{ h: '人們實測的結果', id: 'remote-latency' },
			{
				p: '延遲是指回應開始抵達之前的時間，檔案本身可能需要更久。以下是中位數，也就是一半的測試比它快，一半比它慢：'
			},
			{
				table: [
					['飛機上，一家低軌道業者', '{remoteLowAir}'],
					['飛機上，其他所有業者', '{remoteOtherAirFrom} 至 {remoteOtherAirTo} 毫秒'],
					['地面上，地球靜止軌道衛星', '{remoteHighGround}'],
					['地面上，低軌道，兩項服務中較快者', '{remoteLowGround}']
				]
			},
			{
				p: '前兩項來自乘客在 2025 年初自行啟動的測試。其他業者大多使用地球靜止軌道衛星，但並非全部（[Ookla](source:ookla-inflight-2025q1)）。後兩項來自 2021 年 1 月至 2023 年 4 月間的測試（[Raman 等人](source:raman-2023)）。'
			},
			{
				p: '為什麼連一則訊息都可能要等好幾秒？建立一條新的安全連線需要好幾次往返：查詢位址、開啟連線、協商加密，最後才是請求本身。若每次往返需要 {remoteExchange}（一個接近實測值的例子），第一個回應要在 {remoteNewConnection} 秒後才會抵達。已經開啟的連線只需要一次往返。'
			},
			{ h: '機上所有人共用一條連線', id: 'remote-sharing' },
			{
				p: '{remoteCapacity} Mbps 是我們的示例，{remotePassengers} 位乘客也是。我們假設每位上網的乘客都持續要求資料，而且連線平均分配。這樣每人可分得：'
			},
			{
				table: [
					['1 位上網乘客', '{remoteShare1} Mbps'],
					['10 位上網乘客', '{remoteShare10} Mbps'],
					['50 位上網乘客', '{remoteShare50} Mbps'],
					['100 位上網乘客', '{remoteShare100} Mbps'],
					['200 位上網乘客', '{remoteShare200} Mbps']
				]
			},
			{
				p: '真實的網路不會平均分配，而是依需求分享，方案也會設定上限。有一家航空公司提供只能傳訊息的方案（[TAP](source:tap-wifi)）。衛星也是共用的，同時服務許多飛機、船隻與住家。'
			},
			{
				p: '我們的示例落在合理的範圍內。2025 年初，乘客用單一裝置測得以下中位數（[Ookla](source:ookla-inflight-2025q1)）。'
			},
			{
				table: [
					['一家低軌道業者', '{remoteDeviceLow} Mbps'],
					['一家使用地球靜止軌道衛星的業者', '{remoteDeviceHigh} Mbps'],
					['歐洲的一個地面基地台網路', '{remoteDeviceTowers} Mbps']
				]
			},
			{
				p: '三者之中，基地台的路程最短，下載卻最慢。距離短與速度快是兩回事。'
			},
			{
				p: '宣傳的數字較高。有一家航空公司標榜最高可達 {remoteClaim} Mbps（[Qatar Airways](source:qatar-press-2026-08)）。一項研究引述，某營運者表示每副天線為 {remoteAntennaFrom} 至 {remoteAntennaTo} Mbps（[2025 年研究](source:asad-ullah-2025)）。我們找不到針對整架飛機的獨立測量。'
			},
			{ h: '同一架飛機，不同的天線', id: 'remote-equipment' },
			{
				p: '畫面中的一副天線由馬達驅動，另一副則沒有會動的零件。它由許多小單元組成，一起控制訊號的方向（[範例](source:hughes-fdx)、[SES](source:ses-esa)）。在大型客機上裝兩片這種面板，是我們的選擇。'
			},
			{
				p: '在畫面中，兩者並排立在一段機頂上，追蹤同一顆衛星。在真實的飛機上，兩者會分別裝在不同的飛機上。波束代表看不見的無線電波，動作也比飛行中快得多。'
			},
			{
				p: '從外形看不出一副天線使用哪種衛星。有些平板天線確實有會動的零件，其中一款同時適用於高軌道與低軌道衛星（[範例](source:thinkom-ka2517)）。較新的天線不一定代表較快的連線。'
			},
			{
				p: '設備只是造成差異的原因之一，航線、網路容量與方案也有影響。有一家航空公司把五種機型分列在兩種不同的服務下（[Delta](source:delta-wifi)）。我們找不到有多少飛機裝了哪種天線的數字。'
			},
			{ h: '大洋上的船', id: 'remote-adrift' },
			{
				p: '這艘船是虛構的。它的船體大小與一個真實的貨櫃輪級別相同，長 {remoteShipLength}（[2004 年業界報導](source:marinelink-hugo-2004)）。依我們的計算，它距最近的海岸 {remoteShipCoast}（[Natural Earth](source:natural-earth-10m)）。從亞洲開往洛杉磯的船隻，若因天氣而偏南航行，可能經過這裡（[範例](source:maib-g-washington-2020)）。最短的航線則更偏北。'
			},
			{
				p: '天線位於甲板上方高處的天線罩內。馬達抵銷船身的晃動，讓它持續對準衛星（[使用手冊](source:sailor-900-manual)）。它的大小與一款常見機型相同（[規格書](source:intellian-v100nx)）。畫面中掀開外罩，只是為了讓你看到天線。'
			},
			{
				p: '並非每艘船都有這樣的連線，船員也不一定能隨意使用。自 2024 年 12 月起，一項國際公約已把社交聯繫列為海員應有的設施之一（[ILO](source:ilo-mlc-compendium-2026)、[生效日期](source:ilo-mlc-dates)）。在一項 2026 年的調查中，海員仍抱怨用量限制、速度與價格（[Seafarers Happiness Index](source:seafarers-happiness-q3-2026)）。'
			},
			{
				p: '求救通訊不依賴這副天線，船上另有專用的無線電設備（[聯邦法規](source:us-cfr-47-80-gmdss)）。'
			},
			{ h: '山區裡的山屋', id: 'remote-mountains' },
			{
				p: '山屋是虛構的，山則是真實的：加拿大塞爾扣克山脈的北段（[高程資料](source:terrain-tiles)）。山屋位於海拔約 {remoteCabinHeight}。官方地圖上最近的建築物在 {remoteCabinBuilding} 之外（[地圖資料](source:bc-data-catalogue)）。最近有申報服務的地區更遠：'
			},
			{
				table: [
					['任何網際網路服務', '{remoteCabinInternet}'],
					['行動網路或固定無線', '{remoteCabinMobile}'],
					['光纖到府', '{remoteCabinFiber}']
				]
			},
			{
				p: '這些距離是我們依加拿大政府 2026 年 6 月的資料計算的（[加拿大](source:ised-national-broadband-data)）。資料只涵蓋有人居住的地區，並不能證明這個地點沒有訊號。'
			},
			{
				p: '開闊的天空還不夠。天線還需要涵蓋此地的服務、發射許可、電力與訂閱方案（[加拿大的許可](source:ised-satellite-licences)）。一款這類天線的製造商標示功率為 {remotePowerFrom} 至 {remotePowerTo} 瓦（[規格書](source:starlink-standard-spec)）。山屋上的太陽能板代表這部分的電力。在冬天，兩片太陽能板恐怕不夠用。'
			},
			{ h: '冰上的研究站', id: 'remote-ice' },
			{
				p: '這座研究站是虛構的，這個地點也沒有真實的研究站。它距海岸 {remoteStationCoast}，位於陸地上的冰層上。它的支柱參考真實的研究站：風可以把建築下方的雪吹走，建築也可以升高（[Neumayer Station III](source:awi-neumayer-iii)、[Halley VI](source:hba-halley-vi)）。'
			},
			{
				p: '沒有任何海底電纜通到南極洲（[2021 年研討會報告](source:antarctic-cable-workshop-2021)）。各研究站使用衛星，方式各不相同：有的用低軌道衛星，有的用地球靜止軌道衛星，有的兩者都用（[麥克默多站](source:nsf-morale-2023)、[史考特基地](source:antarctica-nz-2023)、[凱西站、戴維斯站與莫森站](source:aad-satellite-history)）。'
			},
			{
				p: '從這裡看，地球靜止軌道衛星最多只高出地平線 {remoteStationSky}°。在南緯約 {remoteHighLimit}° 以南，就完全看不到了（[1994 年研究](source:soler-eisemann-1994)）。傾角 {remoteLowTilt}° 軌道上的低軌道衛星，在南緯約 {remoteTiltLimit}° 以南永遠不會升到地平線以上。因此畫面中的研究站使用經過兩極附近的衛星。這樣的衛星無法同時看到另一個大陸，於是把訊號轉給第二顆衛星。'
			},
			{
				p: '即使如此，我們模型中的連線在一天之中仍有中斷。這些中斷來自我們的示意，與任何真實系統無關。我們並不主張低軌道衛星隨時涵蓋整個南極洲。'
			},
			{ h: '四者並列', id: 'remote-together' },
			{
				p: '這些地方在纜線到不了之處，它們的連線卻不是。每條連線都在地面站落地，再經由光纖繼續傳送，而且常常經過海底。這裡飛機在航線上的位置比它自己的場景更偏西，以免擋住那艘船。'
			},
			{
				p: '類似的地方還有人煙稀少的山區、森林與沙漠，以及一些小島（[範例](source:wikipedia-tristan)）。2025 年，估計有 {remoteUncovered} 百萬人，占世界人口的 {remoteUncoveredShare}，住在 3G 或更好的行動訊號範圍之外（[ITU](source:itu-coverage-2025)）。這不是無法上網的人數，也與海纜無關。'
			},
			{ h: '當衛星離開', id: 'remote-lookup' },
			{
				p: '低軌道衛星不會停留。若必須高於地平線至少 25°，在畫面中的高度，它最多只能服務一個地點約 {remoteLowPass} 分鐘，這是我們的計算。之後必須由另一顆接手，連線可能短暫中斷（[2024 年研究](source:mohan-2024)、[APNIC](source:huston-starlink-2024)、[Qantas](source:qantas-wifi)）。'
			},
			{
				p: '這裡的時間快了 {remoteLapse} 倍。地球靜止軌道衛星也在移動，只是與地球一起移動。'
			},
			{
				p: '請不要數畫面中的衛星。它們的數量是我們定的，並不描述任何真實系統，也不能回答最後的問題。'
			}
		]
	}
];
