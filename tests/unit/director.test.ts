import { describe, expect, it, vi } from 'vitest';
import { Director, lookOf } from '#lib/engine/director.ts';
import { finish, play } from '#lib/stats/choreography.ts';
import { copyField, DYE, type Field, makeField } from '#lib/stats/field.ts';
import type { Look } from '#lib/stats/show.ts';
import { ONLINE, show } from '#lib/tour/online.ts';
import { SEQUENCE } from '#lib/tour/sequence.ts';
import { clonePose, type Pose } from '#lib/world/pose.ts';

// Whole tours are played frame by frame, which takes a while on a busy machine.
vi.setConfig({ testTimeout: 60_000 });

/** Repeatable pseudo-random numbers from 0 to 1. */
const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const indexOf = (id: string) => SEQUENCE.findIndex((s) => s.id === id);
const copy = (field: Field) => copyField(field, makeField());

const run = (d: Director, seconds: number, dt = 1 / 30) => {
	for (let t = 0; t < seconds; t += dt) d.advance(dt);
};
/** Something still asks for frames. */
const busy = (d: Director) => d.transitioning || d.demonstrating || d.controls.active;
/** Plays on until nothing asks for another frame; returns the seconds it took. */
function settle(d: Director): number {
	let t = 0;
	do d.advance(1 / 30);
	while ((t += 1 / 30) < 90 && busy(d));
	expect(busy(d), 'comes to rest').toBe(false);
	return t;
}
/** Plays on until a moment of the current step. */
function playTo(d: Director, time: number): void {
	for (let i = 0; i < 4000 && d.machine.state.time < time; i++) d.advance(1 / 60);
}
/** As the buttons for the parts and links into the tour do it. */
function goTo(d: Director, id: string): void {
	d.machine.start();
	for (let i = 0; i < indexOf(id); i++) d.machine.next();
}
function atRest(id: string, width = 1440, height = 900): Director {
	const d = new Director(width, height);
	goTo(d, id);
	settle(d);
	return d;
}

/** The place, colour and haze of every drive that can be seen. */
function seen({ at, dye, present }: Field) {
	const out = new Map<number, number[]>();
	for (let i = 0; i < present.length; i++)
		if (present[i]! > 0.5 && dye[i * DYE + DYE - 1]! < 0.98)
			out.set(i, [...at.subarray(i * 3, i * 3 + 3), ...dye.subarray(i * DYE, i * DYE + DYE)]);
	return out;
}
/** Metres by which the drives differ most between two pictures; infinite if not the same ones are there. */
function apart(a: Field, b: Field): number {
	const [x, y] = [seen(a), seen(b)];
	if (x.size !== y.size) return Infinity;
	let most = 0;
	for (const [i, p] of x) {
		const q = y.get(i);
		if (!q) return Infinity;
		most = Math.max(most, Math.hypot(p[0]! - q[0]!, p[1]! - q[1]!, p[2]! - q[2]!));
		for (let k = 3; k < p.length; k++) if (Math.abs(p[k]! - q[k]!) > 0.02) return Infinity;
	}
	return most;
}
function expectView(d: Director, pose: Pose, message: string): void {
	expect(d.pose.dist / pose.dist, message).toBeCloseTo(1, 6);
	expect(d.pose.quat.angleTo(pose.quat), message).toBeLessThan(1e-5);
	expect(d.pose.focus.distanceTo(pose.focus) / pose.dist, message).toBeLessThan(1e-5);
	expect(d.pose.shiftX, message).toBeCloseTo(pose.shiftX, 6);
	expect(d.pose.shiftY, message).toBeCloseTo(pose.shiftY, 6);
}
/** The picture a step ends with: drives, camera and the world around them. */
function expectEnd(d: Director, id: string, message = id): void {
	const step = SEQUENCE[indexOf(id)]!;
	expect(d.step!.id, message).toBe(id);
	const { pose, world } = step.compose(step.duration, d.frame);
	expectView(d, pose, message);
	expect(d.world, message).toEqual(world);
	if (step.scene) {
		expect(apart(d.exhibit.field, finish(step.scene().act)), message).toBeLessThan(1e-4);
		expect(d.exhibit.opacity, message).toBe(1);
	} else expect(d.exhibit.opacity, message).toBe(0);
}

/**
 * Plays on and returns the largest sudden change in the way of any drive between two frames,
 * in metres. Drives may be quick, but they set off and arrive gently.
 */
