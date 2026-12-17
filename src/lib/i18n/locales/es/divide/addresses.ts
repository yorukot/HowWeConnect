/**
 * Spanish text of Part 08, Scene 05, "4,294,967,296". Keys and placeholders are those of
 * `en/divide/addresses.ts`.
 */
import type { InfoSection, Plural } from '../../../types';
import type { cues as enCues, scenes as enScenes, ui as enUi } from '../../en/divide/addresses';

export const ui = {
	// Numbers beside the picture.
	'addresses.figure.placed': 'Direcciones en la curva',
	'addresses.figure.not-public': 'No destinadas al uso público',
	'addresses.figure.not-public-share': 'Proporción de todas las direcciones IPv4',
	'addresses.figure.given': 'Bloques /8 entregados por la IANA',
	'addresses.figure.registry-arin': 'ARIN, América del Norte',
	'addresses.figure.registry-ripencc': 'RIPE NCC, Europa, Oriente Medio, Asia central',
	'addresses.figure.registry-apnic': 'APNIC, Asia y el Pacífico',
	'addresses.figure.registry-lacnic': 'LACNIC, América Latina y el Caribe',
	'addresses.figure.registry-afrinic': 'AFRINIC, África',
	'addresses.figure.us': 'Registradas a titulares de Estados Unidos',
	'addresses.figure.us-share': 'Proporción de todas las direcciones registradas',
	'addresses.figure.dod': 'Departamento de Defensa de EE. UU., varios registros',
	'addresses.figure.apple': 'Apple Inc., todos sus registros',
	'addresses.figure.vn': 'Vietnam, todos los titulares',
	'addresses.figure.four': 'Pakistán, Nigeria, Bangladés y Etiopía, todos los titulares',
	'addresses.figure.amazon': 'Amazon, al menos (dos registros de titular)',
	'addresses.figure.gb': 'Reino Unido, todos los titulares',
	'addresses.figure.free': 'Aún libres en los registros',
	'addresses.figure.private': 'Direcciones privadas, reutilizadas en todas las redes',
	'addresses.figure.spaces': 'Espacios IPv4 completos en el cuadrado',
	'addresses.figure.v6-world': 'Mundo: usuarios de internet capaces de usar IPv6',
	// Names in the picture.
	'networks.addresses-first': '0.0.0.0',
	'networks.addresses-last': '255.255.255.255',
	'networks.addresses-public': 'Para uso público',
	'networks.addresses-multicast': 'Multidifusión',
	'networks.addresses-future': 'Reservadas para uso futuro',
	'networks.addresses-private': 'Redes privadas',
	'networks.addresses-loopback': 'Loopback',
	'networks.addresses-this': '“Esta red”',
	'networks.addresses-shared': 'Compartidas por NAT de operador',
	'networks.addresses-legacy': 'A organizaciones individuales',
	'networks.addresses-arin': 'ARIN',
	'networks.addresses-ripencc': 'RIPE NCC',
	'networks.addresses-apnic': 'APNIC',
	'networks.addresses-lacnic': 'LACNIC',
	'networks.addresses-afrinic': 'AFRINIC',
	'networks.addresses-us': 'Estados Unidos',
	'networks.addresses-dod': 'Departamento de Defensa de EE. UU.',
	'networks.addresses-apple': 'Apple, {addrAppleBlock}',
	'networks.addresses-vn': 'Vietnam, todos sus bloques juntos',
	'networks.addresses-four': 'Pakistán, Nigeria, Bangladés, Etiopía, juntos',
	'networks.addresses-amazon': 'Amazon',
	'networks.addresses-gb': 'Reino Unido',
	'networks.addresses-out-arin': 'ARIN: reserva agotada, {addrOutArinYear}',
	'networks.addresses-out-ripencc': 'RIPE NCC: última asignación, {addrOutRipenccOutYear}',
	'networks.addresses-out-apnic': 'APNIC: racionamiento desde {addrOutApnicYear}',
	'networks.addresses-out-lacnic': 'LACNIC: último bloque reservado, {addrOutLacnicOutYear}',
	'networks.addresses-out-afrinic': 'AFRINIC: racionamiento desde {addrOutAfrinic1Year}',
	'networks.illustrative-addresses-home': 'Una red doméstica,\ninventada para la imagen',
	'networks.addresses-device-0': 'Router, 192.168.1.1',
	'networks.addresses-device-1': 'Portátil',
	'networks.addresses-device-2': 'Teléfono',
	'networks.addresses-device-3': 'Televisor',
	'networks.addresses-v4': 'Todo IPv4',
	'networks.addresses-v6-fr': 'Francia {addrV6Fr}',
	'networks.addresses-v6-in': 'India {addrV6In}',
	'networks.addresses-v6-tw': 'Taiwán {addrV6Tw}',
	'networks.addresses-v6-ng': 'Nigeria {addrV6Ng}',
	'networks.addresses-v6-et': 'Etiopía {addrV6Et}',
	'networks.addresses-v6-ru': 'Rusia: pocas muestras',
	// The legend of the countries.
	'atlas.ipv6.title': 'Usuarios de internet que pueden usar IPv6',
	'atlas.ipv6.unit': '{value} %',
	'atlas.ipv6.few': 'Pocas muestras',
	'atlas.ipv6.note': '(C) APNIC Pty/Ltd'
} satisfies Partial<Record<keyof typeof enUi, string | Plural>>;

