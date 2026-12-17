/** Spanish text of Part 08, Scene 01, "Who is online?". Keys and placeholders are those of `en/divide/who.ts`. */
import type { InfoSection, Plural } from '../../../types';
import type { cues as enCues, scenes as enScenes, ui as enUi } from '../../en/divide/who';

export const ui = {
	'who.figure.point.plain': 'Todas de un mismo país; aproximado, porque cada país difiere un poco.',
	'who.figure.point.note':
		'Oscuro: usó internet en los últimos tres meses. Gris: no la usó. Claro: sin datos. Qué puntos de un país son oscuros se decide por sorteo.',
	'who.figure.year': 'Año',
	'who.figure.year.interpolated': 'Algunos valores interpolados entre dos años',
	'who.figure.year.estimate': 'Estimación para el presente, repartida entre los países por nosotros',
	'who.either': '{fine} o {coarse}, según la calidad',
	'who.history.sum': 'Suma de los países: {sum}',
	'who.history.both': 'Suma de los países: {sum}; UIT: {itu}',
	'divide.who-taiwan': 'Taiwán: encuesta nacional, no la UIT',
	'divide.who-africa': 'África: {whoAfrica} con conexión',
	'divide.who-europe': 'Europa: {whoEurope} con conexión'
} satisfies Partial<Record<keyof typeof enUi, string | Plural>>;

export const cues = {
	'who.question': '¿Cuántas personas usan internet?',
	'who.online': 'El {share} de la humanidad usa internet: unos {count} de personas.',
	'who.offline': 'Unos {count} no la han usado en los últimos tres meses.',
	'who.past': 'No siempre fue así.',
	'who.start': 'En {year}, casi nadie usaba internet.',
	'who.spread': 'Después se extendió, país por país.',
	'who.today': 'Incluso hoy, estar conectado significa cosas muy distintas según el lugar.'
} satisfies Partial<Record<keyof typeof enCues, string | Plural>>;

export const scenes = {
	who: 'Los cables desaparecen del globo. Los puntos grandes de la parte anterior dejan paso a una capa mucho más fina: un punto por cada pocos miles de personas, densos a lo largo de ríos y costas, escasos en los desiertos. Luego la mayoría de los puntos se oscurecen, por las personas que usan internet, y los demás pasan a un gris más claro. Partes de África y de Asia meridional siguen claras.',
	'who-history':
		'Un pequeño año en la esquina retrocede hasta la época en que casi nadie usaba internet, mientras el globo gira hacia el oeste. Hay menos puntos, y casi ninguno es oscuro: unos pocos en América del Norte y Europa. Luego los años avanzan hasta el presente. Los puntos oscuros se extienden desde América del Norte y Europa por Asia oriental y América Latina, y más tarde por Asia meridional y África.',
	'who-today':
		'El globo del presente, con las personas conectadas en oscuro y las que no lo están en gris. Unos nombres marcan África y Europa con la proporción de su población conectada. Taiwán está marcado: sus puntos siguen una encuesta nacional.'
} satisfies Partial<Record<keyof typeof enScenes, string>>;

