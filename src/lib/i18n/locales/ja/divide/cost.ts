/** Japanese text of Part 08, scene "cost" ("How much does the Internet cost?"), in the English key order. */
import type { Catalog, InfoSection } from '../../../types';

export const ui: Catalog['ui'] = {
	'cost.tier': '{from}〜{to}',
	'cost.tier-up': '{from}以上',
	'cost.the': '{place}',
	// Intl prints "1 時間" and "10 分" with spaces; the space between them matches.
	'cost.hours-minutes': '{hours} {minutes}',
	// Rows of the tables in the notes. The fixed rows are table cells (no 。), also quoted in parentheses.
	'cost.offer': '{days}で{gb}、{price}（{usd}）。',
	'cost.offer-daily': '{days}にわたり1日{gb}、ほかに1回のみ{once}、{price}（{usd}）。',
	'cost.offer-next': '予算を超える最も安いプランは{offer}',
	// Two sentences in one cell of the table; each ends with 。, so no space between them.
	'cost.cell': '{first}{second}',
	// A row where the budget buys nothing; {offer} is a whole sentence as above.
	'cost.offer-none': '{budget}で利用できるプランはありません。最安プランは{offer}',
	'cost.fixed-free': '月額{price}、{speed}、工事費なし。',
	'cost.fixed-install': '月額{price}、{speed}、工事費は月額の{install}。',
	'cost.work-row': '{gb}で{price}、時給{wage}（{year}年）：{time}。',

	// The names in the pictures.
	'divide.cost-group-high': '高所得\n{costGroupHigh}',
	'divide.cost-group-upperMiddle': '高中所得\n{costGroupUpperMiddle}',
	'divide.cost-group-lowerMiddle': '低中所得\n{costGroupLowerMiddle}',
	'divide.cost-group-low': '低所得\n{costGroupLow}',
	'divide.cost-target': '目標 {costTarget}未満',
	'divide.cost-work-gbr': 'イギリス\n{costWorkGBR}',
	'divide.cost-work-idn': 'インドネシア\n{costWorkIDN}',
	'divide.cost-work-usa': 'アメリカ合衆国\n{costWorkUSA}',
	'divide.cost-work-bra': 'ブラジル\n{costWorkBRA}',
	'divide.cost-work-ind': 'インド\n{costWorkIND}',
	'divide.cost-work-pak': 'パキスタン\n{costWorkPAK}',
	'divide.cost-work-mli': 'マリ\n{costWorkMLI}',
	'divide.cost-work-bfa': 'ブルキナファソ\n{costWorkBFA}'
};

export const cues: Catalog['narrative']['cues'] = {
	'cost.basket': '月{gb}以上の基本プランの料金は、1人あたりの月間所得の何％にあたるでしょうか。',
	'cost.twenty': '所得に占める割合の中央値は、低所得の国・地域では高所得の国・地域の約{ratio}倍です。',
	'cost.work': '月々の通信料を払うには、現地の時給の中央値で何時間働く必要があるでしょうか。',
	'cost.employee': '{shortPlace}では約{short}、{longPlace}では約{long}です。',
	'cost.close': '回線が通っていても、料金が高くて利用できない人もいます。'
};

export const scenes: Catalog['narrative']['scenes'] = {
	'cost-income':
		'4本のオレンジ色の棒が同じ位置から右に伸びる。料金が月間所得に占める割合の中央値は、所得の高いグループから順に0.4%、1.2%、2.8%、8%。縦線が目標の2%を示す。',
	'cost-work':
		'棒に代わって8個の時計が並ぶ。1周は労働1時間分を表す。英国では1周に満たず、マリとブルキナファソでは何周にもなる。視点が地球に戻る。'
};