export const cues = {
	'addresses.need':
		'Las redes necesitan direcciones para alcanzarse unas a otras. Cada dispositivo de una red tiene una.',
	'addresses.count': '[[{addrTotal}]]',
	'addresses.exist': 'Esa es la cantidad de direcciones IPv4 que existen.',
	'addresses.curve':
		'Aquí están las {addrPower32}, en una sola línea que se pliega por el cuadrado. Las direcciones vecinas quedan juntas, así que cada bloque de {addrBlock} es un cuadrado.',
	'addresses.public': 'Y no todas están disponibles para uso público.',
	'addresses.reserved':
		'El {addrNotPublicShare} está reservado: para redes privadas, para multidifusión, para que una computadora se alcance a sí misma, para el futuro.',
	'addresses.history':
		'De {addrHistoryFirst} a {addrHistoryLast}, la IANA repartió el espacio en bloques de {addrBlock}: primero a organizaciones individuales, luego a cinco registros regionales.',
	'addresses.registries':
		'Hoy los registros lo administran para sus regiones y lo registran a redes de allí. Registrado no significa usado.',
	'addresses.uneven': 'Estas direcciones no se repartieron por igual.',
	'addresses.us':
		'Los titulares de Estados Unidos tienen el {addrUsShare} de todas las direcciones registradas: {addrUsPerPerson} por cada persona de allí, frente a {addrWorldPerPerson} por persona en el mundo.',
	'addresses.dod':
		'El Departamento de Defensa de EE. UU., por sí solo y en varios registros, tiene {addrDod}. Solo Estados Unidos y China tienen más.',
	'addresses.question': '¿Puede una empresa tener más direcciones IPv4 que un país entero?',
	'addresses.apple':
		'El único bloque de Apple, {addrAppleBlock}, contiene algo más de direcciones que todos los titulares de Vietnam juntos, un país de {addrVnPeople} de habitantes.',
	'addresses.four':
		'También es más que todo lo registrado en Pakistán, Nigeria, Bangladés y Etiopía, donde viven {addrFourPeople} de personas.',
	'addresses.amazon':
		'Amazon tiene al menos {addrAmazonLarge}: más que todas las organizaciones del Reino Unido juntas.',
	'addresses.out': '¿Qué pasa cuando se agotan las direcciones disponibles?',
	'addresses.pools':
		'La IANA entregó sus últimos bloques el {addrOutIana}. Luego los registros racionaron los suyos, desde el {addrOutFirst}; el último registro reservó su último bloque el {addrOutLast}.',
	'addresses.sharing': 'La red sigue funcionando porque las direcciones se comparten.',
	'addresses.nat':
		'Dentro de un hogar, los dispositivos toman direcciones privadas como estas, que cada hogar reutiliza. El router les permite a todos llegar a internet a través de una sola dirección pública.',
	'addresses.v6': 'IPv6 nos da {addrV6Bits} bits.',
	'addresses.v6-96':
		'Todo este cuadrado, todo IPv4, tiene el tamaño de un pequeño bloque de IPv6, un {addrP96}.',
	'addresses.v6-80': 'Un {addrP80} contiene {addrV80Spaces} cuadrados como este.',
	'addresses.v6-64':
		'Un {addrP64}, el bloque habitual para una sola red, contiene {addrV64Power} direcciones: {addrV64Spaces} veces todo IPv4.',
	'addresses.v6-all': 'Todo IPv6: {addrV6Power}, o {addrV6Total} direcciones.',
	'addresses.v6-handed': 'Hasta ahora, los registros han entregado el {addrV6Handed} de ellas.',
	'addresses.v6-imagine': 'La diferencia es difícil de imaginar.',
	'addresses.transition': 'La transición sigue en curso.',
	'addresses.capable':
		'En los {addrV6Days} días hasta el {addrV6End}, el {addrV6World} de los usuarios de internet que midió APNIC Labs podía usar IPv6.',
	'addresses.nobody': 'Y una dirección, por muchas que haya, no conecta a nadie.'
} satisfies Partial<Record<keyof typeof enCues, string | Plural>>;

