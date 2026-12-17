import type { InfoSection } from '../../types';

/** Notes panel in Spanish, part 3: how data travels. */
export const info3: readonly InfoSection[] = [
	{
		id: 'travel',
		title: 'Cómo viajan los datos',
		blocks: [
			{
				p: 'Esta parte sigue una señal desde un apartamento de Taipéi hasta la costa del Pacífico. Los tipos de equipo son reales, y también el orden en que se conectan. La calle, el proveedor y las redes son inventados.'
			},
			{
				table: [
					['Taiwán, Taipéi y la costa', 'mapas reales, simplificados'],
					['La calle y sus edificios', 'inventados, con dimensiones típicas'],
					['La estación base', 'inventada, con dimensiones típicas'],
					['El edificio del proveedor', 'inventado; su tamaño es una estimación nuestra'],
					['Redes, enlaces y rutas', 'inventados'],
					['La señal azul', 'una ilustración, ralentizada']
				]
			},
			{
				p: 'Nada de esto muestra dónde están realmente los equipos ni por dónde pasa realmente un cable. El camino mostrado es un ejemplo. No es una medición de tu propia conexión, que puede tomar otro camino. Eso depende de tu proveedor y del estado de las redes.'
			},
			{ h: 'La señal azul', id: 'travel-signal' },
			{
				p: 'La luz en movimiento representa datos en camino. En realidad, un cable o un canal de radio lleva muchas señales a la vez, y ninguna se puede ver. El recorrido las muestra en un solo sentido. Las conexiones reales llevan datos en ambos sentidos.'
			},
			{
				p: 'Las señales reales también son mucho más rápidas. De la computadora al edificio del proveedor, la línea mide aquí {travelWay}. La luz en el vacío la recorrería en menos de una millonésima de segundo. En un cable tarda un poco más. [NIST](source:nist-speed-of-light).'
			},
			{ h: 'Ethernet', id: 'travel-ethernet' },
			{
				p: 'Ethernet es el estándar común para las redes cableadas de hogares y oficinas. [IEEE 802.3](source:ieee-802-3). Aquí es el cable entre la computadora y el router. Mide unos {travelEthernetLength} y va a lo largo de la pared. Su recorrido por la habitación es elección nuestra.'
			},
			{
				p: 'El cable tiene {travelEthernetWidth} de grosor, y su conector tiene ocho contactos, como los reales. [Cable](source:tripplite-n201), [conector](source:fcc-68-500).'
			},
			{ h: 'Wifi', id: 'travel-wifi' },
			{
				p: 'El wifi es una conexión por radio a corta distancia, dentro de un hogar o un edificio. [IEEE 802.11](source:ieee-802-11). Las ondas de radio no se ven y se propagan en todas direcciones. Los círculos son un dibujo de ello. Su separación y su ritmo son elección nuestra.'
			},
			{
				p: 'El wifi no es internet. Solo llega hasta el router. Un portátil puede estar conectado al wifi y aun así no tener acceso a internet. [Microsoft](source:microsoft-wifi-help).'
			},
			{ h: 'El router', id: 'travel-router' },
			{
				p: 'Un router une redes y pasa datos de una a otra. [RFC 1812](source:rfc-1812). El aparato de casa suele incluir también un pequeño conmutador para cables y un punto de acceso wifi. [Ejemplo](source:tplink-archer-ax55). Así, la computadora y el portátil pueden compartir una conexión a internet.'
			},
			{ h: 'El terminal de fibra óptica', id: 'travel-terminal' },
			{
				p: 'Este dispositivo es el final de la fibra óptica del proveedor en el hogar. Su nombre completo es terminal de red óptica. Convierte la luz en señales eléctricas para el cable Ethernet, y al revés. [UIT-T G.984.1](source:itu-t-g984-1), [Wikipedia](source:wikipedia-fttx).'
			},
			{
				p: 'El terminal y el router pueden ser dos dispositivos, como aquí, o uno solo. Ambas opciones existen en Taiwán, y no encontramos cifras de cuán común es cada una. [Dos dispositivos](source:cht-wx3400-manual), [un dispositivo](source:kbro-wifi-modem). Su ubicación en el apartamento es elección nuestra.'
			},
			{ h: 'Fibra hasta el hogar', id: 'travel-fiber' },
			{
				p: 'Fibra hasta el hogar significa que la fibra óptica llega hasta dentro del apartamento o la casa. Con fibra hasta el edificio, termina en el edificio y otro cable cubre el resto. [UIT-T G.984.1](source:itu-t-g984-1).'
			},
			{
				p: 'No todos los hogares tienen fibra. Taiwán tenía {travelLinesCount} de líneas de banda ancha fija en octubre de 2026, hogares y empresas juntos. Las proporciones son cálculo nuestro. [NCC](source:ncc-broadband-accounts).'
			},
			{
				table: [
					['Fibra en todo o parte del camino (FTTx)', '{travelLinesFttx}'],
					['Cablemódem', '{travelLinesCable}'],
					['Línea telefónica (ADSL)', '{travelLinesAdsl}']
				]
			},
			{
				p: 'La primera fila no es la proporción de hogares con fibra dentro de la vivienda. Un servicio de fibra también puede terminar en el edificio o en un armario de la calle, con un cable de cobre para el resto. [Chunghwa Telecom](source:cht-hinet-light).'
			},
			{
				p: 'Los edificios también varían. Los nuevos bloques residenciales de Taiwán deben cablearse con fibra. [Reglamento](source:building-rule-2021). Muchos de los antiguos se cablearon solo con cobre. [Estudio, 2013](source:ncc-fibre-loop-study-2013). La ordenada canalización vertical de la imagen es la de un edificio más nuevo o reformado.'
			},
			{ h: '4G y 5G', id: 'travel-cellular' },
			{
				p: 'Un teléfono también puede usar una red móvil. Entonces su señal va a una antena exterior y no al router de casa. 4G y 5G son dos generaciones de estas redes, y ambas están en uso. El 30 de noviembre de 2026, Taiwán tenía unas {travelLicences4g} licencias de grandes estaciones base 4G y unas {travelLicences5g} de 5G. [NCC](source:ncc-base-stations).'
			},
			{
				p: 'No son números de lugares. Una licencia cubre una estación de una empresa y de una generación. La mayoría de las estaciones comparten edificio o mástil con otra. [NCC](source:ncc-cositing).'
			},
			{ h: 'Estaciones base', id: 'travel-station' },
			{
				p: 'Una estación base enlaza los teléfonos de su entorno con la red de su operador. Cada antena de la azotea cubre una dirección. El armario contiene el equipo que procesa las señales y la alimentación eléctrica. [UIT-T K.97](source:itu-t-k97), [UIT-T K.112](source:itu-t-k112).'
			},
			{
				p: 'Esta es inventada. Sus piezas tienen el tamaño de modelos publicados, y su disposición sigue fotografías de azoteas de Taiwán. [Ejemplo](source:commons-zhulin-2021). Las azoteas reales suelen estar más llenas, porque varios operadores las comparten. Las antenas están a {travelAntennaHeight} sobre la calle y a {travelAntennaDistance} del teléfono. Para las pruebas de redes en ciudades densas, la UIT supone {travelSiteSpacing} de una estación a la siguiente. [UIT-R M.2412](source:itu-r-m2412).'
			},
			{ h: 'La línea detrás de la antena', id: 'travel-backhaul' },
			{
				p: 'La radio solo cubre el tramo entre el teléfono y la antena. Desde la estación base, los datos siguen hasta la red del operador. Este tramo se llama backhaul. [UIT-T](source:itu-t-gstr-tn5g). Aquí es una fibra óptica que baja por el edificio y entra en el suelo.'
			},
			{ h: 'Otras formas de conectar una antena', id: 'travel-backhaul-other' },
			{
				p: 'No todas las estaciones base tienen fibra. Muchas usan un enlace de microondas, que es radio de una antena parabólica a otra, y unas pocas usan cobre. Ericsson estima que en 2025 el backhaul móvil era más o menos mitad microondas y mitad fibra en el mundo, sin contar Asia nororiental. Para China y Asia nororiental da alrededor del {travelBackhaulRadioHere} de microondas. [Ericsson, 2025](source:ericsson-mwo-2025).'
			},
			{
				p: 'Leímos estos valores en gráficos. Ericsson vende equipos de microondas y no publica su método. No encontramos ninguna cifra solo para Taiwán.'
			},
			{ h: 'Bajo la calle', id: 'travel-ducts' },
			{
				p: 'Las fibras de muchos hogares se unen en divisores, en los edificios o en la calle. Desde allí comparten una fibra hasta el edificio del proveedor. El estándar GPON considera realista hasta {travelSplit} suscriptores en una fibra. [UIT-T G.984.1](source:itu-t-g984-1-networks). No sabemos cómo dividen sus fibras los proveedores de Taiwán.'
			},
			{
				p: 'Aquí las líneas de los hogares y de la estación base toman caminos separados. No tiene por qué ser así. Una misma empresa puede gestionar ambas y usar los mismos edificios para ellas. [Chunghwa Telecom](source:cht-20f-2025).'
			},
			{ h: 'Proveedores de servicios de internet', id: 'travel-provider' },
			{
				p: 'Un proveedor de servicios de internet vende acceso a internet. Reúne las conexiones de sus clientes y las enlaza con otras redes. La línea puede pertenecer a una empresa distinta de la que presta el servicio de internet. [Chunghwa Telecom](source:cht-20f-2025).'
			},
			{
				p: 'La sala de equipos es representativa. No encontramos ninguna descripción abierta de una real en Taiwán. En ella, la señal pasa por tres cosas:'
			},
			{
				list: [
					'El repartidor. Aquí terminan los cables que vienen de fuera, y desde aquí siguen cables de conexión cortos. [Ejemplo](source:hubersuhner-ngr-900).',
					'El terminal de línea. Es la contraparte de los terminales de los hogares. [Ejemplo](source:huawei-ma5800).',
					'Un router. Routers como este enlazan los edificios del proveedor entre sí y con otras redes. [Ejemplo](source:arista-7800r3).'
				]
			},
			{
				p: 'Tomamos los tamaños de estas fichas técnicas y de un estándar de bastidores. [ETSI](source:etsi-en-300-119-2). Eso no significa que un proveedor de Taiwán use estos productos. Los demás cables se muestran más pálidos de lo que son, para que se pueda encontrar el que lleva la señal.'
			},
			{ h: 'Redes independientes', id: 'travel-internet' },
			{
				p: 'Nadie gestiona internet en su conjunto. Está formada por redes que deciden por sí mismas. [Internet Society](source:isoc-critical-properties-2020). Los ingenieros las llaman sistemas autónomos: una red, o un grupo de redes, con una política de enrutamiento propia. [RFC 4271](source:rfc4271), [RIPE NCC](source:ripe-as-numbers).'
			},
			{
				p: 'El 16 de diciembre de 2026, unas {travelNetworks} eran visibles desde un punto de observación. [CIDR Report](source:cidr-report-2026-12-16). Ningún punto las ve todas, así que otros recuentos difieren. [Huston](source:huston-bgp-2025). Los números que identifican estas redes pertenecen a unos {travelNetworkHolders} titulares. [NRO](source:nro-delegated-stats-2026-12-16).'
			},
			{
				p: 'La mayoría no son proveedores de servicios de internet. Una encuesta de 2021 contó {travelCarriers} proveedores y operadores. [PCH](source:pch-survey-2021). Las empresas, las universidades y las oficinas públicas también tienen redes. El {travelNetworksAtTheEnd} de las redes visibles nunca es más que el final de un camino. No llevan tráfico de otras. [Huston](source:potaroo-bgp-table-2026-12-16).'
			},
			{
				p: 'Las seis redes de la imagen son inventadas. No nombramos ahí ninguna empresa real, porque un nombre junto a una línea diría algo sobre sus contratos y rutas. Las redes y los puntos de intercambio que aparecen al final también son inventados.'
			},
			{ h: 'Peering', id: 'travel-peering' },
			{
				p: 'En el peering, dos redes intercambian tráfico de sus respectivos clientes. No da acceso al resto de internet. [PCH](source:pch-survey-2021), [RFC 9234](source:rfc9234). Pueden usar una conexión directa entre ambas o encontrarse en un punto de intercambio. [LINX](source:linx-private-interconnect).'
			},
			{
				p: 'La mayoría de los acuerdos tienen las mismas condiciones para ambas partes. [PCH](source:pch-survey-2021). Pero algunas redes cobran por ello. [Tarifas de un proveedor](source:cht-twix). El peering puede hacer más rápida una conexión, pero no necesariamente.'
			},
			{ h: 'Tránsito', id: 'travel-transit' },
			{
				p: 'En el tránsito, una red paga a otra para llegar al resto de internet. [PCH](source:pch-survey-2021). Muchas redes usan tránsito, conexiones directas y puntos de intercambio a la vez.'
			},
			{ h: 'Puntos de intercambio de internet', id: 'travel-exchange-point' },
			{
				p: 'Un punto de intercambio de internet es una instalación compartida donde al menos tres redes independientes pueden conectarse e intercambiar tráfico. No vende acceso a internet ni gestiona las redes que se encuentran allí. [IX-F](source:ixf-ixp-definition).'
			},
			{
				p: 'Un lugar así está formado por conmutadores, no por una computadora central. Puede repartirse entre varios edificios. [PeeringDB](source:peeringdb-ix-2026-12-16). Un miembro no intercambia tráfico automáticamente con todos los demás miembros. [TPIX](source:tpix-site).'
			},
			{
				p: 'El 16 de diciembre de 2026, un directorio listaba unos {travelExchangePoints} puntos de intercambio activos en el mundo. [PCH](source:pch-ixp-directory). Otro, que rellenan los propios operadores, tenía unas {travelExchangeRecords} entradas. [PeeringDB](source:peeringdb-ix-2026-12-16). TPIX y TWIX son dos de Taiwán. [TPIX](source:tpix-site), [TWIX](source:cht-twix). El de la imagen no es ninguno de ellos.'
			},
			{ h: 'Cómo se encuentra un camino', id: 'travel-bgp' },
			{
				p: 'Las redes se indican unas a otras a qué destinos pueden llegar. Lo hacen con el Border Gateway Protocol, o BGP. [RFC 4271](source:rfc4271).'
			},
			{
				p: 'Luego cada red elige entre los caminos que se le ofrecen, según sus propias reglas. El costo y los contratos son ejemplos. BGP no compara distancias ni retardos entre redes, así que el camino elegido no siempre es el más corto ni el más rápido. [RFC 7311](source:rfc7311).'
			},
			{ h: 'Entre ciudades', id: 'travel-backbone' },
			{
				p: 'Entre ciudades, los datos viajan por cables con muchas fibras ópticas. Una fibra puede llevar varias longitudes de onda de luz a la vez. [Chunghwa Telecom](source:cht-20f-2025). Estos cables suelen ir junto a carreteras y vías de tren. [Estudio para Estados Unidos](source:intertubes-2015). También pueden colgar de líneas eléctricas. [Wikipedia](source:wikipedia-opgw).'
			},
			{
				p: 'Las líneas del mapa no son las rutas de cables reales. En el área metropolitana de Taipéi siguen avenidas principales que elegimos nosotros. Entre ciudades solo indican la dirección general.'
			},
			{ h: 'La costa y el océano', id: 'travel-coast' },
			{
				p: 'La línea de la ciudad termina en un lugar de la costa este, porque ahí se detiene la historia. La siguiente parte muestra lo que puede haber en un lugar así. No se refiere a ningún edificio ni cable real.'
			},
			{
				p: 'Los Ángeles es un ejemplo de destino al otro lado del Pacífico, a unos {travelPacific}. No todo viene de tan lejos. Parte del contenido se guarda en Taiwán y se envía desde allí. [Chunghwa Telecom](source:cht-20f-2025).'
			},
			{ h: 'Vista física y lógica', id: 'travel-views' },
			{
				p: 'La vista física muestra edificios, equipos y cables. La vista lógica muestra redes y cuáles están conectadas. Una vista que no tiene nada físico que mostrar no ofrece la opción.'
			},
			{
				p: 'Una línea en la vista lógica es una conexión, no un cable. Puede pasar por muchos cables, y un cable puede llevar muchas conexiones. Las redes se dibujan como un diagrama, aparte del mapa. Allí, su lugar y su tamaño no significan nada.'
			},
			{ h: 'La ruta ilustrada', id: 'travel-assumptions' },
			{
				p: 'La calle inventada está en un punto de Taipéi, para que la cámara pueda bajar hasta ella desde el espacio. No se muestra lo que hay realmente allí. Estas son elecciones nuestras:'
			},
			{
				table: [
					['Pisos del edificio del hogar', '{travelHomeStoreys}'],
					['Altura de su azotea', '{travelHomeHeight}'],
					['Cable Ethernet', '{travelEthernetLength}'],
					['Del teléfono a la antena', '{travelAntennaDistance}'],
					['Cable bajo la calzada', '{travelStreetLength}']
				]
			},
			{
				p: 'Los edificios siguen descripciones de edificios típicos de Taiwán. [Edificios sin ascensor](source:whe-report-61), [edificios altos](source:whe-report-63). Los conductos están a la profundidad que Taipéi exige para los nuevos bajo una calle de este ancho. [Ordenanza](source:taipei-road-excavation-ordinance).'
			}
		]
	}
];
