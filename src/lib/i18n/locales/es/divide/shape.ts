/** Spanish text of Part 08, Scene 04, "The shape of the Internet". Keys and placeholders are those of `en/divide/shape.ts`. */
import type { InfoSection, Plural } from '../../../types';
import type { cues as enCues, scenes as enScenes, ui as enUi } from '../../en/divide/shape';

export const ui = {
	'shape.figure.neighbors': 'Redes enlazadas con la red principal de Google',
	'shape.figure.neighbors.note': 'Directamente, según los datos públicos de enrutamiento (CAIDA)',
	'shape.figure.networks': 'Redes mostradas',
	'shape.figure.networks.note': 'De todas las redes vistas en los datos públicos de enrutamiento (CAIDA)',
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

	// The map of networks in Explore.
	'explore.networks': 'Mapa de redes',
	'views.topology': 'Redes y sus enlaces',
	'view.network-map': 'Todas las redes',
	'view.network-map.about':
		'Cada punto representa un sistema autónomo, una red con sus propias reglas de enrutamiento. Las redes que intercambian rutas aparecen cerca. La distancia entre puntos no representa kilómetros ni latencia. Elige una red para ver sus enlaces.',
	'view.network-map.about.chosen':
		'Se destacan los enlaces de esta red que aparecen en el mapa. Las demás redes pasan a segundo plano. Pulsa Esc para quitar la selección.',
	'network.find': 'Buscar una red',
	'network.list': 'Redes',
	'network.search': 'Número de AS o nombre',
	'network.count': { one: '{n} red', many: '{n} de redes', other: '{n} redes' },
	'network.some': 'Redes que aparecen en el recorrido. Busca otras por número de AS o por nombre.',
	'network.nothing': 'En este mapa no hay ninguna red con ese número o nombre.',
	'network.closeList': 'Cerrar la lista',
	'network.close': 'Cerrar la ficha de la red',
	'network.number': 'Número de AS',
	'network.country': 'Registrada en',
	'network.country.none': 'Sin especificar',
	'network.country.note': 'Los equipos pueden estar en cualquier lugar, incluso fuera del país de registro.',
	'network.organization': 'Organización',
	'network.google': 'Una de las redes que Google identifica como propias.',
	'network.links': 'Redes enlazadas y tipos de relación deducidos por CAIDA',
	'network.counts': 'Proveedores ({providers}), clientes ({customers}) y pares ({peers}) según CAIDA.',
	'network.shown': 'Aquí se muestran {shown} de {all} redes. La lista completa es de CAIDA.',
	'network.provider': 'posible proveedor',
	'network.customer': 'posible cliente',
	'network.peer': 'posible par',
	'network.path': 'Camino observado desde la red principal de Google',
	'network.path.self': 'Esta es la red principal de Google.',
	'network.path.longer':
		'El camino más corto que se ve aquí es más largo que el que figura en los datos completos de CAIDA.',
	'network.path.none': 'Los enlaces dibujados aquí no forman ningún camino desde la red principal de Google.',
	'network.path.note':
		'El camino aparece en los datos públicos de enrutamiento. El tráfico puede seguir otra ruta. Dos redes pueden estar conectadas aunque no se observe el enlace.',
	'network.snapshot':
		'Relaciones entre sistemas autónomos según CAIDA, {date}. Los nombres de los AS proceden de los registros.',
	'network.notes': 'Sobre estos datos',
	'network.credits': 'Créditos'
} satisfies Partial<Record<keyof typeof enUi, string | Plural>>;

