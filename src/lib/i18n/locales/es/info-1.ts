import type { InfoSection } from '../../types';

/** Notes panel in Spanish, part 1: about, sources, methodology and calculations. */
export const info1: readonly InfoSection[] = [
	{
		id: 'about',
		title: 'Acerca de',
		blocks: [
			{
				p: 'How We Connect muestra lo grande que se ha vuelto el uso cotidiano de internet. Empieza con una cifra publicada y la compara con cosas cuyo tamaño ya conoces.'
			},
			{
				p: 'Todo ocurre en un mismo espacio y a una misma escala. El disco duro, el Taipei 101, la Tierra y la Luna tienen entre sí sus tamaños y distancias reales. Solo se mueve el punto de vista, salvo que una nota de aquí diga lo contrario.'
			},
			{
				p: 'La segunda parte usa los mismos discos para otra pregunta: ¿qué descarga la gente? Allí ya no miden tamaño. Cada uno de los 100 discos representa el 1 %.'
			},
			{
				p: 'La tercera parte pregunta quién usa internet. Allí, en casi todas las escenas, una persona, un disco o un bloque representa una parte de otra cosa. Las notas de cada escena dicen de qué.'
			},
			{
				p: 'La cuarta parte sigue una señal desde un apartamento de Taipéi hasta la costa. Pasa por los equipos que transportan los datos. La isla y la ciudad son reales; la calle y las redes, inventadas.'
			},
			{
				p: 'La quinta parte sigue un cable submarino desde Taiwán hasta las profundidades del mar y luego muestra cuántos cables hay. La sexta busca lugares a los que no llega ningún cable: un avión, un barco, una montaña y la Antártida.'
			},
			{
				p: 'La séptima parte mira internet desde el espacio. Muestra los satélites activos de un día, explica por qué las redes necesitan tantos y pone a competir la luz por un cable y por satélites.'
			}
		]
	},
	{
		id: 'sources',
		title: 'Fuentes de datos',
		blocks: [
			{
				p: 'Cada cifra de la página procede de uno de estos documentos o se calcula a partir de ellos.'
			},
			{ h: 'Tráfico de internet' },
			{
				sources: [
					'itu-ff2026-pdf',
					'itu-ff2026-internet-traffic-page',
					'itu-aggregates-nov-2026',
					'itu-handbook-2026'
				]
			},
			{ h: 'Dispositivos de almacenamiento' },
			{
				sources: [
					'seagate-barracuda-datasheet-ds2131-2',
					'seagate-barracuda-manual-100804187-rev-h',
					'sata-revision-3-0-gold'
				]
			},
			{ h: 'Objetos de comparación' },
			{
				sources: [
					'cdc-nchs-body-measurements',
					'nsw-apartment-design-guide-part-4',
					'cvu-taipei-101',
					'chang-taipei-101-structural-slides',
					'nasa-descent-fuel-cruise-altitude',
					'airbus-a320neo',
					'nasa-iss-facts-and-figures'
				]
			},
			{ h: 'La Tierra, la Luna y las órbitas' },
			{
				sources: [
					'nssdca-earth-fact-sheet',
					'nssdca-moon-fact-sheet',
					'nasa-space-place-moon-distance',
					'esa-types-of-orbits',
					'mcdowell-constellations-2026-12-14',
					'space-com-starlink-lowering',
					'newspaceeconomy-constellations-2026',
					'ses-o3b-mpower-factsheet'
				]
			},
			{ h: 'Mapas y red' },
			{
				sources: [
					'noaa-etopo-2022',
					'natural-earth-vectors',
					'aws-terrain-tiles',
					'nasa-svs-cgi-moon-kit',
					'cables-openstreetmap',
					'cables-noaa',
					'cables-acma',
					'cables-emodnet',
					'cables-british-columbia',
					'geonames',
					'wikipedia-cable-systems',
					'wikidata-place-coordinates'
				]
			},
			{ h: 'Qué descarga la gente' },
			{
				sources: [
					'sandvine-gipr-2024-traffic-mix',
					'applogic-gipr-via-satellite-2026',
					'ericsson-short-form-video-2025',
					'arcep-interconnexion-2026',
					'bipt-mobile-media-share-2026'
				]
			},
			{ h: 'De quién son las apps' },
			{
				sources: [
					'meta-10k-2023',
					'alphabet-10k-2023',
					'tiktok-scotus-application-2024',
					'snap-10k-2022',
					'netflix-10k-2023',
					'disney-10k-2023',
					'telegram-privacy-2024',
					'x-corp-scotus-2024',
					'amazon-10k-2023',
					'microsoft-ar-2023',
					'tiktok-usds-jv-2026',
					'xai-x-merger-2025',
					'xai-joins-spacex-2026',
					'disney-10k-2026'
				]
			},
			{ h: 'Personas y máquinas conectadas' },
			{
				sources: [
					'itu-ff2026-internet-use',
					'itu-aggregates-nov-2026-people',
					'itu-hh-manual-2020',
					'ericsson-mobility-report-nov-2026-devices',
					'ericsson-iot-outlook-nov-2026',
					'sandvine-gipr-2024-iot',
					'bipt-market-2024',
					'bipt-market-2025',
					'bnetza-annual-report-2025',
					'miit-monthly-2026-10',
					'iot-analytics-state-of-iot-2026'
				]
			},
			{ h: 'Bots y rastreadores en la web' },
			{
				sources: [
					'cloudflare-radar-2025-year-in-review-bots',
					'cloudflare-who-is-crawling-2025',
					'cloudflare-bot-score-docs',
					'cloudflare-crawl-to-click-2025',
					'cloudflare-content-independence-2026',
					'fastly-ai-traffic-2026-06',
					'wikimedia-pageviews-api'
				]
			},
			{ h: 'Conexiones en casa' },
			{
				sources: [
					'ieee-802-3',
					'ieee-802-11',
					'rfc-1812',
					'microsoft-wifi-help',
					'fcc-68-500',
					'tripplite-n201',
					'tplink-archer-ax55',
					'cht-wx3400-manual',
					'kbro-wifi-modem',
					'itu-t-g984-1',
					'wikipedia-fttx',
					'ncc-broadband-accounts',
					'cht-hinet-light',
					'building-rule-2021',
					'ncc-fibre-loop-study-2013'
				]
			},
			{ h: 'Estaciones base' },
			{
				sources: [
					'ncc-base-stations',
					'ncc-cositing',
					'itu-r-m2412',
					'itu-t-k97',
					'itu-t-k112',
					'itu-t-gstr-tn5g',
					'ericsson-mwo-2025',
					'commons-zhulin-2021'
				]
			},
			{ h: 'Proveedores y sus equipos' },
			{
				sources: [
					'cht-20f-2025',
					'itu-t-g984-1-networks',
					'etsi-en-300-119-2',
					'hubersuhner-ngr-900',
					'huawei-ma5800',
					'arista-7800r3',
					'intertubes-2015',
					'wikipedia-opgw',
					'nist-speed-of-light'
				]
			},
			{ h: 'Edificios y calles' },
			{
				sources: ['whe-report-61', 'whe-report-63', 'taipei-road-excavation-ordinance']
			},
			{ h: 'Redes y puntos de intercambio' },
			{
				sources: [
					'isoc-critical-properties-2020',
					'rfc4271',
					'rfc7311',
					'rfc9234',
					'ripe-as-numbers',
					'cidr-report-2026-12-16',
					'potaroo-bgp-table-2026-12-16',
					'huston-bgp-2025',
					'nro-delegated-stats-2026-12-16',
					'pch-survey-2021',
					'linx-private-interconnect',
					'ixf-ixp-definition',
					'pch-ixp-directory',
					'peeringdb-ix-2026-12-16',
					'tpix-site',
					'cht-twix'
				]
			},
			{ h: 'El cable a través del Pacífico' },
			{
				sources: [
					'fcc-da-22-141',
					'fcc-da-21-1128',
					'moda-plan-2022',
					'moda-damage-report-2025',
					'moda-cable-faults-2026-12-15',
					'pldc-landing-2018',
					'pldc-home',
					'icpc-unep-2009',
					'icpc-glossary',
					'itu-t-g972-2024'
				]
			},
			{ h: 'El mar' },
			{
				sources: ['gebco-2026', 'noaa-ocean-light', 'pope-fry-1997']
			},
			{ h: 'Cables y luz' },
			{
				sources: [
					'icpc-unep-2009-fig24',
					'icpc-unep-2009-fig25',
					'icpc-unep-2009-text',
					'itu-g978-2025',
					'itu-g654-2024',
					'subcom-us11977267',
					'itu-gsup39-2025',
					'lightera-scuba-125',
					'hengtong-wo2021003805',
					'rp-fiber-communications',
					'nasa-visible-light',
					'wikipedia-submarine-cable',
					'wikipedia-wdm',
					'tricoflex-tricogreen',
					'cmc-ntd10-1981',
					'cmc-ntd10-2011',
					'wikipedia-pencil'
				]
			},
			{ h: 'Todos los cables y sus récords' },
			{
				sources: [
					'stf-report-15',
					'stf-report-15-capacity',
					'tg-how-many-2026',
					'tg-faq',
					'tg-myth-99',
					'itu-iab-2026',
					'fcc-capacity-2025',
					'epsg-7030',
					'meta-2020',
					'meta-2021',
					'meta-2025',
					'2africa-site',
					'land-gr',
					'tg-redsea-2024',
					'tg-hormuz-2026',
					'capacity-pearls-2026',
					'smw3-operator',
					'dcd-smw3-2024',
					'meta-waterworth-2025'
				]
			},
			{ h: 'Equipos de los aviones' },
			{
				sources: [
					'boeing-787-planning',
					'airbus-a350-planning',
					'kontron-a201',
					'kontron-4608',
					'kontron-4780',
					'viasat-gat-5520',
					'satcom-guru-848',
					'astronics-aeroshield',
					'astronics-f310',
					'us-8760354',
					'hughes-fdx',
					'ses-esa',
					'thinkom-ka2517',
					'cfr-47-22-925',
					'ecc-report-233',
					'gogo-atg',
					'viasat-ean',
					'delta-wifi',
					'qantas-wifi',
					'qatar-press-2026-08',
					'tap-wifi'
				]
			},
			{ h: 'Satélites y retardo' },
			{
				sources: [
					'bipm-metre',
					'soler-eisemann-1994',
					'eoportal-alphasat',
					'ookla-inflight-2025q1',
					'raman-2023',
					'asad-ullah-2025',
					'mohan-2024',
					'huston-starlink-2024'
				]
			},
			{ h: 'Barco, montañas y Antártida' },
			{
				sources: [
					'marinelink-hugo-2004',
					'maib-g-washington-2020',
					'natural-earth-10m',
					'sailor-900-manual',
					'intellian-v100nx',
					'ilo-mlc-compendium-2026',
					'ilo-mlc-dates',
					'seafarers-happiness-q3-2026',
					'us-cfr-47-80-gmdss',
					'terrain-tiles',
					'bc-data-catalogue',
					'ised-national-broadband-data',
					'ised-satellite-licences',
					'starlink-standard-spec',
					'awi-neumayer-iii',
					'hba-halley-vi',
					'antarctic-cable-workshop-2021',
					'nsf-morale-2023',
					'antarctica-nz-2023',
					'aad-satellite-history',
					'wikipedia-tristan',
					'itu-coverage-2025'
				]
			},
			{ h: 'Catálogos y órbitas de satélites' },
			{
				sources: [
					'celestrak-gp-active-2026-12-16',
					'celestrak-satcat-status',
					'space-track-redistribution',
					'gcat-2026-12-15',
					'vallado-2006',
					'python-sgp4',
					'esa-environment-statistics-2026-11',
					'wikipedia-satellite-internet-constellation',
					'fcc-21-48',
					'fcc-26-36',
					'cfr-47-2-1',
					'gps-gov-space-segment',
					'nasa-iss-reference',
					'hyg-database',
					'jpl-horizons'
				]
			},
			{ h: 'Operadores de satélites' },
			{
				sources: [
					'celestrak-copy-2026-12-16',
					'mcdowell-starlink-2026-12-14',
					'mcdowell-oneweb-2026-12-14',
					'mcdowell-leo-2026-12-14',
					'mcdowell-qianfan-2026-12-14',
					'mcdowell-guowang-2026-12-14',
					'spacex-10q-2026q3',
					'eutelsat-renewal-2026-12-07',
					'oneweb-bmw-2020',
					'amazon-oisl-2023-12-14',
					'amazon-leo-uzbekistan-2026-09-22',
					'amazon-leo-blue-origin-2026-12-03',
					'ars-fcc-waiver-2026-06-08',
					'cnbc-leo-4500-2026-02-10',
					'spacenews-qianfan-2024-08-06',
					'xinhua-telebras-2024-11-21',
					'spacenews-guowang-2021',
					'ars-guowang-2025-08-20',
					'cht-oneweb-2023-11-22',
					'tvbs-oneweb-licence-2025-06',
					'cht-annual-report-2025-satellite',
					'starlink-map-2026-12-17'
				]
			},
			{ h: 'Capacidad, naves y láseres' },
			{
				sources: [
					'meinrath-2025',
					'fcc-26-26',
					'fcc-24-27',
					'spacex-fcc-2022-10',
					'starlink-technology',
					'heo-v2mini-2023',
					'ieee-spectrum-2025',
					'nasa-mascot-2021',
					'carrasco-casado-2020',
					'eoportal-iridium-next',
					'esa-edrs'
				]
			},
			{ h: 'Luz y tráfico por el espacio' },
			{
				sources: [
					'handley-2018',
					'mohan-2024-reunion',
					'wondernetwork-taipei-los-angeles',
					'hackaday-laser-2024',
					'cf-yir2026-ipv4-networks',
					'apnic-aspop-2026-12-14',
					'apnic-method-2024',
					'itu-aggregates-nov-2026-regions',
					'geonames-cities500',
					'worldbank-population',
					'worldbank-internet-users',
					'fcc-csr-2003',
					'fcc-csr-2013',
					'fcc-capacity-2015'
				]
			}
		]
	},
	{
		id: 'methodology',
		title: 'Metodología',
		blocks: [
			{ h: 'Qué cuenta como tráfico de internet', id: 'traffic' },
			{
				p: 'La Unión Internacional de Telecomunicaciones (UIT) estima dos cifras para {year}: {fixed} por banda ancha fija y {mobile} por banda ancha móvil. No publica su suma. Nosotros las sumamos y obtenemos {annual}. [UIT, Facts and Figures 2026](source:itu-ff2026-pdf).'
			},
			{
				p: 'La UIT cuenta lo que personas y organizaciones envían y reciben en su propia conexión, subidas y descargas juntas. Un teléfono conectado por wifi cuenta como tráfico fijo. El tráfico que nunca llega a una conexión así, por ejemplo entre centros de datos, no forma parte de la definición tal como la entendemos. La UIT también deja fuera la televisión que va por la red cerrada de un proveedor. [Manual de la UIT, 2026](source:itu-handbook-2026).'
			},
			{ h: 'Cómo se construye la imagen' },
			{
				list: [
					'Los discos están en un punto de Taipéi. La pila crece en línea recta desde allí, y los mapas de debajo son datos de elevación reales.',
					'La Luna se muestra a su distancia media de la Tierra.',
					'La cámara se mueve a ritmo constante en potencias de diez. Las distancias en pantalla son reales en todo momento, y la barra de abajo a la derecha indica la escala.',
					'Mientras un disco se ve grande en pantalla, se usan modelos detallados. Más lejos, una sola forma con textura representa a todos.'
				]
			},
			{ h: 'De dónde vienen las proporciones de descargas' },
			{
				p: 'Un solo informe aporta todas las proporciones de la segunda parte: el Global Internet Phenomena Report, publicado en marzo de 2024 por Sandvine, hoy AppLogic Networks. La empresa vende software que reconoce el tráfico en las redes de los operadores. Los datos son de 2023; el informe no dice de qué meses. [Sandvine, 2024](source:sandvine-gipr-2024-traffic-mix).'
			},
			{
				p: 'Existen ediciones más recientes. La de 2025 no tiene proporciones de este tipo, y la completa de 2026 no estaba disponible en abierto cuando lo comprobamos.'
			},
			{
				list: [
					'A quién se midió: “decenas de millones” de suscriptores de “docenas” de operadores, todos clientes de la empresa. No se dan sus nombres ni sus países.',
					'Qué se midió: datos por suscriptor y día, promediados entre todos, incluidas las personas que no usan una app determinada.',
					'Las descargas, que el informe llama downstream, son datos enviados al suscriptor. Las subidas, o upstream, van en sentido contrario. Las proporciones de aquí solo cuentan descargas.',
					'Las redes fijas son cable, fibra, DSL e inalámbrica fija. Un suscriptor es un hogar con todo lo que se conecta a su wifi.',
					'Las redes móviles son 3G, 4G y 5G. Un suscriptor es un usuario de teléfono.'
				]
			},
			{ h: 'Cómo se clasifica el tráfico' },
			{
				list: [
					'Por contenido: qué son los datos, como streaming bajo demanda o una videollamada. El informe tiene once grupos. Los nombra, pero no los define.',
					'Por aplicación: a qué app o servicio pertenecen los datos. El software reconoce las apps por patrones en su tráfico. El informe dice que clasifica más del 95 % de todo el tráfico.',
					'Por categoría de aplicación: apps enteras en 14 grupos, como redes sociales o video.',
					'Por empresa: un paso nuestro. Sumamos las apps listadas de cada propietario.'
				]
			},
			{
				p: 'Son formas distintas de clasificar los mismos datos. El informe no dice cuánto de cada tipo de contenido pasó por cada app. Por eso los discos pierden sus colores antes de clasificarse de otra manera.'
			},
			{
				p: 'Una proporción de descargas cuenta bytes. No es una proporción de personas, de tiempo ni de solicitudes. Un minuto de video mueve muchos más datos que un minuto de mensajes de texto, así que una proporción pequeña no significa poco uso.'
			}
		]
	},
	{
		id: 'calculations',
		title: 'Cálculos',
		blocks: [
			{
				p: 'Las unidades son decimales: 1 TB son 10¹² bytes y 1 ZB son 10²¹ bytes. Todos los resultados se calculan con aritmética exacta.'
			},
			{ h: 'De un zettabyte a discos duros', id: 'devices' },
			{
				table: [['1 ZB ÷ 1 TB', '{hddCount} discos duros']]
			},
			{ h: 'La pila de discos duros', id: 'stack' },
			{
				p: 'Un disco mide 19,99 mm de alto, el máximo que da la ficha técnica de un Seagate BarraCuda de 1 TB. [Ficha técnica](source:seagate-barracuda-datasheet-ds2131-2).'
			},
			{
				table: [
					['{hddCount} × 19,99 mm', '{stack}'],
					['Comparada con el diámetro de la Tierra', '{stackEarths} veces'],
					['Discos para superar el Taipei 101 (508 m)', '{tower}'],
					['Discos para llegar a un avión comercial en crucero (11 km)', '{airliner}'],
					['Discos para llegar a la Estación Espacial (unos 400 km)', '{station}'],
					['Discos para salir de la órbita terrestre baja (2000 km)', '{orbit}']
				]
			},
			{ h: 'Un año entero', id: 'year' },
			{
				table: [
					['{annual} ÷ 1 TB', '{hddYear} discos duros'],
					['Apilados', '{stackYear}']
				]
			},
			{ h: 'La distancia a la Luna', id: 'moon' },
			{
				table: [
					['Distancia media, de centro a centro', '{moon}'],
					['Distancia media entre las superficies', '{moonSurface}']
				]
			},
			{ h: 'Cada segundo', id: 'second' },
			{
				table: [
					['Segundos en {year}', '{seconds}'],
					['{annual} ÷ segundos', '{rate} TB por segundo'],
					['Contador', '{rateGb} GB por segundo × tiempo desde que se abrió esta página']
				]
			},
			{
				p: 'Cada bloque de la escena contiene 292 discos, es decir, un segundo de tráfico redondeado hacia arriba a discos enteros. El contador es este promedio multiplicado por tu propio reloj. No mide el tráfico en vivo.'
			},
			{ h: 'Proporciones de descargas', id: 'shares' },
			{
				p: 'Una proporción es el volumen publicado dividido entre todas las descargas de la misma red, ambos por suscriptor y día. Para las redes móviles sumamos los 14 grupos de la tabla 3, porque el total impreso, 1,6 GB, es demasiado aproximado. Para las redes fijas usamos el total impreso de la tabla 2.'
			},
			{
				table: [
					[
						'Streaming, móvil',
						'({contentOnDemandStreamingVolume} + {contentLiveStreamingVolume}) ÷ {mobileTotal} = {figureStreaming}'
					],
					['Mensajería, móvil', '{contentMessagingVolume} ÷ {mobileTotal} = {figureMessaging}'],
					['Las tres apps mayores, móvil', '{figureTopAppsVolume} ÷ {mobileTotal} = {figureTopApps}'],
					[
						'Apps de {nameMeta}, {nameAlphabet} y {nameBytedance}, móvil',
						'{figureTopCompaniesVolume} ÷ {mobileTotal} = {figureTopCompanies}'
					],
					['{nameNetflix}, móvil', '{mobileNetflixVolume} ÷ {mobileTotal} = {figureNetflixMobile}'],
					['{nameNetflix}, fija', '{fixedNetflixVolume} ÷ {fixedTotal} = {figureNetflixFixed}'],
					['Todo lo demás', 'todas las descargas − las filas listadas']
				]
			},
			{
				p: 'Las sumas se hacen antes de redondear, así que pueden diferir en la última cifra de una suma de las proporciones redondeadas.'
			},
			{ h: 'Personas y máquinas', id: 'user-shares' },
			{
				p: 'Cada fila tiene su propio total. Las cantidades son las que imprimen las fuentes.'
			},
			{
				table: [
					['Personas sin conexión', '100 % − {usersPeopleOnlineOnline} = {usersPeopleOnlineOffline}'],
					[
						'Máquinas entre las conexiones móviles, mundo',
						'{usersMobileConnectionsMachinesAmount} ÷ ({usersMobileConnectionsPersonalAmount} + {usersMobileConnectionsMachinesAmount}) mil millones = {usersMobileConnectionsMachines}'
					],
					[
						'Máquinas entre las tarjetas SIM, Bélgica',
						'{usersBelgiumSimsMachinesAmount} ÷ ({usersBelgiumSimsPersonalAmount} + {usersBelgiumSimsMachinesAmount}) millones = {usersBelgiumSimsMachines}'
					],
					[
						'Máquinas en los datos móviles, Bélgica',
						'{usersBelgiumDataMachinesAmount} ÷ ({usersBelgiumDataPersonalAmount} + {usersBelgiumDataMachinesAmount}) millones de GB = {usersBelgiumDataMachines}'
					],
					[
						'Máquinas en las solicitudes de páginas web',
						'{usersPageRequestsOtherBots} + {usersPageRequestsGooglebot} + {usersPageRequestsAiBots} = {usersMachinesPages}'
					],
					[
						'Personas en todas las solicitudes',
						'100 % − {usersAllRequestsMachines} = {usersAllRequestsPeople}'
					]
				]
			},
			{ h: 'El viaje de una señal', id: 'journey' },
			{
				table: [
					[
						'Líneas con fibra (FTTx), Taiwán',
						'{travelLinesFttxPart} ÷ {travelLinesFttxWhole} = {travelLinesFttx}'
					],
					[
						'Redes al final de un camino',
						'{travelNetworksAtTheEndPart} ÷ {travelNetworksAtTheEndWhole} = {travelNetworksAtTheEnd}'
					],
					['De la computadora al edificio del proveedor', '{travelWay}'],
					['{travelWay} ÷ {travelLightSpeed}', '{travelWayTime} millonésimas de segundo'],
					['De Taipéi a Los Ángeles', '{travelPacific}']
				]
			},
			{
				p: 'La velocidad es la de la luz en el vacío, así que el tiempo es el mínimo posible. La distancia entre las ciudades se mide sobre la superficie de un globo de 6371 km de radio.'
			},
			{ h: 'A través del océano' },
			{
				table: [
					['{oceanExample} ÷ {oceanRoundSpeed}', '{oceanTime}'],
					[
						'Límite superior del camino hasta California',
						'{oceanTrunk} + {oceanBranch} = unos {oceanLongestWay}'
					],
					[
						'{oceanWavelengths} longitudes de onda × {oceanWavelengthRate} gigabits por segundo',
						'{oceanPairCapacity} terabits por segundo'
					],
					['{oceanPairCapacity} terabits ÷ 8 bits por byte', '{oceanPairTerabytes} terabytes'],
					[
						'{oceanLengthElsewhere} millones de km ÷ {oceanEquator}',
						'más de {oceanTrips} vueltas a la Tierra'
					],
					['{oceanLength} ÷ {oceanEquator}', 'unas {oceanTripsReported} vueltas a la Tierra'],
					['{oceanRecord} ÷ {oceanEquator}', 'alrededor de un {oceanRecordOverEquator} más que una vuelta'],
					['{oceanRecord} − {oceanEquator}', '{oceanRecordMore}'],
					['{oceanMapLength} en nuestro mapa ÷ {oceanLength}', '{oceanMapShare}']
				]
			},
			{ h: 'Por el espacio' },
			{
				table: [
					['{remoteHighWay} ÷ {oceanVacuum}', '{remoteHighTime}'],
					['{remoteLowWay} ÷ {oceanVacuum}', '{remoteLowTime}'],
					['Datos para cada pasajero activo', '{remoteCapacity} Mbps ÷ número de pasajeros activos']
				]
			},
			{
				p: 'Cada trayecto tiene cuatro partes: subida al satélite, bajada a la estación terrestre, y lo mismo para la respuesta. Las posiciones son las de la imagen. Para estas distancias, la Tierra es una esfera de 6371 km de radio. Su forma real está ligeramente achatada. Eso cambia los resultados en poco más de una décima del uno por ciento.'
			},
			{ h: 'Satélites y luz' },
			{
				table: [
					['11.149 ÷ 16.963 satélites activos', '65,7 %'],
					['28 satélites en cada una de 22 órbitas', '616 satélites'],
					['n satélites sobre una ciudad', '8 × 6 gigabits por segundo × (1 − (7/8)ⁿ)'],
					['12.082 km ÷ {oceanGlassSpeed}', '59,0 ms'],
					['12.579 km ÷ {oceanVacuum}', '42,0 ms'],
					['17 ms ÷ 24 satélites', '0,7 ms cada uno'],
					['13,6 millones ÷ 1741 millones de suscripciones', '0,8 %']
				]
			},
			{
				p: 'Las posiciones de los satélites reales salen de SGP4, el modelo habitual para los datos orbitales públicos. Nuestro código es una adaptación de una biblioteca de Python. [sgp4](source:python-sgp4). La constelación didáctica y los satélites de la carrera vuelan en círculos alrededor de una esfera de 6371 km de radio.'
			}
		]
	}
];
