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
		'Cada punto es una red que elige sus propias rutas, un sistema autónomo que aparece en los datos públicos de enrutamiento. Las redes enlazadas se dibujan cerca unas de otras. La distancia no mide kilómetros ni retardo. Elige una red para ver sus enlaces.',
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
	'network.provider': 'proveedor deducido',
	'network.customer': 'cliente deducido',
	'network.peer': 'par deducido',
	'network.path': 'Camino observado desde la red principal de Google',
	'network.path.self': 'Esta es la red principal de Google.',
	'network.path.longer':
		'Los enlaces dibujados aquí solo permiten caminos más largos que el más corto registrado por CAIDA.',
	'network.path.none': 'Los enlaces dibujados aquí no forman ningún camino desde la red principal de Google.',
	'network.path.note':
		'El camino aparece en los datos públicos de enrutamiento. El tráfico puede seguir otra ruta. Dos redes pueden estar conectadas aunque no se observe el enlace.',
	'network.snapshot':
		'Relaciones entre sistemas autónomos según CAIDA, {date}. Los nombres de los AS proceden de los registros.',
	'network.notes': 'Sobre estos datos',
	'network.credits': 'Créditos'
} satisfies Partial<Record<keyof typeof enUi, string | Plural>>;

export const cues = {
	'shape.website': 'Abres google.com. Tu petición sale por la red de tu proveedor.',
	'shape.network': 'Google también gestiona redes. La principal es {as}.',
	'shape.as': 'Una red que elige sus propias rutas se llama sistema autónomo.',
	'shape.many': 'Unos {count} de estos sistemas intercambian rutas para conectar internet.',
	'shape.link': 'Un enlace: las dos redes intercambian rutas directamente.',
	'shape.anchor': 'Cada red está en el país donde está registrada, no donde están sus equipos.',
	'shape.neighbors': {
		one: 'En los datos públicos de enrutamiento, {count} red está enlazada con ella directamente.',
		many: 'En los datos públicos de enrutamiento, {count} de redes están enlazadas con ella directamente.',
		other: 'En los datos públicos de enrutamiento, {count} redes están enlazadas con ella directamente.'
	},
	'shape.not-cable':
		'Un enlace dice que dos redes intercambian rutas. No es un cable, y no dice cuánto tráfico pasa.',
	'shape.two':
		'Cloudflare, Amazon, Microsoft y Meta no están entre ellas. Cada una está a dos enlaces, aquí a través de Lumen.',
	'shape.unseen':
		'Faltan los enlaces que ningún colector público ve. No observado no significa no conectado.',
	'shape.ring':
		'Cada una de estas redes se enlaza con otras. A dos enlaces o menos hay {count} redes, el {share} del total.',
	'shape.all': 'En total, en los datos públicos de enrutamiento de {month} se vieron {count} redes.',
	'shape.registered': {
		one: 'Cada mancha reúne las redes registradas en un país. {count} red no tiene país aquí.',
		many: 'Cada mancha reúne las redes registradas en un país. {count} de redes no tienen país aquí.',
		other: 'Cada mancha reúne las redes registradas en un país. {count} redes no tienen país aquí.'
	},
	'shape.question': '¿Cómo sería internet sin geografía?',
	'shape.answer': 'Internet es una red de redes.',
	'shape.layout':
		'Ahora solo los enlaces deciden dónde está una red: las redes enlazadas se dibujan cerca unas de otras. La distancia no son kilómetros ni retardo.',
	'shape.google':
		'La red de Google está en el centro denso porque muchas redes de allí se enlazan con ella, no porque el tráfico pase por ella. Otras {count} están igual de cerca del centro o más.'
} satisfies Partial<Record<keyof typeof enCues, string | Plural>>;

