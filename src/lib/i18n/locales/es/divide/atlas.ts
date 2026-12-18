/** Spanish text of the Internet Atlas, including country profiles and comparisons. */
import type { InfoSection, Plural } from '../../../types';
import type { ui as enUi } from '../../en/divide/atlas';

export const ui = {
	'atlas.set': 'Datos por país',
	'atlas.set.none': 'Ninguno',
	'atlas.group.people': 'Personas',
	'atlas.group.speed': 'Pruebas de velocidad',
	'atlas.group.addresses': 'Direcciones',
	'atlas.layer.adoption': 'Uso de internet',
	'atlas.layer.coverage-3g': 'Cobertura 3G',
	'atlas.layer.coverage-4g': 'Cobertura 4G',
	'atlas.layer.fixed-download': 'Descarga por wifi o Ethernet',
	'atlas.layer.mobile-download': 'Descarga por redes móviles',
	'atlas.layer.fixed-upload': 'Subida por wifi o Ethernet',
	'atlas.layer.mobile-upload': 'Subida por redes móviles',
	'atlas.layer.fixed-latency': 'Latencia por wifi o Ethernet',
	'atlas.layer.mobile-latency': 'Latencia por redes móviles',
	'atlas.layer.ipv6': 'IPv6',
	'atlas.layer.ipv4': 'Direcciones IPv4 por persona',
	'atlas.find': 'Buscar un país',
	'atlas.legend': 'Colores de los países',
	'atlas.from': 'desde {value}',
	'atlas.below': 'menos de {value}',
	'atlas.source': 'Fuente: {source}',
	'atlas.license': '{period} · {license}',
	'atlas.notes': 'Sobre estos datos',
	'atlas.prices':
		'El mapa no muestra precios porque los archivos de precios por país de la UIT carecen de una licencia que permita redistribuirlos.',
	'atlas.year': 'Año',
	'atlas.year.latest': 'Más reciente',
	'atlas.year.value': 'Valores de {year}',
	'atlas.year.latestValue': 'Último valor de cada país',
	// Legends for the map layers.
	'atlas.percent': '{value} %',
	'atlas.adoption.title': 'Proporción de personas que usaron internet en los últimos tres meses',
	'atlas.adoption.note': 'Solo se muestran valores publicados. Taiwán usa su propia encuesta.',
	'atlas.adoption.taiwan':
		'Encuesta nacional de Taiwán (MODA) a personas de 12 años o más. El dato no procede de la UIT',
	'atlas.coverage.3g.title': 'Proporción de personas al alcance de una señal móvil 3G o más rápida',
	'atlas.coverage.4g.title': 'Proporción de personas al alcance de una señal móvil 4G o más rápida',
	'atlas.coverage.note':
		'Alcance de la señal según los operadores. Tener cobertura no implica usar internet.',
	'atlas.ipv4.title': 'Direcciones IPv4 registradas a nombre de titulares del país, por persona',
	'atlas.ipv4.unit': '{value} por persona',
	'atlas.ipv4.few': 'Sin cifra por persona',
	'atlas.ipv4.note':
		'Las direcciones se cuentan donde está registrado el titular, aunque las use en otro lugar.',
	'atlas.ipv4.elsewhere':
		'No se muestra la cifra por persona porque la mayoría de las direcciones pertenecen a empresas registradas aquí y no a los habitantes.',
	'atlas.ipv4.small': 'La población es demasiado pequeña para que la cifra por persona sea representativa.',
	// Sources shown under the legends.
	'atlas.source.adoption': 'Banco Mundial (datos de la UIT), Our World in Data y MODA para Taiwán',
	'atlas.source.coverage': 'UIT, a través del Banco Mundial',
	'atlas.source.speed': 'Speedtest® by Ookla®',
	'atlas.source.ipv6': 'APNIC Labs',
	'atlas.source.ipv4': 'los cinco registros regionales de internet y datos de población de la ONU',
	// Country profiles and comparisons.
	'atlas.list': 'Países y territorios',
	'atlas.search': 'Nombre de un país o territorio',
	'atlas.count': {
		one: '{n} país o territorio',
		many: '{n} de países y territorios',
		other: '{n} países y territorios'
	},
	'atlas.nothing': 'Ningún país ni territorio se llama así.',
	'atlas.closeList': 'Cerrar la lista',
	'atlas.close': 'Cerrar la ficha del país',
	'atlas.metric.population': 'Población',
	'atlas.metric.adoption': 'Usan internet',
	'atlas.metric.fixed-download': 'Descarga por wifi o Ethernet',
	'atlas.metric.mobile-download': 'Descarga por redes móviles',
	'atlas.metric.ipv6': 'Pueden usar IPv6',
	'atlas.metric.fixed-upload': 'Subida por wifi o Ethernet',
	'atlas.metric.mobile-upload': 'Subida por redes móviles',
	'atlas.metric.fixed-latency': 'Latencia por wifi o Ethernet',
	'atlas.metric.mobile-latency': 'Latencia por redes móviles',
	'atlas.metric.coverage-3g': 'Con cobertura 3G',
	'atlas.metric.coverage-4g': 'Con cobertura 4G',
	'atlas.metric.ipv4-count': 'Direcciones IPv4 registradas',
	'atlas.metric.ipv4': 'Direcciones IPv4 por persona',
	'atlas.metric.working-time': 'Tiempo de trabajo para pagar un mes de datos móviles',
	'atlas.working.none': 'Sin cálculo para este país',
	'atlas.working.detail':
		'Con el salario mediano por hora, para un mínimo de {gigabytes} GB. Precios de {prices} y salarios de {wages}.',
	'atlas.loading': 'Cargando',
	'atlas.population.when': 'Proyección para {year}',
	'atlas.quarter': 'T{quarter} de {year}',
	'atlas.more': 'Ver más',
	'atlas.fewer': 'Ver menos',
	'atlas.compare': 'Comparar con otro país',
	'atlas.compare.pick': 'Elige un país para compararlo con {name}',
	'atlas.compare.stop': 'Dejar de comparar',
	'atlas.compare.both': '{a} y {b}',
	'atlas.compare.caption': '{a} y {b}, indicador por indicador',
	'atlas.measure': 'Indicador',
	'atlas.mark': '* {mark}.',
	'atlas.tap': 'Haz clic en un país para ver su ficha.',
	'atlas.tap.touch': 'Toca un país para ver su ficha.'
} satisfies Partial<Record<keyof typeof enUi, string | Plural>>;

