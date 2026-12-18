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
	'speed.figure.median.note': 'Mediana de las velocidades medias nacionales. Cada país cuenta una vez.',
	'speed.figure.clock': 'Tiempo desde el inicio de la descarga',
	'speed.figure.clock.note': 'Tiempo ideal según el tamaño del archivo y la velocidad media de descarga.',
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
	'speed.question': '¿A qué velocidad te conectas a internet donde vives?',
	'speed.fixed':
		'El color de cada país indica la velocidad media de descarga por wifi o Ethernet entre julio y septiembre de {year}.',
	'speed.tests': 'Son pruebas voluntarias desde teléfonos y tabletas. No representan a todos los hogares.',
	'speed.half': 'En la mitad de los {count} países con suficientes pruebas, el promedio supera los {median}.',
	'speed.mobile': '¿Y si usamos datos móviles?',
	'speed.faster':
		'En {count} de {of} países, la descarga media fue más rápida por redes móviles que por wifi o Ethernet.',
	'speed.upload':
		'Subir datos suele ser más lento. Por wifi o Ethernet, la mediana de la relación entre subida y descarga por país es del {share}.',
	'speed.latency':
		'Una descarga rápida no garantiza una respuesta inmediata. El mapa de latencia muestra cuánto tarda en responder el servidor de prueba.',
	'speed.game': '¿Cuánto tardaría en descargarse un juego de {size}?',
	'speed.same':
		'En cinco países empieza a descargarse el mismo archivo a la vez. Usamos la velocidad media de cada país.',
	'speed.first': 'La primera descarga termina en {time}. Las demás siguen en curso.',
	'speed.last': 'Con la velocidad media más baja de las cinco, la descarga tarda {time}.',
	'speed.ideal':
		'Es una simulación. La descarga real puede tardar más o menos según la conexión, el servidor y la congestión de la red.',
	'speed.pay': '¿Y cuánto costarían esos datos?'
} satisfies Partial<Record<keyof typeof enCues, string | Plural>>;

export const scenes = {
	'speed-fixed':
		'Los puntos que representan a la población se desvanecen. Los países se colorean en tonos de azul, más oscuros cuanto mayor es la velocidad media de descarga. Cada nivel de la escala duplica la velocidad del anterior. Un patrón de puntos indica que hubo muy pocas pruebas y las rayas señalan la falta de datos. Aparecen los promedios de Taiwán, la India, Nigeria y Alemania. El globo gira hacia América y muestra los de Estados Unidos y Brasil.',
	'speed-mobile':
		'El mapa pasa a mostrar las velocidades de las redes móviles y gira hacia Asia. Hay más países con pocas pruebas. Aparecen las cifras de las redes fijas y móviles de la India y Corea del Sur. En ambos países, las redes móviles fueron más rápidas.',
	'speed-upload':
		'El mapa de velocidades de subida tiene tonos más claros que el de descarga. Se muestran ambos valores para Alemania. Después, el globo gira hacia Asia oriental y se colorea de naranja según la latencia. Cuanto más oscura es la zona, mayor es la espera. Japón registra descargas rápidas, pero la respuesta tarda más que en Taiwán.',
	'speed-race':
		'Sobre Estados Unidos, Brasil, Nigeria, la India y Taiwán aparecen paneles de cien discos de un gigabyte cada uno. Una línea une cada panel con su país. Los cinco empiezan a llenarse de azul a la vez, a la velocidad media de descarga de cada país, mientras un reloj marca los minutos. Cuando termina Estados Unidos, aparecen los porcentajes descargados en los demás países. El reloj se acelera hasta que Nigeria completa la descarga. Se muestran los cinco tiempos, desaparecen los paneles y vuelven los puntos de población.'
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
				p: 'Durante el trimestre se realizaron {speedTestsFixed} de pruebas por wifi o Ethernet y {speedTestsMobile} de pruebas por redes móviles con la aplicación Speedtest en teléfonos y tabletas con la ubicación activada. Ookla agrupa los resultados en celdas de unos {speedTile} de lado en el ecuador y publica la media y el número de pruebas de cada celda. Asignamos las celdas a países y calculamos la velocidad media por país ponderando cada celda por su número de pruebas. [Descripción de las celdas de Ookla](source:ookla-open-data-readme).'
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
				p: 'Para cada país dividimos la velocidad media de subida entre la de descarga. La mediana de estas proporciones es del {speedUploadShareFixed} en las pruebas por wifi o Ethernet y del {speedUploadShareMobile} en las pruebas por redes móviles. Por ejemplo, en Alemania la descarga media por wifi o Ethernet es de {speedFixedDEU} y la subida media, de {speedUploadDEU}.'
			},
			{
				p: 'Ookla mide la latencia sin carga, el tiempo de ida y vuelta hasta el servidor de prueba cuando la conexión está en reposo. La latencia puede ser distinta para otros sitios web. Para limitar la influencia de valores extremos, usamos la mediana de las latencias medias de las celdas, ponderada por el número de pruebas de cada una. El mapa usa tonos más oscuros cuanto mayor es la espera, con umbrales de {speedLatencyStops} ms. Japón registra una descarga media de {speedFixedJPN} y una latencia de {speedLatencyJPN}. En Taiwán son {speedFixedTWN} y {speedLatencyTWN}, respectivamente.'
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
				p: 'El cálculo supone que la velocidad se mantiene en el promedio nacional durante toda la descarga. Las pruebas por wifi ya reflejan las condiciones de esa conexión. En la práctica, una descarga puede tardar más o menos según la conexión, la congestión, los protocolos y el servidor desde el que se descargue el juego.'
			},
			{ h: 'Comparación con M-Lab', id: 'divide-speed-mlab' },
			{
				p: 'Comparamos los promedios de Ookla con las pruebas NDT de M-Lab, de dominio público. En los {speedMlabCountries} países con al menos {speedMinimum} pruebas en ambas fuentes, la clasificación por velocidad de descarga es similar. La correlación de Spearman es de {speedMlabSpearman} en descarga y de {speedMlabUploadSpearman} en subida para {speedMlabUploadCountries} países. La mediana de las razones entre las velocidades de Ookla y M-Lab es de {speedMlabRatio}. M-Lab publica medianas de pruebas con una sola conexión. Los usuarios y los servidores difieren entre ambas fuentes. Un estudio con pruebas emparejadas también halló diferencias de diseño y de servidores. Para evitar mezclar mediciones distintas, el globo solo muestra los datos de Ookla. [M-Lab, Monthly Stats](source:mlab-monthly-stats-2026q3). [MacMillan y otros, 2023](source:macmillan-2023-ookla-ndt7).'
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
