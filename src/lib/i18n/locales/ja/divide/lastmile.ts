/** Japanese text of Part 08, Scene 06, "The last mile" (ラストワンマイル). */
import type { Catalog, InfoSection } from '../../../types';

export const ui: Catalog['ui'] = {
	'lastmile.figure.beyond':
		'オレンジ：オフラインで、モバイルブロードバンドの圏外にいる人（私たちのモデルで配分）。濃い色：オンライン。灰色：オフライン。',
	'lastmile.figure.within':
		'オレンジ：モバイルブロードバンドの圏外（私たちのモデルによる）。茶色：圏内でオフライン。薄い色：オンライン。'
};

// \u2060 (word joiner, invisible) keeps 約 with its number in one piece, where Chrome would break the line.
export const cues: Catalog['narrative']['cues'] = {
	'lastmile.cables': '海の底にはケーブルがあります。',
	'lastmile.satellites': '宇宙には衛星が。',
	'lastmile.networks': 'それらをつなぐネットワークも。',
	'lastmile.question': 'それでも約\u2060{count}人が、いまもオフラインなのは、なぜでしょうか。',
	'lastmile.beyond': '高速なモバイル通信の圏外に住む人もいます。',
	'lastmile.beyond-count': 'その数は約\u2060{count}人、世界の{share}で、そのうち{africa}はアフリカです。',
	'lastmile.within': 'それよりはるかに多くの人が、ネットワークの圏内にいながら、それを使っていません。',
	'lastmile.within-count': 'その数は少なくとも{count}人です。',
	'lastmile.price': '低所得国では、月{amount}のモバイルデータに、ふつう平均所得の{share}がかかります。',
	'lastmile.phone':
		'低・中所得国の最も貧しい5分の1にとって、インターネットが使える最も安い電話は、月収の{share}にあたります。',
	'lastmile.power': '{count}人の家には、電気がありません。',
	'lastmile.reasons':
		'オンラインでない理由として最もよく挙がるのは、必要がない、スキルが足りない、費用の3つです。',
	'lastmile.access': '{count}人が、重い障害とともに暮らしています。',
	'lastmile.signal': 'つながるには、電波だけでは足りません。'
};

export const scenes: Catalog['narrative']['scenes'] = {
	lastmile:
		'現在の地球のまわりに、海底ケーブルが戻り、続いて衛星、さらに都市間のネットワークが戻る。人々は点のまま残り、インターネットを使う人は濃い色、使わない人は灰色である。',
	'lastmile-gaps':
		'ケーブルと衛星が薄れる。地球がアフリカの方へ回る。灰色の点の一部がオレンジになる。モバイルブロードバンドのネットワークの圏外に住む人々で、大きな町から離れた点が選ばれている。続いて残りの灰色の点が濃い茶色になり、インターネットを使う人の点は薄くなる。ネットワークの圏内に住む、オフラインの人々である。こちらのほうがはるかに多い。',
	'lastmile-barriers':
		'オレンジと茶色が消え、すべての点が控えめになる。地球は止まったまま、短い事実が次々に現れる。モバイルデータの料金、電話の価格、家庭の電気、人々が挙げる理由、そして障害である。そのどれも、オフラインの人々の一部としては描かれていない。',
	'lastmile-humanity':
		'点が再びはっきりと現れ、地球は回って現在の人々へ戻る。インターネットを使う人は濃い色、使わない人は灰色である。'
};

