/** Part 08, Scene 05, "4,294,967,296", in Traditional Chinese as written in Taiwan. */
import type { Catalog, InfoSection } from '../../../types';

export const ui: Catalog['ui'] = {
	// Numbers beside the picture.
	'addresses.figure.placed': '曲線上的位址',
	'addresses.figure.not-public': '不供公開使用',
	'addresses.figure.not-public-share': '占所有 IPv4 位址的比例',
	'addresses.figure.given': 'IANA 分配出的 /8 區塊',
	'addresses.figure.registry-arin': 'ARIN，北美',
	'addresses.figure.registry-ripencc': 'RIPE NCC，歐洲、中東、中亞',
	'addresses.figure.registry-apnic': 'APNIC，亞太地區',
	'addresses.figure.registry-lacnic': 'LACNIC，拉丁美洲與加勒比海',
	'addresses.figure.registry-afrinic': 'AFRINIC，非洲',
	'addresses.figure.us': '登記在美國持有者名下的位址',
	'addresses.figure.us-share': '占所有已註冊位址的比例',
	'addresses.figure.dod': '美國國防部，多筆註冊紀錄',
	'addresses.figure.apple': 'Apple Inc. 名下所有位址',
	'addresses.figure.vn': '越南，所有持有者',
	'addresses.figure.four': '巴基斯坦、奈及利亞、孟加拉與衣索比亞，所有持有者',
	'addresses.figure.amazon': 'Amazon 持有量下限（兩筆持有者紀錄）',
	'addresses.figure.gb': '英國，所有持有者',
	'addresses.figure.free': '註冊機構仍未分配的位址',
	'addresses.figure.private': '不同網路可重複使用的私有位址',
	'addresses.figure.spaces': '方格中完整的 IPv4 空間數',
	'addresses.figure.v6-world': '全球上網人口中能使用 IPv6 的比例',
	// Names in the picture.
	'networks.addresses-first': '0.0.0.0',
	'networks.addresses-last': '255.255.255.255',
	'networks.addresses-public': '供公開使用',
	'networks.addresses-multicast': '群播',
	'networks.addresses-future': '保留供未來使用',
	'networks.addresses-private': '私有網路',
	'networks.addresses-loopback': '迴路',
	'networks.addresses-this': '「這個網路」',
	'networks.addresses-shared': '電信級 NAT 共用',
	'networks.addresses-legacy': '分配給個別組織',
	'networks.addresses-arin': 'ARIN',
	'networks.addresses-ripencc': 'RIPE NCC',
	'networks.addresses-apnic': 'APNIC',
	'networks.addresses-lacnic': 'LACNIC',
	'networks.addresses-afrinic': 'AFRINIC',
	'networks.addresses-us': '美國',
	'networks.addresses-dod': '美國國防部',
	'networks.addresses-apple': 'Apple，{addrAppleBlock}',
	'networks.addresses-vn': '越南，所有區塊並排',
	'networks.addresses-four': '巴基斯坦、奈及利亞、孟加拉、衣索比亞，並排',
	'networks.addresses-amazon': 'Amazon',
	'networks.addresses-gb': '英國',
	'networks.addresses-out-arin': 'ARIN：位址池用盡，{addrOutArinYear} 年',
	'networks.addresses-out-ripencc': 'RIPE NCC：最後一次配置，{addrOutRipenccOutYear} 年',
	'networks.addresses-out-apnic': 'APNIC：自 {addrOutApnicYear} 年起限量分配',
	'networks.addresses-out-lacnic': 'LACNIC：最後一個區塊，{addrOutLacnicOutYear} 年',
	'networks.addresses-out-afrinic': 'AFRINIC：自 {addrOutAfrinic1Year} 年起限量分配',
	'networks.illustrative-addresses-home': '一個家用網路，\n為畫面虛構',
	'networks.addresses-device-0': '路由器，192.168.1.1',
	'networks.addresses-device-1': '筆電',
	'networks.addresses-device-2': '手機',
	'networks.addresses-device-3': '電視',
	'networks.addresses-v4': '全部的 IPv4',
	'networks.addresses-v6-fr': '法國 {addrV6Fr}',
	'networks.addresses-v6-in': '印度 {addrV6In}',
	'networks.addresses-v6-tw': '台灣 {addrV6Tw}',
	'networks.addresses-v6-ng': '奈及利亞 {addrV6Ng}',
	'networks.addresses-v6-et': '衣索比亞 {addrV6Et}',
	'networks.addresses-v6-ru': '俄羅斯：樣本很少',
	'atlas.ipv6.title': '能使用 IPv6 的網際網路使用者比例',
	'atlas.ipv6.unit': '{value}%',
	'atlas.ipv6.few': '樣本很少',
	'atlas.ipv6.note': '(C) APNIC Pty/Ltd'
};

