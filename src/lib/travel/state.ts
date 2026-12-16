/**
 * Everything that can change in the neighbourhood of "How data travels".
 *
 * Plain numbers, like `World`: a step of the tour describes them as a function of its own
 * time, and going from one step to another blends them. The signals are the exception. They
 * belong to a line, so one that changes lines fades out where it is and fades in where it
 * is wanted; it never flies through a wall to get there.
 */
import { lerp, saturate } from '../world/math';
import type { LinkId, RouteId } from './routes';

/** A signal on a cable, or a train of wave fronts in the air. */
export interface Signal {
	/** Line or link it is on; '' for none. */
	on: RouteId | LinkId | '';
	/** Metres from the start of the line to its head, or to the first wave front. */
	at: number;
	/** 0 invisible, 1 as bright as it gets. */
	glow: number;
	/** Metres of the line behind it that stay marked by a thin trace. */
	trail: number;
}

export interface Travel {
	/** 0 nothing of the neighbourhood is there, 1 all of it. */
	presence: number;
	/** Surroundings step back into the paper: 0 full colour, 1 hardly more than outlines. */
	quiet: number;
	/** Paper behind the column of text: 0 none, 1 clear. */
	margin: number;
	/** Openings: the flat on the top floor, the road, the hall of the exchange. 1 is open. */
	home: number;
	ground: number;
	hall: number;
	/** How far the road is open above the ducts, from the home (0) as far as the exchange (1). */
	trench: number;
	/** Ways to connect that are marked along their whole length. */
	ethernet: number;
	wifi: number;
	cellular: number;
	/** 0 the phone shows Wi-Fi, 1 it shows the mobile network. */
	phone: number;
	/** Lines and signals of the other homes around. */
	traffic: number;
	/** Seconds that the signals of the other homes have been moving. */
	beat: number;
	signals: readonly [Signal, Signal, Signal];
}

export const signal = (on: Signal['on'] = '', at = 0, glow = on ? 1 : 0, trail = 0): Signal => ({
	on,
	at,
	glow,
	trail
});

/** Nothing is there. */
export const STILL: Travel = {
	presence: 0,
	quiet: 0,
	margin: 1,
	home: 0,
	ground: 0,
	hall: 0,
	trench: 0,
	ethernet: 0,
	wifi: 0,
	cellular: 0,
	phone: 0,
	traffic: 0,
	beat: 0,
	signals: [signal(), signal(), signal()]
};

export const cloneTravel = (t: Travel): Travel => ({
	...t,
	signals: t.signals.map((s) => ({ ...s })) as unknown as Travel['signals']
});

export function copyTravel(from: Travel, to: Travel): Travel {
	const { signals } = to;
	Object.assign(to, from, { signals });
	from.signals.forEach((s, i) => Object.assign(signals[i]!, s));
	return to;
}

/** A signal may slide along its line by this many metres, or this share of the way it has come. */
const SLIDE = 0.4;

const near = (a: Signal, b: Signal) =>
	a.on === b.on && Math.abs(a.at - b.at) <= Math.max(SLIDE, 0.05 * Math.max(a.at, b.at));

function blendSignal(a: Signal, b: Signal, t: number, out: Signal): void {
	if (near(a, b)) {
		out.on = b.on;
		out.at = lerp(a.at, b.at, t);
		out.glow = lerp(a.glow, b.glow, t);
		out.trail = lerp(a.trail, b.trail, t);
		return;
	}
	// The old one is gone before the new one appears, and neither leaves its place.
	const old = t < 0.5;
	const { on, at, glow, trail } = old ? a : b;
	Object.assign(out, { on, at, trail, glow: glow * Math.abs(1 - 2 * t) });
}

/** The state between two others; `out` may be `a` or `b`. */
export function blendTravel(a: Travel, b: Travel, t: number, out: Travel): Travel {
	if (t >= 1) return copyTravel(b, out);
	if (t <= 0) return copyTravel(a, out);
	// The signals of the other homes are a pattern in time: another time is another pattern.
	const apart = Math.abs(a.beat - b.beat) > 0.5 && a.traffic > 0 && b.traffic > 0;
	const beat = apart
		? t < 0.5
			? a.beat
			: b.beat
		: a.traffic > 0
			? b.traffic > 0
				? lerp(a.beat, b.beat, t)
				: a.beat
			: b.beat;
	const traffic = lerp(a.traffic, b.traffic, t) * (apart ? Math.abs(1 - 2 * t) : 1);
	for (const key of FADES) out[key] = lerp(a[key], b[key], t);
	out.beat = beat;
	out.traffic = traffic;
	for (let i = 0; i < out.signals.length; i++) blendSignal(a.signals[i]!, b.signals[i]!, t, out.signals[i]!);
	return out;
}

type Plain = Exclude<keyof Travel, 'signals' | 'beat' | 'traffic'>;
const FADES = (Object.keys(STILL) as (keyof Travel)[]).filter(
	(k): k is Plain => k !== 'signals' && k !== 'beat' && k !== 'traffic'
);

/** True while anything of the neighbourhood has to be drawn. */
export const present = (t: Travel): boolean => saturate(t.presence) > 0.002;
