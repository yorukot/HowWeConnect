/** Spanish text of Part 08, Scene 06, "The last mile". Keys and placeholders are those of `en/divide/lastmile.ts`. */
import type { InfoSection, Plural } from '../../../types';
import type { cues as enCues, scenes as enScenes, ui as enUi } from '../../en/divide/lastmile';

export const ui = {
	'lastmile.figure.beyond':
		'En naranja, población que no usa internet y carece de cobertura de banda ancha móvil según el modelo. En oscuro, usuarios de internet. En gris, quienes no lo usan.',
	'lastmile.figure.within':
		'En naranja, población sin cobertura móvil de banda ancha según el modelo. En marrón, quienes tienen cobertura y no usan internet. En tonos claros, quienes lo usan.'
} satisfies Partial<Record<keyof typeof enUi, string | Plural>>;

export const cues = {
	'lastmile.beyond': 'Hay lugares donde no llega la banda ancha móvil.',
	'lastmile.beyond-count':
		'En esas zonas viven unos {count} de personas, el {share} de la población mundial. De ellas, el {africa} vive en África.',
	'lastmile.within': 'Son muchas más las personas que viven en zonas con cobertura y no usan internet.',
	'lastmile.within-count': 'Al menos {count} de personas.',

	'lastmile.phone':
		'En países de ingreso bajo y mediano, un teléfono básico con internet cuesta, en promedio, el {share} de los ingresos mensuales del 20 % más pobre.',

	'lastmile.reasons': 'Las razones más comunes son que no lo necesitan, no saben usarlo o no pueden pagarlo.',

	'lastmile.signal': 'Cuando abres una página web, ¿cómo te conecta tu proveedor con ella?'
} satisfies Partial<Record<keyof typeof enCues, string | Plural>>;

export const scenes = {
	'lastmile-gaps':
		'El globo gira hacia África. Los puntos naranjas representan a la población que, según el modelo, vive sin cobertura móvil de banda ancha. Un grupo mucho mayor se tiñe de marrón y representa a quienes tienen cobertura y no usan internet.',
	'lastmile-barriers':
		'Los puntos se atenúan mientras se explica el precio de un teléfono y las razones que se dan para no usar internet.',
	'lastmile-humanity':
		'Vuelven a destacarse los puntos de población actual. Los oscuros representan a quienes usan internet y los grises, a quienes no lo usan.'
} satisfies Partial<Record<keyof typeof enScenes, string>>;

