/** Japanese text of Part 08, Scene 05, "4,294,967,296", and the IPv6 map. */
import type { Catalog, InfoSection } from '../../../types';

export const ui: Catalog['ui'] = {
	// Numbers beside the picture.
	'addresses.figure.placed': '曲線上のアドレス',
	'addresses.figure.not-public': '一般利用の対象外',
	'addresses.figure.not-public-share': 'IPv4アドレス全体に占める割合',
	'addresses.figure.given': 'IANAが割り振った/8ブロック',
	'addresses.figure.registry-arin': 'ARIN、北米',
	'addresses.figure.registry-ripencc': 'RIPE NCC、欧州・中東・中央アジア',
	'addresses.figure.registry-apnic': 'APNIC、アジア太平洋',
	'addresses.figure.registry-lacnic': 'LACNIC、中南米・カリブ',
	'addresses.figure.registry-afrinic': 'AFRINIC、アフリカ',
	'addresses.figure.us': '米国の保有者の登録分',
	'addresses.figure.us-share': '登録済みアドレス全体に占める割合',
	'addresses.figure.dod': '米国防総省、複数の登録記録',
	'addresses.figure.apple': 'Apple Inc.の全登録分',
	'addresses.figure.vn': 'ベトナムの全登録分',
	'addresses.figure.four': '4か国の全登録分',
	'addresses.figure.amazon': 'Amazonの登録分の下限（2件分）',
	'addresses.figure.gb': '英国の全登録分',
	'addresses.figure.free': 'レジストリにまだ残る空きアドレス',
	'addresses.figure.private': '異なるネットワークで再利用できるプライベートアドレス',
	'addresses.figure.spaces': '正方形に入るIPv4アドレス全体の何倍か',
	'addresses.figure.v6-world': '世界：IPv6を使えるインターネット利用者',
	// Names in the picture.
	'networks.addresses-first': '0.0.0.0',
	'networks.addresses-last': '255.255.255.255',
	'networks.addresses-public': '一般利用向け',
	'networks.addresses-multicast': 'マルチキャスト',
	'networks.addresses-future': '将来用に予約',
	'networks.addresses-private': 'プライベートネットワーク',
	'networks.addresses-loopback': 'ループバック',
	'networks.addresses-this': '「このネットワーク」',
	'networks.addresses-shared': 'キャリアグレードNATで共有',
	'networks.addresses-legacy': '個々の組織へ',
	'networks.addresses-arin': 'ARIN',
	'networks.addresses-ripencc': 'RIPE NCC',
	'networks.addresses-apnic': 'APNIC',
	'networks.addresses-lacnic': 'LACNIC',
	'networks.addresses-afrinic': 'AFRINIC',
	'networks.addresses-us': '米国',
	'networks.addresses-dod': '米国防総省',
	'networks.addresses-apple': 'Apple、{addrAppleBlock}',
	'networks.addresses-vn': 'ベトナムの全ブロックの合計',
	'networks.addresses-four': '4か国の全ブロックの合計',
	'networks.addresses-amazon': 'Amazon',
	'networks.addresses-gb': '英国',
	'networks.addresses-out-arin': 'ARIN：在庫枯渇、{addrOutArinYear}年',
	'networks.addresses-out-ripencc': 'RIPE NCC：最後の割り振り、{addrOutRipenccOutYear}年',
	'networks.addresses-out-apnic': 'APNIC：{addrOutApnicYear}年から配分を制限',
	'networks.addresses-out-lacnic': 'LACNIC：最後のブロック、{addrOutLacnicOutYear}年',
	'networks.addresses-out-afrinic': 'AFRINIC：{addrOutAfrinic1Year}年から配分を制限',
	'networks.illustrative-addresses-home': '家庭内ネットワークの例',
	'networks.addresses-device-0': 'ルーター、192.168.1.1',
	'networks.addresses-device-1': 'ノートパソコン',
	'networks.addresses-device-2': 'スマートフォン',
	'networks.addresses-device-3': 'テレビ',
	'networks.addresses-v4': 'IPv4全体',
	'networks.addresses-v6-fr': 'フランス\n{addrV6Fr}',
	'networks.addresses-v6-in': 'インド\n{addrV6In}',
	'networks.addresses-v6-tw': '台湾\n{addrV6Tw}',
	'networks.addresses-v6-ng': 'ナイジェリア\n{addrV6Ng}',
	'networks.addresses-v6-et': 'エチオピア\n{addrV6Et}',
	'networks.addresses-v6-ru': 'ロシア\nサンプルが少ない',
	'atlas.ipv6.title': 'インターネット利用者のうちIPv6を使える人の割合',
	'atlas.ipv6.unit': '{value}%',
	'atlas.ipv6.few': 'サンプルが少ない',
	'atlas.ipv6.note': '(C) APNIC Pty/Ltd'
};

