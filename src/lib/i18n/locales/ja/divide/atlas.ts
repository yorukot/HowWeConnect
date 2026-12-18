/** Japanese text of the Internet Atlas in Explore, including country profiles and comparisons. */
import type { Catalog, InfoSection } from '../../../types';

export const ui: Catalog['ui'] = {
	// The country layers of the Earth view.
	'atlas.set': '国別データ',
	'atlas.set.none': 'なし',
	'atlas.group.people': '人々',
	'atlas.group.speed': 'スピードテスト',
	'atlas.group.addresses': 'IPアドレス',
	'atlas.layer.adoption': 'インターネット利用率',
	'atlas.layer.coverage-3g': '3Gの人口カバー率',
	'atlas.layer.coverage-4g': '4Gの人口カバー率',
	'atlas.layer.fixed-download': '下り速度（Wi-Fi・有線LAN）',
	'atlas.layer.mobile-download': '下り速度（モバイル回線）',
	'atlas.layer.fixed-upload': '上り速度（Wi-Fi・有線LAN）',
	'atlas.layer.mobile-upload': '上り速度（モバイル回線）',
	'atlas.layer.fixed-latency': 'レイテンシ（Wi-Fi・有線LAN）',
	'atlas.layer.mobile-latency': 'レイテンシ（モバイル回線）',
	'atlas.layer.ipv6': 'IPv6',
	'atlas.layer.ipv4': '1人あたりのIPv4アドレス数',
	'atlas.find': '国を探す',
	'atlas.legend': '国の色分け',
	'atlas.from': '{value}以上',
	'atlas.below': '{value}未満',
	'atlas.source': '出典：{source}',
	'atlas.license': '{period} · {license}',
	'atlas.notes': 'このデータについて',
	'atlas.prices': 'ITUの国別料金データには再配布を認めるライセンスがないため、料金は地図に表示していません。',
	'atlas.year': '年',
	'atlas.year.latest': '最新',
	'atlas.year.value': '{year}年の値',
	'atlas.year.latestValue': '各国の最新の値',
	// Legends and sources.
	'atlas.percent': '{value}%',
	'atlas.adoption.title': '過去3か月にインターネットを使った人の割合',
	'atlas.adoption.note': '公表値だけを使い、欠けた値は補っていません。台湾は独自の調査による値です。',
	'atlas.adoption.taiwan': '12歳以上を対象とした国内調査（MODA）による値で、ITUの値ではありません',
	'atlas.coverage.3g.title': '3G以上のモバイル回線の電波が届く地域に住む人の割合',
	'atlas.coverage.4g.title': '4G以上のモバイル回線の電波が届く地域に住む人の割合',
	'atlas.coverage.note': '通信事業者が報告した電波の届く範囲です。実際の利用率とは異なります。',
	'atlas.ipv4.title': '国内の保有者に登録されたIPv4アドレス数（1人あたり）',
	'atlas.ipv4.unit': '1人あたり{value}個',
	'atlas.ipv4.few': '1人あたりの値は非表示',
	'atlas.ipv4.note': 'アドレスを使う場所にかかわらず、保有者の登録先で数えています。',
	'atlas.ipv4.elsewhere':
		'アドレスの大半を保有しているのは、ここに住む人々ではなく、ここに登記した企業です。そのため、1人あたりの値は表示していません。',
	'atlas.ipv4.small': '人口が少なく、1人あたりの値を示してもあまり意味がないため、表示していません。',
	'atlas.source.adoption': '世界銀行（原データはITU）、Our World in Data、台湾はMODA',
	'atlas.source.coverage': 'ITU（世界銀行経由）',
	'atlas.source.speed': 'Speedtest® by Ookla®',
	'atlas.source.ipv6': 'APNIC Labs',
	'atlas.source.ipv4': '5つの地域インターネットレジストリ、国連の人口推計',
	// Country profiles and comparisons.
	'atlas.list': '国・地域',
	'atlas.search': '国・地域の名前',
	'atlas.count': { other: '{n}の国・地域' },
	'atlas.nothing': 'その名前の国・地域はありません。',
	'atlas.closeList': '一覧を閉じる',
	'atlas.close': '国の詳細を閉じる',
	'atlas.metric.population': '人口',
	'atlas.metric.adoption': 'インターネット利用率',
	'atlas.metric.fixed-download': '下り速度（Wi-Fi・有線LAN）',
	'atlas.metric.mobile-download': '下り速度（モバイル回線）',
	'atlas.metric.ipv6': 'IPv6を使える人の割合',
	'atlas.metric.fixed-upload': '上り速度（Wi-Fi・有線LAN）',
	'atlas.metric.mobile-upload': '上り速度（モバイル回線）',
	'atlas.metric.fixed-latency': 'レイテンシ（Wi-Fi・有線LAN）',
	'atlas.metric.mobile-latency': 'レイテンシ（モバイル回線）',
	'atlas.metric.coverage-3g': '3Gの人口カバー率',
	'atlas.metric.coverage-4g': '4Gの人口カバー率',
	'atlas.metric.ipv4-count': '登録されたIPv4アドレス数',
	'atlas.metric.ipv4': '1人あたりのIPv4アドレス数',
	'atlas.metric.working-time': '1か月分のモバイルデータ料金を払うのに必要な労働時間',
	'atlas.working.none': 'この国・地域は計算の対象外',
	'atlas.working.detail':
		'時給の中央値で、{gigabytes} GB以上のプランを利用する場合。料金は{prices}、賃金は{wages}年の値です。',
	'atlas.loading': '読み込み中',
	'atlas.population.when': '{year}年の推計',
	'atlas.quarter': '{year}年第{quarter}四半期',
	'atlas.more': 'さらに表示',
	'atlas.fewer': '折りたたむ',
	'atlas.compare': 'ほかの国と比較',
	'atlas.compare.pick': '{name}と比較する国を選んでください',
	'atlas.compare.stop': '比較を終了',
	'atlas.compare.both': '{a}と{b}',
	'atlas.compare.caption': '{a}と{b}の指標別の比較',
	'atlas.measure': '指標',
	'atlas.mark': '*印：{mark}。',
	'atlas.tap': '国をクリックすると詳細が表示されます。',
	'atlas.tap.touch': '国をタップすると詳細が表示されます。'
};

