/**
 * Spanish text of Part 08, Scene 02, "How fast is your Internet?". Keys and placeholders are those of
 * `en/divide/speed.ts`.
 */
import type { InfoSection, Plural } from '../../../types';
import type { cues as enCues, scenes as enScenes, ui as enUi } from '../../en/divide/speed';

export const ui = {
	// The legend of the atlas, shared by all its layers.
	'atlas.few': 'Muy pocas pruebas',
	'atlas.none': 'Sin datos',
	'atlas.speed.fixed.download': 'Velocidad promedio de descarga en pruebas por wifi o Ethernet',
	'atlas.speed.mobile.download': 'Velocidad promedio de descarga en pruebas por redes móviles',
	'atlas.speed.fixed.upload': 'Velocidad promedio de subida en pruebas por wifi o Ethernet',
	'atlas.speed.mobile.upload': 'Velocidad promedio de subida en pruebas por redes móviles',
	'atlas.speed.fixed.latency': 'Latencia sin carga en pruebas por wifi o Ethernet',
	'atlas.speed.mobile.latency': 'Latencia sin carga en pruebas por redes móviles',
	'atlas.speed.note':
		'Pruebas que la gente decidió hacer en un teléfono o una tableta. No representan a todos los hogares. Fuente: Speedtest® by Ookla®.',
	'unit.milliseconds': '{value} ms',
	'speed.figure.median': 'La mitad de los países supera en promedio',
	'speed.figure.median.note': 'Mediana de los promedios de los países; cada país cuenta una vez.',
	'speed.figure.clock': 'Tiempo desde el inicio de la descarga',
	'speed.figure.clock.note': 'Idealizado: el tamaño del archivo dividido por cada velocidad promedio.',
	'speed.info.row': '{speed}, {tests} pruebas: {time}',
	// Names in the pictures: the country, and under it what was measured there.
	'divide.speed-twn': '{speedNameTWN}\n{speedFixedTWN}',
	'divide.speed-ind': '{speedNameIND}\n{speedFixedIND}',
	'divide.speed-nga': '{speedNameNGA}\n{speedFixedNGA}',
	'divide.speed-deu': '{speedNameDEU}\n{speedFixedDEU}',
	'divide.speed-usa': '{speedNameUSA}\n{speedFixedUSA}',
	'divide.speed-bra': '{speedNameBRA}\n{speedFixedBRA}',
	'divide.speed-ind-mobile': '{speedNameIND}\n{speedMobileIND} móvil · {speedFixedIND} fija',
	'divide.speed-kor-mobile': '{speedNameKOR}\n{speedMobileKOR} móvil · {speedFixedKOR} fija',
	'divide.speed-deu-upload': '{speedNameDEU}\n{speedFixedDEU} bajada · {speedUploadDEU} subida',
	'divide.speed-jpn-latency': '{speedNameJPN}\n{speedFixedJPN} · {speedLatencyJPN}',
	'divide.speed-twn-latency': '{speedNameTWN}\n{speedFixedTWN} · {speedLatencyTWN}',
	'divide.speed-race-usa': '{speedNameUSA}\n{speedFixedUSA}',
	'divide.speed-race-bra': '{speedNameBRA}\n{speedFixedBRA}',
	'divide.speed-race-nga': '{speedNameNGA}\n{speedFixedNGA}',
	'divide.speed-race-ind': '{speedNameIND}\n{speedFixedIND}',
	'divide.speed-race-twn': '{speedNameTWN}\n{speedFixedTWN}',
	'divide.speed-share-usa': '{speedNameUSA}\n{speedTimeUSA}',
	'divide.speed-share-bra': '{speedNameBRA}\n{speedShareBRA}',
	'divide.speed-share-nga': '{speedNameNGA}\n{speedShareNGA}',
	'divide.speed-share-ind': '{speedNameIND}\n{speedShareIND}',
	'divide.speed-share-twn': '{speedNameTWN}\n{speedShareTWN}',
	'divide.speed-time-bra': '{speedNameBRA}\n{speedTimeBRA}',
	'divide.speed-time-nga': '{speedNameNGA}\n{speedTimeNGA}',
	'divide.speed-time-ind': '{speedNameIND}\n{speedTimeIND}',
	'divide.speed-time-twn': '{speedNameTWN}\n{speedTimeTWN}'
} satisfies Partial<Record<keyof typeof enUi, string | Plural>>;

