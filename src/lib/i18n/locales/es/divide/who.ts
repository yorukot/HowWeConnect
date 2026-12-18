/** Spanish text of Part 08, Scene 01, "Who is online?". Keys and placeholders are those of `en/divide/who.ts`. */
import type { InfoSection, Plural } from '../../../types';
import type { cues as enCues, scenes as enScenes, ui as enUi } from '../../en/divide/who';

export const ui = {
	'who.figure.point.plain':
		'Cada punto agrupa a personas del mismo país. La cifra varía un poco entre países.',
	'who.figure.point.note':
		'Oscuro si usaron internet en los últimos tres meses, gris si no lo usaron y claro si faltan datos. Los puntos oscuros de cada país se eligen al azar.',
	'who.figure.year': 'Año',
	'who.figure.year.interpolated': 'Algunos valores interpolados entre dos años',
	'who.figure.year.estimate': 'Estimación actual de la UIT con distribución por país calculada por nosotros',
	'who.either': '{fine} o {coarse}, según la calidad gráfica',
	'who.history.sum': 'Suma de los países: {sum}',
	'who.history.both': 'Suma de los países: {sum}; UIT: {itu}',
	'divide.who-taiwan': 'Taiwán: encuesta nacional, no la UIT',
	'divide.who-africa': 'África: {whoAfrica} con conexión',
	'divide.who-europe': 'Europa: {whoEurope} con conexión'
} satisfies Partial<Record<keyof typeof enUi, string | Plural>>;

export const cues = {
	'who.online': 'El {share} de la población mundial usa internet, unos {count} de personas.',
	'who.offline': 'Otros {count} de personas no han usado internet en los últimos tres meses.',
	'who.past': 'No siempre fue así.',
	'who.start': 'En {year}, casi nadie usaba internet.',
	'who.spread': 'Con el tiempo, su uso se extendió de país en país.',
	'who.today': 'Incluso hoy, la experiencia de conectarse cambia mucho según dónde vivas.'
} satisfies Partial<Record<keyof typeof enCues, string | Plural>>;

export const scenes = {
	who: 'Los cables desaparecen del globo. En lugar de los puntos grandes de la escena anterior aparecen puntos más pequeños. Cada uno representa a un grupo de personas del mismo país. Se concentran cerca de ríos y costas y escasean en los desiertos. Se oscurecen los que representan a quienes usan internet. El resto queda en gris claro, sobre todo en zonas de África y del sur de Asia.',
	'who-history':
		'Mientras el globo gira hacia el oeste, el año que aparece en una esquina retrocede a una época en que casi nadie usaba internet. Hay menos puntos y solo se ven unos pocos oscuros en América del Norte y Europa. A medida que avanzan los años, los puntos oscuros se extienden por Asia oriental y América Latina y después por el sur de Asia y África.',
	'who-today':
		'El globo muestra la población actual. Los puntos oscuros representan a quienes usan internet y los grises, a quienes no lo usan. Aparecen los porcentajes de usuarios en África y Europa. Una etiqueta indica que los datos de Taiwán proceden de una encuesta nacional.'
} satisfies Partial<Record<keyof typeof enScenes, string>>;

