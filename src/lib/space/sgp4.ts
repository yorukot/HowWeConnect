/**
 * Where a catalogued satellite is, as exactly as its published elements allow.
 *
 * The elements of the catalogue are averages made for one theory, SGP4, and give right positions
 * only with it. This is SGP4 with its part for high orbits (Hoots and Roehrich 1980, in the form of
 * Vallado, Crawford, Hujsak and Kelso 2006, "Revisiting Spacetrack Report #3", AIAA 2006-6753). It is
 * ported from the Python package `sgp4` 2.27 by Brandon Rhodes (MIT licence), which gives the same
 * numbers as Vallado's code; names of quantities follow that code, so that the two can be compared.
 *
 * It serves one satellite at a time: its data, its path, its track on the ground. The thousands are
 * drawn by the short form in `interpolate.ts`.
 *
 * A propagated position is a calculation. The paper calls such elements "accurate to about a kilometer
 * or so at epoch", from where the error "quickly" grows. A satellite that uses its engine is not predicted.
 */
import { Vector3 } from 'three';

const TAU = 2 * Math.PI;
const DEG = Math.PI / 180;

/** WGS 72, with which the elements are made. Kilometres and minutes. */
export const RE = 6378.135;
export const MU = 398600.8;
export const J2 = 0.001082616;
const J3 = -0.00000253881;
const J4 = -0.00000165597;
const J3OJ2 = J3 / J2;
const XKE = 60 / Math.sqrt(RE ** 3 / MU);

/** Elements as the catalogue publishes them: Orbit Mean-Elements Message, degrees and turns per day. */
export interface MeanElements {
	/** Milliseconds since 1970, UTC. */
	readonly epoch: number;
	readonly meanMotion: number;
	readonly eccentricity: number;
	readonly inclination: number;
	readonly node: number;
	readonly perigee: number;
	readonly anomaly: number;
	/** Drag term, per Earth radius. */
	readonly bstar: number;
}

/** Lunar and solar terms of an orbit of 225 minutes or more. */
interface Deep {
	readonly irez: 0 | 1 | 2;
	readonly d: readonly number[];
	readonly del: readonly [number, number, number];
	readonly dedt: number;
	readonly didt: number;
	readonly dmdt: number;
	readonly dnodt: number;
	readonly domdt: number;
	readonly xfact: number;
	readonly xlamo: number;
	readonly sun: Periodic;
	readonly moon: Periodic;
}

/** Coefficients of the periodic terms that one body causes. */
interface Periodic {
	readonly e: readonly [number, number];
	readonly i: readonly [number, number];
	readonly l: readonly [number, number, number];
	readonly gh: readonly [number, number, number];
	readonly h: readonly [number, number];
	readonly zm: number;
	readonly rate: number;
	readonly ze: number;
}

/** An orbit made ready for `propagate`. */
export interface Orbit {
	readonly elements: MeanElements;
	/** Mean motion without Kozai's correction, radians per minute. */
	readonly no: number;
	/** Minutes for one turn, against the stars. */
	readonly period: number;
	readonly simple: boolean;
	readonly ecco: number;
	readonly inclo: number;
	readonly nodeo: number;
	readonly argpo: number;
	readonly mo: number;
	readonly mdot: number;
	readonly argpdot: number;
	readonly nodedot: number;
	readonly nodecf: number;
	readonly cc1: number;
	readonly cc4: number;
	readonly cc5: number;
	readonly t: readonly [number, number, number, number];
	readonly d: readonly [number, number, number];
	readonly eta: number;
	readonly omgcof: number;
	readonly xmcof: number;
	readonly delmo: number;
	readonly sinmao: number;
	readonly gsto: number;
	readonly deep: Deep | null;
}

/** Position in kilometres and velocity in km/s, in the frame of the elements (TEME: true equator, mean equinox). */
export interface State {
	readonly r: readonly [number, number, number];
	readonly v: readonly [number, number, number];
}

const mod = (x: number) => ((x % TAU) + TAU) % TAU;

/**
 * Angle in radians by which the Earth has turned against the mean equinox: Greenwich mean sidereal
 * time, IAU 1982. UTC stands in for UT1, which differs by less than 0.9 s; that moves the ground by at
 * most 420 m, and by far less at present.
 */
export function siderealTime(ms: number): number {
	const t = (ms / 86_400_000 + 2440587.5 - 2451545) / 36525;
	const seconds = -6.2e-6 * t * t * t + 0.093104 * t * t + (876600 * 3600 + 8640184.812866) * t + 67310.54841;
	return mod((seconds * DEG) / 240);
}

// ── Preparing an orbit ──────────────────────────────────────────────────────