function roughness(d: Director, seconds: number): number {
	let before = seen(d.exhibit.field);
	let last = new Map<number, number[]>();
	let most = 0;
	for (let n = 0; n < seconds * 60; n++) {
		d.advance(1 / 60);
		const now = seen(d.exhibit.field);
		const way = new Map<number, number[]>();
		for (const [i, p] of now) {
			const from = before.get(i);
			if (!from) continue;
			const step = [0, 1, 2].map((c) => p[c]! - from[c]!);
			const old = last.get(i) ?? (n ? step : [0, 0, 0]);
			most = Math.max(most, Math.hypot(...step.map((v, c) => v - old[c]!)));
			way.set(i, step);
		}
		[before, last] = [now, way];
	}
	return most;
}
const JERK = 0.03;

describe('the second part, step by step', () => {
	it('goes forwards and back again through the same pictures', () => {
		const d = atRest('second');
		const ids = ONLINE.map((s) => s.id);
		for (const id of ids) {
			d.machine.next();
			settle(d);
			expectEnd(d, id, `${id} forwards`);
		}
		for (const id of [...ids].reverse().slice(1)) {
			d.machine.previous();
			settle(d);
			expectEnd(d, id, `${id} backwards`);
		}
		d.machine.previous();
		settle(d);
		expectEnd(d, 'second');
	});
	it('moves every drive smoothly, forwards and backwards', () => {
		const d = atRest('second');
		for (const { id, duration } of ONLINE) {
			d.machine.next();
			expect(roughness(d, duration + 1), `${id} forwards`).toBeLessThan(JERK);
		}
		for (const { id } of [...ONLINE].reverse().slice(1)) {
			d.machine.previous();
			expect(roughness(d, 3), `${id} backwards`).toBeLessThan(JERK);
		}
	});
	it('takes the hundred drives off the blocks of the first part, without a break', () => {
		const d = atRest('second');
		d.machine.next();
		d.advance(1 / 60);
		expect(d.exhibit.opacity).toBe(1);
		expect(apart(d.exhibit.field, show().act('matrix').from)).toBeLessThan(0.01);
		expect(d.world.blocks).toBeGreaterThan(20);
		expect(d.world.haze).toBeLessThan(0.01);
	});
	it('plays by itself from its first step to whatever comes after it', () => {
		const d = atRest('second');
		d.machine.setAutoplay(true);
		d.machine.next();
		const order = new Set<string>();
		let seconds = 0;
		for (; seconds < 200 && ONLINE.some((s) => s.id === d.step!.id); seconds += 1 / 20) {
			order.add(d.step!.id);
			d.advance(1 / 20);
		}
		expect([...order]).toEqual(ONLINE.map((s) => s.id));
		expect(d.machine.state.autoplay).toBe(true);
		expect(seconds).toBeCloseTo(
			ONLINE.reduce((sum, s) => sum + s.duration + s.hold, 0),
			0
		);
	});
	it('recomposes the picture when the window changes its shape', () => {
		const d = atRest('networks');
		d.resize(390, 844);
		d.advance(0);
		expectEnd(d, 'networks');
		d.machine.previous();
		settle(d);
		expectEnd(d, 'companies');
	});
});

describe('a tablet that is turned', () => {
	const settled = (d: Director) => {
		for (let i = 0; i < 400; i++) d.advance(1 / 20);
		return d;
	};
	const fresh = (width: number, height: number, go: (d: Director) => void) => {
		const d = new Director(width, height);
		go(d);
		return settled(d);
	};
	it.each([
		['a table', (d: Director) => d.look({ by: 'apps', network: 'mobile' })],
		['a view', (d: Director) => d.open('neighbourhood')]
	])('shows %s as if it had been opened that way', (_, go) => {
		for (const [w, h] of [
			[1024, 768],
			[768, 1024]
		] as const) {
			const d = fresh(h, w, go);
			d.resize(w, h);
			settled(d);
			const wanted = fresh(w, h, go).pose;
			expect(d.pose.dist).toBeCloseTo(wanted.dist, 4);
			expect(d.pose.focus.distanceTo(wanted.focus)).toBeLessThan(1e-3);
			expect([d.pose.shiftX, d.pose.shiftY]).toEqual([wanted.shiftX, wanted.shiftY]);
		}
	});
});