export const cues = {
	'speed.question': '¿Qué tan rápida es internet donde vives?',
	'speed.fixed':
		'Cada país toma el color de su velocidad promedio de descarga en pruebas por wifi o Ethernet, de julio a septiembre de {year}.',
	'speed.tests':
		'Son pruebas que la gente decidió hacer en un teléfono o una tableta: no la velocidad de cada hogar.',
	'speed.half': 'La mitad de los {count} países con suficientes pruebas supera en promedio {median}.',
	'speed.mobile': '¿Y qué pasa al cambiar a datos móviles?',
	'speed.faster':
		'En {count} de {of} países, las pruebas por redes móviles fueron en promedio más rápidas que las pruebas por wifi o Ethernet.',
	'speed.upload':
		'Enviar es más lento que recibir: en el país del medio, la subida promedio es el {share} de la descarga.',
	'speed.latency':
		'Y rápido no es lo mismo que cerca. La latencia, la espera de una respuesta del servidor de prueba, tiene su propio mapa.',
	'speed.game': '¿Cuánto tardaría en descargarse un juego de {size}?',
	'speed.same':
		'El mismo archivo en cinco países, cada uno a la velocidad promedio de sus pruebas. El reloj empieza para todos a la vez.',
	'speed.first': 'El primer archivo está completo tras {time}. Los demás siguen descargándose.',
	'speed.last': 'Con el más lento de los cinco promedios, el archivo tarda {time}.',
	'speed.ideal':
		'Estos tiempos son idealizados: una descarga real se topa con sobrecarga, servidores ocupados y wifi, y tarda más.',
	'speed.pay': 'Ahora imagina pagar por esos datos.'
} satisfies Partial<Record<keyof typeof enCues, string | Plural>>;

export const scenes = {
	'speed-fixed':
		'Los puntos de las personas se desvanecen y los países toman colores: azul claro donde las pruebas de velocidad descargaron lento en promedio, azul oscuro donde fueron rápidas, en escalones que duplican cada uno la velocidad. Unos puntos marcan los países con muy pocas pruebas, y un rayado los que no tienen datos. Una leyenda en la esquina inferior da los escalones. Unos nombres dan los promedios de Taiwán, la India, Nigeria y Alemania. Luego el globo gira hacia América, donde se nombran Estados Unidos y Brasil.',
	'speed-mobile':
		'Los colores cambian a las pruebas por redes móviles mientras el globo gira hacia Asia. Más países tienen muy pocas pruebas. La India y Corea del Sur se nombran con ambos promedios: en los dos, las pruebas móviles fueron más rápidas.',
	'speed-upload':
		'Los colores cambian a las velocidades de subida, en su mayoría más claras que las de descarga. Alemania se nombra con ambas. Luego el globo gira hacia Asia oriental y los colores cambian a la latencia, en naranja, más oscuro cuanto más larga es la espera: Japón es rápido, pero espera más que Taiwán.',
	'speed-race':
		'Cinco placas de cien discos, un gigabyte por disco, se elevan desde Estados Unidos, Brasil, Nigeria, la India y Taiwán y se sitúan sobre el globo, cada una unida a su país por una línea fina. Desde el mismo momento se llenan de azul, disco a disco, cada una a la velocidad promedio de su país, mientras un reloj cuenta los minutos. Estados Unidos termina primero; las demás están llenas en parte, y se nombran sus proporciones. Luego el reloj se acelera hasta que Nigeria también tiene el archivo entero, y se nombran los tiempos de los cinco. Las placas se van y el globo vuelve con sus personas.'
} satisfies Partial<Record<keyof typeof enScenes, string>>;

