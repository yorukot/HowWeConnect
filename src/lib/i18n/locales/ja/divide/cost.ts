/** Japanese text of Part 08, scene "cost" ("How much does the Internet cost?"), in the English key order. */
import type { Catalog, InfoSection } from '../../../types';

export const ui: Catalog['ui'] = {
	// Pieces of the names below, joined by code (`src/lib/divide/cost-values.ts`).
	'cost.amount': '{gb}・{days}',
	'cost.daily': '1日{gb}・{days}',
	'cost.once': '+{gb}（1回のみ）',
	'cost.nothing': '{budget}：該当なし',
	'cost.next': '{price}：{gb}',
	'cost.monthly': '月額{price}・{speed}',
	// {from} is a number, {to} "99 Mbps"; tier-up: {from} is "100 Mbps".
	'cost.tier': '{from}～{to}',
	'cost.tier-up': '{from}以上',
	'cost.share': '{share}・{blocks}',
	'cost.blocks': { other: '{count}ブロック' },
	// No article in Japanese.
	'cost.the': '{place}',
	// Intl prints "1 時間" and "10 分" with spaces; the space between them matches.
	'cost.hours-minutes': '{hours} {minutes}',
	// Rows of the tables in the notes. The fixed rows are table cells (no 。), also quoted in parentheses.
	'cost.offer': '{days}で{gb}、{price}（{usd}）。',
	'cost.offer-daily': '{days}にわたり1日{gb}、ほかに1回のみ{once}、{price}（{usd}）。',
	'cost.offer-next': '予算を超える最安：{offer}',
	// A row where the budget buys nothing; {offer} is a whole sentence as above.
	'cost.offer-none': '{budget}：該当なし。予算を超える最安：{offer}',
	'cost.fixed-free': '月額{price}、{speed}、工事費なし。',
	'cost.fixed-install': '月額{price}、{speed}、工事費は月額の{install}。',
	'cost.work-row': '{gb}で{price}、時給{wage}（{year}年）：{time}。',

	// The names in the pictures.
	'divide.cost-ten-twn': '台湾（中華電信）\n{costTenTWN}',
	'divide.cost-ten-jpn': '日本（ドコモ）\n{costTenJPN}',
	'divide.cost-ten-sgp': 'シンガポール（Singtel）\n{costTenSGP}',
	'divide.cost-ten-ind': 'インド（Jio）\n{costTenIND}',
	'divide.cost-ten-tha': 'タイ（True）\n{costTenTHA}',
	'divide.cost-ten-zaf': '南アフリカ（Vodacom）\n{costTenZAF}',
	'divide.cost-ten-deu': 'ドイツ（O2）\n{costTenDEU}',
	'divide.cost-ten-mex': 'メキシコ（Movistar）\n{costTenMEX}',
	'divide.cost-ten-bra': 'ブラジル（Claro）\n{costTenBRA}',
	'divide.cost-ten-usa': 'アメリカ合衆国（Verizon）\n{costTenUSA}',
	'divide.cost-home-ind': 'インド\n{costHomeIND}',
	'divide.cost-home-zaf': '南アフリカ\n{costHomeZAF}',
	'divide.cost-home-mex': 'メキシコ\n{costHomeMEX}',
	'divide.cost-home-twn': '台湾\n{costHomeTWN}',
	'divide.cost-home-deu': 'ドイツ\n{costHomeDEU}',
	'divide.cost-group-high': '高所得\n{costGroupHigh}',
	'divide.cost-group-upperMiddle': '高中所得\n{costGroupUpperMiddle}',
	'divide.cost-group-lowerMiddle': '低中所得\n{costGroupLowerMiddle}',
	'divide.cost-group-low': '低所得\n{costGroupLow}',
	'divide.cost-target': '目標：所得の{costTarget}',
	'divide.cost-work-gbr': 'イギリス\n{costWorkGBR}',
	'divide.cost-work-idn': 'インドネシア\n{costWorkIDN}',
	'divide.cost-work-usa': 'アメリカ合衆国\n{costWorkUSA}',
	'divide.cost-work-bra': 'ブラジル\n{costWorkBRA}',
	'divide.cost-work-ind': 'インド\n{costWorkIND}',
	'divide.cost-work-pak': 'パキスタン\n{costWorkPAK}',
	'divide.cost-work-mli': 'マリ\n{costWorkMLI}',
	'divide.cost-work-bfa': 'ブルキナファソ\n{costWorkBFA}'
};

