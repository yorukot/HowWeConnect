/** English text of Part 08, Scene 04, "The shape of the Internet". Keys: `ui` interface and figures, `cues` sentences, `scenes` descriptions for screen readers. */
import type { InfoSection } from '../../../types';

export const ui = {
	'shape.figure.neighbors': 'Networks linked to Google’s main network',
	'shape.figure.neighbors.note': 'Directly, as seen in public routing data (CAIDA)',
	'shape.figure.networks': 'Networks shown',
	'shape.figure.networks.note': 'Of all networks seen in public routing data (CAIDA)',
	'networks.shape-domain': 'google.com',
	'networks.shape-google': 'Google · {shapeAsGoogle}',
	'networks.shape-google-graph': 'Google · {shapeAsGoogle}',
	'networks.shape-google-below': 'Google · {shapeAsGoogle}',
	'networks.shape-lumen': 'Lumen · {shapeAsLumen}',
	'networks.shape-arelion': 'Arelion · {shapeAsArelion}',
	'networks.shape-sparkle': 'Sparkle · {shapeAsSparkle}',
	'networks.shape-angola': 'Angola Cables · {shapeAsAngola}',
	'networks.shape-cloudflare': 'Cloudflare · {shapeAsCloudflare}',
	'networks.shape-amazon': 'Amazon · {shapeAsAmazon}',
	'networks.shape-microsoft': 'Microsoft · {shapeAsMicrosoft}',
	'networks.shape-meta': 'Meta · {shapeAsMeta}',

	// The map of networks in Explore (`tour/network-explore.ts`, `ui/NetworkFinder.svelte`).
	'explore.networks': 'Map of networks',
	'views.topology': 'Networks and their links',
	'view.network-map': 'All networks',
	'view.network-map.about':
		'Each dot is a network that routes on its own, an autonomous system, seen in public routing data. Linked networks are drawn close together; distance is neither kilometers nor delay. Choose one to see its links.',
	'view.network-map.about.chosen':
		'Its links that are drawn here stand out; the other networks step back. Escape lets it go.',
	'network.find': 'Find a network',
	'network.list': 'Networks',
	'network.search': 'AS number or name',
	'network.count': { one: '{n} network', other: '{n} networks' },
	'network.some': 'Networks named in the tour. Search by AS number or name for any other.',
	'network.nothing': 'No network of that number or name is in this map.',
	'network.closeList': 'Close the list',
	'network.close': 'Close the network',
	'network.number': 'AS number',
	'network.country': 'Registered in',
	'network.country.none': 'Not stated',
	'network.country.note': 'Registration is not location: equipment can be anywhere.',
	'network.organization': 'Organization',
	'network.google': 'One of the networks that Google names as its own.',
	'network.links': 'Linked networks, with types inferred by CAIDA',
	'network.counts': 'In CAIDA’s data: providers {providers}, customers {customers}, peers {peers}.',
	'network.shown': 'Shown here: {shown} of {all}. The full list is CAIDA’s.',
	'network.provider': 'inferred provider',
	'network.customer': 'inferred customer',
	'network.peer': 'inferred peer',
	'network.path': 'Observed path from Google’s main network',
	'network.path.self': 'This is Google’s main network.',
	'network.path.longer': 'The links drawn here hold no path as short as the shortest in CAIDA’s data.',
	'network.path.none': 'The links drawn here hold no path from Google’s main network.',
	'network.path.note':
		'A path that public routing data shows, not the route that traffic takes. Not observed is not the same as not connected.',
	'network.snapshot': 'CAIDA AS relationships of {date}. AS names as the registries hold them.',
	'network.notes': 'About these data',
	'network.credits': 'Credits'
} as const;