export function prepare(elements: MeanElements): Orbit {
	const bstar = elements.bstar;
	const noKozai = (elements.meanMotion * TAU) / 1440;
	const ecco = elements.eccentricity;
	const inclo = elements.inclination * DEG;
	const nodeo = elements.node * DEG;
	const argpo = elements.perigee * DEG;
	const mo = elements.anomaly * DEG;

	// Mean motion and axis without Kozai's correction.
	const eccsq = ecco * ecco;
	const omeosq = 1 - eccsq;
	const rteosq = Math.sqrt(omeosq);
	const cosio = Math.cos(inclo);
	const sinio = Math.sin(inclo);
	const cosio2 = cosio * cosio;
	const ak = (XKE / noKozai) ** (2 / 3);
	const d1 = (0.75 * J2 * (3 * cosio2 - 1)) / (rteosq * omeosq);
	let del = d1 / (ak * ak);
	const adel = ak * (1 - del * del - del * (1 / 3 + (134 * del * del) / 81));
	del = d1 / (adel * adel);
	const no = noKozai / (1 + del);
	const ao = (XKE / no) ** (2 / 3);
	const posq = (ao * omeosq) ** 2;
	const con42 = 1 - 5 * cosio2;
	const con41 = 3 * cosio2 - 1;
	const rp = ao * (1 - ecco);
	const gsto = siderealTime(elements.epoch);

	// Drag: density falls with a power law whose reference height depends on the perigee.
	const perige = (rp - 1) * RE;
	let sfour = 78;
	if (perige < 156) sfour = perige < 98 ? 20 : perige - 78;
	const qzms24 = ((120 - sfour) / RE) ** 4;
	sfour = sfour / RE + 1;

	const pinvsq = 1 / posq;
	const tsi = 1 / (ao - sfour);
	const eta = ao * ecco * tsi;
	const etasq = eta * eta;
	const eeta = ecco * eta;
	const psisq = Math.abs(1 - etasq);
	const coef = qzms24 * tsi ** 4;
	const coef1 = coef / psisq ** 3.5;
	const cc2 =
		coef1 *
		no *
		(ao * (1 + 1.5 * etasq + eeta * (4 + etasq)) +
			((0.375 * J2 * tsi) / psisq) * con41 * (8 + 3 * etasq * (8 + etasq)));
	const cc1 = bstar * cc2;
	const cc3 = ecco > 1e-4 ? (-2 * coef * tsi * J3OJ2 * no * sinio) / ecco : 0;
	const x1mth2 = 1 - cosio2;
	const cc4 =
		2 *
		no *
		coef1 *
		ao *
		omeosq *
		(eta * (2 + 0.5 * etasq) +
			ecco * (0.5 + 2 * etasq) -
			((J2 * tsi) / (ao * psisq)) *
				(-3 * con41 * (1 - 2 * eeta + etasq * (1.5 - 0.5 * eeta)) +
					0.75 * x1mth2 * (2 * etasq - eeta * (1 + etasq)) * Math.cos(2 * argpo)));
	const cc5 = 2 * coef1 * ao * omeosq * (1 + 2.75 * (etasq + eeta) + eeta * etasq);

	// Slow turning of the orbit because the Earth is flattened.
	const cosio4 = cosio2 * cosio2;
	const temp1 = 1.5 * J2 * pinvsq * no;
	const temp2 = 0.5 * temp1 * J2 * pinvsq;
	const temp3 = -0.46875 * J4 * pinvsq * pinvsq * no;
	const mdot =
		no + 0.5 * temp1 * rteosq * con41 + 0.0625 * temp2 * rteosq * (13 - 78 * cosio2 + 137 * cosio4);
	const argpdot =
		-0.5 * temp1 * con42 +
		0.0625 * temp2 * (7 - 114 * cosio2 + 395 * cosio4) +
		temp3 * (3 - 36 * cosio2 + 49 * cosio4);
	const xhdot1 = -temp1 * cosio;
	const nodedot = xhdot1 + (0.5 * temp2 * (4 - 19 * cosio2) + 2 * temp3 * (3 - 7 * cosio2)) * cosio;
	const omgcof = bstar * cc3 * Math.cos(argpo);
	const xmcof = ecco > 1e-4 ? ((-2 / 3) * coef * bstar) / eeta : 0;
	const nodecf = 3.5 * omeosq * xhdot1 * cc1;
	const delmo = (1 + eta * Math.cos(mo)) ** 3;
	const sinmao = Math.sin(mo);

	let simple = rp < 220 / RE + 1;
	let deep: Deep | null = null;
	const period = TAU / no;
	if (period >= 225) {
		simple = true;
		const epoch = elements.epoch / 86_400_000 + 7306;
		const common = lunarSolar(epoch, ecco, argpo, inclo, nodeo, no);
		deep = resonance(common, { ecco, eccsq, inclo, nodeo, argpo, mo, mdot, argpdot, nodedot, no, gsto });
	}

	let [d2, d3, d4, t3cof, t4cof, t5cof] = [0, 0, 0, 0, 0, 0];
	if (!simple) {
		const cc1sq = cc1 * cc1;
		d2 = 4 * ao * tsi * cc1sq;
		const temp = (d2 * tsi * cc1) / 3;
		d3 = (17 * ao + sfour) * temp;
		d4 = 0.5 * temp * ao * tsi * (221 * ao + 31 * sfour) * cc1;
		t3cof = d2 + 2 * cc1sq;
		t4cof = 0.25 * (3 * d3 + cc1 * (12 * d2 + 10 * cc1sq));
		t5cof = 0.2 * (3 * d4 + 12 * cc1 * d3 + 6 * d2 * d2 + 15 * cc1sq * (2 * d2 + cc1sq));
	}

	return {
		elements,
		no,
		period,
		simple,
		ecco,
		inclo,
		nodeo,
		argpo,
		mo,
		mdot,
		argpdot,
		nodedot,
		nodecf,
		cc1,
		cc4,
		cc5,
		t: [1.5 * cc1, t3cof, t4cof, t5cof],
		d: [d2, d3, d4],
		eta,
		omgcof,
		xmcof,
		delmo,
		sinmao,
		gsto,
		deep
	};
}

