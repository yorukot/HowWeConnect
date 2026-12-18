/** Japanese text of Part 08, Scene 02, "How fast is your Internet?", and the speed maps. */
import type { Catalog, InfoSection } from '../../../types';

export const ui: Catalog['ui'] = {
	'unit.milliseconds': '{value} ms',
	'atlas.few': '測定数不足',
	'atlas.none': 'データなし',
	'atlas.speed.fixed.download': 'Wi-Fiまたは有線LANでのテストの平均ダウンロード速度',
	'atlas.speed.mobile.download': 'モバイル回線でのテストの平均ダウンロード速度',
	'atlas.speed.fixed.upload': 'Wi-Fiまたは有線LANでのテストの平均アップロード速度',
	'atlas.speed.mobile.upload': 'モバイル回線でのテストの平均アップロード速度',
	'atlas.speed.fixed.latency': 'Wi-Fiまたは有線LANでのテストの無負荷時のレイテンシ',
	'atlas.speed.mobile.latency': 'モバイル回線でのテストの無負荷時のレイテンシ',
	'atlas.speed.note':
		'スマートフォンやタブレットで自らスピードテストを行った人の結果です。すべての家庭の速度を示すものではありません。出典：Speedtest® by Ookla®。',
	'speed.figure.median': '各国の平均速度の中央値',
	'speed.figure.median.note': '人口にかかわらず、各国を同じ重みで集計しています。',
	'speed.figure.clock': 'ダウンロード開始からの時間',
	'speed.figure.clock.note': 'ファイルのサイズを各国の平均速度で割った計算値です。',
	'speed.info.row': '{speed}、テスト{tests}回：{time}',
	// Names in the pictures: the country, and under it what was measured there.
	'divide.speed-twn': '{speedNameTWN}\n{speedFixedTWN}',
	'divide.speed-ind': '{speedNameIND}\n{speedFixedIND}',
	'divide.speed-nga': '{speedNameNGA}\n{speedFixedNGA}',
	'divide.speed-deu': '{speedNameDEU}\n{speedFixedDEU}',
	'divide.speed-usa': '{speedNameUSA}\n{speedFixedUSA}',
	'divide.speed-bra': '{speedNameBRA}\n{speedFixedBRA}',
	'divide.speed-ind-mobile': '{speedNameIND}\nモバイル{speedMobileIND}・固定{speedFixedIND}',
	'divide.speed-kor-mobile': '{speedNameKOR}\nモバイル{speedMobileKOR}・固定{speedFixedKOR}',
	'divide.speed-deu-upload': '{speedNameDEU}\n下り{speedFixedDEU}・上り{speedUploadDEU}',
	'divide.speed-jpn-latency': '{speedNameJPN}\n{speedFixedJPN}・{speedLatencyJPN}',
	'divide.speed-twn-latency': '{speedNameTWN}\n{speedFixedTWN}・{speedLatencyTWN}',
	'divide.speed-race-usa': '{speedNameUSA}\n{speedFixedUSA}',
	'divide.speed-race-bra': '{speedNameBRA}\n{speedFixedBRA}',
	'divide.speed-race-nga': '{speedNameNGA}\n{speedFixedNGA}',
	'divide.speed-race-ind': '{speedNameIND}\n{speedFixedIND}',
	'divide.speed-race-twn': '{speedNameTWN}\n{speedFixedTWN}',
	'divide.speed-share-usa': '{speedNameUSA}\n{speedTimeUSA}',
	'divide.speed-share-bra': '{speedNameBRA}\n{speedShareBRA}',
	'divide.speed-share-nga': '{speedNameNGA}\n{speedShareNGA}',
	'divide.speed-share-ind': '{speedNameIND}\n{speedShareIND}',
	'divide.speed-share-twn': '{speedNameTWN}\n{speedShareTWN}',
	'divide.speed-time-bra': '{speedNameBRA}\n{speedTimeBRA}',
	'divide.speed-time-nga': '{speedNameNGA}\n{speedTimeNGA}',
	'divide.speed-time-ind': '{speedNameIND}\n{speedTimeIND}',
	'divide.speed-time-twn': '{speedNameTWN}\n{speedTimeTWN}'
};

