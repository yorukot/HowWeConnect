import type { InfoSection } from '../../types';

/** Notes panel in Spanish, part 4: beneath the ocean. */
export const info4: readonly InfoSection[] = [
	{
		id: 'ocean',
		title: 'Bajo el océano',
		blocks: [
			{
				p: 'Esta parte sigue un cable desde la costa de Taiwán hasta las profundidades del mar. Luego mira todos los cables juntos. El sistema de cable es real. La estación de amarre, la playa y gran parte de lo que se ve bajo el agua son inventados.'
			},
			{
				table: [
					['El sistema de cable', 'real'],
					['Su línea en el mapa', 'simplificada'],
					['La estación de amarre y la playa', 'inventadas'],
					['La profundidad del mar', 'de un modelo público del fondo marino'],
					['El cable abierto', 'un diseño típico, no el de este sistema'],
					['{oceanExample} de fibra', 'nuestro ejemplo'],
					['La luz azul', 'una ilustración; las señales reales son invisibles'],
					['Las vueltas a la Tierra', 'una forma de mostrar una longitud total']
				]
			},
			{
				p: 'Estas notas distinguen cuatro tipos de cifras: medidas, publicadas por un propietario o una base de datos del sector, calculadas por nosotros y elegidas por nosotros como ejemplo. Cuando una cifra incluye cables que no están terminados, el texto lo dice.'
			},
			{ h: 'Un cable a través del Pacífico', id: 'ocean-crossing' },
			{
				p: 'La línea azul es la Pacific Light Cable Network. Conecta Toucheng, en la costa noreste de Taiwán, con la zona de Los Ángeles. Esta conexión está en uso desde la primavera de 2020. [Ministerio digital de Taiwán](source:moda-plan-2022). Al principio funcionó con un permiso temporal de Estados Unidos. [FCC, 2021](source:fcc-da-21-1128). La licencia llegó en enero de 2022. [FCC, 2022](source:fcc-da-22-141).'
			},
			{
				p: 'Un terremoto lo dañó en diciembre de 2025. [Informe sobre daños en cables](source:moda-damage-report-2025). El 15 de diciembre de 2026 no figuraba en la lista oficial de averías. [Lista de averías](source:moda-cable-faults-2026-12-15).'
			},
			{
				p: 'El cable es un ejemplo. Otros cables también salen de Taiwán, y tus propios datos pueden ir por cualquiera de ellos o por ninguno. La historia deja fuera el ramal a Filipinas y las unidades del fondo marino donde empiezan los ramales. La línea del mapa está simplificada y no muestra dónde está realmente el cable.'
			},
			{ h: 'Donde un cable llega a tierra', id: 'ocean-landing' },
			{
				p: 'Aquí solo la localidad es real. El edificio, la playa y el camino bajo la arena son inventados. No dicen nada de dónde están los equipos reales.'
			},
			{
				p: 'Esto vale para la mayoría de los cables: cerca de la costa, el cable lleva armadura de acero y suele ir enterrado en el lecho marino. En lo alto de la playa se une a un cable terrestre, normalmente en una cámara de hormigón. Desde allí, un cable terrestre va hasta la estación de amarre. [ICPC, 2009](source:icpc-unep-2009), [glosario del ICPC](source:icpc-glossary), [UIT-T G.972](source:itu-t-g972-2024).'
			},
			{ h: 'Cuánto mide el camino', id: 'ocean-length' },
			{
				p: 'La longitud exacta de la fibra entre Toucheng y California no figura en los documentos públicos que leímos. Describen un cable principal de unos {oceanTrunk}. Termina donde sale de él el ramal a Filipinas. Un ramal de unos {oceanBranch} lleva a Taiwán, y se separa del cable principal antes. [FCC](source:fcc-da-22-141). Así que solo podemos dar dos límites. Nuestro ejemplo es un número redondo entre ellos.'
			},
			{
				table: [
					['Línea más corta sobre la Tierra, calculada', 'unos {oceanShortestWay}'],
					['Nuestro ejemplo', '{oceanExample}'],
					['Suma de ambas partes, calculada', 'unos {oceanLongestWay}']
				]
			},
			{ h: 'Hacia las profundidades', id: 'ocean-descent' },
			{
				p: 'Las profundidades proceden de GEBCO_2026, un modelo público del fondo marino. Combina profundidades medidas con estimaciones a partir de datos de satélite. [GEBCO](source:gebco-2026). No es un levantamiento de este cable.'
			},
			{
				p: 'La profundidad en pantalla es la profundidad real de la cámara en ese momento. La distancia no es real. Se omiten los tramos donde el fondo vuelve a subir, y el resto del camino se dibuja unas {oceanCompression} veces más corto. Por eso las pendientes parecen más empinadas de lo que son. Las formas grandes siguen el modelo. Las rocas, los barrancos y las ondulaciones son inventados.'
			},
			{
				p: 'La historia encuentra el cable a unos {oceanDepth} de profundidad, en el mar de Filipinas. A lo largo de nuestra línea, esto está a {oceanDistance} de la costa. El lugar es elección nuestra.'
			},
			{
				p: 'El agua absorbe la luz del día, y primero la roja. [Pope y Fry, 1997](source:pope-fry-1997). Por debajo de {oceanDaylightWeak} rara vez hay mucha luz. Se puede detectar algo hasta unos {oceanDaylightGone}. [NOAA](source:noaa-ocean-light). Mostramos más luz de la que hay; si no, la imagen sería negra. La lámpara del fondo no existe.'
			},
			{ h: 'Dentro de un cable de aguas profundas', id: 'ocean-cable' },
			{
				p: 'El cable abierto tiene un diseño típico de aguas profundas. Lo construimos a partir de un dibujo a tamaño real que el International Cable Protection Committee publicó en 2009. [ICPC](source:icpc-unep-2009-fig24). El dibujo no nombra al fabricante. Cómo está construida por dentro la Pacific Light Cable Network no figuraba en los documentos que encontramos. De fuera hacia dentro:'
			},
			{
				table: [
					['Polietileno, protege y aísla', '{oceanSheath} de diámetro'],
					['Tubo de cobre, lleva corriente eléctrica', '{oceanCopper} de diámetro'],
					['Alambres de acero, dan resistencia', '{oceanWires}'],
					['Tubo de acero con gel, protege las fibras', '{oceanTube} de diámetro'],
					['Fibras ópticas', '{oceanFibers}, cada una de {oceanFiber} de diámetro']
				]
			},
			{
				p: 'Los diámetros de las capas están publicados. Medimos los alambres en el dibujo e hicimos algunos un poco más finos para que encajaran. El número de fibras es elección nuestra. La corriente del cobre alimenta los amplificadores del trayecto. El cobre no lleva datos.'
			},
			{
				p: 'Solo algunos cables son tan finos como una manguera de jardín. Una manguera común de media pulgada mide {oceanHose} de diámetro exterior. [Ficha técnica](source:tricoflex-tricogreen). La moneda de la imagen es tan grande como una moneda taiwanesa de 10 dólares, {oceanCoin}. [Casa de la Moneda Central](source:cmc-ntd10-1981). Lo que lleva grabado es un adorno nuestro. El lápiz mide {oceanPencil} de grosor. [Wikipedia](source:wikipedia-pencil).'
			},
			{
				p: 'Cerca de la costa se añade armadura de acero. Los cables de la misma familia miden entonces {oceanSingleArmor} de grosor con una capa de armadura y {oceanDoubleArmor} con dos. [ICPC](source:icpc-unep-2009-fig24). Dos capas son habituales hasta {oceanDoubleArmorTo}, una capa hasta {oceanSingleArmorTo}. Por debajo de {oceanNoArmorFrom} se usan cables sin armadura. [UIT-T G.978](source:itu-g978-2025). Hasta una profundidad de unos {oceanBuriedFrom} a {oceanBuriedTo} m, los cables suelen enterrarse. [ICPC, 2009](source:icpc-unep-2009).'
			},
			{ h: 'La luz en una fibra', id: 'ocean-light' },
			{
				p: 'Nadie podría ver esta luz. Es infrarroja, con longitudes de onda de entre unos {oceanBandFrom} y {oceanBandTo} nanómetros. [UIT-T](source:itu-gsup39-2025). El ojo ve de unos {oceanVisibleFrom} a {oceanVisibleTo} nanómetros. [NASA](source:nasa-visible-light). El azul es nuestro color para los datos en toda la historia. Los otros colores representan otras longitudes de onda, igual de invisibles.'
			},
			{
				p: 'El vidrio de una fibra mide {oceanGlass} de grosor. La luz ocupa alrededor de una décima parte, en el centro. [Ficha técnica](source:lightera-scuba-125). Se guía a lo largo de la fibra y no rebota de lado a lado como una pelota. El vidrio que rodea el núcleo la mantiene dentro, también en una curva suave. Nuestra curva es mucho más cerrada que cualquiera de un cable.'
			},
			{
				p: 'Un pulso en movimiento en la imagen es un marcador. Muestra dónde está la luz, no un bit. Los equipos reales modifican un haz de luz constante miles de millones de veces por segundo. Cada uno de esos cambios ocupa solo unos {oceanSymbol} en la fibra, según nuestro cálculo. [UIT-T](source:itu-gsup39-2025), [RP Photonics](source:rp-fiber-communications).'
			},
			{ h: 'A qué velocidad va la luz', id: 'ocean-speed' },
			{
				p: 'En el vacío, la luz se mueve a {oceanVacuum}. [NIST](source:nist-speed-of-light). En el vidrio es más lenta. La ficha técnica de una fibra para cables submarinos da su índice de grupo, {oceanGroupIndex}: la velocidad en el vacío dividida por él es la velocidad en el vidrio. [Ficha técnica](source:lightera-scuba-125). Eso da unos {oceanGlassSpeed}. Lo redondeamos a {oceanRoundSpeed}. Para {oceanExample}, esto significa:'
			},
			{
				table: [
					['Un sentido, con la velocidad redondeada', '{oceanTime}'],
					['Un sentido, con la ficha técnica', '{oceanTimeDataSheet}'],
					['Ida y vuelta, con la velocidad redondeada', '{oceanTimeBack}']
				]
			},
			{
				p: 'Calculamos estos tiempos solo para la luz. Nadie los midió. Una conexión real a través del Pacífico tarda más, porque los datos también viajan por tierra y pasan por muchos equipos. El primer pulso en pantalla tarda lo mismo que el tiempo calculado. El segundo va {oceanSlower} veces más lento, para que puedas seguirlo.'
			},
			{ h: 'Muchas señales a la vez', id: 'ocean-capacity' },
			{
				p: 'Una fibra lleva muchas longitudes de onda de luz al mismo tiempo. Cada longitud de onda lleva su propia señal. Comparten el núcleo, y un equipo en el otro extremo las vuelve a separar. [Wikipedia](source:wikipedia-wdm). La imagen muestra cuatro. Dos fibras forman un par, una para cada sentido. [Wikipedia](source:wikipedia-submarine-cable).'
			},
			{
				p: 'La luz se debilita en su camino por el vidrio. Cada {oceanAmplifierFrom} a {oceanAmplifierTo} kilómetros, un amplificador en el fondo marino vuelve a hacerla más intensa. [ICPC, 2009](source:icpc-unep-2009-text), [patente, 2021](source:hengtong-wo2021003805). El amplificador de la imagen está simplificado y no es el producto de ningún fabricante concreto. Mide unos {oceanAmplifierLength} de largo y {oceanAmplifierWidth} de grosor, como uno de un dibujo de 2009. [ICPC](source:icpc-unep-2009-fig25). Su forma y su color, y su lugar en el fondo marino, son elección nuestra.'
			},
			{
				p: 'La licencia de Pacific Light Cable Network especifica una capacidad de diseño de al menos {oceanPairCapacity} terabits por segundo por cada par de fibras del cable principal. [FCC](source:fcc-da-22-141). En 2018, Pacific Light Data Communication preveía {oceanWavelengths} longitudes de onda con {oceanWavelengthRate} gigabits por segundo cada una, lo que da la misma cifra. [Pacific Light Data Communication](source:pldc-landing-2018).'
			},
			{
				p: 'Es una capacidad de diseño: aquello para lo que se construyó el cable. No es la cantidad de datos que pasan por él, que no encontramos publicada. El cable principal tiene {oceanPairsBuilt} pares de fibras. La licencia permite que funcionen {oceanPairsAllowed} de ellos, y uno de estos va a Taiwán. [FCC](source:fcc-da-22-141).'
			},
			{
				p: 'Ocho bits forman un byte, así que {oceanPairCapacity} terabits son {oceanPairTerabytes} terabytes. Los discos duros solo muestran esta cifra de otra forma. Un disco real no podría recibir datos ni de lejos tan rápido. [SATA](source:sata-revision-3-0-gold).'
			},
			{ h: 'Todos los cables', id: 'ocean-planet' },
			{
				p: 'Dos bases de datos del sector cuentan los cables. SubTel Forum lista {oceanSystems} sistemas en funcionamiento o listos para el servicio el 25 de octubre de 2026. [SubTel Forum](source:stf-report-15). TeleGeography cuenta {oceanSystemsElsewhere} en servicio en septiembre de 2026. [TeleGeography](source:tg-how-many-2026). Cada una tiene sus propias reglas. Un sistema cuenta una vez, tenga los ramales que tenga. Los cables que solo están previstos no se incluyen.'
			},
			{
				p: 'Ambas sitúan la longitud de los cables en servicio por encima de {oceanLengthElsewhereCount} de kilómetros. SubTel Forum suma las longitudes comunicadas de {oceanSystemsWithLength} sistemas y obtiene {oceanLength}. [SubTel Forum](source:stf-report-15). TeleGeography da una estimación. [TeleGeography](source:tg-faq). Nadie los ha medido todos. Es la longitud de los cables, no de las fibras. Un cable contiene muchas fibras.'
			},
			{ h: 'Alrededor de la Tierra', id: 'ocean-loops' },
			{
				p: 'Una vuelta al ecuador mide {oceanEquator}. [WGS 84](source:epsg-7030). {oceanLengthElsewhereCount} de kilómetros bastan para más de {oceanTrips} vueltas. El total real es mayor, así que la última vuelta queda abierta. Con la longitud comunicada serían unas {oceanTripsReported}.'
			},
			{
				p: 'Ningún cable está realmente así. Las vueltas se dibujan una junto a otra para que puedas contarlas, y cada una cuenta como una vuelta al ecuador. Muestran el total publicado, no la suma de las líneas de nuestro mapa. Para ello, todas nuestras líneas se estiran en la misma proporción.'
			},
			{ h: 'Lo que deja fuera nuestro mapa', id: 'ocean-map' },
			{
				p: 'El mapa muestra {oceanMapSystems} sistemas de cable que reunimos de fuentes abiertas. Nuestras líneas miden unos {oceanMapLength} en total. Es el {oceanMapShare} de la longitud que SubTel Forum comunica para todos los cables en servicio.'
			},
			{
				p: 'La diferencia tiene dos causas. Faltan algunos cables, porque no encontramos ninguna fuente abierta sobre los lugares donde amarran o no pudimos saber si están en servicio. Y nuestras líneas son más cortas que los cables reales, que tienen más curvas y algo de holgura. Los datos de los mapas de cables submarinos más conocidos no son de libre reutilización. Por eso no los usamos, ni siquiera para comparar.'
			},
			{
				p: 'No compares nuestro número de sistemas con el de las bases de datos. Cada lista tiene sus propias reglas sobre qué cuenta como un sistema. Hay más sobre nuestro mapa en [Cables submarinos](#cables).'
			},
			{
				p: 'Algunas líneas siguen cartas náuticas abiertas. Para las demás, un programa busca un camino probable por el agua. El cable real puede estar en otro lugar. Todas las líneas se dibujan mucho más anchas que los cables. A escala real no se vería ninguno.'
			},
			{ h: 'El sistema de cable más largo', id: 'ocean-records' },
			{
				p: '2Africa se anunció en 2020 como un cable de {oceanRecordCore} alrededor de África. [Meta, 2020](source:meta-2020). Un año después, sus propietarios añadieron una extensión al golfo Pérsico, Pakistán y la India, llamada Pearls. [Meta, 2021](source:meta-2021). El proyecto completo mide {oceanRecord}. [Meta, 2025](source:meta-2025). Son {oceanRecordMore}, o alrededor de un {oceanRecordOverEquator}, más que el ecuador.'
			},
			{
				p: 'Para esta comparación, el recorrido extiende el proyecto completo a lo largo del ecuador con su longitud publicada. En el mapa, nuestra línea es más corta, porque está simplificada. Los tramos no terminados tienen huecos allí.'
			},
			{
				p: 'No está terminado. Los propietarios declararon completo el núcleo en noviembre de 2025. [Meta, 2025](source:meta-2025). Pero el tramo del sur del mar Rojo no se ha tendido, por los ataques a barcos y la falta de permisos. [TeleGeography, 2024](source:tg-redsea-2024), [2026](source:tg-hormuz-2026). Las obras de Pearls se detuvieron en marzo de 2026 a causa de la guerra. [Capacity](source:capacity-pearls-2026). Nadie ha publicado cuántos kilómetros están hoy en uso.'
			},
			{
				p: 'El sistema más largo que sabemos que estuvo completo y en servicio fue SEA-ME-WE 3, con {oceanRetiredLength}. [Operador](source:smw3-operator). Es un poco menos que el ecuador. Se retiró en diciembre de 2024. [DCD](source:dcd-smw3-2024). Se ha anunciado un proyecto aún más largo, pero consta de varios cables y solo está previsto. [Meta](source:meta-waterworth-2025).'
			},
			{ h: 'Cuántos países conecta', id: 'ocean-countries' },
			{
				p: 'Nuestro recuento del 16 de diciembre de 2026 incluye amarres de 2Africa en {oceanCountries} países. Partimos de los {oceanCountriesOnMap} que figuran en el mapa del consorcio de noviembre de 2025. [2Africa](source:2africa-site). Sumamos Grecia tras el anuncio de un amarre por parte de [Vodafone](source:land-gr). El mapa señala como previstos los amarres de otros {oceanCountriesPlanned} países, Gabón, Sudán e Irak. Hay una discrepancia sobre Gabón. En su comunicado de 2025, Meta lo incluye entre los amarres del tramo occidental y menciona {oceanCountriesStated} países para el proyecto completo. [Meta, 2025](source:meta-2025).'
			},
			{
				p: 'Un país cuenta una vez, tenga los amarres que tenga. Cuenta en cuanto un amarre está documentado, aunque ese amarre no esté en uso. Los territorios se listan aparte. Seguimos la lista ISO 3166-1. Es una regla para contar, no una declaración sobre soberanía.'
			},
			{
				p: 'No es un récord mundial. SEA-ME-WE 3 también llegó a {oceanCountriesRetired} países con las mismas reglas. [Operador](source:smw3-operator). 2Africa solo tiene la cifra más alta entre los sistemas en servicio que registramos.'
			},
			{ h: 'Por qué no se nombra el cable más transitado', id: 'ocean-busiest' },
			{
				p: '¿Qué cable lleva más datos? Nadie ha publicado una respuesta. Los propietarios saben cuánto pasa por sus cables, pero no lo publican para cada cable.'
			},
			{
				p: 'Los informes suelen nombrar el cable con mayor capacidad. Eso es lo que podría llevar, no lo que lleva. Un informe del sector lo dice así: “El tráfico son los datos transportados a lo largo del tiempo y responde a otra pregunta”. [SubTel Forum](source:stf-report-15-capacity).'
			},
			{
				p: 'La capacidad ni siquiera da un orden claro. Estados Unidos publica totales para los cables entre su territorio y otros países. A finales de 2025 eran, en terabits por segundo: [FCC](source:fcc-capacity-2025).'
			},
			{
				table: [
					['Atlántico', '{oceanLitAtlantic} activados, de {oceanHeldAtlantic}'],
					['Pacífico', '{oceanLitPacific} activados, de {oceanHeldPacific}'],
					['Américas', '{oceanLitAmericas} activados, de {oceanHeldAmericas}']
				]
			},
			{
				p: 'Por capacidad activada, las Américas quedan últimas. Por capacidad total, quedan primeras. Ninguna de las dos cifras es tráfico, y ninguna dice nada de los cables que no tocan Estados Unidos.'
			},
			{ h: 'Cuánto pasa por los cables', id: 'ocean-share' },
			{
				p: 'Casi todos los datos entre continentes viajan por cables submarinos. Se suele citar “más del 99 %”; también lo hace la Unión Internacional de Telecomunicaciones, que no da ninguna fuente. [UIT, 2026](source:itu-iab-2026). TeleGeography buscó el origen de la cifra en 2023. Cree que la afirmación es cierta, pero no pudo calcular la proporción, porque faltan cifras sobre los satélites. [TeleGeography](source:tg-myth-99). Por eso el recorrido no la usa.'
			},
			{ h: 'Un avión sobre el océano', id: 'ocean-above' },
			{
				p: 'El avión de la última imagen es inventado, y también su ruta. 35.000 pies son {remoteAltitude}, una altura habitual para los aviones comerciales. [NASA](source:nasa-descent-fuel-cruise-altitude). Ningún cable puede llegar a un avión en vuelo. La siguiente parte muestra qué lo consigue.'
			}
		]
	}
];
