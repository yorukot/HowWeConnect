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
	'ending.you': 'Tú también formas parte de esta red.',
	'ending.since': 'Desde que empezaste este viaje…',
	// {duration} is the time, such as "18 minutos y 32 segundos".
	'ending.time': '[[{duration}]]',
	'ending.transferred': 'En todo el mundo han circulado por internet unos',
	// {unit} is one of the units above, in the form that suits {value}.
	'ending.amount': '[[{value}]] {unit}.',
	'ending.all': 'Todo eso en el tiempo que llevas aquí.',
	'ending.message': 'Un mensaje.',
	'ending.photograph': 'Una fotografía.',
	'ending.idea': 'Una idea.',
	'ending.together': 'Miles de millones de personas, conectadas por una red que construimos entre todos.',
	'ending.internet': '[[Esto es internet.]]'
} satisfies Partial<Record<keyof typeof enCues, string | Plural>>;

export const scenes = {
	'ending-home':
		'Los puntos que representan a la población se desvanecen. La cámara gira hacia el Pacífico, donde se ven satélites, un avión, un barco y el cable que une Taiwán y California. Luego regresa al apartamento de la tercera parte. En la pantalla de la computadora aparece la imagen inicial de este sitio.',
	'ending-since':
		'La cámara se aleja de la computadora hasta mostrar la Tierra tal como aparecía al comienzo. Se indican el tiempo que llevas aquí y el volumen estimado de datos transferidos en ese tiempo. Vuelve a aparecer el disco de 1 TB. Se forma una pila de discos con la capacidad necesaria para almacenar esos datos.',
	'ending-earth':
		'La pila desaparece y la Tierra vuelve a girar lentamente. Se distinguen las personas, los cables, los satélites y las estaciones terrestres. Un mensaje recorre el cable que cruza el Pacífico. Aparece la frase «Esto es internet».'
} satisfies Partial<Record<keyof typeof enScenes, string>>;

export const info: readonly InfoSection[] = [
	{
		id: 'divide-ending',
		title: 'Internet somos nosotros',
		blocks: [
			{
				p: 'La escena final vuelve al mapa de población, al avión, al barco y a los satélites. Después seguimos el cable que cruza el Pacífico hasta la costa, la ciudad y la computadora de la tercera parte. Los detalles de cada imagen se explican en las notas de la sección correspondiente.'
			},
			{
				p: 'La pantalla de la computadora muestra un dibujo de la primera imagen de este sitio, hecho con la misma imagen de la Tierra. No es una copia de tu pantalla, y para hacerlo no se lee nada de tu dispositivo.'
			},
			{ h: 'Cuánto ha durado tu viaje', id: 'divide-ending-journey' },
			{
				p: 'El contador solo avanza mientras esta pestaña está visible. Se detiene al ocultarla o minimizarla, o cuando la pestaña queda en reposo. Si inicias el recorrido desde la primera parte, continúa contando durante la exploración libre y conserva el tiempo acumulado al recargar la página en la misma pestaña.'
			},
			{
				p: 'El contador guarda dos duraciones en milisegundos en el almacenamiento de sesión de esta pestaña. Una mide el tiempo desde que llegaste al sitio y la otra, desde que empezó el recorrido. El contador no registra fechas, identificadores ni cookies, ni envía esas duraciones a ningún servidor. El tiempo de recarga queda excluido y los datos se borran al cerrar la pestaña.'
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
				p: 'Para estimar el tráfico durante tu visita, repartimos el volumen anual de la primera parte ({annual} en {year}) entre los segundos del año.'
			},
			{
				table: [
					['Segundos en {year}', '{seconds}'],
					['{annual} ÷ segundos', '{rate} TB por segundo'],
					['Tu viaje', '{rate} TB por segundo × duración en segundos']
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
				p: 'La pila ilustra el espacio de almacenamiento equivalente al volumen de datos transmitidos. El cálculo no presupone que todo ese tráfico se guarde.'
			},
			{ h: 'La última imagen' },
			{
				p: 'En la imagen final se superponen, en tonos más tenues, los puntos de población, los lugares remotos, los satélites, las estaciones terrestres, la red inicial y el cable de la cuarta parte. El mensaje que cruza el Pacífico por ese cable es una ilustración del trayecto.'
			}
		]
	}
];
