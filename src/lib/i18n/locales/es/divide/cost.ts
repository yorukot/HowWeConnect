/** Spanish text of Part 08, Scene 03, "How much does the Internet cost?". Keys and placeholders are those of `en/divide/cost.ts`. */
import type { InfoSection, Plural } from '../../../types';
import type { cues as enCues, scenes as enScenes, ui as enUi } from '../../en/divide/cost';

export const ui = {
	// Pieces of the names below. {gb} is an amount such as "10 GB", {days} such as "30 días".
	'cost.amount': '{gb} · {days}',
	'cost.daily': '{gb} al día · {days}',
	'cost.once': '+ {gb} una vez',
	'cost.nothing': '{budget}: nada',
	'cost.next': '{price}: {gb}',
	'cost.monthly': '{price} al mes · {speed}',
	// Follows "planes de": "planes de 10 a 99 Mbps", "planes de 100 Mbps o más".
	'cost.tier': '{from} a {to}',
	'cost.tier-up': '{from} o más',
	'cost.share': '{share} · {blocks}',
	'cost.blocks': { one: '{count} bloque', many: '{count} de bloques', other: '{count} bloques' },
	// Spanish names these countries well without an article.
	'cost.the': '{place}',
	'cost.hours-minutes': '{hours} {minutes}',
	// Rows of the tables in the notes.
	'cost.offer': '{gb} por {days}, {price} ({usd}).',
	'cost.offer-daily': '{gb} al día por {days}, y {once} una vez, {price} ({usd}).',
	'cost.offer-next': 'Siguiente: {offer}',
	'cost.fixed-free': '{price} al mes, {speed}, sin cargo de instalación.',
	'cost.fixed-install': '{price} al mes, {speed}; instalación: {install} del precio mensual.',
	'cost.work-row': '{price} por {gb}, salario de {wage} por hora ({year}): {time}.',

	// The names in the pictures. The first line names a place; the lines below are filled in.
	'divide.cost-ten-twn': 'Taiwán · Chunghwa\n{costTenTWN}',
	'divide.cost-ten-jpn': 'Japón · Docomo\n{costTenJPN}',
	'divide.cost-ten-sgp': 'Singapur · Singtel\n{costTenSGP}',
	'divide.cost-ten-ind': 'India · Jio\n{costTenIND}',
	'divide.cost-ten-tha': 'Tailandia · True\n{costTenTHA}',
	'divide.cost-ten-zaf': 'Sudáfrica · Vodacom\n{costTenZAF}',
	'divide.cost-ten-deu': 'Alemania · O2\n{costTenDEU}',
	'divide.cost-ten-mex': 'México · Movistar\n{costTenMEX}',
	'divide.cost-ten-bra': 'Brasil · Claro\n{costTenBRA}',
	'divide.cost-ten-usa': 'Estados Unidos · Verizon\n{costTenUSA}',
	'divide.cost-home-ind': 'India\n{costHomeIND}',
	'divide.cost-home-zaf': 'Sudáfrica\n{costHomeZAF}',
	'divide.cost-home-mex': 'México\n{costHomeMEX}',
	'divide.cost-home-twn': 'Taiwán\n{costHomeTWN}',
	'divide.cost-home-deu': 'Alemania\n{costHomeDEU}',
	'divide.cost-group-high': 'Ingreso alto\n{costGroupHigh}',
	'divide.cost-group-upperMiddle': 'Ingreso mediano alto\n{costGroupUpperMiddle}',
	'divide.cost-group-lowerMiddle': 'Ingreso mediano bajo\n{costGroupLowerMiddle}',
	'divide.cost-group-low': 'Ingreso bajo\n{costGroupLow}',
	'divide.cost-target': 'Meta: {costTarget} del ingreso',
	'divide.cost-work-gbr': 'Reino Unido\n{costWorkGBR}',
	'divide.cost-work-idn': 'Indonesia\n{costWorkIDN}',
	'divide.cost-work-usa': 'Estados Unidos\n{costWorkUSA}',
	'divide.cost-work-bra': 'Brasil\n{costWorkBRA}',
	'divide.cost-work-ind': 'India\n{costWorkIND}',
	'divide.cost-work-pak': 'Pakistán\n{costWorkPAK}',
	'divide.cost-work-mli': 'Malí\n{costWorkMLI}',
	'divide.cost-work-bfa': 'Burkina Faso\n{costWorkBFA}'
} satisfies Partial<Record<keyof typeof enUi, string | Plural>>;