export const info: readonly InfoSection[] = [
	{
		id: 'divide-lastmile',
		title: 'ラストワンマイル',
		blocks: [
			{
				p: 'ケーブル、衛星、ネットワークは、ほぼすべての人に届いている。それでも{lastmileYear}年には、約{lastmileOffline}人がオフラインである（[ITU, Facts and Figures 2026](source:itu-ff2026-internet-use)）。このシーンでは、ネットワークの圏外に住む人と圏内に住む人を分け、測定されている理由のいくつかを挙げる。ほかの出典を示さない限り、人数はすべてITUのもので、同じ年、同じ人口についての値である。'
			},
			{ h: 'ケーブル、衛星、ネットワーク', id: 'divide-lastmile-networks' },
			{
				p: 'ケーブルは海の底のパート、衛星は宇宙のパート、都市間の線は最初のパートから取ったものである。ここでは再び示しているだけで、改めて測定してはいない。'
			},
			{ h: '圏外', id: 'divide-lastmile-coverage' },
			{
				p: '{lastmileYear}年には、{lastmileBeyond}人、世界の{lastmileBeyondShare}がモバイルブロードバンドの電波の圏外に住んでおり、そのうち{lastmileBeyondAfrica}人がアフリカに住む（[ITU、2026年11月](source:itu-aggregates-nov-2026-coverage)、[ITU, Facts and Figures 2026](source:itu-ff2026-coverage)）。モバイルブロードバンドとは、ITUとGSMAの用法に従い、3G以上を指す。4Gの圏外に住む人は{lastmileBeyond4g}人である。'
			},
			{
				p: '電波の届く範囲に住んでいれば、使っているかどうかにかかわらず、その人はカバーされているとみなされる。カバー範囲は人口で測るもので、土地の広さではない。多くの場合、最も多くの人に届く事業者について、アンテナの位置から計算され、屋内の電波、速度、料金、信頼性については何も示さない（[ITUのハンドブック](source:itu-handbook-2026)）。ITUの{lastmileYear}年の値は過去の伸びからの予測であり、個々の国の値はない。'
			},
			{
				p: 'オレンジの点は図であり、カバー範囲の地図ではない。私たちは国ごとに、その国が属する地域についてのITUの合計を、地域内の国々の最新のカバー範囲に応じて配分し（[世界銀行経由のITU Data Hub](source:wb-ddh-itu-datahub)、CC BY 4.0）、それを点に変える。その国のオフラインの人数を超えることはない。このモデルでの個々の国の数は私たちによるもので、どこにも公表されていない。点はその国のオフラインの点の中から、周囲の人が最も少ないものから順に選ぶ。ITU自身が、都市や町はカバーされていると仮定しているからである。{lastmileNear}以内に{lastmileLarge}人を超える人がいる点は、決して選ばない。全体で{lastmilePointsBeyond}人を圏外として描いている。点は、電波のない人がどこに住んでいるかについて何も示さない。'
			},
			{
				p: '電波のない人の大半が農村部に住んでいる可能性は高いが、それはITUの手法の前提であり、測定ではない。ITUは農村部のカバー範囲を、カバーされている全人口から、カバーされているとみなした都市と町の人口を差し引いて計算する。この計算では、農村部の人々の{lastmileCoveredRural}がモバイルブロードバンドの圏内にいることになる。'
			},
			{ h: '圏内', id: 'divide-lastmile-usage' },
			{
				p: '少なくとも{lastmileWithin}人のオフラインの人が、モバイルブロードバンドの圏内に住んでいる。オフラインの人の10人に{lastmileWithinTenths}人を超える数である。私たちは、オフラインの人の割合から圏外の人の割合を引き（どちらも{lastmileYear}年のITUの値）、ITUの人口を掛けた。これは下限である。圏外の人は誰もオンラインでないと仮定しているためである。実際には、衛星、固定回線、町への外出によってオンラインになる人もいるため、本当の数はもっと多い。'
			},
			{
				p: '{lastmileBeyond}人と{lastmileWithin}人を足しても、オフラインの人数にはならない。ここにあるほかの数も、その一部ではない。'
			},
			{
				p: 'GSMAは別のものを測っている。自分の端末でモバイルインターネットを使う人である。GSMAの集計では、{lastmileGsmaYear}年末に{lastmileGsma}人、世界の{lastmileGsmaShare}が、モバイルブロードバンドの圏内に住みながらモバイルインターネットを使っていなかった（[GSMA](source:gsma-somic-2026)、[発表の報道](source:gsma-somic-2026-developingtelecoms)）。これには、共用の電話、コンピューター、Wi-Fiなど、ほかの方法でインターネットを使う人も含まれる。そのためITUのオフラインの人数より多く、両者を足し合わせたり、互いに比べたりしてはならない。'
			},
			{ h: '人がオフラインにとどまる理由', id: 'divide-lastmile-barriers' },
			{
				p: '人がなぜオフラインなのかについて、世界全体の内訳を示す出典はない。以下の事実は、異なる年に、異なるものを測っている。それぞれの集団は誰にもわからない形で重なり合い、その多くの人はオンラインであり、どの集団もオフラインの人々の一部分ではない。オフラインの人がみな同じ障壁に直面しているわけではない。'
			},
			{
				list: [
					'データの料金。最大手の事業者の、1か月{lastmileAmount}のモバイルデータの最も安い料金プランは、低所得の国・地域で、中央値で平均月収の{lastmilePrice}にあたる（[ITU, Facts and Figures 2026](source:itu-ff2026-affordability)）。平均所得（1人あたりGNI）は、貧しい人々の所得ではない。',
					'端末。{lastmileGsmaYear}年末、インターネットが使える入門機の電話は、低・中所得国で最も貧しい5分の1の人々にとって、月収の{lastmilePhone}にあたった。これは最も安い電話についてのGSMAの計算で、人々が実際に払った額ではない（[GSMAの発表の報道](source:gsma-somic-2026-developingtelecoms)、[別の報道](source:gsma-somic-2026-techtrends)）。',
					'電気。{lastmilePowerYear}年には、{lastmilePower}人の家に電気がなかった（[SEforALL](source:tracking-sdg7-2026-seforall)、[世界銀行](source:worldbank-pr-sdg7-2026)）。電気のない人も、ほかの場所で電話を充電できる場合がある。これはオフラインの人の数ではない。',
					'人々が挙げる理由。世帯調査で、インターネットを使わない人が最も一貫して挙げるのは、必要がないこと、スキルの不足、サービスの料金の高さである（[ITU, Global Connectivity Report 2025](source:itu-gcr-2025-ch2)）。世界全体の割合はない。「必要がない」は、提供されている内容、それを知らないこと、あるいはスキルを表すことがあり、人々がインターネットを望んでいないという意味ではない。',
					'スキル。デジタルスキルを世界全体で測ったものはない。{lastmileLiteracyYear}年には、少なくとも{lastmileLiteracy}人の若者と成人が読み書きできなかった（[UNESCO](source:unesco-literacy-2024)）。これは識字であって、デジタルスキルではない。',
					'アクセシビリティ。{lastmileAccess}人、世界の{lastmileAccessShare}に重い障害がある（[WHO](source:who-disability-2026)）。'
				]
			},
			{
				p: '小さいのは、カバー範囲の格差のほうである。ネットワークの圏内にいるオフラインの人は、圏外の人を少なくとも{lastmileRatio}対1で上回る。電波だけでは、誰もオンラインにはならない。'
			},
			{
				sources: [
					'itu-aggregates-nov-2026-coverage',
					'itu-ff2026-coverage',
					'wb-ddh-itu-datahub',
					'gsma-somic-2026',
					'gsma-somic-2026-developingtelecoms',
					'gsma-somic-2026-techtrends',
					'tracking-sdg7-2026-seforall',
					'worldbank-pr-sdg7-2026',
					'itu-gcr-2025-ch2',
					'unesco-literacy-2024',
					'who-disability-2026'
				]
			}
		]
	}
];