export const cues: Catalog['narrative']['cues'] = {};

export const scenes: Catalog['narrative']['scenes'] = {};

export const info: readonly InfoSection[] = [
	{
		id: 'divide-atlas',
		title: 'インターネット世界地図',
		blocks: [
			{
				p: '「自由に探索」では、「国別データ」から指標を1つ選ぶと、地球儀の国々がその値で色分けされる。地球儀上の国をクリックまたはタップすると、その国のデータが読める。一覧から国を探すこともできる。もう1か国選べば、両国を比較できる。それぞれの値の横には、対象の年か期間を記した。値のない国は地球儀では斜線で示し、国の詳細には「データなし」と表示する。欠けた値をゼロとして描いたり、推計で補ったりすることはない。'
			},
			{ h: 'インターネット利用率', id: 'divide-atlas-adoption' },
			{
				p: '過去3か月にインターネットを使った人の割合で、ITUが各国の統計機関から集めている。地図には、[世界銀行](source:worldbank-internet-users)が公表した各国の最新の値を、その年とともに示す。世界銀行に値がない国には[Our World in Data](source:owid-internet-share)の値を使う。最新の値が何年のものかは国によって異なる。スライダーで年を選ぶと、その年の公表値だけが表示される。前後の年の値がわかっていても、その年の値がない国は空欄のままである。'
			},
			{
				p: 'これらの表に台湾は含まれていない。台湾の値には、12歳以上の国民に過去3か月にインターネットを使ったかどうかを尋ねる[デジタル発展部の調査](source:moda-digital-access-2025)を使った。ITUの値ではなく、人数の数え方も異なるため、台湾の値には必ず印を付けている。'
			},
			{ h: '人口カバー率', id: 'divide-atlas-coverage' },
			{
				p: '3Gまたは4Gのモバイル回線の電波が届く地域に住む人の割合で、通信事業者がITUに報告している。[世界銀行を通じて公開されているITU Data Hub](source:wb-ddh-itu-datahub)から、各国の最新の年の値を使った。電波が届いても、インターネットを使えるとは限らない。携帯電話、通信料を払うお金、電気、使いこなすための知識や技能も必要である。'
			},
			{ h: '通信速度', id: 'divide-atlas-speed' },
			{
				p: '6枚の地図には、[Ooklaのオープンデータ](source:ookla-open-data-2026q3-fixed)に基づき、2026年第3四半期にSpeedtestアプリで測定された結果を示す。上りと下りの速度は国別の平均、レイテンシは地図のタイルごとの平均値を測定回数で重み付けした中央値を使った。測定数が少ない国は点模様で示す。この公開データにはキューバ、北朝鮮、イラン、ロシア、ベラルーシ、シリアが含まれていない。計算方法は「インターネットの速さ」の注記に詳しく記した。データのライセンスはCC BY-NC-SA 4.0である。'
			},
			{ p: '{speedAttribution}' },
			{ h: 'IPアドレス', id: 'divide-atlas-addresses' },
			{
				p: 'IPv6は、[APNIC Labs](source:apnic-labs-ipv6-2026-11-15)が2026年10月17日から11月15日までにテストした利用者のうち、IPv6を使えた人の割合である。(C) APNIC Pty/Ltd.'
			},
			{
				p: 'IPv4については、5つの地域レジストリの2026年12月16日付の[統計ファイル](source:nro-delegated-stats-2026-12-16)から、各国の保有者に登録されたアドレス数を集計した。これを[国連の人口推計](source:un-wpp-2024-countries)による各国の2026年の人口で割った。アドレスは保有者の登録先で数える。企業はどこでもアドレスを使えるので、実際の使用場所とは異なることがある。セーシェルとモーリシャスでは、アドレスの大半を現地で登記した企業が保有しているため、1人あたりの値は表示しない。人口10万人未満の地域についても同様である。いずれもアドレスの総数は国・地域の詳細で確認できる。'
			},
			{ h: '地図に表示していないもの', id: 'divide-atlas-prices' },
			{
				p: 'モバイルデータと固定ブロードバンドの料金や、その負担の大きさは国別には表示していない。ITUの[料金データ](source:itu-ipb-2025-baskets)には、再配布を認めるライセンスがないからである。料金のシーンで取り上げた8つの国・地域に限り、時給が現地の中央値にあたる人が1か月分のモバイルデータ料金を払うのに必要な労働時間を、各国の詳細に示した。計算方法はそのシーンの注記に記した。'
			},
			{
				p: '国の形には、パブリックドメインのNatural Earthのデータを使った。地図上の形は、その場所を誰が統治しているかを示すものではない。'
			}
		]
	}
];