export const scenes = {
	ipv4: 'La cámara pasa de la Tierra a un cuadrado que está en el espacio a su lado. Una línea llena el cuadrado desde su esquina superior izquierda, plegándose de un lado a otro, mientras un contador sube hasta el número de todas las direcciones IPv4. Luego la línea se dibuja en trazo grueso, a través de una cuadrícula de cuadrados más pequeños, cada uno un bloque de direcciones.',
	reserved:
		'El cuadrado toma colores según para qué son las direcciones. La mayor parte es para uso público. Un cuadrado grande arriba, a la derecha del centro, es multidifusión, y el de al lado, en la esquina, está reservado para uso futuro. Cuadrados más pequeños son redes privadas, loopback y “esta red”.',
	registries:
		'Los bloques del cuadrado se llenan en el orden en que la IANA los entregó, desde comienzos de los años noventa hasta que la IANA se quedó sin direcciones, primero en gris para organizaciones individuales y luego en los colores de los cinco registros regionales. Después el cuadrado muestra qué registro administra hoy cada parte.',
	uneven:
		'Todo lo registrado a titulares de Estados Unidos destaca en azul, una gran parte del cuadrado. Dentro, bloques enteros y muchos trozos más pequeños del Departamento de Defensa de EE. UU. se oscurecen.',
	holders:
		'El único bloque de Apple destaca como un cuadrado. Los muchos bloques pequeños de Vietnam se iluminan, dispersos por el cuadrado, y junto al bloque de Apple se reúnen en un solo cuadrado del mismo número de direcciones, casi igual de grande. Luego lo mismo para Pakistán, Nigeria, Bangladés y Etiopía juntos: un cuadrado más pequeño. Luego los bloques de Amazon junto a los del Reino Unido.',
	exhaustion:
		'Se perfilan los cinco últimos bloques que entregó la IANA, uno para cada registro, con el año en que cada uno empezó a racionar o entregó sus últimas direcciones. Se iluminan las pocas direcciones que siguen libres. Luego se iluminan los rangos privados y la cámara se acerca a uno de ellos, hasta las direcciones individuales de una red doméstica: un router y tres dispositivos.',
	ipv6: 'El cuadrado de todas las direcciones IPv4 se encoge en la esquina de un cuadrado mayor, un bloque de IPv6, y luego en otros cada vez mayores, hasta llegar a todo IPv6, donde un espacio IPv4 es demasiado pequeño para verse.',
	'ipv6-adoption':
		'La cámara vuelve a la Tierra, donde los países se colorean según la proporción de sus usuarios de internet que pueden usar IPv6: alta en Francia y la India, baja en gran parte de África. Luego los colores se desvanecen y vuelven a estar las personas del mundo.'
} satisfies Partial<Record<keyof typeof enScenes, string>>;

