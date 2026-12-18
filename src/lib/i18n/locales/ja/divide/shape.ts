/** Japanese text of Part 08, Scene 04, "The shape of the Internet" (インターネットの形). */
import type { Catalog, InfoSection } from '../../../types';

export const ui: Catalog['ui'] = {
	'shape.figure.neighbors': 'Googleの主要ネットワークの接続先',
	'shape.figure.neighbors.note': 'CAIDAの公開経路データで確認できた直接の接続先',
	'shape.figure.networks': '表示しているネットワーク',
	'shape.figure.networks.note': 'CAIDAの公開経路データに含まれるネットワークのうち',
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

	// The map of networks in Explore (`tour/network-explore.ts`, `ui/NetworkFinder.svelte`).
	'explore.networks': 'ネットワークの地図',
	'views.topology': 'ネットワークとそのつながり',
	'view.network-map': 'すべてのネットワーク',
	'view.network-map.about':
		'点1つが公開経路データで観測された自律システム（AS）を表します。直接つながるASを近くに配置した図で、点の間隔は地理的な距離や遅延とは無関係です。点を選ぶと接続先を確認できます。',
	'view.network-map.about.chosen':
		'表示中のリンクのうち、選んだネットワークにつながるものが強調され、ほかのネットワークは薄くなります。Escキーで選択を解除できます。',
	'network.find': 'ネットワークを探す',
	'network.list': 'ネットワーク',
	'network.search': 'AS番号または名前',
	'network.count': { other: '{n}件のネットワーク' },
	'network.some': 'ツアーで紹介したネットワークです。ほかのネットワークはAS番号や名前で検索できます。',
	'network.nothing': 'この地図には、その番号や名前のネットワークはありません。',
	'network.closeList': '一覧を閉じる',
	'network.close': 'ネットワークの詳細を閉じる',
	'network.number': 'AS番号',
	'network.country': '登録国・地域',
	'network.country.none': '記載なし',
	'network.country.note': '登録先と設備の所在地は異なる場合があります。設備は世界各地に置けます。',
	'network.organization': '組織',
	'network.google': 'Googleが自社のものとして挙げているネットワークの1つです。',
	'network.links': '接続先のネットワークとCAIDAが推定した関係',
	'network.counts': 'CAIDAのデータでは、プロバイダー{providers}、顧客{customers}、ピア{peers}です。',
	'network.shown': '全{all}件のうち{shown}件を表示しています。完全な一覧はCAIDAが保有しています。',
	'network.provider': 'プロバイダー（推定）',
	'network.customer': '顧客（推定）',
	'network.peer': 'ピア（推定）',
	'network.path': 'Googleの主要ネットワークからの経路の例',
	'network.path.self': 'これがGoogleの主要ネットワークです。',
	'network.path.longer': 'ここに描いたリンクだけでは、CAIDAのデータにある最短経路よりも長くなります。',
	'network.path.none': 'ここに描いたリンクだけでは、Googleの主要ネットワークからたどり着けません。',
	'network.path.note':
		'公開経路データから求めた経路です。実際の通信がこの経路を通るとは限りません。データにない接続もあります。',
	'network.snapshot': 'AS間の関係は{date}時点のCAIDAのデータ、AS名はレジストリの登録名です。',
	'network.notes': 'このデータについて',
	'network.credits': 'クレジット'
};