export const cues = {} as const;

export const scenes = {} as const;

export const info: readonly InfoSection[] = [
	{
		id: 'divide-atlas',
		title: 'El atlas de internet',
		blocks: [
			{
				p: 'En Explorar, elige un indicador en “Datos por país” para colorear los países del globo. Puedes ver un indicador a la vez. Haz clic en un país, tócalo o búscalo en la lista para abrir su ficha. Elige un segundo país para comparar los dos. Junto a cada valor aparece el año o el período al que corresponde. Cuando falta un dato, el país aparece rayado en el globo y la ficha dice “Sin datos”. Nunca se asigna un cero ni se rellena el dato que falta.'
			},
			{ h: 'Uso de internet', id: 'divide-atlas-adoption' },
			{
				p: 'La UIT recoge de las oficinas nacionales de estadística la proporción de personas que usaron internet en los últimos tres meses. El mapa muestra el último valor que publicó el [Banco Mundial](source:worldbank-internet-users) para cada país o, si no tiene ninguno, el de [Our World in Data](source:owid-internet-share). El año aparece junto al valor y puede variar de un país a otro. Con el control deslizante puedes elegir un año para ver solo los valores publicados para ese año. Los países sin datos quedan en blanco aunque se conozcan los valores de los años anterior y posterior.'
			},
			{
				p: 'Taiwán no figura en estas tablas. Su valor procede de la [encuesta de su Ministerio de Asuntos Digitales](source:moda-digital-access-2025), que pregunta a los nacionales de 12 años o más si usaron internet en los últimos tres meses. El valor lleva una marca cada vez que aparece porque la encuesta cuenta a la población de otra manera y el dato no procede de la UIT.'
			},
			{ h: 'Cobertura', id: 'divide-atlas-coverage' },
			{
				p: 'Los operadores informan a la UIT de la proporción de personas que viven al alcance de una señal móvil 3G o 4G. El mapa muestra el último año disponible para cada país según el [Data Hub de la UIT, a través del Banco Mundial](source:wb-ddh-itu-datahub). Tener cobertura no implica usar internet. También hacen falta un teléfono, dinero para datos, electricidad y conocimientos.'
			},
			{ h: 'Velocidad', id: 'divide-atlas-speed' },
			{
				p: 'Los seis mapas se basan en las pruebas de Speedtest del tercer trimestre de 2026 publicadas en los [datos abiertos de Ookla](source:ookla-open-data-2026q3-fixed). Las velocidades de descarga y subida son promedios. Para la latencia usamos la mediana de las medias de las celdas, ponderada por el número de pruebas de cada una. Los puntos indican que hubo muy pocas pruebas. Esta publicación no cubre Cuba, Corea del Norte, Irán, Rusia, Bielorrusia ni Siria. Las notas sobre velocidad explican cómo se calcularon los valores. La licencia de los datos es CC BY-NC-SA 4.0.'
			},
			{ p: '{speedAttribution}' },
			{ h: 'Direcciones', id: 'divide-atlas-addresses' },
			{
				p: 'El mapa de IPv6 muestra qué proporción de los usuarios que participaron en las pruebas podía usar IPv6, según las mediciones de [APNIC Labs](source:apnic-labs-ipv6-2026-11-15) del 17 de octubre al 15 de noviembre de 2026. (C) APNIC Pty/Ltd.'
			},
			{
				p: 'Para IPv4 contamos las direcciones que los cinco registros regionales inscribieron a nombre de titulares de cada país, según sus [archivos estadísticos](source:nro-delegated-stats-2026-12-16) del 16 de diciembre de 2026. Dividimos esa cifra por la población que [proyecta la ONU](source:un-wpp-2024-countries) para el país en 2026. Cada titular cuenta donde está registrado, aunque una empresa puede usar sus direcciones en cualquier parte del mundo. En Seychelles y Mauricio no se muestra la cifra por persona porque la mayoría de las direcciones pertenecen a empresas registradas allí. Tampoco se muestra en los territorios de menos de 100 000 habitantes. El número total de direcciones sigue en sus fichas.'
			},
			{ h: 'Qué queda fuera del mapa', id: 'divide-atlas-prices' },
			{
				p: 'El mapa no muestra por país los precios de los datos móviles y de la banda ancha fija ni qué tan asequibles son. Los [archivos de precios](source:itu-ipb-2025-baskets) de la UIT carecen de una licencia que permita redistribuirlos. ¿Cuánto tiempo necesita trabajar una persona con el salario mediano para pagar un mes de datos móviles? Solo las fichas de las ocho economías de la escena sobre el costo incluyen esa cifra. Las notas de esa escena explican el cálculo.'
			},
			{
				p: 'Los contornos de los países proceden de Natural Earth y son de dominio público. No indican quién gobierna cada lugar.'
			}
		]
	}
];