export const scenes = {
	'shape-google':
		'La cámara baja desde la Tierra entera hasta el centro de Estados Unidos. Una pequeña etiqueta dice google.com y luego deja paso a un único punto naranja con un anillo alrededor, con el nombre de Google y su número de red. Aparece un círculo a su alrededor con unos pocos puntos conectados dentro y líneas que salen de él: el dibujo de una red con sus routers, enlazada con otras.',
	'shape-neighbours':
		'Un arco azul crece desde el punto de Google hasta un punto cercano, con el nombre de Lumen. Luego más arcos: diez, después cincuenta, después todos los vecinos directos de Google, mientras la cámara sube hasta que se ve la Tierra entera. La mayoría de los arcos terminan en América del Norte y Europa; algunos llegan a América del Sur, África y Asia. Un número cuenta los vecinos.',
	'shape-wider':
		'La cámara vuelve al centro de Estados Unidos. Unas líneas naranjas van de Google a Lumen y de allí a cuatro puntos con los nombres de Cloudflare, Amazon, Microsoft y Meta, cada uno a dos enlaces de Google. Luego la cámara vuelve a subir, y aparecen decenas de miles de puntos grises en manchas, una mancha por país, hasta que todas las redes de los datos están en el globo. Un número las cuenta.',
	'shape-topology':
		'La Tierra se funde en un papel en blanco. Los puntos dejan sus países y se mueven hacia dentro y hacia fuera hasta formar una nube tridimensional: un centro denso con ramas y grupos sueltos alrededor, unidos por finas líneas grises. El punto naranja de Google, con su anillo, está en el centro denso, entre muchos otros.',
	'shape-return':
		'La nube de redes se repliega sobre el globo y se desvanece, y vuelve la Tierra con sus personas.'
} satisfies Partial<Record<keyof typeof enScenes, string>>;