export const cues = {
	'cost.question': '¿Cuántos datos móviles puedes comprar con unos',
	// {budget} is "10 USD", shown large.
	'cost.budget': '[[{budget}?]]',
	'cost.cube': 'Cada cubo es un gigabyte que ese dinero compra para al menos {days}.',
	'cost.empty': 'Un cuadrado vacío: ningún plan así cuesta tan poco.',
	'cost.cents': 'A veces, unos centavos deciden si puedes comprar siquiera un mes de datos.',
	'cost.same': 'El mismo dinero compra cantidades muy distintas de internet.',
	'cost.home': 'Una conexión en casa se paga cada mes.',
	// {tier} is "10 a 99 Mbps"; the two places are the cheapest and the dearest of that group.
	'cost.home-range': 'Para planes de {tier}: de {low} en {lowPlace} a {high} en {highPlace}.',
	'cost.worth': 'Pero {budget} no valen lo mismo en todas partes.',
	'cost.income': 'Toma un mes de ingreso promedio.',
	'cost.units': '[[{units}]] bloques iguales',
	'cost.basket': 'El plan móvil más barato con al menos {gb} al mes ocupa esta cantidad de ellos:',
	'cost.twenty':
		'El mismo plan básico se lleva una parte del ingreso unas {ratio} veces mayor en las economías de ingreso bajo que en las de ingreso alto.',
	'cost.work': '¿Cuánto tendrías que trabajar para pagar un mes de datos móviles?',
	'cost.employee': 'Un empleado típico en {shortPlace}: {short}. En {longPlace}: {long}.',
	'cost.close': 'Una red puede llegar a un lugar y seguir fuera del alcance de quienes viven allí.'
} satisfies Partial<Record<keyof typeof enCues, string | Plural>>;

export const scenes = {
	'cost-ten':
		'La Tierra gira desde Asia, sobre el Pacífico, hacia América y vuelve sobre Europa y África. En diez países se elevan cubos azules de un gigabyte donde unos diez dólares estadounidenses compran al menos cuatro semanas de datos móviles a un operador: en la India, un campo ancho de pilas pequeñas, una por cada día de un plan de tres meses, con un montón al lado para los datos que llegan una sola vez; montones pequeños en Brasil, Tailandia, Sudáfrica y Taiwán; un solo cubo en Alemania. En Japón, Singapur, México y Estados Unidos, el lugar queda como un cuadrado vacío. El nombre de cada lugar dice qué compra allí el dinero y cuánto cuesta el plan más barato por encima de él.',
	'cost-home':
		'Los cubos se hunden. Unos nombres sobre la Tierra dan el precio mensual de una conexión en casa de velocidad parecida en la India, Sudáfrica, Taiwán y Alemania; la más cara cuesta varias veces la más barata.',
	'cost-income':
		'La vista baja hasta un suelo donde un mes de ingreso promedio está dispuesto como mil bloques de metal iguales, veinte en cada fila. Se elevan bloques naranjas por el precio de un plan móvil básico en cuatro grupos de países, de unos pocos en las economías de ingreso alto a cuatro filas en las de ingreso bajo. Una línea tras la primera fila marca la proporción del ingreso fijada como meta.',
	'cost-work':
		'Los bloques se hunden, y ocho espirales de marcas de minutos se enrollan una al lado de otra, una vuelta por cada hora de trabajo que paga un mes de datos móviles: menos de una vuelta en el Reino Unido, muchas vueltas en Malí y Burkina Faso. Luego la vista vuelve a subir hasta la Tierra.'
} satisfies Partial<Record<keyof typeof enScenes, string>>;