export const info: readonly InfoSection[] = [
	{
		id: 'divide-cost',
		title: 'インターネットにはいくらかかるのか',
		blocks: [
			{
				p: 'グラフはモバイルデータ料金が所得に占める割合を、時計は月額料金に相当する労働時間を示す。参考として、予算約{costBudget}で各国の1事業者が提供するプランと、自宅の回線の月額も表にまとめた。利用期間やデータ量の制限は異なる。'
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
				p: 'ほかの通貨の価格は、{costRateDate}のニューヨークにおける正午の買い相場（noon buying rates）で換算した（[米連邦準備制度理事会、H.10](source:fed-h10-2026-12-14)）。予算との差が数パーセント以内の商品もあるため、ドルが少し動くだけで結果が変わる。メキシコの4週間のプランは、予算をわずか数セント上回るだけである。'
			},
			{
				list: [
					'1か国につき1つの事業者、1日だけの調査である。ほかの事業者やその別ブランドは、より多くをより安く売っているかもしれない。可能な場合は、回線契約数が最も多い事業者を選んだ。メキシコとブラジルでは、最大手の事業者が私たちのプログラムにページを読ませなかったため、最大手ではないMovistarとClaroの商品を使っている。これらはその国を代表するものではない。',
					'米国：Verizon Prepaidの価格は税金と手数料を含まないため、実際の価格はこれより高い。Verizonのより安いブランドは調べていないので、この例は米国の事業者全体については何も示さない。',
					'日本：調べた限り、ドコモは消費者向けのプリペイドのデータプランを販売していない。次の段階は、オンラインのプランahamoで、月ごとの契約である。',
					'メキシコ：{costShortMEX}有効期間は{costShortDaysMEX}で4週間に満たないため、数えない。',
					'インドでは{costDaysIND}にわたる1日ごとのデータ量に、1回分が加わる。使わなかった分は翌日に持ち越せない。',
					'ブラジル：同じページのQ&Aでは、YouTube用のデータをこの量の内側に数えており、そうであれば一般の用途に使える量は少なくなる。私たちは商品の記載そのものに従う。',
					'タイ：この安いパックには、レストランチェーンの割引コードが付いている。タイのパックの多くは、速度を数メガビット毎秒に制限している。',
					'有効期間は異なる。インドのプランは{costDaysIND}、台湾は{costDaysTWN}、その他は約4週間である。また、ギガバイト数は速度について何も示さない。',
					'税込みであるとページに書かれている場合は税込みである（日本、シンガポール、タイ、南アフリカ、ドイツ）。台湾、インド、メキシコ、ブラジルでは、ページに記載がない。',
					'これらは公開されている商品であり、人々が実際に使う量や、ふだんの請求で払う額ではない。商品は頻繁に変わる。'
				]
			},
			{
				p: '{costWorldMedianYear}年、ITUの基本的なモバイルの料金プランの価格の中央値は、米ドル建ての価格がある{costPriced}の国・地域で{costWorldMedian}であった。これを下回るのが{costBelow}、ちょうど同じが{costAtMedian}、上回るのが{costAbove}である（[ITU](source:itu-ipb-2008-2025)、[ITU](source:itu-ipb-2025-baskets)）。'
			},
			{ h: '自宅の回線', id: 'divide-cost-home' },
			{
				p: '自宅の回線の価格は、ITUの2025年の固定ブロードバンドのバスケットによる。最大手の事業者の、月5 GB以上の最も安いプランで、税込み、米ドル建てである（[ITU](source:itu-ipb-2025-baskets)）。ある国の最も安いプランが、別の国のものの1,000倍の速度を持つこともある。そのため、表では公称速度が同じグループの中でだけプランを比べる。公称速度は実測の速度ではない。'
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
				p: '棒の長さは、料金が月間所得に占める割合の各グループの中央値を示す。月間所得は、子どもを含む全人口で年間の国民総所得を割り、さらに12で割った値である。'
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
				p: 'ITUは中央値を小数第1位までに丸めている。公表値では低所得グループの負担率は高所得グループの{costRatio}倍だが、丸める前の値で比べると{costRatioMin}倍から{costRatioMax}倍までの幅があり得る。このため、ツアーでは「約」を付けている。また、同じ基準を満たす基本プランでも、使えるデータ量や速度、サービスの提供範囲は国によって異なる。'
			},
			{
				p: 'この線は目標であり、測定値ではない。入門レベルのブロードバンドを、1か月の所得の{costTarget}未満で、という目標である（[ブロードバンド委員会](source:broadband-commission-target-2)）。{costIncomeYear}年には、モバイルデータでは{costOf}の国・地域のうち{costMeets}がこれを満たし、自宅の回線では{costOfFixed}のうち{costMeetsFixed}である。自宅の回線の中央値は、さらに高い：'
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
				p: '典型的な被雇用者とは、中央値にあたる被雇用者である。半数はそれより収入が少なく、半数は多い。被雇用者は働く人の一部にすぎない。マリでは{costEmployeesMLI}、ブルキナファソでは{costEmployeesBFA}で、英国では{costEmployeesGBR}である（[ILOSTAT](source:ilostat-emp-ste-2026-12)）。農家、商人、家族従業者は中央値に含まれない。収入は調査による推計であり、年によって変わる。1年前の賃金の中央値を使うと、1か月分のデータに必要な時間は、ブルキナファソでは{costTimeBFA}ではなく{costTimeYearBeforeBFA}、マリでは{costTimeMLI}ではなく{costTimeYearBeforeMLI}になる。高収入の人に引き上げられる平均賃金で計算すれば、時間はもっと短くなる（[ILOSTAT](source:ilostat-ear-ehra-2026-12)）。労働時間は、各国の被雇用者が報告したものである（[ILOSTAT](source:ilostat-how-xees-2026-12)、[ILOSTAT](source:ilostat-ear-emtm-2026-12)）。'
			},
			{ h: '出典と権利' },
			{
				p: 'ITUの値は2つの出版物による。ICT Price Baskets（2025年12月公開版）にはライセンスの記載がなく、ITUのウェブサイトはすべての権利を留保している。私たちはその値を事実として出典を明記して引用し、ファイルは再配布していない。Facts and Figures 2026はCC BY-NC-SA 3.0 IGOライセンスで公開されており、私たちはこの非営利のサイトで出典を明記してその値を示している。商品は事業者のページから読み取った事実であり、リンクを付けて名前を示している。ILOSTATと世界銀行はCC BY 4.0で公開している。米連邦準備制度理事会の為替レートはパブリックドメインである。'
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
