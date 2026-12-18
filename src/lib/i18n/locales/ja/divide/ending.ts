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
	'ending.you': 'そして、このネットワークに、あなたもつながっています。',
	'ending.since': 'この旅を始めてから……',
	// {duration} is the time, such as "18 分 32 秒".
	'ending.time': '[[{duration}]]',
	'ending.transferred': 'その間に世界でやり取りされたデータは、推計で',
	// Number and unit only, as the large figures of part one.
	'ending.amount': '[[{value}]]{unit}。',
	'ending.all': 'このサイトを見ている間だけで、これほどの量になります。',
	'ending.message': '1通のメッセージ。',
	'ending.photograph': '1枚の写真。',
	'ending.idea': '1つのアイデア。',
	'ending.together': '私たちが築いてきたネットワークが、世界の何十億もの人をつないでいます。',
	// インターネット is wider than a line of this size: the zero-width space (\u200b) lets it break as
	// インター／ネット, and word joiners (\u2060) keep the other letters together.
	'ending.internet': '[[これが、イ\u2060ン\u2060タ\u2060ー\u200bネ\u2060ッ\u2060ト\u2060。]]'
};

export const scenes: Catalog['narrative']['scenes'] = {
	'ending-home':
		'人々を表す点が薄れ、太平洋が見えてくる。衛星や飛行機、船、台湾とカリフォルニアを結ぶ海底ケーブルが見える。視点は台湾の上空から街へ、集合住宅の一室へと降りていく。そこにあるパソコンの画面には、このサイトの最初の場面が映っている。',
	'ending-since':
		'視点がパソコンから離れ、ツアー冒頭の地球へと戻る。経過時間と、その間に世界でやり取りされた推定データ量が表示される。1 TBのハードディスクが現れ、同じ量のデータを保存するのに必要な台数まで積み上がる。',
	'ending-earth':
		'積み重ねが消え、地球全体が戻ってきて、ゆっくりと回る。人々、ケーブル、衛星、地上局が淡く描かれている。1通のメッセージが、太平洋を横断するケーブルに沿って進む。最後に「これが、インターネット。」という文が現れる。'
};

export const info: readonly InfoSection[] = [
	{
		id: 'divide-ending',
		title: '私たちがつくるインターネット',
		blocks: [
			{
				p: '最後のシーンでは、ツアーで見てきた景色を逆にたどる。世界の人々、飛行機や船、衛星、太平洋を横断する海底ケーブルを経て、海岸から街へ、そしてデータの旅が始まった部屋のパソコンへと戻る。各場面の出典や前提は、それぞれの章の注記に示した。'
			},
			{
				p: 'パソコンに映っているのは、このサイトの最初の場面を、同じ地球の画像を使って再現したものである。閲覧中の端末の画面を取得したり複製したりすることはない。'
			},
			{ h: '経過時間の計り方', id: 'divide-ending-journey' },
			{
				p: 'タイマーは、ツアーを最初から始めた時点から、このタブが表示されている時間を数える。別のタブに切り替えたときや、ウィンドウを最小化したとき、端末がスリープ中のときは一時停止する。同じタブであれば、別の章への移動、自由探索、ページの再読み込みを経ても計測を引き継ぐ。'
			},
			{
				p: 'タイマーがこのタブのセッションストレージに保存するのは、サイトを開いてからとツアーを始めてからの2つの経過時間（ミリ秒）だけである。タイマーは日付や識別子を記録せず、Cookieも使わない。計測した時間は外部に送信せず、タブを閉じると消える。再読み込み中は計測しない。'
			},
			{
				list: [
					'途中の章を直接開いた場合など、ツアーを最初から始めていない場合は、サイトを開いてからの時間を表示する。',
					'保存した値が読み取れない場合は、その時点から数え直す。',
					'「最初から始める」を押すと、時間はゼロに戻る。'
				]
			},
			{ h: '閲覧中の推定通信量', id: 'divide-ending-traffic' },
			{
				p: '冒頭で紹介した{year}年の年間通信量の推計値{annual}を、1年間の秒数で割って毎秒の平均を求めた。'
			},
			{
				table: [
					['{year}年の秒数', '{seconds}'],
					['{annual} ÷ 秒数', '毎秒{rate} TB'],
					['あなたの旅', '毎秒{rate} TB × 旅の秒数']
				]
			},
			{
				p: 'この表示は、年間の平均通信速度に経過時間を掛けた推計値である。実際の通信量は時間帯や日によって変動する。単位は10進法で、1 TBは10¹²バイト、1 PBは10¹⁵バイト、1 EBは10¹⁸バイト、1 ZBは10²¹バイトに相当する。表示は有効数字を最大3桁とし、それより下の桁は切り捨てる。'
			},
			{ h: 'ハードディスク', id: 'divide-ending-drives' },
			{
				p: '冒頭と同じ容量1 TBのハードディスクを積み上げた。データ量をバイト単位で表して10¹²で割ると台数が求まる。1台に満たない端数は、その割合に応じた高さで描く。'
			},
			{
				p: 'ハードディスクを積み上げた図は、通信量を記憶容量に置き換えて表したものである。通信量はネットワークを流れるデータの量であり、誰かがそのすべてを保存しているという意味ではない。'
			},
			{ h: '最後の画面' },
			{
				p: '最後に映る地球には、人々、遠隔地の通信設備、衛星、地上局、ネットワーク、海底ケーブルが淡く描かれる。太平洋を渡るメッセージの動きは、通信の仕組みを説明するためのものである。'
			}
		]
	}
];