export const info: readonly InfoSection[] = [
	{
		id: 'divide-cost',
		title: '¿Cuánto cuesta internet?',
		blocks: [
			{
				p: 'La escena hace tres preguntas distintas sobre el precio. ¿Qué compran unos {costBudget} a un operador en diez países? ¿Qué parte del ingreso promedio se lleva un plan móvil básico en cuatro grupos de países? ¿Y cuánto trabaja por él un empleado típico en ocho economías? Ninguna es el precio de “internet”.'
			},
			{ h: 'Qué compra el mismo dinero', id: 'divide-cost-ten' },
			{
				p: 'Para cada país leímos las páginas de tarifas de un operador el {costChecked} y tomamos, de sus ofertas estándar, la compra que da más datos con el presupuesto. Debe durar al menos {costMinDays}, las cuatro semanas de las cestas de precios de la UIT. [UIT](source:itu-ipb-manual-2025). Debe estar abierta a cualquier adulto con una tarjeta SIM prepago del operador: sin promociones, sin grupos de edad, sin ofertas para quienes traen su número de otro operador. No cuentan los datos solo nocturnos, los datos para una sola aplicación como YouTube ni las bonificaciones. Si varios paquetes pueden estar activos a la vez, cuentan tantas veces como permite el presupuesto; si la página no dice nada, una vez. Es nuestra regla, no un estándar.'
			},
			{
				table: [
					['Taiwán, Chunghwa Telecom', '{costTableTWN}'],
					['Japón, NTT Docomo (ahamo)', '{costTableJPN}'],
					['Singapur, Singtel (hi!)', '{costTableSGP}'],
					['India, Jio', '{costTableIND}'],
					['Tailandia, True', '{costTableTHA}'],
					['Sudáfrica, Vodacom', '{costTableZAF}'],
					['Alemania, O2', '{costTableDEU}'],
					['México, Movistar', '{costTableMEX}'],
					['Brasil, Claro', '{costTableBRA}'],
					['Estados Unidos, Verizon Prepaid', '{costTableUSA}']
				]
			},
			{
				p: 'Las ofertas tal como se publicaron: [Chunghwa Telecom](source:twn-cht-prepaid-recharge-2026-12-17), [ahamo](source:jpn-ahamo-plan-2026-12-17), [hi! by Singtel](source:sgp-singtel-hi-2026-12-17), [Jio](source:ind-jio-prepaid-list-2026-12-17), [True](source:tha-true-package-2026-12-17), [Vodacom](source:zaf-vodacom-prepaid-data-2026-12-17), [O2](source:deu-o2-prepaid-pricelist-2026-07), [Movistar](source:mex-movistar-recarga-2026-12-17), [Claro](source:bra-claro-prezao-2026-12-17), [Verizon](source:usa-verizon-prepaid-plans-2026-12-17).'
			},
			{
				p: 'Los precios en otras monedas se convierten con los tipos de cambio comprador del mediodía en Nueva York del {costRateDate}. [Reserva Federal, H.10](source:fed-h10-2026-12-14). Algunas ofertas se alejan del presupuesto solo un pequeño porcentaje, así que un pequeño movimiento del dólar cambia el resultado: el plan de cuatro semanas de México está solo unos centavos por encima. Por eso la escena dice “unos”.'
			},
			{
				list: [
					'Un operador por país, en un día. Otros operadores y sus otras marcas pueden vender más por menos. Elegimos el operador con más suscripciones donde pudimos. En México y Brasil, los mayores operadores no dejaron que nuestro programa leyera sus páginas, así que las ofertas son las de Movistar y Claro, que no son los mayores. No representan a sus países.',
					'Estados Unidos: el precio de Verizon Prepaid no incluye impuestos ni cargos, así que el precio real es mayor. No se revisaron las marcas más baratas de Verizon, así que la escena no dice nada de todos los operadores estadounidenses.',
					'Japón: Docomo no vende a consumidores ningún plan de datos prepago que hayamos encontrado; el siguiente escalón es su plan en línea ahamo, un contrato mensual.',
					'México: {costShortMEX} Dura {costShortDaysMEX}, menos de cuatro semanas, así que no cuenta.',
					'India: el plan da una cantidad al día durante {costDaysIND}, y algunos datos una sola vez. Se dibuja como una pila de cubos por cada día y un montón al lado, nunca como un solo bloque: los datos no usados un día se pierden al siguiente, y ninguna ventana de cuatro semanas contiene la cantidad entera.',
					'Brasil: una pregunta frecuente en la misma página cuenta los datos de YouTube dentro de la cantidad, lo que dejaría menos para el uso general. Seguimos la oferta en sí.',
					'Tailandia: el paquete barato incluye un código de descuento de una cadena de restaurantes. Muchos paquetes tailandeses limitan la velocidad a unos pocos megabits por segundo.',
					'La vigencia varía: el plan de la India dura {costDaysIND}, el de Taiwán {costDaysTWN}, los demás unas cuatro semanas. Un gigabyte tampoco dice nada de la velocidad.',
					'Los impuestos están incluidos donde la página lo dice (Japón, Singapur, Tailandia, Sudáfrica, Alemania); en Taiwán, la India, México y Brasil la página no lo dice.',
					'Son ofertas publicadas, no lo que la gente usa ni paga en una factura típica. Las ofertas cambian a menudo.'
				]
			},
			{
				p: 'Cada cubo es un gigabyte, y un montón tiene tantos cubos como gigabytes, así que lo proporcional a los datos es su volumen, nunca su arista. Los cubos se dibujan mucho más grandes que los lugares reales: un montón está sobre la capital y puede tapar a los vecinos. En {costWorldMedianYear}, la mediana del precio del plan móvil básico de la UIT era de {costWorldMedian}, sobre las {costPriced} economías con un precio en dólares estadounidenses: {costBelow} por debajo, {costAtMedian} exactamente en ella y {costAbove} por encima. [UIT](source:itu-ipb-2008-2025), [UIT](source:itu-ipb-2025-baskets).'
			},
			{ h: 'Una conexión en casa', id: 'divide-cost-home' },
			{
				p: 'Los precios de las conexiones en casa son los de la cesta de banda ancha fija de la UIT para 2025: el plan más barato del mayor operador con al menos 5 GB al mes, impuestos incluidos, en dólares estadounidenses. [UIT](source:itu-ipb-2025-baskets). El plan más barato de un país puede tener mil veces la velocidad del de otro, así que la escena solo compara planes dentro de un mismo grupo de velocidad anunciada. La velocidad anunciada no es la velocidad medida.'
			},
			{ p: 'Planes de {costTierLow}, sin límite de datos:' },
			{
				table: [
					['India', '{costHomeTableIND}'],
					['Sudáfrica', '{costHomeTableZAF}'],
					['México', '{costHomeTableMEX}'],
					['Taiwán', '{costHomeTableTWN}'],
					['Alemania', '{costHomeTableDEU}']
				]
			},
			{ p: 'Planes de {costTierHigh}, sin límite de datos:' },
			{
				table: [
					['Tailandia', '{costHomeTableTHA}'],
					['Japón', '{costHomeTableJPN}'],
					['Estados Unidos', '{costHomeTableUSA}'],
					['Singapur', '{costHomeTableSGP}']
				]
			},
			{
				p: 'El plan de Brasil ({costHomeTableBRA}) reduce la velocidad después de 5 GB, así que no está en ninguno de los dos grupos. Los cargos de instalación no están en el precio mensual; las tablas los dan como proporción de él. No se conoce la duración del contrato.'
			},
			{ h: 'Un mes de ingreso', id: 'divide-cost-income' },
			{
				p: 'Los {costUnits} bloques son un mes de ingreso promedio: el ingreso nacional bruto por persona, dividido entre doce. Es el ingreso de todo un país dividido entre todos, niños incluidos. No es un salario ni el presupuesto de un hogar. Cada bloque es el {costUnit} de ese ingreso.'
			},
			{
				p: 'El precio es la cesta móvil de solo datos de la UIT: el plan publicado más barato con al menos {costBasketGb} al mes del mayor operador de cada economía, en {costIncomeYear}. La UIT da la mediana de cada grupo de ingreso del Banco Mundial, sobre {costEconomies} economías. La mediana de un grupo es el centro de sus países, no un promedio ni un país concreto. [UIT, Facts and Figures {costIncomeYear}](source:itu-ff2026-affordability).'
			},
			{
				table: [
					['Economías de ingreso alto', '{costIncomeHigh}'],
					['Economías de ingreso mediano alto', '{costIncomeUpperMiddle}'],
					['Economías de ingreso mediano bajo', '{costIncomeLowerMiddle}'],
					['Economías de ingreso bajo', '{costIncomeLow}'],
					['El mundo', '{costWorld}']
				]
			},
			{
				p: 'La UIT redondea las medianas a un decimal. La mediana de ingreso bajo es {costRatio} veces la de ingreso alto, pero antes de redondear podría ser cualquier valor entre {costRatioMin} y {costRatioMax} veces, así que la escena dice “unas”. Los planes de la cesta difieren en datos, velocidad y cobertura: el mismo plan básico no es la misma internet.'
			},
			{
				p: 'La línea es una meta, no una medición: banda ancha básica por menos del {costTarget} del ingreso mensual, {costTargetUnits}. [Comisión de la Banda Ancha](source:broadband-commission-target-2). En {costIncomeYear}, {costMeets} de {costOf} economías la cumplen para los datos móviles, y {costMeetsFixed} de {costOfFixed} para una conexión en casa, donde las medianas son aún más altas:'
			},
			{
				table: [
					['Economías de ingreso alto', '{costFixedHigh}'],
					['Economías de ingreso mediano alto', '{costFixedUpperMiddle}'],
					['Economías de ingreso mediano bajo', '{costFixedLowerMiddle}'],
					['Economías de ingreso bajo', '{costFixedLow}']
				]
			},
			{ h: 'Tiempo de trabajo', id: 'divide-cost-work' },
			{
				p: 'El tiempo es el precio mensual de la cesta móvil de solo datos de la UIT para 2025 en moneda local, dividido entre la mediana de los ingresos brutos por hora de los empleados en la misma moneda. [UIT](source:itu-ipb-2025-baskets), [ILOSTAT](source:ilostat-ear-ehrm-2026-12). No hace falta ningún tipo de cambio. Los precios incluyen impuestos; los ingresos son antes del impuesto sobre la renta en los ocho casos y del último año con datos. Los tiempos se redondean a cinco minutos, y a la hora por encima de diez horas.'
			},
			{
				table: [
					['Reino Unido', '{costWorkTableGBR}'],
					['Indonesia', '{costWorkTableIDN}'],
					['Estados Unidos', '{costWorkTableUSA}'],
					['Brasil', '{costWorkTableBRA}'],
					['India', '{costWorkTableIND}'],
					['Pakistán', '{costWorkTablePAK}'],
					['Malí', '{costWorkTableMLI}'],
					['Burkina Faso', '{costWorkTableBFA}']
				]
			},
			{
				p: 'Las economías son las dos más pobladas de cada grupo de ingreso del Banco Mundial entre aquellas cuyos datos pasan nuestras comprobaciones: ingresos recientes para todo el país, en la misma moneda que el precio. [Banco Mundial](source:worldbank-income-fy2027), [Banco Mundial](source:worldbank-gni-atlas-2025), [Banco Mundial](source:worldbank-population). No hay ingresos comparables para Taiwán, así que no está entre ellas.'
			},
			{
				p: 'Un empleado típico es el empleado mediano: la mitad gana menos y la mitad más. Los empleados son solo una parte de quienes trabajan: el {costEmployeesMLI} en Malí y el {costEmployeesBFA} en Burkina Faso, frente al {costEmployeesGBR} en el Reino Unido. [ILOSTAT](source:ilostat-emp-ste-2026-12). Los agricultores, los comerciantes y los trabajadores familiares no están en la mediana. Los ingresos son estimaciones de encuestas: en Malí y Burkina Faso, un año de salario más o menos mueve el tiempo en horas. Con el salario medio, que los ingresos altos hacen subir, los tiempos serían más cortos. [ILOSTAT](source:ilostat-ear-ehra-2026-12). Las horas son las que declaran los empleados de cada país. [ILOSTAT](source:ilostat-how-xees-2026-12), [ILOSTAT](source:ilostat-ear-emtm-2026-12).'
			},
			{ h: 'Fuentes y derechos' },
			{
				p: 'Los valores de la UIT proceden de las ICT Price Baskets, edición de diciembre de 2025, y de Facts and Figures 2026, que la UIT publica bajo la licencia CC BY-NC-SA 3.0 IGO; los mostramos citando la fuente en este sitio no comercial y no difundimos los archivos. Las ofertas son hechos leídos en las páginas de los operadores, nombradas con un enlace. ILOSTAT y el Banco Mundial publican bajo CC BY 4.0. Los tipos de cambio de la Reserva Federal son de dominio público.'
			},
			{
				sources: [
					'itu-ipb-manual-2025',
					'itu-ipb-2008-2025',
					'itu-ipb-2025-baskets',
					'itu-ff2026-affordability',
					'broadband-commission-target-2',
					'fed-h10-2026-12-14',
					'twn-cht-prepaid-recharge-2026-12-17',
					'jpn-ahamo-plan-2026-12-17',
					'sgp-singtel-hi-2026-12-17',
					'ind-jio-prepaid-list-2026-12-17',
					'tha-true-package-2026-12-17',
					'zaf-vodacom-prepaid-data-2026-12-17',
					'deu-o2-prepaid-pricelist-2026-07',
					'mex-movistar-recarga-2026-12-17',
					'bra-claro-prezao-2026-12-17',
					'usa-verizon-prepaid-plans-2026-12-17',
					'ilostat-ear-ehrm-2026-12',
					'ilostat-ear-ehra-2026-12',
					'ilostat-ear-emtm-2026-12',
					'ilostat-how-xees-2026-12',
					'ilostat-emp-ste-2026-12',
					'worldbank-income-fy2027',
					'worldbank-gni-atlas-2025'
				]
			}
		]
	}
];