export const info: readonly InfoSection[] = [
	{
		id: 'divide-shape',
		title: 'La forma de internet',
		blocks: [
			{
				p: 'Internet no es una sola red. Son decenas de miles de redes, cada una con su propio operador, que acuerdan pasarse tráfico unas a otras. Esta escena las dibuja, junto con los enlaces entre ellas que se pueden ver desde fuera, tal como CAIDA los dedujo de los datos públicos de enrutamiento de {shapeMonth}.'
			},
			{ h: 'Qué es un sistema autónomo', id: 'divide-shape-as' },
			{
				p: 'Un sistema autónomo (AS) es una red, o un grupo de redes, con una sola política de enrutamiento. Cada uno tiene un número. Las redes se anuncian unas a otras, con el protocolo BGP, qué direcciones pueden alcanzar. Una empresa puede operar varios; uno solo puede dar servicio a muchas empresas.'
			},
			{
				p: '{shapeAsGoogle} es la red principal de Google. El registro ARIN la asigna a Google LLC [ARIN](source:arin-rdap-as15169), y la propia página de peering de Google remite a ella [Google](source:google-peering-infrastructure). No es todo Google: Google nombra {shapeGoogleOwn} redes como propias [PeeringDB](source:peeringdb-net-433), y {shapeGoogleNamedAsns} números de AS figuran en {shapeGoogleNamedOrgs} registros de organizaciones con Google en el nombre, {shapeGoogleNamedInGraph} de ellos en estos datos. No todos los servicios de Google pasan por {shapeAsGoogle}. Google también coloca servidores dentro de otras redes, y lo que envían nunca cruza un enlace de {shapeAsGoogle}.'
			},
			{
				p: 'El dibujo de routers dentro de un círculo en la primera imagen es un esbozo de la idea, no de la red de Google.'
			},
			{ h: 'Qué muestra el grafo', id: 'divide-shape-graph' },
			{
				p: 'Un punto es un AS. Una línea es un enlace: en al menos una ruta observada, las dos redes estaban una junto a la otra. Los datos contienen {shapeNetworks} redes y {shapeLinks} enlaces.'
			},
			{
				list: [
					'Un enlace es lógico. No es un cable: dos redes pueden encontrarse en muchos edificios, por muchos cables o a través de un punto de intercambio.',
					'Un enlace no dice nada de cuánto tráfico pasa por él, ni de velocidad ni de retardo.',
					'Un enlace no es un contrato. Su tipo se deduce: si una red es cliente de la otra ({shapeLinksCustomer} enlaces) o si ambas son pares ({shapeLinksPeer} enlaces). El algoritmo puede equivocarse.',
					'El número de enlaces de una red no es su tamaño, ni el tráfico que lleva.'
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
				p: 'Esto no significa que no estén conectados. Dos redes grandes que se conectan de forma privada a menudo guardan las rutas entre ellas para sí mismas y sus clientes, así que los colectores públicos nunca ven el enlace. No observado no significa no conectado. Los datos solo dicen lo que se vio.'
			},
			{
				p: 'A un enlace de {shapeAsGoogle} hay {shapeRing1} redes; a dos o menos, {shapeWithinTwo}, el {shapeWithinTwoShare} del total; a tres enlaces, otras {shapeRing3}. {shapeRingFar} redes están más lejos, la más lejana a {shapeFarthest} enlaces. Son los caminos observados más cortos, no las rutas que sigue el tráfico.'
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
				p: 'Antes de quitar la geografía, cada red está en un punto de anclaje representativo, no en un lugar donde opera. Los anclajes de un país están en un disco alrededor de un punto de ese país, tomado de [Natural Earth](source:natural-earth-countries), con la red de mayor cono de clientes en el centro. El disco crece con el número de redes registradas allí, {shapeUsNetworks} solo en Estados Unidos. El país es el de la organización titular del número en los datos de CAIDA, {shapeAnchorCountries} países en total.'
			},
			{
				p: 'Así, Google, Lumen, Cloudflare, Amazon, Microsoft y Meta están todas en el centro de Estados Unidos, aunque cada una opera equipos en todo el mundo, y una red que da servicio a todo un continente está en un solo país. {shapeNoAnchor} redes no tienen anclaje: {shapeNoOrganisation} no tienen registro de organización, y otras están registradas en una región o en un territorio que el mapa incluye en otro país. Solo aparecen en su camino hacia la disposición.'
			},
			{ h: 'La disposición sin geografía', id: 'divide-shape-layout' },
			{
				p: 'La disposición solo conoce los enlaces, nunca los países. Se calculó una vez, de antemano, con un método fijo, y da el mismo resultado cada vez:'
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
				p: 'La distancia en la disposición no es distancia geográfica, ni retardo, ni tráfico. El tamaño de los puntos crece con el logaritmo del cono de clientes. {shapeAsGoogle} está en el centro denso porque muchas redes de allí se enlazan con ella, no porque el tráfico pase por ella; {shapeCloserThanGoogle} redes están igual de cerca del centro o más. No hay un único centro.'
			},
			{ h: 'Qué se dibuja en cada calidad', id: 'divide-shape-drawn' },
			{
				p: 'No se dibujan todos los enlaces, y los archivos de esta página no contienen la lista completa de CAIDA. La calidad baja dibuja el enlace de cada red con su proveedor deducido de mayor cono ({shapeDrawnTier0} enlaces); la media añade los enlaces con otros proveedores deducidos ({shapeDrawnTier1}); la alta añade los enlaces entre pares vistos en rutas entre dos redes cuyos conos de clientes contienen cada uno al menos {shapeDrawnPeerCone} redes, los enlaces de {shapeAsGoogle} y los de los caminos mostrados ({shapeDrawnTier2}). En total, {shapeDrawnLinks} de {shapeLinks}. Los enlaces entre pares conocidos solo por los servidores de rutas de los puntos de intercambio no se dibujan, y {shapeDrawnNone} redes no tienen ningún enlace dibujado. Al elegir una red en Explorar, sus vecinos entre estos enlaces se listan junto a los recuentos de CAIDA de todos ellos. La lista completa es de CAIDA; ver más abajo.'
			},
			{ h: 'Límites', id: 'divide-shape-limits' },
			{
				list: [
					'Los datos muestran lo que los colectores públicos vieron en {shapeDays} días. Faltan los enlaces privados, los enlaces dentro de una misma empresa y la mayoría de los enlaces entre pares del borde.',
					'Los tipos de relación son deducciones, y algunos son erróneos.',
					'Los anclajes en el globo son ilustrativos. El registro no es la ubicación.',
					'La disposición es una de muchas posibles. Su forma depende del método, aunque en todas ellas las redes enlazadas acaban cerca unas de otras.',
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