// \u2060 (word joiner, invisible) keeps Wi-Fi and 7〜9月 in one piece, where Chrome would break the line.
export const cues: Catalog['narrative']['cues'] = {
	'speed.question': 'あなたの街では、どれくらいの通信速度が出ますか。',
	'speed.fixed':
		'国ごとに、{year}年7\u2060〜\u20609月にWi-\u2060Fiと有線LANで測った平均ダウンロード速度を色で示します。',
	'speed.tests': 'スマートフォンやタブレットで利用者が自ら測った結果です。全世帯の平均ではありません。',
	'speed.half': '十分な測定結果が得られた{count}か国のうち、半数で平均速度が{median}を超えました。',
	'speed.mobile': 'モバイル回線の測定結果も見てみましょう。',
	'speed.faster': '{of}か国中{count}か国で、モバイル回線の平均速度がWi-\u2060Fi・有線LANを上回りました。',
	'speed.upload':
		'一般に上りは下りより遅くなります。Wi-Fi・有線LANで各国の平均上り速度を平均下り速度で割ると、その比率の中央値は{share}です。',
	'speed.latency':
		'通信速度が速くても、応答が早いとは限りません。サーバーからの応答を待つ時間「レイテンシ」を見てみましょう。',
	'speed.game': '{size}のゲームのダウンロードには、どれくらいの時間がかかるでしょうか。',
	'speed.same': '5か国で同じファイルを一斉にダウンロードすると仮定し、各国の平均速度で所要時間を比べます。',
	'speed.first': '最も速い国では{time}で完了します。ほかの国はまだダウンロード中です。',
	'speed.last': '5か国で最も平均速度が遅い国では、{time}かかります。',
	'speed.ideal':
		'これは平均速度での試算です。回線速度やサーバーの混雑状況によって、実際の時間は短くも長くもなります。',
	'speed.pay': 'では、通信料金はどのくらいの負担になるのでしょうか。'
};

export const scenes: Catalog['narrative']['scenes'] = {
	'speed-fixed':
		'人を表す点が薄れ、国々に色がつく。スピードテストのダウンロードが平均して遅かった国は淡い青、速かった国は濃い青で、1段ごとに速度が2倍になる。テストが少なすぎる国には点模様、データのない国には斜線がつく。下の隅の凡例が段階を示す。台湾、インド、ナイジェリア、ドイツの名前とともに平均が示される。続いて地球は南北アメリカへ回り、米国とブラジルの名前が示される。',
	'speed-mobile':
		'地球がアジアへ回るあいだに、色はモバイルネットワークでのテストのものに変わる。テストが少なすぎる国が増える。インドと韓国の名前が両方の平均とともに示される。どちらの国でも、モバイルのテストのほうが速かった。',
	'speed-upload':
		'色はアップロード速度に変わり、多くはダウンロードより淡い。ドイツの名前が両方の値とともに示される。続いて地球は東アジアへ回り、色はレイテンシに変わる。オレンジ色で、待ち時間が長いほど濃い。日本は速いが、台湾より待ち時間が長い。',
	'speed-race':
		'ハードディスク100台を並べた板が5枚、米国、ブラジル、ナイジェリア、インド、台湾から上がって地球の上に立つ。ディスク1台は1ギガバイトで、それぞれの板は細い線でその国と結ばれている。同じ瞬間から、それぞれの国の平均速度で、ディスクが1台ずつ青く満たされていき、時計が分を数える。米国が最初に終わる。ほかの板は一部だけが満ち、その割合が示される。続いて時計が速く進み、ナイジェリアもファイル全体を受け取ると、5か国すべての時間が示される。板が消え、地球が人々とともに戻る。'
};

