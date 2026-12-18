/** Spanish text of Part 08, Scene 03, "How much does the Internet cost?". Keys and placeholders are those of `en/divide/cost.ts`. */
import type { InfoSection, Plural } from '../../../types';
import type { cues as enCues, scenes as enScenes, ui as enUi } from '../../en/divide/cost';

export const ui = {
	'cost.tier': '{from} a {to}',
	'cost.tier-up': '{from} o más',
	'cost.the': '{place}',
	'cost.hours-minutes': '{hours} {minutes}',
	// Rows of the tables in the notes.
	'cost.offer': '{gb} durante {days} por {price} ({usd}).',
	'cost.offer-daily': '{gb} diarios durante {days} más un bono único de {once} por {price} ({usd}).',
	'cost.offer-next': 'La siguiente opción ofrece {offer}',
	// A row of the table for a country where the budget buys nothing; {offer} is a whole sentence as above.
	'cost.offer-none': 'No hay planes por {budget}. La opción más barata ofrece {offer}',
	// Two sentences in one cell of the table, one after the other, with a space between them.
	'cost.cell': '{first} {second}',
	'cost.fixed-free': '{price} al mes, {speed}, sin cargo de instalación.',
	'cost.fixed-install': '{price} al mes por {speed}. La instalación cuesta el {install} de la cuota mensual.',
	'cost.work-row': '{price} por {gb}, salario de {wage} por hora ({year}): {time}.',

	// The names in the pictures. The first line names a place; the lines below are filled in.
	'divide.cost-group-high': 'Ingreso alto\n{costGroupHigh}',
	'divide.cost-group-upperMiddle': 'Ingreso mediano alto\n{costGroupUpperMiddle}',
	'divide.cost-group-lowerMiddle': 'Ingreso mediano bajo\n{costGroupLowerMiddle}',
	'divide.cost-group-low': 'Ingreso bajo\n{costGroupLow}',
	'divide.cost-target': 'Meta < {costTarget}',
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
	'cost.basket':
		'¿Qué porcentaje del ingreso mensual por persona se necesita para un plan móvil básico de al menos {gb}?',
	'cost.twenty':
		'La mediana de ese porcentaje en los países de ingreso bajo es unas {ratio} veces la de los de ingreso alto.',
	'cost.work': 'Con el salario mediano local, ¿cuánto hay que trabajar para pagar un mes de datos móviles?',
	'cost.employee': '{short} en {shortPlace} y {long} en {longPlace}, aproximadamente.',
	'cost.close': 'Incluso donde hay cobertura, muchas personas no pueden pagar el servicio.'
} satisfies Partial<Record<keyof typeof enCues, string | Plural>>;

export const scenes = {
	'cost-income':
		'Cuatro barras naranjas muestran qué porcentaje del ingreso mensual cuesta un plan de datos. De mayor a menor nivel de ingreso, las medianas son del 0,4 %, 1,2 %, 2,8 % y 8 %. Una línea vertical marca la meta del 2 %.',
	'cost-work':
		'En lugar de las barras aparecen ocho relojes. Cada vuelta de la aguja representa una hora de trabajo. En el Reino Unido la aguja no completa una vuelta, mientras que en Malí y Burkina Faso da varias. La cámara vuelve a la Tierra.'
} satisfies Partial<Record<keyof typeof enScenes, string>>;