describe('impatient visitors', () => {
	it('can turn round at any moment without a jump, and still get the whole picture', () => {
		const next = random(5);
		for (let round = 0; round < 6; round++) {
			const d = atRest('remaining');
			for (let i = 0; i < 12; i++) {
				const { index } = d.machine.state;
				const name = `round ${round}, move ${i} at ${d.step!.id}`;
				// The two ends of the part are left to other tests.
				const choice = next();
				if (choice < 0.45 && index < indexOf('asking')) d.machine.next();
				else if (choice < 0.8 && index > indexOf('sample')) d.machine.previous();
				else d.machine.replay();
				expect(roughness(d, next() * 3), name).toBeLessThan(JERK);
				expect(d.exhibit.opacity, name).toBe(1);
			}
			settle(d);
			expectEnd(d, d.step!.id, `round ${round}`);
		}
	});
	it('can press a key many times at once', () => {
		const d = atRest('second');
		for (const way of [1, 1, 1, 1, -1, 1, 1, -1, -1, 1]) way > 0 ? d.machine.next() : d.machine.previous();
		expect(d.step!.id).toBe('apps');
		settle(d);
		expectEnd(d, 'apps');
	});
	it('can hold a transition and let it go on', () => {
		const d = atRest('remaining');
		d.machine.next();
		run(d, 1.4);
		d.machine.togglePause();
		const [before, pose] = [copy(d.exhibit.field), clonePose(d.pose)];
		expect(busy(d)).toBe(false);
		run(d, 5);
		expect(d.exhibit.field).toEqual(before);
		expectView(d, pose, 'paused');
		d.machine.togglePause();
		expect(busy(d)).toBe(true);
		settle(d);
		expectEnd(d, 'apps');
	});
	it('see whole drives even if they press Next while these appear', () => {
		const d = new Director(1440, 900);
		goTo(d, 'sample');
		run(d, 0.8);
		d.machine.next();
		settle(d);
		expect(d.exhibit.opacity).toBe(1);
	});
});

describe('playing it again', () => {
	it.each(ONLINE.map((s) => s.id))('%s begins where it began and ends where it ended', (id) => {
		const d = atRest(id);
		d.machine.replay();
		expect(roughness(d, 3), id).toBeLessThan(JERK);
		settle(d);
		expectEnd(d, id);
	});
	it('starts the part over from anywhere in it', () => {
		const first = atRest('sample');
		for (const id of ['apps', 'asking', 'return']) {
			const d = atRest(id);
			goTo(d, 'sample');
			expect(d.step!.id).toBe('sample');
			settle(d);
			expectEnd(d, 'sample', `sample after ${id}`);
			expect(d.exhibit.field).toEqual(first.exhibit.field);
		}
	});
	it('starts the whole tour over, and comes to the same pictures again', () => {
		const d = atRest('return');
		d.machine.start();
		settle(d);
		expectEnd(d, 'traffic');
		while (d.step!.id !== 'asking') {
			d.machine.next();
			settle(d);
			expectEnd(d, d.step!.id, `${d.step!.id} again`);
		}
	});
});

