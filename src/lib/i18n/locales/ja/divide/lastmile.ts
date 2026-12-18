/** Japanese text of Part 08, Scene 06, "The last mile" (ラストワンマイル). */
import type { Catalog, InfoSection } from '../../../types';

export const ui: Catalog['ui'] = {
	'lastmile.figure.beyond':
		'オレンジ色はモバイルブロードバンドの圏外人口の推計です。位置はモデル上の例です。濃い色はネット利用者、灰色は未利用者です。',
	'lastmile.figure.within':
		'オレンジ色は推定圏外人口、茶色は圏内のネット未利用者、薄い色は利用者です。区分はモデルによるものです。'
};

// \u2060 (word joiner, invisible) keeps 約 with its number in one piece, where Chrome would break the line.
export const cues: Catalog['narrative']['cues'] = {
	'lastmile.beyond': '3G以上のモバイル通信の電波が届かない地域があります。',
	'lastmile.beyond-count':
		'そこに住む人は世界人口の{share}、約{count}人です。そのうち{africa}がアフリカに住んでいます。',
	'lastmile.within': '圏内に住みながらネットを使っていない人は、さらに多くいます。',
	'lastmile.within-count': '推計で少なくとも{count}人です。',

	'lastmile.phone':
		'低・中所得国で所得が下位20%の人にとって、ネットが使える入門機の価格は月収の平均{share}にあたります。',

	'lastmile.reasons':
		'利用しない理由として多いのは、必要がない、使い方がわからない、費用が高いという答えです。',

	'lastmile.signal':
		'では、ネットにつながった後、プロバイダーはどうやってデータをウェブサイトに届けるのでしょうか。'
};

export const scenes: Catalog['narrative']['scenes'] = {
	'lastmile-gaps':
		'地球がアフリカの方へ回る。モデルで圏外に住む人を示す点がオレンジ色に変わる。さらに多くの点が茶色に変わり、圏内にいてもインターネットを使わない人を表す。',
	'lastmile-barriers': '点が薄くなり、携帯電話の価格とインターネットを使わない理由が順に表示される。',
	'lastmile-humanity':
		'点が再びはっきりと現れ、地球は回って現在の人々へ戻る。インターネットを使う人は濃い色、使わない人は灰色である。'
};