export const cues: Catalog['narrative']['cues'] = {
	'addresses.need': '資料在網路上傳送時，靠 IP 位址標明要送到哪裡。',
	'addresses.count': '[[{addrTotal}]]',
	'addresses.exist': '這就是 IPv4 位址的總數。',
	'addresses.curve':
		'把全部 {addrPower32} 個位址沿著曲線依序排進方格。相鄰的位址緊靠在一起，每個含 {addrBlock} 個位址的 /8 區塊剛好排成一個正方形。',
	'addresses.public': '這些位址，只有一部分能在公開網路上使用。',
	'addresses.reserved':
		'其中 {addrNotPublicShare} 另有用途，例如私有網路、群播和本機測試，也有些留待未來使用。',
	'addresses.history':
		'{addrHistoryFirst}到{addrHistoryLast}，IANA 每次以 {addrBlock} 個位址為一個區塊，早期分給個別組織，後來改由五個區域註冊機構接手。',
	'addresses.registries': '如今，各區域註冊機構負責管理位址，並為當地網路辦理登記。登記後未必會立即使用。',
	'addresses.uneven': '這些位址的分配並不平均。',
	'addresses.us':
		'美國持有者名下的位址占全球已註冊位址的 {addrUsShare}。按人口計算，美國平均每人有 {addrUsPerPerson} 個，全球平均為 {addrWorldPerPerson} 個。',
	'addresses.dod': '光是美國國防部，名下的位址就有 {addrDod} 個。放進各國排名，只有美國和中國比它多。',
	'addresses.question': '一家公司持有的 IPv4 位址，能比整個國家還多嗎？',
	'addresses.apple':
		'越南有 {addrVnPeople}人。光是 Apple 名下的 {addrAppleBlock} 這一個區塊，位址就比全越南登記的還多。',
	'addresses.four':
		'這個區塊的位址也比巴基斯坦、奈及利亞、孟加拉和衣索比亞四國的總和還多。這四國共有 {addrFourPeople}人。',
	'addresses.amazon': 'Amazon 至少持有 {addrAmazonLarge}個位址，比全英國登記的還多。',
	'addresses.out': '剩下的 IPv4 位址不夠分，怎麼辦？',
	'addresses.pools':
		'IANA 在 {addrOutIana}分出最後一批區塊。各區域註冊機構從 {addrOutFirst}起陸續限量分配，到了 {addrOutLast}，LACNIC 也保留了最後一個區塊。',
	'addresses.sharing': '一種辦法是共用位址。',
	'addresses.nat': '不同家庭可以重複使用相同的私有位址。透過路由器，家裡多台裝置就能共用一個公開位址上網。',
	'addresses.v6': '另一種辦法是改用 IPv6，把位址長度增加到 {addrV6Bits} 位元。',
	'addresses.v6-96': '整張方格圖上所有的 IPv4 位址，數量只相當於 IPv6 的一個 {addrP96} 區塊。',
	'addresses.v6-80': '一個 {addrP80} 區塊就裝得下 {addrV80Spaces} 張這樣的方格圖。',
	'addresses.v6-64':
		'單一子網路常用的 {addrP64} 區塊，包含 {addrV64Power} 個位址，是全部 IPv4 位址的 {addrV64Spaces} 倍。',
	'addresses.v6-all': 'IPv6 一共有 {addrV6Power} 個位址，寫成十進位就是 {addrV6Total}。',
	'addresses.v6-handed': '到目前為止，各註冊機構只分配了其中的 {addrV6Handed}。',
	'addresses.v6-imagine': '兩者的差距大得很難想像。',
	'addresses.transition': '從 IPv4 到 IPv6 的轉換仍在進行。',
	'addresses.capable':
		'截至 {addrV6End}的 {addrV6Days} 天裡，APNIC Labs 測試的上網人口中，有 {addrV6World} 能使用 IPv6。',
	'addresses.nobody': '但光有位址，還不能讓人上網。'
};

