/** English text of Part 08, Scene 07, "The Internet is us", the end of the whole tour. Keys: `ui` interface and figures, `cues` sentences, `scenes` descriptions for screen readers. */
import type { InfoSection } from '../../../types';

export const ui = {
	// The sentence above the time, for a visitor who did not start the tour at its beginning.
	'ending.arrived': 'Since you came to this site…',
	// Units of the amount of traffic, decimal like those of part one: a terabyte is 10¹² bytes.
	'ending.terabytes': { one: 'terabyte', other: 'terabytes' },
	'ending.petabytes': { one: 'petabyte', other: 'petabytes' },
	'ending.exabytes': { one: 'exabyte', other: 'exabytes' },
	'ending.zettabytes': { one: 'zettabyte', other: 'zettabytes' },
	// The two actions at the very end of the tour.
	'ending.explore': 'Explore the Internet',
	'ending.again': 'Start Again',
	'ending.actions': 'End of the tour'
} as const;

export const cues = {
	'ending.you': 'And somewhere in all of this, there’s you.',
	'ending.since': 'Since you began this journey…',
	// {duration} is the time, such as "18 minutes, 32 seconds".
	'ending.time': '[[{duration}]]',
	'ending.transferred': 'The world has transferred approximately',
	// {unit} is one of the units above, in the form that suits {value}.
	'ending.amount': '[[{value}]] {unit}.',
	'ending.all': 'All of that, in the time you’ve spent here.',
	'ending.message': 'A message.',
	'ending.photograph': 'A photograph.',
	'ending.idea': 'An idea.',
	'ending.together': 'Billions of people, connected by a network we built together.',
	'ending.internet': '[[This is the Internet.]]'
} as const;

export const scenes = {
	'ending-home':
		'The people of the world fade from the Earth. The view turns to the Pacific, with its satellites, an aircraft, a ship and the cable between Taiwan and California, and comes down over Taiwan into the city, the building and the home of part three, to the computer. Its screen shows the beginning of this site.',
	'ending-since':
		'The view leaves the computer and rises to the Earth of the first picture. It shows how long your journey has lasted and how much traffic the world sent in that time. Then one 1 TB hard drive, the same as in part one, and a stack of them growing to the amount of that traffic.',
	'ending-earth':
		'The stack fades and the whole Earth returns, slowly turning, with its people, cables, satellites and ground stations faintly drawn. A message runs along the cable across the Pacific. The last sentence: This is the Internet.'
} as const;

export const info: readonly InfoSection[] = [
	{
		id: 'divide-ending',
		title: 'The Internet is us',
		blocks: [
			{
				p: 'The final scene retraces the journey from the map of Internet users past the satellites, plane and ship to the cable across the Pacific. We follow it back to Taiwan and return to the computer in Taipei. The notes for each scene still apply.'
			},
			{
				p: 'The screen of the computer shows a drawing of the first picture of this site, made from the same image of the Earth. It is not a copy of your screen, and nothing on your device is read for it.'
			},
			{ h: 'How long your journey has lasted', id: 'divide-ending-journey' },
			{
				p: 'The time is active viewing time. It counts while this tab is visible and stops while it is hidden, minimized or asleep. It begins when you start the tour in part one and goes on through the other parts, Explore, and reloads of the page in the same tab.'
			},
			{
				p: 'The timer saves two durations in this tab’s session storage, one since you opened the site and one since you started the tour. It stores them in milliseconds without dates, identifiers or cookies. The timer keeps these values on your device and pauses during reloads.'
			},
			{
				list: [
					'If you did not start the tour in part one, for example because you opened a later part directly, we know only how long you have been on the site, and the sentence says so.',
					'If what is kept cannot be read, counting begins again from that moment.',
					'Start Again sets the time back to zero.'
				]
			},
			{ h: 'The traffic during your journey', id: 'divide-ending-traffic' },
			{
				p: 'The amount uses the estimate of part one, {annual} in {year}, spread evenly over the year:'
			},
			{
				table: [
					['Seconds in {year}', '{seconds}'],
					['{annual} ÷ seconds', '{rate} TB per second'],
					['Your journey', '{rate} TB per second × its seconds']
				]
			},
			{
				p: 'This is the yearly average multiplied by your time. It is not a measurement of the traffic while you were here: real traffic changes with the hour and the day. Units are decimal, as in part one: 1 TB is 10¹² bytes, 1 PB is 10¹⁵, 1 EB is 10¹⁸ and 1 ZB is 10²¹. The amount is rounded down, to three significant digits at most.'
			},
			{ h: 'The drives', id: 'divide-ending-drives' },
			{
				p: 'The stack is made of the 1 TB hard drive of part one. The number of drives is the amount in bytes divided by 10¹². A part of a drive is drawn as a part of its height.'
			},
			{
				p: 'The drives show how much storage the traffic would fill. The stack illustrates the volume of data transferred. It tells us nothing about how much of that data anyone stores.'
			},
			{ h: 'The last picture' },
			{
				p: 'People, remote locations, satellites, ground stations and cables reappear faintly on the globe. An animated message crosses the Pacific by cable to illustrate one possible route.'
			}
		]
	}
];