export const cues = {
	'shape.website': 'Open google.com. Your request starts on your provider’s network.',
	'shape.network': 'Google runs several networks. Its main one is {as}.',
	'shape.as': 'An autonomous system is a network or group of networks with a common routing policy.',
	'shape.many': 'About {count} of them exchange routes to connect the Internet.',
	'shape.link': 'One link: the two networks exchange routes directly.',
	'shape.anchor': 'The map places networks by country of registration. Their equipment may be elsewhere.',
	'shape.neighbors': {
		one: 'In public routing data, {count} network is linked to it directly.',
		other: 'In public routing data, {count} networks are linked to it directly.'
	},
	'shape.not-cable':
		'A link says that two networks exchange routes. It is not a cable, and it does not say how much traffic flows.',
	'shape.two':
		'In this dataset, Cloudflare, Amazon, Microsoft and Meta are two links away. Here we show paths through Lumen.',
	'shape.unseen': 'Some direct connections are invisible to public route collectors.',
	'shape.ring': 'Counting Google itself, {count} networks are within two links. That’s {share} of the total.',
	'shape.all': 'In all, {count} networks were seen in public routing data in {month}.',
	'shape.registered': {
		one: 'Each patch holds the networks registered in one country. {count} network has no country here.',
		other: 'Each patch holds the networks registered in one country. {count} networks have no country here.'
	},
	'shape.question': 'What would the Internet look like without geography?',
	'shape.answer': 'The Internet is a network of networks.',
	'shape.layout':
		'Here, connected networks cluster together. Distance on this map tells us nothing about geography or delay.',
	'shape.google':
		'Google sits near the center because it connects to many networks in that cluster. {count} other networks are just as close or closer.'
} as const;

export const scenes = {
	'shape-google':
		'The camera comes down from the whole Earth to the middle of the United States. A small label reads google.com, then gives way to a single orange point with a ring around it, labelled Google and its network number. A circle appears around it with a few connected dots inside and lines leaving it: a drawing of one network with its routers, linked to others.',
	'shape-neighbours':
		'One blue arc grows from Google’s point to a point nearby, labelled Lumen. Then more arcs: ten, then fifty, then all of Google’s direct neighbors, while the camera rises until the whole Earth is in view. Most arcs end in North America and Europe; some reach South America, Africa and Asia. A number counts the neighbors.',
	'shape-wider':
		'The camera goes back to the middle of the United States. Orange lines lead from Google to Lumen and on to four points labelled Cloudflare, Amazon, Microsoft and Meta, each two links from Google. Then the camera rises again, and tens of thousands of grey points appear in patches, one patch for each country, until every network of the data is on the globe. A number counts them.',
	'shape-topology':
		'The Earth fades into blank paper. The points leave their countries and move inward and outward until they form a three-dimensional cloud: a dense middle with branches and loose clusters around it, joined by fine grey lines. Google’s orange point with its ring lies in the dense middle, among many others.',
	'shape-return':
		'The cloud of networks folds back onto the globe, fades, and the Earth with its people returns.'
} as const;

