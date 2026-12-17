/**
 * The words of the tour, keyed by cue id. [[double brackets]] mark the part set in large
 * type. `scenes` describe what is on screen for people who cannot see it.
 */
import { DIVIDE_CUES, DIVIDE_SCENES } from './divide';

export const narrative = {
	cues: {
		'traffic.lead': 'In {year}, global Internet traffic is estimated to reach',
		'traffic.figure': { one: '[[{value}]] zettabyte.', other: '[[{value}]] zettabytes.' },
		'question.lead': 'But how much is a single zettabyte?',
		'stack.this': 'This is a 1 TB hard drive.',
		'stack.need': 'You would need one billion of them to store a single zettabyte.',
		'stack.count': '[[{count}]]',
		'stack.result': 'Stacked together, they would reach nearly {distance} into space.',
		'stack.just': 'And that’s just one zettabyte.',
		'multiply.by': 'Now multiply that by {value}.',
		'multiply.year': 'That’s the estimated amount of data transferred over the Internet in {year}.',
		'second.figure': 'Nearly [[{value}]] terabytes',
		'second.every': 'are transferred every second.',
		'sample.question': 'But what do we actually use all this data for?',
		'sample.imagine': 'Imagine {amount} of mobile downloads in {year}.',
		'sample.unit': 'Each drive now represents {share} of that data.',
		'streaming.most': 'Nearly two-thirds of those downloads are streaming.',
		'streaming.share': '[[{share}]]',
		'streaming.demand': 'Most of it is watched on demand.',
		'remaining.question': 'And the remaining {amount}?',
		'remaining.messaging': 'Messaging accounts for just {share}.',
		'apps.question': 'But which apps generate all this traffic?',
		'apps.largest': 'Three apps account for more than a third of the downloads in this sample.',
		'apps.share': '[[{share}]]',
		'companies.same': 'Many of these apps belong to the same company.',
		'companies.largest':
			'Apps from just three companies account for nearly half of the downloads in this sample.',
		'companies.share': '[[{share}]]',
		'networks.home': 'But the mix looks different at home.',
		'networks.netflix': 'Netflix takes a larger share of fixed broadband downloads.',
		'networks.social': 'And social media takes a larger share on mobile networks.',
		'asking.seen': 'We’ve seen what travels across the Internet.',
		'asking.who': 'But who is actually using it?',
		'people.imagine': 'Imagine the world as 100 people.',
		'people.online': '{count} of them use the Internet.',
		'people.offline': 'The other {rest} stand for about {count} people.',
		'connections.alone': 'But people are not alone on the network.',
		'connections.unit': 'Each drive now stands for {share} of the world’s mobile connections.',
		'connections.machines': 'About {share} belong to machines.',
		'quiet.question': 'Machines are many. But how much data do they use?',
		'quiet.cards': 'In Belgium, they held about {share} of all SIM cards in {year}.',
		'quiet.thousand': 'Now take {amount} of that country’s mobile data.',
		'quiet.data': 'Machines caused only about {count} of them.',
		'pages.another': 'The web has machines of another kind.',
		'pages.unit': 'Each drive now stands for {share} of the requests for web pages on one large network.',
		'pages.bots': 'In {year}, bots made more than half of them.',
		'pages.share': '[[{share}]]',
		'counting.depends': 'But it depends on what you count.',
		'counting.files': 'Count every file instead of every page, and the bots’ share falls to around {share}.',
		'crawlers.question': 'And what do AI crawlers want?',
		'crawlers.training':
			'On the same network, {count} of every {whole} requests they made were for training AI models.',
		'crawlers.asked': 'Only {count} were made because someone had asked a question.',
		'return.how': 'But how does your data get there?',
		'connect.lead': 'Every journey across the Internet begins with a connection.',
		'local.ethernet': 'A desktop computer can connect through an Ethernet cable.',
		'local.wifi': 'A laptop can reach the same router over Wi-Fi.',
		'local.shared': 'Both can share the same connection to the Internet.',
		'cellular.another': 'Besides Wi-Fi, your phone can also connect through 4G or 5G.',
		'cellular.station': 'Its signal travels by radio to a nearby cellular base station.',
		'cellular.physical': 'Even wireless networks rely on physical infrastructure.',
		'provider.lead': 'Your Internet service provider connects you to a much larger network.',
		'internet.single': 'Your provider runs a network of its own.',
		'internet.independent': 'There are tens of thousands of others, run by different organizations.',
		'internet.direct': 'Two networks can connect directly.',
		'internet.pairs': 'But connecting every pair takes too many lines: six networks already need 15.',
		'internet.shared': 'That is why many meet in one shared place: an Internet exchange point.',
		'internet.each': 'There, one connection each can be enough to reach the others.',
		'internet.together': 'Together, they form the Internet.',
		'coast.cities': 'High-capacity fiber networks carry data between cities.',
		'coast.ocean': 'But there’s still an ocean to cross.',
		'coast.how': 'How does your data get to the other side?',
		'crossing.beneath': 'The answer lies beneath the ocean.',
		'crossing.toucheng': 'Our journey continues in Toucheng, on Taiwan’s northeastern coast.',
		'crossing.station': 'Here, the signal leaves the land network.',
		'crossing.chamber': 'From this chamber, the cable runs under the beach into the sea.',
		'descent.deep': 'Thousands of meters beneath the surface, cables carry data between continents.',
		'descent.expect': 'You might expect a cable carrying this much data to be enormous.',
		'descent.thin': 'Some deep-sea cables are only about as thick as a garden hose.',
		'descent.layers': 'Each layer has its own job. Only the glass fibers in the middle carry data.',
		'light.inside': 'Inside these fibers, information travels as light.',
		'light.speed': 'Light travels through optical fiber at about {speed} per second.',
		'light.example': 'Light crosses {distance} of fiber in about {time}.',
		'capacity.question': 'But how much data can travel through a cable at once?',
		'capacity.multiple': 'Multiple signals can travel through the same fiber at the same time.',
		'capacity.pair':
			'The cable from Taiwan was designed for at least {rate} per second on each pair of fibers.',
		'capacity.drives': 'At that rate, one pair could fill three 1 TB drives every second.',
		'planet.one': 'And this is just one cable.',
		'planet.hundreds': 'Today, hundreds of submarine cables connect the world.',
		'planet.length': 'Together, the cables already in service stretch more than {distance}.',
		'planet.circle': 'Enough to circle Earth more than {trips} times.',
		'records.longest': 'One of these cable systems is designed to be longer than the circumference of Earth.',
		'records.countries': 'A single cable system can connect dozens of countries.',
		'above.question': 'But what if you’re 35,000 feet above the ocean?',
		'aloft.crossing': 'You’re crossing the Pacific.',
		'aloft.height': 'More than ten kilometers above the ocean.',
		'aloft.online': 'And somehow, you’re still online.',
		'onboard.starts': 'It starts just like it does at home.',
		'onboard.wifi': 'With Wi-Fi.',
		'radome.antenna': 'Above the cabin, an antenna connects this aircraft to the outside world.',
		'towers.some': 'Some aircraft connect directly to towers on the ground.',
		'towers.phone': 'Much like a phone. But these antennas point up.',
		'towers.ocean': 'But there are no towers on the open ocean.',
		'relay.up': 'So we look up.',
		'relay.relays': 'The satellite relays your data to a ground station.',
		'gateway.same': 'From here, your data travels through the same Internet we explored earlier.',
		'distance.stream': 'On one flight, you can stream a movie.',
		'distance.message': 'On another, even a message can take seconds.',
		'distance.why': 'Why?',
		'distance.low': 'Some satellites orbit hundreds of kilometers above Earth.',
		'distance.high': 'Others orbit nearly {height} above it.',
		'distance.matters': 'Even at the speed of light, distance matters.',
		'distance.latency': 'Latency is the time you spend waiting for a response.',
		'adrift.plane': 'But what if you’re not on a plane?',
		'adrift.nowhere': 'What if you’re in the middle of nowhere?',
		'adrift.coast': 'Two thousand kilometers from the nearest coast.',
		'adrift.connected': 'Still connected.',
		'mountains.fiber': 'No fiber.',
		'mountains.towers': 'No cell towers.',
		'mountains.sky': 'But a clear view of the sky.',
		'ice.even': 'Even in Antarctica.',
		'together.oceans': 'Across oceans.',
		'together.clouds': 'Above the clouds.',
		'together.reach': 'Beyond the reach of cables.',
		'lookup.aircraft': 'Your aircraft is moving.',
		'lookup.satellite': 'The satellite is moving, too.',
		'lookup.many': 'But how many satellites does it take to connect the world?',
		'dots.closer': 'Look closer.',
		'dots.every': 'Every dot represents a satellite.',
		'dots.navigate': 'Some help us navigate.',
		'dots.watch': 'Some watch our planet.',
		'dots.connect': 'Others connect us.',
		'heights.far': 'How far away is a satellite?',
		'heights.closer': 'Most of the satellites connecting us are much closer than you might think.',
		'orbits.speed': 'The higher a satellite flies, the longer one trip around Earth takes.',
		'orbits.moving': 'This satellite is moving.',
		'orbits.still': 'But from the ground, it appears to stand still.',
		'cover.small': 'A single satellite can only reach a small part of Earth.',
		'cover.leaves': 'And it doesn’t stay there.',
		'cover.gaps': 'One orbit still leaves gaps.',
		'cover.together': 'Together, they form a constellation.',
		'demand.why': 'So why keep launching more satellites?',
		'demand.reaching': 'Reaching everyone is only half the problem.',
		'demand.serving': 'Serving everyone is another.',
		'owners.thousands': 'Thousands of satellites.',
		'owners.who': 'But who operates them?',
		'spacecraft.always': 'Satellites don’t always need to send data back to Earth.',
		'spacecraft.other': 'They can talk to each other.',
		'lasers.using': 'Using lasers.',
		'paths.two': 'Two paths across the same ocean.',
		'race.which': 'Which path is faster?',
		'race.glass': 'Light travels more slowly through glass than through empty space.',
		'race.longer': 'Can a longer journey take less time?',
		'race.real': 'At its real speed, light is too fast to see.',
		'race.answer': 'A longer path can still be faster.',
		'race.physics': 'That’s the physics.',
		'race.more': 'The real Internet has more to consider.',
		'both.question': 'If we can build an Internet in space, why do we still need cables?',
		'both.reach': 'Satellites can reach places that cables rarely do.',
		'both.carry': 'Reaching a place and carrying an entire region’s traffic are different challenges.',
		'both.share': 'How much of the Internet actually travels through space?',
		'both.count': 'We can count satellites more easily than we can count the data they carry.',
		'both.requests':
			'Of every {whole} web requests that reached Cloudflare in {year}, about {count} came from Starlink.',
		'message.both': 'A single message can travel through both.',
		'offline.continents': 'We’ve connected continents.',
		'offline.oceans': 'We’ve connected oceans.',
		'offline.sky': 'We’ve even connected the sky.',
		'offline.question': 'So why are {count} people still offline?',
		// Part 08, one file for each scene.
		...DIVIDE_CUES
	},
	scenes: {
		traffic: 'The Earth, with traffic moving along the submarine cables between continents.',
		question: 'The view falls from space to the ground in Taipei, down to one hard drive lying on paper.',
		stack:
			'Hard drives stack up beside a person, a six-story building, Taipei 101, a cruising airliner and the International Space Station, until one billion of them rise 19,990 kilometers from the surface: one and a half times the width of the Earth.',
		multiply:
			'The stack of hard drives grows on, to more than nine times its height, while the Earth below it shrinks to a small disc. It ends at 9.2 billion drives, 183,908 kilometers from the surface.',
		second:
			'The outline of a person stands next to blocks of hard drives. Each block holds 292 drives, and a new one appears every second, until there are twelve.',
		sample:
			'The camera moves to the blocks of hard drives. A hundred drives leave the first block and line up as a square of ten by ten. The blocks fade away.',
		streaming:
			'Sixty-four of the hundred drives rise and turn blue. They part into fifty-seven for on-demand streaming and seven for live streaming.',
		remaining:
			'The other thirty-six drives part into groups: file delivery, other traffic, games, video calls, web browsing, messaging and voice calls.',
		apps: 'The drives close up and turn back into plain metal. Then they part again, this time into one group for each app, and the three largest are brought forward.',
		companies:
			'The drives of Facebook, Instagram and WhatsApp move together and become one group, Meta. Every other app takes the name of its company.',
		networks:
			'The hundred drives for mobile networks move to the left. A second hundred, for fixed broadband, takes its place on the right. The same apps are picked out on both sides.',
		asking: 'Both squares close up and turn back into plain hard drives. The camera comes closer.',
		people:
			'The drives fade away. In their place a hundred people arrive, row by row, in ten rows of ten. The last twenty-four turn pale and step back.',
		connections:
			'The people leave, and a hundred drives return. They part into sixty-four for personal connections and thirty-six for machines, which rise and turn amber.',
		quiet:
			'The drives close up and part again, into forty for the SIM cards of machines and sixty for those of people. Then every drive divides into ten blocks. Of the thousand blocks, three light up.',
		pages:
			'The blocks become drives again. They part into fifty-seven for bots and forty-three for people. The bots then part into Googlebot, AI bots and all others.',
		counting:
			'The hundred drives for web pages move to the left. On the right, a second hundred stands for all files: thirty for bots and seventy for people.',
		crawlers:
			'One square of a hundred drives is left. Eighty of them stand for training, eighteen for search. The last two, for answering a person, are brought forward.',
		return: 'The whole Earth again, with traffic moving along the cables between continents.',
		connect:
			'The view falls from space to East Asia, to Taiwan and to a neighborhood in Taipei, until it reaches one apartment building. The roof lifts off and opens the view into a home.',
		local:
			'In the home, a blue signal leaves a desktop computer and follows its cable to a router. A second signal travels from a laptop to the same router as radio waves. Both continue through one optical fiber.',
		cellular:
			'A phone on the table switches to 5G. Radio waves leave through the window and reach the antennas of a base station on a nearby roof. From there the signal goes on in a cable.',
		provider:
			'The street opens. The signal follows an optical fiber through the ducts below it to the building of the provider, where it passes from rack to rack. Lines from other homes join it.',
		internet:
			'The lines of the city rise from the map as a disc of their own, and five more discs appear beside it. Two connect directly, then all do, until 15 lines cross. These give way to one line from each network to a small room in the middle. There, each has a port of its own in a switch, and signals pass from one to another. At the end, many more networks and rooms surround them.',
		coast:
			'A line of fiber leaves the city and ends at a beach on the Pacific. The view rises until the whole ocean is visible, with Taipei on one side and Los Angeles on the other.',
		crossing:
			'A single blue line grows across the Pacific from Taiwan to California. The view returns to a beach in Toucheng, where the line leaves a small building, runs below the sand and goes into the water.',
		descent:
			'The view sinks along the slope of the sea floor. Daylight fades, and after several kilometers only a lamp lights the ground. A thin cable lies on it, about as thick as a finger. Its end rises and is cut. From the outside to the inside there are plastic, copper, steel wires, a steel tube and glass fibers. Then they slide apart.',
		light:
			'One fiber of glass fills the view. Pulses of light run through its core and follow it around a gentle bend. The view rises along the cable until the whole Pacific is visible. A pulse crosses the ocean in a blink, then once more a hundred times slower.',
		capacity:
			'Back at the fiber, four signals in four colors arrive from four directions. They enter one fiber at the same moment, lie over each other in its core, and part again at the other end. A second fiber joins it, with light in the opposite direction, and the two make a pair. Beside the opened cable, three hard drives fill up with blue.',
		planet:
			'The globe turns slowly from the Pacific over Asia and Africa to the Atlantic. On the way, the cables of all oceans appear, region by region. Then all of them rise from the ground, wind around the equator thirty-seven times and return to their places.',
		records:
			'The other cables step back. One system grows around Africa, to Europe and to South Asia. Its length is laid along the equator. It goes around once and then continues beside its own beginning. Then the countries that it connects light up, and four of them are named.',
		above:
			'The Pacific again, with all cables in faint lines. A small aircraft flies high above the water between Asia and America.',
		aloft:
			'The view falls from space toward the small aircraft, through thin air and past clouds, until a large passenger aircraft fills the picture. It flies level above the ocean. The view moves along its side to one window.',
		onboard:
			'Behind the window, a phone sends a message. The wall, the ceiling and the skin of the aircraft come off. A blue signal jumps to a box above the ceiling, follows a cable to equipment below the floor and climbs to the top of the fuselage.',
		radome:
			'On top of the aircraft, a white cover lifts off. Below it, the antenna comes apart into its layers. It turns and tilts toward the sky.',
		towers:
			'Another aircraft flies over land. An antenna on its belly talks to one tower, then to the next. The coast passes below, the last tower stays behind, and the connection ends.',
		relay:
			'The signal leaves the antenna for the sky. The view follows it for tens of thousands of kilometers, to a satellite with long solar wings, and then down toward Earth.',
		gateway:
			'A large dish on the ground receives the signal. It continues in optical fiber to a server and returns the same way to the phone. At the end the whole path stands before Earth.',
		distance:
			'Two aircraft and two satellites, one in a low orbit and one far above it, at their true distances. Two signals start at the same moment. One returns almost at once, the other half a second later.',
		adrift:
			'The view sinks through the clouds to an empty ocean. A container ship appears, small between the waves. Above its bridge a satellite antenna stands under a white dome.',
		mountains:
			'From the ship the view rises into space and returns to snowy mountains. A lone wooden cabin has a flat antenna on a mast. A cable leads from it to a router and a laptop inside.',
		ice: 'The view rises again and sinks to the white plain of Antarctica. A research station stands on legs in the snow, with an antenna under a dome beside it.',
		together:
			'Earth, with marks at the aircraft, the ship, the cabin and the station. Their links to satellites, the ground stations, the fiber on land and the submarine cables appear one after another.',
		lookup:
			'The aircraft and the satellite that serves it both move. A second satellite rises and takes over. Then more satellites come into view, until they surround the whole Earth.',
		dots: 'The view stays on the Earth while its surroundings turn from paper to dark space. Thousands of fine points of light surround it. Groups of them light up in turn: navigation, Earth observation, communication. The last of them take on a color: they carry the Internet.',
		heights:
			'The view begins beside an airliner eleven kilometers above the ground and rises straight up. One after another it passes the International Space Station, satellites in low orbit, navigation satellites and the geostationary ring, until the Moon appears. Seen from there, the lowest satellites lie almost on the surface of the Earth.',
		orbits:
			'Satellites in low, medium and geostationary orbits circle the turning Earth at their true relative speeds. Then the view begins to turn with the Earth. The ground stands still, and so does the geostationary satellite above it, while all the others go on moving.',
		cover:
			'One satellite moves above the Earth, and with it the area on the ground that can see it. It passes a place and leaves it again. More satellites follow in the same orbit and take over from one another. Then more orbits are added, until the areas close into one around the Earth.',
		demand:
			'The view moves to one large city. A few people share one connection, then many more, and each gets less. The covered area does not change. More satellites bring each of them a little more again.',
		owners:
			'All satellites of the catalog again. The networks for Internet access light up one after another, each with its own height and pattern of orbits.',
		spacecraft:
			'One point of light comes closer and becomes a flat spacecraft with a large solar array. A small telescope on its side is taken apart, layer by layer. Its inside is a model, because the real one is not published.',
		lasers:
			'A thin line joins the telescope to that of a second satellite far away. A signal runs along it and on to the next satellite, and the view widens until a net of such lines spans the Earth.',
		paths:
			'The Pacific between Taiwan and Los Angeles. The submarine cable lies in blue on the sea floor. Above it, an orange line climbs to a satellite, goes from satellite to satellite and comes down on the other side.',
		race: 'Light runs through a piece of glass fiber and, beside it, through empty space, where it is faster. Then two signals leave Taiwan at the same moment, one through the cable and one over the satellites: once as fast as light is, then 200 times slower. Their times are measured until both have arrived.',
		both: 'All submarine cables and the satellites appear together around the Earth. The view visits a ship far from any coast, returns to the cables between the continents, and then shows both at once.',
		message:
			'One message leaves a ship. In orange it goes up to a satellite, on to a second one and down to a ground station. In blue it follows fiber across the land, crosses an ocean in a cable and reaches a server.',
		offline:
			'The cables, ground stations and satellites fade, and only the Earth is left. Points for people appear where people live. Those who are not online stand out.',
		...DIVIDE_SCENES
	}
} as const;
