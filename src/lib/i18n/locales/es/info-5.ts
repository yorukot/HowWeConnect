import type { InfoSection } from '../../types';

/** Notes panel in Spanish, part 5: beyond the reach of cables. */
export const info5: readonly InfoSection[] = [
	{
		id: 'remote',
		title: 'Más allá del alcance de los cables',
		blocks: [
			{
				p: 'Esta parte visita cuatro lugares a los que no llega ningún cable: un avión, un barco, una cabaña en la montaña y una estación de investigación en la Antártida. Los cuatro son inventados. También lo son los satélites, las torres y las estaciones terrestres. No se alude a ninguna aerolínea, operador ni fabricante. Un nombre en estas notas solo indica de dónde procede un dato.'
			},
			{
				table: [
					['El avión, el barco, la cabaña y la estación', 'inventados, con dimensiones típicas'],
					['Dónde están', 'elegido por nosotros'],
					['Las montañas alrededor de la cabaña', 'reales, a partir de datos de elevación'],
					['Torres y estaciones terrestres', 'inventadas, ningún sitio real'],
					['Satélites', 'inventados, a alturas reales o probables'],
					['Tiempos de viaje de las señales', 'calculados por nosotros'],
					['{remoteCapacity} Mbps para un avión', 'nuestro ejemplo'],
					['La línea azul', 'representa ondas de radio, que son invisibles']
				]
			},
			{
				p: 'Aquí aparecen cuatro tipos de cifras: medidas por alguien independiente, anunciadas por un proveedor, calculadas por nosotros a partir de distancias y elegidas por nosotros como ejemplo. Las notas siempre dicen de qué tipo es cada una.'
			},
			{ h: 'El avión', id: 'remote-aloft' },
			{
				p: 'El avión no es de ningún modelo existente. Mide {remoteAircraftLength} de largo, como los grandes aviones comerciales de dos motores. [Boeing](source:boeing-787-planning), [Airbus](source:airbus-a350-planning). Vuela a 35.000 pies, es decir, a {remoteAltitude}, en una ruta inventada de Taiwán a California.'
			},
			{
				p: 'No todos los aviones tienen acceso a internet. Donde hay servicio, puede tener huecos en el trayecto. Una aerolínea menciona partes de Alaska, por ejemplo. [Delta](source:delta-wifi).'
			},
			{ h: 'Del dispositivo al techo', id: 'remote-onboard' },
			{
				p: 'Empieza igual que en casa, con wifi. Un dispositivo se comunica con un punto de acceso sobre el techo de la cabina. [Ejemplo](source:kontron-a201). Pero este wifi solo conecta con la red del avión. Eso todavía no es internet. Detrás del punto de acceso, los datos pasan por:'
			},
			{
				list: [
					'Un servidor bajo el piso. Gestiona la red de la cabina. [Ejemplo](source:kontron-4608).',
					'Un módem satelital en el mismo bastidor. Prepara la señal para la antena.',
					'Dos cables hasta el techo, uno para enviar y otro para recibir.',
					'La antena, con una unidad al lado que suministra energía y control.'
				]
			},
			{
				p: 'El orden sigue el diagrama de un fabricante. [Diagrama del sistema](source:viasat-gat-5520). Otros aviones reúnen algunas de estas unidades en una sola caja. [Ejemplo](source:kontron-4780). La ubicación del bastidor, el recorrido de los cables y el número de puntos de acceso son elección nuestra. No encontramos ninguna cifra publicada de puntos de acceso para un avión de este tamaño.'
			},
			{
				p: 'Un teléfono a bordo no llega por sí solo a un satélite ni a una torre. En Estados Unidos, los teléfonos móviles no deben usar la red móvil en vuelo. [Norma federal](source:cfr-47-22-925).'
			},
			{ h: 'La antena bajo su cubierta', id: 'remote-radome' },
			{
				p: 'La cubierta del techo se llama radomo. Protege la antena del viento, el hielo y los rayos. Las ondas de radio la atraviesan. [Satcom Guru](source:satcom-guru-848). La nuestra mide {remoteRadomeLength} de largo y {remoteRadomeHeight} de alto, como una publicada. [Ficha técnica](source:astronics-aeroshield). La hicimos un poco más ancha para que nuestra antena tenga espacio para girar.'
			},
			{
				p: 'La antena de debajo se mueve con motores. Gira por completo y se inclina hacia arriba y hacia abajo. [Ejemplo](source:astronics-f310). Así sigue apuntando al satélite mientras el avión gira. [Patente](source:us-8760354). En vuelo nivelado, estos movimientos son mínimos. Los mostramos más rápidos. Las piezas se separan solo para que puedas ver cada una.'
			},
			{ h: 'Torres para aviones', id: 'remote-towers' },
			{
				p: 'Algunos aviones se conectan, en cambio, con antenas en tierra. Estas redes existen en Norteamérica y en Europa. [Gogo](source:gogo-atg), [Viasat](source:viasat-ean). Están hechas para aviones. Las antenas en tierra se inclinan hacia arriba, y las del avión están bajo su fuselaje.'
			},
			{
				p: 'Las torres de la imagen son inventadas. Cuánto alcanza una varía de una red a otra. Un estudio de planificación en Europa supone de {remoteCellFrom} a {remoteCellTo} km. [CEPT](source:ecc-report-233). Los círculos de la imagen muestran su valor típico, {remoteTowerReach}, y ahí hacemos que termine la conexión. Solo la curvatura de la Tierra permitiría unos {remoteTowerHorizon} desde esta altura, según nuestro cálculo.'
			},
			{
				p: 'En mar abierto no hay torres así. Las islas pueden tener torres, pero están muy separadas.'
			},
			{ h: 'Un satélite que parece quieto', id: 'remote-relay' },
			{
				p: 'Este satélite es geoestacionario. Vuela a {remoteHighAltitude} sobre el ecuador y tarda un día en dar una vuelta, igual que la Tierra. Así que siempre está sobre el mismo lugar. [ESA](source:esa-types-of-orbits). El avión está muy al norte del ecuador. Eso hace un poco más larga la distancia entre ambos: {remoteHighDistance}, según nuestro cálculo.'
			},
			{
				p: 'El satélite es inventado, y también su posición sobre el Pacífico. Su forma y su tamaño siguen los de varios reales. [Ejemplo](source:eoportal-alphasat). Las distancias son reales. Donde se ve un avión o un satélite desde lejos, se dibuja mucho más grande de lo que es.'
			},
			{ h: 'De vuelta a tierra', id: 'remote-gateway' },
			{
				p: 'El satélite pasa la señal a una estación terrestre. Las estaciones para estos satélites pueden tener antenas de {remoteDishFrom} a {remoteDishTo} m de ancho. [Ejemplo](source:eoportal-alphasat). La nuestra es inventada y no está en ningún sitio real. Desde allí, los datos van por fibra, primero en la red del operador y luego en internet. Este último tramo lo dibujamos libremente.'
			},
			{
				p: 'En la imagen, la respuesta vuelve por el mismo camino. En la realidad no tiene por qué ser así.'
			},
			{
				p: 'Un solo satélite bajo no podría hacer este trabajo en medio del océano. La estación terrestre está a unos {remoteGatewayDistance}. Un satélite a {remoteLowAltitude} puede enlazar dos lugares separados hasta {remoteLowBridge}, si tiene que estar al menos 25° sobre el horizonte de ambos. Es nuestro cálculo. Pero varios satélites bajos pueden pasarse una señal de uno a otro. Esto se ha medido en un vuelo sobre el Pacífico. [Estudio, 2025](source:asad-ullah-2025).'
			},
			{ h: 'Dos órbitas', id: 'remote-distance' },
			{
				table: [
					['Órbita geoestacionaria', '{remoteHighAltitude}'],
					['Límite superior de las órbitas bajas', '{remoteLowLimit}'],
					['Satélites bajos de acceso a internet en diciembre de 2026', 'de {remoteLowFrom} a {remoteLowTo}'],
					['Los satélites bajos de la imagen', '{remoteLowAltitude}, elegido por nosotros']
				]
			},
			{
				p: 'El límite es el de la ESA. [ESA](source:esa-types-of-orbits). Las alturas en uso proceden de un catálogo de satélites. [McDowell](source:mcdowell-constellations-2026-12-14). Todas las alturas son sobre el suelo, no distancias desde el avión.'
			},
			{ h: 'Dos señales, un reloj', id: 'remote-delay' },
			{
				p: 'Ambas señales se mueven a la velocidad de la luz, {oceanVacuum}. [BIPM](source:bipm-metre). Solo cambia la longitud del camino. Cada una va de su avión a un satélite, baja a una estación terrestre y vuelve.'
			},
			{
				table: [
					['Por el satélite geoestacionario', '{remoteHighWay}, {remoteHighTime}'],
					['Por el satélite bajo', '{remoteLowWay}, {remoteLowTime}']
				]
			},
			{
				p: 'Un camino es unas {remoteWayRatio} veces más largo que el otro. Calculamos estos tiempos a partir de las posiciones de la imagen. No están medidos. Un satélite bajo se mueve, así que su tiempo es el de un instante. En pantalla, ambas señales siguen un mismo reloj, {remoteSlowed} veces más lento que en la realidad, y aún más lento durante los primeros segundos. Por la órbita baja, sale una nueva solicitud en cuanto vuelve una respuesta. La imagen cuenta estas respuestas.'
			},
			{
				p: 'Es solo tiempo de viaje. Deja fuera el camino de la estación terrestre al servidor, el trabajo de los equipos, la espera en cola y el wifi.'
			},
			{ h: 'Lo que se midió', id: 'remote-latency' },
			{
				p: 'La latencia es el tiempo hasta que empieza a llegar una respuesta. El archivo en sí puede tardar más. Son medianas, así que la mitad de las pruebas fueron más rápidas y la otra mitad más lentas:'
			},
			{
				table: [
					['En avión, un proveedor en órbita baja', '{remoteLowAir}'],
					['En avión, todos los demás proveedores', 'de {remoteOtherAirFrom} a {remoteOtherAirTo} ms'],
					['En tierra, satélites geoestacionarios', '{remoteHighGround}'],
					['En tierra, órbita baja, el más rápido de dos servicios', '{remoteLowGround}']
				]
			},
			{
				p: 'Las dos primeras proceden de pruebas que iniciaron pasajeros a principios de 2025. La mayoría de los demás proveedores usan satélites geoestacionarios, pero no todos. [Ookla](source:ookla-inflight-2025q1). Las dos últimas proceden de pruebas entre enero de 2021 y abril de 2023. [Raman y otros](source:raman-2023).'
			},
			{
				p: '¿Por qué incluso un mensaje puede tardar segundos? Una nueva conexión segura necesita varios intercambios: para encontrar la dirección, para abrir la conexión, para acordar el cifrado y para la propia solicitud. Si cada uno tarda {remoteExchange}, un ejemplo cercano a los valores medidos, la primera respuesta llega al cabo de {remoteNewConnection} segundos. Una conexión ya abierta solo necesita un intercambio.'
			},
			{ h: 'Una conexión para todos a bordo', id: 'remote-sharing' },
			{
				p: 'Los {remoteCapacity} Mbps son nuestro ejemplo, y también los {remotePassengers} pasajeros. Suponemos que cada pasajero activo pide datos todo el tiempo y que la conexión se reparte a partes iguales. Entonces cada uno recibe:'
			},
			{
				table: [
					['1 pasajero activo', '{remoteShare1} Mbps'],
					['10 pasajeros activos', '{remoteShare10} Mbps'],
					['50 pasajeros activos', '{remoteShare50} Mbps'],
					['100 pasajeros activos', '{remoteShare100} Mbps'],
					['200 pasajeros activos', '{remoteShare200} Mbps']
				]
			},
			{
				p: 'Las redes reales no reparten a partes iguales. Reparten según la demanda, y los planes fijan límites. Una aerolínea tiene un plan solo para mensajes. [TAP](source:tap-wifi). Un satélite también se comparte, entre muchos aviones, barcos y hogares a la vez.'
			},
			{
				p: 'Nuestro ejemplo está en un rango probable. A principios de 2025, los pasajeros midieron estas medianas con un solo dispositivo. [Ookla](source:ookla-inflight-2025q1).'
			},
			{
				table: [
					['Un proveedor en órbita baja', '{remoteDeviceLow} Mbps'],
					['Un proveedor con satélites geoestacionarios', '{remoteDeviceHigh} Mbps'],
					['Una red de torres en Europa', '{remoteDeviceTowers} Mbps']
				]
			},
			{
				p: 'Las torres tenían el camino más corto de los tres y aun así las descargas más lentas. Distancia corta y velocidad alta son dos cosas distintas.'
			},
			{
				p: 'Las cifras anunciadas son mayores. Una aerolínea promete hasta {remoteClaim} Mbps. [Qatar Airways](source:qatar-press-2026-08). Un operador indica de {remoteAntennaFrom} a {remoteAntennaTo} Mbps por antena, según cita un estudio. [Estudio, 2025](source:asad-ullah-2025). No encontramos ninguna medición independiente para un avión entero.'
			},
			{ h: 'Mismo avión, otra antena', id: 'remote-equipment' },
			{
				p: 'Una antena de la imagen se mueve con motores. La otra no tiene piezas móviles. Está formada por muchos elementos pequeños que orientan la señal juntos. [Ejemplo](source:hughes-fdx), [SES](source:ses-esa). Los dos paneles de este tipo en un gran avión comercial son elección nuestra.'
			},
			{
				p: 'En la imagen, ambas están una junto a otra sobre trozos de techo y siguen al mismo satélite. En aviones reales, cada una estaría en su propio techo. Los haces representan ondas de radio, que son invisibles, y el movimiento es mucho más rápido que en vuelo.'
			},
			{
				p: 'La forma no dice qué satélites usa una antena. Algunas planas sí tienen piezas móviles, y una de ellas se ofrece para satélites altos y bajos. [Ejemplo](source:thinkom-ka2517). Una antena más nueva no siempre es una conexión más rápida.'
			},
			{
				p: 'El equipo es solo una de las causas de una diferencia. La ruta, la capacidad de la red y el plan también cuentan. Una aerolínea lista cinco tipos de avión con dos servicios distintos. [Delta](source:delta-wifi). No encontramos cifras de cuántos aviones llevan cada antena.'
			},
			{ h: 'Un barco en mar abierto', id: 'remote-adrift' },
			{
				p: 'El barco es inventado. Su casco tiene el tamaño de una clase real de portacontenedores, {remoteShipLength} de eslora. [Prensa especializada, 2004](source:marinelink-hugo-2004). Está a {remoteShipCoast} de la costa más cercana, según nuestro cálculo. [Natural Earth](source:natural-earth-10m). Los barcos de Asia a Los Ángeles pueden pasar por aquí cuando se mantienen al sur por el mal tiempo. [Ejemplo](source:maib-g-washington-2020). El camino más corto está más al norte.'
			},
			{
				p: 'La antena está bajo un radomo, muy por encima de la cubierta. Unos motores compensan el movimiento del barco para que siga apuntando al satélite. [Manual](source:sailor-900-manual). Su tamaño es el de un modelo común. [Ficha técnica](source:intellian-v100nx). En la imagen, el radomo se levanta solo para que puedas ver la antena.'
			},
			{
				p: 'No todos los barcos tienen una conexión así, y las tripulaciones no siempre pueden usarla como quieren. Un convenio internacional incluye la conectividad social entre las instalaciones para la gente de mar desde diciembre de 2024. [OIT](source:ilo-mlc-compendium-2026), [fecha](source:ilo-mlc-dates). En una encuesta de 2026, la gente de mar aún se quejaba de los límites, la velocidad y el precio. [Seafarers Happiness Index](source:seafarers-happiness-q3-2026).'
			},
			{
				p: 'Las llamadas de socorro no dependen de esta antena. Los barcos llevan radios aparte para ellas. [Norma federal](source:us-cfr-47-80-gmdss).'
			},
			{ h: 'Una cabaña en la montaña', id: 'remote-mountains' },
			{
				p: 'La cabaña es inventada. Las montañas son reales: el norte de los montes Selkirk, en Canadá. [Datos de elevación](source:terrain-tiles). La cabaña está a unos {remoteCabinHeight} sobre el nivel del mar. El edificio más cercano en el mapa oficial está a {remoteCabinBuilding}. [Datos cartográficos](source:bc-data-catalogue). Las zonas más cercanas con un servicio comunicado están aún más lejos:'
			},
			{
				table: [
					['Cualquier servicio de internet', '{remoteCabinInternet}'],
					['Red móvil o inalámbrica fija', '{remoteCabinMobile}'],
					['Fibra hasta el hogar', '{remoteCabinFiber}']
				]
			},
			{
				p: 'Calculamos estas distancias a partir de datos del Gobierno de Canadá de junio de 2026. [Canadá](source:ised-national-broadband-data). Los datos solo cubren zonas donde vive gente. No prueban que no haya señal en este punto.'
			},
			{
				p: 'Una vista despejada del cielo no basta. La antena también necesita un servicio que cubra el lugar, permiso para transmitir, electricidad y una suscripción. [Permiso en Canadá](source:ised-satellite-licences). El fabricante de una de estas antenas indica de {remotePowerFrom} a {remotePowerTo} vatios. [Ficha técnica](source:starlink-standard-spec). Los paneles solares de la cabaña representan eso. En invierno, dos de ellos apenas bastarían.'
			},
			{ h: 'Una estación sobre el hielo', id: 'remote-ice' },
			{
				p: 'La estación es inventada, y en este lugar no hay ninguna real. Está a {remoteStationCoast} de la costa, sobre hielo que descansa en tierra firme. Sus patas siguen las de estaciones reales. El viento puede llevarse la nieve por debajo del edificio, y el edificio se puede elevar. [Neumayer Station III](source:awi-neumayer-iii), [Halley VI](source:hba-halley-vi).'
			},
			{
				p: 'Ningún cable submarino llega a la Antártida. [Informe de un taller, 2021](source:antarctic-cable-workshop-2021). Las estaciones usan satélites, y no todas igual. Unas usan satélites bajos, otras geoestacionarios, otras ambos. [McMurdo](source:nsf-morale-2023), [Scott Base](source:antarctica-nz-2023), [Casey, Davis y Mawson](source:aad-satellite-history).'
			},
			{
				p: 'Visto desde aquí, un satélite geoestacionario está como mucho a {remoteStationSky}° sobre el horizonte. Más allá de unos {remoteHighLimit}° sur no se ve ninguno. [Estudio, 1994](source:soler-eisemann-1994). Los satélites bajos en órbitas inclinadas {remoteLowTilt}° nunca superan el horizonte al sur de unos {remoteTiltLimit}°. Por eso la estación de la imagen usa satélites que pasan cerca de los polos. Uno de ellos no puede ver otro continente al mismo tiempo. Pasa la señal a un segundo satélite.'
			},
			{
				p: 'Aun así, la conexión de nuestro modelo tiene huecos durante el día. Vienen de nuestra ilustración y no dicen nada de un sistema real. No afirmamos que los satélites bajos cubran toda la Antártida todo el tiempo.'
			},
			{ h: 'Los cuatro juntos', id: 'remote-together' },
			{
				p: 'Estos lugares están más allá del alcance de los cables. Sus conexiones no. Cada una baja en una estación terrestre y sigue por fibra, a menudo bajo un océano. Aquí el avión está más al oeste en su ruta que en sus propias escenas, para que no tape el barco.'
			},
			{
				p: 'Otros lugares así son montañas, bosques y desiertos poco poblados, y algunas islas pequeñas. [Ejemplo](source:wikipedia-tristan). En 2025, unos {remoteUncovered} millones de personas, el {remoteUncoveredShare} de la población mundial, vivían fuera del alcance de una señal móvil 3G o mejor, según estimaciones. [UIT](source:itu-coverage-2025). No es el número de personas sin acceso a internet, y no dice nada de los cables.'
			},
			{ h: 'Cuando un satélite sigue su camino', id: 'remote-lookup' },
			{
				p: 'Un satélite bajo no se queda. A la altura de la imagen puede dar servicio a un lugar durante unos {remoteLowPass} minutos como mucho, si tiene que estar al menos 25° sobre el horizonte. Es nuestro cálculo. Luego otro tiene que tomar el relevo. La conexión puede interrumpirse un momento. [Estudio, 2024](source:mohan-2024), [APNIC](source:huston-starlink-2024), [Qantas](source:qantas-wifi).'
			},
			{
				p: 'Aquí el tiempo pasa {remoteLapse} veces más rápido. Un satélite geoestacionario también se mueve, pero junto con la Tierra.'
			},
			{
				p: 'Por favor, no cuentes los satélites de la imagen. Su número es nuestro y no describe ningún sistema real. No responde a la pregunta del final.'
			}
		]
	}
];
