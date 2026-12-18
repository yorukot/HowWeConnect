import type { InfoSection } from '../../types';

/** Notes panel in Spanish, part 2: who is using the Internet. */
export const info2: readonly InfoSection[] = [
	{
		id: 'users',
		title: '¿Quién la usa?',
		blocks: [
			{
				p: 'Esta parte muestra siete totales, uno tras otro. Cada uno se divide en 100 unidades, o en 1000 cuando la parte de las máquinas es muy pequeña. Una unidad representa:'
			},
			{
				table: [
					['Una persona', '1 % de las personas del mundo'],
					['Un disco, “Mundo”', '1 % de las conexiones móviles del mundo'],
					['Un disco, “Bélgica, SIM”', '1 % de las tarjetas SIM de Bélgica'],
					['Un bloque, “Bélgica, datos”', '0,1 % de los datos móviles de Bélgica'],
					['Un disco, “Páginas web”', '1 % de las páginas solicitadas a Cloudflare'],
					['Un disco, “Todos los archivos”', '1 % de todas las solicitudes a Cloudflare'],
					['Un disco, “Rastreadores de IA”', '1 % de las solicitudes de los rastreadores de IA']
				]
			},
			{
				p: 'Entre dos totales, las unidades se cierran en una placa lisa, porque los totales no tienen nada que ver entre sí. Una persona puede tener dos tarjetas SIM o ninguna. Una conexión puede enviar mucho o nada. Una solicitud puede traer unos pocos bytes o una película.'
			},
			{ h: 'Estimaciones, modelos y mediciones' },
			{
				list: [
					'Estimaciones: las personas conectadas (UIT) y las conexiones móviles del mundo (Ericsson). Combinan cifras comunicadas con cálculos para lo que nadie comunica.',
					'Mediciones: las tarjetas SIM y los datos móviles de Bélgica, que el regulador recoge de los operadores, y las solicitudes que cuenta Cloudflare. Si una solicitud viene de una persona o de una máquina no se observa. Lo deciden unas reglas y un modelo.',
					'Modelos: el número de todas las cosas conectadas. Solo lo mencionamos en estas notas.'
				]
			},
			{ h: 'Dos tipos de máquinas' },
			{
				p: 'Las máquinas de las redes móviles son cosas con conexión propia, como vehículos, contadores y cámaras. Ericsson no detalla cuáles cuenta. Las máquinas de la web son bots: programas que solicitan páginas a los sitios web. Cada organización los cuenta a su manera. Un bot no necesita tarjeta SIM, y un contador de electricidad no lee las noticias. Las dos proporciones no se pueden sumar ni comparar.'
			},
			{ h: 'Por qué nada de esto vale para todo el tráfico de internet' },
			{
				p: 'Los {annual} de la primera parte son datos. Las proporciones de personas, conexiones y solicitudes no son proporciones de datos. La proporción de datos de Bélgica sí lo es, pero solo para las redes móviles de un país.'
			},
			{
				p: 'Probablemente muchos bots ni siquiera están en los {annual}. La UIT cuenta los datos en la conexión del suscriptor. Un bot en un centro de datos que lee un sitio web en otro centro de datos no pasa por ninguna. Esta es nuestra conclusión a partir de la definición. No encontramos ninguna cifra publicada de qué parte de los datos del mundo mueven las máquinas.'
			},
			{ h: 'Personas', id: 'users-people' },
			{
				p: 'La UIT estima que {usersPeopleOnlineCount} de personas usan internet en {year}. Es el {usersPeopleOnlineOnline} de toda la población. Unos {usersPeopleOfflineCount} no la usan. [UIT, Facts and Figures 2026](source:itu-ff2026-internet-use), [datos de la UIT](source:itu-aggregates-nov-2026-people).'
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
				p: 'Para diciembre de 2026, Ericsson estima {usersMobileConnectionsPersonalCount} de suscripciones móviles y unos {usersMobileConnectionsMachinesCount} de conexiones móviles de máquinas. Sumamos ambas. Las máquinas tienen entonces alrededor del {usersMobileConnectionsMachines}. [Ericsson, suscripciones](source:ericsson-mobility-report-nov-2026-devices), [Ericsson, máquinas](source:ericsson-iot-outlook-nov-2026).'
			},
			{
				p: 'Las suscripciones no son personas. Muchas personas tienen dos, algunas comparten una y otras ya no se usan. Se incluyen tabletas y routers móviles.'
			},
			{
				p: 'Ericsson no dice si las máquinas ya forman parte de las suscripciones. Su propia tabla muestra que no pueden formar parte. Sin teléfonos inteligentes, tabletas, computadoras y routers, solo quedan {usersOtherSubscriptionsCount} de suscripciones.'
			},
			{
				p: 'La proporción varía entre países. A partir de recuentos oficiales calculamos el {usersMachinesGermany} para Alemania a finales de 2025 y el {usersMachinesChina} para China en octubre de 2026. Solo China tiene más de la mitad de estas máquinas, así que la proporción en el resto del mundo es menor que el {usersMobileConnectionsMachines}. [Bundesnetzagentur](source:bnetza-annual-report-2025), [MIIT](source:miit-monthly-2026-10).'
			},
			{
				p: 'Las cosas que solo usan wifi o Bluetooth no aparecen en esta imagen. Para todas las cosas conectadas juntas solo hay modelos. Dan {usersThingsIotAnalyticsCount} o {usersThingsEricssonCount} para finales de 2026, y no todas esas cosas están en internet. [IoT Analytics](source:iot-analytics-state-of-iot-2026), [Ericsson](source:ericsson-iot-outlook-nov-2026).'
			},
			{ h: 'Cuánto envían las máquinas' },
			{
				p: 'Nadie lo comunica para el mundo. La tabla de datos móviles de Ericsson no tiene una fila para las máquinas. Es una cifra que falta, no un cero. Un informe de 2024 atribuye a las cosas conectadas solo el 0,02 % de las descargas por redes móviles, pero no dice qué cosas cuenta. [Sandvine](source:sandvine-gipr-2024-iot). El único recuento abierto de tarjetas y sus datos que encontramos es de Bélgica, donde el regulador publica las tarjetas y también sus datos. Las cifras son de 2024; las proporciones, cálculo nuestro. [BIPT](source:bipt-market-2024).'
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
				p: 'La proporción de los datos es menos de un tercio de un disco de cada 100. Por eso aquí cada disco se divide en diez bloques. Tres de los 1000 bloques representan las máquinas.'
			},
			{
				p: 'Aquí, una máquina es un equipo que intercambia datos con poca o ninguna intervención de personas. Es un solo país, y solo sus redes móviles. No se incluyen las cámaras ni los televisores conectados por wifi en casa. Un año después, el regulador rebajó un 7 % un recuento más amplio de cosas conectadas de 2024. Con la misma corrección, las máquinas tendrían el {usersBelgiumRevised} de las tarjetas. [BIPT, 2026](source:bipt-market-2025).'
			},
			{ h: 'Páginas web', id: 'users-pages' },
			{
				p: 'Cloudflare gestiona una gran red que se sitúa entre los sitios web y sus visitantes. Cuenta las solicitudes y las clasifica en personas y máquinas. Estas son sus proporciones de todas las solicitudes de páginas web del 1 de enero al 2 de diciembre de 2025. [Cloudflare, 2025](source:cloudflare-radar-2025-year-in-review-bots).'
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
				p: 'Las proporciones impresas suman 100,1 % porque cada una está redondeada. Las etiquetas las mantienen tal como se imprimieron. Para los discos dividimos entre 100,1.'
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
			{ h: 'Por qué el 57 % y el 30 % son ambos correctos' },
			{
				p: 'Las dos proporciones proceden de la misma empresa, el mismo año y la misma forma de distinguir máquinas de personas. Solo cambia lo que se cuenta.'
			},
			{
				p: 'Para mostrar una página, un navegador pide la página y luego sus imágenes, sus fuentes y sus programas. Cada una de estas es una solicitud propia. Los bots suelen pedir solo la página. Contando páginas, las máquinas hacen el {usersMachinesPages} de las solicitudes, o 57 de cada 100. Contando todas las solicitudes, hacen alrededor del {usersAllRequestsMachines}. [Cloudflare, julio de 2025](source:cloudflare-who-is-crawling-2025).'
			},
			{
				p: 'La segunda cifra es menos exacta. Cloudflare escribe “alrededor del 30 %” y no da ningún periodo. El {usersAllRequestsPeople} que corresponde a las personas es lo que queda.'
			},
			{
				p: 'Ninguna de las dos cifras es una proporción de visitantes ni de datos. Ninguna vale para toda la web, porque Cloudflare solo ve los sitios web de sus clientes. Otras empresas ven otros sitios y publican otras proporciones, y la mayoría no dice exactamente qué cuenta.'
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
					['Porque alguien preguntó', '{usersCrawlerPurposeUserAction}']
				]
			},
			{
				p: 'En el último grupo, una persona hace una pregunta a un asistente y el asistente busca una página para responderla. Es una máquina que actúa en nombre de una persona en ese momento.'
			},
			{
				list: [
					'La finalidad es la que declara el propietario del rastreador. Lo que ocurre después con las páginas no se mide.',
					'Faltan los rastreadores que no dan su nombre. Googlebot y Bingbot también quedan fuera, aunque también recogen para la IA.',
					'Con esos dos incluidos, Cloudflare da el {usersTraining2026} para entrenamiento en junio de 2026. El total es otro, así que no se trata de un descenso. [Cloudflare, 2026](source:cloudflare-content-independence-2026).',
					'El último grupo varía entre redes. Fastly, un competidor, da el {usersUserActionFastly} para mayo de 2026. [Fastly](source:fastly-ai-traffic-2026-06).'
				]
			}
		]
	}
];
