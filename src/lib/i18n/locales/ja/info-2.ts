import type { InfoSection } from '../../types';

/** Notes panel, second part: who is using the Internet. */
export const info2: readonly InfoSection[] = [
	{
		id: 'users',
		title: '誰が使っているのか',
		blocks: [
			{
				p: 'ここでは7種類の統計を順に紹介する。各統計の合計を100等分し、機器間通信の割合がごく小さい場合は1,000等分した。図の各単位は次の値を表す。'
			},
			{
				table: [
					['人1人', '世界の人口の1%'],
					['ハードディスク1台、「世界」', '世界のモバイル接続の1%'],
					['ハードディスク1台、「ベルギー、SIM」', 'ベルギーのSIMカードの1%'],
					['ブロック1個、「ベルギー、データ」', 'ベルギーのモバイルデータの0.1%'],
					['ハードディスク1台、「ウェブページ」', 'Cloudflareが受け取ったHTMLページのリクエストの1%'],
					['ハードディスク1台、「全HTTPリクエスト」', 'Cloudflareが受け取った全HTTPリクエストの1%'],
					['ハードディスク1台、「AIクローラー」', 'AIクローラーによるリクエストの1%']
				]
			},
			{
				p: '全体が切り替わる間、単位はいったん閉じて1枚の無地の板になる。それぞれの全体は互いに無関係だからである。1人がSIMカードを2枚持つことも、1枚も持たないこともある。1つの接続が大量のデータを送ることも、何も送らないこともある。1つのリクエストが取ってくるのは、数バイトのこともあれば映画1本のこともある。'
			},
			{ h: '推計、モデル、測定' },
			{
				list: [
					'推計値。世界のネット利用者数（ITU）やモバイル回線数（Ericsson）には、報告された数値に加え、報告のない部分を補う推計が含まれる。',
					'測定：規制当局が事業者から集めるベルギーのSIMカードとモバイルデータ、およびCloudflareが数えるリクエスト。リクエストが人によるものか機械によるものかは観測されていない。ルールとモデルで判定している。',
					'モデル：接続されたすべてのモノの数。これはこの注記の中でだけ触れる。'
				]
			},
			{ h: '2種類の機械' },
			{
				p: 'モバイル回線に接続する機器の例には、自動車、計量器、カメラなどがある。Ericssonは対象機器の詳しい内訳を公表していない。一方、ウェブ上のボットはページなどを自動で取得するプログラムである。機器の接続数とボットのリクエスト件数とでは対象も単位も異なるため、両者の割合を合計したり直接比較したりすることはできない。'
			},
			{ h: 'なぜどれもインターネットトラフィック全体には当てはまらないのか' },
			{
				p: '冒頭の{annual}は通信量の推計値である。一方、利用者数、回線数、リクエスト件数の比率から通信量の内訳はわからない。ここで通信量の割合を示したのはベルギーのモバイル通信だけである。'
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
				p: 'Ericssonによる2026年12月時点の推計は、モバイル回線契約が{usersMobileConnectionsPersonalCount}件、携帯電話網を使うIoT機器の接続が約{usersMobileConnectionsMachinesCount}件である。両者が重複しないと仮定して合計すると、IoT機器の割合は約{usersMobileConnectionsMachines}になる。これは当サイトの試算である（[Ericsson、回線契約](source:ericsson-mobility-report-nov-2026-devices)、[Ericsson、IoT接続](source:ericsson-iot-outlook-nov-2026)）。'
			},
			{
				p: '回線契約は人の数ではない。2回線を持つ人は多く、1回線を共有する人もいれば、もう使われていない回線もある。タブレットやモバイルルーターも含まれる。'
			},
			{
				p: 'Ericssonの表で、モバイル回線契約からスマートフォン、タブレット、パソコン、ルーターの分を除くと、残りは{usersOtherSubscriptionsCount}件にすぎない。ただし、IoT機器の接続と回線契約の一部が重複している可能性は否定できない。'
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
				p: 'Cloudflareは、ウェブサイトとその訪問者の間に立つ大規模なネットワークを運営している。同社はリクエストを人とボットに分類している。以下は、2025年1月1日から12月2日までのHTMLページへのリクエスト全体に占める割合である（[Cloudflare、2025年](source:cloudflare-radar-2025-year-in-review-bots)）。'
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
			{ h: '57%と約30%は何を集計した数字か' },
			{
				p: 'Cloudflareが2025年に公表した2つの統計は、集計の対象が異なる。片方はHTMLページへのリクエスト、もう片方は全HTTPリクエストを対象とする。集計期間も異なる可能性があり、数え方の違いでどれだけ差が生じたかはわからない。'
			},
			{
				p: 'ブラウザーは通常、HTMLのほかに画像、フォント、プログラムなども個別にリクエストする。ボットはHTMLだけを取得することも多い。HTMLページに関する統計では、Cloudflareが公表したボット3分類の割合を合計すると{usersMachinesPages}で、100件中およそ57件にあたる。一方、全HTTPリクエストに関する統計では約{usersAllRequestsMachines}と報告されている（[Cloudflare、2025年7月](source:cloudflare-who-is-crawling-2025)）。'
			},
			{
				p: '後者は概算で、Cloudflareは「約30%」とだけ記し、集計期間は明示していない。2025年7月は記事の公開時期である。残りの{usersAllRequestsPeople}を人によるリクエストとした。'
			},
			{
				p: 'どちらもリクエスト件数の割合であり、訪問者数や通信量の割合を表すものではない。また、どちらもウェブ全体には当てはまらない。Cloudflareに見えるのは自社の顧客のウェブサイトだけだからである。他社は別のウェブサイトを見て別の割合を公表しており、その多くは何を数えているかを正確には述べていない。'
			},
			{
				p: 'ウィキペディアとその姉妹プロジェクトは、同じ問いについてオープンデータを公開している。2026年7月から11月までのページビューのうち、{usersWikimediaPeople}は自動化されたものと判定されなかった。サイトも年も方法も異なるので、これは裏付けではなく、もう1つの例である（[Wikimedia](source:wikimedia-pageviews-api)）。'
			},
			{ h: 'AIクローラー', id: 'users-crawlers' },
			{
				p: 'ここでは、2025年7月までの12か月間にCloudflareが観測したAIクローラーのリクエストを100台のハードディスクで表し、公表された用途に基づいて分類した（[Cloudflare、2025年8月](source:cloudflare-crawl-to-click-2025)）。'
			},
			{
				table: [
					['モデルの学習のため', '{usersCrawlerPurposeTraining}'],
					['検索のため', '{usersCrawlerPurposeSearch}'],
					['利用者の操作に応じた取得', '{usersCrawlerPurposeUserAction}']
				]
			},
			{
				p: '最後のグループには、利用者の質問に答えるためにAIアシスタントがその場でページを取得する場合などが含まれる。'
			},
			{
				list: [
					'Cloudflareは、クローラー運営者の公表情報や業界資料を基に用途を推定した。取得後のページが実際にどう使われたかを追跡したわけではない。',
					'名乗らないクローラーは含まれていない。GooglebotとBingbotも、AIのためにも収集しているが、除外されている。',
					'この2つを含めた場合、Cloudflareは2026年6月の学習の割合を{usersTraining2026}としている。全体が異なるので、この差から割合が減少したとはいえない（[Cloudflare、2026年](source:cloudflare-content-independence-2026)）。',
					'Fastlyは2026年5月のAIボットによるリクエストのうち{usersUserActionFastly}を「AI fetchers」に分類した。この分類は、Cloudflareの「利用者の操作に応じた取得」と厳密には一致しない（[Fastly](source:fastly-ai-traffic-2026-06)）。'
				]
			}
		]
	}
];