export const info: readonly InfoSection[] = [
	{
		id: 'divide-who',
		title: 'Quién usa internet',
		blocks: [
			{
				p: 'La pregunta que abre esta parte es quién usa internet hoy y cómo ha cambiado su uso con el tiempo. La UIT proporciona las estimaciones. El modelo elige al azar los puntos que representan a quienes usan internet.'
			},
			{ h: 'Qué representa cada punto', id: 'divide-who-points' },
			{
				p: 'Cada punto representa a unas {whoEachNow} personas del mismo país. Con calidad gráfica alta se muestra un punto por cada {whoEachFine} personas, unos {whoCountFine} puntos en total. Con calidad baja o media se muestra uno por cada {whoEachCoarse} personas, unos {whoCountCoarse} en total. El redondeo a puntos enteros hace que la cifra por punto varíe un poco entre países. Si a un país le corresponde menos de medio punto, no se dibuja ninguno.'
			},
			{
				p: 'Población: ONU, [World Population Prospects 2024](source:un-wpp-2024-countries), CC BY 3.0 IGO, para cada año de {whoFirst} a {whoNow}. Dentro de un país, los puntos están en los asentamientos de [GeoNames](source:geonames-cities500), como en la parte sobre el espacio. Solo alrededor de la mitad de la población está en esa lista, así que el campo parece más vacío de lo que está.'
			},
			{
				p: 'Los puntos no representan viviendas ni pueblos concretos. Su color no indica si hay conexión en ese lugar.'
			},
			{ h: 'Con conexión y sin conexión', id: 'divide-who-online' },
			{
				p: 'Según la UIT, en {whoNow} usan internet {whoOnlineCount} de personas, el {whoOnlineShare} de la población mundial. Unos {whoOfflineCount} de personas no lo usan. [UIT, Facts and Figures 2026](source:itu-ff2026-internet-use). [UIT, noviembre de 2026](source:itu-aggregates-nov-2026-people). La UIT elaboró la estimación de {whoNow} antes de que terminara el año y no publicó un margen de error.'
			},
			{
				p: 'La UIT cuenta a quienes usaron internet en los últimos tres meses desde cualquier lugar y con cualquier dispositivo. [Manual de la UIT](source:itu-hh-manual-2020). La unidad de medida es la persona. Quienes no usaron internet durante ese periodo pudieron haberlo usado antes.'
			},
			{
				p: 'Cada país parte de su última proporción publicada. [Banco Mundial](source:worldbank-internet-users). Dentro de cada una de las seis regiones de la UIT, las proporciones se desplazan juntas hasta que la región tiene la estimación de la UIT para {whoNow}, como en la parte sobre el espacio. Son cálculos nuestros. Solo deciden cuántos puntos de un país están conectados; nunca los presentamos como el valor de un país. En el globo, sin Taiwán, hay {whoPointsOnline} de personas conectadas; la UIT dice {whoOnlineCount}.'
			},
			{
				p: 'Dentro de cada país, todos los puntos tienen la misma probabilidad de aparecer como conectados. La imagen no refleja que la proporción de usuarios es mayor en las zonas urbanas ({whoUrban}) que en las rurales ({whoRural}). [UIT, Facts and Figures 2026](source:itu-ff2026-internet-use).'
			},
			{
				p: 'Cuando faltan datos, los puntos quedan en un tono claro que los distingue de los que representan a quienes no usan internet. Esto ocurre en el Sáhara Occidental y algunos territorios pequeños. También marcamos como zonas sin datos Samoa Americana, las Islas Marianas del Norte y las Islas Turcas y Caicos, cuya última cifra fue un cero en {whoFirst}.'
			},
			{
				p: 'Taiwán no tiene un valor de la UIT ni del Banco Mundial que podamos difundir. Sus puntos siguen la encuesta de acceso digital de su [Ministerio de Asuntos Digitales](source:moda-digital-access-2025) (MODA), CC0 1.0: en {whoTaiwanYear}, el {whoTaiwan} de los nacionales de 12 años o más usó internet en los últimos tres meses. Es una encuesta nacional, no un valor de la UIT: pregunta a otras personas, de otra manera. Los puntos de Taiwán la usan para los años de la encuesta ({whoTaiwanYears}; la más reciente representa el presente) y no tienen datos en los demás años. Taiwán no entra en ninguna cifra del mundo ni de una región de esta página.'
			},
			{ h: 'A lo largo del tiempo', id: 'divide-who-history' },
			{
				p: 'De {whoFirst} a {whoLast}, cada país tiene la proporción de su población conectada en ese año, donde se ha publicado una: los Indicadores del Desarrollo Mundial del Banco Mundial desde {whoWdiFrom} [Banco Mundial](source:worldbank-internet-users), y el mismo indicador a través de [Our World in Data](source:owid-internet-share) para los años anteriores, CC BY 4.0. Los datos originales son de la UIT. Después, la línea del tiempo salta directamente a {whoNow}.'
			},
			{
				p: 'Para los años entre dos cifras publicadas de un país, aplicamos una interpolación lineal. Es una aproximación, pues el uso de internet no creció a un ritmo constante. Mostramos el aviso “{whoInterpolatedLabel}” si al menos el 1 % de la población con datos tiene un valor interpolado. En {whoInterpolatedYear} esa proporción fue del {whoInterpolatedShare}. Antes del primer dato publicado o después del último, el país aparece sin datos.'
			},
			{
				p: 'El año cambia dos cosas por separado. La población decide cuántos puntos de un país existen. La proporción decide cuántos de ellos están conectados. El mapa de dónde vive la gente es el de hoy para todos los años: en {whoFirst}, una ciudad tiene la misma parte de los puntos de su país que ahora, aunque las ciudades crecieron más rápido que el campo.'
			},
			{
				p: 'La serie mundial de la UIT empieza en {whoItuFrom}. Para los años anteriores calculamos el porcentaje de usuarios entre los habitantes de los países con datos disponibles.'
			},
			{
				table: [
					['{whoHistory0Year}', '{whoHistory0}'],
					['{whoHistory1Year}', '{whoHistory1}'],
					['{whoHistory2Year}', '{whoHistory2}'],
					['{whoHistory3Year}', '{whoHistory3}'],
					['{whoHistory4Year}', '{whoHistory4}'],
					['{whoHistory5Year}', '{whoHistory5}'],
					['{whoHistory6Year}', '{whoHistory6}'],
					['{whoHistory7Year}', '{whoHistory7}']
				]
			},
			{
				p: 'Algunas series tienen rupturas. Los valores recientes de China cuentan a personas que usan aplicaciones como WeChat sin llamarlo internet; el último valor de la India procede de una encuesta a personas de 15 años o más. Las encuestas preguntan a personas de edades distintas en países distintos.'
			},
			{ h: 'Hoy', id: 'divide-who-today' },
			{
				p: 'Proporción de personas conectadas en las seis regiones de la UIT, {whoNow}. [UIT, noviembre de 2026](source:itu-aggregates-nov-2026-regions). Son regiones de la UIT y no exactamente continentes: Egipto y Sudán pertenecen a los Estados Árabes.'
			},
			{
				table: [
					['Europa', '{whoRegionEurope}'],
					['Comunidad de Estados Independientes', '{whoRegionCis}'],
					['Américas', '{whoRegionAmericas}'],
					['Asia-Pacífico', '{whoRegionAsiaPacific}'],
					['Estados Árabes', '{whoRegionArabStates}'],
					['África', '{whoRegionAfrica}']
				]
			},
			{ sources: ['owid-internet-share', 'moda-digital-access-2025'] }
		]
	}
];
