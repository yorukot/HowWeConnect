import type { InfoSection } from '../../types';

/** Notes panel in Spanish, part 2: who is using the Internet. */
export const info2: readonly InfoSection[] = [
	{
		id: 'users',
		title: '¿Quién usa internet?',
		blocks: [
			{
				p: 'En esta parte comparamos siete conjuntos de datos. Representamos cada total con 100 unidades, o con 1000 cuando la proporción que corresponde a las máquinas es muy pequeña. El significado de cada unidad cambia según la escena.'
			},
			{
				table: [
					['Una persona', '1 % de la población mundial'],
					['Un disco, “Mundo”', '1 % de las conexiones móviles del mundo'],
					['Un disco, “Bélgica, SIM”', '1 % de las tarjetas SIM de Bélgica'],
					['Un bloque, “Bélgica, datos”', '0,1 % de los datos móviles de Bélgica'],
					['Un disco, “Páginas web”', '1 % de las solicitudes de páginas HTML a Cloudflare'],
					['Un disco, “Todas las solicitudes”', '1 % de todas las solicitudes HTTP a Cloudflare'],
					['Un disco, “Rastreadores de IA”', '1 % de las solicitudes de los rastreadores de IA']
				]
			},
			{
				p: 'Al pasar de una escena a otra, las piezas vuelven a formar un solo bloque para indicar que cambia la unidad de medida. Una persona puede tener dos tarjetas SIM o ninguna. Una conexión puede transmitir muchos datos o ninguno. Una solicitud puede dar lugar a la descarga de unos pocos bytes o de una película entera.'
			},
			{ h: 'Estimaciones, modelos y mediciones' },
			{
				list: [
					'La UIT estima cuántas personas usan internet y Ericsson, cuántas conexiones móviles hay en el mundo. Ambas organizaciones combinan datos declarados y estimaciones para cubrir los vacíos.',
					'El regulador belga recopila de los operadores las cifras de tarjetas SIM y de tráfico móvil. Cloudflare cuenta las solicitudes y usa reglas y un modelo para determinar si proceden de personas o de máquinas.',
					'Las estimaciones del total de dispositivos conectados se basan en modelos y solo aparecen en estas notas.'
				]
			},
			{ h: 'Dos tipos de máquinas' },
			{
				p: 'En las redes móviles, las máquinas son dispositivos con conexión propia, como vehículos, medidores y cámaras. Ericsson no especifica cuáles incluye. En la web hablamos de bots, programas que solicitan páginas de forma automática. Cada organización aplica sus propios criterios. Un bot puede funcionar sin tarjeta SIM y un medidor de electricidad no lee las noticias. Las dos proporciones no se pueden sumar ni comparar directamente.'
			},
			{ h: 'Qué podemos saber del tráfico mundial' },
			{
				p: 'Los {annual} de la primera parte miden el volumen de datos. Saber cuántas personas, conexiones o solicitudes hay no basta para saber qué parte de ese volumen les corresponde. Los datos de Bélgica sí miden tráfico, pero solo el de las redes móviles de ese país.'
			},
			{
				p: 'Es probable que los {annual} ni siquiera incluyan el tráfico de muchos bots. La UIT mide los datos que pasan por la conexión del abonado. Según nuestra interpretación de esa definición, un bot que consulta un sitio web desde otro centro de datos puede quedar fuera del recuento. No encontramos cifras publicadas sobre la proporción del tráfico mundial que generan las máquinas.'
			},
			{ h: 'Personas', id: 'users-people' },
			{
				p: 'La UIT estima que {usersPeopleOnlineCount} de personas usan internet en {year}. Es el {usersPeopleOnlineOnline} de toda la población. Otros {usersPeopleOfflineCount} de personas no lo usan. [UIT, Facts and Figures 2026](source:itu-ff2026-internet-use), [datos de la UIT](source:itu-aggregates-nov-2026-people).'
			},
			{
				p: 'Estar conectado significa haber usado internet al menos una vez en los últimos tres meses, desde cualquier lugar y en cualquier dispositivo. No dice nada de con qué frecuencia, a qué velocidad ni a qué precio. [Manual de la UIT](source:itu-hh-manual-2020).'
			},
			{
				p: 'La cifra es una estimación, hecha antes de que termine el año. Solo el {usersSurveyed} de las 197 economías ha comunicado resultados de encuestas de 2023 o posteriores. Para las demás, la UIT calcula a partir de suscripciones, precios e ingresos. Las encuestas rara vez preguntan por los niños menores de cinco años.'
			},
			{
				p: 'Estar sin conexión no significa estar fuera de alcance. El {usersCovered} de las personas vive donde hay al menos señal 3G. Los ingresos marcan una gran diferencia:'
			},
			{
				table: [
					['Países de ingreso alto', '{usersOnlineHighIncome} con conexión'],
					['Países de ingreso mediano alto', '{usersOnlineUpperMiddleIncome} con conexión'],
					['Países de ingreso mediano bajo', '{usersOnlineLowerMiddleIncome} con conexión'],
					['Países de ingreso bajo', '{usersOnlineLowIncome} con conexión']
				]
			},
			{ h: 'Conexiones', id: 'users-connections' },
			{
				p: 'Para diciembre de 2026, Ericsson estima {usersMobileConnectionsPersonalCount} de suscripciones móviles y unos {usersMobileConnectionsMachinesCount} de conexiones móviles de máquinas. Si sumamos las dos cifras, las máquinas representan cerca del {usersMobileConnectionsMachines} del total. [Ericsson, suscripciones](source:ericsson-mobility-report-nov-2026-devices), [Ericsson, máquinas](source:ericsson-iot-outlook-nov-2026).'
			},
			{
				p: 'Una persona puede tener varias suscripciones, varias personas pueden compartir una y algunas suscripciones ya no se usan. También se cuentan las de tabletas y routers móviles.'
			},
			{
				p: 'Suponemos que las conexiones de máquinas se cuentan aparte de las suscripciones móviles. Al descontar los teléfonos inteligentes, las tabletas, las computadoras y los routers, quedan {usersOtherSubscriptionsCount} de suscripciones. Son insuficientes para incluir todas las conexiones de máquinas, pero no podemos descartar que algunas se cuenten en ambos grupos.'
			},
			{
				p: 'La proporción varía entre países. A partir de recuentos oficiales calculamos el {usersMachinesGermany} para Alemania a finales de 2025 y el {usersMachinesChina} para China en octubre de 2026. Solo China tiene más de la mitad de estas máquinas, así que la proporción en el resto del mundo es menor que el {usersMobileConnectionsMachines}. [Bundesnetzagentur](source:bnetza-annual-report-2025), [MIIT](source:miit-monthly-2026-10).'
			},
			{
				p: 'El gráfico excluye los dispositivos que solo usan wifi o Bluetooth. Para estimar el total de dispositivos conectados hay que recurrir a modelos. Para fines de 2026, uno calcula {usersThingsIotAnalyticsCount} y otro {usersThingsEricssonCount}. Algunos se conectan a redes locales sin acceder a internet. [IoT Analytics](source:iot-analytics-state-of-iot-2026), [Ericsson](source:ericsson-iot-outlook-nov-2026).'
			},
			{ h: 'Cuánto envían las máquinas' },
			{
				p: 'No encontramos un total mundial. Ericsson no desglosa el tráfico móvil de las máquinas en su tabla. Un informe de 2024 atribuye a los dispositivos conectados solo el 0,02 % de las descargas por redes móviles, sin especificar qué dispositivos incluye. [Sandvine](source:sandvine-gipr-2024-iot). El único conjunto de datos abiertos que encontramos con cifras tanto de tarjetas SIM como de tráfico es el que publica el regulador belga. Calculamos las proporciones a partir de sus cifras de 2024. [BIPT](source:bipt-market-2024).'
			},
			{
				table: [
					[
						'Tarjetas SIM en máquinas',
						'{usersBelgiumSimsMachinesAmount} millones, {usersBelgiumSimsMachines}'
					],
					[
						'Todas las demás tarjetas SIM',
						'{usersBelgiumSimsPersonalAmount} millones, {usersBelgiumSimsPersonal}'
					],
					[
						'Datos de las máquinas',
						'{usersBelgiumDataMachinesAmount} millones de GB, {usersBelgiumDataMachines}'
					],
					[
						'Datos de todas las demás',
						'{usersBelgiumDataPersonalAmount} millones de GB, {usersBelgiumDataPersonal}'
					],
					['Una máquina, al mes', 'unos {usersDataPerMachine}'],
					['Una de las demás tarjetas, al mes', 'unos {usersDataPerOtherCard}']
				]
			},
			{
				p: 'Con 100 discos, el tráfico de las máquinas ocuparía menos de un tercio de un solo disco. Por eso dividimos cada disco en diez bloques. De los 1000 bloques, tres representan ese tráfico.'
			},
			{
				p: 'Aquí, una máquina es un equipo que intercambia datos con poca o ninguna intervención de personas. Es un solo país, y solo sus redes móviles. No se incluyen las cámaras ni los televisores conectados por wifi en casa. Un año después, el regulador rebajó un 7 % un recuento más amplio de cosas conectadas de 2024. Con la misma corrección, las máquinas tendrían el {usersBelgiumRevised} de las tarjetas. [BIPT, 2026](source:bipt-market-2025).'
			},
			{ h: 'Páginas web', id: 'users-pages' },
			{
				p: 'La red de Cloudflare actúa como intermediaria entre los sitios web y sus visitantes. La empresa clasifica las solicitudes según procedan de personas o de bots. Estas son las proporciones que publicó para las solicitudes de páginas HTML del 1 de enero al 2 de diciembre de 2025. [Cloudflare, 2025](source:cloudflare-radar-2025-year-in-review-bots).'
			},
			{
				table: [
					['Personas', '{usersPageRequestsPeople}'],
					['Otros bots', '{usersPageRequestsOtherBots}'],
					['Googlebot', '{usersPageRequestsGooglebot}'],
					['Bots de IA', '{usersPageRequestsAiBots}']
				]
			},
			{
				p: 'Los porcentajes publicados suman un 100,1 % por el redondeo. Las etiquetas conservan esos valores. Para repartir los discos, dividimos cada porcentaje entre 100,1.'
			},
			{
				p: 'Cloudflare da a cada solicitud una puntuación de 1 a 99. Por debajo de 30 cuenta como máquina. La puntuación sale de unas reglas y de un modelo que sigue aprendiendo. Un bot que no se detecta cuenta como persona. Cloudflare no da aquí ninguna tasa de error. [Documentación de Cloudflare](source:cloudflare-bot-score-docs).'
			},
			{
				list: [
					'“Otros bots” son máquinas que no son Googlebot ni están en la lista de bots de IA de Cloudflare. Cloudflare no dice qué hacen. Eso no significa que hagan daño.',
					'Googlebot recoge páginas para el buscador de Google y también para la IA, así que Cloudflare lo muestra aparte.',
					'Los bots de IA se reconocen por el nombre que dan. Los que no dan ninguno no están en este grupo.'
				]
			},
			{ h: 'Qué miden el 57 % y el 30 %' },
			{
				p: 'Las cifras proceden de dos informes que Cloudflare publicó en 2025. Difieren en el tipo de solicitudes que abarcan. No son dos cálculos sobre los mismos datos.'
			},
			{
				p: 'Para mostrar una página, el navegador suele solicitar primero el HTML y luego las imágenes, las fuentes y los programas. Cada recurso requiere una solicitud aparte. Muchos bots solo piden el HTML. Al sumar las tres categorías de bots publicadas por Cloudflare, obtenemos el {usersMachinesPages} de las solicitudes de páginas HTML, unas 57 de cada 100. Otro informe, que abarca todas las solicitudes HTTP, sitúa la proporción en torno al {usersAllRequestsMachines}. [Cloudflare, julio de 2025](source:cloudflare-who-is-crawling-2025).'
			},
			{
				p: 'El artículo de julio no indica el periodo de observación. Por tanto, no sabemos qué parte de la diferencia se debe al tipo de solicitudes. Atribuimos a personas el {usersAllRequestsPeople} restante.'
			},
			{
				p: 'Ambos informes cuentan solicitudes. Sus porcentajes no indican la proporción de visitantes ni el volumen de datos. Cloudflare solo observa los sitios de sus clientes, por lo que estos resultados no se pueden extrapolar a toda la web.'
			},
			{
				p: 'Wikipedia y sus proyectos hermanos publican datos abiertos sobre la misma cuestión. De julio a noviembre de 2026, el {usersWikimediaPeople} de sus páginas vistas no se reconoció como automatizado. Son otros sitios, otro año y otro método, así que es un segundo ejemplo y no una confirmación. [Wikimedia](source:wikimedia-pageviews-api).'
			},
			{ h: 'Rastreadores de IA', id: 'users-crawlers' },
			{
				p: 'Aquí los 100 discos son solo las solicitudes de los rastreadores de IA en la red de Cloudflare, en los doce meses hasta julio de 2025. [Cloudflare, agosto de 2025](source:cloudflare-crawl-to-click-2025).'
			},
			{
				table: [
					['Para entrenar modelos', '{usersCrawlerPurposeTraining}'],
					['Para búsqueda', '{usersCrawlerPurposeSearch}'],
					['Acciones de usuarios', '{usersCrawlerPurposeUserAction}']
				]
			},
			{
				p: 'En el último grupo, una persona hace una pregunta a un asistente y el asistente busca una página para responderla. Es una máquina que actúa en nombre de una persona en ese momento.'
			},
			{
				list: [
					'Cloudflare infirió la finalidad de cada rastreador a partir de las declaraciones de sus operadores y de fuentes del sector. No comprobó el uso posterior de las páginas recopiladas.',
					'Se excluyen los rastreadores que no se identifican, así como Googlebot y Bingbot, aunque estos dos también recopilan datos para la IA.',
					'Con esos dos incluidos, Cloudflare da el {usersTraining2026} para entrenamiento en junio de 2026. Al cambiar el grupo de referencia, las cifras no permiten determinar si hubo un descenso. [Cloudflare, 2026](source:cloudflare-content-independence-2026).',
					'En mayo de 2026, Fastly atribuyó el {usersUserActionFastly} de las solicitudes de bots de IA a la categoría «AI fetchers». Su clasificación difiere de la de Cloudflare. [Fastly](source:fastly-ai-traffic-2026-06).'
				]
			}
		]
	}
];
