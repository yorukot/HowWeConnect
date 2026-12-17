/** English text of Part 08, Scene 02, "How fast is your Internet?". Keys: `ui` interface and figures, `cues` sentences, `scenes` descriptions for screen readers. */
import type { InfoSection } from '../../../types';

export const ui = {
	// The legend of the atlas, shared by all its layers.
	'atlas.few': 'Too few tests',
	'atlas.none': 'No data',
	'atlas.speed.fixed.download': 'Average download speed, tests over Wi-Fi or Ethernet',
	'atlas.speed.mobile.download': 'Average download speed, tests over mobile networks',
	'atlas.speed.fixed.upload': 'Average upload speed, tests over Wi-Fi or Ethernet',
	'atlas.speed.mobile.upload': 'Average upload speed, tests over mobile networks',
	'atlas.speed.fixed.latency': 'Latency without load, tests over Wi-Fi or Ethernet',
	'atlas.speed.mobile.latency': 'Latency without load, tests over mobile networks',
	'atlas.speed.note': 'Speed tests that people chose to run on a phone or tablet. Not every home. Source: Speedtest® by Ookla®.',
	'unit.milliseconds': '{value} ms',
	'speed.figure.median': 'Half of the countries average more than',
	'speed.figure.median.note': 'Median of the country averages; each country counts once.',
	'speed.figure.clock': 'Time since the download began',
	'speed.figure.clock.note': 'Idealized: the size of the file divided by each average speed.',
	'speed.info.row': '{speed}, {tests} tests: {time}',
	// Names in the pictures: the country, and under it what was measured there.
	'divide.speed-twn': '{speedNameTWN}\n{speedFixedTWN}',
	'divide.speed-ind': '{speedNameIND}\n{speedFixedIND}',
	'divide.speed-nga': '{speedNameNGA}\n{speedFixedNGA}',
	'divide.speed-deu': '{speedNameDEU}\n{speedFixedDEU}',
	'divide.speed-usa': '{speedNameUSA}\n{speedFixedUSA}',
	'divide.speed-bra': '{speedNameBRA}\n{speedFixedBRA}',
	'divide.speed-ind-mobile': '{speedNameIND}\n{speedMobileIND} mobile · {speedFixedIND} fixed',
	'divide.speed-kor-mobile': '{speedNameKOR}\n{speedMobileKOR} mobile · {speedFixedKOR} fixed',
	'divide.speed-deu-upload': '{speedNameDEU}\n{speedFixedDEU} down · {speedUploadDEU} up',
	'divide.speed-jpn-latency': '{speedNameJPN}\n{speedFixedJPN} · {speedLatencyJPN}',
	'divide.speed-twn-latency': '{speedNameTWN}\n{speedFixedTWN} · {speedLatencyTWN}',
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
} as const;

export const cues = {
	'speed.question': 'How fast is the Internet where you live?',
	'speed.fixed':
		'Each country takes the color of its average download speed in speed tests over Wi-Fi or Ethernet, from July to September {year}.',
	'speed.tests': 'These are tests that people chose to run on a phone or tablet: not the speed of every home.',
	'speed.half': 'Half of the {count} countries with enough tests average more than {median}.',
	'speed.mobile': 'And what happens when you switch to mobile data?',
	'speed.faster':
		'In {count} of {of} countries, tests over mobile networks were faster on average than tests over Wi-Fi or Ethernet.',
	'speed.upload': 'Sending is slower than receiving: in the middle country, the average upload is {share} of the download.',
	'speed.latency':
		'And fast is not the same as near. Latency, the wait for an answer from the test server, has a map of its own.',
	'speed.game': 'How long would it take to download a {size} game?',
	'speed.same': 'The same file in five countries, each at the average speed of its tests. The clock starts for all at once.',
	'speed.first': 'The first file is complete after {time}. The others are still downloading.',
	'speed.last': 'At the slowest of the five averages, the file takes {time}.',
	'speed.ideal': 'These times are idealized: a real download meets overhead, busy servers and Wi-Fi, and takes longer.',
	'speed.pay': 'Now imagine paying for that data.'
} as const;

