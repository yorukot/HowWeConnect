/** Japanese text of Part 08, Scene 01, "Who is online?" (誰がオンラインか). */
import type { Catalog, InfoSection } from '../../../types';

export const ui: Catalog['ui'] = {
	'who.figure.point.plain': 'すべて1つの国の人です。国によって少し異なるため、おおよその人数です。',
	'who.figure.point.note':
		'濃い色：過去3か月にインターネットを使った人。灰色：使わなかった人。淡い色：データなし。国のどの点を濃い色にするかは抽選で決めています。',
	'who.figure.year': '年',
	'who.figure.year.interpolated': '一部は2つの年の間で補間した値',
	'who.figure.year.estimate': '現在の推計。各国への配分は私たちによるもの',
	'who.either': '{fine}または{coarse}（画質による）',
	'who.history.sum': '各国の合計：{sum}',
	'who.history.both': '各国の合計：{sum}、ITU：{itu}',
	'divide.who-taiwan': '台湾：国内調査、ITUの値ではない',
	'divide.who-africa': 'アフリカ\n{whoAfrica}がオンライン',
	'divide.who-europe': 'ヨーロッパ\n{whoEurope}がオンライン'
};

// \u2060 (word joiner, invisible) keeps 約 with its number in one piece, where Chrome would break the line.
export const cues: Catalog['narrative']['cues'] = {
	'who.question': 'インターネットを使っている人は、何人いるのでしょうか。',
	'who.online': '人類の{share}がインターネットを使っています。約\u2060{count}人です。',
	'who.offline': '過去3か月に使っていない人は、約\u2060{count}人です。',
	'who.past': '昔からこうだったわけではありません。',
	'who.start': '{year}年、インターネットの利用者はごくわずかでした。',
	'who.spread': 'それから、国から国へと広がっていきました。',
	'who.today': '今日でも、オンラインであることの意味は、場所によって大きく違います。'
};

export const scenes: Catalog['narrative']['scenes'] = {
	who: '地球からケーブルが消えていく。前のパートの大きな点は、はるかに細かい層に置き換わる。数千人ごとに1つの点で、川沿いや海岸沿いには密に、砂漠にはまばらに並ぶ。やがて大半の点が、インターネットを使う人を表す濃い色に変わり、残りは明るい灰色になる。アフリカと南アジアの一部は明るいままである。',
	'who-history':
		'隅の小さな年の表示が、ほとんど誰もインターネットを使っていなかった時代までさかのぼり、その間に地球は西へ回る。点は少なく、濃い点はほとんどない。北米とヨーロッパにわずかにあるだけである。それから年は現在へと進む。濃い点は北米とヨーロッパから東アジアとラテンアメリカへ、やがて南アジアとアフリカへ広がる。',
	'who-today':
		'現在の地球。インターネットを使う人は濃い色で、使わない人は灰色で示されている。アフリカとヨーロッパには名前と、インターネットを使う人の割合が記されている。台湾にも印があり、その点は国内調査に従っている。'
};