// \u2060 (word joiner, invisible) keeps 約, が and を with their number and 正方形 in one piece, where Chrome would break the line.
export const cues: Catalog['narrative']['cues'] = {
	'addresses.need': 'ネットワークは、IPアドレスを手がかりにパケットの送り先を判断します。',
	'addresses.count': '[[{addrTotal}]]',
	'addresses.exist': 'IPv4アドレスの総数です。',
	'addresses.curve':
		'{addrPower32}個のアドレスを番号順に並べ、1本の線で正方\u2060形を埋めました。連続するアドレスが隣り合うので、{addrBlock}個ずつのブロックも正方\u2060形になります。',
	'addresses.public': 'ただし、すべてをインターネット上で自由に使えるわけではありません。',
	'addresses.reserved':
		'全体の{addrNotPublicShare}は、内部ネットワーク、マルチキャスト、機器内の通信、将来の利用などのために確保されています。',
	'addresses.history':
		'{addrHistoryFirst}から{addrHistoryLast}にかけて、IANAはアドレスを{addrBlock}個単位で割り振りました。当初は個々の組織に、のちに5つの地域レジストリに割り振りました。',
	'addresses.registries':
		'今は地域ごとにレジストリがアドレスを管理しています。登録されたアドレスがすべて使用中とは限りません。',
	'addresses.uneven': '登録されたアドレスの分布には、地域によって大きな偏りがあります。',
	'addresses.us':
		'登録済みアドレスの{addrUsShare}\u2060を米国の組織などが保有しています。米国では1人あたり{addrUsPerPerson}個、世界平均は{addrWorldPerPerson}個です。',
	'addresses.dod':
		'米国防総省の登録分を合計すると{addrDod}個。国別の合計がこれを超えるのは、米国と中国だけです。',
	'addresses.question': '1社が国全体より多くのIPv4アドレスを持つことはあるでしょうか。',
	'addresses.apple':
		'Appleに登録された{addrAppleBlock}の1ブロックだけで、人口{addrVnPeople}人のベトナムの登録総数をわずかに上回ります。',
	'addresses.four':
		'このブロックは、パキスタン、ナイジェリア、バングラデシュ、エチオピアの登録総数も上回ります。4か国の人口は合わせて{addrFourPeople}人です。',
	'addresses.amazon': 'Amazonの登録分は少なくとも{addrAmazonLarge}個。英国の登録総数を上回ります。',
	'addresses.out': '新たに割り振れるアドレスがなくなると、どうなるでしょうか。',
	'addresses.pools':
		'IANAは{addrOutIana}に最後のブロックを配りました。各レジストリは{addrOutFirst}から配分を制限し、最後のレジストリは{addrOutLast}に最後のブロックを予約しました。',
	'addresses.sharing': 'ひとつのアドレスを複数の機器で共有する方法があります。',
	'addresses.nat':
		'プライベートアドレスは別の家庭でも繰り返し使えます。この例では、家庭内の機器がルーターを通じて1つのグローバルアドレスを共有しています。',
	'addresses.v6': 'IPv6のアドレスは{addrV6Bits}ビットです。',
	'addresses.v6-96':
		'IPv4の全アドレスを収めたこの正方形は、IPv6の小さなブロック{addrP96}ひとつ分にすぎません。',
	'addresses.v6-80': '{addrP80}のブロックには、この正方\u2060形が{addrV80Spaces}個入ります。',
	'addresses.v6-64':
		'ひとつのネットワークによく使われる{addrP64}には、{addrV64Power}個のアドレスが入ります。IPv4全体の{addrV64Spaces}倍です。',
	'addresses.v6-all': 'IPv6全体では{addrV6Power}、つまり{addrV6Total}個のアドレスです。',
	'addresses.v6-handed': '地域レジストリがこれまでに割り振ったのは、全体の{addrV6Handed}です。',
	'addresses.v6-imagine': 'その差は、想像しにくいほどです。',
	'addresses.transition': 'IPv6への移行は今も続いています。',
	'addresses.capable':
		'{addrV6End}までの{addrV6Days}日間に、APNIC Labsが測定した利用者のうち{addrV6World}\u2060が、IPv6を使えました。',
	'addresses.nobody': 'ただ、アドレスを用意するだけでは、通信は始まりません。'
};