// ── High orbits: Moon, Sun and resonance ────────────────────────────────────

const ZNS = 1.19459e-5;
const ZES = 0.01675;
const ZNL = 1.5835218e-4;
const ZEL = 0.0549;
/** Turning of the Earth, radians per minute. */
const RPTIM = 4.3752690880113e-3;

/** What one body does: `s` and `z` as in the published code. */
interface Body {
	readonly s: readonly number[];
	readonly z1: number;
	readonly z2: number;
	readonly z3: number;
	readonly z11: number;
	readonly z12: number;
	readonly z13: number;
	readonly z21: number;
	readonly z22: number;
	readonly z23: number;
	readonly z31: number;
	readonly z32: number;
	readonly z33: number;
}

interface Common {
	readonly emsq: number;
	readonly sinim: number;
	readonly cosim: number;
	readonly sun: Body;
	readonly moon: Body;
	readonly zmos: number;
	readonly zmol: number;
}

/** `dscom` */
function lunarSolar(epoch: number, em: number, argp: number, incl: number, node: number, nm: number): Common {
	const [snodm, cnodm] = [Math.sin(node), Math.cos(node)];
	const [sinomm, cosomm] = [Math.sin(argp), Math.cos(argp)];
	const [sinim, cosim] = [Math.sin(incl), Math.cos(incl)];
	const emsq = em * em;
	const betasq = 1 - emsq;
	const rtemsq = Math.sqrt(betasq);

	const day = epoch + 18261.5;
	const xnodce = (4.523602 - 9.2422029e-4 * day) % TAU;
	const [stem, ctem] = [Math.sin(xnodce), Math.cos(xnodce)];
	const zcosil = 0.91375164 - 0.03568096 * ctem;
	const zsinil = Math.sqrt(1 - zcosil * zcosil);
	const zsinhl = (0.089683511 * stem) / zsinil;
	const zcoshl = Math.sqrt(1 - zsinhl * zsinhl);
	const gam = 5.8351514 + 0.001944368 * day;
	const zx =
		gam + Math.atan2((0.39785416 * stem) / zsinil, zcoshl * ctem + 0.91744867 * zsinhl * stem) - xnodce;

	const body = (
		zcosg: number,
		zsing: number,
		zcosi: number,
		zsini: number,
		zcosh: number,
		zsinh: number,
		cc: number
	): Body => {
		const a1 = zcosg * zcosh + zsing * zcosi * zsinh;
		const a3 = -zsing * zcosh + zcosg * zcosi * zsinh;
		const a7 = -zcosg * zsinh + zsing * zcosi * zcosh;
		const a8 = zsing * zsini;
		const a9 = zsing * zsinh + zcosg * zcosi * zcosh;
		const a10 = zcosg * zsini;
		const a2 = cosim * a7 + sinim * a8;
		const a4 = cosim * a9 + sinim * a10;
		const a5 = -sinim * a7 + cosim * a8;
		const a6 = -sinim * a9 + cosim * a10;
		const x1 = a1 * cosomm + a2 * sinomm;
		const x2 = a3 * cosomm + a4 * sinomm;
		const x3 = -a1 * sinomm + a2 * cosomm;
		const x4 = -a3 * sinomm + a4 * cosomm;
		const x5 = a5 * sinomm;
		const x6 = a6 * sinomm;
		const x7 = a5 * cosomm;
		const x8 = a6 * cosomm;
		const z31 = 12 * x1 * x1 - 3 * x3 * x3;
		const z32 = 24 * x1 * x2 - 6 * x3 * x4;
		const z33 = 12 * x2 * x2 - 3 * x4 * x4;
		const z1 = 3 * (a1 * a1 + a2 * a2) + z31 * emsq;
		const z2 = 6 * (a1 * a3 + a2 * a4) + z32 * emsq;
		const z3 = 3 * (a3 * a3 + a4 * a4) + z33 * emsq;
		const s3 = cc / nm;
		const s4 = s3 * rtemsq;
		return {
			s: [
				0,
				-15 * em * s4,
				(-0.5 * s3) / rtemsq,
				s3,
				s4,
				x1 * x3 + x2 * x4,
				x2 * x3 + x1 * x4,
				x2 * x4 - x1 * x3
			],
			z1: z1 + z1 + betasq * z31,
			z2: z2 + z2 + betasq * z32,
			z3: z3 + z3 + betasq * z33,
			z11: -6 * a1 * a5 + emsq * (-24 * x1 * x7 - 6 * x3 * x5),
			z12: -6 * (a1 * a6 + a3 * a5) + emsq * (-24 * (x2 * x7 + x1 * x8) - 6 * (x3 * x6 + x4 * x5)),
			z13: -6 * a3 * a6 + emsq * (-24 * x2 * x8 - 6 * x4 * x6),
			z21: 6 * a2 * a5 + emsq * (24 * x1 * x5 - 6 * x3 * x7),
			z22: 6 * (a4 * a5 + a2 * a6) + emsq * (24 * (x2 * x5 + x1 * x6) - 6 * (x4 * x7 + x3 * x8)),
			z23: 6 * a4 * a6 + emsq * (24 * x2 * x6 - 6 * x4 * x8),
			z31,
			z32,
			z33
		};
	};

	return {
		emsq,
		sinim,
		cosim,
		sun: body(0.1945905, -0.98088458, 0.91744867, 0.39785416, cnodm, snodm, 2.9864797e-6),
		moon: body(
			Math.cos(zx),
			Math.sin(zx),
			zcosil,
			zsinil,
			zcoshl * cnodm + zsinhl * snodm,
			snodm * zcoshl - cnodm * zsinhl,
			4.7968065e-7
		),
		zmol: mod(4.7199672 + 0.2299715 * day - gam),
		zmos: mod(6.2565837 + 0.017201977 * day)
	};
}