export const cues = {
	'shape.website': 'Al abrir google.com, tu solicitud pasa primero por la red de tu proveedor.',
	'shape.network': 'Google gestiona varias redes. La principal es {as}.',
	'shape.as': 'Un sistema autónomo es una red o un conjunto de redes con una política de enrutamiento común.',
	'shape.many': 'Unos {count} sistemas autónomos intercambian rutas para que internet funcione.',
	'shape.link': 'Cada enlace indica que dos redes intercambian rutas directamente.',
	'shape.anchor': 'El mapa sitúa cada red en su país de registro. Sus equipos pueden estar en otros países.',
	'shape.neighbors': {
		one: 'Los datos públicos de enrutamiento muestran {count} red conectada directamente a la red de Google.',
		many: 'Los datos públicos de enrutamiento muestran {count} de redes conectadas directamente a la red de Google.',
		other:
			'Los datos públicos de enrutamiento muestran {count} redes conectadas directamente a la red de Google.'
	},
	'shape.not-cable':
		'El enlace representa un intercambio de rutas. No indica por dónde pasan los cables ni cuánto tráfico circula.',
	'shape.two':
		'En estos datos, Cloudflare, Amazon, Microsoft y Meta están a dos enlaces de Google. Aquí las vemos a través de Lumen.',
	'shape.unseen': 'Algunos enlaces directos no aparecen en los datos de los colectores públicos.',
	'shape.ring':
		'Si incluimos la propia red de Google, hay {count} redes a dos enlaces o menos, el {share} del total.',
	'shape.all': 'En {month}, los datos públicos de enrutamiento registraron {count} redes.',
	'shape.registered': {
		one: 'Agrupamos las redes por país de registro. No pudimos ubicar {count} red en el mapa.',
		many: 'Agrupamos las redes por país de registro. No pudimos ubicar {count} de redes en el mapa.',
		other: 'Agrupamos las redes por país de registro. No pudimos ubicar {count} redes en el mapa.'
	},
	'shape.question': '¿Qué aspecto tendría internet si quitáramos el mapa?',
	'shape.answer': 'Internet es una red de redes.',
	'shape.layout':
		'Ahora las redes enlazadas se agrupan. La distancia entre puntos no representa kilómetros ni latencia.',
	'shape.google':
		'Google aparece en el núcleo por sus numerosos enlaces con otras redes de esa zona. La posición no mide el tráfico. Otras {count} redes están igual de cerca del centro o más.'
} satisfies Partial<Record<keyof typeof enCues, string | Plural>>;

export const scenes = {
	'shape-google':
		'La cámara se acerca al centro de Estados Unidos. La etiqueta google.com da paso a un punto naranja rodeado de un anillo, junto al nombre de Google y su número de red. Dentro de un círculo aparecen varios puntos conectados. Representan los routers de una red y las líneas que salen del círculo muestran los enlaces con otras redes.',
	'shape-neighbours':
		'Un arco azul une el punto de Google con el de Lumen. Mientras la cámara se aleja, aparecen arcos hacia diez redes, después cincuenta y por último todas las vecinas directas de Google. La mayoría llegan a América del Norte y Europa. Otros llegan a América del Sur, África y Asia. Un contador muestra el número de redes vecinas.',
	'shape-wider':
		'La cámara vuelve al centro de Estados Unidos. Unas líneas naranjas unen Google con Lumen y desde allí con Cloudflare, Amazon, Microsoft y Meta, a dos enlaces de Google. Al alejarse la cámara aparecen decenas de miles de puntos grises agrupados por país sobre el globo. Un contador indica cuántas redes hay.',
	'shape-topology':
		'El globo se desvanece y queda un fondo blanco. Los puntos se reordenan en una nube tridimensional con un núcleo denso del que salen ramificaciones y grupos dispersos unidos por finas líneas grises. El punto naranja de Google destaca en el núcleo.',
	'shape-return': 'La nube de redes se repliega sobre el globo y da paso al mapa de población.'
} satisfies Partial<Record<keyof typeof enScenes, string>>;