describe('leaving the tour for free exploration', () => {
	it('changes nothing in a picture that was reached with Next or Previous', () => {
		const check = (d: Director) => {
			const { id, duration } = d.step!;
			const [before, pose, world] = [copy(d.exhibit.field), clonePose(d.pose), { ...d.world }];
			d.release();
			run(d, 2);
			expect(d.machine.state.mode, id).toBe('explore');
			expect(d.subject, id).toBe('plates');
			expect(d.exhibit.field, id).toEqual(before);
			expectView(d, pose, id);
			expect(d.world, id).toEqual(world);
			expect(d.exhibit.look, id).toEqual(lookOf(id, duration));
			expect(busy(d), id).toBe(false);
		};
		for (const { id } of ONLINE.slice(1)) {
			const d = atRest('sample');
			while (d.step!.id !== id) {
				d.machine.next();
				settle(d);
			}
			check(d);
		}
		for (const { id } of ONLINE.slice(0, -1)) {
			const d = atRest('asking');
			while (d.step!.id !== id) {
				d.machine.previous();
				settle(d);
			}
			check(d);
		}
	});
	it('changes nothing in a picture that was played again', () => {
		const d = atRest('streaming');
		d.machine.replay();
		settle(d);
		const before = copy(d.exhibit.field);
		d.release();
		run(d, 1);
		expect(apart(d.exhibit.field, before)).toBeLessThan(1e-4);
	});
	it('comes back to the exact picture, whatever was done in between', () => {
		const detours: ((d: Director) => void)[] = [
			(d) => d.look({ by: 'apps', network: 'fixed', focus: ['youtube'] }),
			(d) => (d.look({ by: 'owners', network: 'mobile' }), settle(d), d.regroup()),
			(d) => (d.take(), d.controls.drag(220, -60, 0.016, d.pose), d.controls.zoom(0.5)),
			(d) => d.visit('earth'),
			(d) => (d.visit('chain'), settle(d), d.visit('plates'))
		];
		for (const { id } of ONLINE)
			for (const [i, detour] of detours.entries()) {
				const d = atRest(id);
				d.release();
				detour(d);
				settle(d);
				d.machine.resume();
				settle(d);
				expectEnd(d, id, `${id} after detour ${i}`);
			}
	});
	it('goes on from the middle of a step without a jump', () => {
		const d = atRest('remaining');
		d.machine.next();
		playTo(d, 7);
		d.release();
		run(d, 1);
		d.machine.resume();
		expect(roughness(d, 4)).toBeLessThan(JERK);
	});
	it('names only drives that are there', () => {
		for (const { id, duration } of ONLINE.filter((s) => s.id !== 'networks'))
			for (const share of [0.05, 0.3, 0.6, 1]) {
				const d = atRest(id);
				d.machine.replay();
				playTo(d, duration * share);
				d.release();
				d.advance(1 / 60);
				const there = seen(d.exhibit.field);
				for (const g of d.exhibit.tags)
					expect(
						g.units.every((u) => there.has(u)),
						`${g.network} ${g.id} at ${share} of ${id}`
					).toBe(true);
			}
	});
	it('names no drives of the fixed networks before they have arrived', () => {
		const d = atRest('companies');
		d.machine.next();
		d.advance(1 / 60);
		d.release();
		run(d, 1);
		const there = seen(d.exhibit.field);
		const missing = d.exhibit.tags.filter((g) => !g.units.some((u) => there.has(u)));
		expect(missing.map((g) => `${g.network} ${g.id}`)).toEqual([]);
	});
	it('names no applications while the drives still show kinds of content', () => {
		const d = atRest('remaining');
		d.machine.next();
		d.advance(1 / 60);
		d.release();
		run(d, 1);
		const { field, tags } = d.exhibit;
		for (const g of tags) {
			const colours = g.units.map((u) => field.dye.subarray(u * DYE, u * DYE + 3).join());
			expect(new Set(colours).size, `colours of ${g.id}`).toBe(1);
		}
	});
});

describe('the tables of free exploration', () => {
	const LOOKS: readonly Look[] = [
		{ by: 'content', network: 'mobile' },
		{ by: 'apps', network: 'mobile' },
		{ by: 'apps', network: 'both' },
		{ by: 'owners', network: 'fixed' },
		{ by: 'apps', network: 'fixed' }
	];
	const arranged = (d: Director, look: Look, message: string) => {
		expect(d.exhibit.look, message).toEqual(look);
		expect(apart(d.exhibit.field, show().arrange(look).field), message).toBeLessThan(1e-4);
		expect(d.exhibit.opacity, message).toBe(1);
	};
	it('can be reached from anywhere and end as they should', () => {
		for (const start of [null, 'traffic', 'stack', 'sample', 'networks', 'return']) {
			const d = start ? atRest(start) : new Director(1440, 900);
			for (const look of LOOKS) {
				d.look(look);
				settle(d);
				arranged(d, look, `${look.by} ${look.network} from ${start}`);
				expect(d.subject).toBe('plates');
			}
		}
	});
	it('keep the camera still while groups are chosen, and go back to the whole on request', () => {
		const d = atRest('apps');
		d.look({ by: 'apps', network: 'mobile' });
		settle(d);
		const pose = clonePose(d.pose);
		for (const id of ['youtube', 'tiktok', 'other']) {
			d.look({ by: 'apps', network: 'mobile', focus: [id] });
			settle(d);
			expectView(d, pose, id);
		}
		d.take();
		d.controls.zoom(-0.9);
		d.controls.drag(150, 40, 0.016, d.pose);
		settle(d);
		expect(d.pose.dist).toBeLessThan(pose.dist * 0.6);
		d.recompose();
		settle(d);
		const composed = clonePose(d.pose);
		d.recompose();
		settle(d);
		expectView(d, composed, 'the whole picture');
		arranged(d, { by: 'apps', network: 'mobile', focus: ['other'] }, 'the choice is kept');
	});
	it('form their groups again and again without wearing out', () => {
		const next = random(3);
		const d = atRest('networks');
		for (const look of LOOKS) {
			d.look(look);
			run(d, 0.5 + next() * 2);
			for (let i = 0; i < 8; i++) {
				d.regroup();
				run(d, next() * 3);
			}
			settle(d);
			arranged(d, look, `${look.by} ${look.network}`);
		}
	});
	it('show one drive close up and the same table after it', () => {
		const d = atRest('apps');
		d.look({ by: 'content', network: 'mobile' });
		settle(d);
		d.recompose();
		settle(d);
		const whole = clonePose(d.pose);
		d.inspect(d.pose.focus.clone());
		settle(d);
		expect(d.pose.dist).toBeLessThan(1);
		arranged(d, { by: 'content', network: 'mobile' }, 'close up');
		d.recompose();
		settle(d);
		expectView(d, whole, 'the whole picture');
	});
});

