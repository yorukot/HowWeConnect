/** Spanish text of Part 08, Scene 06, "The last mile". Keys and placeholders are those of `en/divide/lastmile.ts`. */
import type { InfoSection, Plural } from '../../../types';
import type { cues as enCues, scenes as enScenes, ui as enUi } from '../../en/divide/lastmile';

export const ui = {
	'lastmile.figure.beyond':
		'Naranja: sin conexión y fuera del alcance de la banda ancha móvil, repartido por nuestro modelo. Oscuro: con conexión. Gris: sin conexión.',
	'lastmile.figure.within':
		'Naranja: fuera del alcance de la banda ancha móvil, según nuestro modelo. Marrón: sin conexión y al alcance. Tenue: con conexión.'
} satisfies Partial<Record<keyof typeof enUi, string | Plural>>;

export const cues = {
	'lastmile.cables': 'Tenemos cables bajo los océanos.',
	'lastmile.satellites': 'Satélites en el espacio.',
	'lastmile.networks': 'Y redes que los unen.',
	'lastmile.question': 'Entonces, ¿por qué unos {count} de personas siguen sin conexión?',
	'lastmile.beyond': 'Algunas viven fuera del alcance de una red de banda ancha móvil:',
	'lastmile.beyond-count': 'unos {count} de personas, el {share} del mundo; el {africa} de ellas, en África.',
	'lastmile.within': 'Muchas más viven al alcance de una red que no usan:',
	'lastmile.within-count': 'al menos {count}.',
	'lastmile.price':
		'En los países de ingreso bajo, {amount} de datos móviles al mes cuestan normalmente el {share} del ingreso promedio.',
	'lastmile.phone':
		'Para el quinto más pobre de los países de ingreso bajo y mediano, el teléfono con internet más barato cuesta el {share} del ingreso de un mes.',
	'lastmile.power': '{count} de personas no tienen electricidad en casa.',
	'lastmile.reasons':
		'Al preguntarles por qué no usan internet, las personas suelen dar tres razones: no la necesitan, pocas habilidades, el costo.',
	'lastmile.access': '{count} de personas viven con una discapacidad importante.',
	'lastmile.signal': 'Estar conectado requiere más que una señal.'
} satisfies Partial<Record<keyof typeof enCues, string | Plural>>;

export const scenes = {
	lastmile:
		'Alrededor del globo del presente vuelven los cables submarinos, luego los satélites, luego las redes entre ciudades. Las personas siguen como puntos, oscuros para las conectadas y grises para las que no lo están.',
	'lastmile-gaps':
		'Los cables y los satélites se desvanecen. El globo gira hacia África. Una parte de los puntos grises se vuelve naranja: personas que viven fuera del alcance de una red de banda ancha móvil, elegidas lejos de las ciudades grandes. Luego los demás puntos grises se vuelven marrón oscuro y los puntos de las personas conectadas se atenúan: las personas sin conexión que viven al alcance de una red. Son muchas más.',
	'lastmile-barriers':
		'El naranja y el marrón se desvanecen y todos los puntos pasan a segundo plano. El globo se queda quieto mientras aparecen datos breves uno tras otro: el precio de los datos móviles, el precio de un teléfono, la electricidad en casa, las razones que da la gente y la discapacidad. Ninguno se dibuja como una parte de las personas sin conexión.',
	'lastmile-humanity':
		'Los puntos vuelven a primer plano, y el globo vuelve a las personas del presente, oscuras las conectadas y grises las que no lo están.'
} satisfies Partial<Record<keyof typeof enScenes, string>>;