export const info: readonly InfoSection[] = [
	{
		id: 'divide-who',
		title: '誰がオンラインか',
		blocks: [
			{
				p: '最後のパートは、世界の人々から始まる。今日インターネットを使っているのは誰か、そしていつからか。ITUの数値は推計である。どの点がインターネットを使う人を表すかは抽選で決めたもので、観測したものではない。'
			},
			{ h: '点が表すもの', id: 'divide-who-points' },
			{
				p: 'ここでは、1つの点は1つの国の人々を表し、その人数は約{whoEachNow}である。画質「高」では約{whoEachFine}人に1つで、点は全部で{whoCountFine}個ある。画質「低」と「中」では約{whoEachCoarse}人に1つで、{whoCountCoarse}個である。正確な人数は国によって少し異なる。どの国も点の数が整数だからである。人口が点の半分に満たない国には、点がない。'
			},
			{
				p: '人口は国際連合の[World Population Prospects 2024](source:un-wpp-2024-countries)（CC BY 3.0 IGO）により、{whoFirst}年から{whoNow}年までの各年の値を使う。国の中では、宇宙のパートと同じく、点は[GeoNames](source:geonames-cities500)の集落の位置に置く。この一覧に含まれるのは全人口の約半分だけなので、農村部は実際より人が少なく見える。'
			},
			{
				p: '点は村や家を示すものではない。点がオンラインかどうかは、その点が置かれた場所について何も語らない。'
			},
			{ h: 'オンラインとオフライン', id: 'divide-who-online' },
			{
				p: 'ITUの推計では、{whoNow}年にインターネットを使う人は{whoOnlineCount}人で、世界の{whoOnlineShare}にあたり、使わない人は約{whoOfflineCount}人である（[ITU, Facts and Figures 2026](source:itu-ff2026-internet-use)、[ITU、2026年11月](source:itu-aggregates-nov-2026-people)）。{whoNow}年の値はナウキャスト、つまり年が終わる前に出された推計で、誤差の範囲は示されていない。'
			},
			{
				p: 'オンラインとは、過去3か月にインターネットを使ったことを意味する。場所も機器も問わない（[ITU、マニュアル](source:itu-hh-manual-2020)）。回線契約、世帯、接続のことではない。オフラインは「一度もない」という意味ではない。オフラインの人の多くは、以前にインターネットを使ったことがある。'
			},
			{
				p: '各国は、公表された最新の割合から出発する（[世界銀行](source:worldbank-internet-users)）。次に、宇宙のパートと同じく、ITUの6つの地域それぞれで、地域の値がITUの{whoNow}年の推計に一致するまで、割合をまとめて動かす。これは私たちの計算である。これが決めるのは、国の点のうちいくつをオンラインにするかだけであり、国の値として示すことはない。地球上では、台湾を除いて{whoPointsOnline}人がオンラインである。ITUの値は{whoOnlineCount}人である。'
			},
			{
				p: '国の中では、誰もが同じ確率でオンラインに選ばれる。実際には、都市や町（{whoUrban}）では農村部（{whoRural}）より多くの人がオンラインである（[ITU, Facts and Figures 2026](source:itu-ff2026-internet-use)）。画面はこれを示していない。'
			},
			{
				p: '淡い点は、値のない場所のものである。データがないことを、オフラインとして描くことはない。西サハラやいくつかの小さな地域がこれにあたる。米領サモア、北マリアナ諸島、タークス・カイコス諸島には、{whoFirst}年のゼロのあと値がない。これらもデータなしとして描く。'
			},
			{
				p: '台湾には、私たちが転載できるITUや世界銀行の値がない。台湾の点は、[デジタル発展部](source:moda-digital-access-2025)（MODA）のデジタルアクセス調査（CC0 1.0）に従う。{whoTaiwanYear}年には、12歳以上の国民の{whoTaiwan}が過去3か月にインターネットを使った。これは国内調査であり、ITUの値ではない。別の人々に、別の方法で尋ねている。台湾の点は調査の年（{whoTaiwanYears}年。最新の調査が現在を表す）にこの値を使い、ほかの年はデータなしとなる。ここでは、台湾は世界や地域のどの数値にも含まれていない。'
			},
			{ h: '年を追って', id: 'divide-who-history' },
			{
				p: '{whoFirst}年から{whoLast}年までは、公表されている場合、各国にその年のオンラインの人の割合を使う。{whoWdiFrom}年以降は世界銀行のWorld Development Indicators（[世界銀行](source:worldbank-internet-users)）、それより前の年は同じ指標を[Our World in Data](source:owid-internet-share)から使う。いずれもCC BY 4.0である。元のデータはITUのものである。そのあと、時間軸は{whoNow}年へ直接進む。'
			},
			{
				p: 'ある国の2つの公表値の間は、直線で補間する。利用はほぼすべての国で増えたが、一様にではないので、これらの値はなめらかな推測である。値のある人のうち100人に1人以上が補間された値を持つ年には、年の横に「{whoInterpolatedLabel}」と表示する。{whoInterpolatedYear}年には、その割合は{whoInterpolatedShare}である。ある国の最初の公表値より前と最後の公表値より後については、何も作り出さない。その国の点はデータなしとして描く。'
			},
			{
				p: '年は、互いに独立した2つのことを変える。人口は、国の点がいくつあるかを決める。割合は、そのうちいくつがオンラインかを決める。人々が住む場所の地図は、どの年も現在のものである。都市は農村部より速く成長したが、{whoFirst}年でも、都市は国の点のうち現在と同じ割合を持つ。'
			},
			{
				p: 'ITU自身による世界の系列は{whoItuFrom}年に始まる。それより前の、下の表の世界の割合は、値のある国を私たちが合計したものにすぎない。値が欠けている場合、割合は値のある人々についてのものである。'
			},
			{
				table: [
					['{whoHistory0Year}', '{whoHistory0}'],
					['{whoHistory1Year}', '{whoHistory1}'],
					['{whoHistory2Year}', '{whoHistory2}'],
					['{whoHistory3Year}', '{whoHistory3}'],
					['{whoHistory4Year}', '{whoHistory4}'],
					['{whoHistory5Year}', '{whoHistory5}'],
					['{whoHistory6Year}', '{whoHistory6}'],
					['{whoHistory7Year}', '{whoHistory7}']
				]
			},
			{
				p: '系列が途切れているものもある。中国の最近の値には、WeChatのようなアプリを使っていても、それをインターネットとは呼ばない人が含まれる。インドの最新の値は、15歳以上を対象とした調査による。調査の対象年齢は国によって異なる。'
			},
			{ h: '現在', id: 'divide-who-today' },
			{
				p: '{whoNow}年の、ITUの6つの地域でインターネットを使う人の割合（[ITU、2026年11月](source:itu-aggregates-nov-2026-regions)）。これはITUの地域区分で、大陸とは正確には一致しない。エジプトとスーダンはアラブ諸国に含まれる。'
			},
			{
				table: [
					['欧州', '{whoRegionEurope}'],
					['独立国家共同体（CIS）', '{whoRegionCis}'],
					['南北アメリカ', '{whoRegionAmericas}'],
					['アジア太平洋', '{whoRegionAsiaPacific}'],
					['アラブ諸国', '{whoRegionArabStates}'],
					['アフリカ', '{whoRegionAfrica}']
				]
			},
			{ sources: ['owid-internet-share', 'moda-digital-access-2025'] }
		]
	}
];