export const info: readonly InfoSection[] = [
	{
		id: 'divide-lastmile',
		title: 'La última milla',
		blocks: [
			{
				p: 'En {lastmileYear}, unos {lastmileOffline} de personas no usan internet. [UIT, Facts and Figures 2026](source:itu-ff2026-internet-use). Esta escena muestra la diferencia entre vivir en una zona sin cobertura de banda ancha móvil y vivir en una zona con cobertura sin usar internet. Las estimaciones de la UIT sobre uso y cobertura corresponden al mismo año, pero las poblaciones de referencia difieren ligeramente.'
			},
			{ h: 'Sin cobertura de banda ancha móvil', id: 'divide-lastmile-coverage' },
			{
				p: 'En {lastmileYear}, {lastmileBeyond} de personas, el {lastmileBeyondShare} de la población mundial, viven sin cobertura de banda ancha móvil. De ellas, {lastmileBeyondAfrica} viven en África. [UIT, noviembre de 2026](source:itu-aggregates-nov-2026-coverage). [UIT, Facts and Figures 2026](source:itu-ff2026-coverage). Tanto la UIT como la GSMA consideran banda ancha móvil las redes 3G o superiores. Unos {lastmileBeyond4g} de personas viven en zonas sin cobertura 4G.'
			},
			{
				p: 'Hay cobertura si la señal llega al lugar donde vive una persona, la use o no. Se mide qué parte de la población tiene cobertura, independientemente de la superficie que ocupe. A menudo se usan datos de las antenas del operador que llega a más personas. La cifra no indica si la señal llega al interior de las viviendas ni cuánto cuesta el servicio o qué velocidad y fiabilidad ofrece. [UIT, manual](source:itu-handbook-2026). La UIT proyecta los valores de {lastmileYear} a partir del crecimiento de años anteriores y no publica proyecciones por país.'
			},
			{
				p: 'Los puntos naranjas ilustran un modelo. Para distribuir el total regional de la UIT entre los países usamos los últimos datos nacionales de cobertura [UIT, Data Hub, a través del Banco Mundial](source:wb-ddh-itu-datahub), CC BY 4.0. Nuestras estimaciones por país se limitan al número de puntos que representan a quienes no usan internet. Elegimos primero los puntos con menor densidad de población, siguiendo el supuesto de la UIT de que las ciudades y los pueblos tienen cobertura. Excluimos los puntos rodeados de más de {lastmileLarge} de personas en un radio de {lastmileNear}. El modelo representa en total a {lastmilePointsBeyond} de personas sin cobertura. Los puntos no indican la ubicación real de quienes carecen de señal.'
			},
			{
				p: 'Para estimar la cobertura rural, la UIT supone que toda la población urbana tiene cobertura y la resta del total de personas cubiertas. Según ese cálculo, el {lastmileCoveredRural} de la población rural tiene cobertura de banda ancha móvil.'
			},
			{ h: 'Con cobertura, pero sin usar internet', id: 'divide-lastmile-usage' },
			{
				p: 'Estimamos que al menos {lastmileWithin} de personas viven en zonas con cobertura de banda ancha móvil y no usan internet. Son más de {lastmileWithinTenths} de cada 10 personas que no lo usan. Al porcentaje de población que no usa internet le restamos el que carece de cobertura. Aplicamos la diferencia a una única estimación de la población mundial de {lastmileYear}.'
			},
			{
				p: 'La cifra de {lastmileWithin} de personas es un mínimo. Para calcularlo, suponemos que ninguna de las {lastmileBeyond} de personas sin cobertura de banda ancha móvil usa internet. Algunas podrían conectarse por una línea fija, por satélite o al desplazarse a otro lugar.'
			},
			{
				p: 'La GSMA estudia el uso de internet móvil en dispositivos propios. A finales de {lastmileGsmaYear}, {lastmileGsma} de personas, el {lastmileGsmaShare} de la población mundial, tenían cobertura de banda ancha móvil y no usaban internet móvil en un dispositivo propio. [GSMA](source:gsma-somic-2026). [Nota sobre la publicación](source:gsma-somic-2026-developingtelecoms). La cifra incluye a quienes se conectan con un teléfono compartido, una computadora o por wifi. Por eso supera el total de personas que no usan internet según la UIT. Como ambas cifras miden cosas distintas, carece de sentido sumarlas o restarlas.'
			},
			{ h: 'Por qué la gente sigue sin conexión', id: 'divide-lastmile-barriers' },
			{
				p: 'No hay un desglose mundial de los motivos por los que algunas personas no usan internet. Las cifras siguientes corresponden a años e indicadores distintos. Los grupos pueden solaparse e incluir a usuarios de internet, por lo que sus cifras no se pueden sumar.'
			},
			{
				list: [
					'En cada economía de ingreso bajo se toma el plan más barato del mayor operador con {lastmileAmount} de datos móviles al mes. La mediana de su precio como porcentaje del ingreso mensual promedio es del {lastmilePrice}. [UIT, Facts and Figures 2026](source:itu-ff2026-affordability). El ingreso nacional bruto por persona es un promedio que no refleja los ingresos de los hogares más pobres.',
					'Según la GSMA, a finales de {lastmileGsmaYear} un teléfono básico con acceso a internet costaba, en promedio, el {lastmilePhone} de los ingresos mensuales del 20 % más pobre de la población de los países de ingreso bajo y mediano. La estimación usa el precio del modelo de entrada más barato. [Reseña del informe de la GSMA](source:gsma-somic-2026-developingtelecoms). [Segunda reseña](source:gsma-somic-2026-techtrends).',
					'Electricidad. {lastmilePower} de personas no tenían electricidad en casa en {lastmilePowerYear}. [SEforALL](source:tracking-sdg7-2026-seforall). [Banco Mundial](source:worldbank-pr-sdg7-2026). Quienes carecen de electricidad en casa pueden cargar el teléfono en otro lugar y usar internet.',
					'En las encuestas de hogares, los motivos que más se repiten son la falta de necesidad, la falta de conocimientos y el alto costo del servicio. [UIT, Global Connectivity Report 2025](source:itu-gcr-2025-ch2). No hay porcentajes mundiales. Quienes responden «no lo necesito» quizá desconozcan lo que ofrece internet, no encuentren contenidos útiles o no sepan cómo acceder a ellos.',
					'Habilidades. No existe una medida mundial de las habilidades digitales. Al menos {lastmileLiteracy} de jóvenes y adultos no sabían leer ni escribir en {lastmileLiteracyYear}. [UNESCO](source:unesco-literacy-2024). Esta cifra solo mide la alfabetización.',
					'Accesibilidad. {lastmileAccess} de personas, el {lastmileAccessShare} del mundo, viven con una discapacidad importante. [OMS](source:who-disability-2026).'
				]
			},
			{
				p: 'Por cada persona que vive sin cobertura de banda ancha móvil, hay al menos {lastmileRatio} que tienen cobertura y no usan internet. Disponer de señal no basta para conectarse.'
			},
			{
				sources: [
					'itu-aggregates-nov-2026-coverage',
					'itu-ff2026-coverage',
					'wb-ddh-itu-datahub',
					'gsma-somic-2026',
					'gsma-somic-2026-developingtelecoms',
					'gsma-somic-2026-techtrends',
					'tracking-sdg7-2026-seforall',
					'worldbank-pr-sdg7-2026',
					'itu-gcr-2025-ch2',
					'unesco-literacy-2024',
					'who-disability-2026'
				]
			}
		]
	}
];
