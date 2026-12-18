import type { InfoSection } from '../../types';

/** Notes panel in Spanish, part 6: Internet from space. */
export const info6: readonly InfoSection[] = [
	{
		id: 'space',
		title: 'Internet desde el espacio',
		blocks: [
			{
				p: 'Esta parte pregunta qué hacen los satélites por internet, y qué no hacen. Muestra satélites reales, movimiento calculado y modelos didácticos, a veces en una misma imagen. Por eso estas notas distinguen siete tipos de afirmación:'
			},
			{
				table: [
					['Observado', 'la lista de satélites activos, las solicitudes que contó una red'],
					['Especificación publicada', 'el tamaño de un satélite, la altura en una licencia'],
					['Afirmación de un operador', 'la velocidad de un enlace láser, el número de clientes, los planes'],
					['Derivado por nosotros', 'proporciones, sumas, grupos de satélites'],
					['Cálculo físico', 'órbitas, zonas que ven un satélite, tiempos de viaje de la luz'],
					[
						'Modelo didáctico',
						'la constelación que se va construyendo, la ciudad abarrotada, el interior del terminal láser'
					],
					[
						'Ruta ilustrativa',
						'los enlaces entre satélites, los dos caminos a través del Pacífico, el último mensaje'
					]
				]
			},
			{
				p: 'Se nombran empresas porque esta parte pregunta quién opera los satélites. No es una recomendación, y ningún modelo lleva nombre. Vistos de lejos, los satélites se dibujan como puntos o mucho más grandes de lo que son.'
			},
			{ h: 'Cada punto', id: 'space-dots' },
			{
				p: 'Los puntos son los satélites activos de un catálogo público, tal como estaba el 16 de diciembre de 2026. [CelesTrak](source:celestrak-gp-active-2026-12-16). Los datos proceden de la red de seguimiento de Estados Unidos. Simulamos la posición de cada satélite a las 16:00 UTC de ese día y durante las horas anteriores y posteriores. En el recorrido se mueven 60 veces más rápido que en la realidad.'
			},
			{
				table: [
					['Satélites activos con datos orbitales públicos', '16.963'],
					['De ellos, dibujados', '16.962'],
					['Activos, pero sin datos orbitales públicos', '728']
				]
			},
			{
				p: 'El satélite que excluimos estaba a unos 200 km de altura y en descenso el 15 de diciembre. No pudimos calcular su órbita para el instante representado. De los 728 objetos sin posición, 670 figuran sin parámetros orbitales disponibles (NEA), 34 no orbitan la Tierra y los otros 24 se omitieron por otros motivos. El catálogo incluye dos etapas de cohete que llevan equipos en funcionamiento. No se muestran desechos espaciales. Hay 16 puntos que coinciden exactamente con otros, por ejemplo, naves acopladas a una estación espacial.'
			},
			{
				p: '“Activo” no significa “en servicio”. En este catálogo, un satélite de reserva también está activo, y no se exige ni energía ni comunicación. [CelesTrak](source:celestrak-satcat-status). La ESA contó unos 15.700 satélites en funcionamiento en noviembre de 2026. [ESA](source:esa-environment-statistics-2026-11).'
			},
			{
				p: 'Los datos orbitales públicos tienen una precisión de alrededor de un kilómetro cuando se generan, y a partir de entonces empeoran. [Estudio, 2006](source:vallado-2006). Nuestra forma abreviada del cálculo añade como mucho 5,4 km en seis horas.'
			},
			{
				p: 'En la exploración libre puedes seguir un satélite y acercarte a él. Entonces un modelo genérico ocupa el lugar del punto, solo para dos tipos: para las redes de acceso a internet en órbita baja, el descrito en “Un satélite de comunicaciones”, y para los satélites de comunicaciones en la órbita geoestacionaria, uno que inventamos. Su tamaño es el del modelo, no el del satélite. Nuestros datos no dicen qué aspecto tiene un satélite ni hacia dónde apunta. Todos los demás siguen siendo puntos, también las estaciones espaciales.'
			},
			{ h: 'Para qué sirven', id: 'space-purposes' },
			{
				p: 'Los datos orbitales no dicen para qué sirve un satélite. Aquí eso lo decide un segundo catálogo, que mantiene un astrónomo, Jonathan McDowell. [GCAT](source:gcat-2026-12-15). Clasificamos los 16.963 satélites según sus categorías:'
			},
			{
				table: [
					['Navegación', '276'],
					['Meteorología', '233'],
					['Observación de la Tierra', '1144'],
					['Ciencia', '170'],
					['Comunicaciones', '14.274'],
					['De ellos, para acceso a internet', '12.891']
				]
			},
			{
				p: 'Los grupos se solapan: 119 satélites tienen dos finalidades. La navegación es más que el GPS, y la observación de la Tierra incluye satélites que toman imágenes con fines militares. El último grupo es nuestro. Reunimos las redes construidas para el acceso a internet. [Lista](source:wikipedia-satellite-internet-constellation). Sus pocos satélites en órbitas altas son una selección.'
			},
			{
				p: 'Una red, Starlink, tiene 11.149 de los 16.963. Es el 65,7 %, unos dos de cada tres, según nuestro cálculo. La proporción depende de lo que se cuente. Es el 31 % de todos los objetos rastreados, con los desechos, y el 69 % de los satélites activos en órbitas bajas. Es una proporción de satélites, no de usuarios ni de datos.'
			},
			{ h: 'A qué altura vuelan', id: 'space-heights' },
			{
				table: [
					['Un avión comercial', 'unos 11 km'],
					['La Estación Espacial Internacional', 'unos 420 km, dibujada a 400 km'],
					['Starlink', 'unos 470 km, dibujado a 480 km'],
					['OneWeb', 'unos 1200 km'],
					['GPS', 'unos 20.200 km'],
					['Satélites geoestacionarios', '{remoteHighAltitude}'],
					['La Luna', '{moon} desde el centro de la Tierra']
				]
			},
			{
				p: 'Todas las demás alturas son sobre el suelo. Derivamos las de la estación, Starlink y OneWeb a partir de los datos orbitales del 16 de diciembre de 2026. La estación suele volar entre 370 y 460 km. [NASA](source:nasa-iss-reference). Las demás están publicadas. [GPS](source:gps-gov-space-segment), [ESA](source:esa-types-of-orbits), [Luna](source:nssdca-moon-fact-sheet).'
			},
			{
				p: 'Muchos textos siguen dando 550 km para Starlink. Era la altura de su licencia de 2021. [FCC, 2021](source:fcc-21-48). En enero de 2026, el operador anunció que bajaría estos satélites. [Space.com](source:space-com-starlink-lowering). Una nueva licencia da 480 km. [FCC, 2026](source:fcc-26-36). Según nuestro recuento, 9106 de los 11.149 satélites volaban entre 460 y 486 km por encima del radio del ecuador el 16 de diciembre de 2026.'
			},
			{ h: 'Tres tipos de órbita', id: 'space-orbits' },
			{
				p: 'Para cada altura, dividimos la superficie desde la que se ve un satélite al menos 25° sobre el horizonte entre toda la superficie terrestre. El servicio disponible depende también de la red.'
			},
			{
				p: 'En una órbita circular, solo la altura decide cuánto dura una vuelta a la Tierra. Un satélite más alto tiene un camino más largo, y además vuela más despacio, porque allí la atracción de la Tierra es más débil. Calculamos:'
			},
			{
				table: [
					['Starlink', '94 minutos, a 7,6 km por segundo'],
					['GPS', '11 horas 58 minutos, a 3,9 km por segundo'],
					['Satélites geoestacionarios', '23 horas 56 minutos, a 3,1 km por segundo']
				]
			},
			{
				p: 'Así que un satélite geoestacionario no está en reposo. Solo parece quieto, porque tarda en dar una vuelta lo mismo que la Tierra en girar una vez. También debe volar sobre el ecuador, en una órbita circular, en el sentido en que gira la Tierra. Si falta una de estas condiciones, el satélite solo es geosíncrono y recorre el cielo cada día. [Definiciones](source:cfr-47-2-1).'
			},
			{
				p: 'Cuando en la escena parece detenerse, los satélites no hacen nada nuevo. La vista empieza a girar con la Tierra. Aquí el tiempo pasa 900 veces más rápido. Las órbitas son círculos alrededor de una esfera perfecta. Por convención, las órbitas bajas terminan a {remoteLowLimit} y las medias por debajo de la altura geoestacionaria. [ESA](source:esa-types-of-orbits).'
			},
			{ h: 'Por qué uno no basta', id: 'space-cover' },
			{
				p: 'Estos satélites son un modelo didáctico y no una red real. Elegimos una altura de {remoteLowAltitude} y órbitas inclinadas 53°, como en una licencia [FCC, 2026](source:fcc-26-36), y una separación uniforme. El número de satélites se deduce de ello.'
			},
			{
				p: 'Un satélite cuenta como visible cuando está al menos 25° sobre el horizonte. Una licencia usa este límite. [FCC, 2021](source:fcc-21-48). Es una línea de visión y todavía no un servicio. Un servicio también necesita frecuencias libres, un camino hasta la red terrestre, un permiso en el país y una suscripción.'
			},
			{
				table: [
					['1 satélite', '0,4 % de la superficie de la Tierra'],
					['28 en una órbita', '11 %'],
					['196 en 7 órbitas', '53 %'],
					['616 en 22 órbitas', '87 %']
				]
			},
			{
				p: 'Son promedios en el tiempo, según nuestro cálculo. La zona que ve un satélite es un círculo de unos 840 km de radio. Un lugar mantiene el satélite a la vista unos cuatro minutos como máximo.'
			},
			{
				p: 'Con 616 satélites, todo lugar entre 58° sur y 58° norte tiene siempre uno a la vista. Más allá hay huecos o nada en absoluto. Oslo, Estocolmo, Helsinki, Reikiavik y Anchorage quedan fuera, así que ni siquiera el cinturón cerrado llega a todos. Más satélites en las mismas órbitas apenas cambian esto. Las redes reales añaden órbitas que pasan cerca de los polos. 616 no es el número más pequeño que podría lograrlo, y no dice cuántos necesita una red real.'
			},
			{
				p: 'El lugar de la imagen tiene la posición de Delhi. No decimos nada sobre un servicio allí. El tiempo pasa 50 veces más rápido.'
			},
			{ h: 'Estar a la vista no basta', id: 'space-demand' },
			{
				p: 'Las personas que ven los mismos satélites también los comparten. Esta escena también es un modelo didáctico. Usa cuatro cifras y no describe ninguna red:'
			},
			{
				table: [
					['Un satélite, para este lugar', '6 gigabits por segundo'],
					['Satélites que pueden usar allí las mismas frecuencias', 'como máximo 8'],
					['Lo que querría tener un usuario activo', '100 megabits por segundo'],
					['Una marca en el suelo', '20 usuarios activos']
				]
			},
			{
				p: 'La primera cifra es una hipótesis de un estudio sobre un haz de un satélite Starlink que aún no se ha sometido a revisión por pares. [Meinrath y otros, 2025](source:meinrath-2025). La segunda se basa en un ejemplo de la FCC de Estados Unidos. Con las reglas revisadas, Starlink podría usar hasta ocho satélites a la vez, en lugar de uno, para cubrir la misma zona con las mismas frecuencias. [FCC, 2026](source:fcc-26-26). La tercera corresponde al criterio de la FCC para la banda ancha residencial. [FCC, 2024](source:fcc-24-27). La cuarta es una elección nuestra.'
			},
			{
				p: 'Dos satélites solo pueden usar las mismas frecuencias para un lugar si están en direcciones claramente distintas. En el modelo, el azar decide dónde están. Así que cada uno añade un poco menos que el anterior. Con 6000 usuarios activos:'
			},
			{
				table: [
					['1 satélite', '6,0 gigabits por segundo, 1,0 megabits por usuario'],
					['2 satélites', '11,3 gigabits por segundo, 1,9 megabits por usuario'],
					['4 satélites', '19,9 gigabits por segundo, 3,3 megabits por usuario'],
					['8 satélites', '31,5 gigabits por segundo, 5,3 megabits por usuario']
				]
			},
			{
				p: 'Ocho veces más satélites dan unas cinco veces más. Las redes reales planifican sus frecuencias y lo hacen mejor que el azar. Pero las estaciones terrestres, el tiempo atmosférico, la energía y los clientes de otros lugares las frenan. El modelo deja todo esto fuera. Sus marcas están inventadas para la imagen; no son datos sobre la ciudad.'
			},
			{
				p: 'El patrón gris es el suelo urbanizado alrededor de Delhi. Dónde están las localidades y cuántos habitantes tienen procede de [GeoNames](source:geonames-cities500). Cuánto suelo ocupan es cálculo nuestro, con 5000 personas por kilómetro cuadrado. Así, las localidades están en los lugares correctos, pero sus contornos no son exactos. Faltan los pueblos.'
			},
			{ h: 'Quién los opera', id: 'space-owners' },
			{
				p: 'Cinco redes de acceso a internet se iluminan una tras otra. Para cada una, la primera cifra cuenta los satélites activos en el catálogo del 16 de diciembre de 2026. [CelesTrak](source:celestrak-copy-2026-12-16). La segunda cuenta los que habían alcanzado su altura de trabajo el 14 de diciembre, según el recuento de Jonathan McDowell.'
			},
			{
				table: [
					['Starlink (SpaceX, Estados Unidos)', '11.149 activos, 9284 a su altura'],
					['OneWeb (Eutelsat, Francia)', '683 activos, 637 a su altura'],
					['Amazon Leo (Amazon, Estados Unidos)', '427 activos, 384 a su altura'],
					['Qianfan (Shanghai Spacecom, China)', '274 activos, 197 a su altura'],
					['Guowang (China SatNet, China)', '258 activos, 229 a su altura']
				]
			},
			{
				p: 'Ninguna de las dos cifras dice cuántos satélites dan servicio a clientes. No encontramos ningún operador que lo publique. De Qianfan, 22 satélites habían fallado y estaban descendiendo, pero el primer catálogo aún los listaba como activos. McDowell: [Starlink](source:mcdowell-starlink-2026-12-14), [OneWeb](source:mcdowell-oneweb-2026-12-14), [Amazon Leo](source:mcdowell-leo-2026-12-14), [Qianfan](source:mcdowell-qianfan-2026-12-14), [Guowang](source:mcdowell-guowang-2026-12-14).'
			},
			{ h: 'Servicio, láseres y planes', id: 'space-service' },
			{
				p: 'Estar en órbita y estar en servicio son dos cosas distintas. Esto es lo que encontramos hasta el 17 de diciembre de 2026:'
			},
			{
				list: [
					'Starlink vende acceso a hogares, empresas, barcos y aviones. [SpaceX](source:spacex-10q-2026q3).',
					'OneWeb da servicio a gobiernos, empresas, barcos y aviones. [Eutelsat](source:eutelsat-renewal-2026-12-07).',
					'Amazon Leo fue probado por clientes seleccionados en septiembre. [Amazon](source:amazon-leo-uzbekistan-2026-09-22). En diciembre preparaba su primer servicio. [Amazon](source:amazon-leo-blue-origin-2026-12-03).',
					'Para Qianfan y Guowang no encontramos pruebas de un servicio. El operador de Qianfan había previsto uno en Brasil para 2026. [Xinhua, 2024](source:xinhua-telebras-2024-11-21). Guowang no había mostrado intención de vender a consumidores. [Ars Technica, 2025](source:ars-guowang-2025-08-20).'
				]
			},
			{
				p: 'Los enlaces láser en uso solo están confirmados para Starlink. La primera generación de OneWeb no tiene ninguno. [Artículo, 2020](source:oneweb-bmw-2020). Amazon los probó en dos prototipos en 2023 y los anunció para todos sus satélites. [Amazon](source:amazon-oisl-2023-12-14). No encontramos pruebas de que ya lleven datos de clientes. Para las dos redes chinas no encontramos ninguna declaración.'
			},
			{
				p: 'En la mayoría de las redes, los planes son mucho mayores que lo que hay en órbita. Estas cifras son permisos, solicitudes y anuncios, no satélites:'
			},
			{
				table: [
					['Starlink', 'hasta 15.000 de la segunda generación'],
					['OneWeb', '669, para sustituir a los antiguos'],
					['Amazon Leo', '3232, y unos 4500 más'],
					['Qianfan', '1296 al principio, más de 15.000 al final'],
					['Guowang', '12.992']
				]
			},
			{
				p: 'Fuentes en el mismo orden: [FCC](source:fcc-26-36), [Eutelsat](source:eutelsat-renewal-2026-12-07), [Ars Technica](source:ars-fcc-waiver-2026-06-08) y [CNBC](source:cnbc-leo-4500-2026-02-10), [SpaceNews](source:spacenews-qianfan-2024-08-06) y [Xinhua](source:xinhua-telebras-2024-11-21), [SpaceNews](source:spacenews-guowang-2021).'
			},
			{ h: 'Servicio en Taiwán', id: 'space-taiwan' },
			{
				p: 'Que haya satélites sobre Taiwán no significa que haya servicio en Taiwán. OneWeb se ofrece a empresas y al Gobierno a través de Chunghwa Telecom. [Acuerdo, 2023](source:cht-oneweb-2023-11-22), [permiso, junio de 2025](source:tvbs-oneweb-licence-2025-06), [informe anual, 2025](source:cht-annual-report-2025-satellite). El 17 de diciembre de 2026, el mapa de Starlink mostraba Taiwán como “Coming soon” (próximamente), sin fecha. [Starlink](source:starlink-map-2026-12-17). Para las otras tres redes no encontramos ninguna declaración.'
			},
			{ h: 'Un satélite de comunicaciones', id: 'space-spacecraft' },
			{
				p: 'El modelo tiene el tamaño publicado de una generación, Starlink V2 Mini. El cuerpo mide 2,7 por 4,1 m, y cada una de las dos alas, 12,8 por 4,1 m. [SpaceX, 2022](source:spacex-fcc-2022-10). De punta a punta mide unos 35 m, según medimos en una foto tomada en órbita. [Gizmodo](source:heo-v2mini-2023). Tomamos la disposición de las piezas de dibujos públicos del operador. [Starlink](source:starlink-technology). Otros satélites tienen otro aspecto.'
			},
			{
				p: 'Los enlaces entre satélites no son nuevos. Iridium usa radio para ellos. [eoPortal](source:eoportal-iridium-next). Dos satélites europeos de retransmisión usan láseres. [ESA](source:esa-edrs). Con estos enlaces, los datos pueden seguir viajando por el espacio y bajar en otro lugar. Al final, aun así, bajan a una estación terrestre.'
			},
			{ h: 'Láseres entre satélites', id: 'space-lasers' },
			{
				p: 'SpaceX indica tres láseres para un satélite de esta generación, con hasta 200 gigabits por segundo cada uno. [Starlink](source:starlink-technology). Es la velocidad máxima de un enlace. No encontramos ninguna medición de terceros, y no es la velocidad de un usuario. Una revista da unos 100 para los enlaces en uso, sin fuente. [IEEE Spectrum, 2025](source:ieee-spectrum-2025). Las tres velocidades no deben sumarse, porque los datos que pasan por un satélite usan dos enlaces a la vez. No todos los satélites tienen láseres.'
			},
			{
				p: 'La luz es infrarroja, y en el vacío casi nada la dispersa. Así que nadie podría ver el haz de lado. Nuestra línea es un símbolo. Tras 1000 km, un haz así mide solo unos 20 m de ancho, si sale por una abertura de 8 cm con una longitud de onda de 1550 nm. Medimos la abertura en fotos y supusimos la longitud de onda. Los telescopios deben apuntar con mucha precisión.'
			},
			{
				p: 'El interior del terminal láser es un modelo didáctico. SpaceX no publica el suyo. El nuestro sigue un terminal de la NASA [NASA, 2021](source:nasa-mascot-2021) y un libro de texto. [Carrasco-Casado y Mata-Calvo, 2020](source:carrasco-casado-2020).'
			},
			{
				p: 'Quién está enlazado con quién también es ejemplo nuestro, porque los operadores no lo publican. En la imagen, cada satélite tiene tres enlaces: adelante, atrás y hacia una órbita vecina. Los satélites son los del modelo didáctico. Que los datos viajen realmente de satélite en satélite se ha medido de forma indirecta, por el tiempo que tardan. [Estudio, 2024](source:mohan-2024), [estudio, 2025](source:asad-ullah-2025).'
			},
			{ h: 'Dos caminos a través del Pacífico', id: 'space-paths' },
			{
				p: 'Ambos caminos conectan Taipéi y Los Ángeles, y ambos son ilustrativos. El azul es el cable de la cuarta parte. Su longitud bajo el mar es nuestro ejemplo, {oceanExample}. Añadimos 82 km de fibra en tierra.'
			},
			{
				p: 'El naranja va por satélites de un patrón autorizado: 1584 satélites a 550 km, en 72 órbitas. [FCC, 2021](source:fcc-21-48). Lo usamos porque es completo y público, aunque hoy los satélites reales vuelan más bajo. Eso cambia poco: a 480 km, el tiempo típico sería de 41,8 ms en lugar de 42,0. Nuestro programa busca el camino más rápido y puede elegir entre los cuatro vecinos más cercanos de cada satélite. Cada satélite del camino solo necesita dos de sus tres láseres. Pero si los tres fueran fijos, como en la imagen de los enlaces, el camino sería un poco más largo. Los operadores no publican el camino que siguen los datos reales.'
			},
			{ h: 'Una carrera de luz', id: 'space-race' },
			{
				p: 'La luz se mueve a {oceanVacuum} en el vacío. [BIPM](source:bipm-metre). En el vidrio de un cable submarino va a {oceanGlassSpeed}. [Ficha técnica](source:lightera-scuba-125). En pantalla decimos “unos 300.000” y “unos 200.000”. Los tiempos se calculan con los valores exactos, en un sentido:'
			},
			{
				table: [
					['Por el cable', '12.082 km, 59,0 ms'],
					['Por 24 satélites', '12.579 km, 42,0 ms'],
					['Diferencia', '17 ms']
				]
			},
			{
				p: 'Nada de esto está medido. Los satélites se mueven, así que su tiempo varía entre 40,9 y 46,6 ms durante una órbita. Mostramos un momento típico. Entre el cable probable más corto y el más largo, el tiempo en el vidrio es de 53,7 a 61,5 ms. La cuarta parte da {oceanTime} para el cable, porque redondea la velocidad y deja fuera el tramo en tierra. En pantalla, ambas señales corren una vez a la velocidad real de la luz y luego otra vez 200 veces más despacio.'
			},
			{ h: 'Lo que la carrera deja fuera', id: 'space-race-limits' },
			{
				p: 'Es una carrera de la luz, no de dos conexiones a internet. Faltan los equipos, las esperas, el tiempo atmosférico, las estaciones terrestres y el camino hasta un servidor. Basta poco para anular la ventaja. Si cada uno de los 24 satélites retuviera la señal 0,7 ms, ambas llegarían a la vez. Cuánto necesitan los reales no se ha publicado.'
			},
			{
				p: 'Entre un usuario, un satélite y una estación terrestre se midieron, en el mejor de los casos, de 30 a 40 ms de ida y vuelta. [Estudio, 2024](source:mohan-2024-reunion). La luz necesita unos 7 ms de ese tiempo. Estimamos que el resto, de 11 a 16 ms en cada sentido, consumiría casi toda la ventaja.'
			},
			{
				p: 'En diciembre de 2026, un mensaje de Taipéi a Los Ángeles y de vuelta tardó 133 ms por internet. [WonderNetwork](source:wondernetwork-taipei-los-angeles). Solo la luz necesitaría 118 ms en nuestro cable. No encontramos ninguna medición así para láseres en el espacio.'
			},
			{
				p: 'En distancias cortas gana el vidrio. Por debajo de unos 1070 km, la luz en una fibra recta siempre llega antes que la luz por satélites a 550 km, según nuestro cálculo. De Londres a París, la luz necesita 1,7 ms en una fibra recta y 4,1 ms por un satélite. Un estudio de 2018 esperaba que los satélites ganaran a partir de unos 3000 km, para una red que vuela más alto. [Handley](source:handley-2018).'
			},
			{ h: 'Por qué seguimos necesitando cables', id: 'space-both' },
			{
				p: '¿Qué parte del tráfico de internet viaja por el espacio? No encontramos cifras publicadas sobre el consumo de datos de los clientes que permitieran calcular esa proporción. Una cifra antigua, citada de segunda mano, se refiere a los enlaces láser entre satélites de SpaceX. Un mismo mensaje puede contarse en varios enlaces, por lo que descartamos esa cifra. [Hackaday, 2024](source:hackaday-laser-2024). Los operadores publican la capacidad máxima de los satélites, que puede ser muy distinta del tráfico real.'
			},
			{
				p: 'En 2026, el 0,525 % de las solicitudes web que Cloudflare recibió por IPv4 procedió de Starlink, unas 5 de cada 1000. [Cloudflare](source:cf-yir2026-ipv4-networks). La cifra solo abarca solicitudes IPv4 a la red de Cloudflare. No indica cuántos bytes se transfirieron ni qué proporción del tráfico mundial pasó por satélites. La fuente no aclara si excluye las solicitudes de bots. Otras redes satelitales no aparecen en la lista.'
			},
			{
				p: 'Las otras 995 solicitudes aparecen en gris porque no sabemos cuántas pasaron por cables submarinos. Es posible que muchas nunca cruzaran un océano. Incluso las solicitudes que pasan por Starlink también recorren redes terrestres. Los puntos de luz se colocan a modo de ejemplo.'
			},
			{ h: 'Otras formas de contar', id: 'space-share' },
			{
				table: [
					[
						'Personas que usan Starlink, entre los usuarios de internet',
						'alrededor del 1 %, una estimación aproximada'
					],
					['Suscripciones de consumo de Starlink frente al total mundial de banda ancha fija', '0,8 %']
				]
			},
			{
				p: 'La primera estimación se basa en anuncios en páginas web de finales de 2026. [APNIC](source:apnic-aspop-2026-12-14). El error puede alcanzar el 20 % o más. [Método](source:apnic-method-2024). Para la segunda comparación dividimos los 13,6 millones de suscripciones de consumo de Starlink en septiembre de 2026 [SpaceX](source:spacex-10q-2026q3) entre los 1741 millones de suscripciones de banda ancha fija en el mundo. [UIT, 2026](source:itu-aggregates-nov-2026-regions). SpaceX cuenta líneas de servicio de clientes particulares, incluidos los planes de itinerancia. Excluye los contratos directos con empresas y gobiernos. El 0,8 % solo sirve para comparar magnitudes. Ninguna de las cifras mide la cuota de mercado ni la proporción del tráfico.'
			},
			{
				p: 'De los cables se suele decir “más del 99 %”. No pudimos encontrar su origen. Ver [Cuánto pasa por los cables](#ocean-share). Un país sí contó líneas en servicio, no tráfico: Estados Unidos. De sus líneas con otros países por cable o satélite, los satélites tenían el 6,5 % en 2000 y el 0,02 % en 2013. [FCC, 2003](source:fcc-csr-2003), [2013](source:fcc-csr-2013). Para 2015 hay otro recuento, de toda la capacidad activada, con sus reservas: 0,006 %. [FCC, 2015](source:fcc-capacity-2015). No encontramos ninguna cifra posterior, así que redes como Starlink no están incluidas.'
			},
			{ h: 'Un mensaje, por ambos caminos', id: 'space-message' },
			{
				p: 'Las proporciones del tráfico por satélite y por cable pueden solaparse. En este ejemplo, un mensaje sale del barco de la quinta parte, pasa por dos satélites, llega a una estación terrestre y sigue por tierra. Luego cruza el Pacífico por cable hasta un servidor en Taipéi. La ruta es ilustrativa y la animación sigue el ritmo del relato.'
			},
			{ h: 'Personas sin conexión', id: 'space-offline' },
			{
				p: 'Unos {usersPeopleOfflineCount} de personas no usan internet en {year}. Es la estimación de la segunda parte. [UIT, Facts and Figures 2026](source:itu-ff2026-internet-use). Ver también [Personas](#users-people). Por región, calculado por nosotros a partir de datos de la UIT [UIT, noviembre de 2026](source:itu-aggregates-nov-2026-regions):'
			},
			{
				table: [
					['Asia-Pacífico', '886 millones'],
					['África', '736 millones'],
					['Américas', '134 millones'],
					['Estados Árabes', '129 millones'],
					['Europa', '51 millones'],
					['Comunidad de Estados Independientes', '18 millones']
				]
			},
			{
				p: 'Las seis regiones de la UIT no coinciden exactamente con los continentes. La estimación mundial incluye a otros 4 millones de personas que no usan internet y que quedan fuera de estos totales regionales. La siguiente parte explica por qué hay personas que no usan internet aun cuando viven en zonas con cobertura.'
			},
			{
				p: 'Cada punto representa a un millón de personas y ofrece una referencia aproximada de dónde viven. Como solo conocemos las proporciones nacionales, seleccionamos al azar los puntos de cada país que representan a quienes no usan internet.'
			},
			{
				p: 'El número de puntos de un país sigue su población en 2025. [Banco Mundial](source:worldbank-population). Cuántos de ellos están sin conexión sigue su última proporción publicada, ajustada a los totales de la UIT para 2026. [Banco Mundial](source:worldbank-internet-users). Dentro de un país, los puntos están en los asentamientos de una lista de [GeoNames](source:geonames-cities500). Solo alrededor de la mitad de todas las personas están en esa lista. Las demás se colocan en los mismos asentamientos, así que el campo parece más vacío de lo que es. La lista mezcla cifras de distintos años. Solo decide en qué parte de un país está un punto.'
			}
		]
	}
];
