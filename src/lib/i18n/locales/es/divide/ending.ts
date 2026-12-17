/** Spanish text of Part 08, Scene 07, "The Internet is us", the end of the whole tour. Keys and placeholders are those of `en/divide/ending.ts`. */
import type { InfoSection, Plural } from '../../../types';
import type { cues as enCues, scenes as enScenes, ui as enUi } from '../../en/divide/ending';

export const ui = {
	// The sentence above the time, for a visitor who did not start the tour at its beginning.
	'ending.arrived': 'Desde que llegaste a este sitio…',
	// Units of the amount of traffic, decimal like those of part one. "many" is for a million and more.
	'ending.terabytes': { one: 'terabyte', many: 'de terabytes', other: 'terabytes' },
	'ending.petabytes': { one: 'petabyte', many: 'de petabytes', other: 'petabytes' },
	'ending.exabytes': { one: 'exabyte', many: 'de exabytes', other: 'exabytes' },
	'ending.zettabytes': { one: 'zettabyte', many: 'de zettabytes', other: 'zettabytes' },
	// The two actions at the very end of the tour.
	'ending.explore': 'Explorar internet',
	'ending.again': 'Reiniciar',
	'ending.actions': 'Fin del recorrido'
} satisfies Partial<Record<keyof typeof enUi, string | Plural>>;

export const cues = {
	'ending.you': 'Y en algún lugar de todo esto estás tú.',
	'ending.since': 'Desde que empezaste este viaje…',
	// {duration} is the time, such as "18 minutos y 32 segundos".
	'ending.time': '[[{duration}]]',
	'ending.transferred': 'El mundo ha transferido unos',
	// {unit} is one of the units above, in the form that suits {value}.
	'ending.amount': '[[{value}]] {unit}.',
	'ending.all': 'Todo eso, en el tiempo que llevas aquí.',
	'ending.message': 'Un mensaje.',
	'ending.photograph': 'Una fotografía.',
	'ending.idea': 'Una idea.',
	'ending.together': 'Miles de millones de personas, conectadas por una red que construimos entre todos.',
	'ending.internet': '[[Esto es internet.]]'
} satisfies Partial<Record<keyof typeof enCues, string | Plural>>;

export const scenes = {
	'ending-home':
		'Las personas del mundo se desvanecen de la Tierra. La vista gira hacia el Pacífico, con sus satélites, un avión, un barco y el cable entre Taiwán y California, y baja sobre Taiwán hasta la ciudad, el edificio y el hogar de la cuarta parte, hasta la computadora. Su pantalla muestra el comienzo de este sitio.',
	'ending-since':
		'La vista deja la computadora y sube hasta la Tierra de la primera imagen. Muestra cuánto ha durado tu viaje y cuánto tráfico ha enviado el mundo en ese tiempo. Luego, un disco duro de 1 TB, el mismo de la primera parte, y una pila de ellos que crece hasta la cantidad de ese tráfico.',
	'ending-earth':
		'La pila se desvanece y vuelve la Tierra entera, girando despacio, con sus personas, cables, satélites y estaciones terrestres dibujados tenuemente. Un mensaje recorre el cable que cruza el Pacífico. La última frase: Esto es internet.'
} satisfies Partial<Record<keyof typeof enScenes, string>>;

export const info: readonly InfoSection[] = [
	{
		id: 'divide-ending',
		title: 'Internet somos nosotros',
		blocks: [
			{
				p: 'La última escena recorre de nuevo los lugares del recorrido: las personas de la séptima parte, el avión, el barco y los satélites de la sexta, el cable de la quinta a través del Pacífico, y la costa, la ciudad y el hogar de la cuarta, hasta la computadora de su comienzo. Cada imagen es la que muestra su parte, y las notas de esa parte valen para ella.'
			},
			{
				p: 'La pantalla de la computadora muestra un dibujo de la primera imagen de este sitio, hecho con la misma imagen de la Tierra. No es una copia de tu pantalla, y para hacerlo no se lee nada de tu dispositivo.'
			},
			{ h: 'Cuánto ha durado tu viaje', id: 'divide-ending-journey' },
			{
				p: 'El tiempo es tiempo de visualización activa. Cuenta mientras esta pestaña está visible y se detiene mientras está oculta, minimizada o en reposo. Empieza cuando inicias el recorrido en la primera parte y continúa por las demás partes, Explorar y las recargas de la página en la misma pestaña.'
			},
			{
				p: 'Se guarda solo en esta pestaña, en el almacenamiento de sesión del navegador: dos duraciones en milisegundos, una desde que llegaste al sitio y otra desde que empezó el recorrido. No hay fecha, ni identificador, ni cookie, no se envía nada a ninguna parte, y al cerrar la pestaña se borra. Mientras una página se recarga, no se cuenta nada.'
			},
			{
				list: [
					'Si no empezaste el recorrido en la primera parte, por ejemplo porque abriste directamente una parte posterior, solo sabemos cuánto tiempo llevas en el sitio, y la frase lo dice.',
					'Si lo guardado no se puede leer, la cuenta vuelve a empezar desde ese momento.',
					'“Reiniciar” pone el tiempo a cero.'
				]
			},
			{ h: 'El tráfico durante tu viaje', id: 'divide-ending-traffic' },
			{
				p: 'La cantidad usa la estimación de la primera parte, {annual} en {year}, repartida por igual a lo largo del año:'
			},
			{
				table: [
					['Segundos en {year}', '{seconds}'],
					['{annual} ÷ segundos', '{rate} TB por segundo'],
					['Tu viaje', '{rate} TB por segundo × sus segundos']
				]
			},
			{
				p: 'Es el promedio anual multiplicado por tu tiempo. No es una medición del tráfico mientras estabas aquí: el tráfico real cambia con la hora y el día. Las unidades son decimales, como en la primera parte: 1 TB son 10¹² bytes, 1 PB son 10¹⁵, 1 EB son 10¹⁸ y 1 ZB son 10²¹. La cantidad se redondea hacia abajo, a tres cifras significativas como máximo.'
			},
			{ h: 'Los discos', id: 'divide-ending-drives' },
			{
				p: 'La pila está hecha con el disco duro de 1 TB de la primera parte. El número de discos es la cantidad en bytes dividida por 10¹². Una parte de un disco se dibuja como una parte de su altura.'
			},
			{
				p: 'Los discos muestran cuánto almacenamiento llenaría el tráfico. El tráfico son datos que se mueven de una conexión a otra. No se guarda, y la pila no significa que alguien lo almacene.'
			},
			{ h: 'La última imagen' },
			{
				p: 'La Tierra del final muestra, más tenues que en sus propias partes, las personas de la séptima parte, los lugares remotos, los satélites y las estaciones terrestres de la sexta, la red de la primera imagen y el cable de la quinta. Un mensaje cruza el Pacífico por el cable. Está dibujado para explicar y no muestra tráfico real.'
			}
		]
	}
];