export const info: readonly InfoSection[] = [
	{
		id: 'divide-cost',
		title: '¿Cuánto cuesta internet?',
		blocks: [
			{
				p: 'El gráfico compara el precio de los datos móviles en relación con el ingreso. Los relojes lo expresan en horas de trabajo. Las tablas incluyen también ejemplos de un operador por país con un presupuesto de {costBudget} y tarifas de internet en casa. Los límites de datos y la vigencia varían.'
			},
			{ h: 'Qué compra el mismo dinero', id: 'divide-cost-ten' },
			{
				p: 'El {costChecked} consultamos las tarifas de un operador por país y seleccionamos la opción estándar que ofrece más datos dentro del presupuesto. Exigimos una vigencia mínima de {costMinDays}, las cuatro semanas de referencia de la UIT. [UIT](source:itu-ipb-manual-2025). Consideramos solo las ofertas disponibles para cualquier adulto con una SIM de prepago de ese operador. Excluimos promociones, ofertas por edad o portabilidad, bonos y datos limitados a ciertas horas o a una aplicación concreta. Si el operador permite acumular paquetes activos, sumamos tantos como admite el presupuesto. En caso de duda, contamos solo uno. Estos criterios son nuestros.'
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
				p: 'Los precios en otras monedas se convierten con los tipos de cambio comprador del mediodía en Nueva York del {costRateDate}. [Reserva Federal, H.10](source:fed-h10-2026-12-14). Algunas ofertas se alejan del presupuesto solo un pequeño porcentaje, así que un pequeño movimiento del dólar cambia el resultado: el plan de cuatro semanas de México está solo unos centavos por encima.'
			},
			{
				list: [
					'Un operador por país, en un día. Otros operadores y sus otras marcas pueden vender más por menos. Elegimos el operador con más suscripciones donde pudimos. En México y Brasil, los mayores operadores no dejaron que nuestro programa leyera sus páginas, así que las ofertas son las de Movistar y Claro, que no son los mayores. No representan a sus países.',
					'Estados Unidos: el precio de Verizon Prepaid no incluye impuestos ni cargos, así que el precio real es mayor. No se revisaron las marcas más baratas de Verizon, así que este ejemplo no representa a todos los operadores estadounidenses.',
					'Japón: Docomo no vende a consumidores ningún plan de datos prepago que hayamos encontrado; el siguiente escalón es su plan en línea ahamo, un contrato mensual.',
					'México: {costShortMEX} Dura {costShortDaysMEX}, menos de cuatro semanas, así que no cuenta.',
					'En la India, el plan ofrece datos diarios durante {costDaysIND} y una cantidad adicional por una sola vez. Los datos diarios sin usar caducan cada día.',
					'Brasil: una pregunta frecuente en la misma página cuenta los datos de YouTube dentro de la cantidad, lo que dejaría menos para el uso general. Seguimos la oferta en sí.',
					'Tailandia: el paquete barato incluye un código de descuento de una cadena de restaurantes. Muchos paquetes tailandeses limitan la velocidad a unos pocos megabits por segundo.',
					'La vigencia varía: el plan de la India dura {costDaysIND}, el de Taiwán {costDaysTWN}, los demás unas cuatro semanas. Un gigabyte tampoco dice nada de la velocidad.',
					'Los impuestos están incluidos donde la página lo dice (Japón, Singapur, Tailandia, Sudáfrica, Alemania); en Taiwán, la India, México y Brasil la página no lo dice.',
					'Son ofertas publicadas, no lo que la gente usa ni paga en una factura típica. Las ofertas cambian a menudo.'
				]
			},
			{
				p: 'En {costWorldMedianYear}, la mediana del precio del plan móvil básico de la UIT era de {costWorldMedian}, sobre las {costPriced} economías con un precio en dólares estadounidenses: {costBelow} por debajo, {costAtMedian} exactamente en ella y {costAbove} por encima. [UIT](source:itu-ipb-2008-2025), [UIT](source:itu-ipb-2025-baskets).'
			},
			{ h: 'Una conexión en casa', id: 'divide-cost-home' },
			{
				p: 'Los precios de las conexiones en casa son los de la cesta de banda ancha fija de la UIT para 2025: el plan más barato del mayor operador con al menos 5 GB al mes, impuestos incluidos, en dólares estadounidenses. [UIT](source:itu-ipb-2025-baskets). El plan más barato de un país puede tener mil veces la velocidad del de otro, así que las tablas solo comparan planes dentro de un mismo grupo de velocidad anunciada. La velocidad anunciada no es la velocidad medida.'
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
				p: 'El plan de Brasil reduce la velocidad después de {costCapBRA}, así que no está en ninguno de los dos grupos: {costHomeTableBRA} Los cargos de instalación no están en el precio mensual; las tablas los dan como proporción de él. No se conoce la duración del contrato.'
			},
			{ h: 'Un mes de ingreso', id: 'divide-cost-income' },
			{
				p: 'Cada barra indica la mediana del porcentaje del ingreso mensual que cuesta el plan en cada grupo de economías. El ingreso mensual es el ingreso nacional bruto anual por habitante dividido entre doce. La población incluye a los niños.'
			},
			{
				p: 'En {costIncomeYear}, la UIT tomó como referencia el plan móvil de solo datos más barato del principal operador de cada economía con un mínimo de {costBasketGb} al mes. Para las {costEconomies} economías estudiadas, la UIT publicó la mediana de cada grupo de ingreso del Banco Mundial. La mediana es el valor central al ordenar las economías por el porcentaje del ingreso necesario para pagar el plan. [UIT, Facts and Figures {costIncomeYear}](source:itu-ff2026-affordability).'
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
				p: 'La UIT redondea las medianas a un decimal. Con las cifras publicadas, la mediana del grupo de ingreso bajo equivale a {costRatio} veces la del grupo de ingreso alto. Antes del redondeo, la razón podría estar entre {costRatioMin} y {costRatioMax}. De ahí que hablemos de una cifra aproximada. El volumen de datos, la velocidad y la cobertura de los planes varían entre países.'
			},
			{
				p: 'La línea es una meta, no una medición: banda ancha básica por menos del {costTarget} del ingreso mensual. [Comisión de la Banda Ancha](source:broadband-commission-target-2). En {costIncomeYear}, {costMeets} de {costOf} economías la cumplen para los datos móviles, y {costMeetsFixed} de {costOfFixed} para una conexión en casa, donde las medianas son aún más altas:'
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
				p: 'Un empleado típico es el empleado mediano: la mitad gana menos y la mitad más. Los empleados son solo una parte de quienes trabajan: el {costEmployeesMLI} en Malí y el {costEmployeesBFA} en Burkina Faso, frente al {costEmployeesGBR} en el Reino Unido. [ILOSTAT](source:ilostat-emp-ste-2026-12). Los agricultores, los comerciantes y los trabajadores familiares no están en la mediana. Los ingresos son estimaciones de encuestas y cambian de un año a otro: con la mediana salarial de un año antes, un mes de datos llevaría {costTimeYearBeforeBFA} en lugar de {costTimeBFA} en Burkina Faso, y {costTimeYearBeforeMLI} en lugar de {costTimeMLI} en Malí. Con el salario medio, que los ingresos altos hacen subir, los tiempos serían más cortos. [ILOSTAT](source:ilostat-ear-ehra-2026-12). Las horas son las que declaran los empleados de cada país. [ILOSTAT](source:ilostat-how-xees-2026-12), [ILOSTAT](source:ilostat-ear-emtm-2026-12).'
			},
			{ h: 'Fuentes y derechos' },
			{
				p: 'Los valores de la UIT proceden de dos publicaciones. Las ICT Price Baskets, edición de diciembre de 2025, no indican ninguna licencia, y el sitio web de la UIT se reserva todos los derechos: citamos sus valores como hechos, mencionando la fuente, y no difundimos los archivos. Facts and Figures 2026 se publica bajo la licencia CC BY-NC-SA 3.0 IGO: mostramos sus valores citando la fuente en este sitio no comercial. Las ofertas son hechos leídos en las páginas de los operadores, nombradas con un enlace. ILOSTAT y el Banco Mundial publican bajo CC BY 4.0. Los tipos de cambio de la Reserva Federal son de dominio público.'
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