export const scenes: Catalog['narrative']['scenes'] = {
	ipv4: 'カメラは地球から、その横の宇宙に立つ正方形へ移る。1本の線が正方形の左上の角から折り返しながら正方形を埋めていき、カウンターがIPv4アドレスの総数まで増えていく。次に線は粗く描かれ、小さな正方形の格子を通る。小さな正方形はそれぞれ、アドレスの1つのブロックである。',
	reserved:
		'正方形は、アドレスの用途ごとに色分けされる。大部分は一般利用向けである。上部の中央より右にある大きな正方形はマルチキャスト、その隣の角にあるのは将来の利用のために予約された部分で、小さな正方形はプライベートネットワーク、ループバック、「このネットワーク」である。',
	registries:
		'正方形のブロックが、IANAが配った順に埋まっていく。1990年代初めからIANAの在庫が尽きるまで、はじめは個々の組織を表す灰色で、その後は5つの地域レジストリの色で埋まる。次に、現在どのレジストリが各部分を持っているかが示される。',
	uneven:
		'米国の保有者に登録されたものすべてが青く浮かび上がる。正方形の大きな部分である。その中で、米国防総省のブロック全体と多数の小さな断片が暗くなる。',
	holders:
		'Appleの1つのブロックが、1つの正方形として浮かび上がる。ベトナムの多数の小さなブロックが正方形のあちこちで光り、Appleのブロックの横に、同じ数のアドレスの1つの正方形としてまとめられる。大きさはほぼ同じである。次に、パキスタン、ナイジェリア、バングラデシュ、エチオピアを合わせたものについても同じことが起こり、より小さな正方形になる。続いて、Amazonのブロックが英国のブロックの横に並ぶ。',
	exhaustion:
		'IANAが最後に配った5つのブロックが、レジストリごとに1つずつ縁取られ、それぞれが配分の制限を始めた年、または最後のアドレスを配った年が添えられる。まだ空いている少数のアドレスが光る。次にプライベートアドレスの範囲が光り、カメラはその1つに寄って、ある家庭のネットワークの個々のアドレスまで近づく。ルーターと3台の機器である。',
	ipv6: 'IPv4アドレスすべてを表す正方形が縮んで、より大きな正方形、つまりIPv6の1つのブロックの隅に収まり、さらに次々と大きな正方形の隅に収まっていく。やがてIPv6全体に達すると、IPv4の空間1つは小さすぎて見えなくなる。',
	'ipv6-adoption':
		'カメラは地球に戻る。国々は、インターネット利用者のうちIPv6を使える人の割合で色分けされる。フランスとインドでは高く、アフリカの多くでは低い。その後色は薄れ、世界の人々がふたたび現れる。'
};