describe('a scene at rest', () => {
	const expectStill = (d: Director, message: string) => {
		const [field, pose, world] = [copy(d.exhibit.field), clonePose(d.pose), { ...d.world }];
		expect(busy(d), message).toBe(false);
		run(d, 3);
		expect(busy(d), message).toBe(false);
		expect(d.exhibit.field, message).toEqual(field);
		expectView(d, pose, message);
		expect(d.world, message).toEqual(world);
	};
	it('asks for no more frames and does not change, in every step', () => {
		const d = atRest('second');
		for (const { id, duration, enter } of ONLINE) {
			d.machine.next();
			expect(busy(d), id).toBe(true);
			// Nothing keeps it awake for longer than the step itself.
			expect(settle(d), id).toBeLessThan(Math.max(duration, enter) + 0.2);
			expectStill(d, `${id} forwards`);
		}
		for (const { id } of [...ONLINE].reverse().slice(1)) {
			d.machine.previous();
			expect(settle(d), id).toBeLessThan(2.6);
			expectStill(d, `${id} backwards`);
		}
	});
	it('asks for no more frames in free exploration', () => {
		const d = atRest('networks');
		d.release();
		expectStill(d, 'left');
		d.look({ by: 'owners', network: 'mobile' });
		expect(busy(d)).toBe(true);
		settle(d);
		expectStill(d, 'another table');
		d.regroup();
		expect(busy(d)).toBe(true);
		settle(d);
		expectStill(d, 'grouped again');
		d.take();
		d.controls.zoom(-0.4);
		expect(busy(d)).toBe(true);
		settle(d);
		expectStill(d, 'zoomed');
	});
});

describe('with reduced motion', () => {
	const calm = () => {
		const d = new Director(1440, 900);
		d.setReduced(true);
		return d;
	};
	it('shows the stills of every step and nothing in between, forwards and backwards', () => {
		const d = calm();
		const cut = vi.fn();
		d.onCut = cut;
		goTo(d, 'sample');
		const check = () => {
			const step = d.step!;
			const stills = new Set<number>();
			for (let i = 0; i < 400; i++) {
				d.advance(1 / 30);
				stills.add(d.time);
				expect(d.exhibit.moving, step.id).toBe(false);
				expect(d.demonstrating, step.id).toBe(false);
				expect(apart(d.exhibit.field, play(step.scene!().act, d.time, makeField())), step.id).toBe(0);
			}
			expect(d.time, step.id).toBe(step.stills.at(-1));
			expect([...stills], step.id).toEqual(step.stills.slice(-stills.size));
			return stills.size;
		};
		for (const [i, step] of ONLINE.entries()) {
			if (i) d.machine.next();
			expect(check(), step.id).toBe(step.stills.length);
		}
		for (let i = 1; i < ONLINE.length; i++) {
			d.machine.previous();
			check();
			expectEnd(d, ONLINE.at(-1 - i)!.id);
		}
		expect(cut.mock.calls.length).toBeGreaterThanOrEqual(ONLINE.reduce((n, s) => n + s.stills.length, 0));
	});
	it('changes tables at once', () => {
		const d = calm();
		for (const look of [
			{ by: 'content', network: 'mobile' },
			{ by: 'apps', network: 'both' },
			{ by: 'owners', network: 'fixed' }
		] as const) {
			d.look(look);
			run(d, 0.1);
			expect(busy(d)).toBe(false);
			expect(apart(d.exhibit.field, show().arrange(look).field)).toBeLessThan(1e-4);
		}
	});
	it('forms groups again without moving the drives about', () => {
		const d = calm();
		d.look({ by: 'apps', network: 'mobile' });
		run(d, 1);
		d.regroup();
		run(d, 0.5);
		expect(d.exhibit.moving).toBe(false);
	});
});