export const info: readonly InfoSection[] = [
	{
		id: 'divide-shape',
		title: 'Cómo se conectan las redes',
		blocks: [
			{
				p: 'Internet reúne decenas de miles de redes cuyos operadores acuerdan intercambiar tráfico. La escena muestra las redes y los enlaces que CAIDA identificó a partir de los datos públicos de enrutamiento de {shapeMonth}.'
			},
			{ h: 'Qué es un sistema autónomo', id: 'divide-shape-as' },
			{
				p: 'Un sistema autónomo (AS) es una red o un grupo de redes con una política de enrutamiento común. Cada AS tiene un número. Mediante el protocolo BGP, las redes anuncian a las demás qué direcciones pueden alcanzar. Una empresa puede operar varios sistemas autónomos y uno solo puede prestar servicio a muchas empresas.'
			},
			{
				p: '{shapeAsGoogle} es la red principal de Google. El registro ARIN la asigna a Google LLC [ARIN](source:arin-rdap-as15169), y la propia página de peering de Google remite a ella [Google](source:google-peering-infrastructure). No es todo Google: Google nombra {shapeGoogleOwn} redes como propias [PeeringDB](source:peeringdb-net-433), y {shapeGoogleNamedAsns} números de AS figuran en {shapeGoogleNamedOrgs} registros de organizaciones con Google en el nombre, {shapeGoogleNamedInGraph} de ellos en estos datos. No todos los servicios de Google pasan por {shapeAsGoogle}. Google también coloca servidores dentro de otras redes, y lo que envían nunca cruza un enlace de {shapeAsGoogle}.'
			},
			{
				p: 'El dibujo de routers dentro de un círculo en la primera imagen es un esbozo de la idea, no de la red de Google.'
			},
			{ h: 'Qué muestra el grafo', id: 'divide-shape-graph' },
			{
				p: 'Cada punto representa un sistema autónomo. Las líneas muestran enlaces que CAIDA infirió a partir de datos de enrutamiento, incluidos los informes de servidores de rutas de puntos de intercambio. El conjunto contiene {shapeNetworks} redes y {shapeLinks} enlaces.'
			},
			{
				list: [
					'Una sola línea puede representar conexiones a través de varios cables, en distintos edificios o en un punto de intercambio de Internet.',
					'Las líneas no indican el volumen de tráfico, la velocidad ni la latencia.',
					'CAIDA identificó {shapeLinksCustomer} enlaces entre clientes y proveedores y {shapeLinksPeer} enlaces entre pares. Estos últimos incluyen los que solo se conocen a través de servidores de rutas de puntos de intercambio. Son clasificaciones inferidas que pueden contener errores.',
					'Una red con muchos enlaces puede ser pequeña o transportar poco tráfico.'
				]
			},
			{
				p: '{shapeAsGoogle} tiene {shapeGoogleLinks} enlaces en estos datos: {shapeGooglePeers} con pares, {shapeGoogleCustomers} con clientes deducidos, de los cuales {shapeGoogleOwnCustomers} son otras redes de Google, y {shapeGoogleProviders} con redes que el algoritmo deduce que son sus proveedores. Esta última etiqueta es dudosa: en algunos puntos de intercambio, Google se encuentra con la red propia del punto de intercambio como si le comprara tránsito [Google](source:google-peering-options), y uno de los {shapeGoogleProviders} proveedores deducidos es una red muy pequeña registrada en los Países Bajos. Sus pares están registrados en {shapeGooglePeerCountries} países.'
			},
			{
				p: 'Los vecinos aparecen por orden de su cono de clientes, el mayor primero: el número de redes a las que se puede llegar a través de los clientes de una red, incluida ella misma. El cono propio de Google es {shapeGoogleCone}; el mayor de los datos es {shapeLargestCone}.'
			},
			{ h: 'A dos enlaces', id: 'divide-shape-google' },
			{
				p: 'Cloudflare ({shapeAsCloudflare}), Amazon ({shapeAsAmazon}), Microsoft ({shapeAsMicrosoft}) y Meta ({shapeAsMeta}) no son vecinos directos de {shapeAsGoogle} en estos datos. Cada uno está a dos enlaces, a través de muchos vecinos distintos: Cloudflare a través de {shapeViaCloudflare}, Amazon de {shapeViaAmazon}, Microsoft de {shapeViaMicrosoft}, Meta de {shapeViaMeta}. La escena muestra un camino para cada uno, a través de Lumen ({shapeAsLumen}).'
			},
			{
				p: 'Cuando dos grandes redes se interconectan en privado, a menudo solo comparten esas rutas entre sí y con sus clientes. El enlace puede existir aunque los colectores públicos no lo detecten.'
			},
			{
				p: 'La red {shapeAsGoogle} tiene {shapeRing1} vecinas directas. Al contar la propia red de Google y todas las que se encuentran a uno o dos enlaces de ella, obtenemos {shapeWithinTwo} redes, el {shapeWithinTwoShare} del total. A tres enlaces hay otras {shapeRing3} redes. Las {shapeRingFar} restantes están más lejos, hasta un máximo de {shapeFarthest} enlaces. Medimos los caminos más cortos observados. El tráfico real puede seguir otras rutas.'
			},
			{ h: 'Cómo se encontraron los enlaces', id: 'divide-shape-inference' },
			{
				p: 'Los routers de redes voluntarias comparten sus rutas con colectores públicos. CAIDA tomó las rutas que {shapeCollectors} colectores vieron durante {shapeDays} días a comienzos de {shapeMonth}, {shapeCollectorsRouteviews} de RouteViews y {shapeCollectorsRis} de RIPE RIS, y añadió los enlaces entre pares que comunican {shapeLookingGlasses} servidores de rutas de puntos de intercambio ({shapeLinksExchange} enlaces). Quitó las {shapeExchangesRemoved} redes de los puntos de intercambio, partió de un grupo de {shapeClique} redes grandes que son todas pares entre sí, y dedujo el tipo de cada enlace a partir de la forma de los caminos.'
			},
			{
				p: 'Los colectores solo ven las rutas que sus vecinos deciden compartir, así que faltan muchos enlaces, sobre todo enlaces entre pares de redes del borde. Comprobamos cuánto depende de dónde se mire: un solo colector de RouteViews, el {shapeSnapshot}, vio {shapeRouteviewsNetworks} redes pero solo {shapeRouteviewsLinks} enlaces, el {shapeRouteviewsShare} de los enlaces vistos en rutas en los datos de CAIDA, y solo {shapeRouteviewsGoogle} de los enlaces de {shapeAsGoogle}. Todos ellos estaban en la lista de CAIDA. [RouteViews](source:routeviews-rib-route-views2-20261201). Más colectores revelan más enlaces, nunca todos.'
			},
			{ h: 'Dónde están las redes en el globo', id: 'divide-shape-anchors' },
			{
				p: 'En el globo agrupamos las redes por el país de registro de la organización titular de cada número de red. Los datos de CAIDA abarcan {shapeAnchorCountries} países. Para cada país distribuimos los puntos en un círculo alrededor de una ubicación de referencia de [Natural Earth](source:natural-earth-countries). La red con el mayor cono de clientes queda en el centro. Cuantas más redes tiene un país, mayor es el círculo. Solo en Estados Unidos hay {shapeUsNetworks} redes.'
			},
			{
				p: 'Así, Google, Lumen, Cloudflare, Amazon, Microsoft y Meta están todas en el centro de Estados Unidos, aunque cada una opera equipos en todo el mundo, y una red que da servicio a todo un continente está en un solo país. {shapeNoAnchor} redes no tienen anclaje: {shapeNoOrganisation} no tienen registro de organización, y otras están registradas en una región o en un territorio que el mapa incluye en otro país. Estas redes aparecen al pasar del mapa geográfico al diagrama de enlaces.'
			},
			{ h: 'La disposición sin geografía', id: 'divide-shape-layout' },
			{
				p: 'Para colocar las redes solo usamos los enlaces entre ellas. Calculamos de antemano una disposición que se mantiene igual en cada visita.'
			},
			{
				list: [
					'Las {shapeLeaves} redes con un solo enlace se apartan; las otras {shapeCore} se colocan primero.',
					'Una primera colocación sale de la distancia de cada red a {shapePivots} redes de referencia, contada en enlaces a lo largo del camino más corto entre ellas (saltos de AS).',
					'Después, {shapeLayoutSteps} pasos de un modelo de fuerzas: las redes enlazadas se atraen, todas las redes se repelen. Este modelo reúne los grupos densamente enlazados.',
					'Cada red con un solo enlace se coloca cerca de su único vecino.',
					'Cada distancia al centro se sustituye por su raíz cuadrada, para que el centro denso se abra. Es una decisión de presentación, no un dato.',
					'El conjunto se gira para encarar el globo lo mejor posible, de modo que los puntos se desplacen menos en la transición.'
				]
			},
			{
				p: 'La distancia entre puntos no representa la distancia geográfica, la latencia ni el tráfico. El tamaño de cada punto aumenta con el logaritmo del tamaño del cono de clientes. {shapeAsGoogle} aparece en el núcleo por los numerosos enlaces que tiene con otras redes de esa zona. Hay {shapeCloserThanGoogle} redes igual de cerca del centro o más. Internet no tiene un centro único.'
			},
			{ h: 'Qué se dibuja en cada calidad', id: 'divide-shape-drawn' },
			{
				p: 'No se dibujan todos los enlaces, y los archivos de esta página no contienen la lista completa de CAIDA. La calidad baja dibuja el enlace de cada red con su proveedor deducido de mayor cono ({shapeDrawnTier0} enlaces); la media añade los enlaces con otros proveedores deducidos ({shapeDrawnTier1}); la alta añade los enlaces entre pares vistos en rutas entre dos redes cuyos conos de clientes contienen cada uno al menos {shapeDrawnPeerCone} redes, los enlaces de {shapeAsGoogle} y los de los caminos mostrados ({shapeDrawnTier2}). En total, {shapeDrawnLinks} de {shapeLinks}. Los enlaces entre pares conocidos solo por los servidores de rutas de los puntos de intercambio no se dibujan, y {shapeDrawnNone} redes no tienen ningún enlace dibujado. Al elegir una red en Explorar, sus vecinos entre estos enlaces se listan junto a los recuentos de CAIDA de todos ellos. La lista completa es de CAIDA; ver más abajo.'
			},
			{ h: 'Límites', id: 'divide-shape-limits' },
			{
				list: [
					'Combinamos {shapeDays} días de registros públicos de rutas con informes de los servidores de rutas de los puntos de intercambio. Aun así, quedan fuera muchos enlaces privados, conexiones internas de las empresas y enlaces entre pares en la periferia de Internet.',
					'Los tipos de relación son deducciones, y algunos son erróneos.',
					'Los anclajes en el globo son ilustrativos. El registro no es la ubicación.',
					'El método que usamos tiende a agrupar las redes conectadas entre sí. Otros métodos pueden dar lugar a formas distintas.',
					'El registro dice quién es titular de un número, no quién opera la red ni qué pasa por ella.'
				]
			},
			{ h: 'Datos y cita', id: 'divide-shape-citation' },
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
				p: 'Con datos de enrutamiento de [RouteViews](https://www.routeviews.org/) y [RIPE RIS](https://www.ripe.net/analyse/internet-measurements/routing-information-service-ris/). Usados según el [Acceptable Use Agreement de CAIDA](source:caida-public-aua). La disposición, los anclajes, el orden de aparición y la selección de enlaces son nuestros, igual que los anillos alrededor de {shapeAsGoogle}, calculados a partir de los enlaces de CAIDA. CAIDA no respalda esta página.'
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