export const info: readonly InfoSection[] = [
	{
		id: 'divide-speed',
		title: 'Qué tan rápida es internet',
		blocks: [
			{
				p: 'Los colores del globo son promedios de pruebas de velocidad, un valor por país, del {speedFrom} al {speedTo}. Proceden de los [datos abiertos de Ookla](source:ookla-open-data-2026q3-fixed): la única fuente que encontramos que mide casi todos los países de la misma manera, en el mismo trimestre, con una licencia que nos permite mostrarla.'
			},
			{ h: 'Qué se midió', id: 'divide-speed-statistic' },
			{
				p: 'Las personas usaron la aplicación Speedtest en un teléfono o una tableta, con la ubicación activada: {speedTestsFixed} de pruebas por wifi o Ethernet y {speedTestsMobile} de pruebas por redes móviles en el trimestre. Ookla las publica como teselas de unos {speedTile}, cada una con la media de sus pruebas y cuántas son. Unimos las teselas a los países y tomamos la media de todas las pruebas de cada país. [Ookla, descripción de las teselas](source:ookla-open-data-readme).'
			},
			{
				p: '“Fija” significa aquí una prueba desde un teléfono o una tableta por wifi o Ethernet. Un teléfono conectado al wifi de un router 4G o 5G también cuenta como fija. No es la velocidad de un cable hasta cada hogar: el wifi, el dispositivo y el servidor pueden frenar una prueba, y la velocidad que la gente paga es otra cifra.'
			},
			{
				p: 'Los valores son medias de pruebas, no medianas. Unas pocas pruebas muy rápidas suben la media. Las personas que hacen pruebas a menudo cuentan más, y las que nunca las hacen no cuentan. Las teselas no permiten obtener la mediana de todas las pruebas.'
			},
			{
				p: 'Los colores se duplican de un escalón a otro, en {speedStops} Mbps, porque los promedios abarcan un rango amplio: de {speedLowest} a {speedHighest}. En el mapa de pruebas por wifi o Ethernet, las seis clases contienen {speedClassesFixed} países. Los países con menos de {speedMinimum} pruebas en el trimestre llevan puntos: “muy pocas pruebas”. Los países sin datos llevan rayado. Ninguno de los dos se dibuja nunca como lento.'
			},
			{
				p: 'La referencia de {speedMedianFixed} es la mediana de los promedios de los países: la mitad de los {speedMedianCountriesFixed} países con suficientes pruebas tiene un promedio mayor, la otra mitad menor. Cada país cuenta una vez, sea cual sea su tamaño. Para las pruebas por redes móviles es {speedMedianMobile}, sobre {speedMedianCountriesMobile} países. No existe una mediana mundial verificada de estas pruebas, y ninguna de las dos cifras es “la velocidad del mundo”.'
			},
			{ h: 'Móvil', id: 'divide-speed-mobile' },
			{
				p: 'El mapa móvil usa las pruebas por redes móviles: la misma aplicación, el mismo trimestre, la misma estadística. Hay menos, así que más países tienen muy pocas. Las pruebas por redes móviles superaron en promedio a las de wifi o Ethernet en {speedMobileFaster} de los {speedMobileOf} países con suficientes pruebas de ambos tipos. Son pruebas distintas, de personas distintas, en lugares distintos, así que los dos mapas solo comparan tipos de conexión de forma aproximada. [Ookla, teselas móviles](source:ookla-open-data-2026q3-mobile).'
			},
			{ h: 'Subida y latencia', id: 'divide-speed-upload' },
			{
				p: 'En el país mediano, las pruebas por wifi o Ethernet suben al {speedUploadShareFixed} de su velocidad de descarga, y las pruebas por redes móviles al {speedUploadShareMobile}. En Alemania, la prueba promedio descarga a {speedFixedDEU} y sube a {speedUploadDEU}.'
			},
			{
				p: 'La latencia es el tiempo hasta el servidor de prueba y de vuelta mientras no se envía nada más, tal como la mide Ookla; no es el tiempo para llegar a cualquier sitio web. Para la latencia tomamos la mediana de las medias de las teselas, ponderada por sus pruebas, porque unas pocas pruebas muy lentas suben su media. Su mapa tiene colores propios, más oscuros cuanto más larga es la espera, que se duplican en {speedLatencyStops} ms. Las pruebas en Japón promedian {speedFixedJPN}, con una latencia de {speedLatencyJPN}; las de Taiwán, {speedFixedTWN}, con {speedLatencyTWN}.'
			},
			{ h: 'Un archivo, cinco países', id: 'divide-speed-download' },
			{
				p: 'Cinco países descargan el mismo archivo de {speedFile} en el mismo momento, cada uno a la velocidad promedio de descarga de sus pruebas por wifi o Ethernet. Taiwán, donde empieza este proyecto, y el país más poblado de otras cuatro regiones del mundo, para que ningún país se eligiera por su velocidad: Estados Unidos, Brasil, Nigeria y la India. Cada disco de una placa es un gigabyte.'
			},
			{
				p: 'El tiempo es el tamaño del archivo en bits dividido por la velocidad en bits por segundo. A {speedRefMbps1000}, el archivo tardaría {speedRef1000}; a {speedRefMbps1}, {speedRef1}. Para los cinco países:'
			},
			{
				table: [
					['{speedNameUSA}', '{speedRowUSA}'],
					['{speedNameBRA}', '{speedRowBRA}'],
					['{speedNameTWN}', '{speedRowTWN}'],
					['{speedNameIND}', '{speedRowIND}'],
					['{speedNameNGA}', '{speedRowNGA}']
				]
			},
			{
				p: 'Es un modelo idealizado. Deja fuera la sobrecarga de los protocolos, los servidores lentos, el wifi, la congestión y todo lo demás que frena una descarga real, y una prueba de velocidad no es una tienda de juegos. Los tiempos dicen cuánto tardaría el archivo a la velocidad promedio medida en un país, no cuánto tarda allí una descarga. Dentro de un país, los resultados de las pruebas varían mucho.'
			},
			{ h: 'Comparación con M-Lab', id: 'divide-speed-mlab' },
			{
				p: 'Como control, comparamos los promedios con las pruebas de M-Lab (NDT), cuyos datos están libres de derechos. En los {speedMlabCountries} países con al menos {speedMinimum} pruebas en ambas, las dos ordenan los países de forma muy parecida: la correlación de Spearman es {speedMlabSpearman} para la descarga, y {speedMlabUploadSpearman} para la subida en {speedMlabUploadCountries} países. Pero en el país del medio, el valor de Ookla es {speedMlabRatio} veces el de M-Lab. M-Lab da medianas de pruebas por una sola conexión, a otros servidores, hechas por otras personas, y un estudio con pruebas emparejadas encontró que las dos herramientas difieren en su diseño y en los servidores que usan. Las dos no pueden ponerse lado a lado, así que las cifras de M-Lab no están en el globo. [M-Lab, Monthly Stats](source:mlab-monthly-stats-2026q3). [MacMillan y otros, 2023](source:macmillan-2023-ookla-ndt7).'
			},
			{ h: 'Países sin color', id: 'divide-speed-coverage' },
			{
				p: 'Pruebas por wifi o Ethernet: {speedMeasuredFixed} países con suficientes pruebas, {speedFewFixed} con muy pocas, {speedNoDataFixed} sin ninguna prueba y {speedNotCoveredFixed} que esta publicación no cubre. Pruebas por redes móviles: {speedMeasuredMobile}, {speedFewMobile}, {speedNoDataMobile} y {speedNotCoveredMobile}. La publicación no cubre {speedNotCovered}; se dibujan sin datos.'
			},
			{
				p: 'Las formas de los países son las de Natural Earth, a 1:50m, de dominio público. Somalilandia se dibuja con Somalia y Chipre del Norte con Chipre, como los cuentan las pruebas. La Guayana Francesa, Guadalupe, Martinica, Reunión y Mayotte forman parte de Francia, así que sus pruebas están en el valor de Francia. Gibraltar es demasiado pequeño para estas formas. Las fronteras son las que dibuja Natural Earth y no dicen nada sobre reivindicaciones. [Natural Earth](source:natural-earth-admin0-50m).'
			},
			{ h: 'Fuentes y licencia', id: 'divide-speed-sources' },
			{ p: '{speedAttribution}' },
			{
				p: 'Las tablas que derivamos de estos datos se publican con el sitio bajo la misma licencia, [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), para usos no comerciales.'
			},
			{
				sources: [
					'ookla-open-data-2026q3-fixed',
					'ookla-open-data-2026q3-mobile',
					'ookla-open-data-readme',
					'mlab-monthly-stats-2026q3',
					'macmillan-2023-ookla-ndt7'
				]
			}
		]
	}
];
