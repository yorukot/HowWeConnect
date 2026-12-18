import type { InfoSection } from '../../types';

/** Notes panel, second part: who is using the Internet. */
export const info2: readonly InfoSection[] = [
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