function periodic(b: Body, emsq: number, zm: number, rate: number, ze: number): Periodic {
	const [s1, s2, s3, s4, s6, s7] = [b.s[1]!, b.s[2]!, b.s[3]!, b.s[4]!, b.s[6]!, b.s[7]!];
	return {
		e: [2 * s1 * s6, 2 * s1 * s7],
		i: [2 * s2 * b.z12, 2 * s2 * (b.z13 - b.z11)],
		l: [-2 * s3 * b.z2, -2 * s3 * (b.z3 - b.z1), -2 * s3 * (-21 - 9 * emsq) * ze],
		gh: [2 * s4 * b.z32, 2 * s4 * (b.z33 - b.z31), -18 * s4 * ze],
		h: [-2 * s2 * b.z22, -2 * s2 * (b.z23 - b.z21)],
		zm,
		rate,
		ze
	};
}

interface Base {
	readonly ecco: number;
	readonly eccsq: number;
	readonly inclo: number;
	readonly nodeo: number;
	readonly argpo: number;
	readonly mo: number;
	readonly mdot: number;
	readonly argpdot: number;
	readonly nodedot: number;
	readonly no: number;
	readonly gsto: number;
}

/** `dsinit` */
function resonance(c: Common, o: Base): Deep {
	const { sinim, cosim, emsq } = c;
	const [ss, s] = [c.sun.s as number[], c.moon.s as number[]];
	const flat = o.inclo < 5.2359877e-2 || o.inclo > Math.PI - 5.2359877e-2;

	// Slow changes that Sun and Moon cause.
	const ses = ss[1]! * ZNS * ss[5]!;
	const sis = ss[2]! * ZNS * (c.sun.z11 + c.sun.z13);
	const sls = -ZNS * ss[3]! * (c.sun.z1 + c.sun.z3 - 14 - 6 * emsq);
	const sghs = ss[4]! * ZNS * (c.sun.z31 + c.sun.z33 - 6);
	let shs = flat ? 0 : -ZNS * ss[2]! * (c.sun.z21 + c.sun.z23);
	if (sinim !== 0) shs /= sinim;
	const sgs = sghs - cosim * shs;
	const dedt = ses + s[1]! * ZNL * s[5]!;
	const didt = sis + s[2]! * ZNL * (c.moon.z11 + c.moon.z13);
	const dmdt = sls - ZNL * s[3]! * (c.moon.z1 + c.moon.z3 - 14 - 6 * emsq);
	const sghl = s[4]! * ZNL * (c.moon.z31 + c.moon.z33 - 6);
	const shll = flat ? 0 : -ZNL * s[2]! * (c.moon.z21 + c.moon.z23);
	let domdt = sgs + sghl;
	let dnodt = shs;
	if (sinim !== 0) {
		domdt -= (cosim / sinim) * shll;
		dnodt += shll / sinim;
	}

	// Orbits that keep step with the turning of the Earth: once a day, or twice and eccentric.
	const nm = o.no;
	let irez: 0 | 1 | 2 = 0;
	if (nm > 0.0034906585 && nm < 0.0052359877) irez = 1;
	if (nm >= 8.26e-3 && nm <= 9.24e-3 && o.ecco >= 0.5) irez = 2;

	const theta = o.gsto % TAU;
	let d: number[] = [];
	let del: [number, number, number] = [0, 0, 0];
	let [xlamo, xfact] = [0, 0];
	const aonv = (nm / XKE) ** (2 / 3);
	if (irez === 2) {
		const em = o.ecco;
		const e2 = o.eccsq;
		const eoc = em * e2;
		const cosisq = cosim * cosim;
		const poly = (a: number, b: number, c2: number, d3: number) => a + b * em + c2 * e2 + d3 * eoc;
		const g201 = -0.306 - (em - 0.64) * 0.44;
		const low = em <= 0.65;
		const g211 = low ? poly(3.616, -13.247, 16.29, 0) : poly(-72.099, 331.819, -508.738, 266.724);
		const g310 = low
			? poly(-19.302, 117.39, -228.419, 156.591)
			: poly(-346.844, 1582.851, -2415.925, 1246.113);
		const g322 = low
			? poly(-18.9068, 109.7927, -214.6334, 146.5816)
			: poly(-342.585, 1554.908, -2366.899, 1215.972);
		const g410 = low
			? poly(-41.122, 242.694, -471.094, 313.953)
			: poly(-1052.797, 4758.686, -7193.992, 3651.957);
		const g422 = low
			? poly(-146.407, 841.88, -1629.014, 1083.435)
			: poly(-3581.69, 16178.11, -24462.77, 12422.52);
		const g520 = low
			? poly(-532.114, 3017.977, -5740.032, 3708.276)
			: em > 0.715
				? poly(-5149.66, 29936.92, -54087.36, 31324.56)
				: poly(1464.74, -4664.75, 3763.64, 0);
		const near = em < 0.7;
		const g533 = near
			? poly(-919.2277, 4988.61, -9064.77, 5542.21)
			: poly(-37995.78, 161616.52, -229838.2, 109377.94);
		const g521 = near
			? poly(-822.71072, 4568.6173, -8491.4146, 5337.524)
			: poly(-51752.104, 218913.95, -309468.16, 146349.42);
		const g532 = near
			? poly(-853.666, 4690.25, -8624.77, 5341.4)
			: poly(-40023.88, 170470.89, -242699.48, 115605.82);

		const sini2 = sinim * sinim;
		const f220 = 0.75 * (1 + 2 * cosim + cosisq);
		const f221 = 1.5 * sini2;
		const f321 = 1.875 * sinim * (1 - 2 * cosim - 3 * cosisq);
		const f322 = -1.875 * sinim * (1 + 2 * cosim - 3 * cosisq);
		const f441 = 35 * sini2 * f220;
		const f442 = 39.375 * sini2 * sini2;
		const f522 =
			9.84375 * sinim * (sini2 * (1 - 2 * cosim - 5 * cosisq) + 0.33333333 * (-2 + 4 * cosim + 6 * cosisq));
		const f523 =
			sinim *
			(4.92187512 * sini2 * (-2 - 4 * cosim + 10 * cosisq) + 6.56250012 * (1 + 2 * cosim - 3 * cosisq));
		const f542 = 29.53125 * sinim * (2 - 8 * cosim + cosisq * (-12 + 8 * cosim + 10 * cosisq));
		const f543 = 29.53125 * sinim * (-2 - 8 * cosim + cosisq * (12 + 8 * cosim - 10 * cosisq));

		const [root22, root32, root44, root52, root54] = [
			1.7891679e-6, 3.7393792e-7, 7.3636953e-9, 1.1428639e-7, 2.1765803e-9
		] as const;
		const t2 = 3 * nm * nm * aonv * aonv;
		const t3 = t2 * aonv;
		const t4 = t3 * aonv;
		const t5 = t4 * aonv;
		d = [
			t2 * root22 * f220 * g201,
			t2 * root22 * f221 * g211,
			t3 * root32 * f321 * g310,
			t3 * root32 * f322 * g322,
			2 * t4 * root44 * f441 * g410,
			2 * t4 * root44 * f442 * g422,
			t5 * root52 * f522 * g520,
			t5 * root52 * f523 * g532,
			2 * t5 * root54 * f542 * g521,
			2 * t5 * root54 * f543 * g533
		];
		xlamo = mod(o.mo + o.nodeo + o.nodeo - theta - theta);
		xfact = o.mdot + dmdt + 2 * (o.nodedot + dnodt - RPTIM) - o.no;
	} else if (irez === 1) {
		const g200 = 1 + emsq * (-2.5 + 0.8125 * emsq);
		const g310 = 1 + 2 * emsq;
		const g300 = 1 + emsq * (-6 + 6.60937 * emsq);
		const f220 = 0.75 * (1 + cosim) * (1 + cosim);
		const f311 = 0.9375 * sinim * sinim * (1 + 3 * cosim) - 0.75 * (1 + cosim);
		const f330 = 1.875 * (1 + cosim) ** 3;
		const del1 = 3 * nm * nm * aonv * aonv;
		del = [
			del1 * f311 * g310 * 2.1460748e-6 * aonv,
			2 * del1 * f220 * g200 * 1.7891679e-6,
			3 * del1 * f330 * g300 * 2.2123015e-7 * aonv
		];
		xlamo = mod(o.mo + o.nodeo + o.argpo - theta);
		xfact = o.mdot + (o.argpdot + o.nodedot) - RPTIM + dmdt + domdt + dnodt - o.no;
	}

	return {
		irez,
		d,
		del,
		dedt,
		didt,
		dmdt,
		dnodt,
		domdt,
		xfact,
		xlamo,
		sun: periodic(c.sun, emsq, c.zmos, ZNS, ZES),
		moon: periodic(c.moon, emsq, c.zmol, ZNL, ZEL)
	};
}

