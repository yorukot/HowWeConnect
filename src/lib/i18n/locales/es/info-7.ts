import type { InfoSection } from '../../types';

/** Notes panel in Spanish, part 7: cables, assumptions, limitations, credits and date. */
export const info7: readonly InfoSection[] = [
	{
		id: 'cables',
		title: 'Cables submarinos',
		blocks: [
			{
				p: 'El globo muestra {cables} cables submarinos de fibra óptica, con {cableLandings} puntos de amarre y {cableLength} de km de línea. Los reunimos uno a uno a partir de licencias, operadores, mapas abiertos, enciclopedias y la prensa. Los detalles de cada cable enlazan con su fuente. La lista es la del {updated}.'
			},
			{ h: 'Los puntos de amarre' },
			{
				p: 'Un punto de amarre es el lugar donde un cable llega a tierra. Para {cableLandingsExact} de ellos conocemos la playa o la estación. Para los otros {cableLandingsTown}, el punto solo marca la localidad. Los detalles de un cable dicen cuál es cuál.'
			},
			{ h: 'Las líneas' },
			{
				p: 'Solo una pequeña parte de las líneas sigue cartas náuticas publicadas, porque hay cartas abiertas para pocas aguas. Todo lo demás está calculado. Un programa busca un camino corto que evite la tierra y prefiera aguas profundas. Cada línea recibe además un pequeño cambio aleatorio, para que se puedan distinguir los cables de un mismo paso.'
			},
			{
				table: [
					['Calculado', '{cableComputed}'],
					['Cartas de la NOAA, aguas de Estados Unidos', '{cableFromNoaa}'],
					['Cartas de la ACMA, aguas de Australia', '{cableFromAcma}'],
					['OpenStreetMap', '{cableFromOsm}'],
					['EMODnet, aguas de Europa', '{cableFromEmodnet}'],
					['Franjas de lecho marino concedidas por la Columbia Británica', '{cableFromBritishColumbia}']
				]
			},
			{
				p: 'Una línea calculada es aproximada. El cable real puede estar lejos de ella. El lugar donde un ramal sale de la línea principal rara vez se publica, así que lo elegimos nosotros. No uses estas líneas para navegar ni para trabajos en el mar.'
			},
			{ h: 'Lo que falta' },
			{
				p: 'No están todos los cables. Los cables entre países están mejor cubiertos. Los cables cortos dentro de un país están cubiertos de forma desigual, porque solo algunos países los publican. Faltan casi por completo los cables nacionales de China, Tailandia y Vietnam. Esperamos otros grandes huecos en costas con muchas islas o fiordos, como las de Noruega, Grecia, Japón, Indonesia y Filipinas.'
			},
			{
				p: 'Alrededor del océano Índico, en el Golfo y en el Sudeste Asiático encontramos {cableOpen} sistemas o partes de sistemas más cuyos amarres o estado actual no pudimos establecer. No se dibujan. Entre ellos están FLAG Europe-Asia, que parece retirado, el cable entre las islas de Seychelles, que está previsto, y los amarres de PEACE en Mogadiscio y Bosaso.'
			},
			{
				list: [
					'Para {cableYearUnknown} cables no encontramos el año en que empezó el servicio. Están marcados como “Año desconocido”.',
					'Algunos cables antiguos pueden haberse apagado sin un aviso que pudiéramos encontrar.',
					'Se dejan fuera a propósito los cables eléctricos, los cables a plataformas de petróleo y gas, y los cables previstos, sin terminar o retirados.',
					'Los mapas comerciales de cables saben más. Sus datos no son libres, así que no los usamos.'
				]
			}
		]
	},
	{
		id: 'assumptions',
		title: 'Supuestos',
		blocks: [
			{
				list: [
					'La estimación de {annual} se reparte por igual a lo largo del año. El tráfico real sube y baja cada día.',
					'Cada disco se llena hasta su capacidad nominal. Al formatearlo quedaría algo menos de espacio.',
					'Los discos se apilan y alinean sin huecos. Ninguna columna real podría soportar ese peso ni sostenerse a esa altura.',
					'La silueta de una persona mide 1,75 m, la media de los hombres en Estados Unidos. [CDC](source:cdc-nchs-body-measurements). La media mundial de los adultos es menor.',
					'El edificio de seis pisos es un ejemplo construido con alturas de piso habituales, 20 m en total.',
					'Los aviones comerciales vuelan en crucero a distintas alturas. 11 km es lo típico. La Estación Espacial Internacional se dibuja a 400 km y suele volar entre 370 y 460 km.'
				]
			},
			{ h: 'Proporciones de descargas' },
			{
				list: [
					'Los 100 GB imaginados se reparten como las descargas móviles medias de la muestra. El uso de ninguna persona concreta es así.',
					'El informe no define sus unidades. Tomamos 1 GB como 1000 MB.',
					'Tampoco define downstream y upstream. Usamos el significado habitual: hacia el suscriptor y desde él.',
					'Donde el informe se contradice, tomamos como correctas las etiquetas de la tabla 5.'
				]
			},
			{ h: 'Personas y máquinas' },
			{
				list: [
					'Las cien personas representan a todo el mundo, incluidos los niños pequeños. La UIT divide entre toda la población.',
					'Ericsson cuenta las conexiones de máquinas aparte de sus suscripciones móviles. Sumamos ambas; las máquinas no forman parte de las suscripciones.',
					'Todas las solicitudes que Cloudflare no clasifica como automatizadas se muestran como personas.'
				]
			},
			{ h: 'El viaje de una señal' },
			{
				list: [
					'El hogar tiene fibra óptica hasta dentro del apartamento, un terminal y un router en dos dispositivos, y una computadora con cable. Otros hogares tienen otras configuraciones.',
					'Una sola empresa presta la línea y el servicio de internet.',
					'La estación base está conectada por fibra óptica.',
					'Las seis redes del punto de intercambio han acordado todas intercambiar tráfico entre sí.',
					'Qué redes están conectadas entre sí es inventado.'
				]
			},
			{ h: 'Bajo el océano' },
			{
				list: [
					'{oceanExample} de fibra es un número redondo entre dos límites. No es la longitud de la Pacific Light Cable Network.',
					'La luz se mueve a la misma velocidad a lo largo de toda la fibra. Los amplificadores y los equipos en tierra no añaden nada.',
					'La capacidad de un par de fibras es su capacidad de diseño. Lo que lleva realmente no se publica.'
				]
			},
			{ h: 'Más allá del alcance de los cables' },
			{
				list: [
					'Los satélites bajos vuelan a {remoteLowAltitude}. Una conexión es posible cuando el satélite está al menos 25° sobre el horizonte.',
					'Los {remotePassengers} pasajeros comparten {remoteCapacity} Mbps a partes iguales. No se reserva nada y no se pierde nada.',
					'Las ondas de radio viajan a la velocidad de la luz en el vacío, también en el aire.'
				]
			},
			{ h: 'Internet desde el espacio' },
			{
				list: [
					'Un satélite pertenece a una red cuando así lo dicen su nombre en un catálogo y su programa en el otro.',
					'Los satélites de la constelación didáctica están espaciados uniformemente, y ninguno falla.',
					'Todos los usuarios activos quieren 100 megabits por segundo en el mismo momento, y todos reciben partes iguales.',
					'En la carrera, las antenas están en las propias ciudades. La señal puede usar cualquier satélite que esté al menos 25° sobre el horizonte.'
				]
			}
		]
	},
	{
		id: 'limitations',
		title: 'Limitaciones científicas',
		blocks: [
			{ h: 'La estimación del tráfico' },
			{
				list: [
					'Es una proyección hecha en noviembre de 2026, sin un margen de error declarado. Un año después, la UIT rebajó un 8,3 % su primera estimación para 2025.',
					'Otras definiciones dan otros totales. Sandvine estimó unos 12 ZB al año en 2024 con otro método.',
					'Sumar el tráfico fijo y el móvil puede contar algunos datos dos veces, por ejemplo cuando un usuario envía directamente a otro.'
				]
			},
			{ h: 'Los discos' },
			{
				list: [
					'El manual del producto de Seagate da 20,20 mm para el mismo disco. Con ese valor, la pila sería un 1,05 % más alta.'
				]
			},
			{ h: 'Las proporciones de descargas' },
			{
				list: [
					'Proceden de una sola muestra de una empresa que vende el software usado para el recuento. La empresa dice que la muestra es representativa. No es el mundo, y no se dan ni operadores, ni países, ni ponderaciones, ni un margen de error.',
					'Describen 2023, no {year}.',
					'Dejan fuera las subidas, que son entre el 7 y el 8 % del tráfico del informe y tienen otra composición.',
					'El informe dice cuánto tráfico clasifica el software, pero no con qué frecuencia se equivoca.',
					'Algunos volúmenes del informe no pueden ser todos correctos. En las redes móviles, {nameFacebook} y {nameTiktok} tienen menos datos por usuario que por suscriptor. Las proporciones son más fiables que las cantidades.',
					'Las diferencias pequeñas significan poco. La diferencia entre {nameYoutube} en redes móviles y en fijas es de solo uno o dos puntos, así que no la destacamos.'
				]
			},
			{ h: 'Personas y máquinas' },
			{
				list: [
					'Los totales proceden de distintos años, lugares y editores. Se suceden como una historia, no como un cálculo.',
					'“Las máquinas hacen el 57 % de las solicitudes” es cierto para las páginas de una red en 2025. No significa que más de la mitad de internet sean bots.',
					'“Las máquinas generan el {usersBelgiumDataMachines} de los datos” es cierto para las redes móviles de Bélgica en 2024. No existe una cifra así para el mundo.',
					'No mostramos crecimiento, porque los métodos detrás de varias de estas cifras han cambiado.',
					'Ericsson vende equipos para redes móviles, y Cloudflare vende protección contra bots. Ambas publican estas cifras también para promocionar su negocio.'
				]
			},
			{ h: 'Lo que no está a escala' },
			{
				list: [
					'La pila es demasiado fina para verla de lejos. Se dibuja como una línea de ancho constante. Su altura es real.',
					'El avión comercial, la Estación Espacial y los satélites están ampliados. Su altura sobre el suelo es real.',
					'Los satélites son una pequeña muestra de las órbitas usadas para el servicio de internet, y se mueven 60 veces más rápido que en la realidad.',
					'La mayoría de las líneas de los cables submarinos son calculadas y aproximadas, y no se muestran todos los cables. Ver [Cables submarinos](#cables). La luz que se mueve por ellos es una ilustración, no una medición.',
					'Las colinas alrededor de la cuenca de Taipéi están a su altura real. En el globo, el sombreado hace más visible el relieve.',
					'La distancia a la Luna varía. En promedio es de unos 363.300 km en el punto más cercano y 405.500 km en el más lejano.'
				]
			},
			{ h: 'El viaje de una señal' },
			{
				list: [
					'De cerca, los dispositivos y los cables tienen su tamaño real. Desde más lejos, los cables y las señales se dibujan mucho más anchos de lo que son; si no, no se verían.',
					'Las ondas del wifi y de la red móvil son símbolos. Las reales son invisibles, y su número, separación y velocidad son distintos.',
					'Ninguna fuente describe la sala de equipos de un proveedor de Taiwán. Su disposición es nuestra.',
					'Los recuentos de redes y puntos de intercambio cambian cada día. Son los del 16 de diciembre de 2026.',
					'Los edificios, los cables y los equipos varían entre lugares, empresas y años.'
				]
			},
			{ h: 'Bajo el océano' },
			{
				list: [
					'Las bases de datos de cables dependen de lo que publican los propietarios. Sus cifras son parecidas, pero no cuentan los mismos sistemas.',
					'Un amarre de 2Africa significa que el cable ha llegado a tierra. No significa que la gente de allí ya lo use.',
					'La profundidad del mar entre los lugares medidos es una estimación. Cerca de la costa de Taiwán, la mayor parte de la profundidad es estimada: en los primeros 60 km solo se midió alrededor de una celda de cada diez.',
					'El cable abierto muestra una familia de cables tal como era en 2009. Los más nuevos pueden contener más fibras.',
					'El agua de mar, el lodo y la luz del día se ven distintos en cada lugar y a cada hora. Los nuestros son típicos, no observados.'
				]
			},
			{ h: 'Más allá del alcance de los cables' },
			{
				list: [
					'Los tiempos calculados solo contienen el camino por el espacio. No son lo que percibe un pasajero.',
					'Las pruebas de velocidad en aviones las iniciaron pasajeros. No son una muestra aleatoria, y la mayoría describe un dispositivo y no el avión entero.',
					'Los servicios en los aviones y las órbitas de los satélites cambian rápido. Cada fuente describe su propia fecha.',
					'Los cuatro lugares son ejemplos. No muestran cuán comunes son estas conexiones.',
					'Lo que decimos sobre la Antártida vale para las estaciones que nombramos, en la fecha de cada fuente.'
				]
			},
			{ h: 'Internet desde el espacio' },
			{
				list: [
					'El catálogo muestra un día. Faltan los lanzamientos y las pérdidas posteriores al 16 de diciembre de 2026.',
					'Si un satélite está activo es una apreciación. 403 satélites solo están activos en el primer catálogo, 895 solo en el segundo. El autor del segundo dice que su propio estado es a menudo una conjetura.',
					'CelesTrak no indica si sus códigos de estado pueden redistribuirse. Por eso solo publicamos los recuentos, y nuestros grupos no se pueden reconstruir solo con los archivos de esta página.',
					'No encontramos ninguna medición independiente de lo que puede llevar un satélite o un enlace láser. Estas cifras proceden de un operador o de supuestos.',
					'La cobertura, la demanda y la carrera son modelos con números redondos. No predicen el servicio de ninguna red en ningún lugar.'
				]
			}
		]
	},
	{
		id: 'credits',
		title: 'Créditos',
		blocks: [
			{
				p: 'Datos de tráfico: UIT, Measuring digital development: Facts and Figures 2026, CC BY-NC-SA 3.0 IGO. Total y tasas calculados por How We Connect. La UIT no respalda esta página.'
			},
			{
				p: 'Proporciones de descargas: Sandvine, The Global Internet Phenomena Report, marzo de 2024, © 2024 Sandvine Corporation. Proporciones de todas las descargas y sumas por empresa calculadas por How We Connect a partir de los volúmenes publicados. Sandvine y AppLogic Networks no respaldan esta página.'
			},
			{
				p: 'Personas conectadas: UIT, Facts and Figures 2026, CC BY-NC-SA 3.0 IGO. Conexiones: Ericsson Mobility Report, noviembre de 2026, © Ericsson 2026. Bélgica: BIPT. Alemania: Bundesnetzagentur, CC BY 4.0. Solicitudes: Cloudflare y Fastly. Wikipedia: Wikimedia Foundation, CC0. Las proporciones marcadas como cálculo nuestro son de How We Connect. Ninguno de estos editores respalda esta página.'
			},
			{
				p: 'Los nombres de productos y empresas son marcas de sus propietarios y se usan aquí solo para identificarlos. Esta página no está afiliada a ninguno de ellos ni cuenta con su respaldo.'
			},
			{
				p: 'El viaje de una señal: las fuentes de cada cifra se listan en las fuentes de datos. Datos abiertos: National Communications Commission, Taiwán, bajo la Open Government Data License, versión 1.0. Puntos de intercambio: Packet Clearing House. Los modelos son genéricos. Ninguno de los editores ni fabricantes nombrados en las notas respalda esta página.'
			},
			{
				p: 'Cables submarinos: cifras de SubTel Forum, TeleGeography, la FCC, la UIT y los propietarios de los cables, cada uno nombrado donde se usa. Satélites y aviones: alturas de [Jonathan McDowell](https://planet4589.org), CC BY, y pruebas de velocidad de Ookla. Una parte de la ruta del barco procede de un informe que contiene información del sector público con licencia Open Government Licence v3.0 (Reino Unido). Ninguno de estos editores respalda esta página.'
			},
			{
				p: 'La brecha digital: las fuentes de cada cifra se nombran en las notas de su escena. Personas conectadas: UIT, a través del Banco Mundial y Our World in Data, CC BY 4.0, y UIT, Facts and Figures 2026, CC BY-NC-SA 3.0 IGO. Taiwán: Ministerio de Asuntos Digitales, CC0 1.0. Población: Naciones Unidas, World Population Prospects 2024, CC BY 3.0 IGO. Pruebas de velocidad: Speedtest by Ookla Global Fixed and Mobile Network Performance Maps, CC BY-NC-SA 4.0; “Ookla trademarks used under license and reprinted with permission”. Measurement Lab, CC0 1.0. Precios: UIT, ICT Price Baskets, valores citados. Ingresos: Banco Mundial, CC BY 4.0. Direcciones: IANA, CC0 1.0, y los registros regionales AFRINIC, APNIC, ARIN, LACNIC y RIPE NCC. IPv6: APNIC Labs, © APNIC. Redes: The CAIDA UCSD AS Relationships Dataset y The CAIDA UCSD AS Organizations Dataset, 2026-12-01, con datos de enrutamiento de RouteViews y RIPE RIS, usados según CAIDA’s Acceptable Use Agreement. Ninguno de estos editores respalda esta página.'
			},
			{ h: 'Mapas y relieve', id: 'map-credits' },
			{
				list: [
					'Costas, los mapas de Taipéi y Taiwán, la playa y algunos cables y puntos de amarre: © [colaboradores de OpenStreetMap](https://www.openstreetmap.org/copyright), disponible bajo la [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/) (ODbL). Simplificado por nosotros. Todos los pasos: [Cómo se hicieron los mapas](asset:openstreetmap-method.txt). Los cables y puntos de amarre tomados de allí, con nuestros cambios, se pueden [descargar como GeoJSON](asset:assets/cables/openstreetmap.geojson) libremente bajo la misma licencia.',
					'Costas, lagos y tierra en el globo: [Natural Earth](https://www.naturalearthdata.com/), dominio público.',
					'Relieve del globo y parte del fondo marino: NOAA National Centers for Environmental Information, 2022: ETOPO 2022 Global Relief Model. [doi:10.25921/fd45-gt74](https://doi.org/10.25921/fd45-gt74).',
					'Fondo marino cerca de Taiwán: GEBCO Bathymetric Compilation Group 2026, The GEBCO_2026 Grid. [doi:10.5285/4f68d5c7-45eb-f999-e063-7086abc036fa](https://doi.org/10.5285/4f68d5c7-45eb-f999-e063-7086abc036fa). No apto para la navegación.',
					'Relieve de Asia oriental, Taiwán, la cuenca de Taipéi y los montes Selkirk: [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) de Mapzen. Datos SRTM por cortesía del U.S. Geological Survey. Datos GMTED2010 por cortesía del U.S. Geological Survey. ETOPO1: National Centers for Environmental Information, NESDIS, NOAA, U.S. Department of Commerce. Contiene información con licencia [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada). [Todas las fuentes de las teselas](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).',
					'Tierra alrededor de la playa de Toucheng: “produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA; all rights reserved”.',
					'Alturas en la costa de Yilan: Ministerio del Interior, Taiwán. 內政部 2025, 2025年版全臺灣20公尺網格數值地形模型DTM資料, y 內政部 2020, 2020年版全臺灣及部分離島20公尺網格數值地形模型DTM資料. Disponible bajo la [Open Government Data License](https://data.gov.tw/license), versión 1.0.',
					'Glaciares, lagos y vegetación alrededor de la cabaña: contiene información con licencia [Open Government Licence – British Columbia](https://www2.gov.bc.ca/gov/content/data/policy-standards/open-data/open-government-licence-bc).',
					'Luna: Scientific Visualization Studio de la NASA, [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720), a partir de datos de LRO y LOLA.'
				]
			},
			{ h: 'Líneas y amarres de los cables', id: 'cable-credits' },
			{
				p: 'La mayoría de las líneas las calculamos nosotros. Otras siguen cartas náuticas abiertas. Unimos, filtramos y simplificamos estas cartas, así que nuestras líneas no son oficiales ni aptas para la navegación. Ninguno de los editores respalda esta página. OpenStreetMap se nombra arriba. Los demás son:'
			},
			{
				list: [
					'Office for Coastal Management, 2026: [Submarine Cables](source:cables-noaa), NOAA y BOEM, MarineCadastre.gov. Dominio público. Modificado; no es material oficial del Gobierno.',
					'[Australian Communications and Media Authority](https://www.arcgis.com/home/item.html?id=bc1e7fb37fca40faa5dafbc8a5a4dc3c), © Commonwealth of Australia, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Modificado.',
					'[EMODnet Human Activities](https://emodnet.ec.europa.eu/en/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Modificado. El originador de los datos es Cogea Srl. Proveedores: SIGCables (Orange ©), Shom, Bundesamt für Seeschifffahrt und Hydrographie (BSH), IOI-MOC, Universidad de Malta y CICA.',
					'Esta obra incluye datos de [Toitū Te Whenua Land Information New Zealand](https://data.linz.govt.nz/layer/50546/), con licencia de reutilización [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Modificado.',
					'[Korea Hydrographic and Oceanographic Agency](https://www.data.go.kr/data/15130167/fileData.do), sin restricciones.',
					'Provincia de Columbia Británica, [Crown tenures](source:cables-british-columbia): contiene información con licencia [Open Government Licence – British Columbia](https://www2.gov.bc.ca/gov/content/data/policy-standards/open-data/open-government-licence-bc). Modificado.',
					'Ubicación de las localidades: [GeoNames](https://www.geonames.org/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Otras proceden de registros públicos y permisos de otros países.'
				]
			},
			{ h: 'Satélites y estrellas', id: 'space-credits' },
			{
				list: [
					'Datos orbitales: US Space Command, [Space-Track.org](source:space-track-redistribution), a través de [CelesTrak](https://celestrak.org/), al 16 de diciembre de 2026. Convertidos por nosotros a una forma más corta.',
					'Finalidades, programas y operadores, y los recuentos de redes: datos de [GCAT](https://planet4589.org/space/gcat/) (J. McDowell, planet4589.org/space/gcat), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Clasificados y contados por nosotros.',
					'Estrellas: [HYG database](source:hyg-database) 4.4 de David Nash, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Tomamos las más brillantes y redondeamos sus valores. Nuestra lista está bajo la misma licencia.',
					'Posición del Sol: nuestra fórmula se comprobó con el [sistema Horizons](source:jpl-horizons) del Jet Propulsion Laboratory de la NASA, datos del 17 de diciembre de 2026.',
					'Código orbital: adaptado de la biblioteca de Python [sgp4](source:python-sgp4) de Brandon Rhodes, licencia MIT. El texto completo está en [Licencias de software y tipografías](asset:licenses.txt).',
					'Puntos de personas: asentamientos de [GeoNames](source:geonames-cities500), poblaciones y proporciones de personas conectadas del [Banco Mundial](source:worldbank-population), ambos [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Unidos, ajustados a los totales de la UIT y convertidos en puntos por nosotros. El suelo urbanizado alrededor de Delhi se calcula a partir de los mismos asentamientos.',
					'Solicitudes web: Cloudflare Radar, [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Usuarios de las redes: APNIC. Personas sin conexión: UIT.'
				]
			},
			{
				p: 'Ninguno de estos editores, ni ninguno de los operadores de satélites, respalda esta página.'
			},
			{ h: 'Modelos, tipografías y software' },
			{
				p: 'Cada modelo 3D se hizo para esta página, la mayoría a partir de dimensiones publicadas. No llevan marcas de fabricantes. Casi todos muestran cosas genéricas o inventadas. La estación espacial y el satélite de navegación siguen modelos reales, y la playa y las montañas siguen un relieve real. Los nombres de productos solo se usan para citar medidas.'
			},
			{
				p: 'Tipografías: Frank Ruhl Libre, Inter e IBM Plex Mono, SIL Open Font License. Software: three.js, d3-geo, Svelte y Blender. Textos completos: [Licencias de software y tipografías](asset:licenses.txt).'
			},
			{
				p: 'Tipografías para el chino y el japonés: Noto Sans TC, Noto Serif TC, Noto Sans JP y Noto Serif JP, SIL Open Font License 1.1. Proceden del repositorio de Google Fonts en GitHub y se redujeron a las letras que usa aquí cada idioma.'
			}
		]
	},
	{
		id: 'updated',
		title: 'Última actualización',
		blocks: [{ p: 'Los datos y las fuentes se comprobaron por última vez el {updated}.' }]
	}
];
