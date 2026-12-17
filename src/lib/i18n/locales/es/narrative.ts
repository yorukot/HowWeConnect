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
		'traffic.lead': 'En {year}, se estima que el tráfico mundial de internet alcanzará',
		'traffic.figure': {
			one: '[[{value}]] zettabyte.',
			many: '[[{value}]] de zettabytes.',
			other: '[[{value}]] zettabytes.'
		},
		'question.lead': 'Pero ¿cuánto es un solo zettabyte?',
		'stack.this': 'Esto es un disco duro de 1 TB.',
		'stack.need': 'Harían falta mil millones de ellos para guardar un solo zettabyte.',
		'stack.count': '[[{count}]]',
		'stack.result': 'Apilados, se elevarían casi {distance} hacia el espacio.',
		'stack.just': 'Y eso es solo un zettabyte.',
		'multiply.by': 'Ahora multiplícalo por {value}.',
		'multiply.year': 'Es la cantidad estimada de datos transferidos por internet en {year}.',
		'second.figure': 'Casi [[{value}]] terabytes',
		'second.every': 'se transfieren cada segundo.',
		'sample.question': 'Pero ¿para qué usamos en realidad todos estos datos?',
		'sample.imagine': 'Imagina {amount} de descargas móviles en {year}.',
		'sample.unit': 'Cada disco representa ahora el {share} de esos datos.',
		'streaming.most': 'Casi dos tercios de esas descargas son streaming.',
		'streaming.share': '[[{share}]]',
		'streaming.demand': 'La mayor parte se ve bajo demanda.',
		'remaining.question': '¿Y los {amount} restantes?',
		'remaining.messaging': 'La mensajería supone solo el {share}.',
		'apps.question': 'Pero ¿qué apps generan todo este tráfico?',
		'apps.largest': 'Tres apps suman más de un tercio de las descargas de esta muestra.',
		'apps.share': '[[{share}]]',
		'companies.same': 'Muchas de estas apps pertenecen a la misma empresa.',
		'companies.largest':
			'Las apps de solo tres empresas suman casi la mitad de las descargas de esta muestra.',
		'companies.share': '[[{share}]]',
		'networks.home': 'Pero en casa la mezcla es distinta.',
		'networks.netflix': 'Netflix se lleva una parte mayor de las descargas por banda ancha fija.',
		'networks.social': 'Y las redes sociales, una parte mayor en las redes móviles.',
		'asking.seen': 'Hemos visto lo que viaja por internet.',
		'asking.who': 'Pero ¿quién la usa en realidad?',
		'people.imagine': 'Imagina el mundo como 100 personas.',
		'people.online': '{count} de ellas usan internet.',
		'people.offline': 'Las otras {rest} representan a unos {count} de personas.',
		'connections.alone': 'Pero las personas no están solas en la red.',
		'connections.unit': 'Cada disco representa ahora el {share} de las conexiones móviles del mundo.',
		'connections.machines': 'Alrededor del {share} pertenece a máquinas.',
		'quiet.question': 'Las máquinas son muchas. Pero ¿cuántos datos usan?',
		'quiet.cards': 'En Bélgica tenían alrededor del {share} de todas las tarjetas SIM en {year}.',
		'quiet.thousand': 'Ahora toma {amount} de los datos móviles de ese país.',
		'quiet.data': 'Las máquinas generaron solo unos {count} de ellos.',
		'pages.another': 'La web tiene máquinas de otro tipo.',
		'pages.unit': 'Cada disco representa ahora el {share} de las solicitudes de páginas web en una gran red.',
		'pages.bots': 'En {year}, los bots hicieron más de la mitad.',
		'pages.share': '[[{share}]]',
		'counting.depends': 'Pero depende de lo que se cuente.',
		'counting.files':
			'Si se cuenta cada archivo en lugar de cada página, la parte de los bots baja a alrededor del {share}.',
		'crawlers.question': '¿Y qué buscan los rastreadores de IA?',
		'crawlers.training':
			'En la misma red, {count} de cada {whole} solicitudes que hicieron fueron para entrenar modelos de IA.',
		'crawlers.asked': 'Solo {count} se hicieron porque alguien había hecho una pregunta.',
		'return.how': 'Pero ¿cómo llegan allí tus datos?',
		'connect.lead': 'Todo viaje por internet empieza con una conexión.',
		'local.ethernet': 'Una computadora de escritorio puede conectarse con un cable Ethernet.',
		'local.wifi': 'Un portátil puede llegar al mismo router por wifi.',
		'local.shared': 'Ambos pueden compartir la misma conexión a internet.',
		'cellular.another': 'Además del wifi, tu teléfono también puede conectarse por 4G o 5G.',
		'cellular.station': 'Su señal viaja por radio hasta una estación base cercana.',
		'cellular.physical': 'Incluso las redes inalámbricas dependen de infraestructura física.',
		'provider.lead': 'Tu proveedor de servicios de internet te conecta a una red mucho mayor.',
		'internet.single': 'Tu proveedor gestiona una red propia.',
		'internet.independent': 'Hay decenas de miles más, gestionadas por organizaciones distintas.',
		'internet.direct': 'Dos redes pueden conectarse directamente.',
		'internet.pairs': 'Pero conectar cada par exige demasiadas líneas: seis redes ya necesitan 15.',
		'internet.shared':
			'Por eso muchas se encuentran en un lugar compartido: un punto de intercambio de internet.',
		'internet.each': 'Allí, una conexión por red puede bastar para llegar a las demás.',
		'internet.together': 'Juntas forman internet.',
		'coast.cities': 'Redes de fibra de alta capacidad llevan los datos entre ciudades.',
		'coast.ocean': 'Pero aún queda un océano por cruzar.',
		'coast.how': '¿Cómo llegan tus datos al otro lado?',
		'crossing.beneath': 'La respuesta está bajo el océano.',
		'crossing.toucheng': 'Nuestro viaje sigue en Toucheng, en la costa noreste de Taiwán.',
		'crossing.station': 'Aquí, la señal deja la red terrestre.',
		'crossing.chamber': 'Desde esta cámara, el cable pasa bajo la playa hasta el mar.',
		'descent.deep': 'A miles de metros bajo la superficie, los cables llevan datos entre continentes.',
		'descent.expect': 'Cabría esperar que un cable que lleva tantos datos fuera enorme.',
		'descent.thin': 'Algunos cables de aguas profundas tienen apenas el grosor de una manguera de jardín.',
		'descent.layers': 'Cada capa tiene su función. Solo las fibras de vidrio del centro llevan datos.',
		'light.inside': 'Dentro de estas fibras, la información viaja como luz.',
		'light.speed': 'La luz recorre la fibra óptica a unos {speed} por segundo.',
		'light.example': 'La luz atraviesa {distance} de fibra en unos {time}.',
		'capacity.question': 'Pero ¿cuántos datos pueden viajar por un cable a la vez?',
		'capacity.multiple': 'Varias señales pueden viajar por la misma fibra al mismo tiempo.',
		'capacity.pair':
			'El cable desde Taiwán se diseñó para al menos {rate} por segundo en cada par de fibras.',
		'capacity.drives': 'A ese ritmo, un par podría llenar tres discos de 1 TB cada segundo.',
		'planet.one': 'Y esto es solo un cable.',
		'planet.hundreds': 'Hoy, cientos de cables submarinos conectan el mundo.',
		'planet.length': 'Juntos, los cables ya en servicio suman más de {distance}.',
		'planet.circle': 'Lo bastante para dar más de {trips} vueltas a la Tierra.',
		'records.longest':
			'Uno de estos sistemas de cable está diseñado para ser más largo que la circunferencia de la Tierra.',
		'records.countries': 'Un solo sistema de cable puede conectar decenas de países.',
		'above.question': 'Pero ¿y si estás a 35.000 pies sobre el océano?',
		'aloft.crossing': 'Estás cruzando el Pacífico.',
		'aloft.height': 'A más de diez kilómetros sobre el océano.',
		'aloft.online': 'Y, de algún modo, sigues conectado.',
		'onboard.starts': 'Empieza igual que en casa.',
		'onboard.wifi': 'Con wifi.',
		'radome.antenna': 'Sobre la cabina, una antena conecta este avión con el mundo exterior.',
		'towers.some': 'Algunos aviones se conectan directamente con torres en tierra.',
		'towers.phone': 'Como un teléfono. Pero estas antenas apuntan hacia arriba.',
		'towers.ocean': 'Pero en mar abierto no hay torres.',
		'relay.up': 'Así que miramos hacia arriba.',
		'relay.relays': 'El satélite retransmite tus datos a una estación terrestre.',
		'gateway.same': 'Desde aquí, tus datos viajan por la misma internet que exploramos antes.',
		'distance.stream': 'En un vuelo, puedes ver una película en streaming.',
		'distance.message': 'En otro, hasta un mensaje puede tardar segundos.',
		'distance.why': '¿Por qué?',
		'distance.low': 'Algunos satélites orbitan a cientos de kilómetros de la Tierra.',
		'distance.high': 'Otros orbitan a casi {height} de ella.',
		'distance.matters': 'Incluso a la velocidad de la luz, la distancia importa.',
		'distance.latency': 'La latencia es el tiempo que pasas esperando una respuesta.',
		'adrift.plane': 'Pero ¿y si no estás en un avión?',
		'adrift.nowhere': '¿Y si estás en medio de la nada?',
		'adrift.coast': 'A dos mil kilómetros de la costa más cercana.',
		'adrift.connected': 'Sigues conectado.',
		'mountains.fiber': 'Sin fibra.',
		'mountains.towers': 'Sin antenas de telefonía móvil.',
		'mountains.sky': 'Pero con una vista despejada del cielo.',
		'ice.even': 'Incluso en la Antártida.',
		'together.oceans': 'A través de los océanos.',
		'together.clouds': 'Por encima de las nubes.',
		'together.reach': 'Más allá del alcance de los cables.',
		'lookup.aircraft': 'Tu avión se mueve.',
		'lookup.satellite': 'El satélite también.',
		'lookup.many': 'Pero ¿cuántos satélites hacen falta para conectar el mundo?',
		'dots.closer': 'Mira más de cerca.',
		'dots.every': 'Cada punto representa un satélite.',
		'dots.navigate': 'Algunos nos ayudan a orientarnos.',
		'dots.watch': 'Algunos observan nuestro planeta.',
		'dots.connect': 'Otros nos conectan.',
		'heights.far': '¿A qué distancia está un satélite?',
		'heights.closer': 'La mayoría de los satélites que nos conectan están mucho más cerca de lo que crees.',
		'orbits.speed': 'Cuanto más alto vuela un satélite, más tarda en dar una vuelta a la Tierra.',
		'orbits.moving': 'Este satélite se mueve.',
		'orbits.still': 'Pero desde el suelo parece quieto.',
		'cover.small': 'Un solo satélite solo alcanza una pequeña parte de la Tierra.',
		'cover.leaves': 'Y no se queda allí.',
		'cover.gaps': 'Una órbita aún deja huecos.',
		'cover.together': 'Juntos forman una constelación.',
		'demand.why': 'Entonces, ¿por qué seguir lanzando más satélites?',
		'demand.reaching': 'Llegar a todos es solo la mitad del problema.',
		'demand.serving': 'Dar servicio a todos es la otra mitad.',
		'owners.thousands': 'Miles de satélites.',
		'owners.who': 'Pero ¿quién los opera?',
		'spacecraft.always': 'Los satélites no siempre necesitan enviar los datos de vuelta a la Tierra.',
		'spacecraft.other': 'Pueden comunicarse entre sí.',
		'lasers.using': 'Con láseres.',
		'paths.two': 'Dos caminos a través del mismo océano.',
		'race.which': '¿Qué camino es más rápido?',
		'race.glass': 'La luz viaja más despacio por el vidrio que por el espacio vacío.',
		'race.longer': '¿Puede un viaje más largo durar menos?',
		'race.real': 'A su velocidad real, la luz es demasiado rápida para verla.',
		'race.answer': 'Un camino más largo puede ser, aun así, más rápido.',
		'race.physics': 'Eso dice la física.',
		'race.more': 'En la internet real hay más que tener en cuenta.',
		'both.question': 'Si podemos construir una internet en el espacio, ¿por qué seguimos necesitando cables?',
		'both.reach': 'Los satélites llegan a lugares a los que los cables rara vez llegan.',
		'both.carry': 'Llegar a un lugar y llevar el tráfico de toda una región son retos distintos.',
		'both.share': '¿Cuánto de internet viaja realmente por el espacio?',
		'both.count': 'Es más fácil contar satélites que los datos que llevan.',
		'both.requests':
			'De cada {whole} solicitudes web que llegaron a Cloudflare en {year}, unas {count} vinieron de Starlink.',
		'message.both': 'Un solo mensaje puede viajar por ambos.',
		'offline.continents': 'Hemos conectado continentes.',
		'offline.oceans': 'Hemos conectado océanos.',
		'offline.sky': 'Incluso hemos conectado el cielo.',
		'offline.question': 'Entonces, ¿por qué {count} de personas siguen sin conexión?',
		...DIVIDE_CUES
	},
	scenes: {
		traffic: 'La Tierra, con tráfico que recorre los cables submarinos entre continentes.',
		question: 'La vista desciende del espacio al suelo en Taipéi, hasta un disco duro sobre un papel.',
		stack:
			'Los discos duros se apilan junto a una persona, un edificio de seis pisos, el Taipei 101, un avión comercial en crucero y la Estación Espacial Internacional, hasta que mil millones de ellos se elevan 19.990 kilómetros sobre la superficie: una vez y media el ancho de la Tierra.',
		multiply:
			'La pila de discos duros sigue creciendo, hasta más de nueve veces su altura, mientras la Tierra se encoge debajo hasta ser un pequeño disco. Termina en 9200 millones de discos, a 183.908 kilómetros de la superficie.',
		second:
			'La silueta de una persona está junto a bloques de discos duros. Cada bloque contiene 292 discos, y aparece uno nuevo cada segundo, hasta que hay doce.',
		sample:
			'La cámara se acerca a los bloques de discos duros. Cien discos salen del primer bloque y se alinean en un cuadrado de diez por diez. Los bloques se desvanecen.',
		streaming:
			'Sesenta y cuatro de los cien discos se elevan y se vuelven azules. Se dividen en cincuenta y siete para el streaming bajo demanda y siete para el streaming en vivo.',
		remaining:
			'Los otros treinta y seis discos se dividen en grupos: entrega de archivos, otro tráfico, juegos, videollamadas, navegación web, mensajería y llamadas de voz.',
		apps: 'Los discos se juntan y vuelven a ser de metal liso. Luego se separan de nuevo, esta vez en un grupo por app, y los tres mayores pasan al frente.',
		companies:
			'Los discos de Facebook, Instagram y WhatsApp se juntan y forman un solo grupo, Meta. Cada una de las demás apps toma el nombre de su empresa.',
		networks:
			'Los cien discos de las redes móviles se mueven a la izquierda. Otros cien, de la banda ancha fija, ocupan su lugar a la derecha. Las mismas apps se destacan en ambos lados.',
		asking: 'Ambos cuadrados se juntan y vuelven a ser simples discos duros. La cámara se acerca.',
		people:
			'Los discos se desvanecen. En su lugar llegan cien personas, fila por fila, en diez filas de diez. Las últimas veinticuatro palidecen y dan un paso atrás.',
		connections:
			'Las personas se van y vuelven cien discos. Se dividen en sesenta y cuatro para las conexiones de personas y treinta y seis para las máquinas, que se elevan y se vuelven ámbar.',
		quiet:
			'Los discos se juntan y se dividen de nuevo: cuarenta para las tarjetas SIM de máquinas y sesenta para las de personas. Luego cada disco se divide en diez bloques. De los mil bloques, tres se iluminan.',
		pages:
			'Los bloques vuelven a ser discos. Se dividen en cincuenta y siete para los bots y cuarenta y tres para las personas. Luego los bots se dividen en Googlebot, bots de IA y todos los demás.',
		counting:
			'Los cien discos de las páginas web se mueven a la izquierda. A la derecha, otros cien representan todos los archivos: treinta para los bots y setenta para las personas.',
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
			'Las líneas de la ciudad se elevan del mapa como un disco propio, y aparecen otros cinco discos a su lado. Dos se conectan directamente, luego todos, hasta que se cruzan 15 líneas. Estas dan paso a una línea de cada red hacia una pequeña sala en el centro. Allí, cada una tiene su propio puerto en un conmutador, y las señales pasan de una a otra. Al final, muchas más redes y salas las rodean.',
		coast:
			'Una línea de fibra sale de la ciudad y termina en una playa del Pacífico. La vista se eleva hasta que se ve todo el océano, con Taipéi a un lado y Los Ángeles al otro.',
		crossing:
			'Una sola línea azul crece a través del Pacífico, de Taiwán a California. La vista vuelve a una playa de Toucheng, donde la línea sale de un pequeño edificio, pasa bajo la arena y entra en el agua.',
		descent:
			'La vista se hunde a lo largo de la pendiente del fondo marino. La luz del día se apaga y, tras varios kilómetros, solo una lámpara ilumina el fondo. Sobre él hay un cable delgado, del grosor de un dedo. Su extremo se eleva y se corta. De fuera hacia dentro hay plástico, cobre, alambres de acero, un tubo de acero y fibras de vidrio. Luego se separan deslizándose.',
		light:
			'Una fibra de vidrio llena la vista. Pulsos de luz recorren su núcleo y lo siguen por una curva suave. La vista se eleva a lo largo del cable hasta que se ve todo el Pacífico. Un pulso cruza el océano en un instante, y luego otra vez cien veces más lento.',
		capacity:
			'De vuelta en la fibra, cuatro señales de cuatro colores llegan desde cuatro direcciones. Entran en una fibra en el mismo instante, se superponen en su núcleo y se separan de nuevo en el otro extremo. Se une una segunda fibra, con luz en sentido contrario, y las dos forman un par. Junto al cable abierto, tres discos duros se llenan de azul.',
		planet:
			'El globo gira despacio desde el Pacífico, sobre Asia y África, hasta el Atlántico. Por el camino aparecen los cables de todos los océanos, región por región. Luego todos se elevan del suelo, dan treinta y siete vueltas al ecuador y vuelven a su lugar.',
		records:
			'Los demás cables se retiran. Un sistema crece alrededor de África, hacia Europa y hacia Asia meridional. Su longitud se extiende a lo largo del ecuador. Da una vuelta y luego continúa junto a su propio comienzo. Después se iluminan los países que conecta, y se nombran cuatro de ellos.',
		above:
			'De nuevo el Pacífico, con todos los cables en líneas tenues. Un pequeño avión vuela alto sobre el agua entre Asia y América.',
		aloft:
			'La vista desciende del espacio hacia el pequeño avión, a través del aire enrarecido y entre nubes, hasta que un gran avión de pasajeros llena la imagen. Vuela nivelado sobre el océano. La vista se desplaza por su costado hasta una ventanilla.',
		onboard:
			'Tras la ventanilla, un teléfono envía un mensaje. La pared, el techo y el fuselaje del avión se retiran. Una señal azul salta a una caja sobre el techo de la cabina, sigue un cable hasta equipos bajo el piso y sube a lo alto del fuselaje.',
		radome:
			'En lo alto del avión, una cubierta blanca se levanta. Debajo, la antena se separa en sus capas. Gira y se inclina hacia el cielo.',
		towers:
			'Otro avión vuela sobre tierra. Una antena en su panza se comunica con una torre, luego con la siguiente. La costa pasa por debajo, la última torre queda atrás y la conexión termina.',
		relay:
			'La señal sale de la antena hacia el cielo. La vista la sigue durante decenas de miles de kilómetros, hasta un satélite con largas alas solares, y luego de vuelta hacia la Tierra.',
		gateway:
			'Una gran antena parabólica en tierra recibe la señal. Esta continúa por fibra óptica hasta un servidor y vuelve por el mismo camino al teléfono. Al final, todo el trayecto aparece ante la Tierra.',
		distance:
			'Dos aviones y dos satélites, uno en órbita baja y otro muy por encima, a sus distancias reales. Dos señales parten en el mismo instante. Una vuelve casi enseguida, la otra medio segundo después.',
		adrift:
			'La vista desciende entre las nubes hasta un océano vacío. Aparece un portacontenedores, pequeño entre las olas. Sobre su puente, una antena satelital está bajo una cúpula blanca.',
		mountains:
			'Desde el barco, la vista sube al espacio y vuelve a unas montañas nevadas. Una cabaña de madera solitaria tiene una antena plana en un mástil. Un cable va de ella a un router y a un portátil en el interior.',
		ice: 'La vista sube de nuevo y baja a la llanura blanca de la Antártida. Una estación de investigación se alza sobre patas en la nieve, con una antena bajo una cúpula a su lado.',
		together:
			'La Tierra, con marcas en el avión, el barco, la cabaña y la estación. Aparecen uno tras otro sus enlaces con los satélites, las estaciones terrestres, la fibra en tierra y los cables submarinos.',
		lookup:
			'El avión y el satélite que le da servicio se mueven. Un segundo satélite asciende y toma el relevo. Luego aparecen más satélites, hasta rodear toda la Tierra.',
		dots: 'La vista se queda en la Tierra mientras su entorno pasa del papel al espacio oscuro. Miles de finos puntos de luz la rodean. Grupos de ellos se iluminan por turnos: navegación, observación de la Tierra, comunicaciones. Los últimos toman un color: llevan internet.',
		heights:
			'La vista empieza junto a un avión comercial a once kilómetros del suelo y sube en línea recta. Pasa uno tras otro la Estación Espacial Internacional, los satélites en órbita baja, los satélites de navegación y el anillo geoestacionario, hasta que aparece la Luna. Vistos desde allí, los satélites más bajos están casi sobre la superficie de la Tierra.',
		orbits:
			'Satélites en órbitas baja, media y geoestacionaria giran alrededor de la Tierra en rotación, a sus velocidades relativas reales. Luego la vista empieza a girar con la Tierra. El suelo queda quieto, y también el satélite geoestacionario sobre él, mientras todos los demás siguen moviéndose.',
		cover:
			'Un satélite se mueve sobre la Tierra y, con él, la zona del suelo que puede verlo. Pasa sobre un lugar y vuelve a dejarlo. Más satélites lo siguen en la misma órbita y se relevan unos a otros. Luego se añaden más órbitas, hasta que las zonas se cierran en una sola alrededor de la Tierra.',
		demand:
			'La vista se desplaza a una gran ciudad. Unas pocas personas comparten una conexión, luego muchas más, y cada una recibe menos. La zona cubierta no cambia. Más satélites vuelven a dar un poco más a cada una.',
		owners:
			'De nuevo todos los satélites del catálogo. Las redes de acceso a internet se iluminan una tras otra, cada una con su propia altura y patrón de órbitas.',
		spacecraft:
			'Un punto de luz se acerca y se convierte en una nave plana con un gran panel solar. Un pequeño telescopio en su costado se desmonta, capa por capa. Su interior es un modelo, porque el real no se ha publicado.',
		lasers:
			'Una línea fina une el telescopio con el de un segundo satélite muy lejano. Una señal la recorre y sigue hasta el siguiente satélite, y la vista se amplía hasta que una red de líneas así abarca la Tierra.',
		paths:
			'El Pacífico entre Taiwán y Los Ángeles. El cable submarino está en azul sobre el fondo marino. Por encima, una línea naranja sube a un satélite, va de satélite en satélite y baja al otro lado.',
		race: 'La luz recorre un tramo de fibra de vidrio y, a su lado, el espacio vacío, donde es más rápida. Luego dos señales salen de Taiwán en el mismo instante, una por el cable y otra por los satélites: primero a la velocidad real de la luz, luego 200 veces más despacio. Sus tiempos se miden hasta que ambas han llegado.',
		both: 'Todos los cables submarinos y los satélites aparecen juntos alrededor de la Tierra. La vista visita un barco lejos de cualquier costa, vuelve a los cables entre los continentes y luego muestra ambos a la vez.',
		message:
			'Un mensaje sale de un barco. En naranja sube a un satélite, pasa a un segundo y baja a una estación terrestre. En azul sigue la fibra por tierra, cruza un océano por un cable y llega a un servidor.',
		offline:
			'Los cables, las estaciones terrestres y los satélites se desvanecen, y solo queda la Tierra. Aparecen puntos de personas donde vive gente. Destacan quienes no están conectados.',
		...DIVIDE_SCENES
	}
};