export const scenes: Catalog['narrative']['scenes'] = {
	ipv4: '鏡頭從地球移到立在它旁邊太空中的一個方格。一條線從方格左上角開始填滿它，來回折疊，同時一個計數器跑到所有 IPv4 位址的總數。接著這條線以較粗略的方式畫出，穿過一格格較小的方格，每一格是一個位址區塊。',
	reserved:
		'方格依位址的用途上色。大部分供公開使用。上方、中線右側的一大塊是群播，旁邊角落那一塊保留供未來使用，較小的方塊是私有網路、迴路與「這個網路」。',
	registries:
		'方格的區塊依 IANA 分配的順序填滿，從 1990 年代初期到 IANA 用盡為止，起初以灰色表示個別組織，之後以五個區域註冊機構的顏色表示。接著方格顯示今天各部分由哪個註冊機構持有。',
	uneven:
		'所有註冊給美國持有者的位址以藍色凸顯，占方格的一大部分。在其中，美國國防部的整個區塊與許多較小的部分變成深色。',
	holders:
		'圖中標出 Apple 名下的一個大型位址區塊。散布各處的越南位址區塊依序亮起，再按位址總數排成一個正方形，面積比 Apple 的單一區塊略小。接著畫面把巴基斯坦、奈及利亞、孟加拉和衣索比亞的位址合在一起，排成更小的正方形，最後並列 Amazon 和英國的位址區塊。',
	exhaustion:
		'IANA 分配出的最後五個區塊被框起來，每個註冊機構一個，並標出各自開始限量分配、或分配出最後位址的年份。仍未分配的少數位址亮起。接著私有範圍亮起，鏡頭放大到其中之一，一直到一個家用網路的單一位址：一台路由器與三個裝置。',
	ipv6: '所有 IPv4 位址的方格縮小到一個更大方格的角落，那是 IPv6 的一個區塊，接著又縮進越來越大的方格，直到抵達整個 IPv6，一個 IPv4 空間已經小到完全看不見。',
	'ipv6-adoption':
		'鏡頭回到地球，各國依能使用 IPv6 的網際網路使用者比例上色：法國與印度很高，非洲大部分地區很低。接著顏色淡去，世界上的人們再次出現。'
};