export const info: readonly InfoSection[] = [
	{
		id: 'divide-who',
		title: 'Quién usa internet',
		blocks: [
			{
				p: 'La última parte empieza con las personas del mundo: quién usa internet hoy, y desde cuándo. Las cifras de la UIT son estimaciones. Qué puntos representan a personas conectadas se decide por sorteo, no se observa.'
			},
			{ h: 'Qué dice un punto', id: 'divide-who-points' },
			{
				p: 'Aquí un punto representa a personas de un mismo país: unas {whoEachNow}. En calidad alta es uno por cada {whoEachFine} personas aproximadamente, {whoCountFine} puntos en total; en calidad baja y media, uno por cada {whoEachCoarse}, {whoCountCoarse} puntos. El número exacto varía un poco entre países, porque cada país tiene un número entero de puntos. Los países con menos de medio punto de personas no tienen ninguno.'
			},
			{
				p: 'Población: ONU, [World Population Prospects 2024](source:un-wpp-2024-countries), CC BY 3.0 IGO, para cada año de {whoFirst} a {whoNow}. Dentro de un país, los puntos están en los asentamientos de [GeoNames](source:geonames-cities500), como en la parte sobre el espacio. Solo alrededor de la mitad de la población está en esa lista, así que el campo parece más vacío de lo que está.'
			},
			{
				p: 'Un punto no marca un pueblo ni una casa. Que esté conectado no dice nada del lugar donde está.'
			},
			{ h: 'Con conexión y sin conexión', id: 'divide-who-online' },
			{
				p: 'La UIT estima que {whoOnlineCount} de personas usan internet en {whoNow}, el {whoOnlineShare} del mundo, y que unos {whoOfflineCount} no la usan. [UIT, Facts and Figures 2026](source:itu-ff2026-internet-use). [UIT, noviembre de 2026](source:itu-aggregates-nov-2026-people). El valor de {whoNow} es una estimación del presente (nowcast), hecha antes de que terminara el año, sin margen de error.'
			},
			{
				p: 'Estar conectado significa haber usado internet en los últimos tres meses, desde cualquier lugar y con cualquier dispositivo. [UIT, manual](source:itu-hh-manual-2020). No es una suscripción, un hogar ni una conexión. Sin conexión no significa “nunca”: muchas de las personas sin conexión ya han usado internet antes.'
			},
			{
				p: 'Cada país parte de su última proporción publicada. [Banco Mundial](source:worldbank-internet-users). Dentro de cada una de las seis regiones de la UIT, las proporciones se desplazan juntas hasta que la región tiene la estimación de la UIT para {whoNow}, como en la parte sobre el espacio. Son cálculos nuestros. Solo deciden cuántos puntos de un país están conectados; nunca los presentamos como el valor de un país. En el globo, sin Taiwán, hay {whoPointsOnline} de personas conectadas; la UIT dice {whoOnlineCount}.'
			},
			{
				p: 'Dentro de un país, cada persona tiene la misma probabilidad de salir conectada en el sorteo. En realidad, hay más personas conectadas en ciudades y pueblos ({whoUrban}) que en zonas rurales ({whoRural}). [UIT, Facts and Figures 2026](source:itu-ff2026-internet-use). La imagen no lo muestra.'
			},
			{
				p: 'Los puntos claros pertenecen a lugares sin valor: la falta de datos nunca se dibuja como sin conexión. El Sáhara Occidental y algunos territorios pequeños están entre ellos. Samoa Americana, las Islas Marianas del Norte y las Islas Turcas y Caicos no tienen valor desde un cero de {whoFirst}; también los dibujamos sin datos.'
			},
			{
				p: 'Taiwán no tiene un valor de la UIT ni del Banco Mundial que podamos difundir. Sus puntos siguen la encuesta de acceso digital de su [Ministerio de Asuntos Digitales](source:moda-digital-access-2025) (MODA), CC0 1.0: en {whoTaiwanYear}, el {whoTaiwan} de los nacionales de 12 años o más usó internet en los últimos tres meses. Es una encuesta nacional, no un valor de la UIT: pregunta a otras personas, de otra manera. Los puntos de Taiwán la usan para los años de la encuesta ({whoTaiwanYears}; la más reciente representa el presente) y no tienen datos en los demás años. Taiwán no entra en ninguna cifra del mundo ni de una región de esta página.'
			},
			{ h: 'A lo largo del tiempo', id: 'divide-who-history' },
			{
				p: 'De {whoFirst} a {whoLast}, cada país tiene la proporción de su población conectada en ese año, donde se ha publicado una: los Indicadores del Desarrollo Mundial del Banco Mundial desde {whoWdiFrom} [Banco Mundial](source:worldbank-internet-users), y el mismo indicador a través de [Our World in Data](source:owid-internet-share) para los años anteriores, CC BY 4.0. Los datos originales son de la UIT. Después, la línea del tiempo salta directamente a {whoNow}.'
			},
			{
				p: 'Entre dos valores publicados de un país interpolamos en línea recta. El uso creció en casi todos los países, pero no de forma regular, así que estos valores son una suposición suavizada. Junto al año aparece “{whoInterpolatedLabel}” cuando al menos una de cada 100 personas con valor tiene uno interpolado. En {whoInterpolatedYear} es el {whoInterpolatedShare} de ellas. Antes del primer valor publicado de un país y después del último no se inventa nada: sus puntos se dibujan sin datos.'
			},
			{
				p: 'El año cambia dos cosas por separado. La población decide cuántos puntos de un país existen. La proporción decide cuántos de ellos están conectados. El mapa de dónde vive la gente es el de hoy para todos los años: en {whoFirst}, una ciudad tiene la misma parte de los puntos de su país que ahora, aunque las ciudades crecieron más rápido que el campo.'
			},
			{
				p: 'La serie mundial propia de la UIT empieza en {whoItuFrom}. Antes de eso, las proporciones del mundo que siguen son solo nuestra suma de los países con valor. Donde falta un valor, la proporción es la de las personas que sí lo tienen.'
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
				p: 'Algunas series se rompen. Los valores recientes de China cuentan a personas que usan aplicaciones como WeChat sin llamarlo internet; el último valor de la India procede de una encuesta a personas de 15 años o más. Las encuestas preguntan a personas de edades distintas en países distintos.'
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
