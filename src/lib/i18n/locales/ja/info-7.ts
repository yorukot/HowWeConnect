import type { InfoSection } from '../../types';

/** Notes panel, last part: the cable map, assumptions, limitations, credits and the date. */
export const info7: readonly InfoSection[] = [
	{
		id: 'cables',
		title: '海底ケーブル',
		blocks: [
			{
				p: '地球儀には{cables}本の海底光ファイバーケーブルを描いている。陸揚げ地点は{cableLandings}か所、線の長さは計{cableLength} kmである。私たちは許認可の記録、事業者、公開地図、百科事典、報道から1本ずつ集めた。各ケーブルの詳細から、その出典へリンクしている。リストは{updated}時点のものである。'
			},
			{ h: '陸揚げ地点' },
			{
				p: '陸揚げ地点とは、ケーブルが陸に上がる場所である。そのうち{cableLandingsExact}か所は、浜辺または陸揚げ局まで分かっている。残りの{cableLandingsTown}か所では、点は町の位置を示すだけである。どちらであるかは、各ケーブルの詳細に記してある。'
			},
			{ h: 'ケーブルの線' },
			{
				p: '公開された海図に沿う線はごく一部にすぎない。公開海図のある海域が少ないからである。残りはすべて計算で求めた。プログラムが、陸を避けて深い海を選ぶ短い経路を探す。同じ水路を通るケーブルを見分けられるよう、各線には小さなランダムな変化も加えている。'
			},
			{
				table: [
					['計算による', '{cableComputed}'],
					['NOAAの海図（米国の海域）', '{cableFromNoaa}'],
					['ACMAの海図（オーストラリアの海域）', '{cableFromAcma}'],
					['OpenStreetMap', '{cableFromOsm}'],
					['EMODnet（欧州の海域）', '{cableFromEmodnet}'],
					['ブリティッシュコロンビア州が許可した海底の帯状区域', '{cableFromBritishColumbia}']
				]
			},
			{
				p: '計算による線はおおよそのものである。実際のケーブルは、そこから遠く離れていることがある。支線が本線から分かれる地点もほとんど公表されていないため、私たちが選んだ。これらの線を航海や海上作業に使わないこと。'
			},
			{ h: '欠けているもの' },
			{
				p: 'これがすべてのケーブルではない。国と国を結ぶケーブルは最もよく網羅している。1つの国の中の短いケーブルは、一部の国しか公表していないため、網羅の度合いにむらがある。中国、タイ、ベトナムの国内ケーブルは、ほぼ完全に欠けている。ノルウェー、ギリシャ、日本、インドネシア、フィリピンのように島やフィヨルドの多い海岸にも、大きな欠落がさらにあると考えている。'
			},
			{
				p: 'インド洋の周辺、ペルシャ湾、東南アジアでは、陸揚げ地点や現状を確認できなかったシステムまたはその一部が、さらに{cableOpen}件見つかった。これらは描いていない。その中には、廃止されたとみられるFLAG Europe-Asia、計画中のセーシェル諸島間のケーブル、モガディシュとボサソにおけるPEACEの陸揚げがある。'
			},
			{
				list: [
					'{cableYearUnknown}本のケーブルは、運用開始の年が見つからなかった。これらには「年は不明」と表示している。',
					'古いケーブルの中には、私たちが見つけられる告知もなく停止されたものがあるかもしれない。',
					'電力ケーブル、石油・ガスのプラットフォームへのケーブル、計画中・未完成・廃止済みのケーブルは、意図的に除いている。',
					'商用のケーブル地図はさらに多くを把握している。そのデータは無料ではないため、使用していない。'
				]
			}
		]
	},
	{
		id: 'assumptions',
		title: '前提',
		blocks: [
			{
				list: [
					'{annual}という推計値は、1年間に均等に割り振っている。実際のトラフィックは毎日増減する。',
					'どのハードディスクも公称容量いっぱいまで満たしている。フォーマットすると、使える容量はわずかに減る。',
					'ハードディスクは隙間なく積み重なり、並んでいる。実際には、その重さに耐え、それほど高く立つ柱はありえない。',
					'人の輪郭は身長1.75 mで、米国の男性の平均である（[CDC](source:cdc-nchs-body-measurements)）。世界の成人の平均はこれより低い。',
					'6階建ての建物は、一般的な階高で作った例で、高さは計20 mである。',
					'旅客機の巡航高度はさまざまで、11 kmが典型的である。国際宇宙ステーションは高度400 kmに描いているが、通常は370〜460 kmを飛行している。'
				]
			},
			{ h: 'ダウンロードの割合' },
			{
				list: [
					'想定した100 GBは、サンプルにおけるモバイルの平均的なダウンロードと同じ割合で分けている。個人の実際の使い方がこのとおりになることはない。',
					'報告書は単位を定義していない。1 GBを1,000 MBとみなす。',
					'下りと上りも定義していない。加入者へ向かう方向と加入者から出る方向という、一般的な意味で用いる。',
					'報告書の記述が矛盾する箇所では、表5のラベルを正しいものとみなす。'
				]
			},
			{ h: '人と機械' },
			{
				list: [
					'100人は、幼い子どもも含めた世界のすべての人を表す。ITUは総人口で割っている。',
					'Ericssonは、機械の接続をモバイル回線契約とは別に数えている。私たちは両者を合算する。機械は回線契約の一部ではないとみなす。',
					'Cloudflareが自動化されたものに分類しないリクエストは、すべて人として示している。'
				]
			},
			{ h: '信号の旅' },
			{
				list: [
					'家庭には集合住宅の一室まで光ファイバーが引かれ、光回線終端装置とルーターは別々の2台の機器で、パソコンはケーブルでつながっている。ほかの家庭では構成が異なる。',
					'回線とインターネット接続サービスは、1つの会社が提供している。',
					'基地局は光ファイバーで接続されている。',
					'インターネットエクスチェンジ（IX）にある6つのネットワークは、すべて互いにトラフィックを交換することに合意している。',
					'どのネットワーク同士が接続しているかは架空である。'
				]
			},
			{ h: '海の底' },
			{
				list: [
					'{oceanExample}というファイバーの長さは、2つの限界値の間にある切りのよい数値である。Pacific Light Cable Networkの長さではない。',
					'光はファイバー全体を同じ速さで進む。増幅器や陸上の機器による遅れは加えていない。',
					'ファイバーペアの容量は設計容量である。実際に運んでいる量は公表されていない。'
				]
			},
			{ h: 'ケーブルの届かない場所' },
			{
				list: [
					'低軌道の衛星は高度{remoteLowAltitude}を飛ぶ。衛星が地平線から25°以上の高さにあるとき、接続できる。',
					'{remotePassengers}人の乗客全員が{remoteCapacity} Mbpsを均等に分け合う。予約される分も、失われる分もない。',
					'電波は空気中でも、真空中の光速で進む。'
				]
			},
			{ h: '宇宙からのインターネット' },
			{
				list: [
					'ある衛星があるネットワークに属するとみなすのは、一方のカタログの名前と、もう一方のカタログのプログラムがそう示している場合である。',
					'説明用のコンステレーションの衛星は等間隔に並び、故障するものはない。',
					'アクティブな利用者すべてが同時に100メガビット毎秒を求め、全員が等しい割合を受け取る。',
					'競争では、アンテナは2つの都市そのものに置いている。信号は、地平線から25°以上の高さにあるどの衛星を使ってもよい。'
				]
			}
		]
	},
	{
		id: 'limitations',
		title: '科学的な限界',
		blocks: [
			{ h: 'トラフィックの推計' },
			{
				list: [
					'2026年11月に作成された予測であり、誤差の幅は示されていない。ITUは、2025年についての最初の推計を1年後に8.3%引き下げた。',
					'定義が違えば合計も違う。Sandvineは2024年に、別の方法で年間約12 ZBと推計した。',
					'固定とモバイルのトラフィックを足すと、一部のデータを二重に数える可能性がある。たとえば、ある利用者が別の利用者に直接送る場合である。'
				]
			},
			{ h: 'ハードディスク' },
			{
				list: [
					'Seagateの製品マニュアルは、同じハードディスクの高さを20.20 mmとしている。この値を使うと、積み重ねは1.05%高くなる。'
				]
			},
			{ h: 'ダウンロードの割合' },
			{
				list: [
					'割合は、集計に使うソフトウェアを販売する1社の、1つのサンプルによる。同社はこのサンプルを代表的なものとしている。それは世界全体ではなく、事業者、国、重み付け、誤差の幅のいずれも示されていない。',
					'示しているのは{year}年ではなく、2023年である。',
					'アップロードは含まれていない。アップロードは報告書ではトラフィックの7〜8%を占め、内訳も異なる。',
					'報告書は、ソフトウェアがどれだけのトラフィックを分類したかは示しているが、どれほどの頻度で誤るかは示していない。',
					'報告書のいくつかの量は、すべてが同時に正しいことはありえない。モバイルネットワークでは、{nameFacebook}と{nameTiktok}の利用者1人あたりのデータ量が、加入者1人あたりより少ない。量よりも割合のほうが確かである。',
					'小さな差にはあまり意味がない。モバイルと固定ネットワークでの{nameYoutube}の差は1〜2ポイントにすぎないため、取り上げていない。'
				]
			},
			{ h: '人と機械' },
			{
				list: [
					'合計値は、異なる年、場所、発行者によるものである。計算としてではなく、ストーリーとしてつながっている。',
					'「リクエストの57%は機械による」は、2025年の1つのネットワーク上のページについて成り立つ。インターネットの半分以上がボットだという意味ではない。',
					'「データの{usersBelgiumDataMachines}は機械による」は、2024年のベルギーのモバイルネットワークについて成り立つ。世界全体について、そのような数値は存在しない。',
					'いくつかの数値は算出方法が変わっているため、増加の推移は示していない。',
					'Ericssonはモバイルネットワーク用の機器を、Cloudflareはボット対策を販売している。両社とも、自社の事業を宣伝する目的でもこれらの数値を公表している。'
				]
			},
			{ h: '縮尺どおりでないもの' },
			{
				list: [
					'積み重ねは細すぎて、遠くからは見えない。そのため一定の太さの線として描いている。高さは正確である。',
					'旅客機、宇宙ステーション、衛星は拡大して描いている。地上からの高さは正確である。',
					'衛星は、インターネットサービスに使われる軌道から選んだ少数の例で、実際の60倍の速さで動く。',
					'海底ケーブルの線の大部分は計算によるおおよそのもので、すべてのケーブルを示してはいない。[海底ケーブル](#cables)を参照。その上を動く光は説明のための図であり、測定値ではない。',
					'台北盆地を囲む丘陵は実際の高さである。地球儀では、陰影によって起伏を見やすくしている。',
					'月までの距離は変化する。平均すると、最も近いときで約363,300 km、最も遠いときで405,500 kmである。'
				]
			},
			{ h: '信号の旅' },
			{
				list: [
					'近くでは、機器とケーブルは実際の大きさである。遠くから見るとき、ケーブルと信号は実際よりはるかに太く描いている。そうしないと見えないからである。',
					'Wi-Fiとモバイルネットワークの電波は記号である。実際の電波は目に見えず、その数、間隔、速さも異なる。',
					'台湾のプロバイダーの機器室を説明した資料はない。その配置は私たちが考えたものである。',
					'ネットワークとインターネットエクスチェンジ（IX）の数は日々変わる。ここでの数は2026年12月16日時点のものである。',
					'建物、ケーブル、機器は、場所、会社、年によって異なる。'
				]
			},
			{ h: '海の底' },
			{
				list: [
					'ケーブルのデータベースは、所有者が何を公表するかに左右される。それぞれの数値は互いに近いが、同じシステムを数えているわけではない。',
					'2Africaの陸揚げとは、ケーブルが陸に上がったことを意味する。その地の人々がすでに使っているという意味ではない。',
					'測定地点の間の海の深さは推定値である。台湾の沿岸付近では深さの大部分が推定で、最初の60 kmでは、測定されたセルは約10個に1個にすぎない。',
					'断面を見せているケーブルは、2009年時点のある1つのケーブル製品系列を示している。新しいものは、さらに多くのファイバーを収容できる。',
					'海水、泥、日光の見え方は、場所と時刻ごとに異なる。ここでの表現は典型的なものであり、観測したものではない。'
				]
			},
			{ h: 'ケーブルの届かない場所' },
			{
				list: [
					'計算した時間には、宇宙を通る経路しか含まれていない。乗客が体感する時間ではない。',
					'航空機内の速度テストは、乗客が始めたものである。無作為のサンプルではなく、大半は機体全体ではなく1台の端末について示している。',
					'機内サービスと衛星の軌道はすぐに変わる。各出典は、それぞれの日付の時点を示している。',
					'4つの場所は例である。このような接続がどれほど一般的かを示すものではない。',
					'南極について述べていることは、名前を挙げた観測基地について、各出典の時点で成り立つものである。'
				]
			},
			{ h: '宇宙からのインターネット' },
			{
				list: [
					'カタログは1日分を示している。2026年12月16日より後の打ち上げと喪失は含まれていない。',
					'衛星が運用中かどうかは判断による。403機の衛星は1つ目のカタログでのみ、895機は2つ目のカタログでのみ運用中とされている。2つ目のカタログの作成者は、自身の状態判定はしばしば推測だと述べている。',
					'CelesTrakは、その状態コードを再配布してよいかどうかを明示していない。そのため私たちは件数だけを公開しており、このページのファイルだけから私たちの分類を再現することはできない。',
					'1機の衛星や1本の衛星間レーザーリンクがどれだけ運べるかについて、独立した測定は見つからなかった。これらの数値は、事業者の発表か仮定による。',
					'カバー範囲、需要、競争は、切りのよい数値を使ったモデルである。どのネットワークのどの場所でのサービスも予測するものではない。'
				]
			}
		]
	},
	{
		id: 'credits',
		title: 'クレジット',
		blocks: [
			{
				p: 'トラフィックのデータ：ITU, Measuring digital development: Facts and Figures 2026, CC BY-NC-SA 3.0 IGO。合計と毎秒の量はHow We Connectが計算した。ITUはこのページを承認していない。'
			},
			{
				p: 'ダウンロードの割合：Sandvine, The Global Internet Phenomena Report, March 2024, © 2024 Sandvine Corporation。全ダウンロードに占める割合と企業ごとの合計は、公表された量からHow We Connectが計算した。SandvineとAppLogic Networksはこのページを承認していない。'
			},
			{
				p: 'インターネットを使う人：ITU, Facts and Figures 2026, CC BY-NC-SA 3.0 IGO。接続：Ericsson Mobility Report, November 2026, © Ericsson 2026。ベルギー：BIPT。ドイツ：Bundesnetzagentur, CC BY 4.0。リクエスト：CloudflareとFastly。Wikipedia：Wikimedia Foundation, CC0。私たちの計算と記した割合はHow We Connectによる。これらの発行者はいずれも、このページを承認していない。'
			},
			{
				p: '製品名と企業名は各所有者の商標であり、ここでは識別のためにのみ用いている。このページは、そのいずれとも提携しておらず、承認も受けていない。'
			},
			{
				p: '信号の旅：各数値の出典は「データの出典」に記載している。オープンデータ：台湾の国家通訊伝播委員会、Open Government Data License第1版（政府資料開放授權條款）による。インターネットエクスチェンジ：Packet Clearing House。モデルは一般的なものである。注記で名前を挙げた発行者とメーカーは、いずれもこのページを承認していない。'
			},
			{
				p: '海底ケーブル：数値はSubTel Forum、TeleGeography、FCC、ITU、各ケーブルの所有者によるもので、それぞれ使用箇所に示した。衛星と航空機：高度は[Jonathan McDowell](https://planet4589.org)（CC BY）、速度テストはOoklaによる。船の航路の一部は、Open Government Licence v3.0（United Kingdom）の下で提供される公共部門情報を含む報告書による。これらの発行者はいずれも、このページを承認していない。'
			},
			{
				p: 'デジタルデバイド：各数値の出典は、それぞれのシーンの注記に記載している。インターネットを使う人：ITU（World BankとOur World in Data経由）、CC BY 4.0、およびITU Facts and Figures 2026、CC BY-NC-SA 3.0 IGO。台湾：デジタル発展部（Ministry of Digital Affairs）、CC0 1.0。人口：国際連合、World Population Prospects 2024、CC BY 3.0 IGO。スピードテスト：Speedtest by Ookla Global Fixed and Mobile Network Performance Maps、CC BY-NC-SA 4.0。Ookla trademarks used under license and reprinted with permission. Measurement Lab、CC0 1.0。料金：ITU ICT Price Baskets（値を引用）。所得：世界銀行、CC BY 4.0。アドレス：IANA、CC0 1.0、および地域インターネットレジストリのAFRINIC、APNIC、ARIN、LACNIC、RIPE NCC。IPv6：APNIC Labs、© APNIC。ネットワーク：The CAIDA UCSD AS Relationships DatasetとThe CAIDA UCSD AS Organizations Dataset、2026-12-01、RouteViewsとRIPE RISの経路データを含む。CAIDA’s Acceptable Use Agreementの下で使用。これらの発行者はいずれも、このページを承認していない。'
			},
			{ h: '地図と地形', id: 'map-credits' },
			{
				list: [
					'海岸線、台北と台湾の地図、浜辺、一部のケーブルと陸揚げ地点：© [OpenStreetMap貢献者](https://www.openstreetmap.org/copyright)、[Open Database License](https://opendatacommons.org/licenses/odbl/1-0/)（ODbL）の下で利用可能。私たちが簡略化した。すべての手順：[地図の作り方](asset:openstreetmap-method.txt)。ここから取得し私たちが変更を加えたケーブルと陸揚げ地点は、同じライセンスの下で[GeoJSONとして自由にダウンロード](asset:assets/cables/openstreetmap.geojson)できる。',
					'地球儀の海岸線、湖、陸地：[Natural Earth](https://www.naturalearthdata.com/)、パブリックドメイン。',
					'地球儀の起伏と海底の一部：NOAA National Centers for Environmental Information, 2022: ETOPO 2022 Global Relief Model. [doi:10.25921/fd45-gt74](https://doi.org/10.25921/fd45-gt74)。',
					'台湾付近の海底：GEBCO Bathymetric Compilation Group 2026, The GEBCO_2026 Grid. [doi:10.5285/4f68d5c7-45eb-f999-e063-7086abc036fa](https://doi.org/10.5285/4f68d5c7-45eb-f999-e063-7086abc036fa)。航海用ではない。',
					'東アジア、台湾、台北盆地、セルカーク山脈の起伏：Mapzenの[Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)。SRTMデータは米国地質調査所（U.S. Geological Survey）の提供。GMTED2010データは米国地質調査所の提供。ETOPO1：National Centers for Environmental Information, NESDIS, NOAA, U.S. Department of Commerce。[Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada)の下で提供される情報を含む。[タイルのすべての出典](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)。',
					'頭城の浜辺周辺の陸地：produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.',
					'宜蘭沿岸の高さ：台湾内政部。內政部 2025, 2025年版全臺灣20公尺網格數值地形模型DTM資料、および內政部 2020, 2020年版全臺灣及部分離島20公尺網格數值地形模型DTM資料。[Open Government Data License](https://data.gov.tw/license)第1版の下で提供。',
					'山小屋周辺の氷河、湖、植生：[Open Government Licence – British Columbia](https://www2.gov.bc.ca/gov/content/data/policy-standards/open-data/open-government-licence-bc)の下で提供される情報を含む。',
					'月：NASAのScientific Visualization Studio、[CGI Moon Kit](https://svs.gsfc.nasa.gov/4720)、LROとLOLAのデータによる。'
				]
			},
			{ h: 'ケーブルの線と陸揚げ地点', id: 'cable-credits' },
			{
				p: '線の大部分は私たちが計算した。それ以外は公開された海図に沿っている。私たちはこれらの海図を結合し、選別し、簡略化したため、線は公式のものではなく、航海用でもない。どの発行者もこのページを承認していない。OpenStreetMapについては上に記した。そのほかは次のとおりである。'
			},
			{
				list: [
					'Office for Coastal Management, 2026: [Submarine Cables](source:cables-noaa), NOAA and BOEM, MarineCadastre.gov。パブリックドメイン。変更を加えており、政府の公式資料ではない。',
					'[Australian Communications and Media Authority](https://www.arcgis.com/home/item.html?id=bc1e7fb37fca40faa5dafbc8a5a4dc3c)、© Commonwealth of Australia、[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。変更を加えた。',
					'[EMODnet Human Activities](https://emodnet.ec.europa.eu/en/)、[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。変更を加えた。データの作成元はCogea Srlである。提供者：SIGCables (Orange ©)、Shom、Bundesamt für Seeschifffahrt und Hydrographie (BSH)、IOI-MOC、University of Malta、CICA。',
					'この作品には[Toitū Te Whenua Land Information New Zealand](https://data.linz.govt.nz/layer/50546/)のデータが含まれており、[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)の下で再利用が許諾されている。変更を加えた。',
					'[Korea Hydrographic and Oceanographic Agency](https://www.data.go.kr/data/15130167/fileData.do)、利用制限なし。',
					'Province of British Columbia、[Crown tenures](source:cables-british-columbia)：[Open Government Licence – British Columbia](https://www2.gov.bc.ca/gov/content/data/policy-standards/open-data/open-government-licence-bc)の下で提供される情報を含む。変更を加えた。',
					'町の位置：[GeoNames](https://www.geonames.org/)、[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。そのほかは、各国の公的な登録簿や許可による。'
				]
			},
			{ h: '衛星と恒星', id: 'space-credits' },
			{
				list: [
					'軌道データ：US Space Command、[Space-Track.org](source:space-track-redistribution)、[CelesTrak](https://celestrak.org/)経由、2026年12月16日時点。私たちがより短い形式に変換した。',
					'用途、プログラム、運用者、各ネットワークの数：[GCAT](https://planet4589.org/space/gcat/)（J. McDowell, planet4589.org/space/gcat）のデータ、[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。私たちが分類し、数えた。',
					'恒星：David Nashによる[HYG database](source:hyg-database) 4.4、[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。最も明るい星を選び、値を丸めた。私たちのリストも同じライセンスの下で提供する。',
					'太陽の位置：私たちの計算式は、NASAジェット推進研究所の[Horizonsシステム](source:jpl-horizons)と照合した。2026年12月17日のデータによる。',
					'軌道計算のコード：Brandon RhodesによるPythonライブラリ[sgp4](source:python-sgp4)から移植、MIT License。全文は[ソフトウェアとフォントのライセンス](asset:licenses.txt)にある。',
					'人を表す点：集落は[GeoNames](source:geonames-cities500)、人口とインターネット利用率は[世界銀行](source:worldbank-population)による。いずれも[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。私たちが結合し、ITUの合計値に合わせ、点に変換した。デリー周辺の市街地は、同じ集落から計算した。',
					'ウェブのリクエスト：Cloudflare Radar、[CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)。ネットワークの利用者：APNIC。インターネットを使わない人：ITU。'
				]
			},
			{
				p: 'これらの発行者も衛星の運用者も、いずれもこのページを承認していない。'
			},
			{ h: 'モデル、書体、ソフトウェア' },
			{
				p: '3Dモデルはすべてこのページのために作成したもので、その多くは公表された寸法にもとづく。メーカーのマークは付けていない。ほぼすべてが、一般的なものか架空のものを表している。宇宙ステーションと測位衛星は実物に、浜辺と山々は実際の地形にもとづく。製品名は、測定値の出典を示すためにのみ用いている。'
			},
			{
				p: '書体：Instrument Serif、Inter、IBM Plex Mono、SIL Open Font License。ソフトウェア：three.js、d3-geo、Svelte、Blender。全文：[ソフトウェアとフォントのライセンス](asset:licenses.txt)。'
			},
			{
				p: '中国語と日本語の書体：Noto Sans TC、Noto Serif TC、Noto Sans JP、Noto Serif JP、SIL Open Font License 1.1。GitHub上のGoogle Fontsリポジトリから取得し、各言語がここで使う文字だけに絞り込んだ。'
			}
		]
	},
	{
		id: 'updated',
		title: '最終更新',
		blocks: [{ p: 'データと出典の最終確認日は{updated}である。' }]
	}
];
