/** Japanese text of Part 08, Scene 07, "The Internet is us" (インターネットは私たち), the end of the whole tour. */
import type { Catalog, InfoSection } from '../../../types';

export const ui: Catalog['ui'] = {
	// The sentence above the time, for a visitor who did not start the tour at its beginning.
	'ending.arrived': 'このサイトに来てから……',
	// Units of the amount of traffic, decimal like those of part one. Japanese has only `other`.
	'ending.terabytes': { other: 'テラバイト' },
	'ending.petabytes': { other: 'ペタバイト' },
	'ending.exabytes': { other: 'エクサバイト' },
	'ending.zettabytes': { other: 'ゼタバイト' },
	// The two actions at the very end of the tour.
	'ending.explore': 'インターネットを探索する',
	'ending.again': '最初から始める',
	'ending.actions': 'ツアーの終わり'
};

export const cues: Catalog['narrative']['cues'] = {
	'ending.you': 'そして、このすべてのどこかに、あなたがいます。',
	'ending.since': 'この旅を始めてから……',
	// {duration} is the time, such as "18 分 32 秒".
	'ending.time': '[[{duration}]]',
	'ending.transferred': '世界で転送されたデータは、およそ',
	// Number and unit only, as the large figures of part one.
	'ending.amount': '[[{value}]]{unit}。',
	'ending.all': 'すべて、あなたがここで過ごした間のことです。',
	'ending.message': '1通のメッセージ。',
	'ending.photograph': '1枚の写真。',
	'ending.idea': '1つのアイデア。',
	'ending.together': '何十億もの人が、私たちが共に築いたネットワークでつながっています。',
	// インターネット is wider than a line of this size: the zero-width space (\u200b) lets it break as
	// インター／ネット, and word joiners (\u2060) keep the other letters together.
	'ending.internet': '[[これが、イ\u2060ン\u2060タ\u2060ー\u200bネ\u2060ッ\u2060ト\u2060。]]'
};

export const scenes: Catalog['narrative']['scenes'] = {
	'ending-home':
		'世界の人々が地球から消えていく。視点は太平洋へ向かう。そこには衛星、航空機、船、台湾とカリフォルニアを結ぶケーブルがある。視点は台湾の上空から、パート3の都市、建物、住まいへと降りていき、コンピューターに至る。その画面には、このサイトの始まりが映っている。',
	'ending-since':
		'視点はコンピューターを離れ、最初の画面の地球まで上がる。あなたの旅がどれだけ続いたか、そしてその間に世界がどれだけのトラフィックを送ったかが示される。続いて、パート1と同じ1 TBのハードディスクが1台現れ、それを積み重ねた山が、そのトラフィックの量まで伸びていく。',
	'ending-earth':
		'積み重ねが消え、地球全体が戻ってきて、ゆっくりと回る。人々、ケーブル、衛星、地上局が淡く描かれている。1通のメッセージが、太平洋を横断するケーブルに沿って進む。最後に「これが、インターネット。」という文が現れる。'
};

export const info: readonly InfoSection[] = [
	{
		id: 'divide-ending',
		title: 'インターネットは私たち',
		blocks: [
			{
				p: '最後のシーンは、ツアーの場所をさかのぼる。パート6の人々、パート5の航空機、船、衛星、パート4の太平洋を横断するケーブル、そしてパート3の海岸、都市、住まいを通り、パート3の始まりのコンピューターまで降りていく。どの画面もそのパートで示したものと同じで、そのパートの注がそのまま当てはまる。'
			},
			{
				p: 'コンピューターの画面には、このサイトの最初の画面を描いた絵が映る。同じ地球の画像から作ったものである。あなたの画面のコピーではなく、そのためにあなたのデバイスから何かを読み取ることもない。'
			},
			{ h: 'あなたの旅の長さ', id: 'divide-ending-journey' },
			{
				p: 'この時間は、実際に見ていた時間である。このタブが表示されている間は数え、隠れている間、最小化されている間、スリープ中は止まる。パート1でツアーを始めたときに始まり、同じタブであれば、ほかのパート、自由な探索、ページの再読み込みをまたいで続く。'
			},
			{
				p: 'この時間は、このタブの中だけ、ブラウザーのセッションストレージに保存される。保存されるのはミリ秒単位の2つの長さで、1つはこのサイトに来てからの時間、もう1つはツアーを始めてからの時間である。日付も識別子もCookieもなく、どこにも送信されず、タブを閉じると消える。ページの再読み込み中は数えない。'
			},
			{
				list: [
					'パート1でツアーを始めなかった場合、たとえば後のパートを直接開いた場合は、サイトにいた時間しかわからない。そのときは、文がそう述べる。',
					'保存した値が読み取れない場合は、その時点から数え直す。',
					'「最初から始める」を押すと、時間はゼロに戻る。'
				]
			},
			{ h: '旅の間のトラフィック', id: 'divide-ending-traffic' },
			{
				p: 'この量は、パート1の推計である{year}年の{annual}を、1年に均等に割り振ったものである。'
			},
			{
				table: [
					['{year}年の秒数', '{seconds}'],
					['{annual} ÷ 秒数', '毎秒{rate} TB'],
					['あなたの旅', '毎秒{rate} TB × 旅の秒数']
				]
			},
			{
				p: 'これは1年の平均にあなたの時間を掛けたものである。あなたがここにいた間のトラフィックを測ったものではない。実際のトラフィックは時間帯や日によって変わる。単位はパート1と同じく10進法である。1 TBは10¹²バイト、1 PBは10¹⁵、1 EBは10¹⁸、1 ZBは10²¹バイトである。量は切り捨て、有効数字は最大3桁とする。'
			},
			{ h: 'ハードディスク', id: 'divide-ending-drives' },
			{
				p: '積み重ねは、パート1の1 TBのハードディスクでできている。台数は、バイト単位の量を10¹²で割ったものである。1台に満たない端数は、高さの一部として描く。'
			},
			{
				p: 'ハードディスクは、このトラフィックが記憶装置をどれだけ埋めるかを示す。トラフィックとは、ある接続から別の接続へ移動するデータである。保存されるものではなく、積み重ねは誰かがそれを保存しているという意味ではない。'
			},
			{ h: '最後の画面' },
			{
				p: '最後の地球には、それぞれのパートより淡く、パート6の人々、パート5の遠く離れた場所、衛星、地上局、最初の画面のネットワーク、パート4のケーブルが描かれている。1通のメッセージがケーブルの中を通って太平洋を渡る。これは説明のために描いたもので、実際のトラフィックを示すものではない。'
			}
		]
	}
];
