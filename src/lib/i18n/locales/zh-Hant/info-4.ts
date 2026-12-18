import type { InfoSection } from '../../types';

/** Notes panel, fourth part: beneath the ocean. */
export const info4: readonly InfoSection[] = [
	{
		id: 'ocean',
		title: '海面之下',
		blocks: [
			{
				p: '這個部分跟著一條海纜，從台灣海岸一路進入深海，接著再看所有的海纜。這個海纜系統是真實的。登陸站、海灘，以及你在水下看到的大部分東西，都是虛構的。'
			},
			{
				table: [
					['海纜系統', '真實'],
					['它在地圖上的線', '經過簡化'],
					['登陸站與海灘', '虛構'],
					['海的深度', '取自公開的海床模型'],
					['被剖開的海纜', '典型設計，不是這個系統的設計'],
					['{oceanExample} 的光纖', '我們的示例'],
					['藍色的光', '示意，真實的訊號看不見'],
					['繞地球的圈', '呈現總長度的一種方式']
				]
			},
			{
				p: '這些附註區分四種數字：實測的、由擁有者或業界資料庫公布的、由我們計算的，以及由我們選作示例的。若某個數字包含尚未完工的海纜，內文會註明。'
			},
			{ h: '一條橫越太平洋的海纜', id: 'ocean-crossing' },
			{
				p: '藍線是 Pacific Light Cable Network。它連接台灣東北海岸的頭城與洛杉磯地區。這段連線自 2020 年春天起啟用（[數位發展部](source:moda-plan-2022)）。起初它依美國的臨時許可運作（[FCC, 2021](source:fcc-da-21-1128)），正式執照於 2022 年 1 月核發（[FCC, 2022](source:fcc-da-22-141)）。'
			},
			{
				p: '它在 2025 年 12 月因地震受損（[海纜損壞報告](source:moda-damage-report-2025)）。2026 年 12 月 15 日，它不在官方的故障清單上（[故障清單](source:moda-cable-faults-2026-12-15)）。'
			},
			{
				p: '這條海纜只是一個例子。還有其他海纜從台灣出發，你自己的資料可能經過其中任何一條，也可能都不經過。故事省略了通往菲律賓的分支，以及海床上分支起點的設備。地圖上的線經過簡化，並不代表海纜實際的位置。'
			},
			{ h: '海纜上岸的地方', id: 'ocean-landing' },
			{
				p: '這裡只有城鎮是真實的。建築、海灘與沙灘下的路徑都是虛構的，並不代表真實設備的位置。'
			},
			{
				p: '以下對大多數海纜都成立：靠近海岸時，海纜有鋼鎧裝，通常埋在海床中。在海灘的高處，它與陸上纜線相接，通常位於一個混凝土人孔內。陸上纜線再從那裡通往登陸站（[ICPC, 2009](source:icpc-unep-2009)、[ICPC 詞彙表](source:icpc-glossary)、[ITU-T G.972](source:itu-t-g972-2024)）。'
			},
			{ h: '路程有多長', id: 'ocean-length' },
			{
				p: '公開文件沒有列出頭城到加州的確切光纖長度。主幹長約 {oceanTrunk}，延伸到通往菲律賓的分支點。通往台灣的支線長約 {oceanBranch}，在到達該分支點之前就已分出（[FCC](source:fcc-da-22-141)）。因此我們只能推算長度範圍，畫面採用範圍內的一個整數作為示例。'
			},
			{
				table: [
					['地表上的最短距離，計算值', '約 {oceanShortestWay}'],
					['我們的示例', '{oceanExample}'],
					['兩段合計，計算值', '約 {oceanLongestWay}']
				]
			},
			{ h: '深入深海', id: 'ocean-descent' },
			{
				p: '深度取自公開的海床模型 GEBCO_2026。它結合實測水深與依衛星資料推估的數值（[GEBCO](source:gebco-2026)），並不是針對這條海纜的測量。'
			},
			{
				p: '畫面上的深度是鏡頭當下的真實深度，距離則不是。海床再次升高的路段被省略，其餘路程則縮短約 {oceanCompression} 倍。因此坡度看起來比實際陡。大的地形依照模型，岩石、溝谷與沙紋則是虛構的。'
			},
			{
				p: '故事在菲律賓海約 {oceanDepth} 深處與海纜相遇。沿著我們的線，這裡距海岸 {oceanDistance}。地點是我們選的。'
			},
			{
				p: '水會吸收日光，紅光最先消失（[Pope and Fry, 1997](source:pope-fry-1997)）。在 {oceanDaylightWeak} 以下，光通常就很少了，但直到約 {oceanDaylightGone} 深處仍偵測得到一些（[NOAA](source:noaa-ocean-light)）。我們呈現的光比實際多，否則畫面會一片漆黑。海底的那盞燈並不存在。'
			},
			{ h: '深海電纜的內部', id: 'ocean-cable' },
			{
				p: '被剖開的海纜採用典型的深海設計。我們依照國際電纜保護委員會 2009 年發表的一張實物大小的圖製作（[ICPC](source:icpc-unep-2009-fig24)）。圖上沒有標示製造商。我們找到的文件中，沒有 Pacific Light Cable Network 的內部構造。由外而內：'
			},
			{
				table: [
					['聚乙烯，保護並絕緣', '直徑 {oceanSheath}'],
					['銅管，傳導電流', '直徑 {oceanCopper}'],
					['鋼絲，提供強度', '{oceanWires} 根'],
					['填有凝膠的鋼管，保護光纖', '直徑 {oceanTube}'],
					['光纖', '{oceanFibers} 根，每根直徑 {oceanFiber}']
				]
			},
			{
				p: '各層的直徑是公開的。鋼絲是我們從圖上量出的，並把其中一些畫得稍細，好讓它們放得下。光纖的數量是我們選的。銅中的電流為沿途的放大器供電，銅本身不傳輸資料。'
			},
			{
				p: '只有部分海纜和澆花水管一樣細。常見的半吋水管外徑為 {oceanHose}（[規格書](source:tricoflex-tricogreen)）。畫面中的硬幣與新台幣 10 元硬幣一樣大，為 {oceanCoin}（[中央造幣廠](source:cmc-ntd10-1981)）。上面的圖案是我們自己設計的裝飾。鉛筆粗 {oceanPencil}（[維基百科](source:wikipedia-pencil)）。'
			},
			{
				p: '靠近海岸時會加上鋼鎧裝。同一系列的海纜，單層鎧裝時粗 {oceanSingleArmor}，雙層時粗 {oceanDoubleArmor}（[ICPC](source:icpc-unep-2009-fig24)）。水深 {oceanDoubleArmorTo} 以內通常使用雙層，{oceanSingleArmorTo} 以內使用單層；{oceanNoArmorFrom} 以下則使用無鎧裝的海纜（[ITU-T G.978](source:itu-g978-2025)）。在水深約 {oceanBuriedFrom} 至 {oceanBuriedTo} 公尺以內，海纜通常會埋設（[ICPC, 2009](source:icpc-unep-2009)）。'
			},
			{ h: '光纖中的光', id: 'ocean-light' },
			{
				p: '沒有人看得到這種光。它是紅外光，波長約在 {oceanBandFrom} 到 {oceanBandTo} 奈米之間（[ITU-T](source:itu-gsup39-2025)）。人眼看得到的大約是 {oceanVisibleFrom} 到 {oceanVisibleTo} 奈米（[NASA](source:nasa-visible-light)）。在整個故事中，藍色是我們代表資料的顏色。其他顏色代表其他波長，它們同樣看不見。'
			},
			{
				p: '光纖的玻璃粗 {oceanGlass}，光只占中央約十分之一（[規格書](source:lightera-scuba-125)）。光沿著光纖被導引前進，而不是像球一樣左右反彈。纖核周圍的玻璃把光留在裡面，在平緩的彎曲處也是如此。我們畫的彎曲比任何海纜中的都急得多。'
			},
			{
				p: '畫面中移動的脈衝只是一個標記，表示光在哪裡，而不是一個位元。真實的設備每秒改變一道穩定光束數十億次。依我們的計算，每次改變在光纖中只占約 {oceanSymbol} 的長度（[ITU-T](source:itu-gsup39-2025)、[RP Photonics](source:rp-fiber-communications)）。'
			},
			{ h: '光有多快', id: 'ocean-speed' },
			{
				p: '在真空中，光速為 {oceanVacuum}（[NIST](source:nist-speed-of-light)）。在玻璃中則較慢。一款海纜用光纖的規格書列出它的群折射率 {oceanGroupIndex}：真空中的光速除以它，就是光在這種玻璃中的速度（[規格書](source:lightera-scuba-125)）。換算約為 {oceanGlassSpeed}，我們取整數為 {oceanRoundSpeed}。對 {oceanExample} 而言，這代表：'
			},
			{
				table: [
					['單程，用取整的速度', '{oceanTime}'],
					['單程，用規格書的數值', '{oceanTimeDataSheet}'],
					['來回，用取整的速度', '{oceanTimeBack}']
				]
			},
			{
				p: '這些時間是我們只針對光本身計算的，沒有人實測過。真實的跨太平洋連線需要更久，因為資料還要經過陸地，並穿過許多設備。畫面上第一個脈衝所花的時間與計算值相同，第二個則放慢 {oceanSlower} 倍，讓你看得清楚。'
			},
			{ h: '同時傳送多道訊號', id: 'ocean-capacity' },
			{
				p: '一根光纖同時承載許多波長的光，每個波長傳送各自的訊號。它們共用纖核，另一端的設備再把它們分開（[維基百科](source:wikipedia-wdm)）。畫面呈現四個。兩根光纖組成一對，各負責一個方向（[維基百科](source:wikipedia-submarine-cable)）。'
			},
			{
				p: '光在玻璃中前進時會逐漸變弱。每隔 {oceanAmplifierFrom} 至 {oceanAmplifierTo} 公里，海床上的放大器會讓它重新變強（[ICPC, 2009](source:icpc-unep-2009-text)、[2021 年專利](source:hengtong-wo2021003805)）。畫面中的放大器經過簡化，並非某家製造商的產品。它長約 {oceanAmplifierLength}、粗 {oceanAmplifierWidth}，與一張 2009 年圖中的相同（[ICPC](source:icpc-unep-2009-fig25)）。它的形狀、顏色以及在海床上的位置，都是我們決定的。'
			},
			{
				p: '依 Pacific Light Cable Network 的執照，主幹每對光纖的設計容量至少為 {oceanPairCapacity} Tbps（[FCC](source:fcc-da-22-141)）。Pacific Light Data Communication 在 2018 年規劃使用 {oceanWavelengths} 個波長，每個波長傳輸 {oceanWavelengthRate} Gbps，換算結果相同（[Pacific Light Data Communication](source:pldc-landing-2018)）。'
			},
			{
				p: '這是設計容量，也就是海纜建造時設定的能力，而不是實際通過的資料量；後者我們找不到公開的數字。主幹纜線有 {oceanPairsBuilt} 對光纖，執照允許其中 {oceanPairsAllowed} 對運作，其中一對通往台灣（[FCC](source:fcc-da-22-141)）。'
			},
			{
				p: '八個位元組成一個位元組，因此 {oceanPairCapacity} Tb 等於 {oceanPairTerabytes} TB。硬碟只是以另一種形式呈現這個數字。真實的硬碟遠遠無法以這樣的速度寫入資料（[SATA](source:sata-revision-3-0-gold)）。'
			},
			{ h: '所有的海纜', id: 'ocean-planet' },
			{
				p: '有兩個業界資料庫統計海纜數量。SubTel Forum 列出 2026 年 10 月 25 日營運中或可供服務的 {oceanSystems} 個系統（[SubTel Forum](source:stf-report-15)）。TeleGeography 計算 2026 年 9 月營運中的有 {oceanSystemsElsewhere} 個（[TeleGeography](source:tg-how-many-2026)）。兩者各有自己的規則。無論有多少分支，一個系統只算一次。僅在規劃中的海纜不計入。'
			},
			{
				p: '兩者都認為營運中海纜的總長超過 {oceanLengthElsewhereCount}公里。SubTel Forum 把 {oceanSystemsWithLength} 個系統申報的長度相加，得到 {oceanLength}（[SubTel Forum](source:stf-report-15)）。TeleGeography 給出的是估計值（[TeleGeography](source:tg-faq)）。沒有人實地測量過全部海纜。這是海纜的長度，不是光纖的長度；一條海纜含有許多光纖。'
			},
			{ h: '繞地球', id: 'ocean-loops' },
			{
				p: '沿赤道繞一圈長 {oceanEquator}（[WGS 84](source:epsg-7030)）。{oceanLengthElsewhereCount}公里足以繞超過 {oceanTrips} 圈。實際總長更長，因此最後一圈沒有閉合。若用申報的長度，約為 {oceanTripsReported} 圈。'
			},
			{
				p: '沒有任何海纜真的這樣鋪設。這些圈並排畫出，好讓你數得清楚，每一圈算作沿赤道繞一圈。它們呈現的是公布的總長，而不是我們地圖上線段的總和；為此，我們所有的線都以相同比例拉長。'
			},
			{ h: '我們的地圖缺了什麼', id: 'ocean-map' },
			{
				p: '地圖呈現我們從公開來源蒐集的 {oceanMapSystems} 個海纜系統。我們的線總長約 {oceanMapLength}，相當於 SubTel Forum 所報告營運中海纜總長的 {oceanMapShare}。'
			},
			{
				p: '差距有兩個原因。一是有些海纜缺漏，因為我們找不到其登陸地點的公開來源，或無法確定它們是否在營運。二是我們的線比真實海纜短，真實海纜有更多彎折，也留有一些餘長。最知名的海底電纜地圖背後的資料不能自由重複使用，所以我們沒有使用，連用來比較也沒有。'
			},
			{
				p: '請不要拿我們的系統數與資料庫的數字比較。每份清單對怎樣算一個系統，各有自己的規則。關於我們的地圖，詳見「[海底電纜](#cables)」。'
			},
			{
				p: '有些線依照公開的海圖。其他的則由程式在水中尋找可能的路徑，真實的海纜可能位於別處。所有的線都畫得比海纜寬得多；以真實比例，你一條也看不見。'
			},
			{ h: '最長的海纜系統', id: 'ocean-records' },
			{
				p: '2Africa 於 2020 年宣布，是一條環繞非洲、長 {oceanRecordCore} 的海纜（[Meta, 2020](source:meta-2020)）。一年後，擁有者加入延伸至波斯灣、巴基斯坦與印度的段落，稱為 Pearls（[Meta, 2021](source:meta-2021)）。整個計畫全長 {oceanRecord}（[Meta, 2025](source:meta-2025)），比赤道長 {oceanRecordMore}，約多 {oceanRecordOverEquator}。'
			},
			{
				p: '為了這個比較，導覽以公布的長度，把整個計畫沿赤道鋪開。在地圖上，我們畫的線比這短，因為經過簡化；尚未完工的部分在那裡畫成斷續的線。'
			},
			{
				p: '它尚未完工。擁有者於 2025 年 11 月宣布核心段落完工（[Meta, 2025](source:meta-2025)）。但紅海南部的段落還沒有鋪設，原因是船隻遭到攻擊以及缺少許可（[TeleGeography, 2024](source:tg-redsea-2024)、[2026](source:tg-hormuz-2026)）。Pearls 的工程因戰爭於 2026 年 3 月停止（[Capacity](source:capacity-pearls-2026)）。沒有人公布目前有多少公里在使用中。'
			},
			{
				p: '就我們所知，曾完工並營運的最長系統是 SEA-ME-WE 3，長 {oceanRetiredLength}（[營運者](source:smw3-operator)），略短於赤道。它已於 2024 年 12 月退役（[DCD](source:dcd-smw3-2024)）。另有一個更長的計畫已經宣布，但它由數條海纜組成，而且仍在規劃中（[Meta](source:meta-waterworth-2025)）。'
			},
			{ h: '它連接多少國家', id: 'ocean-countries' },
			{
				p: '按本站的統計方式，截至 2026 年 12 月 16 日，2Africa 已在 {oceanCountries} 個國家登陸。2025 年 11 月的 [2Africa 地圖](source:2africa-site)標出其中 {oceanCountriesOnMap} 國，另加上 [Vodafone](source:land-gr) 已宣布登陸的希臘。地圖把加彭、蘇丹和伊拉克這 {oceanCountriesPlanned} 國列為規劃中，但 [Meta 的 2025 年公告](source:meta-2025)已將加彭列為西段登陸地，並稱整體計畫涵蓋 {oceanCountriesStated} 國。由於兩份資料對加彭的說法不同，本站依地圖分類。'
			},
			{
				p: '無論有幾個登陸點，一個國家只算一次。只要有登陸的紀錄就算，即使該登陸點沒有在使用中。屬地另外列出。我們依照 ISO 3166-1 的清單。這是計數的規則，不是對主權的表態。'
			},
			{
				p: '這不是世界紀錄。依同樣的規則，SEA-ME-WE 3 也連接了 {oceanCountriesRetired} 個國家（[營運者](source:smw3-operator)）。2Africa 只是在我們記錄的營運中系統裡最多而已。'
			},
			{ h: '為什麼沒有哪條海纜被稱為最繁忙', id: 'ocean-busiest' },
			{
				p: '哪一條海纜傳送的資料最多？沒有人公布答案。擁有者知道有多少資料通過自己的海纜，但不會逐條公布。'
			},
			{
				p: '報導常提到容量最大的海纜。但容量是它能傳送多少，而不是它實際傳送多少。一份業界報告這樣說：「流量是一段時間內傳送的資料，回答的是另一個問題」（[SubTel Forum](source:stf-report-15-capacity)）。'
			},
			{
				p: '容量甚至也排不出明確的順序。美國公布了它與其他國家之間海纜的總容量。2025 年底的數字如下，單位為 Tbps（[FCC](source:fcc-capacity-2025)）：'
			},
			{
				table: [
					['大西洋', '{oceanHeldAtlantic} 中已啟用 {oceanLitAtlantic}'],
					['太平洋', '{oceanHeldPacific} 中已啟用 {oceanLitPacific}'],
					['美洲', '{oceanHeldAmericas} 中已啟用 {oceanLitAmericas}']
				]
			},
			{
				p: '以已啟用的容量計，美洲排最後；以全部容量計，美洲排第一。兩個數字都不是流量，也都與不經過美國的海纜無關。'
			},
			{ h: '有多少資料經過海纜', id: 'ocean-share' },
			{
				p: '各大洲之間的資料幾乎全都經由海底電纜傳送。「超過 99%」這個說法經常被引用，國際電信聯盟也引用過，但沒有註明來源（[ITU, 2026](source:itu-iab-2026)）。TeleGeography 在 2023 年追查過這個數字的出處。它認為這個說法是對的，但因為缺少衛星方面的數字，無法算出這個比例（[TeleGeography](source:tg-myth-99)）。因此導覽不使用它。'
			},
			{ h: '海洋上空的飛機', id: 'ocean-above' },
			{
				p: '最後一個畫面中的飛機是虛構的，航線也是。35,000 英尺等於 {remoteAltitude}，是客機常見的高度（[NASA](source:nasa-descent-fuel-cruise-altitude)）。沒有任何纜線能連到飛行中的飛機。下一部分會說明什麼可以。'
			}
		]
	}
];
