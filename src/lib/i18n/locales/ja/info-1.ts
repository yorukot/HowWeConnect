import type { InfoSection } from '../../types';

/** Notes panel, first part: about, sources, methodology and calculations. */
export const info1: readonly InfoSection[] = [
	{
		id: 'about',
		title: 'このページについて',
		blocks: [
			{
				p: 'How We Connectは、日常のインターネット利用がどれほど大きくなったかを示す。公表された1つの数字から出発し、それを大きさをすでに知っているものと比べる。'
			},
			{
				p: 'すべては1つの空間の中で、1つの縮尺で起こる。ハードディスク、台北101、地球と月は、実際の大きさで、互いに実際の距離をおいて置かれている。ここの注記で断らない限り、動くのは視点だけである。'
			},
			{
				p: 'パート2では、同じハードディスクを別の問いに使う。人々は何をダウンロードしているのか。そこではハードディスクはもう大きさの尺度ではない。100台のハードディスクの1台が1%を表す。'
			},
			{
				p: 'パート3では、誰がインターネットを使っているのかを問う。そこではほぼすべてのシーンで、1人の人、1台のハードディスク、1つのブロックが、別の何かの一部を表す。何の一部かは、各シーンの注記に書いてある。'
			},
			{
				p: 'パート4では、台北の集合住宅の一室から海岸まで信号を追う。信号はデータを運ぶ機器を通っていく。島と都市は実在し、通りとネットワークは架空である。'
			},
			{
				p: 'パート5では、海底ケーブルを台湾から深海まで追い、続いてケーブルが全部でどれだけあるかを示す。パート6では、ケーブルの届かない場所を探す。航空機、船、山、そして南極である。'
			},
			{
				p: 'パート7では、宇宙からインターネットを見る。ある1日の運用中の衛星をすべて示し、ネットワークにはなぜこれほど多くの衛星が必要なのかを説明し、ケーブルの中と衛星経由とで光を競走させる。'
			}
		]
	},
	{
		id: 'sources',
		title: 'データの出典',
		blocks: [
			{ p: 'このページの数字はどれも、以下の文書のいずれかによるか、それらから計算したものである。' },
			{ h: 'インターネットトラフィック' },
			{
				sources: [
					'itu-ff2026-pdf',
					'itu-ff2026-internet-traffic-page',
					'itu-aggregates-nov-2026',
					'itu-handbook-2026'
				]
			},
			{ h: '記憶装置' },
			{
				sources: [
					'seagate-barracuda-datasheet-ds2131-2',
					'seagate-barracuda-manual-100804187-rev-h',
					'sata-revision-3-0-gold'
				]
			},
			{ h: '比較に使うもの' },
			{
				sources: [
					'cdc-nchs-body-measurements',
					'nsw-apartment-design-guide-part-4',
					'cvu-taipei-101',
					'chang-taipei-101-structural-slides',
					'nasa-descent-fuel-cruise-altitude',
					'airbus-a320neo',
					'nasa-iss-facts-and-figures'
				]
			},
			{ h: '地球、月と軌道' },
			{
				sources: [
					'nssdca-earth-fact-sheet',
					'nssdca-moon-fact-sheet',
					'nasa-space-place-moon-distance',
					'esa-types-of-orbits',
					'mcdowell-constellations-2026-12-14',
					'space-com-starlink-lowering',
					'newspaceeconomy-constellations-2026',
					'ses-o3b-mpower-factsheet'
				]
			},
			{ h: '地図とネットワーク' },
			{
				sources: [
					'noaa-etopo-2022',
					'natural-earth-vectors',
					'aws-terrain-tiles',
					'nasa-svs-cgi-moon-kit',
					'cables-openstreetmap',
					'cables-noaa',
					'cables-acma',
					'cables-emodnet',
					'cables-british-columbia',
					'geonames',
					'wikipedia-cable-systems',
					'wikidata-place-coordinates'
				]
			},
			{ h: '人々がダウンロードするもの' },
			{
				sources: [
					'sandvine-gipr-2024-traffic-mix',
					'applogic-gipr-via-satellite-2026',
					'ericsson-short-form-video-2025',
					'arcep-interconnexion-2026',
					'bipt-mobile-media-share-2026'
				]
			},
			{ h: 'アプリの所有者' },
			{
				sources: [
					'meta-10k-2023',
					'alphabet-10k-2023',
					'tiktok-scotus-application-2024',
					'snap-10k-2022',
					'netflix-10k-2023',
					'disney-10k-2023',
					'telegram-privacy-2024',
					'x-corp-scotus-2024',
					'amazon-10k-2023',
					'microsoft-ar-2023',
					'tiktok-usds-jv-2026',
					'xai-x-merger-2025',
					'xai-joins-spacex-2026',
					'disney-10k-2026'
				]
			},
			{ h: '人と接続された機械' },
			{
				sources: [
					'itu-ff2026-internet-use',
					'itu-aggregates-nov-2026-people',
					'itu-hh-manual-2020',
					'ericsson-mobility-report-nov-2026-devices',
					'ericsson-iot-outlook-nov-2026',
					'sandvine-gipr-2024-iot',
					'bipt-market-2024',
					'bipt-market-2025',
					'bnetza-annual-report-2025',
					'miit-monthly-2026-10',
					'iot-analytics-state-of-iot-2026'
				]
			},
			{ h: 'ウェブ上のボットとクローラー' },
			{
				sources: [
					'cloudflare-radar-2025-year-in-review-bots',
					'cloudflare-who-is-crawling-2025',
					'cloudflare-bot-score-docs',
					'cloudflare-crawl-to-click-2025',
					'cloudflare-content-independence-2026',
					'fastly-ai-traffic-2026-06',
					'wikimedia-pageviews-api'
				]
			},
			{ h: '家庭の接続' },
			{
				sources: [
					'ieee-802-3',
					'ieee-802-11',
					'rfc-1812',
					'microsoft-wifi-help',
					'fcc-68-500',
					'tripplite-n201',
					'tplink-archer-ax55',
					'cht-wx3400-manual',
					'kbro-wifi-modem',
					'itu-t-g984-1',
					'wikipedia-fttx',
					'ncc-broadband-accounts',
					'cht-hinet-light',
					'building-rule-2021',
					'ncc-fibre-loop-study-2013'
				]
			},
			{ h: '基地局' },
			{
				sources: [
					'ncc-base-stations',
					'ncc-cositing',
					'itu-r-m2412',
					'itu-t-k97',
					'itu-t-k112',
					'itu-t-gstr-tn5g',
					'ericsson-mwo-2025',
					'commons-zhulin-2021'
				]
			},
			{ h: 'プロバイダーとその機器' },
			{
				sources: [
					'cht-20f-2025',
					'itu-t-g984-1-networks',
					'etsi-en-300-119-2',
					'hubersuhner-ngr-900',
					'huawei-ma5800',
					'arista-7800r3',
					'intertubes-2015',
					'wikipedia-opgw',
					'nist-speed-of-light'
				]
			},
			{ h: '建物と通り' },
			{
				sources: ['whe-report-61', 'whe-report-63', 'taipei-road-excavation-ordinance']
			},
			{ h: 'ネットワークとインターネットエクスチェンジ' },
			{
				sources: [
					'isoc-critical-properties-2020',
					'rfc4271',
					'rfc7311',
					'rfc9234',
					'ripe-as-numbers',
					'cidr-report-2026-12-16',
					'potaroo-bgp-table-2026-12-16',
					'huston-bgp-2025',
					'nro-delegated-stats-2026-12-16',
					'pch-survey-2021',
					'linx-private-interconnect',
					'ixf-ixp-definition',
					'pch-ixp-directory',
					'peeringdb-ix-2026-12-16',
					'tpix-site',
					'cht-twix'
				]
			},
			{ h: '太平洋を渡るケーブル' },
			{
				sources: [
					'fcc-da-22-141',
					'fcc-da-21-1128',
					'moda-plan-2022',
					'moda-damage-report-2025',
					'moda-cable-faults-2026-12-15',
					'pldc-landing-2018',
					'pldc-home',
					'icpc-unep-2009',
					'icpc-glossary',
					'itu-t-g972-2024'
				]
			},
			{ h: '海' },
			{
				sources: ['gebco-2026', 'noaa-ocean-light', 'pope-fry-1997']
			},
			{ h: 'ケーブルと光' },
			{
				sources: [
					'icpc-unep-2009-fig24',
					'icpc-unep-2009-fig25',
					'icpc-unep-2009-text',
					'itu-g978-2025',
					'itu-g654-2024',
					'subcom-us11977267',
					'itu-gsup39-2025',
					'lightera-scuba-125',
					'hengtong-wo2021003805',
					'rp-fiber-communications',
					'nasa-visible-light',
					'wikipedia-submarine-cable',
					'wikipedia-wdm',
					'tricoflex-tricogreen',
					'cmc-ntd10-1981',
					'cmc-ntd10-2011',
					'wikipedia-pencil'
				]
			},
			{ h: 'すべてのケーブルと記録' },
			{
				sources: [
					'stf-report-15',
					'stf-report-15-capacity',
					'tg-how-many-2026',
					'tg-faq',
					'tg-myth-99',
					'itu-iab-2026',
					'fcc-capacity-2025',
					'epsg-7030',
					'meta-2020',
					'meta-2021',
					'meta-2025',
					'2africa-site',
					'land-gr',
					'tg-redsea-2024',
					'tg-hormuz-2026',
					'capacity-pearls-2026',
					'smw3-operator',
					'dcd-smw3-2024',
					'meta-waterworth-2025'
				]
			},
			{ h: '航空機の機器' },
			{
				sources: [
					'boeing-787-planning',
					'airbus-a350-planning',
					'kontron-a201',
					'kontron-4608',
					'kontron-4780',
					'viasat-gat-5520',
					'satcom-guru-848',
					'astronics-aeroshield',
					'astronics-f310',
					'us-8760354',
					'hughes-fdx',
					'ses-esa',
					'thinkom-ka2517',
					'cfr-47-22-925',
					'ecc-report-233',
					'gogo-atg',
					'viasat-ean',
					'delta-wifi',
					'qantas-wifi',
					'qatar-press-2026-08',
					'tap-wifi'
				]
			},
			{ h: '衛星と遅延' },
			{
				sources: [
					'bipm-metre',
					'soler-eisemann-1994',
					'eoportal-alphasat',
					'ookla-inflight-2025q1',
					'raman-2023',
					'asad-ullah-2025',
					'mohan-2024',
					'huston-starlink-2024'
				]
			},
			{ h: '船、山と南極' },
			{
				sources: [
					'marinelink-hugo-2004',
					'maib-g-washington-2020',
					'natural-earth-10m',
					'sailor-900-manual',
					'intellian-v100nx',
					'ilo-mlc-compendium-2026',
					'ilo-mlc-dates',
					'seafarers-happiness-q3-2026',
					'us-cfr-47-80-gmdss',
					'terrain-tiles',
					'bc-data-catalogue',
					'ised-national-broadband-data',
					'ised-satellite-licences',
					'starlink-standard-spec',
					'awi-neumayer-iii',
					'hba-halley-vi',
					'antarctic-cable-workshop-2021',
					'nsf-morale-2023',
					'antarctica-nz-2023',
					'aad-satellite-history',
					'wikipedia-tristan',
					'itu-coverage-2025'
				]
			},
			{ h: '衛星のカタログと軌道' },
			{
				sources: [
					'celestrak-gp-active-2026-12-16',
					'celestrak-satcat-status',
					'space-track-redistribution',
					'gcat-2026-12-15',
					'vallado-2006',
					'python-sgp4',
					'esa-environment-statistics-2026-11',
					'wikipedia-satellite-internet-constellation',
					'fcc-21-48',
					'fcc-26-36',
					'cfr-47-2-1',
					'gps-gov-space-segment',
					'nasa-iss-reference',
					'hyg-database',
					'jpl-horizons'
				]
			},
			{ h: '衛星の運用者' },
			{
				sources: [
					'celestrak-copy-2026-12-16',
					'mcdowell-starlink-2026-12-14',
					'mcdowell-oneweb-2026-12-14',
					'mcdowell-leo-2026-12-14',
					'mcdowell-qianfan-2026-12-14',
					'mcdowell-guowang-2026-12-14',
					'spacex-10q-2026q3',
					'eutelsat-renewal-2026-12-07',
					'oneweb-bmw-2020',
					'amazon-oisl-2023-12-14',
					'amazon-leo-uzbekistan-2026-09-22',
					'amazon-leo-blue-origin-2026-12-03',
					'ars-fcc-waiver-2026-06-08',
					'cnbc-leo-4500-2026-02-10',
					'spacenews-qianfan-2024-08-06',
					'xinhua-telebras-2024-11-21',
					'spacenews-guowang-2021',
					'ars-guowang-2025-08-20',
					'cht-oneweb-2023-11-22',
					'tvbs-oneweb-licence-2025-06',
					'cht-annual-report-2025-satellite',
					'starlink-map-2026-12-17'
				]
			},
			{ h: '容量、衛星本体とレーザー' },
			{
				sources: [
					'meinrath-2025',
					'fcc-26-26',
					'fcc-24-27',
					'spacex-fcc-2022-10',
					'starlink-technology',
					'heo-v2mini-2023',
					'ieee-spectrum-2025',
					'nasa-mascot-2021',
					'carrasco-casado-2020',
					'eoportal-iridium-next',
					'esa-edrs'
				]
			},
			{ h: '宇宙を通る光とトラフィック' },
			{
				sources: [
					'handley-2018',
					'mohan-2024-reunion',
					'wondernetwork-taipei-los-angeles',
					'hackaday-laser-2024',
					'cf-yir2026-ipv4-networks',
					'apnic-aspop-2026-12-14',
					'apnic-method-2024',
					'itu-aggregates-nov-2026-regions',
					'geonames-cities500',
					'worldbank-population',
					'worldbank-internet-users',
					'fcc-csr-2003',
					'fcc-csr-2013',
					'fcc-capacity-2015'
				]
			}
		]
	},
	{
		id: 'methodology',
		title: '手法',
		blocks: [
			{ h: 'インターネットトラフィックに含まれるもの', id: 'traffic' },
			{
				p: '国際電気通信連合（ITU）は、{year}年について2つの値を推計している。固定ブロードバンドで{fixed}、モバイルブロードバンドで{mobile}である。ITUはその合計を公表していない。私たちは両者を足して{annual}とした（[ITU, Facts and Figures 2026](source:itu-ff2026-pdf)）。'
			},
			{
				p: 'ITUが数えるのは、人や組織が自分の接続で送受信するデータで、アップロードとダウンロードの両方を含む。Wi-Fiにつないだスマートフォンは固定のトラフィックに数えられる。たとえばデータセンター間のように、そうした接続に届かないトラフィックは、私たちの読む限り定義に含まれない。ITUはまた、プロバイダーの閉じたネットワークで配信されるテレビも除いている（[ITUのハンドブック、2026年](source:itu-handbook-2026)）。'
			},
			{ h: '画面の組み立て方' },
			{
				list: [
					'ハードディスクは台北のある地点に置かれている。積み重ねはそこから真上に伸び、その下の地図は実際の標高データである。',
					'月は、地球からの平均距離に示している。',
					'カメラは10のべき乗ごとに一定の速さで動く。画面上の距離はどの瞬間も正しく、右下のバーが縮尺を示す。',
					'ハードディスクが画面に大きく映る間は、詳細なモデルを使う。遠くなると、テクスチャを貼った1つの形がすべてのハードディスクを表す。'
				]
			},
			{ h: 'ダウンロードの割合の出典' },
			{
				p: 'パート2の割合はすべて1つの報告書による。2024年3月にSandvine（現AppLogic Networks）が公表したGlobal Internet Phenomena Reportである。同社は、事業者のネットワーク内のトラフィックを識別するソフトウェアを販売している。データは2023年のもので、どの月かは書かれていない（[Sandvine、2024年](source:sandvine-gipr-2024-traffic-mix)）。'
			},
			{
				p: 'より新しい版もある。2025年版にはこの種の割合がなく、2026年の完全版は、私たちが確認した時点では公開されていなかった。'
			},
			{
				list: [
					'測定の対象：「数十」の事業者の「数千万」の加入者で、すべて同社の顧客である。事業者の名前と国は示されていない。',
					'測定の内容：加入者1人1日あたりのデータ量で、あるアプリを使わない人も含めた全員の平均である。',
					'ダウンロード（報告書の用語では下り）は加入者に送られるデータで、アップロード（上り）は逆方向のデータである。ここでの割合はダウンロードだけを数えている。',
					'固定ネットワークとは、ケーブルテレビ網、光ファイバー、DSL、固定無線である。加入者は1世帯で、そのWi-Fiにつながるすべてを含む。',
					'モバイルネットワークとは、3G、4G、5Gである。加入者はスマートフォンの利用者1人である。'
				]
			},
			{ h: 'トラフィックの分け方' },
			{
				list: [
					'コンテンツ別：オンデマンド配信やビデオ通話など、データが何であるか。報告書には11のグループがある。名前は挙げているが、定義はしていない。',
					'アプリケーション別：データがどのアプリやサービスのものか。ソフトウェアは、トラフィックのパターンからアプリを識別する。報告書は、全トラフィックの95%以上を分類していると述べている。',
					'アプリケーションのカテゴリー別：アプリ全体を、ソーシャルメディアや動画など14のグループに分ける。',
					'会社別：私たち独自の手順である。掲載されたアプリを所有者ごとに合計した。'
				]
			},
			{
				p: 'これらは、同じデータを分ける別々の方法である。報告書は、各種類のコンテンツのうちどれだけがどのアプリを通じたものかを示していない。そのため、ハードディスクは新しい分け方で並び替えられる前に色を失う。'
			},
			{
				p: 'ダウンロードの割合はバイト数を数えたものである。人数や時間、リクエスト数の割合ではない。1分間の動画は1分間のテキストメッセージよりはるかに多くのデータを動かすので、割合が小さくても利用が少ないとは限らない。'
			}
		]
	},
	{
		id: 'calculations',
		title: '計算',
		blocks: [
			{
				p: '単位は10進法である。1 TBは10¹²バイト、1 ZBは10²¹バイトである。結果はすべて厳密な算術で計算している。'
			},
			{ h: '1ゼタバイトからハードディスクへ', id: 'devices' },
			{
				table: [['1 ZB ÷ 1 TB', 'ハードディスク{hddCount}台']]
			},
			{ h: 'ハードディスクの積み重ね', id: 'stack' },
			{
				p: 'ハードディスク1台の高さは19.99 mmで、Seagate BarraCuda 1 TBのデータシートにある最大値である（[データシート](source:seagate-barracuda-datasheet-ds2131-2)）。'
			},
			{
				table: [
					['{hddCount} × 19.99 mm', '{stack}'],
					['地球の直径との比', '{stackEarths}倍'],
					['台北101（508 m）を超える台数', '{tower}'],
					['巡航中の旅客機（11 km）に届く台数', '{airliner}'],
					['宇宙ステーション（約400 km）に届く台数', '{station}'],
					['地球低軌道（2,000 km）を抜ける台数', '{orbit}']
				]
			},
			{ h: '1年分', id: 'year' },
			{
				table: [
					['{annual} ÷ 1 TB', 'ハードディスク{hddYear}台'],
					['積み重ねた高さ', '{stackYear}']
				]
			},
			{ h: '月までの距離', id: 'moon' },
			{
				table: [
					['中心間の平均距離', '{moon}'],
					['表面間の平均距離', '{moonSurface}']
				]
			},
			{ h: '1秒ごと', id: 'second' },
			{
				table: [
					['{year}年の秒数', '{seconds}'],
					['{annual} ÷ 秒数', '毎秒{rate} TB'],
					['カウンター', '毎秒{rateGb} GB × このページを開いてからの時間']
				]
			},
			{
				p: 'シーンの各ブロックには292台のハードディスクがある。これは1秒分のトラフィックを、ハードディスクの台数に切り上げたものである。カウンターはこの平均値に、閲覧している端末の時計を掛けたものである。実際のトラフィックを測っているわけではない。'
			},
			{ h: 'ダウンロードの割合', id: 'shares' },
			{
				p: '割合は、公表された量を、同じネットワークの全ダウンロード量で割ったものである。どちらも加入者1人1日あたりの値である。モバイルネットワークについては、表3の14グループを合計した。印刷された合計値の1.6 GBは粗すぎるからである。固定ネットワークについては、表2に印刷された合計値を使った。'
			},
			{
				table: [
					[
						'ストリーミング、モバイル',
						'({contentOnDemandStreamingVolume} + {contentLiveStreamingVolume}) ÷ {mobileTotal} = {figureStreaming}'
					],
					['メッセージ、モバイル', '{contentMessagingVolume} ÷ {mobileTotal} = {figureMessaging}'],
					['上位3アプリ、モバイル', '{figureTopAppsVolume} ÷ {mobileTotal} = {figureTopApps}'],
					[
						'{nameMeta}、{nameAlphabet}、{nameBytedance}のアプリ、モバイル',
						'{figureTopCompaniesVolume} ÷ {mobileTotal} = {figureTopCompanies}'
					],
					['{nameNetflix}、モバイル', '{mobileNetflixVolume} ÷ {mobileTotal} = {figureNetflixMobile}'],
					['{nameNetflix}、固定', '{fixedNetflixVolume} ÷ {fixedTotal} = {figureNetflixFixed}'],
					['その他すべて', '全ダウンロード − 掲載された行']
				]
			},
			{
				p: '合計は丸める前に計算しているので、丸めた割合の合計とは最後の桁が異なることがある。'
			},
			{ h: '人と機械', id: 'user-shares' },
			{
				p: '行ごとに分母が異なる。数量は出典に記載されたものである。'
			},
			{
				table: [
					['インターネットを使わない人', '100% − {usersPeopleOnlineOnline} = {usersPeopleOnlineOffline}'],
					[
						'モバイル接続に占める機械、世界',
						'（単位：10億）{usersMobileConnectionsMachinesAmount} ÷ ({usersMobileConnectionsPersonalAmount} + {usersMobileConnectionsMachinesAmount}) = {usersMobileConnectionsMachines}'
					],
					[
						'SIMカードに占める機械、ベルギー',
						'（単位：100万枚）{usersBelgiumSimsMachinesAmount} ÷ ({usersBelgiumSimsPersonalAmount} + {usersBelgiumSimsMachinesAmount}) = {usersBelgiumSimsMachines}'
					],
					[
						'モバイルデータに占める機械、ベルギー',
						'（単位：100万 GB）{usersBelgiumDataMachinesAmount} ÷ ({usersBelgiumDataPersonalAmount} + {usersBelgiumDataMachinesAmount}) = {usersBelgiumDataMachines}'
					],
					[
						'ウェブページへのリクエストに占める機械',
						'{usersPageRequestsOtherBots} + {usersPageRequestsGooglebot} + {usersPageRequestsAiBots} = {usersMachinesPages}'
					],
					['全リクエストに占める人', '100% − {usersAllRequestsMachines} = {usersAllRequestsPeople}']
				]
			},
			{ h: '信号の旅', id: 'journey' },
			{
				table: [
					[
						'光ファイバーを使う回線（FTTx）、台湾',
						'{travelLinesFttxPart} ÷ {travelLinesFttxWhole} = {travelLinesFttx}'
					],
					[
						'経路の終点にしかならないネットワーク',
						'{travelNetworksAtTheEndPart} ÷ {travelNetworksAtTheEndWhole} = {travelNetworksAtTheEnd}'
					],
					['コンピューターから事業者の局舎まで', '{travelWay}'],
					['{travelWay} ÷ {travelLightSpeed}', '{travelWayTime}マイクロ秒'],
					['台北からロサンゼルスまで', '{travelPacific}']
				]
			},
			{
				p: '速度は真空中の光の速さなので、時間は考えうる最短のものである。都市間の距離は、半径6,371 kmの球の表面に沿って測っている。'
			},
			{ h: '海を越えて' },
			{
				table: [
					['{oceanExample} ÷ {oceanRoundSpeed}', '{oceanTime}'],
					['カリフォルニアまでの経路の上限', '{oceanTrunk} + {oceanBranch} = 約{oceanLongestWay}'],
					[
						'{oceanWavelengths}波長 × {oceanWavelengthRate}ギガビット毎秒',
						'{oceanPairCapacity}テラビット毎秒'
					],
					['{oceanPairCapacity}テラビット ÷ 1バイトあたり8ビット', '{oceanPairTerabytes}テラバイト'],
					['{oceanLengthElsewhere}×100万 km ÷ {oceanEquator}', '地球{oceanTrips}周以上'],
					['{oceanLength} ÷ {oceanEquator}', '地球約{oceanTripsReported}周'],
					['{oceanRecord} ÷ {oceanEquator}', '1周より約{oceanRecordOverEquator}長い'],
					['{oceanRecord} − {oceanEquator}', '{oceanRecordMore}'],
					['地図上の{oceanMapLength} ÷ {oceanLength}', '{oceanMapShare}']
				]
			},
			{ h: '宇宙を通って' },
			{
				table: [
					['{remoteHighWay} ÷ {oceanVacuum}', '{remoteHighTime}'],
					['{remoteLowWay} ÷ {oceanVacuum}', '{remoteLowTime}'],
					['接続中の乗客1人あたりのデータ', '{remoteCapacity} Mbps ÷ 接続中の乗客数']
				]
			},
			{
				p: '各経路は4つの区間からなる。衛星までの上り、地上局までの下り、そして応答の同じ2区間である。位置は画面のものである。これらの距離の計算では、地球を半径6,371 kmの球としている。実際の形はわずかに扁平だが、それによる結果の違いは0.1%をわずかに超える程度である。'
			},
			{ h: '衛星と光' },
			{
				table: [
					['11,149 ÷ 運用中の衛星16,963機', '65.7%'],
					['22の軌道面にそれぞれ28機', '616機'],
					['都市の上空にあるn機の衛星', '8 × 6ギガビット毎秒 × (1 − (7/8)ⁿ)'],
					['12,082 km ÷ {oceanGlassSpeed}', '59.0 ms'],
					['12,579 km ÷ {oceanVacuum}', '42.0 ms'],
					['17 ms ÷ 衛星24機', '1機あたり0.7 ms'],
					['1360万 ÷ 17億4100万契約', '0.8%']
				]
			},
			{
				p: '実際の衛星の位置は、公開軌道データに通常使われるモデルであるSGP4で計算している。私たちのコードは、Pythonライブラリーを移植したものである（[sgp4](source:python-sgp4)）。説明用のコンステレーションと競走の衛星は、半径6,371 kmの球のまわりを円軌道で飛ぶ。'
			}
		]
	}
];