export const info: readonly InfoSection[] = [
	{
		id: 'divide-addresses',
		title: 'El mapa de todas las direcciones IPv4',
		blocks: [
			{
				p: 'Una dirección IPv4 es un número de {addrBits} bits, que suele escribirse como cuatro números de 0 a 255. Hay {addrPower32}: {addrTotal}.'
			},
			{
				p: 'El cuadrado las contiene todas, una posición para cada una, sobre una curva de Hilbert de orden {addrOrder}: una línea que recorre {addrSide} × {addrSide} posiciones sin saltar nunca. La dirección leída como número entero es la posición a lo largo de la línea. 0.0.0.0 está arriba a la izquierda, 255.255.255.255 arriba a la derecha. Como la línea nunca salta, un bloque de direcciones que comparten sus primeros bits es una forma compacta: un bloque de {addrBlock} (un /8) es un cuadrado, y también lo es todo bloque cuyo prefijo tiene un número par de bits. Los bloques con un número impar son dos cuadrados uno junto al otro.'
			},
			{
				p: 'No se guarda ninguna dirección. Dónde está cada dirección se deduce por aritmética, y la página lo comprueba con puntos de prueba de nuestro trabajo con los datos. Los colores proceden de una tabla de los registros con un valor por cada bloque de {addrCell} direcciones (un /16), el cuadrado más pequeño que se ve de lejos. Dentro de ese cuadrado, la tabla dice cuántas direcciones corresponden a cada tipo, registro o país, pero no dónde están; las proporciones dentro de un cuadrado se dibujan como una parte de él rellenada en el orden de la curva.'
			}
		]
	},
	{
		id: 'divide-addresses-kinds',
		title: 'Para qué son las direcciones',
		blocks: [
			{
				p: 'La IANA mantiene un registro de direcciones con fines especiales, fijados por estándares (RFC). Donde se solapan, cuenta la entrada más específica. Añadimos los bloques /8 que reserva la propia tabla de la IANA: multidifusión y la antigua clase E. [Registro de fines especiales de la IANA](source:iana-ipv4-special-registry). [Espacio de direcciones IPv4 de la IANA](source:iana-ipv4-address-space).'
			},
			{
				table: [
					['Multidifusión, 224.0.0.0/4: un emisor, muchos receptores', '{addrMulticast}'],
					['Reservadas para uso futuro, 240.0.0.0/4 (antigua clase E)', '{addrFuture}'],
					['Redes privadas: 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16', '{addrPrivate}'],
					['“Esta red”, 0.0.0.0/8', '{addrThisNetwork}'],
					['Loopback, 127.0.0.0/8: una computadora que se alcanza a sí misma', '{addrLoopback}'],
					['Compartidas por NAT de operador, 100.64.0.0/10', '{addrShared}'],
					['Enlace local, 169.254.0.0/16', '{addrLinkLocal}'],
					['Documentación y pruebas de rendimiento', '{addrDocumentation}'],
					['Todas las no destinadas al uso público', '{addrNotPublic}']
				]
			},
			{
				p: 'Eso es el {addrNotPublicShare} de todas las direcciones. El resto, {addrRegistered} registradas a titulares y algunas más que guardan los registros ({addrRirReserved} reservadas, {addrFree} libres) y la IANA ({addrIanaHeld}), es para uso público. Público no significa usado: ninguna fuente cuenta las direcciones que están en uso.'
			},
			{
				sources: ['iana-ipv4-special-registry', 'iana-ipv4-address-space']
			}
		]
	},
	{
		id: 'divide-addresses-history',
		title: 'Cómo se repartió el espacio',
		blocks: [
			{
				p: 'La IANA repartió el espacio en bloques /8 de {addrBlock} direcciones. Su tabla da a cada bloque una fecha de {addrHistoryFirst} a {addrHistoryLast}. {addrLegacy} bloques salieron antes de que existieran los registros regionales, a organizaciones individuales o para ellas; la mayoría los administra hoy un registro. {addrToRegistries} fueron a los cinco registros. {addrReservedBlocks} están reservados. [Espacio de direcciones IPv4 de la IANA](source:iana-ipv4-address-space).'
			},
			{
				p: 'La imagen de la historia usa las fechas de la IANA. Para los bloques más antiguos, la fecha de la tabla de la IANA puede ser posterior al primer uso del bloque. Las fechas de los propios registros tampoco son una historia limpia: tras una transferencia pueden ser la fecha de la transferencia.'
			},
			{
				p: 'Lo que administran hoy los registros, al {addrDate}, contado a partir de sus archivos publicados. Registrado significa adjudicado o asignado a un titular. [ARIN](source:arin-delegated-extended-2026-12-16), [RIPE NCC](source:ripencc-delegated-extended-2026-12-16), [APNIC](source:apnic-delegated-extended-2026-12-16), [LACNIC](source:lacnic-delegated-extended-2026-12-16), [AFRINIC](source:afrinic-delegated-extended-2026-12-16).'
			},
			{
				table: [
					['ARIN, América del Norte', '{addrRegistryArin}'],
					['RIPE NCC, Europa, Oriente Medio y Asia central', '{addrRegistryRipencc}'],
					['APNIC, Asia y el Pacífico', '{addrRegistryApnic}'],
					['LACNIC, América Latina y el Caribe', '{addrRegistryLacnic}'],
					['AFRINIC, África', '{addrRegistryAfrinic}']
				]
			},
			{
				p: 'De lejos, cada bloque de {addrCell} direcciones toma el color del registro que administra la mayor parte de él.'
			},
			{
				sources: [
					'arin-delegated-extended-2026-12-16',
					'ripencc-delegated-extended-2026-12-16',
					'apnic-delegated-extended-2026-12-16',
					'lacnic-delegated-extended-2026-12-16',
					'afrinic-delegated-extended-2026-12-16'
				]
			}
		]
	},
	{
		id: 'divide-addresses-uneven',
		title: 'Registradas por país',
		blocks: [
			{
				p: 'Cada entrada de un registro regional nombra el país de su titular. Sumamos las direcciones registradas de cada país: {addrCountries} economías tienen alguna. Los titulares de Estados Unidos tienen {addrUs}, el {addrUsShare} de todas las direcciones registradas. Por persona son {addrUsPerPerson}; en el mundo, {addrWorldPerPerson}, con la población de 2026 de las Naciones Unidas. [UN World Population Prospects 2024](source:un-wpp-2024-countries).'
			},
			{
				p: 'El país es donde está registrado el titular. No es donde se usan las direcciones, ni donde están las personas que las usan. Muchas personas en Nigeria llegan a internet a través de direcciones registradas en otros lugares, y muchas comparten una dirección. Una economía muy pequeña puede tener muchas direcciones por persona porque hay empresas registradas allí; las Seychelles son un ejemplo, así que no mostramos valores por persona para esos lugares.'
			},
			{
				p: 'El Departamento de Defensa de EE. UU. (varios registros): ARIN los archiva bajo un mismo identificador de titular, con registros de cuatro registrantes, DNIC (el centro de información de redes del Departamento), HEADQU-3 (el Ejército), NNICN-1 (la Armada) y UNOC (el Cuerpo de Marines). Juntos tienen {addrDod} direcciones, entre ellas {addrDodWhole} bloques /8 enteros. Solo Estados Unidos en su conjunto y China tienen más; eso sigue siendo cierto si solo se cuentan los registros del propio DNIC. Comprobamos {addrDodChecked} de los registros uno por uno en el servicio de consulta de los registros (RDAP), entre ellos todos los bloques enteros. [Consultas RDAP](source:rir-rdap-2026-12-17).'
			},
			{
				sources: ['un-wpp-2024-countries', 'rir-rdap-2026-12-17']
			}
		]
	},
	{
		id: 'divide-addresses-holders',
		title: 'Una empresa y países enteros',
		blocks: [
			{
				p: 'Los archivos de los registros dan a cada registro un identificador opaco. Según su formato, todos los registros con el mismo identificador están registrados al mismo titular. Sumamos las direcciones de cada identificador y consultamos los {addrHoldersChecked} mayores en el servicio de consulta de los registros (RDAP): el registro más grande, cada registro de un bloque /8 entero y algunos más al azar. Solo se nombra a un titular donde todas las muestras coinciden o, como en el caso del Departamento de Defensa, donde nombran partes de una misma organización. Los totales por país salen de los mismos archivos del mismo día, así que ambos lados son “registrado” y nada más.'
			},
			{
				table: [
					['Apple Inc., {addrAppleBlock} y bloques pequeños, todos sus registros comprobados', '{addrApple}'],
					['Todos los titulares de Vietnam', '{addrVn}'],
					['Todos los titulares de Pakistán, Nigeria, Bangladés y Etiopía', '{addrFour}'],
					['Amazon, dos registros de titular en ARIN, como mínimo', '{addrAmazon}'],
					['Todos los titulares del Reino Unido', '{addrGb}']
				]
			},
			{
				p: 'Los bloques de Vietnam, y luego los de las cuatro economías, están dispersos por el cuadrado; la imagen también los reúne en un solo cuadrado de igual número de direcciones junto al bloque de Apple. Su tamaño es real; su lugar no significa nada.'
			},
			{
				p: 'La ventaja de Apple sobre Vietnam es estrecha, {addrAppleMore} direcciones, y es cierta para los archivos del {addrDate}. El valor de Amazon es un límite inferior: no se suman otros registros de Amazon, tampoco en otros registros regionales. Las direcciones de Amazon dan servicio a clientes de muchos países.'
			},
			{
				p: 'Algunos bloques antiguos famosos han cambiado de manos. El bloque 3.0.0.0/8 de General Electric es hoy de Amazon, igual que grandes partes de los bloques del MIT, DuPont, Merck y el Servicio Postal de EE. UU. Solo nombramos titulares que los registros nombran hoy. [Registros de transferencias](source:rir-transfer-logs-2026-12-17).'
			},
			{
				sources: ['rir-transfer-logs-2026-12-17']
			}
		]
	},
	{
		id: 'divide-addresses-exhaustion',
		title: 'Agotamiento y uso compartido',
		blocks: [
			{
				p: 'La reserva libre de la IANA quedó vacía el {addrOutIana}, cuando entregó sus cinco últimos bloques, uno a cada registro. [NRO](source:nro-2011-ipv4-free-pool-depleted). Después, cada registro llegó a sus propios límites, tal como cada uno los anunció:'
			},
			{
				table: [
					['APNIC llega a su último /8; como máximo un /22 por miembro', '{addrOutApnic}'],
					['RIPE NCC empieza con su último /8', '{addrOutRipenccLast}'],
					['LACNIC llega a su último /10', '{addrOutLacnicLast}'],
					['ARIN entrega las últimas direcciones de su reserva libre', '{addrOutArin}'],
					['AFRINIC, fase 1 de agotamiento', '{addrOutAfrinic1}'],
					['RIPE NCC hace su última asignación de un /22', '{addrOutRipenccOut}'],
					['AFRINIC, fase 2 de agotamiento', '{addrOutAfrinic2}'],
					['LACNIC reserva su último bloque', '{addrOutLacnicOut}']
				]
			},
			{
				p: 'Fuentes: [APNIC](source:apnic-2011-final-8), [RIPE NCC 2012](source:ripencc-2012-last-8), [LACNIC 2014](source:lacnic-2014-last-10), [ARIN](source:arin-2015-free-pool-zero), [AFRINIC](source:afrinic-ipv4-exhaustion-page), [RIPE NCC 2019](source:ripencc-2019-run-out), [LACNIC 2020](source:lacnic-2020-last-block). Racionar no significó llegar a cero: el {addrDate}, los registros aún listaban {addrFree} direcciones como libres, el {addrFreeShare} del total. Hoy las direcciones circulan sobre todo por transferencias entre titulares. [Geoff Huston, 2026](source:huston-ip-addresses-2025).'
			},
			{
				p: 'Muchos dispositivos comparten una dirección pública mediante traducción de direcciones de red (NAT). Los rangos privados ({addrPrivate} direcciones) se reutilizan en cada hogar y oficina; el rango compartido {addrSharedPrefix} se reutiliza dentro de las redes de los proveedores. La red doméstica de la imagen, {addrHomeNetwork}, su router y sus tres dispositivos, es inventada.'
			},
			{
				sources: [
					'nro-2011-ipv4-free-pool-depleted',
					'apnic-2011-final-8',
					'ripencc-2012-last-8',
					'lacnic-2014-last-10',
					'arin-2015-free-pool-zero',
					'afrinic-ipv4-exhaustion-page',
					'ripencc-2019-run-out',
					'lacnic-2020-last-block',
					'huston-ip-addresses-2025'
				]
			}
		]
	},
	{
		id: 'divide-addresses-ipv6',
		title: 'La escala de IPv6',
		blocks: [
			{
				p: 'Una dirección IPv6 tiene {addrV6Bits} bits. Hay {addrV6Power}: {addrV6Total}. Eso es {addrV6SpacesPower} = {addrV6Spaces} veces todo IPv4. Todas las cifras de aquí son exactas; la página las calcula con números enteros de cualquier longitud.'
			},
			{
				p: 'Un bloque de IPv6 se nombra por cuántos bits están fijados. Un {addrP96} deja {addrBits} bits libres: tantas direcciones como todo IPv4. Un {addrP80} contiene {addrV80Spaces} espacios así. Un {addrP64} contiene {addrV64Power} = {addrV64} direcciones, {addrV64Spaces} veces todo IPv4; una sola red suele recibir un {addrP64}, por pocos dispositivos que tenga.'
			},
			{
				p: 'La imagen no puede dibujar esto: a partir de un {addrP80}, un espacio IPv4 entero es más pequeño que un píxel. Muestra los pasos que puede y nombra los demás.'
			},
			{
				p: 'No toda dirección se puede usar. Las direcciones unicast globales solo proceden de {addrV6Unicast}, un octavo del espacio. Los registros han registrado a titulares el {addrV6Handed} de todo IPv6, contado a partir de sus archivos del {addrDate}. [Espacio de direcciones IPv6 de la IANA](source:iana-ipv6-address-space). Eso es asignación, no uso: un registro grande no dice nada de cuántas personas llegan a internet por IPv6.'
			},
			{
				sources: ['iana-ipv6-address-space']
			}
		]
	},
	{
		id: 'divide-addresses-adoption',
		title: 'Quién puede usar IPv6',
		blocks: [
			{
				p: 'APNIC Labs coloca una pequeña prueba en anuncios en línea, millones cada día. El navegador descarga objetos de prueba. “Capaz de usar IPv6” es la proporción de usuarios probados cuyo navegador descargó un objeto que solo existe por IPv6. Los resultados por economía se ponderan con la estimación de usuarios de internet de APNIC, así que el valor mundial, {addrV6World}, es una estimación para los usuarios de internet, no para toda la población, ni una proporción del tráfico. [Cómo mide APNIC](source:apnic-ipv6-method-2025).'
			},
			{
				p: 'El mapa usa los {addrV6Days} días del {addrV6Start} al {addrV6End}. En los días siguientes, la medición de China se rompió: su proporción cayó bruscamente durante dos semanas mientras su muestra seguía siendo grande, algo que no podemos explicar. La siguiente ventana de igual duración da {addrV6Later} para el mundo. [APNIC Labs](source:apnic-labs-ipv6-2026-11-15).'
			},
			{
				p: '{addrV6LowSample} de las {addrV6Economies} economías tuvieron en la ventana demasiado pocas muestras para ser fiables, y Rusia solo tuvo {addrV6RussiaSamples} para su gran población; están marcadas como inciertas. Donde APNIC no tiene valor, el mapa muestra que no hay datos, no un cero.'
			},
			{
				p: 'Datos: {addrV6Attribution}, se permite la reutilización citando la fuente.'
			},
			{
				sources: ['apnic-ipv6-method-2025', 'apnic-labs-ipv6-2026-11-15', 'apnic-labs-ipv6-2026-12-15']
			}
		]
	},
	{
		id: 'divide-addresses-sources',
		title: 'Datos de direcciones y sus límites',
		blocks: [
			{
				p: 'Registros de la IANA: CC0 1.0. Estadísticas de APNIC, LACNIC y AFRINIC: libres para descargar y usar. RIPE NCC permite usar sus datos con fines educativos si no se modifican; por eso esta página solo muestra sumas (por bloque de 65.536 direcciones, por categoría, por registro, por país) y los bloques de los titulares que comprobamos, no los registros en sí. ARIN no publica condiciones para sus estadísticas; solo mostramos sumas y unos pocos nombres de titulares. Adopción de IPv6: {addrV6Attribution}.'
			},
			{
				list: [
					'Registro no es uso. Ninguna fuente cuenta las direcciones en uso, y parte del espacio registrado ni siquiera se anuncia en el sistema de enrutamiento de internet.',
					'El país de un registro es el país del titular, no donde están las direcciones ni sus usuarios.',
					'Los registros de titular agrupan lo que un registro regional registra a un titular. Una empresa puede tener varios, en varios registros regionales.',
					'De lejos, cada bloque de {addrCell} direcciones muestra la categoría, el registro o el país con más direcciones en él. Las proporciones dentro de un bloque se dibujan en el orden de la curva; no se muestra dónde están realmente dentro de él.',
					'Quedan tan pocas direcciones libres que, de lejos, todo bloque de {addrCell} que tenga alguna se marca entero.',
					'Para la historia se usa la fecha de la tabla de bloques de la IANA. No siempre es la fecha del primer uso de un bloque.'
				]
			},
			{
				p: 'Hecho con scripts/part-08/prepare_ipv4.py y build_addresses.py a partir de los archivos del {addrDate}, comprobado el {addrChecked}.'
			},
			{
				sources: ['natural-earth-admin0-50m']
			}
		]
	}
];