export const info: readonly InfoSection[] = [
	{
		id: 'divide-lastmile',
		title: 'ラストワンマイル',
		blocks: [
			{
				p: '{lastmileYear}年、世界で約{lastmileOffline}人がインターネットを利用していない（[ITU, Facts and Figures 2026](source:itu-ff2026-internet-use)）。この章では、モバイルブロードバンドの圏内に住む人と圏外に住む人を分け、利用を妨げる要因を見ていく。ITUによる利用率と人口カバー率の推計は、同じ年でも基準となる人口がわずかに異なる。そこで、両方の割合を共通の人口に当てはめ、圏内に住む未利用者数の下限を求めた。'
			},
			{ h: '圏外', id: 'divide-lastmile-coverage' },
			{
				p: '{lastmileYear}年には、{lastmileBeyond}人、世界の{lastmileBeyondShare}がモバイルブロードバンドの電波の圏外に住んでおり、そのうち{lastmileBeyondAfrica}人がアフリカに住む（[ITU、2026年11月](source:itu-aggregates-nov-2026-coverage)、[ITU, Facts and Figures 2026](source:itu-ff2026-coverage)）。モバイルブロードバンドとは、ITUとGSMAの用法に従い、3G以上を指す。4Gの圏外に住む人は{lastmileBeyond4g}人である。'
			},
			{
				p: '電波の届く範囲に住んでいれば、使っているかどうかにかかわらず、その人はカバーされているとみなされる。カバー範囲は人口で測るもので、土地の広さではない。多くの場合、最も多くの人に届く事業者について、アンテナの位置から計算され、屋内の電波、速度、料金、信頼性については何も示さない（[ITUのハンドブック](source:itu-handbook-2026)）。ITUの{lastmileYear}年の値は過去の伸びからの予測であり、個々の国の値はない。'
			},
			{
				p: 'オレンジ色の点は圏外人口の規模を示す模式図で、実際の電波の到達範囲を示すものではない。私たちは国ごとに、その国が属する地域についてのITUの合計を、地域内の国々の最新のカバー範囲に応じて配分し（[世界銀行経由のITU Data Hub](source:wb-ddh-itu-datahub)、CC BY 4.0）、それを点に変える。その国のオフラインの人数を超えることはない。個々の国の数は私たちのモデルの結果であり、それを公表している出典はない。点はその国のオフラインの点の中から、周囲の人が最も少ないものから順に選ぶ。ITU自身が、都市や町はカバーされていると仮定しているからである。{lastmileNear}以内に{lastmileLarge}人を超える人がいる点は、決して選ばない。全体で{lastmilePointsBeyond}人を圏外として描いている。実際に圏外に住んでいる人の居住地や、ネット利用の有無を調べた結果ではない。'
			},
			{
				p: '電波のない人の大半が農村部に住んでいる可能性は高いが、それはITUの手法の前提であり、測定ではない。ITUは農村部のカバー範囲を、カバーされている全人口から、カバーされているとみなした都市と町の人口を差し引いて計算する。この計算では、農村部の人々の{lastmileCoveredRural}がモバイルブロードバンドの圏内にいることになる。'
			},
			{ h: '圏内', id: 'divide-lastmile-usage' },
			{
				p: '{lastmileYear}年のITUの推計では、モバイルブロードバンドの圏内に住みながらネットを利用していない人は少なくとも{lastmileWithin}人いるとみられる。未利用者の10人に{lastmileWithinTenths}人を超える。計算では、未利用率から圏外人口の割合を引き、共通の人口を掛けた。これは圏外の全員が未利用者だと仮定した場合の下限である。実際には、圏外に住んでいても衛星や固定回線、外出先でネットを使える人がおり、その分だけ圏内の未利用者は多くなる。'
			},
			{
				p: '圏外に住む{lastmileBeyond}人にはネット利用者も含まれ得る。圏内の未利用者の下限である{lastmileWithin}人と足しても、未利用者の正確な内訳にはならない。'
			},
			{
				p: 'GSMAは別のものを測っている。自分の端末でモバイルインターネットを使う人である。GSMAの集計では、{lastmileGsmaYear}年末に{lastmileGsma}人、世界の{lastmileGsmaShare}が、モバイルブロードバンドの圏内に住みながらモバイルインターネットを使っていなかった（[GSMA](source:gsma-somic-2026)、[発表の報道](source:gsma-somic-2026-developingtelecoms)）。これには、共用の電話、コンピューター、Wi-Fiなど、ほかの方法でインターネットを使う人も含まれる。そのため、ITUによるオフラインの人数より多い。2つの数は異なるものを測っており、一方を他方に足すことも、他方から引くこともできない。'
			},
			{ h: 'インターネットを利用しない理由', id: 'divide-lastmile-barriers' },
			{
				p: 'インターネットを利用しない理由について、世界全体の内訳を示す統計は見つからなかった。以下の指標は対象年も調査対象も異なり、対象者には重複があるほか、ネット利用者も含まれる。そのため、これらの人数を単純に足して未利用者の数を求めることはできない。'
			},
			{
				list: [
					'データの料金。最大手の事業者の、1か月{lastmileAmount}のモバイルデータの最も安い料金プランは、低所得の国・地域で、中央値で平均月収の{lastmilePrice}にあたる（[ITU, Facts and Figures 2026](source:itu-ff2026-affordability)）。平均所得（1人あたりGNI）は、貧しい人々の所得ではない。',
					'端末の価格。GSMAの推計によると、{lastmileGsmaYear}年末の低・中所得国では、ネット接続に対応した入門機の価格は、所得が下位20%の人々の月収の平均{lastmilePhone}に相当した。最も安い機種を基に計算した割合であり、実際の購入額ではない（[GSMAの発表の報道](source:gsma-somic-2026-developingtelecoms)、[別の報道](source:gsma-somic-2026-techtrends)）。',
					'電気。{lastmilePowerYear}年には、{lastmilePower}人の家に電気がなかった（[SEforALL](source:tracking-sdg7-2026-seforall)、[世界銀行](source:worldbank-pr-sdg7-2026)）。電気のない人も、ほかの場所で電話を充電できる場合がある。これはオフラインの人の数ではない。',
					'人々が挙げる理由。世帯調査で、インターネットを使わない人が最も一貫して挙げるのは、必要がないこと、スキルの不足、サービスの料金の高さである（[ITU, Global Connectivity Report 2025](source:itu-gcr-2025-ch2)）。世界全体の割合はない。「必要がない」は、提供されている内容、それを知らないこと、あるいはスキルを表すことがあり、人々がインターネットを望んでいないという意味ではない。',
					'スキル。デジタルスキルを世界全体で測ったものはない。{lastmileLiteracyYear}年には、少なくとも{lastmileLiteracy}人の若者と成人が読み書きできなかった（[UNESCO](source:unesco-literacy-2024)）。これは識字であって、デジタルスキルではない。',
					'アクセシビリティ。{lastmileAccess}人、世界の{lastmileAccessShare}に重い障害がある（[WHO](source:who-disability-2026)）。'
				]
			},
			{
				p: 'モバイルブロードバンドの圏内に住む未利用者は、圏外に住む未利用者の少なくとも{lastmileRatio}倍と推計される。電波が届くだけでは、利用の壁は解消しない。'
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