export const info: readonly InfoSection[] = [
	{
		id: 'divide-addresses',
		title: '所有 IPv4 位址的地圖',
		blocks: [
			{
				p: 'IPv4 位址是一個 {addrBits} 位元的數字，通常寫成四個從 0 到 255 的數字。總共有 {addrPower32} 個：{addrTotal}。'
			},
			{
				p: '方格容納全部位址，每個位址一個位置，排在一條 {addrOrder} 階的希爾伯特曲線上：一條穿過 {addrSide} × {addrSide} 個位置、從不跳躍的線。把位址當作一個整數來讀，就是它在線上的位置。0.0.0.0 在左上角，255.255.255.255 在右上角。由於線從不跳躍，開頭位元相同的一個位址區塊會是一個緊密的形狀：{addrBlock} 個位址的區塊（/8）是一個正方形，前綴位元數為偶數的每個區塊也都是。位元數為奇數的區塊，則是兩個並排的正方形。'
			},
			{
				p: '我們沒有儲存任何位址。任何位址的位置都可以由算術得出，頁面會以我們資料處理中的測試點核對。顏色來自註冊機構的一張表，每 {addrCell} 個位址（一個 /16）的區塊一個數值，也就是遠看時最小的方格。在這樣的方格內，表格說明有多少位址屬於各個類別、註冊機構或國家，但沒有說明它們位於何處；方格內的比例，畫成依曲線順序填滿其中的一部分。'
			}
		]
	},
	{
		id: 'divide-addresses-kinds',
		title: '位址的用途',
		blocks: [
			{
				p: 'IANA 維護一份特殊用途位址的登記表，由標準（RFC）訂定。有重疊時，以最具體的項目為準。我們另加上 IANA 自己的表格所保留的 /8 區塊：群播，以及以前的 E 類（[IANA 特殊用途登記表](source:iana-ipv4-special-registry)、[IANA IPv4 位址空間](source:iana-ipv4-address-space)）。'
			},
			{
				table: [
					['群播，224.0.0.0/4：一個傳送者，多個接收者', '{addrMulticast}'],
					['保留供未來使用，240.0.0.0/4（以前的 E 類）', '{addrFuture}'],
					['私有網路：10.0.0.0/8、172.16.0.0/12、192.168.0.0/16', '{addrPrivate}'],
					['「這個網路」，0.0.0.0/8', '{addrThisNetwork}'],
					['迴路，127.0.0.0/8：電腦連到自己', '{addrLoopback}'],
					['電信級 NAT 共用，100.64.0.0/10', '{addrShared}'],
					['鏈路本地，169.254.0.0/16', '{addrLinkLocal}'],
					['文件與效能測試用', '{addrDocumentation}'],
					['所有不供公開使用的位址', '{addrNotPublic}']
				]
			},
			{
				p: '這占所有位址的 {addrNotPublicShare}。其餘的位址，包括註冊給持有者的 {addrRegistered} 個，以及由註冊機構（{addrRirReserved} 個保留、{addrFree} 個尚未分配）與 IANA（{addrIanaHeld} 個）保有的少量位址，都供公開使用。公開不代表已使用：沒有任何來源統計使用中的位址。'
			},
			{
				sources: ['iana-ipv4-special-registry', 'iana-ipv4-address-space']
			}
		]
	},
	{
		id: 'divide-addresses-history',
		title: '空間是如何分配的',
		blocks: [
			{
				p: 'IANA 以每個 {addrBlock} 個位址的 /8 區塊分配這個空間。它的表格為每個區塊標註從 {addrHistoryFirst} 到 {addrHistoryLast} 的日期。有 {addrLegacy} 個區塊在區域註冊機構成立之前，就分給個別組織或為它們而分配；如今大多由某個註冊機構管理。{addrToRegistries} 個區塊分給五個註冊機構。{addrReservedBlocks} 個保留（[IANA IPv4 位址空間](source:iana-ipv4-address-space)）。'
			},
			{
				p: '歷史畫面採用 IANA 記載的日期。部分早期區塊在登記前就已經有人使用。註冊機構的紀錄也未必保留原始日期，因為區塊轉手後，日期可能更新為移轉日。'
			},
			{
				p: '各註冊機構今天（{addrDate}）持有的位址，依它們公布的檔案計算。已註冊是指已配置或指派給持有者（[ARIN](source:arin-delegated-extended-2026-12-16)、[RIPE NCC](source:ripencc-delegated-extended-2026-12-16)、[APNIC](source:apnic-delegated-extended-2026-12-16)、[LACNIC](source:lacnic-delegated-extended-2026-12-16)、[AFRINIC](source:afrinic-delegated-extended-2026-12-16)）。'
			},
			{
				table: [
					['ARIN，北美', '{addrRegistryArin}'],
					['RIPE NCC，歐洲、中東與中亞', '{addrRegistryRipencc}'],
					['APNIC，亞太地區', '{addrRegistryApnic}'],
					['LACNIC，拉丁美洲與加勒比海', '{addrRegistryLacnic}'],
					['AFRINIC，非洲', '{addrRegistryAfrinic}']
				]
			},
			{
				p: '遠看時，每個 {addrCell} 個位址的區塊，顯示持有其中大部分位址的註冊機構的顏色。'
			},
			{
				sources: [
					'arin-delegated-extended-2026-12-16',
					'ripencc-delegated-extended-2026-12-16',
					'apnic-delegated-extended-2026-12-16',
					'lacnic-delegated-extended-2026-12-16',
					'afrinic-delegated-extended-2026-12-16'
				]
			}
		]
	},
	{
		id: 'divide-addresses-uneven',
		title: '依國家統計的註冊',
		blocks: [
			{
				p: '註冊機構的每筆紀錄都註明持有者的國家。我們把每個國家已註冊的位址相加：有 {addrCountries} 個經濟體擁有位址。美國的持有者有 {addrUs} 個，占所有已註冊位址的 {addrUsShare}。換算為每人 {addrUsPerPerson} 個；全世界則是每人 {addrWorldPerPerson} 個，人口採用聯合國的 2026 年數字（[UN World Population Prospects 2024](source:un-wpp-2024-countries)）。'
			},
			{
				p: '國家是持有者註冊的地方，不是位址使用的地方，也不是使用這些位址的人所在的地方。許多奈及利亞人透過註冊在別處的位址上網，而且許多人共用一個位址。一個非常小的經濟體，可能因為有公司在那裡註冊而每人擁有許多位址；塞席爾就是一例，所以我們不呈現這類地方的每人數值。'
			},
			{
				p: '美國國防部（多筆註冊紀錄）：ARIN 把它們歸在同一個持有者識別碼下，包含四個註冊者的紀錄：DNIC（國防部的網路資訊中心）、HEADQU-3（陸軍）、NNICN-1（海軍）與 UNOC（海軍陸戰隊）。它們合計持有 {addrDod} 個位址，其中包括 {addrDodWhole} 個完整的 /8 區塊。只有整個美國與中國比它多；即使只計 DNIC 本身的紀錄也是如此。我們在註冊機構的查詢服務（RDAP）中逐一檢查了其中 {addrDodChecked} 筆紀錄，包括其中每一個完整區塊（[RDAP 查詢](source:rir-rdap-2026-12-17)）。'
			},
			{
				sources: ['un-wpp-2024-countries', 'rir-rdap-2026-12-17']
			}
		]
	},
	{
		id: 'divide-addresses-holders',
		title: '一家公司與整個國家',
		blocks: [
			{
				p: '註冊機構的檔案為每筆紀錄提供一個不透明的識別碼。依其格式，識別碼相同的所有紀錄，都註冊給同一個持有者。我們加總每個識別碼的位址，並在註冊機構的查詢服務（RDAP）中查詢最大的 {addrHoldersChecked} 個：最大的紀錄、每一筆完整 /8 區塊的紀錄，以及隨機抽取的幾筆。只有在所有樣本一致時，或像國防部那樣樣本指向同一組織的不同部分時，我們才列出持有者的名稱。各國總數取自同一天的同一批檔案，所以兩邊都是「已註冊」，沒有別的意思。'
			},
			{
				table: [
					['Apple Inc.，{addrAppleBlock} 與小區塊，全部紀錄皆已檢查', '{addrApple}'],
					['越南所有持有者', '{addrVn}'],
					['巴基斯坦、奈及利亞、孟加拉與衣索比亞所有持有者', '{addrFour}'],
					['Amazon，ARIN 的兩筆持有者紀錄，至少', '{addrAmazon}'],
					['英國所有持有者', '{addrGb}']
				]
			},
			{
				p: '越南和接下來四個經濟體的位址區塊散布在圖上各處。為了方便比較，畫面把各區塊合併成正方形，移到 Apple 的單一區塊旁邊。正方形面積代表實際位址數量，移動後的位置只為方便閱讀。'
			},
			{
				p: '畫面只比較 Apple 持有的一個 /8 區塊，表格則加計名下其他小區塊。依 {addrDate}的登記資料，Apple 持有的全部位址比越南多 {addrAppleMore} 個。Amazon 的數字是下限，尚有其他紀錄未計入，包括在其他註冊機構登記的位址。這些位址服務的客戶遍及多國。'
			},
			{
				p: '一些著名的早期區塊已經易手。General Electric 的 3.0.0.0/8 區塊如今屬於 Amazon，MIT、DuPont、Merck 與美國郵政署的區塊也有一大部分屬於 Amazon。我們只列出註冊機構今天所列的持有者（[轉移紀錄](source:rir-transfer-logs-2026-12-17)）。'
			},
			{
				sources: ['rir-transfer-logs-2026-12-17']
			}
		]
	},
	{
		id: 'divide-addresses-exhaustion',
		title: '用盡，與共用',
		blocks: [
			{
				p: 'IANA 的未分配位址池在 {addrOutIana} 用盡，當天它分配出最後五個區塊，每個註冊機構一個（[NRO](source:nro-2011-ipv4-free-pool-depleted)）。之後各註冊機構依各自的宣布，陸續達到自己的極限：'
			},
			{
				table: [
					['APNIC 進入最後一個 /8；每個會員最多一個 /22', '{addrOutApnic}'],
					['RIPE NCC 開始使用最後一個 /8', '{addrOutRipenccLast}'],
					['LACNIC 進入最後一個 /10', '{addrOutLacnicLast}'],
					['ARIN 分配出其位址池的最後位址', '{addrOutArin}'],
					['AFRINIC，耗盡第一階段', '{addrOutAfrinic1}'],
					['RIPE NCC 進行最後一次 /22 配置', '{addrOutRipenccOut}'],
					['AFRINIC，耗盡第二階段', '{addrOutAfrinic2}'],
					['LACNIC 保留其最後一個區塊', '{addrOutLacnicOut}']
				]
			},
			{
				p: '來源：[APNIC](source:apnic-2011-final-8)、[RIPE NCC 2012](source:ripencc-2012-last-8)、[LACNIC 2014](source:lacnic-2014-last-10)、[ARIN](source:arin-2015-free-pool-zero)、[AFRINIC](source:afrinic-ipv4-exhaustion-page)、[RIPE NCC 2019](source:ripencc-2019-run-out)、[LACNIC 2020](source:lacnic-2020-last-block)。限量分配不代表歸零：{addrDate}，各註冊機構仍列出 {addrFree} 個未分配的位址，占全部的 {addrFreeShare}。如今位址主要透過持有者之間的轉移流動（[Geoff Huston，2026](source:huston-ip-addresses-2025)）。'
			},
			{
				p: '透過網路位址轉換（NAT），多台裝置可以共用一個公開位址。不同家庭或辦公室可以重複使用同一批私有位址（共 {addrPrivate} 個）。網路業者也能在內部重複使用 {addrSharedPrefix} 這段共用位址。圖中的家用網路 {addrHomeNetwork}、路由器和三台裝置都是示例。'
			},
			{
				sources: [
					'nro-2011-ipv4-free-pool-depleted',
					'apnic-2011-final-8',
					'ripencc-2012-last-8',
					'lacnic-2014-last-10',
					'arin-2015-free-pool-zero',
					'afrinic-ipv4-exhaustion-page',
					'ripencc-2019-run-out',
					'lacnic-2020-last-block',
					'huston-ip-addresses-2025'
				]
			}
		]
	},
	{
		id: 'divide-addresses-ipv6',
		title: 'IPv6 的規模',
		blocks: [
			{
				p: '一個 IPv6 位址有 {addrV6Bits} 位元。總共有 {addrV6Power} 個：{addrV6Total}。也就是全部 IPv4 的 {addrV6SpacesPower} = {addrV6Spaces} 倍。這裡所有數字都是精確的；頁面以任意長度的整數計算它們。'
			},
			{
				p: 'IPv6 區塊依固定的位元數命名。一個 {addrP96} 留下 {addrBits} 個自由位元：位址數與全部 IPv4 相同。一個 {addrP80} 可容納 {addrV80Spaces} 個這樣的空間。一個 {addrP64} 有 {addrV64Power} = {addrV64} 個位址，是全部 IPv4 的 {addrV64Spaces} 倍；單一網路無論裝置多少，通常都會分到一個 {addrP64}。'
			},
			{
				p: '畫面無法畫出這些：從 {addrP80} 起，一個完整的 IPv4 空間就比一個像素還小。它呈現能畫出的幾步，其餘的只說出名稱。'
			},
			{
				p: '並非每個位址都可以使用。全球單播位址只來自 {addrV6Unicast}，占整個空間的八分之一。依 {addrDate} 的檔案計算，各註冊機構已把全部 IPv6 的 {addrV6Handed} 註冊給持有者（[IANA IPv6 位址空間](source:iana-ipv6-address-space)）。這是配置，不是使用：大量註冊無法說明有多少人透過 IPv6 上網。'
			},
			{
				sources: ['iana-ipv6-address-space']
			}
		]
	},
	{
		id: 'divide-addresses-adoption',
		title: '誰能使用 IPv6',
		blocks: [
			{
				p: 'APNIC Labs 在網路廣告中放入一個小測試，每天數以百萬計。瀏覽器會擷取測試物件。「具備 IPv6 能力」是指受測使用者中，瀏覽器擷取到只能經由 IPv6 取得之物件的比例。各經濟體的結果依 APNIC 對網際網路使用者的估計加權，所以世界數值 {addrV6World} 是對網際網路使用者的估計，不是對所有人，也不是流量的比例（[APNIC 的測量方式](source:apnic-ipv6-method-2025)）。'
			},
			{
				p: '地圖使用從 {addrV6Start} 到 {addrV6End} 的 {addrV6Days} 天。在那之後的幾天，中國的測量出現問題：在樣本仍然很大的情況下，它的比例在兩週內急遽下降，我們無法解釋原因。下一個同樣長度的期間，世界數值為 {addrV6Later}（[APNIC Labs](source:apnic-labs-ipv6-2026-11-15)）。'
			},
			{
				p: '{addrV6Economies} 個經濟體中，有 {addrV6LowSample} 個在這段期間的樣本太少，數值並不可靠；俄羅斯人口眾多，樣本卻只有 {addrV6RussiaSamples} 個。它們都標示為不確定。APNIC 沒有數值的地方，地圖顯示為沒有資料，而不是零。'
			},
			{
				p: '資料：{addrV6Attribution}，允許在註明出處下再利用。'
			},
			{
				sources: ['apnic-ipv6-method-2025', 'apnic-labs-ipv6-2026-11-15', 'apnic-labs-ipv6-2026-12-15']
			}
		]
	},
	{
		id: 'divide-addresses-sources',
		title: '位址資料及其限制',
		blocks: [
			{
				p: 'IANA 登記表：CC0 1.0。APNIC、LACNIC 與 AFRINIC 的統計：可自由下載與使用。RIPE NCC 允許其資料在未經修改的情況下用於教育用途；因此本頁面只呈現總和（依每 65,536 個位址的區塊、類別、註冊機構與國家），以及我們檢查過的持有者區塊，不呈現紀錄本身。ARIN 沒有公布其統計的使用條款；我們只呈現總和與少數持有者名稱。IPv6 採用率：{addrV6Attribution}。'
			},
			{
				list: [
					'註冊不等於使用。沒有任何來源統計使用中的位址，而部分已註冊的空間甚至沒有在網際網路的路由系統中宣告。',
					'註冊的國家是持有者的國家，而不是位址或其使用者所在的地方。',
					'持有者紀錄把一個註冊機構註冊給一個持有者的內容歸在一起。一家公司可能在幾個註冊機構有好幾筆紀錄。',
					'遠看時，每個 {addrCell} 個位址的區塊，只顯示占其中最多位址的那一個類別、註冊機構或國家。區塊內的比例依曲線順序畫出；它們在區塊內的真實位置並未呈現。',
					'仍未分配的位址極少，所以遠看時，每個 {addrCell} 個位址的區塊只要含有任何未分配位址，就會整塊標示。',
					'IANA 區塊表中的日期用於呈現歷史。它不一定是區塊首次使用的日期。'
				]
			},
			{
				p: '以 scripts/part-08/prepare_ipv4.py 與 build_addresses.py，依 {addrDate} 的檔案製作，並於 {addrChecked} 檢查。'
			},
			{
				sources: ['natural-earth-admin0-50m']
			}
		]
	}
];