// \u2060 (word joiner, invisible) keeps 約 with its number in one piece, where Chrome would break the line.
export const cues: Catalog['narrative']['cues'] = {
	'shape.website': 'google.comを開くと、まずプロバイダーのネットワークにリクエストが届きます。',
	'shape.network': 'Googleが運営する複数のネットワークのうち、中心となるのが{as}です。',
	'shape.as': '共通の方針で通信経路を決めるネットワークやその集まりを、自律システム（AS）と呼びます。',
	'shape.many': '約{count}の自律システムが経路情報を交換し、インターネットをつないでいます。',
	'shape.link': '1本の線は、2つのネットワークが経路情報を直接交換する関係を表します。',
	'shape.anchor': '各点は登録国に置いています。設備の所在地とは異なる場合があります。',
	'shape.neighbors': {
		other: '公開経路データからは、{count}のネットワークとの直接接続が確認できます。'
	},
	'shape.not-cable': '線が表すのは経路情報の交換です。ケーブルの本数や通信量は読み取れません。',
	'shape.two':
		'このデータでは、Cloudflare、Amazon、Microsoft、Metaはいずれもリンク2本先です。ここではLumenを経由する例を示します。',
	'shape.unseen':
		'公開データの観測地点から見えない接続もあります。線がないからといって、直接つながっていないとは限りません。',
	'shape.ring':
		'Googleの主要ネットワークからリンク2本以内にあるのは、起点を含めて{count}のネットワーク。全体の{share}です。',
	'shape.all': '{month}の公開経路データでは、合計{count}のネットワークが観測されました。',
	'shape.registered': {
		other: '登録国ごとにまとめて表示しています。地図上に配置できないネットワークが{count}あります。'
	},
	'shape.question': '地図を外し、つながりだけを見ると、どんな形になるでしょうか。',
	'shape.answer': 'インターネットは、数多くのネットワークが互いにつながってできています。',
	'shape.layout':
		'直接つながるネットワークが近くに集まるように配置しました。点の間隔は地理的な距離や遅延とは無関係です。',
	'shape.google':
		'Googleが中心近くにあるのは接続先が多いためです。通信量は反映していません。同じ距離か、さらに中心に近いネットワークはほかにも{count}あります。'
};

export const scenes: Catalog['narrative']['scenes'] = {
	'shape-google':
		'カメラが地球全体から米国の中央部へ降りてくる。小さなラベルにgoogle.comとあり、それが輪に囲まれた1つのオレンジ色の点に置き換わる。点には、Googleとそのネットワーク番号のラベルが付いている。その周りに円が現れ、中にはつながった点がいくつかあり、外へ線が出ている。ルーターを持つ1つのネットワークが、ほかのネットワークとつながっている様子を描いた図である。',
	'shape-neighbours':
		'Googleの点から、近くにあるLumenというラベルの点へ、青い弧が1本伸びる。続いて弧が増える。10本、50本、そしてGoogleの直接の隣接ネットワークすべてへ。その間にカメラは上昇し、地球全体が見えるようになる。弧の多くは北米とヨーロッパで終わり、南米、アフリカ、アジアに届くものもある。接続先の件数が画面に表示され、次第に増えていく。',
	'shape-wider':
		'カメラは米国の中央部に戻る。オレンジ色の線がGoogleからLumenへ、さらにCloudflare、Amazon、MicrosoftとMetaというラベルの4つの点へと続く。どれもGoogleからリンク2本先にある。カメラが再び上昇すると、数万の灰色の点が、国ごとに1つのまとまりとなって現れ、ついにはデータのすべてのネットワークが地球上に並ぶ。表示されるネットワーク数も増えていく。',
	'shape-topology':
		'地球が薄れて白紙になる。点は国を離れて内へ外へと動き、立体的な雲を形づくる。密集した中心があり、その周りに枝やゆるやかな集団があって、細い灰色の線で結ばれている。輪に囲まれたGoogleのオレンジ色の点は、密集した中心に、ほかの多くの点とともにある。',
	'shape-return':
		'ネットワークの雲は地球儀の上に折りたたまれるように戻って薄れ、人々を載せた地球が戻ってくる。'
};