export const info: readonly InfoSection[] = [
	{
		id: 'divide-addresses',
		title: 'すべてのIPv4アドレスの地図',
		blocks: [
			{
				p: 'IPv4アドレスは{addrBits}ビットの数で、ふつうは0から255までの4つの数で書かれる。その数は{addrPower32}個、つまり{addrTotal}個である。'
			},
			{
				p: '正方形はそのすべてを、1つのアドレスに1つの位置を与えて収めている。位置は次数{addrOrder}のヒルベルト曲線の上にある。これは{addrSide} × {addrSide}の位置を、一度も飛ばずに通る1本の線である。アドレスを1つの整数として読んだ値が、線に沿った位置になる。0.0.0.0は左上、255.255.255.255は右上にある。線が飛ばないので、先頭のビットが共通するアドレスのブロックは、まとまった形になる。{addrBlock}個のブロック（/8）は正方形であり、プレフィックスのビット数が偶数のブロックはすべて正方形になる。ビット数が奇数のブロックは、2つの正方形を並べた形になる。'
			},
			{
				p: 'アドレスは1つも保存していない。どのアドレスがどこにあるかは計算で決まり、ページはそれを私たちのデータ作業のテスト点と照合している。色は、レジストリの1つの表から来ている。この表は、{addrCell}個のアドレス（/16）のブロックごとに1つの値を持つ。これは遠くから見える最小の正方形である。そうした正方形の中について、表は種類、レジストリ、国ごとにいくつのアドレスがあるかを示すが、それがどこにあるかは示さない。正方形の中の割合は、曲線の順に埋めた一部分として描いている。'
			}
		]
	},
	{
		id: 'divide-addresses-kinds',
		title: 'アドレスの用途',
		blocks: [
			{
				p: 'IANAは、標準（RFC）で定められた特別な用途のアドレスの登録簿を管理している。これらが重なる場合は、最も限定的な項目が優先される。私たちはこれに、IANA自身の表が予約している/8ブロック、つまりマルチキャストと旧クラスEを加えている（[IANAの特別用途アドレス登録簿](source:iana-ipv4-special-registry)、[IANAのIPv4アドレス空間](source:iana-ipv4-address-space)）。'
			},
			{
				table: [
					['マルチキャスト、224.0.0.0/4：1つの送信元から多数の受信先へ', '{addrMulticast}'],
					['将来の利用のために予約、240.0.0.0/4（旧クラスE）', '{addrFuture}'],
					['プライベートネットワーク：10.0.0.0/8、172.16.0.0/12、192.168.0.0/16', '{addrPrivate}'],
					['「このネットワーク」、0.0.0.0/8', '{addrThisNetwork}'],
					['ループバック、127.0.0.0/8：コンピューターが自分自身と通信する', '{addrLoopback}'],
					['キャリアグレードNATで共有、100.64.0.0/10', '{addrShared}'],
					['リンクローカル、169.254.0.0/16', '{addrLinkLocal}'],
					['文書用とベンチマーク用', '{addrDocumentation}'],
					['一般利用の対象外の合計', '{addrNotPublic}']
				]
			},
			{
				p: 'これはアドレス全体の{addrNotPublicShare}である。残り、つまり保有者に登録された{addrRegistered}個と、レジストリ（予約{addrRirReserved}個、空き{addrFree}個）とIANA（{addrIanaHeld}個）が持つわずかな分は、一般利用向けである。一般利用向けであっても、使われているとは限らない。使用中のアドレスを数えている出典はない。'
			},
			{
				sources: ['iana-ipv4-special-registry', 'iana-ipv4-address-space']
			}
		]
	},
	{
		id: 'divide-addresses-history',
		title: 'アドレス空間はどう配られたか',
		blocks: [
			{
				p: 'IANAは、この空間を{addrBlock}個のアドレスからなる/8ブロックで配った。IANAの表では、各ブロックに{addrHistoryFirst}から{addrHistoryLast}までの日付がある。{addrLegacy}個のブロックは、地域レジストリができる前に、個々の組織に、またはその組織のために配られた。その多くは現在、レジストリが管理している。{addrToRegistries}個は5つのレジストリに渡った。{addrReservedBlocks}個は予約されている（[IANAのIPv4アドレス空間](source:iana-ipv4-address-space)）。'
			},
			{
				p: '歴史の図はIANAの日付を使っている。最も古いブロックでは、IANAの表の日付が、そのブロックが最初に使われた時期より後のことがある。レジストリ自身の記録にある日付も、きれいな歴史ではない。移転の後は、移転の日付になっていることがある。'
			},
			{
				p: '各レジストリが現在（{addrDate}）持っているもの。各レジストリが公開しているファイルから数えた。登録済みとは、保有者に割り振りまたは割り当てがされていることを意味する（[ARIN](source:arin-delegated-extended-2026-12-16)、[RIPE NCC](source:ripencc-delegated-extended-2026-12-16)、[APNIC](source:apnic-delegated-extended-2026-12-16)、[LACNIC](source:lacnic-delegated-extended-2026-12-16)、[AFRINIC](source:afrinic-delegated-extended-2026-12-16)）。'
			},
			{
				table: [
					['ARIN、北米', '{addrRegistryArin}'],
					['RIPE NCC、欧州・中東・中央アジア', '{addrRegistryRipencc}'],
					['APNIC、アジア太平洋', '{addrRegistryApnic}'],
					['LACNIC、中南米・カリブ', '{addrRegistryLacnic}'],
					['AFRINIC、アフリカ', '{addrRegistryAfrinic}']
				]
			},
			{
				p: '遠くから見ると、{addrCell}個のアドレスの各ブロックは、その大部分を持つレジストリの色になる。'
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
		title: '国ごとの登録',
		blocks: [
			{
				p: 'レジストリの各記録には、保有者の国が記されている。私たちは国ごとに登録アドレスを合計した。登録アドレスを持つのは{addrCountries}の国・地域である。米国の保有者は{addrUs}個を持ち、これは登録アドレス全体の{addrUsShare}にあたる。1人あたりでは{addrUsPerPerson}個、世界全体では{addrWorldPerPerson}個である。人口は国際連合による2026年の値を使った（[UN World Population Prospects 2024](source:un-wpp-2024-countries)）。'
			},
			{
				p: 'ここでいう国とは、保有者が登録されている国である。アドレスが使われている場所でも、それを使う人々がいる場所でもない。ナイジェリアの多くの人は、ほかの場所で登録されたアドレスを通してインターネットにつながり、多くの人が1つのアドレスを共有している。ごく小さな国・地域では、企業がそこに登録されているために、1人あたりのアドレスが多くなることがある。セーシェルがその例である。そのため、そうした場所については1人あたりの値を示していない。'
			},
			{
				p: '米国防総省（複数の登録記録）：ARINはこれらを1つの保有者識別子の下にまとめており、記録の登録者は4つある。DNIC（国防総省のネットワーク情報センター）、HEADQU-3（陸軍）、NNICN-1（海軍）、UNOC（海兵隊）である。合わせて{addrDod}個のアドレスを持ち、その中には丸ごとの/8ブロック{addrDodWhole}個が含まれる。これより多いのは米国全体と中国だけであり、DNIC自身の記録だけを数えてもそれは変わらない。私たちは記録のうち{addrDodChecked}件を、レジストリの照会サービス（RDAP）で1件ずつ確認した。丸ごとのブロックはすべてその中に含まれる（[RDAPによる照会](source:rir-rdap-2026-12-17)）。'
			},
			{
				sources: ['un-wpp-2024-countries', 'rir-rdap-2026-12-17']
			}
		]
	},
	{
		id: 'divide-addresses-holders',
		title: '1つの企業と国全体',
		blocks: [
			{
				p: 'レジストリのファイルは、各記録に不透明な識別子を付けている。ファイル形式の定めにより、同じ識別子を持つ記録は、すべて同じ保有者に登録されている。私たちは識別子ごとにアドレスを合計し、上位{addrHoldersChecked}件をレジストリの照会サービス（RDAP）で調べた。調べたのは、最大の記録、丸ごとの/8ブロックの記録すべて、そして無作為に選んだいくつかの記録である。保有者の名前を挙げるのは、すべてのサンプルが一致する場合、または国防総省のように、それらが1つの組織の各部分を指している場合だけである。国の合計も同じ日の同じファイルから出しているので、比べる両側はどちらも「登録」であり、それ以上のものではない。'
			},
			{
				table: [
					['Apple Inc.の全登録分（{addrAppleBlock}と小規模なブロック）', '{addrApple}'],
					['ベトナムのすべての保有者', '{addrVn}'],
					['パキスタン、ナイジェリア、バングラデシュ、エチオピアのすべての保有者', '{addrFour}'],
					['Amazonの登録分の下限（ARINの保有者記録2件）', '{addrAmazon}'],
					['英国のすべての保有者', '{addrGb}']
				]
			},
			{
				p: '図で比較するのは、Appleに登録された17.0.0.0/8の1ブロックである。ベトナムの登録分と、4か国の登録分は、それぞれ各地に散らばるブロックを合計し、同じ面積の正方形にまとめてこのブロックの横に並べた。正方形の位置に意味はない。'
			},
			{
				p: '表のAppleの合計には小さなブロックも含めている。{addrDate}の登録データでは、この合計がベトナムの登録総数を{addrAppleMore}個上回る。Amazonについては、ほかのレジストリでの登録分などを加えていないため、掲載した値は下限である。Amazonのアドレスは多くの国の顧客に使われている。'
			},
			{
				p: '有名な初期のブロックの中には、持ち主が変わったものがある。General Electricの3.0.0.0/8ブロックは現在Amazonのものであり、MIT、DuPont、Merck、米国郵政公社のブロックのかなりの部分も同様である。私たちは、現在レジストリが名前を挙げている保有者だけを名指ししている（[移転記録](source:rir-transfer-logs-2026-12-17)）。'
			},
			{
				sources: ['rir-transfer-logs-2026-12-17']
			}
		]
	},
	{
		id: 'divide-addresses-exhaustion',
		title: '枯渇と共有',
		blocks: [
			{
				p: 'IANAの在庫は{addrOutIana}に尽きた。この日、IANAは最後の5つのブロックを、各レジストリに1つずつ配った（[NRO](source:nro-2011-ipv4-free-pool-depleted)）。その後、各レジストリはそれぞれの限界に達した。各レジストリの発表によれば、次のとおりである。'
			},
			{
				table: [
					['APNICが最後の/8に到達。1会員あたり最大/22', '{addrOutApnic}'],
					['RIPE NCCが最後の/8に入る', '{addrOutRipenccLast}'],
					['LACNICが最後の/10に到達', '{addrOutLacnicLast}'],
					['ARINが在庫の最後のアドレスを配る', '{addrOutArin}'],
					['AFRINIC、枯渇フェーズ1', '{addrOutAfrinic1}'],
					['RIPE NCCが最後の/22を割り振る', '{addrOutRipenccOut}'],
					['AFRINIC、枯渇フェーズ2', '{addrOutAfrinic2}'],
					['LACNICが最後のブロックを予約', '{addrOutLacnicOut}']
				]
			},
			{
				p: '出典：[APNIC](source:apnic-2011-final-8)、[RIPE NCC、2012年](source:ripencc-2012-last-8)、[LACNIC、2014年](source:lacnic-2014-last-10)、[ARIN](source:arin-2015-free-pool-zero)、[AFRINIC](source:afrinic-ipv4-exhaustion-page)、[RIPE NCC、2019年](source:ripencc-2019-run-out)、[LACNIC、2020年](source:lacnic-2020-last-block)。配分の制限は、ゼロを意味しなかった。{addrDate}の時点で、レジストリはなお{addrFree}個のアドレスを空きとして記載しており、これは全体の{addrFreeShare}にあたる。現在、アドレスは主に保有者間の移転によって動いている（[Geoff Huston、2026年](source:huston-ip-addresses-2025)）。'
			},
			{
				p: '多くの機器は、ネットワークアドレス変換（NAT）によって1つのグローバルアドレスを共有している。プライベートアドレスの範囲（{addrPrivate}個）は、別々の家庭やオフィスのネットワークで繰り返し利用できる。共有アドレスの範囲{addrSharedPrefix}は、プロバイダーのネットワークの内部で再利用されている。画面の家庭のネットワーク{addrHomeNetwork}と、そのルーターと3台の機器は、架空のものである。'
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
		title: 'IPv6の規模',
		blocks: [
			{
				p: 'IPv6アドレスは{addrV6Bits}ビットである。その数は{addrV6Power}個、つまり{addrV6Total}個である。これはIPv4全体の{addrV6SpacesPower} = {addrV6Spaces}倍にあたる。ここの数はすべて正確な値であり、ページは任意の桁数の整数で計算している。'
			},
			{
				p: 'IPv6のブロックは、固定されたビットの数で呼ばれる。{addrP96}は{addrBits}ビットを自由に残し、IPv4全体と同じ数のアドレスを持つ。{addrP80}にはそれが{addrV80Spaces}個入る。{addrP64}は{addrV64Power} = {addrV64}個のアドレスを持ち、これはIPv4全体の{addrV64Spaces}倍である。1つのネットワークには、機器がどれほど少なくても、ふつう{addrP64}が割り当てられる。'
			},
			{
				p: '画面ではこれを描けない。{addrP80}から先では、IPv4空間全体が1ピクセルより小さくなる。画面は描ける段階だけを示し、ほかの段階は名前で示している。'
			},
			{
				p: 'すべてのアドレスが使えるわけではない。グローバルユニキャストアドレスは{addrV6Unicast}、つまり空間の8分の1からしか取られない。レジストリは、IPv6全体の{addrV6Handed}を保有者に登録している。これは{addrDate}のファイルから数えた値である（[IANAのIPv6アドレス空間](source:iana-ipv6-address-space)）。これは割り振りであって、使用ではない。登録が多くても、IPv6でインターネットにつながる人の数については何もわからない。'
			},
			{
				sources: ['iana-ipv6-address-space']
			}
		]
	},
	{
		id: 'divide-addresses-adoption',
		title: 'IPv6を使えるのは誰か',
		blocks: [
			{
				p: 'APNIC Labsは、オンライン広告に小さなテストを組み込んでいる。その数は毎日数百万件にのぼる。ブラウザーはテスト用のオブジェクトを取得する。「IPv6対応」とは、テストを受けた利用者のうち、IPv6でしか存在しないオブジェクトをブラウザーが取得した人の割合である。国・地域ごとの結果は、APNICによるインターネット利用者の推計で重み付けされている。そのため世界の値{addrV6World}は、インターネット利用者についての推計であり、すべての人についての値ではなく、トラフィックの割合でもない（[APNICの測定方法](source:apnic-ipv6-method-2025)）。'
			},
			{
				p: '地図は{addrV6Start}から{addrV6End}までの{addrV6Days}日間を使っている。その後の数日間に、中国の測定値がおかしくなった。サンプルは多いままなのに、その割合が2週間にわたって急落したのである。私たちにはその理由を説明できない。同じ長さの次の期間では、世界の値は{addrV6Later}になる（[APNIC Labs](source:apnic-labs-ipv6-2026-11-15)）。'
			},
			{
				p: '{addrV6Economies}の国・地域のうち{addrV6LowSample}は、この期間のサンプルが少なすぎて信頼できなかった。ロシアも、人口が多いのにサンプルは{addrV6RussiaSamples}件しかなかった。これらは不確かなものとして示している。APNICに値がない場所は、地図ではゼロではなく「データなし」として示す。'
			},
			{
				p: 'データ：{addrV6Attribution}。出典を示せば再利用が認められている。'
			},
			{
				sources: ['apnic-ipv6-method-2025', 'apnic-labs-ipv6-2026-11-15', 'apnic-labs-ipv6-2026-12-15']
			}
		]
	},
	{
		id: 'divide-addresses-sources',
		title: 'アドレスのデータとその限界',
		blocks: [
			{
				p: 'IANAの登録簿：CC0 1.0。APNIC、LACNIC、AFRINICの統計：自由にダウンロードして使用できる。RIPE NCCは、変更しないことを条件に、データの教育目的での使用を認めている。そのためこのページは、合計（65,536個のアドレスのブロックごと、種類ごと、レジストリごと、国ごと）と、私たちが確認した保有者のブロックだけを示し、記録そのものは示していない。ARINは統計の利用条件を公開していない。私たちは合計と少数の保有者名だけを示している。IPv6の普及：{addrV6Attribution}。'
			},
			{
				list: [
					'登録は使用ではない。使用中のアドレスを数えている出典はなく、登録された空間の一部は、インターネットの経路制御システムで経路広告すらされていない。',
					'登録の国は保有者の国であり、アドレスやその利用者がいる場所ではない。',
					'保有者記録は、1つのレジストリが1つの保有者に登録したものをまとめたものである。1つの企業が、複数のレジストリに複数の保有者記録を持つことがある。',
					'遠くから見ると、{addrCell}個のアドレスの各ブロックは、そのアドレスの大部分を占める1つの種類、レジストリ、または国を示す。ブロック内の割合は曲線の順に描いており、ブロック内で実際にどこにあるかは示していない。',
					'まだ空いているアドレスはごくわずかなので、遠くから見ると、空きを少しでも含む{addrCell}個のブロックは、ブロック全体に印が付く。',
					'歴史にはIANAのブロック表の日付を使っている。それは必ずしも、ブロックが最初に使われた日ではない。'
				]
			},
			{
				p: '{addrDate}のファイルから、scripts/part-08/prepare_ipv4.pyとbuild_addresses.pyで作成し、{addrChecked}に確認した。'
			},
			{
				sources: ['natural-earth-admin0-50m']
			}
		]
	}
];