export const scenes = {
	'speed-fixed':
		'The points of people fade, and the countries take colors: pale blue where speed tests downloaded slowly on average, dark blue where they were fast, in steps that each double the speed. Dots mark countries with too few tests, hatching those without data. A legend in the lower corner gives the steps. Names give the averages of Taiwan, India, Nigeria and Germany. Then the globe turns to the Americas, where the United States and Brazil are named.',
	'speed-mobile':
		'The colors change to the tests over mobile networks while the globe turns to Asia. More countries have too few tests. India and South Korea are named with both averages: in both, mobile tests were faster.',
	'speed-upload':
		'The colors change to upload speeds, mostly paler than those of download. Germany is named with both. Then the globe turns to East Asia, and the colors change to latency, in orange, darker for a longer wait: Japan is fast but waits longer than Taiwan.',
	'speed-race':
		'Five plates of a hundred drives, one gigabyte per drive, rise from the United States, Brazil, Nigeria, India and Taiwan and stand above the globe, each joined to its country by a thin line. From the same moment they fill with blue, drive by drive, each at the average speed of its country, while a clock counts the minutes. The United States finishes first; the others are partly full, and their shares are named. Then the clock runs faster until Nigeria has the whole file too, and the times of all five are named. The plates go, and the globe returns with its people.'
} as const;