/** The part of `dspace` that integrates a resonance, from the epoch each time. Mean motion and longitude. */
function integrate(o: Orbit, deep: Deep, t: number): [nm: number, xl: number] {
	const { irez, del } = deep;
	const d = deep.d as number[];
	const { sin, cos } = Math;
	let xni = o.no;
	let xli = deep.xlamo;
	let atime = 0;
	const step = t > 0 ? 720 : -720;
	for (;;) {
		let xndt: number;
		let xnddt: number;
		const xldot = xni + deep.xfact;
		if (irez === 1) {
			const [a, b, c] = [xli - 0.13130908, 2 * (xli - 2.8843198), 3 * (xli - 0.37448087)];
			xndt = del[0] * sin(a) + del[1] * sin(b) + del[2] * sin(c);
			xnddt = del[0] * cos(a) + 2 * del[1] * cos(b) + 3 * del[2] * cos(c);
		} else {
			const xomi = o.argpo + o.argpdot * atime;
			const x2omi = xomi + xomi;
			const x2li = xli + xli;
			const [g22, g32, g44, g52, g54] = [5.7686396, 0.95240898, 1.8014998, 1.050833, 4.4108898] as const;
			const single = [
				x2omi + xli - g22,
				xli - g22,
				xomi + xli - g32,
				-xomi + xli - g32,
				x2omi + x2li - g44,
				x2li - g44,
				xomi + xli - g52,
				-xomi + xli - g52,
				xomi + x2li - g54,
				-xomi + x2li - g54
			];
			xndt = 0;
			xnddt = 0;
			for (let k = 0; k < 10; k++) {
				const twice = k === 4 || k === 5 || k > 7 ? 2 : 1;
				xndt += d[k]! * sin(single[k]!);
				xnddt += twice * d[k]! * cos(single[k]!);
			}
		}
		xnddt *= xldot;
		const ft = t - atime;
		if (Math.abs(ft) < 720)
			return [xni + xndt * ft + xnddt * ft * ft * 0.5, xli + xldot * ft + xndt * ft * ft * 0.5];
		xli += xldot * step + xndt * 259200;
		xni += xndt * step + xnddt * 259200;
		atime += step;
	}
}