export const info: readonly InfoSection[] = [
	{
		id: 'divide-shape',
		title: 'The shape of the Internet',
		blocks: [
			{
				p: 'The Internet is not one network. It is tens of thousands of networks, each run by its own operator, that agree to pass traffic to one another. This scene draws them, and the links between them that can be seen from outside, as CAIDA inferred them from public routing data of {shapeMonth}.'
			},
			{ h: 'What an autonomous system is', id: 'divide-shape-as' },
			{
				p: 'An autonomous system (AS) is a network, or a group of networks, under one routing policy. Each has a number. Networks announce to each other, with the protocol BGP, which addresses they can reach. A company may run several of them; one of them may serve many companies.'
			},
			{
				p: '{shapeAsGoogle} is Google’s main network. The registry ARIN assigns it to Google LLC [ARIN](source:arin-rdap-as15169), and Google’s own peering page points to it [Google](source:google-peering-infrastructure). It is not all of Google: Google names {shapeGoogleOwn} networks as its own [PeeringDB](source:peeringdb-net-433), and {shapeGoogleNamedAsns} AS numbers sit in {shapeGoogleNamedOrgs} organization records with Google in the name, {shapeGoogleNamedInGraph} of them in this data. Not every Google service runs over {shapeAsGoogle}. Google also places servers inside other networks, and what they send never crosses a link of {shapeAsGoogle}.'
			},
			{
				p: 'The drawing of routers within a circle in the first picture is a sketch of the idea, not of Google’s network.'
			},
			{ h: 'What the graph shows', id: 'divide-shape-graph' },
			{
				p: 'Each dot represents an autonomous system (AS). A line represents a link that CAIDA inferred from routing data, including reports from exchange route servers. The dataset contains {shapeNetworks} networks and {shapeLinks} links.'
			},
			{
				list: [
					'A single line can represent connections over many cables, in several buildings or at an Internet exchange.',
					'The line tells us nothing about traffic volume, speed or latency.',
					'CAIDA inferred {shapeLinksCustomer} customer–provider links and {shapeLinksPeer} peer links. The latter include links identified only through exchange route servers. These classifications can be wrong because the underlying contracts are private.',
					'A network with many links may still be small or carry little traffic.'
				]
			},
			{
				p: '{shapeAsGoogle} has {shapeGoogleLinks} links in this data: {shapeGooglePeers} to peers, {shapeGoogleCustomers} to inferred customers, of which {shapeGoogleOwnCustomers} are other Google networks, and {shapeGoogleProviders} to networks that the algorithm infers to be its providers. The last label is doubtful: at some exchange points Google meets the exchange’s own network as if it bought transit from it [Google](source:google-peering-options), and one of the {shapeGoogleProviders} inferred providers is a very small network registered in the Netherlands. Its peers are registered in {shapeGooglePeerCountries} countries.'
			},
			{
				p: 'The neighbors appear in order of their customer cone, largest first: the number of networks that can be reached through a network’s customers, itself included. Google’s own cone is {shapeGoogleCone}; the largest in the data is {shapeLargestCone}.'
			},
			{ h: 'Two links away', id: 'divide-shape-google' },
			{
				p: 'Cloudflare ({shapeAsCloudflare}), Amazon ({shapeAsAmazon}), Microsoft ({shapeAsMicrosoft}) and Meta ({shapeAsMeta}) are not direct neighbors of {shapeAsGoogle} in this data. Each is two links away, through many different neighbors: Cloudflare through {shapeViaCloudflare}, Amazon through {shapeViaAmazon}, Microsoft through {shapeViaMicrosoft}, Meta through {shapeViaMeta}. The scene shows one path for each, through Lumen ({shapeAsLumen}).'
			},
			{
				p: 'This does not mean that they are not connected. Two large networks that connect privately often keep the routes between them to themselves and their customers, so public collectors never see the link. Not observed does not mean not connected. The data say only what was seen.'
			},
			{
				p: '{shapeAsGoogle} has {shapeRing1} direct neighbors. Including the starting network itself, {shapeWithinTwo} networks are within two links, or {shapeWithinTwoShare} of the total. Another {shapeRing3} are three links away and {shapeRingFar} are farther away. The longest of these shortest paths spans {shapeFarthest} links. Actual traffic may take other routes.'
			},
			{ h: 'How the links were found', id: 'divide-shape-inference' },
			{
				p: 'Participating networks share routes with public collectors. CAIDA combined {shapeDays} days of data from early {shapeMonth} across {shapeCollectors} collectors, including {shapeCollectorsRouteviews} from RouteViews and {shapeCollectorsRis} from RIPE RIS. Reports from {shapeLookingGlasses} exchange route servers revealed {shapeLinksExchange} additional peer links. CAIDA removed {shapeExchangesRemoved} networks belonging to exchanges. It then inferred relationships from the paths, starting with {shapeClique} large networks that all peer with one another.'
			},
			{
				p: 'Collectors see only the routes that their neighbors choose to share, so many links are missing, above all peer links between networks at the edge. We checked how much depends on where one looks: a single RouteViews collector on {shapeSnapshot} saw {shapeRouteviewsNetworks} networks but only {shapeRouteviewsLinks} links, {shapeRouteviewsShare} of the links seen in routes in CAIDA’s data, and only {shapeRouteviewsGoogle} of the links of {shapeAsGoogle}. Every one of them was in CAIDA’s list. [RouteViews](source:routeviews-rib-route-views2-20261201). More collectors reveal more links, never all.'
			},
			{ h: 'Where the networks stand on the globe', id: 'divide-shape-anchors' },
			{
				p: 'The globe groups networks by the country where the organization holding each network number is registered. CAIDA lists {shapeAnchorCountries} countries. We place each group around a point from [Natural Earth](source:natural-earth-countries), with the largest customer cone at the center. The more networks a country has, the wider the circle. The United States alone has {shapeUsNetworks} networks.'
			},
			{
				p: 'So Google, Lumen, Cloudflare, Amazon, Microsoft and Meta all stand in the middle of the United States, although each runs equipment around the world, and a network that serves a whole continent stands in one country. {shapeNoAnchor} networks have no anchor: {shapeNoOrganisation} have no organization record, and others are registered to a region or a territory that the map folds into another country. They appear only on their way into the layout.'
			},
			{ h: 'The layout without geography', id: 'divide-shape-layout' },
			{
				p: 'The layout knows only the links, never the countries. It was computed once, in advance, with a fixed method, and gives the same result every time:'
			},
			{
				list: [
					'The {shapeLeaves} networks with a single link are set aside; the other {shapeCore} are placed first.',
					'A first placement comes from how far each network is from {shapePivots} reference networks, counted in links along the shortest path between them (AS hops).',
					'Then {shapeLayoutSteps} steps of a force model: linked networks pull together, all networks push apart. This model gathers densely linked groups.',
					'Each network with a single link is placed near its only neighbor.',
					'Every distance from the middle is replaced by its square root, so that the dense middle opens up. This is a choice of display, not data.',
					'The whole is turned to face the globe as well as it can, so that points travel less in the transition.'
				]
			},
			{
				p: 'Distance in the layout is not geographic distance, not delay and not traffic. Point size grows with the logarithm of the customer cone. {shapeAsGoogle} lies in the dense middle because many networks there link to it, not because traffic passes through it; {shapeCloserThanGoogle} networks lie as close to the middle or closer. There is no single center.'
			},
			{ h: 'What is drawn at each quality', id: 'divide-shape-drawn' },
			{
				p: 'The site draws {shapeDrawnLinks} of the {shapeLinks} links in the dataset. At low quality, each network with inferred providers has a line to the one with the largest customer cone ({shapeDrawnTier0} lines). Medium adds the other inferred provider links ({shapeDrawnTier1} more). High adds {shapeDrawnTier2} more, including peer links seen in BGP paths where both networks have at least {shapeDrawnPeerCone} networks in their customer cones, links to {shapeAsGoogle} and the paths shown in the tour. We omit links found only through exchange route servers. This leaves {shapeDrawnNone} networks with no visible lines. Select a network in Explore to see the neighbors shown alongside CAIDA’s counts for all its links. CAIDA maintains the full list linked below.'
			},
			{ h: 'Limits', id: 'divide-shape-limits' },
			{
				list: [
					'We combine {shapeDays} days of public routing records with reports from exchange route servers. Many private links, internal connections and peer links at the edge remain invisible.',
					'Relationship types are inferences, and some are wrong.',
					'The anchors on the globe are illustrative. Registration is not location.',
					'This layout tends to group connected networks together. Other methods can produce different shapes.',
					'Registration says who holds a number, not who operates the network or what runs over it.'
				]
			},
			{ h: 'Data and citation', id: 'divide-shape-citation' },
			{
				p: '[The CAIDA UCSD AS Relationships Dataset - 2026-12-01, https://catalog.caida.org/dataset/as_relationships_serial_2](https://catalog.caida.org/dataset/as_relationships_serial_2)'
			},
			{
				p: '[The CAIDA UCSD AS Relationships Dataset (customer cones, serial-1) - 2026-12-01, https://catalog.caida.org/dataset/as_relationships_serial_1](https://catalog.caida.org/dataset/as_relationships_serial_1)'
			},
			{
				p: '[The CAIDA UCSD AS Organizations Dataset - 2026-12-01, https://catalog.caida.org/dataset/as_organizations](https://catalog.caida.org/dataset/as_organizations)'
			},
			{
				p: 'With routing data from [RouteViews](https://www.routeviews.org/) and [RIPE RIS](https://www.ripe.net/analyse/internet-measurements/routing-information-service-ris/). Used under [CAIDA’s Acceptable Use Agreement](source:caida-public-aua). The layout, the anchors, the order of appearance and the selection of links are ours, and so are the rings around {shapeAsGoogle}, calculated from CAIDA’s links. CAIDA does not endorse this page.'
			},
			{
				sources: [
					'caida-as-rel2-20261201',
					'caida-ppdc-20261201',
					'caida-as2org-20261201',
					'caida-public-aua',
					'routeviews-rib-route-views2-20261201',
					'arin-rdap-as15169',
					'google-peering-infrastructure',
					'google-peering-options',
					'peeringdb-net-433',
					'natural-earth-countries'
				]
			}
		]
	}
];