export const info: readonly InfoSection[] = [
	{
		id: 'divide-speed',
		title: 'How fast the Internet is',
		blocks: [
			{
				p: 'The colors on the globe are averages of speed tests, one value per country, from {speedFrom} to {speedTo}. They come from [Ookla’s open data](source:ookla-open-data-2026q3-fixed): the only source we found that measures nearly every country in the same way, in the same quarter, under a license that lets us show it.'
			},
			{ h: 'What was measured', id: 'divide-speed-statistic' },
			{
				p: 'People ran the Speedtest app on a phone or tablet, with its location on: {speedTestsFixed} tests over Wi-Fi or Ethernet and {speedTestsMobile} over mobile networks in the quarter. Ookla publishes them as tiles of about {speedTile}, each with the mean of its tests and their number. We joined the tiles to countries and took the mean of all the tests of a country. [Ookla, description of the tiles](source:ookla-open-data-readme).'
			},
			{
				p: '“Fixed” here means a test from a phone or tablet over Wi-Fi or Ethernet. A phone on the Wi-Fi of a 4G or 5G router counts as fixed, too. It is not the speed of a cable to every home: Wi-Fi, the device and the server can all hold a test back, and the speed that people pay for is another number.'
			},
			{
				p: 'The values are means of tests, not medians. A few very fast tests pull a mean up. People who test often count more, and people who never test do not count at all. The tiles cannot give the median of all tests.'
			},
			{
				p: 'The colors double from step to step, at {speedStops} Mbps, because the averages span a wide range: from {speedLowest} to {speedHighest}. On the map of tests over Wi-Fi or Ethernet the six classes hold {speedClassesFixed} countries. Countries with fewer than {speedMinimum} tests in the quarter are dotted: “too few tests”. Countries without data are hatched. Neither is ever drawn as slow.'
			},
			{
				p: 'The reference of {speedMedianFixed} is the median of the country averages: half of the {speedMedianCountriesFixed} countries with enough tests average more, half less. Each country counts once, whatever its size. For tests over mobile networks it is {speedMedianMobile}, over {speedMedianCountriesMobile} countries. There is no verified global median of these tests, and neither number is “the speed of the world”.'
			},
			{ h: 'Mobile', id: 'divide-speed-mobile' },
			{
				p: 'The mobile map uses the tests over mobile networks: the same app, the same quarter, the same statistic. There are fewer of them, so more countries have too few. Tests over mobile networks averaged more than those over Wi-Fi or Ethernet in {speedMobileFaster} of the {speedMobileOf} countries with enough of both. They are different tests, by different people, in different places, so the two maps compare kinds of connection only roughly. [Ookla, mobile tiles](source:ookla-open-data-2026q3-mobile).'
			},
			{ h: 'Upload and latency', id: 'divide-speed-upload' },
			{
				p: 'In the median country, tests over Wi-Fi or Ethernet upload at {speedUploadShareFixed} of their download speed, and tests over mobile networks at {speedUploadShareMobile}. In Germany the average test downloads at {speedFixedDEU} and uploads at {speedUploadDEU}.'
			},
			{
				p: 'Latency is the time to the test server and back while nothing else is sent, as Ookla measures it; it is not the time to reach any website. For latency we take the median of the tile means, weighted by their tests, because a few very slow tests pull its mean up. Its map has its own colors, darker for a longer wait, doubling at {speedLatencyStops} ms. Tests in Japan average {speedFixedJPN}, with a latency of {speedLatencyJPN}; tests in Taiwan {speedFixedTWN}, with {speedLatencyTWN}.'
			},
			{ h: 'One file, five countries', id: 'divide-speed-download' },
			{
				p: 'Five countries download the same file of {speedFile} at the same moment, each at the average download speed of its tests over Wi-Fi or Ethernet. Taiwan, where this project begins, and the most populous country of four other regions of the world, so that no country was chosen for its speed: the United States, Brazil, Nigeria and India. Each drive of a plate is a gigabyte.'
			},
			{
				p: 'The time is the size of the file in bits divided by the speed in bits per second. At {speedRefMbps1000} the file would take {speedRef1000}; at {speedRefMbps1}, {speedRef1}. For the five countries:'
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
				p: 'This is an idealized model. It leaves out the overhead of the protocols, slow servers, Wi-Fi, congestion and everything else that slows a real download, and a speed test is not a game store. The times say how long the file would take at the average speed measured in a country, not how long a download takes there. Within a country the results of the tests differ widely.'
			},
			{ h: 'Compared with M-Lab', id: 'divide-speed-mlab' },
			{
				p: 'As a check we compared the averages with the tests of M-Lab (NDT), whose data are free of rights. Over the {speedMlabCountries} countries with at least {speedMinimum} tests in both, the two order the countries in much the same way: Spearman’s correlation is {speedMlabSpearman} for download, and {speedMlabUploadSpearman} for upload over {speedMlabUploadCountries} countries. But in the middle country Ookla’s value is {speedMlabRatio} times M-Lab’s. M-Lab gives medians of tests over a single connection, to other servers, run by other people, and a paired study found that the two tools differ in their design and in the servers they use. The two cannot stand side by side, so M-Lab’s numbers are not on the globe. [M-Lab, Monthly Stats](source:mlab-monthly-stats-2026q3). [MacMillan and others, 2023](source:macmillan-2023-ookla-ndt7).'
			},
			{ h: 'Countries without color', id: 'divide-speed-coverage' },
			{
				p: 'Tests over Wi-Fi or Ethernet: {speedMeasuredFixed} countries with enough tests, {speedFewFixed} with too few, {speedNoDataFixed} without any test, and {speedNotCoveredFixed} that this release does not cover. Tests over mobile networks: {speedMeasuredMobile}, {speedFewMobile}, {speedNoDataMobile} and {speedNotCoveredMobile}. The release does not cover {speedNotCovered}; they are drawn as without data.'
			},
			{
				p: 'The shapes of the countries are Natural Earth’s, at 1:50m, in the public domain. Somaliland is drawn with Somalia and Northern Cyprus with Cyprus, as the tests count them. French Guiana, Guadeloupe, Martinique, Réunion and Mayotte are part of France, so their tests are in France’s value. Gibraltar is too small for these shapes. The borders are those that Natural Earth draws and say nothing about claims. [Natural Earth](source:natural-earth-admin0-50m).'
			},
			{ h: 'Sources and license', id: 'divide-speed-sources' },
			{ p: '{speedAttribution}' },
			{
				p: 'The tables that we derived from these data are published with the site under the same license, [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), for use that is not commercial.'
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
