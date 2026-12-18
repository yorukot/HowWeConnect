import type { CueKey, Plural, SceneKey } from '../../types';
import { DIVIDE_CUES, DIVIDE_SCENES } from './divide';

/**
 * The words of the tour in Spanish, keyed by cue id. [[double brackets]] mark the part set in
 * large type. `scenes` describe what is on screen for people who cannot see it. Part 08 comes from
 * `./divide`, one file for each scene.
 */
export const narrative: {
	cues: Partial<Record<CueKey, string | Plural>>;
	scenes: Partial<Record<SceneKey, string>>;
} = {
	cues: {
		'traffic.lead': 'Se estima que en {year} el tráfico mundial de internet alcanzará',
		'traffic.figure': {
			one: '[[{value}]] zettabyte.',
			many: '[[{value}]] de zettabytes.',
			other: '[[{value}]] zettabytes.'
		},
		'question.lead': 'Pero ¿cuánto es un solo zettabyte?',
		'stack.this': 'Este disco duro tiene 1 TB de capacidad.',
		'stack.need': 'Para almacenar un zettabyte harían falta mil millones de discos como este.',
		'stack.count': '[[{count}]]',
		'stack.result': 'Si los apiláramos, la torre mediría casi {distance} de altura.',
		'stack.just': 'Y eso es solo un zettabyte.',
		'multiply.by': 'Ahora multiplica esa cifra por {value}.',
		'multiply.year': 'Ese es el volumen de datos que se estima que circulará por internet en {year}.',
		'second.every': 'En promedio, cada segundo circulan por internet',
		'second.figure': '[[{value}]] terabytes.',
		'people.question': '¿Y cuántas personas usan internet?',
		'people.online': 'En todo el mundo, {count} de cada 100.',
		'people.offline': 'Las otras {rest} no usan internet. Son unos {count} de personas.',
		'connections.alone': 'También hay máquinas conectadas a la red.',
		'connections.unit': 'Cada disco representa el {share} de las conexiones móviles del mundo.',
		'connections.machines': 'Estimamos que el {share} corresponde a máquinas.',
		'quiet.question': '¿Cuántos datos consumen esas máquinas?',
		'quiet.cards': 'En {year}, cerca del {share} de las tarjetas SIM de Bélgica se usaba en máquinas.',
		'quiet.thousand': 'De cada {amount} de datos móviles consumidos en Bélgica,',
		'quiet.data': 'las máquinas usaron unos {count} GB.',
		'pages.another': 'En la web, unos programas llamados bots también solicitan páginas.',
		'pages.unit':
			'Cada disco representa el {share} de las solicitudes de páginas web en la red de Cloudflare.',
		'pages.bots': 'En {year}, más de la mitad provino de bots.',
		'pages.share': '[[{share}]]',
		'counting.depends': '¿Y si incluimos imágenes, programas y otros archivos?',
		'counting.files':
			'En otra estimación que abarca todas las solicitudes web, los bots generaron alrededor del {share}.',
		'crawlers.question': '¿Para qué visitan sitios web los rastreadores de IA?',
		'crawlers.training':
			'Cloudflare asoció {count} de cada {whole} solicitudes de estos rastreadores con el entrenamiento de modelos.',
		'crawlers.asked': 'Solo {count} se atribuyeron a acciones de usuarios.',
		'return.how': '¿Y cómo llegan tus datos hasta allí?',
		'connect.lead': 'Todo viaje por internet empieza con una conexión.',
		'local.ethernet': 'Una computadora de escritorio puede conectarse con un cable Ethernet.',
		'local.wifi': 'Una computadora portátil puede conectarse al mismo router por wifi.',
		'local.shared': 'Las dos pueden compartir la misma conexión a internet.',
		'cellular.another': 'Además del wifi, tu teléfono también puede conectarse por 4G o 5G.',
		'cellular.station': 'Su señal viaja por radio hasta una estación base cercana.',
		'cellular.physical': 'Incluso las redes inalámbricas dependen de infraestructura física.',
		'provider.lead': 'Tu proveedor de internet te da acceso a una red mucho más amplia.',
		'internet.single': 'Tu proveedor gestiona una red propia.',
		'internet.independent': 'Hay decenas de miles más, gestionadas por organizaciones distintas.',
		'internet.direct': 'Dos redes pueden conectarse directamente.',
		'internet.pairs': 'Si conectamos cada par de redes, con solo seis redes ya hacen falta 15 enlaces.',
		'internet.shared': 'Por eso muchas redes se conectan en un punto de intercambio de internet.',
		'internet.each': 'Desde allí, una sola conexión permite llegar a muchas otras redes.',
		'internet.together': 'Juntas forman internet.',
		'coast.cities': 'Los datos viajan entre ciudades por redes de fibra óptica de alta capacidad.',
		'coast.ocean': 'Pero aún queda un océano por cruzar.',
		'coast.how': '¿Cómo llegan tus datos al otro lado?',
		'crossing.beneath': 'La respuesta está bajo el océano.',
		'crossing.toucheng': 'Nuestro viaje sigue en Toucheng, en la costa noreste de Taiwán.',
		'crossing.station': 'Aquí, la señal deja la red terrestre.',
		'crossing.chamber': 'Desde esta cámara, el cable pasa bajo la playa hasta el mar.',
		'descent.deep': 'A miles de metros bajo la superficie, los cables llevan datos entre continentes.',
		'descent.expect': 'Con tantos datos en circulación, quizá imagines un cable enorme.',
		'descent.thin': 'Algunos cables de aguas profundas apenas tienen el grosor de una manguera de jardín.',
		'descent.layers': 'Cada capa tiene su función. Solo las fibras de vidrio del centro llevan datos.',
		'light.inside': 'Dentro de las fibras, la información viaja en forma de pulsos de luz.',
		'light.speed': 'La luz recorre la fibra óptica a unos {speed} por segundo.',
		'light.example': 'Así, recorre {distance} de fibra en unos {time}.',
		'capacity.question': 'Pero ¿cuántos datos pueden viajar por un cable a la vez?',
		'capacity.multiple': 'Varias señales pueden viajar por la misma fibra al mismo tiempo.',
		'capacity.pair':
			'En el tramo principal, cada par de fibras se diseñó para transmitir al menos {rate} por segundo.',
		'capacity.drives': 'A ese ritmo, un par podría llenar tres discos de 1 TB cada segundo.',
		'planet.one': 'Y esto es solo un cable.',
		'planet.hundreds': 'Hoy, cientos de cables submarinos conectan el mundo.',
		'planet.length': 'Los que ya están en servicio suman más de {distance}.',
		'planet.circle': 'Con esa longitud se podría dar la vuelta a la Tierra más de {trips} veces.',
		'records.longest':
			'La longitud prevista de uno de estos sistemas de cables supera la circunferencia de la Tierra.',
		'records.countries': 'Un solo sistema puede conectar decenas de países.',
		'above.question': '¿Y si vuelas a 35.000 pies sobre el océano?',

		'aloft.online': '¿Cómo se envía un mensaje desde un avión que sobrevuela el Pacífico?',
		'onboard.wifi': 'Tu teléfono lo envía por wifi a la red del avión.',
		'radome.antenna': 'Un cable lleva la señal a una antena en la parte superior del avión.',
		'towers.some': 'Algunos aviones se conectan directamente con torres en tierra.',
		'towers.phone': 'Funciona como la red móvil, con las antenas de las torres orientadas hacia el cielo.',
		'towers.ocean': 'En mar abierto, en cambio, no hay torres.',
		'relay.relays': 'Un satélite retransmite el mensaje a una estación terrestre.',
		'gateway.same': 'Desde allí, el mensaje viaja por fibra óptica hasta un servidor.',
		'distance.why': '¿Por qué en algunos vuelos tarda más en llegar la respuesta?',
		'distance.low': 'Algunos satélites orbitan a cientos de kilómetros de altura.',
		'distance.high': 'Otros, a casi {height}.',
		'distance.matters': 'Incluso a la velocidad de la luz, la distancia importa.',
		'distance.latency': 'El tiempo que tarda en llegar la respuesta se conoce como latencia.',
		'adrift.coast':
			'A dos mil kilómetros de la costa, este barco se conecta por satélite con una antena parabólica.',
		'mountains.sky':
			'En esta cabaña de montaña, la antena plana necesita una línea de visión despejada hacia el satélite.',
		'ice.even': 'En la Antártida, hay otra en el techo de esta estación científica.',
		'together.reach': 'Las estaciones terrestres conectan los cuatro lugares a la red de fibra.',
		'lookup.aircraft': 'Un satélite de órbita baja pronto queda fuera del alcance del avión.',
		'lookup.satellite': 'Otro satélite toma el relevo.',
		'lookup.many': '¿Cuántos hacen falta para mantener la conexión?',
		'dots.closer': 'Mira más de cerca.',
		'dots.every': 'Cada punto representa un satélite.',
		'dots.navigate': 'Algunos nos ayudan a orientarnos.',
		'dots.watch': 'Otros observan la Tierra.',
		'dots.connect': 'Y otros nos conectan.',
		'heights.far': '¿A qué distancia está un satélite?',
		'heights.closer': 'La mayoría de los satélites que nos conectan están mucho más cerca de lo que crees.',
		'orbits.coverage': '¿Desde qué proporción de la superficie terrestre se ve un satélite?',
		'orbits.height': 'A mayor altura, mayor cobertura.',
		'cover.small': 'La zona azul se mueve con el satélite. Pronto, la ciudad queda fuera de su alcance.',
		'cover.gaps': 'En cada instante, los satélites de una misma órbita solo cubren una franja estrecha.',
		'cover.together':
			'En este ejemplo, más órbitas cubren los huecos cerca del ecuador. Los polos siguen fuera de alcance.',
		'demand.why': '¿Qué pasa si toda una ciudad comparte un satélite?',
		'demand.reaching': 'Cuantas más personas se conectan, menos ancho de banda le toca a cada una.',
		'demand.serving': 'Con más satélites, el tráfico se reparte entre ellos.',
		'owners.thousands': 'Miles de satélites.',
		'owners.who': 'Pero ¿quién los opera?',
		'spacecraft.always': 'Los satélites no siempre necesitan enviar los datos de vuelta a la Tierra.',
		'spacecraft.other': 'Pueden comunicarse entre sí.',
		'lasers.using': 'Con láseres.',
		'paths.two': 'Dos rutas para cruzar el mismo océano.',
		'race.which': '¿Cuál es más rápida?',
		'race.glass': 'La luz viaja más despacio por el vidrio que por el vacío.',
		'race.longer': '¿Podría tardar menos por la ruta más larga?',
		'race.real': 'A velocidad real, el pulso de luz pasa tan rápido que apenas se ve.',
		'race.answer': 'Sí, la ruta más larga puede ser la más rápida.',
		'race.physics': 'Eso predicen las leyes de la física.',
		'race.more': 'En la práctica también influyen la ruta y los equipos.',
		'both.question': 'Si podemos conectarnos por satélite, ¿por qué seguimos necesitando cables?',
		'both.reach': 'Los satélites dan cobertura a lugares a los que rara vez llegan los cables.',
		'both.carry': 'Una cosa es dar cobertura y otra, transportar el tráfico de toda una región.',
		'both.share': '¿Qué parte del tráfico de internet viaja por el espacio?',
		'both.count': 'Es más fácil contar los satélites que medir el tráfico que transportan.',
		'both.requests':
			'De cada {whole} solicitudes web que recibió Cloudflare por IPv4 en {year}, unas {count} llegaron por Starlink.',
		'message.both': 'Un mismo mensaje puede viajar por satélite y por cable.',
		'offline.routes': 'Hemos seguido el recorrido de un mensaje por el mundo.',
		'offline.question': '¿Quién tiene la posibilidad de enviarlo?',
		...DIVIDE_CUES
	},
	scenes: {
		traffic: 'La Tierra, con tráfico que recorre los cables submarinos entre continentes.',
		question:
			'La cámara desciende desde el espacio hasta Taipéi y se acerca a un disco duro sobre una hoja de papel.',
		stack:
			'Una pila de discos duros crece junto a una persona, un edificio de seis pisos, la torre Taipei 101, un avión en vuelo de crucero y la Estación Espacial Internacional. Con mil millones de discos alcanza los 19.990 kilómetros de altura, una vez y media el diámetro de la Tierra.',
		multiply:
			'La pila multiplica su altura por más de nueve. A medida que la cámara se aleja, la Tierra se ve cada vez más pequeña. Al final, la pila de 9200 millones de discos mide 183.908 kilómetros.',
		second:
			'Cada segundo aparece un bloque de 292 discos duros junto a la silueta de una persona. A los seis segundos hay seis bloques en fila.',
		people:
			'Cien personas aparecen en diez filas de diez. Las últimas veinticuatro cambian a un tono más claro y dan un paso atrás.',
		connections:
			'Las personas dejan paso a cien discos. Sesenta y cuatro representan las conexiones de uso personal. Los otros treinta y seis, que representan las de las máquinas, se elevan y toman un color ámbar.',
		quiet:
			'Los discos se juntan y se dividen de nuevo: cuarenta para las tarjetas SIM de máquinas y sesenta para las de personas. Luego cada disco se divide en diez bloques. De los mil bloques, tres se iluminan.',
		pages:
			'Los bloques vuelven a ser discos. Se dividen en cincuenta y siete para los bots y cuarenta y tres para las personas. Luego los bots se dividen en Googlebot, bots de IA y todos los demás.',
		counting:
			'Los cien discos que representan las solicitudes de páginas web se desplazan a la izquierda. A la derecha, otros cien representan el conjunto de solicitudes web. Treinta corresponden a bots y setenta a personas.',
		crawlers:
			'Queda un cuadrado de cien discos. Ochenta representan el entrenamiento y dieciocho la búsqueda. Los dos últimos, para responder a una persona, pasan al frente.',
		return: 'De nuevo la Tierra entera, con tráfico que recorre los cables entre continentes.',
		connect:
			'La vista desciende del espacio a Asia oriental, a Taiwán y a un barrio de Taipéi, hasta llegar a un edificio de apartamentos. El techo se levanta y deja ver el interior de un hogar.',
		local:
			'En el hogar, una señal azul sale de una computadora de escritorio y sigue su cable hasta un router. Una segunda señal viaja como ondas de radio desde un portátil hasta el mismo router. Ambas continúan por una sola fibra óptica.',
		cellular:
			'Un teléfono sobre la mesa cambia a 5G. Las ondas de radio salen por la ventana y llegan a las antenas de una estación base en una azotea cercana. Desde allí, la señal sigue por un cable.',
		provider:
			'La calle se abre. La señal sigue una fibra óptica por los conductos que hay debajo hasta el edificio del proveedor, donde pasa de bastidor en bastidor. Se le unen líneas de otros hogares.',
		internet:
			'La red de la ciudad se separa del mapa en forma de disco. A su lado aparecen otros cinco. Primero se conectan dos redes y luego todas las demás, hasta formar 15 enlaces. En su lugar aparece una pequeña sala central a la que llega un enlace de cada red. Cada enlace ocupa un puerto de un conmutador por el que las redes intercambian señales. Al final aparecen más redes y salas de intercambio alrededor.',
		coast:
			'Una línea de fibra sale de la ciudad y termina en una playa del Pacífico. La vista se eleva hasta que se ve todo el océano, con Taipéi a un lado y Los Ángeles al otro.',
		crossing:
			'Una sola línea azul crece a través del Pacífico, de Taiwán a California. La vista vuelve a una playa de Toucheng, donde la línea sale de un pequeño edificio, pasa bajo la arena y entra en el agua.',
		descent:
			'La vista se hunde a lo largo de la pendiente del fondo marino. La luz del día se apaga y, tras varios kilómetros, solo una lámpara ilumina el fondo. Sobre él hay un cable delgado, más o menos del grosor de un dedo. Su extremo se eleva y se corta. De fuera hacia dentro hay plástico, cobre, alambres de acero, un tubo de acero y fibras de vidrio. Luego se separan deslizándose.',
		light:
			'Una fibra de vidrio llena la vista. Pulsos de luz recorren su núcleo y lo siguen por una curva suave. La vista se eleva a lo largo del cable hasta que se ve todo el Pacífico. Un pulso cruza el océano en un instante, y luego otra vez cien veces más lento.',
		capacity:
			'De vuelta en la fibra, cuatro señales de cuatro colores llegan desde cuatro direcciones. Entran en una fibra en el mismo instante, se superponen en su núcleo y se separan de nuevo en el otro extremo. Se une una segunda fibra, con luz en sentido contrario, y las dos forman un par. Junto al cable abierto, tres discos duros se llenan de azul.',
		planet:
			'El globo gira despacio desde el Pacífico, sobre Asia y África, hasta el Atlántico. Por el camino aparecen los cables de todos los océanos, región por región. Luego todos se elevan del suelo, dan treinta y siete vueltas al ecuador y vuelven a su lugar.',
		records:
			'Los demás cables desaparecen. Un sistema rodea África y se extiende hacia Europa y el sur de Asia. Al desplegarlo a lo largo del ecuador, da algo más de una vuelta completa. Se iluminan los países que conecta y aparecen los nombres de cuatro de ellos.',
		above:
			'De nuevo el Pacífico, con todos los cables en líneas tenues. Un pequeño avión vuela alto sobre el agua entre Asia y América.',
		aloft:
			'La vista desciende del espacio hacia el pequeño avión, a través del aire enrarecido y entre nubes, hasta que un gran avión de pasajeros llena la imagen. Vuela nivelado sobre el océano. La vista se desplaza por su costado hasta una ventanilla.',
		onboard:
			'Tras la ventanilla, un teléfono envía un mensaje. La pared, el techo y el fuselaje del avión se retiran. Una señal azul salta a una caja sobre el techo de la cabina, sigue un cable hasta equipos bajo el piso y sube a lo alto del fuselaje.',
		radome:
			'En lo alto del avión, una cubierta blanca se levanta. Debajo, la antena se separa en sus capas. Gira y se inclina hacia el cielo.',
		towers:
			'Otro avión sobrevuela tierra firme. Una antena bajo el fuselaje se comunica primero con una torre y luego con la siguiente. Al dejar atrás la costa y la última torre, pierde la conexión.',
		relay:
			'La cámara sigue la señal desde la antena del avión hasta un satélite situado a decenas de miles de kilómetros, con dos largos paneles solares. Desde allí sigue la señal de vuelta a la Tierra.',
		gateway:
			'Una gran antena parabólica en tierra recibe la señal. Esta sigue por fibra óptica hasta un servidor y vuelve al teléfono por el mismo camino. Al final se ve la ruta completa con la Tierra de fondo.',
		distance:
			'Dos aviones y dos satélites, uno en órbita baja y otro muy por encima, a sus distancias reales. Dos señales parten en el mismo instante. Una vuelve casi enseguida, la otra medio segundo después.',
		adrift:
			'La cámara baja del avión a un portacontenedores. Una cúpula blanca se levanta y deja ver una antena sobre el puente.',
		mountains:
			'La cámara se acerca a una cabaña entre montañas nevadas. A su lado hay una antena plana en un poste.',
		ice: 'En el hielo antártico, la cámara recorre los edificios de la estación hasta una antena plana en el tejado.',
		together:
			'La Tierra, con marcas en el avión, el barco, la cabaña y la estación. Aparecen uno tras otro sus enlaces con los satélites, las estaciones terrestres, la fibra en tierra y los cables submarinos.',
		lookup:
			'El avión y el satélite que le da servicio se mueven. Un segundo satélite asciende y toma el relevo. Luego aparecen más satélites, hasta rodear toda la Tierra.',
		dots: 'La Tierra queda rodeada de miles de puntos luminosos sobre el fondo oscuro del espacio. Se iluminan por grupos según su función, primero los satélites de navegación, luego los de observación de la Tierra y por último los de comunicaciones. Entre estos últimos se destacan en color los que dan acceso a internet.',
		heights:
			'La vista empieza junto a un avión comercial a once kilómetros del suelo y sube en línea recta. Pasa uno tras otro la Estación Espacial Internacional, los satélites en órbita baja, los satélites de navegación y el anillo geoestacionario, hasta que aparece la Luna. Vistos desde allí, los satélites más bajos están casi sobre la superficie de la Tierra.',
		orbits:
			'Las etiquetas indican desde qué porcentaje de la Tierra se ve un satélite a cada altura. A mayor altura, mayor superficie. Cuando la vista gira con la Tierra, el geoestacionario permanece sobre el mismo punto.',
		cover:
			'Una zona azul pasa sobre una ciudad. La superficie visible media sube del 0,4 % con un satélite al 11 % con 28 y al 87 % con 616. Los polos quedan fuera.',
		demand:
			'La cámara se acerca a una gran ciudad. Primero unas pocas personas comparten una conexión. A medida que se suman más, cada una recibe menos ancho de banda. Con más satélites aumenta el ancho de banda por persona, aunque la zona de cobertura sigue igual.',
		owners:
			'De nuevo todos los satélites del catálogo. Las redes de acceso a internet se iluminan una tras otra, cada una con su propia altura y patrón de órbitas.',
		spacecraft:
			'Un punto de luz se acerca y se convierte en una nave plana con un gran panel solar. Un pequeño telescopio en su costado se desmonta, capa por capa. Su interior es un modelo, porque el real no se ha publicado.',
		lasers:
			'Una línea fina une el telescopio con el de un segundo satélite muy lejano. Una señal la recorre y sigue hasta el siguiente satélite, y la vista se amplía hasta que una red de líneas así abarca la Tierra.',
		paths:
			'El Pacífico entre Taiwán y Los Ángeles. El cable submarino está en azul sobre el fondo marino. Por encima, una línea naranja sube a un satélite, va de satélite en satélite y baja al otro lado.',
		race: 'La luz recorre un tramo de fibra de vidrio y, a su lado, el espacio vacío, donde es más rápida. Luego dos señales salen de Taiwán en el mismo instante, una por el cable y otra por los satélites: primero a la velocidad real de la luz, luego 200 veces más despacio. Sus tiempos se miden hasta que ambas han llegado.',
		both: 'Aparecen todos los cables submarinos y los satélites alrededor de la Tierra. La cámara se acerca a un barco en alta mar, vuelve a los cables que unen los continentes y muestra de nuevo ambas redes.',
		message:
			'Un mensaje sale de un barco. En naranja sube a un satélite, pasa a un segundo y baja a una estación terrestre. En azul sigue la fibra por tierra, cruza un océano por un cable y llega a un servidor.',
		offline:
			'Los satélites y los cables se atenúan. Aparecen puntos que representan a las personas y se destacan las que no usan internet.',
		...DIVIDE_SCENES
	}
};