function pull(p: Periodic, t: number): [e: number, i: number, l: number, gh: number, h: number] {
	const zm = p.zm + p.rate * t;
	const zf = zm + 2 * p.ze * Math.sin(zm);
	const sinzf = Math.sin(zf);
	const f2 = 0.5 * sinzf * sinzf - 0.25;
	const f3 = -0.5 * sinzf * Math.cos(zf);
	return [
		p.e[0] * f2 + p.e[1] * f3,
		p.i[0] * f2 + p.i[1] * f3,
		p.l[0] * f2 + p.l[1] * f3 + p.l[2] * sinzf,
		p.gh[0] * f2 + p.gh[1] * f3 + p.gh[2] * sinzf,
		p.h[0] * f2 + p.h[1] * f3
	];
}

// ── Position ────────────────────────────────────────────────────────────────

/** Position and velocity at a time in milliseconds since 1970 UTC; null where the elements describe no orbit any more. */
export function propagate(o: Orbit, ms: number): State | null {
	const { sin, cos } = Math;
	const t = (ms - o.elements.epoch) / 60_000;
	const bstar = o.elements.bstar;
	const { deep } = o;

	// Gravity of the Earth, and drag.
	const xmdf = o.mo + o.mdot * t;
	const argpdf = o.argpo + o.argpdot * t;
	const t2 = t * t;
	let nodem = o.nodeo + o.nodedot * t + o.nodecf * t2;
	let argpm = argpdf;
	let mm = xmdf;
	let tempa = 1 - o.cc1 * t;
	let tempe = bstar * o.cc4 * t;
	let templ = o.t[0] * t2;
	if (!o.simple) {
		const temp = o.omgcof * t + o.xmcof * ((1 + o.eta * cos(xmdf)) ** 3 - o.delmo);
		mm = xmdf + temp;
		argpm = argpdf - temp;
		const t3 = t2 * t;
		const t4 = t3 * t;
		tempa -= o.d[0] * t2 + o.d[1] * t3 + o.d[2] * t4;
		tempe += bstar * o.cc5 * (sin(mm) - o.sinmao);
		templ += o.t[1] * t3 + t4 * (o.t[2] + t * o.t[3]);
	}
	let nm = o.no;
	let em = o.ecco;
	let inclm = o.inclo;
	if (deep) {
		em += deep.dedt * t;
		inclm += deep.didt * t;
		argpm += deep.domdt * t;
		nodem += deep.dnodt * t;
		mm += deep.dmdt * t;
		if (deep.irez !== 0) {
			const theta = (o.gsto + t * RPTIM) % TAU;
			const [n, xl] = integrate(o, deep, t);
			mm = deep.irez === 1 ? xl - nodem - argpm + theta : xl - 2 * nodem + 2 * theta;
			nm = n;
		}
	}
	if (nm <= 0) return null;
	const am = (XKE / nm) ** (2 / 3) * tempa * tempa;
	nm = XKE / am ** 1.5;
	em -= tempe;
	if (em >= 1 || em < -0.001) return null;
	if (em < 1e-6) em = 1e-6;
	mm += o.no * templ;
	const xlm = mod(mm + argpm + nodem);
	nodem %= TAU;
	argpm = mod(argpm);
	mm = mod(xlm - argpm - nodem);

	// Periodic pull of Moon and Sun.
	let [ep, xincp, nodep, argpp, mp] = [em, inclm, nodem, argpm, mm];
	if (deep) {
		const [a, b] = [pull(deep.sun, t), pull(deep.moon, t)];
		const [pe, pinc, pl] = [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
		let [pgh, ph] = [a[3] + b[3], a[4] + b[4]];
		xincp += pinc;
		ep += pe;
		const [sinip, cosip] = [sin(xincp), cos(xincp)];
		if (xincp >= 0.2) {
			ph /= sinip;
			pgh -= cosip * ph;
			argpp += pgh;
			nodep += ph;
			mp += pl;
		} else {
			const [sinop, cosop] = [sin(nodep), cos(nodep)];
			const alfdp = sinip * sinop + ph * cosop + pinc * cosip * sinop;
			const betdp = sinip * cosop - ph * sinop + pinc * cosip * cosop;
			nodep %= TAU;
			const xls = mp + argpp + pl + pgh + (cosip - pinc * sinip) * nodep;
			const xnoh = nodep;
			nodep = Math.atan2(alfdp, betdp);
			if (Math.abs(xnoh - nodep) > Math.PI) nodep += nodep < xnoh ? TAU : -TAU;
			mp += pl;
			argpp = xls - mp - cosip * nodep;
		}
		if (xincp < 0) {
			xincp = -xincp;
			nodep += Math.PI;
			argpp -= Math.PI;
		}
		if (ep < 0 || ep > 1) return null;
	}

	// Long periods, then Kepler's equation.
	const [sinip, cosip] = [sin(xincp), cos(xincp)];
	const aycof = -0.5 * J3OJ2 * sinip;
	const xlcof =
		(-0.25 * J3OJ2 * sinip * (3 + 5 * cosip)) / (Math.abs(cosip + 1) > 1.5e-12 ? 1 + cosip : 1.5e-12);
	const axnl = ep * cos(argpp);
	const long = 1 / (am * (1 - ep * ep));
	const aynl = ep * sin(argpp) + long * aycof;
	const u = mod(mp + argpp + long * xlcof * axnl);
	let eo1 = u;
	let sineo1 = 0;
	let coseo1 = 0;
	for (let k = 0, step = 1; k < 10 && Math.abs(step) >= 1e-12; k++) {
		sineo1 = sin(eo1);
		coseo1 = cos(eo1);
		step = (u - aynl * coseo1 + axnl * sineo1 - eo1) / (1 - coseo1 * axnl - sineo1 * aynl);
		step = Math.min(0.95, Math.max(-0.95, step));
		eo1 += step;
	}

	// Short periods.
	const ecose = axnl * coseo1 + aynl * sineo1;
	const esine = axnl * sineo1 - aynl * coseo1;
	const el2 = axnl * axnl + aynl * aynl;
	const pl = am * (1 - el2);
	if (pl < 0) return null;
	const rl = am * (1 - ecose);
	const betal = Math.sqrt(1 - el2);
	const rdotl = (Math.sqrt(am) * esine) / rl;
	const rvdotl = Math.sqrt(pl) / rl;
	const part = esine / (1 + betal);
	const sinu = (am / rl) * (sineo1 - aynl - axnl * part);
	const cosu = (am / rl) * (coseo1 - axnl + aynl * part);
	const sin2u = 2 * cosu * sinu;
	const cos2u = 1 - 2 * sinu * sinu;
	const temp1 = (0.5 * J2) / pl;
	const temp2 = temp1 / pl;
	const cosisq = cosip * cosip;
	const con41 = 3 * cosisq - 1;
	const x1mth2 = 1 - cosisq;
	const mrt = rl * (1 - 1.5 * temp2 * betal * con41) + 0.5 * temp1 * x1mth2 * cos2u;
	// Below the surface of the Earth: the satellite has come down.
	if (mrt < 1) return null;
	const su = Math.atan2(sinu, cosu) - 0.25 * temp2 * (7 * cosisq - 1) * sin2u;
	const xnode = nodep + 1.5 * temp2 * cosip * sin2u;
	const xinc = xincp + 1.5 * temp2 * cosip * sinip * cos2u;
	const mvt = rdotl - (nm * temp1 * x1mth2 * sin2u) / XKE;
	const rvdot = rvdotl + (nm * temp1 * (x1mth2 * cos2u + 1.5 * con41)) / XKE;

	const [sinsu, cossu] = [sin(su), cos(su)];
	const [snod, cnod] = [sin(xnode), cos(xnode)];
	const [sini, cosi] = [sin(xinc), cos(xinc)];
	const [xmx, xmy] = [-snod * cosi, cnod * cosi];
	const [ux, uy, uz] = [xmx * sinsu + cnod * cossu, xmy * sinsu + snod * cossu, sini * sinsu];
	const [vx, vy, vz] = [xmx * cossu - cnod * sinsu, xmy * cossu - snod * sinsu, sini * cossu];
	const km = mrt * RE;
	const kms = (RE * XKE) / 60;
	return {
		r: [km * ux, km * uy, km * uz],
		v: [(mvt * ux + rvdot * vx) * kms, (mvt * uy + rvdot * vy) * kms, (mvt * uz + rvdot * vz) * kms]
	};
}

// ── On the turning Earth ────────────────────────────────────────────────────

/** From the frame of the elements, in kilometres, into the world of the engine, in metres. Polar motion (15 m) is left out. */
export function intoWorld(r: readonly [number, number, number], ms: number, out = new Vector3()): Vector3 {
	const theta = siderealTime(ms);
	const [c, s] = [Math.cos(theta) * 1000, Math.sin(theta) * 1000];
	return out.set(r[0] * c + r[1] * s, r[2] * 1000, r[0] * s - r[1] * c);
}

/** WGS 84 */
const EQUATOR = 6_378_137;
const E2 = 0.00669437999014;

export interface Ground {
	/** Degrees, geodetic, as on a map. */
	readonly lat: number;
	readonly lon: number;
	/** Metres above the ellipsoid. */
	readonly altitude: number;
}

/** Place on the map below a point of the world, and its height above the ellipsoid. */
export function groundBelow(p: Vector3): Ground {
	const around = Math.hypot(p.x, p.z);
	let lat = Math.atan2(p.y, around * (1 - E2));
	for (let k = 0; k < 6; k++) {
		const s = Math.sin(lat);
		const n = EQUATOR / Math.sqrt(1 - E2 * s * s);
		lat = Math.atan2(p.y + n * E2 * s, around);
	}
	// Near a pole the distance from the axis says nothing about the height.
	const [s, c] = [Math.sin(lat), Math.cos(lat)];
	const altitude = around * c + p.y * s - EQUATOR * Math.sqrt(1 - E2 * s * s);
	return { lat: lat / DEG, lon: Math.atan2(-p.z, p.x) / DEG, altitude };
}

/** What can be said about one satellite at one moment. */
export interface Moment extends Ground {
	readonly position: Vector3;
	/** Metres per second, against the stars and not against the ground. */
	readonly speed: number;
}

export function momentOf(o: Orbit, ms: number): Moment | null {
	const s = propagate(o, ms);
	if (!s) return null;
	const position = intoWorld(s.r, ms);
	return { position, speed: Math.hypot(...s.v) * 1000, ...groundBelow(position) };
}

/**
 * The way over the ground between two times, as latitude and longitude in pairs. Consecutive points may
 * lie on both sides of 180°; draw them as directions from the middle of the Earth, not on a flat map.
 */
export function groundTrack(o: Orbit, from: number, to: number, points: number): Float32Array<ArrayBuffer> {
	const out = new Float32Array(points * 2);
	const p = new Vector3();
	let n = 0;
	for (let k = 0; k < points; k++) {
		const ms = from + ((to - from) * k) / (points - 1);
		const s = propagate(o, ms);
		if (!s) break;
		const g = groundBelow(intoWorld(s.r, ms, p));
		out[n++] = g.lat;
		out[n++] = g.lon;
	}
	return out.slice(0, n);
}

/**
 * The path of one turn around `ms`, as it stands in space at that moment: metres, x y z. Every point is
 * turned into the world by the angle of the Earth at `ms`, so the line is a closed ring that passes
 * through the satellite and moves with it when it is drawn again for a later time.
 */
export function orbitRing(o: Orbit, ms: number, points: number): Float32Array<ArrayBuffer> {
	const out = new Float32Array(points * 3);
	const p = new Vector3();
	const turn = o.period * 60_000;
	let n = 0;
	for (let k = 0; k < points; k++) {
		const s = propagate(o, ms + turn * (k / (points - 1) - 0.5));
		if (!s) continue;
		intoWorld(s.r, ms, p);
		out[n++] = p.x;
		out[n++] = p.y;
		out[n++] = p.z;
	}
	return out.slice(0, n);
}
