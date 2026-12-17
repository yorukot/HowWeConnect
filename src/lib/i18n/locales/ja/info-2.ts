import type { InfoSection } from '../../types';

/** Notes panel, second part: what we do online and who is using the Internet. */
export const info2: readonly InfoSection[] = [
	{
		id: 'online',
		title: 'オンラインで何をしているか',
		blocks: [
			{
				p: 'ここからハードディスクはテラバイトではなく割合を表す。モバイルで100 GBをダウンロードしたと考える。100台のハードディスクのそれぞれが、その1%にあたる。'
			},
			{
				p: '100 GBは例であり、最初に示した{annual}の一部ではない。その値は{year}年の全世界のアップロードとダウンロードの推計である。一方、割合は2023年のネットワークの標本によるもので、ダウンロードだけを数えている。両者を掛け合わせても測定に基づく結果にはならないので、私たちはそうしない。'
			},
			{
				table: [
					['報告書', 'Global Internet Phenomena Report'],
					['発行', 'Sandvine、2024年3月'],
					['データの年', '2023年'],
					['割合', '表5、表6、表7'],
					['ダウンロード全体', '表2、表3'],
					['モバイル、加入者1人・1日あたり', '{mobileTotal}'],
					['固定、加入者1人・1日あたり', '{fixedTotal}']
				]
			},
			{ h: '100台をどう割り振るか' },
			{
				p: '割合が整数になることはまれだが、ハードディスクの台数は整数である。まず各グループに、その割合に収まる分の台数を割り当てる。残った台数は、端数の大きいグループから順に1台ずつ割り当てる。これは最大剰余方式で、必ずちょうど100台を使う。'
			},
			{
				p: 'ラベルが示すのは台数ではなく割合なので、両者はわずかに異なることがある。{nameDisneyPlus}はモバイルのダウンロードの{mobileDisneyPlus}を占め、1台を割り当てられている。'
			},
			{ h: 'ストリーミングとその他', id: 'online-streaming' },
			{
				p: 'ここでは報告書がモバイルのダウンロードをコンテンツ別に分類している（表5）。各行は、加入者1人・1日あたりのデータ量、ダウンロード全体に占める割合、報告書に記載された割合を示す。四捨五入すると両者は一致する。'
			},
			{
				table: [
					[
						'オンデマンド配信',
						'{contentOnDemandStreamingVolume}、{contentOnDemandStreaming}（記載値{contentOnDemandStreamingPrinted}）'
					],
					[
						'ファイル配信',
						'{contentFileDeliveryVolume}、{contentFileDelivery}（記載値{contentFileDeliveryPrinted}）'
					],
					[
						'ライブ配信',
						'{contentLiveStreamingVolume}、{contentLiveStreaming}（記載値{contentLiveStreamingPrinted}）'
					],
					['ゲーム', '{contentGamingVolume}、{contentGaming}（記載値{contentGamingPrinted}）'],
					[
						'ビデオ通話',
						'{contentVideoCallsVolume}、{contentVideoCalls}（記載値{contentVideoCallsPrinted}）'
					],
					[
						'ウェブ閲覧',
						'{contentWebBrowsingVolume}、{contentWebBrowsing}（記載値{contentWebBrowsingPrinted}）'
					],
					['メッセージ', '{contentMessagingVolume}、{contentMessaging}（記載値{contentMessagingPrinted}）'],
					['音声通話', '{contentVoiceCallsVolume}、{contentVoiceCalls}（記載値{contentVoiceCallsPrinted}）'],
					['その他すべて', '{contentOtherVolume}、{contentOther}']
				]
			},
			{
				p: 'ストリーミングはオンデマンド配信とライブ配信の合計で、{mobileTotal}のうち{figureStreamingVolume}、つまり{figureStreaming}である。映画やドラマだけではない。報告書によれば、オンデマンド配信が動画アプリだけの合計より大きいのは、主にソーシャルメディアのためである。'
			},
			{
				p: '「その他すべて」は、合計から上の各行を差し引いた残りである。そのほぼすべては報告書にある同名のグループで、報告書はその中身を説明していない。0.01%をはるかに下回る2つのグループも含む。機械同士の通信（68 KB）と、拡張現実・仮想現実（1 KB）である。'
			},
			{
				p: 'この表について、報告書には矛盾がある。付録は同じ数値を同じ順に繰り返しているが、5つのラベルの位置が入れ替わっている。付録ではライブ配信が11%、ファイル配信が7%で、本文の7%と11%とは逆である。付録のラベルは固定ネットワークの表の順に並んでいるので、誤ってそこから写されたものと考えられる。私たちは表5を使う。付録のラベルに従えば、ストリーミングは64%ではなく68%になる。どちらも約3分の2である。'
			},
			{ h: 'アプリ', id: 'online-apps' },
			{
				p: '表7は、モバイルのダウンロード量が多い上位10アプリを挙げている。各行は、加入者1人・1日あたりのデータ量、ダウンロード全体に占める割合、報告書に記載された割合を示す。'
			},
			{
				table: [
					['{nameYoutube}', '{mobileYoutubeVolume}、{mobileYoutube}（記載値{mobileYoutubePrinted}）'],
					['{nameFacebook}', '{mobileFacebookVolume}、{mobileFacebook}（記載値{mobileFacebookPrinted}）'],
					['{nameTiktok}', '{mobileTiktokVolume}、{mobileTiktok}（記載値{mobileTiktokPrinted}）'],
					['{nameInstagram}', '{mobileInstagramVolume}、{mobileInstagram}（記載値{mobileInstagramPrinted}）'],
					['{nameSnapchat}', '{mobileSnapchatVolume}、{mobileSnapchat}（記載値{mobileSnapchatPrinted}）'],
					['{nameNetflix}', '{mobileNetflixVolume}、{mobileNetflix}（記載値{mobileNetflixPrinted}）'],
					[
						'{nameDisneyPlus}',
						'{mobileDisneyPlusVolume}、{mobileDisneyPlus}（記載値{mobileDisneyPlusPrinted}）'
					],
					['{nameWhatsapp}', '{mobileWhatsappVolume}、{mobileWhatsapp}（記載値{mobileWhatsappPrinted}）'],
					['{nameTelegram}', '{mobileTelegramVolume}、{mobileTelegram}（記載値{mobileTelegramPrinted}）'],
					['{nameX}', '{mobileXVolume}、{mobileX}（記載値{mobileXPrinted}）'],
					['その他のすべてのアプリ', '{mobileOtherVolume}、{mobileOther}']
				]
			},
			{
				p: '私たちの割合が記載値より低いのは、すべてのダウンロードに対する割合だからである。{nameYoutube}の{mobileYoutubeVolume}は、モバイルの加入者が1日にダウンロードする{mobileTotal}の{mobileYoutube}にあたる。報告書の値は{mobileYoutubePrinted}である。報告書の割合は約1,130 MBという小さな合計にしか合わず、その合計について報告書は説明していない。'
			},
			{
				p: '記載値がダウンロード全体に対する割合ではありえないことは、報告書自体が示している。10アプリのうち5つはソーシャルメディアで、その記載値を足すと48%になる。一方、ソーシャルメディア全体について報告書が示す値は35%である。'
			},
			{
				p: 'そこで私たちは、記載されたデータ量をダウンロード全体で割る。こうすれば、どのステップでも100%が同じものを意味する。'
			},
			{
				p: '「その他のすべてのアプリ」は、合計から挙げられた10アプリを引いたものである。ソフトウェアが識別できなかったトラフィックも含む。挙げられていないアプリがゼロというわけではない。その量は多くても10位の{mobileXVolume}までである。'
			},
			{ h: 'モバイルのダウンロード量に占める5つのアプリの割合', id: 'online-companies' },
			{
				p: '[Sandvineの2024年版報告書](source:sandvine-gipr-2024-traffic-mix)の表7に載るアプリを2023年の所有企業ごとにまとめた。{nameAlphabet}のアプリで表にあるのは{nameYoutube}だけだ。契約者1人の1日あたりの{mobileYoutubeVolume}を表3の合計約{mobileTotal}で割ると{mobileYoutube}となり、図では四捨五入して{mobileYoutubeRounded}と表示している。'
			},
			{
				table: [
					['{nameMeta}：{nameFacebook}、{nameInstagram}、{nameWhatsapp}', '{figureMetaVolume}、{figureMeta}'],
					['{nameYoutube}（{nameAlphabet}）', '{figureAlphabetVolume}、{figureAlphabet}'],
					['{nameTiktok}（{nameBytedance}）', '{figureBytedanceVolume}、{figureBytedance}'],
					['5つのアプリの合計', '{figureTopCompaniesVolume} ÷ {mobileTotal} = {figureTopCompanies}']
				]
			},
			{
				p: '各社のサービスのうち、個別の通信量が公表されていないものは「その他のアプリ」に含まれる。Google検索や{nameMeta}のMessengerなどがこれにあたる。'
			},
			{
				table: [
					['{nameSnapchat}', '{nameSnap}'],
					['{nameDisneyPlus}', '{nameDisney}'],
					['{nameX}', '{nameXCorp}'],
					['{nameAmazonPrime}（固定ネットワークで記載）', '{nameAmazon}'],
					['{nameXboxLive}（固定ネットワークで記載）', '{nameMicrosoft}']
				]
			},
			{
				p: '{nameNetflix}には親会社がない。{nameTelegram}は非上場のTelegram Group Inc.に属する。所有者は年次報告書、裁判資料、{nameTelegram}についてはそのプライバシーポリシーによる。2023年以降、次の3点が変わった。'
			},
			{
				list: [
					'{nameTiktok}：2026年1月から、米国ではこのアプリを合弁会社が運営している。{nameBytedance}はその19.9%を保有している（[TikTok](source:tiktok-usds-jv-2026)）。',
					'{nameX}：会社は2023年3月に{nameXCorp}となるまでTwitter, Inc.であった。2025年3月にxAIがこれを買収し、2026年2月にはSpaceXがxAIを買収した（[TechCrunch](source:xai-x-merger-2025)、[xAI](source:xai-joins-spacex-2026)）。',
					'{nameDisneyPlus}：{nameDisney}のインド事業は2024年11月に合弁会社へ移った。{nameDisney}はその37%を保有している（[Disney](source:disney-10k-2026)）。'
				]
			},
			{
				p: '報告書には、ブランドごとにすべてのサービスをまとめた表もある（表1）。そこではモバイルトラフィックのうち{nameMeta}が22%、{nameAlphabet}が20%、{nameTiktok}が12%とされている。アップロードを含むかどうかは書かれておらず、尺度も異なるため、両者は混ぜない。'
			},
			{ h: 'モバイルネットワークと固定ネットワーク', id: 'online-networks' },
			{
				p: '100台ずつの2つのグループが比べているのは、場所ではなくネットワークの種類である。Wi-Fiにつながったスマートフォンは固定として数えられる。同じスマートフォンでも5Gでつながれば、自宅にいてもモバイルとして数えられる。'
			},
			{
				table: [
					['{nameNetflix}', 'モバイル{figureNetflixMobile}、固定{figureNetflixFixed}'],
					[
						'{nameFacebook}、{nameTiktok}、{nameInstagram}、{nameSnapchat}の合計',
						'モバイル{figureSocialMobile}、固定{figureSocialFixed}'
					]
				]
			},
			{
				p: 'より多くのアプリを含むソーシャルメディアのカテゴリー全体について、報告書はモバイルで35%、固定ネットワークで18%としている。'
			},
			{
				p: 'どちらも100台だが、データ量は同じではない。固定回線は1日に{fixedTotal}をダウンロードし、{mobileTotal}のモバイル加入者の約9倍にあたる。したがって、割合が大きいほどデータ量が多いとは限らない。{nameFacebook}の割合はモバイルネットワークのほうが大きい（{mobileFacebook}に対し約{fixedFacebook}）が、データ量は固定ネットワークのほうが多い（{mobileFacebookVolume}に対し{fixedFacebookVolume}）。'
			},
			{ p: '固定ネットワークの上位10アプリ（表6）を、上と同じ形式で示す。' },
			{
				table: [
					['{nameYoutube}', '{fixedYoutubeVolume}、{fixedYoutube}（記載値{fixedYoutubePrinted}）'],
					['{nameNetflix}', '{fixedNetflixVolume}、{fixedNetflix}（記載値{fixedNetflixPrinted}）'],
					['{nameFacebook}', '{fixedFacebookVolume}、{fixedFacebook}（記載値{fixedFacebookPrinted}）'],
					['{nameTiktok}', '{fixedTiktokVolume}、{fixedTiktok}（記載値{fixedTiktokPrinted}）'],
					[
						'通信事業者のテレビサービス',
						'{fixedOperatorContentVolume}、{fixedOperatorContent}（記載値{fixedOperatorContentPrinted}）'
					],
					[
						'{nameAmazonPrime}',
						'{fixedAmazonPrimeVolume}、{fixedAmazonPrime}（記載値{fixedAmazonPrimePrinted}）'
					],
					[
						'{nameDisneyPlus}',
						'{fixedDisneyPlusVolume}、{fixedDisneyPlus}（記載値{fixedDisneyPlusPrinted}）'
					],
					['{nameXboxLive}', '{fixedXboxLiveVolume}、{fixedXboxLive}（記載値{fixedXboxLivePrinted}）'],
					['{nameInstagram}', '{fixedInstagramVolume}、{fixedInstagram}（記載値{fixedInstagramPrinted}）'],
					['{nameSnapchat}', '{fixedSnapchatVolume}、{fixedSnapchat}（記載値{fixedSnapchatPrinted}）'],
					['その他のすべてのアプリ', '{fixedOtherVolume}、{fixedOther}']
				]
			},
			{
				p: 'これらの割合は整数のパーセントで示している。報告書は上位3つのデータ量を0.1 GB単位で記載しているため、その割合は0.5ポイント程度の精度でしかわからない。'
			},
			{
				p: '2つのリストに含まれるアプリは同じではない。一方のリストにないアプリは、上位10に入らなかっただけで、ゼロではない。テレビサービスは多くの事業者をまとめたグループで、単一の所有者はいない。{nameAmazonPrime}は動画サービスを指し、会員プログラムのことではない。'
			},
			{
				p: '同じ会社が2026年7月に公表した新しい表でも、固定ネットワークで{nameYoutube}が13%、{nameNetflix}が10%と、ここと同じ値である。アップロードを含むかどうかは書かれていないので、私たちの値の確認にだけ使う（[Via Satellite](source:applogic-gipr-via-satellite-2026)）。'
			},
			{ h: '1本の動画、いくつものラベル' },
			{ p: '{nameInstagram}のリール1本を例にとる。これは次のように数えられる。' },
			{
				table: [
					['アプリケーション', '{nameInstagram}'],
					['企業', '{nameMeta}'],
					['アプリケーションのカテゴリー', 'ソーシャルメディア'],
					['コンテンツのカテゴリー', 'オンデマンド配信'],
					['ネットワーク', '5Gならモバイル、Wi-Fiなら固定']
				]
			},
			{
				p: 'これらは同じデータに対する別々の問いなので、答えを足し合わせてはならない。報告書はリールに触れていない。リールをオンデマンド配信として数えるのは、私たちの解釈である。'
			},
			{ h: '調査によって結果が異なる理由' },
			{
				list: [
					'割る合計が異なる。同じ報告書の中でも、{nameYoutube}の{mobileYoutubeVolume}は、ある合計に対しては{mobileYoutubePrinted}、別の合計に対しては{mobileYoutube}である。',
					'グループの定義が異なる。ベルギーについてのあるモデルでは、定義の違いだけで、メディアがモバイルデータに占める割合が3%にも19%にもなる（[BIPT、2026年](source:bipt-mobile-media-share-2026)）。',
					'同じ動画を別の方法で分類する。Ericssonは{nameInstagram}の動画の一部を、動画ではなくソーシャルネットワーキングとして数えている（[Ericsson、2025年](source:ericsson-short-form-video-2025)）。',
					'測る地点が異なる。フランスのArcepは、データを届けるネットワークごとに数えている。そこでは{nameBytedance}は1.1%にすぎない。{nameTiktok}のトラフィックの大半を他社が届けているからである（[Arcep、2026年](source:arcep-interconnexion-2026)）。',
					'対象とする人、年、通信の方向が異なる。'
				]
			},
			{ p: '割合の比較は、1つの調査の中だけで行うべきである。' }
		]
	},
	{
		id: 'users',
		title: '誰が使っているのか',
		blocks: [
			{
				p: 'このパートでは7つの全体を順に示す。それぞれを100単位に分け、機械の割合がごく小さい場合は1,000単位に分ける。1単位が表すものは次のとおりである。'
			},
			{
				table: [
					['人1人', '世界の人口の1%'],
					['ハードディスク1台、「世界」', '世界のモバイル接続の1%'],
					['ハードディスク1台、「ベルギー、SIM」', 'ベルギーのSIMカードの1%'],
					['ブロック1個、「ベルギー、データ」', 'ベルギーのモバイルデータの0.1%'],
					['ハードディスク1台、「ウェブページ」', 'Cloudflareに要求されたページの1%'],
					['ハードディスク1台、「すべてのファイル」', 'Cloudflareへのすべてのリクエストの1%'],
					['ハードディスク1台、「AIクローラー」', 'AIクローラーによるリクエストの1%']
				]
			},
			{
				p: '全体が切り替わる間、単位はいったん閉じて1枚の無地の板になる。それぞれの全体は互いに無関係だからである。1人がSIMカードを2枚持つことも、1枚も持たないこともある。1つの接続が大量のデータを送ることも、何も送らないこともある。1つのリクエストが取ってくるのは、数バイトのこともあれば映画1本のこともある。'
			},
			{ h: '推計、モデル、測定' },
			{
				list: [
					'推計：インターネットを使う人の数（ITU）と、世界のモバイル接続数（Ericsson）。報告された数値と、誰も報告していない部分の計算を組み合わせている。',
					'測定：規制当局が事業者から集めるベルギーのSIMカードとモバイルデータ、およびCloudflareが数えるリクエスト。リクエストが人によるものか機械によるものかは観測されていない。ルールとモデルで判定している。',
					'モデル：接続されたすべてのモノの数。これはこの注記の中でだけ触れる。'
				]
			},
			{ h: '2種類の機械' },
			{
				p: 'モバイルネットワーク上の機械とは、自動車、メーター、カメラなど、自前の接続を持つモノである。Ericssonは、どれを数えているかを挙げていない。ウェブ上の機械とはボット、つまりウェブサイトにページを要求するプログラムである。その数え方は組織によって異なる。ボットにSIMカードは要らないし、電力メーターはニュースを読まない。2つの割合は足すことも比べることもできない。'
			},
			{ h: 'なぜどれもインターネットトラフィック全体には当てはまらないのか' },
			{
				p: 'パート1の{annual}はデータ量である。人、接続、リクエストの割合は、データ量の割合ではない。ベルギーのデータの割合はデータ量の割合だが、1つの国のモバイルネットワークに限られる。'
			},
			{
				p: '多くのボットは、おそらく{annual}にまったく含まれていない。ITUはデータを加入者の回線で数える。あるデータセンターのボットが別のデータセンターのウェブサイトを読むとき、そうした回線は通らない。これは定義から私たちが導いた結論である。世界のデータのうち機械が動かしている量について、公表された数値は見つからなかった。'
			},
			{ h: '人々', id: 'users-people' },
			{
				p: 'ITUの推計では、{year}年にインターネットを使う人は{usersPeopleOnlineCount}人で、全人口の{usersPeopleOnlineOnline}にあたる。使わない人は約{usersPeopleOfflineCount}人である（[ITU, Facts and Figures 2026](source:itu-ff2026-internet-use)、[ITUのデータ](source:itu-aggregates-nov-2026-people)）。'
			},
			{
				p: '「インターネットを使う」とは、場所や機器を問わず、過去3か月に少なくとも1回インターネットを使ったことを指す。頻度、速度、料金については何も示さない（[ITUのマニュアル](source:itu-hh-manual-2020)）。'
			},
			{
				p: 'この数は年末より前に出された推計である。2023年以降の調査結果を報告しているのは、197の国・地域のうち{usersSurveyed}にすぎない。それ以外について、ITUは回線契約数、料金、所得から計算している。5歳未満の子どもについて尋ねる調査はまれである。'
			},
			{
				p: 'インターネットを使っていないことは、圏外にいることを意味しない。人口の{usersCovered}は、少なくとも3Gの電波が届く場所に住んでいる。所得による差は大きい。'
			},
			{
				table: [
					['高所得国', '{usersOnlineHighIncome}が利用'],
					['高中所得国', '{usersOnlineUpperMiddleIncome}が利用'],
					['低中所得国', '{usersOnlineLowerMiddleIncome}が利用'],
					['低所得国', '{usersOnlineLowIncome}が利用']
				]
			},
			{ h: '接続', id: 'users-connections' },
			{
				p: 'Ericssonは2026年12月時点で、モバイル回線契約を{usersMobileConnectionsPersonalCount}件、機械のモバイル接続を約{usersMobileConnectionsMachinesCount}件と推計している。私たちは両者を足す。すると機械は約{usersMobileConnectionsMachines}を占める（[Ericsson、回線契約](source:ericsson-mobility-report-nov-2026-devices)、[Ericsson、機械](source:ericsson-iot-outlook-nov-2026)）。'
			},
			{
				p: '回線契約は人の数ではない。2回線を持つ人は多く、1回線を共有する人もいれば、もう使われていない回線もある。タブレットやモバイルルーターも含まれる。'
			},
			{
				p: 'Ericssonは、機械がすでに回線契約に含まれているかどうかを述べていない。だが、同社自身の表から、含まれてはいないことがわかる。スマートフォン、タブレット、コンピューター、ルーターを除くと、残る回線契約は{usersOtherSubscriptionsCount}件にすぎない。'
			},
			{
				p: 'この割合は国によって異なる。公式の統計から計算すると、2025年末のドイツでは{usersMachinesGermany}、2026年10月の中国では{usersMachinesChina}である。こうした機械の半数以上は中国にあるので、それ以外の世界での割合は{usersMobileConnectionsMachines}より小さい（[Bundesnetzagentur](source:bnetza-annual-report-2025)、[MIIT](source:miit-monthly-2026-10)）。'
			},
			{
				p: 'Wi-FiやBluetoothだけを使うモノは、ここでの数には含まれていない。接続されたすべてのモノの数については、モデルしかない。モデルは2026年末について{usersThingsIotAnalyticsCount}または{usersThingsEricssonCount}としているが、そのすべてがインターネットにつながっているわけではない（[IoT Analytics](source:iot-analytics-state-of-iot-2026)、[Ericsson](source:ericsson-iot-outlook-nov-2026)）。'
			},
			{ h: '機械はどれだけ送っているか' },
			{
				p: '世界全体についてこの数値を報告しているところはない。Ericssonのモバイルデータの表には、機械の行がない。それはゼロではなく、欠けている数値である。2024年のある報告書は、モバイルネットワークのダウンロードのうち接続されたモノの割合をわずか0.02%としているが、どのモノを数えたかは示していない（[Sandvine](source:sandvine-gipr-2024-iot)）。カードとそのデータ量の公開された集計として私たちが見つけたのは、ベルギーのものだけである。同国の規制当局は、カードの数とそのデータ量の両方を公表している。数値は2024年のもので、割合は私たちの計算である（[BIPT](source:bipt-market-2024)）。'
			},
			{
				table: [
					['機械のSIMカード', '{usersBelgiumSimsMachinesCount}枚、{usersBelgiumSimsMachines}'],
					['その他のSIMカード', '{usersBelgiumSimsPersonalCount}枚、{usersBelgiumSimsPersonal}'],
					['機械のデータ量', '{usersBelgiumDataMachinesCount} GB、{usersBelgiumDataMachines}'],
					['その他のデータ量', '{usersBelgiumDataPersonalCount} GB、{usersBelgiumDataPersonal}'],
					['機械1台あたり（月）', '約{usersDataPerMachine}'],
					['その他のカード1枚あたり（月）', '約{usersDataPerOtherCard}']
				]
			},
			{
				p: 'データ量の割合は、100台のうち1台の3分の1にも満たない。そのため、ここでは各ハードディスクを10個のブロックに分ける。1,000個のブロックのうち3個が機械を表す。'
			},
			{
				p: 'ここでいう機械とは、人の手をほとんど、またはまったく借りずにデータをやり取りする機器である。対象は1つの国の、しかもモバイルネットワークだけである。家庭でWi-Fiにつながるカメラやテレビは含まれない。1年後、規制当局は接続されたモノについてのより広い集計の2024年の値を7%下方修正した。同じ修正を当てはめると、機械のカードの割合は{usersBelgiumRevised}になる（[BIPT、2026年](source:bipt-market-2025)）。'
			},
			{ h: 'ウェブページ', id: 'users-pages' },
			{
				p: 'Cloudflareは、ウェブサイトとその訪問者の間に立つ大規模なネットワークを運営している。同社はリクエストを数え、人と機械に分類している。以下は、2025年1月1日から12月2日までのウェブページへのリクエスト全体に占める割合である（[Cloudflare、2025年](source:cloudflare-radar-2025-year-in-review-bots)）。'
			},
			{
				table: [
					['人', '{usersPageRequestsPeople}'],
					['その他のボット', '{usersPageRequestsOtherBots}'],
					['Googlebot', '{usersPageRequestsGooglebot}'],
					['AIボット', '{usersPageRequestsAiBots}']
				]
			},
			{
				p: '公表された割合はそれぞれ四捨五入されているため、合計すると100.1%になる。ラベルは公表値のままとし、ハードディスクの台数を決めるときは100.1で割る。'
			},
			{
				p: 'Cloudflareは各リクエストに1から99のスコアをつける。30未満なら機械とみなされる。スコアは、ルールと、学習を続けるモデルによって決まる。気づかれなかったボットは人として数えられる。Cloudflareはここで誤判定の率を示していない（[Cloudflareのドキュメント](source:cloudflare-bot-score-docs)）。'
			},
			{
				list: [
					'「その他のボット」は、GooglebotでもなくCloudflareのAIボットのリストにもない機械である。Cloudflareはそれらが何をしているかを述べていない。だからといって、害をなしているとは限らない。',
					'GooglebotはGoogleの検索のためにもAIのためにもページを集めるので、Cloudflareはこれを別に示している。',
					'AIボットは、自ら名乗る名前で識別される。名乗らないものはこのグループに入らない。'
				]
			},
			{ h: '57%と30%がどちらも正しい理由' },
			{
				p: '2つの割合は、同じ会社、同じ年、機械と人を見分ける同じ方法によるものである。違うのは数える対象だけである。'
			},
			{
				p: '1つのページを表示するために、ブラウザーはまずページを、続いてその画像、フォント、プログラムを要求する。そのそれぞれが別々のリクエストである。ボットはページだけを要求することが多い。ページ単位で数えると、機械はリクエストの{usersMachinesPages}、つまり100件中57件を占める。すべてのリクエストで数えると、約{usersAllRequestsMachines}になる（[Cloudflare、2025年7月](source:cloudflare-who-is-crawling-2025)）。'
			},
			{
				p: '2つ目の数値はそれほど正確ではない。Cloudflareは「約30%」と書いており、期間を示していない。人の{usersAllRequestsPeople}は、その残りである。'
			},
			{
				p: 'どちらの数値も、訪問者の割合でもデータ量の割合でもない。また、どちらもウェブ全体には当てはまらない。Cloudflareに見えるのは自社の顧客のウェブサイトだけだからである。他社は別のウェブサイトを見て別の割合を公表しており、その多くは何を数えているかを正確には述べていない。'
			},
			{
				p: 'ウィキペディアとその姉妹プロジェクトは、同じ問いについてオープンデータを公開している。2026年7月から11月までのページビューのうち、{usersWikimediaPeople}は自動化されたものと判定されなかった。サイトも年も方法も異なるので、これは裏付けではなく、もう1つの例である（[Wikimedia](source:wikimedia-pageviews-api)）。'
			},
			{ h: 'AIクローラー', id: 'users-crawlers' },
			{
				p: 'ここでの100台は、2025年7月までの12か月間に、CloudflareのネットワークでAIクローラーが行ったリクエストだけを表す（[Cloudflare、2025年8月](source:cloudflare-crawl-to-click-2025)）。'
			},
			{
				table: [
					['モデルの学習のため', '{usersCrawlerPurposeTraining}'],
					['検索のため', '{usersCrawlerPurposeSearch}'],
					['誰かが質問したため', '{usersCrawlerPurposeUserAction}']
				]
			},
			{
				p: '最後のグループでは、人がアシスタントに質問し、アシスタントが答えるためにページを取ってくる。これは、その時点で人の代わりに動いている機械である。'
			},
			{
				list: [
					'目的は、クローラーの所有者が表明しているものである。ページがその後どう使われるかは測定されていない。',
					'名乗らないクローラーは含まれていない。GooglebotとBingbotも、AIのためにも収集しているが、除外されている。',
					'この2つを含めた場合、Cloudflareは2026年6月の学習の割合を{usersTraining2026}としている。全体が異なるので、これは減少を意味しない（[Cloudflare、2026年](source:cloudflare-content-independence-2026)）。',
					'最後のグループの割合はネットワークによって異なる。競合するFastlyは、2026年5月について{usersUserActionFastly}としている（[Fastly](source:fastly-ai-traffic-2026-06)）。'
				]
			}
		]
	}
];