export const info: readonly InfoSection[] = [
	{
		id: 'divide-lastmile',
		title: 'La última milla',
		blocks: [
			{
				p: 'Los cables, los satélites y las redes llegan a casi todo el mundo. Aun así, unos {lastmileOffline} de personas están sin conexión en {lastmileYear}. [UIT, Facts and Figures 2026](source:itu-ff2026-internet-use). Esta escena separa a quienes viven fuera del alcance de una red de quienes viven dentro de él, y nombra algunas razones que se han medido. Todas las cifras de personas son de la UIT, para el mismo año y la misma población, salvo que se nombre otra fuente.'
			},
			{ h: 'Cables, satélites, redes', id: 'divide-lastmile-networks' },
			{
				p: 'Los cables son los de la parte bajo el océano, los satélites los de la parte sobre el espacio, y las líneas entre ciudades las de la primera parte. Aquí se muestran de nuevo, no se miden de nuevo.'
			},
			{ h: 'Fuera del alcance', id: 'divide-lastmile-coverage' },
			{
				p: 'En {lastmileYear}, {lastmileBeyond} de personas, el {lastmileBeyondShare} del mundo, viven fuera del alcance de una señal de banda ancha móvil; {lastmileBeyondAfrica} de ellas viven en África. [UIT, noviembre de 2026](source:itu-aggregates-nov-2026-coverage). [UIT, Facts and Figures 2026](source:itu-ff2026-coverage). Banda ancha móvil significa 3G o mejor, en el sentido en que usan el término la UIT y la GSMA. Fuera del alcance del 4G viven {lastmileBeyond4g} de personas.'
			},
			{
				p: 'Una persona cuenta como cubierta cuando vive dentro del alcance de una señal, la use o no. La cobertura se refiere a la población, no al territorio. A menudo se calcula a partir de las antenas, para el operador que llega a más personas, y no dice nada de la señal en interiores, su velocidad, su precio ni su fiabilidad. [UIT, manual](source:itu-handbook-2026). Los valores de la UIT para {lastmileYear} son predicciones basadas en el crecimiento pasado; no los hay para países concretos.'
			},
			{
				p: 'Los puntos naranjas son un dibujo, no un mapa de cobertura. Para cada país repartimos el total de la UIT para su región según la última cobertura de los países que la forman [UIT, Data Hub, a través del Banco Mundial](source:wb-ddh-itu-datahub), CC BY 4.0, y lo convertimos en puntos, nunca más de los que el país tiene sin conexión. Las cifras por país de este modelo son nuestras y no aparecen en ninguna parte. Los puntos se eligen entre los puntos sin conexión del país, primero los que tienen menos personas alrededor, porque la propia UIT supone que las ciudades y los pueblos están cubiertos. Nunca se elige un punto con más de {lastmileLarge} de personas a menos de {lastmileNear}. En total, se dibujan {lastmilePointsBeyond} de personas fuera del alcance. Un punto no dice nada de dónde viven las personas sin señal.'
			},
			{
				p: 'Que la mayoría de las personas sin señal viva en el campo es probable, pero es un supuesto del método de la UIT, no una medición: la UIT calcula la cobertura rural restando del total de personas cubiertas a las personas de ciudades y pueblos, contadas como cubiertas. Da un {lastmileCoveredRural} de la población rural al alcance de la banda ancha móvil.'
			},
			{ h: 'Al alcance', id: 'divide-lastmile-usage' },
			{
				p: 'Al menos {lastmileWithin} de personas sin conexión viven al alcance de la banda ancha móvil: más de {lastmileWithinTenths} de cada 10 personas sin conexión. Restamos la proporción de personas fuera del alcance de la proporción de personas sin conexión, ambas de la UIT para {lastmileYear}, y multiplicamos por la población de la UIT. Es un límite inferior: supone que nadie fuera del alcance está conectado. Algunas personas sí lo están, por satélite, por líneas fijas o con un viaje al pueblo, así que la cifra real es mayor.'
			},
			{
				p: '{lastmileBeyond} y {lastmileWithin} no suman las personas sin conexión, y ninguna otra cifra de aquí es una parte de ellas.'
			},
			{
				p: 'La GSMA mide otra cosa: quién usa internet móvil en un dispositivo propio. Según su recuento, {lastmileGsma} de personas, el {lastmileGsmaShare} del mundo, vivían al alcance de la banda ancha móvil a finales de {lastmileGsmaYear} pero no usaban internet móvil. [GSMA](source:gsma-somic-2026). [Nota sobre la publicación](source:gsma-somic-2026-developingtelecoms). Eso incluye a personas que se conectan de otras maneras: con un teléfono compartido, una computadora o por wifi. Por eso es más que las personas sin conexión de la UIT, y las dos cifras no deben sumarse ni contraponerse.'
			},
			{ h: 'Por qué la gente sigue sin conexión', id: 'divide-lastmile-barriers' },
			{
				p: 'Ninguna fuente da un desglose mundial de por qué la gente está sin conexión. Los datos que siguen miden cosas distintas, en años distintos. Sus grupos se solapan de maneras que nadie conoce, muchos de sus miembros están conectados, y no son partes de las personas sin conexión. No todas las personas sin conexión enfrentan las mismas barreras.'
			},
			{
				list: [
					'Precio de los datos. El plan más barato de {lastmileAmount} de datos móviles al mes del mayor operador cuesta una mediana del {lastmilePrice} del ingreso mensual promedio en las economías de ingreso bajo. [UIT, Facts and Figures 2026](source:itu-ff2026-affordability). El ingreso promedio (INB por persona) no es el ingreso de los pobres.',
					'Dispositivos. Un teléfono básico que puede usar internet le cuesta al quinto más pobre de la población de los países de ingreso bajo y mediano el {lastmilePhone} de su ingreso mensual, a finales de {lastmileGsmaYear}. Es un cálculo de la GSMA para el teléfono más barato, no lo que la gente pagó. [Notas sobre la publicación de la GSMA](source:gsma-somic-2026-developingtelecoms). [Otra](source:gsma-somic-2026-techtrends).',
					'Electricidad. {lastmilePower} de personas no tenían electricidad en casa en {lastmilePowerYear}. [SEforALL](source:tracking-sdg7-2026-seforall). [Banco Mundial](source:worldbank-pr-sdg7-2026). Las personas sin ella pueden cargar un teléfono en otro lugar; no es un recuento de personas sin conexión.',
					'Razones que da la gente. En las encuestas de hogares, quienes no usan internet nombran con más constancia la falta de necesidad, la falta de habilidades y el alto costo del servicio. [UIT, Global Connectivity Report 2025](source:itu-gcr-2025-ch2). No hay porcentajes mundiales. “No lo necesito” puede referirse a lo que se ofrece, a no conocerlo o a las habilidades; no significa que la gente no quiera internet.',
					'Habilidades. No existe una medida mundial de las habilidades digitales. Al menos {lastmileLiteracy} de jóvenes y adultos no sabían leer ni escribir en {lastmileLiteracyYear}. [UNESCO](source:unesco-literacy-2024). Eso es alfabetización, no habilidades digitales.',
					'Accesibilidad. {lastmileAccess} de personas, el {lastmileAccessShare} del mundo, viven con una discapacidad importante. [OMS](source:who-disability-2026).'
				]
			},
			{
				p: 'La brecha de cobertura es la menor: las personas sin conexión que viven al alcance de una red superan a las que viven fuera de él en al menos {lastmileRatio} a uno. Una señal por sí sola no conecta a nadie.'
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