// \u2060 (word joiner, invisible) keeps 約 with its number in one piece, where Chrome would break the line.
export const cues: Catalog['narrative']['cues'] = {
	// The large figure below names the amount; 約 ("about") stays small before it.
	'cost.question': 'この金額で、モバイルデータをどれだけ買えるでしょうか。',
	'cost.budget': '約[[{budget}]]',
	'cost.cube': '立方体1つが、このお金で{days}以上使える1ギガバイトです。',
	'cost.empty': '空の四角：それほど安いプランはありません。',
	'cost.cents': '数セントの差で、1か月分のデータを買えるかどうかが決まることもあります。',
	'cost.same': '同じ金額でも、買えるインターネットの量は大きく違います。',
	'cost.home': '自宅の回線には、毎月料金がかかります。',
	'cost.home-range': '{tier}のプランは、{lowPlace}の{low}から{highPlace}の{high}まで。',
	'cost.worth': 'しかし、{budget}の価値は、どこでも同じではありません。',
	'cost.income': '1か月分の平均所得を考えます。',
	'cost.units': '[[{units}]]個の均等なブロック',
	'cost.basket': '月{gb}以上で最も安いモバイルプランは、このうち、これだけです。',
	'cost.twenty': '所得に占める同じ基本プランの割合は、低所得の国・地域では、高所得の約\u2060{ratio}倍です。',
	'cost.work': '1か月分のモバイルデータのために、どれだけ働く必要があるでしょうか。',
	'cost.employee': '{shortPlace}の典型的な被雇用者なら{short}。{longPlace}では{long}。',
	'cost.close': 'ネットワークがその場所に届いていても、そこに暮らす人には手が届かないことがあります。'
};

export const scenes: Catalog['narrative']['scenes'] = {
	'cost-ten':
		'地球がアジアから太平洋を越えて南北アメリカへ回り、ヨーロッパとアフリカを通って戻る。10か国で、1つの事業者から約10米ドルで4週間以上のモバイルデータを買える場所に、1ギガバイトの青い立方体が積み上がる。インドには3か月のプランの1日ごとに1つずつ、小さな積み重ねが広い範囲に並び、その横に1回だけ付くデータの山がある。ブラジル、タイ、南アフリカ、台湾には小さな山、ドイツには立方体が1つだけある。日本、シンガポール、メキシコ、米国では、その場所は空の四角のままである。各地の名前は、そこでこのお金で買えるものと、それを上回る最も安いプランの価格を示している。',
	'cost-home':
		'立方体が沈む。地球上の名前が、インド、南アフリカ、台湾、ドイツで、同じくらいの速度の自宅の回線の月額料金を示す。最も高いものは、最も安いものの数倍である。',
	'cost-income':
		'視点が床まで下りる。床には平均所得の1か月分が、1,000個の均等な金属のブロックとして、1列に20個ずつ並んでいる。4つの国のグループについて、基本的なモバイルの料金プランの価格の分だけ、オレンジ色のブロックが立ち上がる。高所得の国・地域では数個、低所得の国・地域では4列分である。1列目の後ろの線が、所得に占める割合の目標を示す。',
	'cost-work':
		'ブロックが沈み、分の目盛りでできた8つのらせんが並んで巻き上がる。1か月分のモバイルデータの代金にあたる労働1時間ごとに1周である。英国では1周に満たず、マリとブルキナファソでは何周にもなる。その後、視点は地球へ戻る。'
};