export const info: readonly InfoSection[] = [
	{
		id: 'divide-speed',
		title: 'インターネットの速さ',
		blocks: [
			{
				p: '地球上の色はスピードテストの平均で、国ごとに1つの値、期間は{speedFrom}から{speedTo}までである。データは[Ooklaのオープンデータ](source:ookla-open-data-2026q3-fixed)による。ほぼすべての国を同じ方法、同じ四半期で測り、しかも表示を認めるライセンスのもとにある出典は、私たちが見つけた中でこれだけだった。'
			},
			{ h: '何を測ったか', id: 'divide-speed-statistic' },
			{
				p: '利用者が位置情報を有効にしたスマートフォンやタブレットでSpeedtestアプリを使って測定した結果である。この四半期の測定回数は、Wi-Fi・有線LANが{speedTestsFixed}回、モバイル回線が{speedTestsMobile}回だった。Ooklaは地図をタイルに区切り、各タイルの平均値と測定回数を公開している。赤道上でのタイルの一辺は約{speedTile}である。各タイルを国別に振り分け、測定回数で重み付けして平均速度を求めた（[Ookla、タイルの説明](source:ookla-open-data-readme)）。'
			},
			{
				p: 'ここでの「固定」とは、スマートフォンやタブレットからWi-Fiまたはイーサネットで行ったテストを指す。4Gや5GのルーターのWi-Fiにつないだスマートフォンも固定に数える。これはすべての家庭に届くケーブルの速度ではない。Wi-Fi、端末、サーバーのどれもがテストの速度を抑えることがあり、人々が契約している速度はまた別の数字である。'
			},
			{
				p: '上りと下りの速度には測定値の平均を使った。ごく速い少数のテストが平均値を引き上げる。頻繁にテストする人ほど多く数えられ、一度もテストしない人はまったく数えられない。タイルからは、すべてのテストの中央値は求められない。'
			},
			{
				p: '平均値の幅が{speedLowest}から{speedHighest}までと広いため、色は{speedStops} Mbpsと、1段ごとに2倍になる。Wi-Fiまたはイーサネットでのテストの地図では、6つの階級にそれぞれ{speedClassesFixed}か国が入る。四半期のテストが{speedMinimum}回未満の国は点模様で示し、「測定数不足」とする。データのない国は斜線で示す。どちらも遅い国として描くことはない。'
			},
			{
				p: '基準の{speedMedianFixed}は、各国の平均の中央値である。テストが十分にある{speedMedianCountriesFixed}か国のうち、半数はこれより平均が高く、半数は低い。国の大きさにかかわらず、どの国も1回だけ数える。モバイルネットワークでのテストでは、{speedMedianCountriesMobile}か国で{speedMedianMobile}である。これらのテストについて検証された世界全体の中央値はなく、どちらの数字も「世界の速度」ではない。'
			},
			{ h: 'モバイル', id: 'divide-speed-mobile' },
			{
				p: 'モバイルの地図は、モバイルネットワークでのテストを使う。アプリも四半期も統計量も同じである。テストの数が少ないため、テストが少なすぎる国が多くなる。両方のテストが十分にある{speedMobileOf}か国のうち{speedMobileFaster}か国で、モバイルネットワークでのテストの平均がWi-Fiまたはイーサネットでのテストを上回った。これらは別の人が別の場所で行った別のテストなので、2つの地図で接続の種類を比べても、おおまかな比較にしかならない（[Ookla、モバイルのタイル](source:ookla-open-data-2026q3-mobile)）。'
			},
			{ h: 'アップロードとレイテンシ', id: 'divide-speed-upload' },
			{
				p: '国ごとに平均アップロード速度を平均ダウンロード速度で割り、その比率の中央値を求めた。Wi-Fi・有線LANでは{speedUploadShareFixed}、モバイル回線では{speedUploadShareMobile}である。上りは下りより遅いことが多いが、逆の場合もある。ドイツの測定結果は、下りが平均{speedFixedDEU}、上りが平均{speedUploadDEU}だった。'
			},
			{
				p: 'レイテンシは、ほかに何も送っていないときにテストサーバーまで往復する時間で、Ooklaの測り方による。どこかのウェブサイトに届くまでの時間ではない。ごく遅い少数のテストが平均値を引き上げるため、レイテンシについては、タイルの平均値をテストの数で重み付けした中央値をとる。その地図には独自の色があり、待ち時間が長いほど濃く、{speedLatencyStops} msと段階ごとに2倍になる。日本のテストの平均は{speedFixedJPN}でレイテンシは{speedLatencyJPN}、台湾のテストは{speedFixedTWN}で{speedLatencyTWN}である。'
			},
			{ h: '1つのファイル、5つの国', id: 'divide-speed-download' },
			{
				p: '5か国が{speedFile}の同じファイルを同時にダウンロードする。速度はそれぞれ、その国のWi-Fiまたはイーサネットでのテストの平均ダウンロード速度である。どの国も速度で選ばないように、このプロジェクトの出発点である台湾と、世界のほかの4つの地域でそれぞれ最も人口の多い国、米国、ブラジル、ナイジェリア、インドを選んだ。板のハードディスク1台が1ギガバイトにあたる。'
			},
			{
				p: '時間は、ビットで表したファイルの大きさを、ビット毎秒で表した速度で割ったものである。{speedRefMbps1000}ならファイルには{speedRef1000}、{speedRefMbps1}なら{speedRef1}かかる。5か国については次のとおりである。'
			},
			{
				table: [
					['{speedNameUSA}', '{speedRowUSA}'],
					['{speedNameBRA}', '{speedRowBRA}'],
					['{speedNameTWN}', '{speedRowTWN}'],
					['{speedNameIND}', '{speedRowIND}'],
					['{speedNameNGA}', '{speedRowNGA}']
				]
			},
			{
				p: 'この試算では、各国の平均ダウンロード速度が一定に保たれると仮定した。同じ国内でも測定結果には幅があり、Wi-Fiの影響もすでに測定値に含まれる。実際にゲームをダウンロードする場合、利用する回線や配信サーバー、混雑状況によって、所要時間はこの試算より短くなることも長くなることもある。'
			},
			{ h: 'M-Labとの比較', id: 'divide-speed-mlab' },
			{
				p: '確認のため、データに権利の制約がないM-Lab（NDT）のテストと平均を比べた。両方で{speedMinimum}回以上のテストがある{speedMlabCountries}か国では、2つのデータは国をほぼ同じ順に並べる。スピアマンの順位相関は、ダウンロードで{speedMlabSpearman}、アップロードでは{speedMlabUploadCountries}か国で{speedMlabUploadSpearman}である。しかし中央値にあたる国では、Ooklaの値はM-Labの{speedMlabRatio}倍である。M-Labが示すのは1本の接続で行うテストの中央値で、サーバーも、テストする人も異なる。また、2つのツールを対にして測った研究では、両者は設計と使うサーバーが異なることがわかった。2つは並べて示せないため、M-Labの数字は地球には載せていない（[M-Lab、Monthly Stats](source:mlab-monthly-stats-2026q3)、[MacMillanほか、2023年](source:macmillan-2023-ookla-ndt7)）。'
			},
			{ h: '色のない国', id: 'divide-speed-coverage' },
			{
				p: 'Wi-Fiまたはイーサネットでのテスト：テストが十分にある国が{speedMeasuredFixed}、少なすぎる国が{speedFewFixed}、テストが1回もない国が{speedNoDataFixed}、このリリースが対象としない国が{speedNotCoveredFixed}。モバイルネットワークでのテスト：同じ順に{speedMeasuredMobile}、{speedFewMobile}、{speedNoDataMobile}、{speedNotCoveredMobile}。このリリースは{speedNotCovered}を対象としておらず、これらはデータのない国として描いている。'
			},
			{
				p: '国の形はNatural Earthの1:50mで、パブリックドメインである。テストの数え方に合わせて、ソマリランドはソマリアに、北キプロスはキプロスに含めて描いている。フランス領ギアナ、グアドループ、マルティニーク、レユニオン、マヨットはフランスの一部なので、そのテストはフランスの値に含まれる。ジブラルタルはこの形のデータには小さすぎる。境界はNatural Earthが描くものであり、領有の主張について何かを述べるものではない（[Natural Earth](source:natural-earth-admin0-50m)）。'
			},
			{ h: '出典とライセンス', id: 'divide-speed-sources' },
			{ p: '{speedAttribution}' },
			{
				p: 'これらのデータから私たちが作成した表は、同じライセンス[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)のもと、非営利の利用に限ってサイトとともに公開している。'
			},
			{
				sources: [
					'ookla-open-data-2026q3-fixed',
					'ookla-open-data-2026q3-mobile',
					'ookla-open-data-readme',
					'mlab-monthly-stats-2026q3',
					'macmillan-2023-ookla-ndt7'
				]
			}
		]
	}
];