export const info: readonly InfoSection[] = [
	{
		id: 'divide-shape',
		title: 'インターネットの形',
		blocks: [
			{
				p: 'インターネットは1つのネットワークではない。それぞれ独自の事業者が運営する数万のネットワークが、互いにトラフィックを受け渡すことに合意してできている。このシーンは、それらのネットワークと、その間のリンクのうち外から見えるものを描く。どちらも、CAIDAが{shapeMonth}の公開の経路データから推定したものである。'
			},
			{ h: '自律システムとは何か', id: 'divide-shape-as' },
			{
				p: '自律システム（AS）とは、1つのルーティングポリシーの下にあるネットワーク、またはネットワークの集まりである。それぞれに番号がある。ネットワークはBGPというプロトコルで、どのアドレスに到達できるかを互いに伝え合う。1つの会社が複数のASを運営することもあれば、1つのASが多くの会社にサービスを提供することもある。'
			},
			{
				p: '{shapeAsGoogle}はGoogleの主要ネットワークである。レジストリのARINはこれをGoogle LLCに割り当てており（[ARIN](source:arin-rdap-as15169)）、Google自身のピアリングのページもこれを示している（[Google](source:google-peering-infrastructure)）。ただし、これがGoogleのすべてではない。Googleは{shapeGoogleOwn}のネットワークを自社のものとして挙げており（[PeeringDB](source:peeringdb-net-433)）、名前にGoogleを含む組織レコード{shapeGoogleNamedOrgs}件にAS番号が{shapeGoogleNamedAsns}個あり、そのうち{shapeGoogleNamedInGraph}個がこのデータに含まれる。Googleのサービスがすべて{shapeAsGoogle}を通るわけではない。Googleはほかのネットワークの内部にもサーバーを置いており、そこから送られるデータは{shapeAsGoogle}のリンクを一度も通らない。'
			},
			{
				p: '最初の画面で円の中にルーターを描いた図は、考え方を示すスケッチであり、Googleのネットワークを描いたものではない。'
			},
			{ h: 'グラフが示すもの', id: 'divide-shape-graph' },
			{
				p: '各点はひとつのAS、線はCAIDAが経路データから推定したAS間の接続を表す。推定にはIXのルートサーバーから得た情報も使われている。データには{shapeNetworks}のネットワークと{shapeLinks}本のリンクがある。'
			},
			{
				list: [
					'1本の線で結ばれたネットワーク同士が、実際には複数の施設やケーブル、インターネット交換所を介してつながっていることもある。',
					'線からは通信量も速度も遅延もわからない。',
					'CAIDAは顧客とプロバイダーの接続を{shapeLinksCustomer}本、ピア同士の接続を{shapeLinksPeer}本と推定した。後者にはIXのルートサーバー経由でしか確認できない接続も含まれる。契約を直接確認したものではないため、誤分類の可能性がある。',
					'接続先が多くても、大規模なネットワークとは限らず、通信量が多いとも限らない。'
				]
			},
			{
				p: 'このデータで{shapeAsGoogle}のリンクは{shapeGoogleLinks}本ある。ピアへのリンクが{shapeGooglePeers}本、推定された顧客へのリンクが{shapeGoogleCustomers}本（うち{shapeGoogleOwnCustomers}本はGoogleのほかのネットワークへのもの）、アルゴリズムがそのプロバイダーと推定したネットワークへのリンクが{shapeGoogleProviders}本である。この最後のラベルは疑わしい。一部のIXでは、GoogleはそのIX自身のネットワークと、そこからトランジットを買っているかのように接続する（[Google](source:google-peering-options)）。また、推定されたプロバイダー{shapeGoogleProviders}つのうち1つは、オランダに登録されたごく小さなネットワークである。ピアは{shapeGooglePeerCountries}か国に登録されている。'
			},
			{
				p: '隣接ネットワークは、カスタマーコーンの大きい順に現れる。カスタマーコーンとは、あるネットワークの顧客を通じて到達できるネットワークの数で、そのネットワーク自身も含む。Google自身のコーンは{shapeGoogleCone}、このデータで最大のものは{shapeLargestCone}である。'
			},
			{ h: 'リンク2本先', id: 'divide-shape-google' },
			{
				p: 'このデータでは、Cloudflare（{shapeAsCloudflare}）、Amazon（{shapeAsAmazon}）、Microsoft（{shapeAsMicrosoft}）、Meta（{shapeAsMeta}）は、{shapeAsGoogle}の直接の隣接ネットワークではない。どれもリンク2本先にあり、間に入る隣接ネットワークは数多い。Cloudflareは{shapeViaCloudflare}、Amazonは{shapeViaAmazon}、Microsoftは{shapeViaMicrosoft}、Metaは{shapeViaMeta}の隣接ネットワークを経由する。このシーンでは、それぞれについてLumen（{shapeAsLumen}）を通る経路を1つずつ示している。'
			},
			{
				p: 'これは、それらがつながっていないという意味ではない。非公開で接続する2つの大きなネットワークは、互いの間の経路を自分たちとその顧客だけにとどめることが多く、そのリンクは公開の収集点には決して見えない。観測されないことは、接続されていないことと同じではない。データが語るのは、見えたものだけである。'
			},
			{
				p: '{shapeAsGoogle}に直接つながるネットワークは{shapeRing1}ある。起点のGoogleのネットワーク自体も含め、リンク2本以内にあるのは{shapeWithinTwo}で、全体の{shapeWithinTwoShare}にあたる。リンク3本先にはさらに{shapeRing3}あり、{shapeRingFar}はそれより遠い。最も遠いネットワークまではリンク{shapeFarthest}本である。これは観測された接続から求めた最短経路であり、実際の通信経路を示すものではない。'
			},
			{ h: 'リンクの見つけ方', id: 'divide-shape-inference' },
			{
				p: '自発的に協力するネットワークのルーターが、自らの経路を公開の収集点と共有している。CAIDAは、{shapeMonth}初めの{shapeDays}日間に{shapeCollectors}か所の収集点（RouteViewsが{shapeCollectorsRouteviews}か所、RIPE RISが{shapeCollectorsRis}か所）が見た経路を使い、{shapeLookingGlasses}台のIXのルートサーバーが報告するピアリンクを加えた（{shapeLinksExchange}本）。IXのネットワーク{shapeExchangesRemoved}個を取り除き、互いにすべてピアリングしている{shapeClique}の大きなネットワークの集まりから出発して、経路の形から各リンクの種類を推定した。'
			},
			{
				p: '収集点に見えるのは、隣接するネットワークが共有することを選んだ経路だけである。そのため多くのリンク、とくに末端のネットワーク同士のピアリンクが欠けている。どこから見るかで結果がどれだけ変わるかを、私たちは確かめた。{shapeSnapshot}のRouteViewsの収集点1か所では、{shapeRouteviewsNetworks}のネットワークが見えたが、リンクは{shapeRouteviewsLinks}本だけで、CAIDAのデータで経路に見えたリンクの{shapeRouteviewsShare}だった。{shapeAsGoogle}のリンクは{shapeRouteviewsGoogle}本しか見えなかった。そのすべてがCAIDAのリストに含まれていた（[RouteViews](source:routeviews-rib-route-views2-20261201)）。収集点が増えればより多くのリンクが見えるが、すべてが見えることはない。'
			},
			{ h: '地球儀の上でのネットワークの位置', id: 'divide-shape-anchors' },
			{
				p: '地球儀では、ネットワーク番号を保有する組織の登録国ごとに点をまとめた。CAIDAのデータには{shapeAnchorCountries}か国が登場する。各国の点は[Natural Earth](source:natural-earth-countries)の代表地点を中心に円形に配置し、カスタマーコーンが最も大きいネットワークを中央に置いた。登録されているネットワークが多いほど円は大きくなる。米国だけで{shapeUsNetworks}のネットワークがある。'
			},
			{
				p: 'そのため、Google、Lumen、Cloudflare、Amazon、MicrosoftとMetaは、どれも世界中で設備を運用しているにもかかわらず、すべて米国の中央部に置かれる。大陸全体にサービスを提供するネットワークも、1つの国に置かれる。{shapeNoAnchor}のネットワークにはアンカーがない。そのうち{shapeNoOrganisation}は組織レコードがなく、そのほかは、地図が別の国に含めている地域や属領に登録されている。それらは、レイアウトへ移る途中でだけ現れる。'
			},
			{ h: '地理のないレイアウト', id: 'divide-shape-layout' },
			{
				p: 'レイアウトが知っているのはリンクだけで、国は知らない。決まった方法で事前に一度だけ計算したもので、何度計算しても同じ結果になる。'
			},
			{
				list: [
					'リンクが1本しかない{shapeLeaves}のネットワークはいったん除き、残りの{shapeCore}を先に配置する。',
					'最初の配置は、各ネットワークが{shapePivots}の基準ネットワークからどれだけ離れているかで決める。離れ具合は、その間の最短経路に沿ったリンクの数（ASホップ数）で数える。',
					'次に、力学モデルを{shapeLayoutSteps}ステップ計算する。つながったネットワーク同士は引き合い、すべてのネットワークは互いに反発する。このモデルは、密につながったグループを寄せ集める。',
					'リンクが1本しかないネットワークは、それぞれ唯一の隣接ネットワークの近くに置く。',
					'中心からの距離はすべてその平方根に置き換え、密集した中心が開いて見えるようにする。これは表示上の選択であり、データではない。',
					'最後に全体を回転させ、できるだけ地球儀の配置に合わせて、切り替えのときに点が移動する距離を小さくする。'
				]
			},
			{
				p: 'レイアウト上の距離は、地理的な距離でも、遅延でも、トラフィックでもない。点の大きさは、カスタマーコーンの対数に応じて大きくなる。{shapeAsGoogle}が密集した中心にあるのは、そこにある多くのネットワークがつながっているからで、トラフィックが通過するからではない。{shapeCloserThanGoogle}のネットワークが、同じくらいかそれ以上に中心の近くにある。唯一の中心というものはない。'
			},
			{ h: '画質ごとに描くもの', id: 'divide-shape-drawn' },
			{
				p: 'すべてのリンクを描いているわけではなく、このページのファイルはCAIDAのリスト全体を含んでいない。画質「低」では、各ネットワークから、推定されたプロバイダーのうちコーンが最大のものへのリンクを描く（{shapeDrawnTier0}本）。「中」では、推定されたほかのプロバイダーへのリンクを加える（{shapeDrawnTier1}本）。「高」では、経路の中に見えたピアリンクのうちカスタマーコーンがどちらも{shapeDrawnPeerCone}以上のネットワークを含む2つのネットワークの間のもの、{shapeAsGoogle}のリンク、示した経路のリンクを加える（{shapeDrawnTier2}本）。合わせて{shapeLinks}本のうち{shapeDrawnLinks}本である。IXのルートサーバーからしか知られていないピアリンクは描かず、{shapeDrawnNone}のネットワークには描かれたリンクが1本もない。自由に探索するときにネットワークを選ぶと、これらのリンクでつながる隣接ネットワークが、CAIDAによるすべての隣接ネットワークの数と並べて表示される。完全なリストはCAIDAのものである（下記参照）。'
			},
			{ h: '限界', id: 'divide-shape-limits' },
			{
				list: [
					'公開の経路収集点に集まった{shapeDays}日分の記録に、IXのルートサーバーからの情報を加えた。それでも、非公開の接続や社内の接続、末端のネットワーク同士のピア接続には把握できないものが多い。',
					'関係の種類は推定であり、誤っているものもある。',
					'地球儀上のアンカーは説明のためのものである。登録は所在地ではない。',
					'ここでは、互いに接続しているネットワークが近くに集まりやすいように配置した。計算方法が変われば、図の形も変わる。',
					'登録が示すのは誰が番号を保有しているかであり、誰がネットワークを運用しているか、その上で何が動いているかではない。'
				]
			},
			{ h: 'データと引用', id: 'divide-shape-citation' },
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
				p: '[RouteViews](https://www.routeviews.org/)と[RIPE RIS](https://www.ripe.net/analyse/internet-measurements/routing-information-service-ris/)の経路データを含む。[CAIDA’s Acceptable Use Agreement](source:caida-public-aua)の下で使用。レイアウト、アンカー、現れる順序、リンクの選択は私たちによるものであり、CAIDAのリンクから計算した{shapeAsGoogle}の周りの輪も同様である。CAIDAはこのページを承認していない。'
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