export const info: readonly InfoSection[] = [
	{
		id: 'divide-cost',
		title: 'インターネットにはいくらかかるのか',
		blocks: [
			{
				p: 'このシーンは、価格について3つの異なる問いを立てる。10か国で、1つの事業者から約{costBudget}で何が買えるか。4つの国のグループで、基本的なモバイルの料金プランは平均所得のどれだけの割合を占めるか。そして8つの国・地域で、典型的な被雇用者はそのためにどれだけ働くか。どれも「インターネット」の価格ではない。'
			},
			{ h: '同じお金で買えるもの', id: 'divide-cost-ten' },
			{
				p: '私たちは{costChecked}に、国ごとに1つの事業者の料金ページを読み、その標準的な商品の中から、予算内で最も多くのデータが得られる購入を選んだ。有効期間は{costMinDays}以上でなければならない。これはITUの価格バスケットの4週間である（[ITU](source:itu-ipb-manual-2025)）。その事業者のプリペイドSIMカードを持つ成人なら誰でも利用できるものに限り、キャンペーン、特定の年齢層向けの商品、他の事業者から番号を移す人向けの商品は除く。夜間のみのデータ、YouTubeなど1つのアプリ専用のデータ、特典は数えない。複数のパッケージを同時に使える場合は予算が許す回数だけ数え、ページに記載がない場合は1回とする。これは私たちのルールであり、標準ではない。'
			},
			{
				table: [
					['台湾、中華電信', '{costTableTWN}'],
					['日本、NTTドコモ（ahamo）', '{costTableJPN}'],
					['シンガポール、Singtel（hi!）', '{costTableSGP}'],
					['インド、Jio', '{costTableIND}'],
					['タイ、True', '{costTableTHA}'],
					['南アフリカ、Vodacom', '{costTableZAF}'],
					['ドイツ、O2', '{costTableDEU}'],
					['メキシコ、Movistar', '{costTableMEX}'],
					['ブラジル、Claro', '{costTableBRA}'],
					['米国、Verizon Prepaid', '{costTableUSA}']
				]
			},
			{
				p: '公開されている商品：[中華電信](source:twn-cht-prepaid-recharge-2026-12-17)、[ahamo](source:jpn-ahamo-plan-2026-12-17)、[hi! by Singtel](source:sgp-singtel-hi-2026-12-17)、[Jio](source:ind-jio-prepaid-list-2026-12-17)、[True](source:tha-true-package-2026-12-17)、[Vodacom](source:zaf-vodacom-prepaid-data-2026-12-17)、[O2](source:deu-o2-prepaid-pricelist-2026-07)、[Movistar](source:mex-movistar-recarga-2026-12-17)、[Claro](source:bra-claro-prezao-2026-12-17)、[Verizon](source:usa-verizon-prepaid-plans-2026-12-17)。'
			},
			{
				p: 'ほかの通貨の価格は、{costRateDate}のニューヨークにおける正午の買い相場（noon buying rates）で換算した（[米連邦準備制度理事会、H.10](source:fed-h10-2026-12-14)）。予算との差が数パーセント以内の商品もあるため、ドルが少し動くだけで結果が変わる。メキシコの4週間のプランは、予算をわずか数セント上回るだけである。シーンが「約」と言うのはそのためである。'
			},
			{
				list: [
					'1か国につき1つの事業者、1日だけの調査である。ほかの事業者やその別ブランドは、より多くをより安く売っているかもしれない。可能な場合は、回線契約数が最も多い事業者を選んだ。メキシコとブラジルでは、最大手の事業者が私たちのプログラムにページを読ませなかったため、最大手ではないMovistarとClaroの商品を使っている。これらはその国を代表するものではない。',
					'米国：Verizon Prepaidの価格は税金と手数料を含まないため、実際の価格はこれより高い。Verizonのより安いブランドは調べていないので、このシーンは米国の事業者全体については何も示さない。',
					'日本：調べた限り、ドコモは消費者向けのプリペイドのデータプランを販売していない。次の段階は、オンラインのプランahamoで、月ごとの契約である。',
					'メキシコ：{costShortMEX}有効期間は{costShortDaysMEX}で4週間に満たないため、数えない。',
					'インド：このプランは{costDaysIND}にわたって1日ごとに一定量のデータを与え、ほかに一度だけデータが付く。そのため、1日ごとの立方体の積み重ねとその横の山として描き、決して1つのかたまりとしては描かない。ある日に使わなかったデータは翌日には消え、どの4週間をとっても全量にはならない。',
					'ブラジル：同じページのQ&Aでは、YouTube用のデータをこの量の内側に数えており、そうであれば一般の用途に使える量は少なくなる。私たちは商品の記載そのものに従う。',
					'タイ：この安いパックには、レストランチェーンの割引コードが付いている。タイのパックの多くは、速度を数メガビット毎秒に制限している。',
					'有効期間は異なる。インドのプランは{costDaysIND}、台湾は{costDaysTWN}、その他は約4週間である。また、ギガバイト数は速度について何も示さない。',
					'税込みであるとページに書かれている場合は税込みである（日本、シンガポール、タイ、南アフリカ、ドイツ）。台湾、インド、メキシコ、ブラジルでは、ページに記載がない。',
					'これらは公開されている商品であり、人々が実際に使う量や、ふだんの請求で払う額ではない。商品は頻繁に変わる。'
				]
			},
			{
				p: '立方体1つが1ギガバイトで、山にはギガバイト数と同じ数の立方体がある。したがって、データ量に比例するのは山の体積であり、決して辺の長さではない。立方体は実際の場所よりはるかに大きく描いている。山はその国の首都の上に立ち、隣の国を覆うこともある。{costWorldMedianYear}年、ITUの基本的なモバイルの料金プランの価格の中央値は、米ドル建ての価格がある{costPriced}の国・地域で{costWorldMedian}であった。これを下回るのが{costBelow}、ちょうど同じが{costAtMedian}、上回るのが{costAbove}である（[ITU](source:itu-ipb-2008-2025)、[ITU](source:itu-ipb-2025-baskets)）。'
			},
			{ h: '自宅の回線', id: 'divide-cost-home' },
			{
				p: '自宅の回線の価格は、ITUの2025年の固定ブロードバンドのバスケットによる。最大手の事業者の、月5 GB以上の最も安いプランで、税込み、米ドル建てである（[ITU](source:itu-ipb-2025-baskets)）。ある国の最も安いプランが、別の国のものの1,000倍の速度を持つこともある。そのため、このシーンは公称速度が同じグループの中でだけプランを比べる。公称速度は実測の速度ではない。'
			},
			{ p: '{costTierLow}で、データ量の上限がないプラン：' },
			{
				table: [
					['インド', '{costHomeTableIND}'],
					['南アフリカ', '{costHomeTableZAF}'],
					['メキシコ', '{costHomeTableMEX}'],
					['台湾', '{costHomeTableTWN}'],
					['ドイツ', '{costHomeTableDEU}']
				]
			},
			{ p: '{costTierHigh}で、データ量の上限がないプラン：' },
			{
				table: [
					['タイ', '{costHomeTableTHA}'],
					['日本', '{costHomeTableJPN}'],
					['米国', '{costHomeTableUSA}'],
					['シンガポール', '{costHomeTableSGP}']
				]
			},
			{
				p: 'ブラジルのプランは{costCapBRA}を超えると速度が落ちるため、どちらのグループにも入れていない：{costHomeTableBRA}工事費は月額料金に含まれず、表では月額に対する割合で示している。契約期間はわからない。'
			},
			{ h: '1か月分の所得', id: 'divide-cost-income' },
			{
				p: '{costUnits}個のブロックは、平均所得の1か月分である。1人あたりの国民総所得を12で割ったもので、国全体の所得を、子どもを含む全員で割った値である。賃金でも、世帯の家計でもない。ブロック1つは、その{costUnit}にあたる。'
			},
			{
				p: '価格は、ITUのデータ専用モバイルのバスケットである。{costIncomeYear}年に、各国・地域の最大手の事業者が公開している、月{costBasketGb}以上の最も安いプランである。ITUは世界銀行の所得グループごとに、{costEconomies}の国・地域についての中央値を示している。グループの中央値はその国々の真ん中の値であり、平均でも、どれか1つの国の値でもない（[ITU, Facts and Figures {costIncomeYear}](source:itu-ff2026-affordability)）。'
			},
			{
				table: [
					['高所得の国・地域', '{costIncomeHigh}'],
					['高中所得の国・地域', '{costIncomeUpperMiddle}'],
					['低中所得の国・地域', '{costIncomeLowerMiddle}'],
					['低所得の国・地域', '{costIncomeLow}'],
					['世界', '{costWorld}']
				]
			},
			{
				p: 'ITUは中央値を小数第1位に丸めている。低所得の中央値は高所得の中央値の{costRatio}倍だが、丸める前の値では{costRatioMin}倍から{costRatioMax}倍のどれでもありうる。そのため、シーンは「約」と言っている。バスケットのプランは、データ量、速度、カバー範囲が異なる。同じ基本的なプランでも、同じインターネットではない。'
			},
			{
				p: 'この線は目標であり、測定値ではない。入門レベルのブロードバンドを、1か月の所得の{costTarget}未満、つまり{costTargetUnits}で、という目標である（[ブロードバンド委員会](source:broadband-commission-target-2)）。{costIncomeYear}年には、モバイルデータでは{costOf}の国・地域のうち{costMeets}がこれを満たし、自宅の回線では{costOfFixed}のうち{costMeetsFixed}である。自宅の回線の中央値は、さらに高い：'
			},
			{
				table: [
					['高所得の国・地域', '{costFixedHigh}'],
					['高中所得の国・地域', '{costFixedUpperMiddle}'],
					['低中所得の国・地域', '{costFixedLowerMiddle}'],
					['低所得の国・地域', '{costFixedLow}']
				]
			},
			{ h: '労働時間', id: 'divide-cost-work' },
			{
				p: '時間は、ITUの2025年のデータ専用モバイルのバスケットの月額価格（現地通貨）を、同じ通貨での被雇用者の時間あたり総収入の中央値で割ったものである（[ITU](source:itu-ipb-2025-baskets)、[ILOSTAT](source:ilostat-ear-ehrm-2026-12)）。為替レートは必要ない。価格は税込みである。収入は8つの国・地域すべてで所得税を引く前の値で、データのある最新の年のものである。時間は5分単位に丸め、10時間を超える場合は1時間単位に丸める。'
			},
			{
				table: [
					['英国', '{costWorkTableGBR}'],
					['インドネシア', '{costWorkTableIDN}'],
					['米国', '{costWorkTableUSA}'],
					['ブラジル', '{costWorkTableBRA}'],
					['インド', '{costWorkTableIND}'],
					['パキスタン', '{costWorkTablePAK}'],
					['マリ', '{costWorkTableMLI}'],
					['ブルキナファソ', '{costWorkTableBFA}']
				]
			},
			{
				p: 'これらの国・地域は、データが私たちの確認を通過したもののうち、世界銀行の所得グループごとに人口の多い上位2つである。確認の条件は、国全体についての最近の収入であることと、価格と同じ通貨であることである（[世界銀行](source:worldbank-income-fy2027)、[世界銀行](source:worldbank-gni-atlas-2025)、[世界銀行](source:worldbank-population)）。台湾には比較できる収入のデータがないため、含まれていない。'
			},
			{
				p: '典型的な被雇用者とは、中央値にあたる被雇用者である。半数はそれより収入が少なく、半数は多い。被雇用者は働く人の一部にすぎない。マリでは{costEmployeesMLI}、ブルキナファソでは{costEmployeesBFA}で、英国では{costEmployeesGBR}である（[ILOSTAT](source:ilostat-emp-ste-2026-12)）。農家、商人、家族従業者は中央値に含まれない。収入は調査による推計である。マリとブルキナファソでは、賃金のデータが1年前後するだけで、時間が数時間動く。高収入の人に引き上げられる平均賃金で計算すれば、時間はもっと短くなる（[ILOSTAT](source:ilostat-ear-ehra-2026-12)）。労働時間は、各国の被雇用者が報告したものである（[ILOSTAT](source:ilostat-how-xees-2026-12)、[ILOSTAT](source:ilostat-ear-emtm-2026-12)）。'
			},
			{ h: '出典と権利' },
			{
				p: 'ITUの値は、ICT Price Baskets（2025年12月公開版）と、ITUがCC BY-NC-SA 3.0 IGOライセンスで公開しているFacts and Figures 2026による。私たちはこの非営利のサイトで出典を明記して値を示し、ファイルは再配布していない。商品は事業者のページから読み取った事実であり、リンクを付けて名前を示している。ILOSTATと世界銀行はCC BY 4.0で公開している。米連邦準備制度理事会の為替レートはパブリックドメインである。'
			},
			{
				sources: [
					'itu-ipb-manual-2025',
					'itu-ipb-2008-2025',
					'itu-ipb-2025-baskets',
					'itu-ff2026-affordability',
					'broadband-commission-target-2',
					'fed-h10-2026-12-14',
					'twn-cht-prepaid-recharge-2026-12-17',
					'jpn-ahamo-plan-2026-12-17',
					'sgp-singtel-hi-2026-12-17',
					'ind-jio-prepaid-list-2026-12-17',
					'tha-true-package-2026-12-17',
					'zaf-vodacom-prepaid-data-2026-12-17',
					'deu-o2-prepaid-pricelist-2026-07',
					'mex-movistar-recarga-2026-12-17',
					'bra-claro-prezao-2026-12-17',
					'usa-verizon-prepaid-plans-2026-12-17',
					'ilostat-ear-ehrm-2026-12',
					'ilostat-ear-ehra-2026-12',
					'ilostat-ear-emtm-2026-12',
					'ilostat-how-xees-2026-12',
					'ilostat-emp-ste-2026-12',
					'worldbank-income-fy2027',
					'worldbank-gni-atlas-2025'
				]
			}
		]
	}
];
