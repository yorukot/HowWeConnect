import { describe, expect, it, vi } from 'vitest';
import { Director, lookOf } from '#lib/engine/director.ts';
import { finish, play } from '#lib/stats/choreography.ts';
import { copyField, DYE, type Field, makeField } from '#lib/stats/field.ts';
import type { Look } from '#lib/tour/looks.ts';
import { USERS, users } from '#lib/tour/users.ts';
import { SEQUENCE } from '#lib/tour/sequence.ts';
import { clonePose, type Pose } from '#lib/world/pose.ts';

// Whole tours are played frame by frame, which takes a while on a busy machine.
vi.setConfig({ testTimeout: 60_000 });

const SCENES = USERS.filter((step) => step.scene);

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
/** The visitor goes on from the finished picture at which the tour waits, if the step has another. */
function onward(d: Director): void {
	const { machine } = d;
	if (!machine.animating && machine.state.stop < d.step!.stops.length - 1) machine.next();
}
/** Plays on until a moment of the current step, going on from every picture on the way. */
function playTo(d: Director, time: number): void {
	for (let i = 0; i < 4000 && d.machine.state.time < time; i++) {
		onward(d);
		d.advance(1 / 60);
	}
}
/** Plays the rest of the step, with Next at each of its pictures; returns the seconds it took. */
function playOut(d: Director): number {
	let t = settle(d);
	while (d.machine.state.stop < d.step!.stops.length - 1) {
		d.machine.next();
		t += settle(d);
	}
	return t;
}
/** On to the next step, played to its end. */
function forward(d: Director): void {
	d.machine.next();
	playOut(d);
}
/** Back to the end of the step before, one picture at a time. */
function back(d: Director): void {
	const { index } = d.machine.state;
	while (d.machine.state.index === index) d.machine.previous();
	settle(d);
}
/** As the buttons for the parts and links into the tour do it. */
function goTo(d: Director, id: string): void {
	d.machine.go(indexOf(id));
}
function atRest(id: string, width = 1440, height = 900): Director {
	const d = new Director(width, height);
	goTo(d, id);
	playOut(d);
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
function roughness(d: Director, seconds: number, goOn = false): number {
	let before = seen(d.exhibit.field);
	let last = new Map<number, number[]>();
	let most = 0;
	for (let n = 0; n < seconds * 60; n++) {
		if (goOn) onward(d);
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
		const ids = SCENES.map((s) => s.id);
		for (const id of ids) {
			forward(d);
			expectEnd(d, id, `${id} forwards`);
		}
		for (const id of [...ids].reverse().slice(1)) {
			back(d);
			expectEnd(d, id, `${id} backwards`);
		}
		back(d);
		expectEnd(d, 'second');
	});
	it('waits at every finished picture, and shows the same one when the visitor comes back to it', () => {
		const d = atRest('second');
		const pictures: { field: Field; pose: Pose; world: object; tags: string }[] = [];
		const tags = () => d.exhibit.tags.map((g) => g.id).join();
		for (const step of SCENES)
			for (const [k, stop] of step.stops.entries()) {
				d.machine.next();
				settle(d);
				expect([d.step!.id, d.machine.state.stop, d.time]).toEqual([step.id, k, stop]);
				pictures.push({
					field: copy(d.exhibit.field),
					pose: clonePose(d.pose),
					world: { ...d.world },
					tags: tags()
				});
			}
		for (let i = pictures.length - 2; i >= 0; i--) {
			d.machine.previous();
			settle(d);
			const at = `${d.step!.id} at ${d.time}`;
			expect(apart(d.exhibit.field, pictures[i]!.field), at).toBeLessThan(1e-4);
			expectView(d, pictures[i]!.pose, at);
			expect(d.world, at).toEqual(pictures[i]!.world);
			expect(tags(), at).toBe(pictures[i]!.tags);
		}
	});
	it('moves every drive smoothly, forwards and backwards', () => {
		const d = atRest('second');
		for (const { id, duration, stops } of SCENES) {
			d.machine.next();
			expect(roughness(d, duration + stops.length + 1, true), `${id} forwards`).toBeLessThan(JERK);
		}
		while (d.step!.id !== SCENES[0]!.id || d.machine.state.stop > 0) {
			d.machine.previous();
			expect(roughness(d, 3), `${d.step!.id} backwards`).toBeLessThan(JERK);
		}
	});
	it('shows no name of a scene before the drives are there', () => {
		const d = atRest('people');
		d.machine.next();
		expect(d.exhibit.tags).toEqual([]);
		d.advance(1 / 60);
		expect(d.exhibit.tags).toEqual([]);
	});
	it('asks about Internet use over the traffic blocks and finishes the pullback before answering', () => {
		const d = atRest('second');
		const blocks = d.world.blocks;
		expect(blocks).toBe(6);
		d.machine.next();
		d.advance(1 / 60);
		expect(d.step!.id).toBe('people');
		expect(d.world.blocks).toBe(blocks);
		expect(seen(d.exhibit.field).size).toBe(0);
		playTo(d, 1);
		expect(d.step!.cues.filter((cue) => cue.from <= d.time).map((cue) => cue.id)).toEqual([
			'people.question'
		]);
		expect(d.world.blocks).toBe(blocks);
		expect(d.world.haze).toBeLessThan(0.5);
		playTo(d, 2.5);
		expect(d.world.blocks).toBe(0);
		expect(d.world.references).toBe(0);
		expect(d.world.crowd).toBeGreaterThan(0);
		expect(d.machine.blend).toBeLessThan(1);
		settle(d);
		expect(d.time).toBeLessThan(d.step!.cues.find((cue) => cue.id === 'people.online')!.from);
		expect(d.world.blocks).toBe(0);
		expect(d.world.crowd).toBe(1);
		expect(seen(d.exhibit.field).size).toBe(0);
		d.machine.previous();
		while (d.machine.blend < 1) {
			d.advance(1 / 60);
			if (d.world.blocks === 0) expect(d.world.references).toBe(0);
		}
		expect(d.world.blocks).toBe(blocks);
		expect(d.world.references).toBe(1);
	});
	it('plays by itself from its first step to whatever comes after it', () => {
		const d = atRest('second');
		d.machine.setAutoplay(true);
		d.machine.next();
		const order = new Set<string>();
		let seconds = 0;
		for (; seconds < 200 && SCENES.some((s) => s.id === d.step!.id); seconds += 1 / 20) {
			order.add(d.step!.id);
			d.advance(1 / 20);
		}
		expect([...order]).toEqual(SCENES.map((s) => s.id));
		expect(d.machine.state.autoplay).toBe(true);
		expect(seconds).toBeCloseTo(
			SCENES.reduce((sum, s) => sum + s.duration + s.hold, 0),
			0
		);
	});
	it('recomposes the picture when the window changes its shape', () => {
		const d = atRest('counting');
		d.resize(390, 844);
		d.advance(0);
		expectEnd(d, 'counting');
		back(d);
		expectEnd(d, 'pages');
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
		['a table', (d: Director) => d.look({ by: 'pages' })],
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
			const d = atRest('quiet');
			for (let i = 0; i < 12; i++) {
				const { index } = d.machine.state;
				const name = `round ${round}, move ${i} at ${d.step!.id}`;
				// The two ends of the part are left to other tests.
				const choice = next();
				if (choice < 0.45 && index < indexOf('crawlers')) d.machine.next();
				else if (choice < 0.8 && index > indexOf('people')) d.machine.previous();
				else d.machine.replay();
				expect(roughness(d, next() * 3), name).toBeLessThan(JERK);
				expect(d.exhibit.opacity, name).toBe(1);
			}
			playOut(d);
			expectEnd(d, d.step!.id, `round ${round}`);
		}
	});
	it('can press a key many times at once', () => {
		const d = atRest('second');
		const presses = [1, 1, 1, 1, -1, 1, 1, -1, -1, 1, 1, 1, 1];
		for (const way of presses) way > 0 ? d.machine.next() : d.machine.previous();
		// Each Next goes one picture on, each Previous one back: including the stops within a step.
		const stops = SCENES.flatMap((s) => s.stops.map((_, k) => [s.id, k] as const));
		const [id, stop] = stops[presses.reduce((n, way) => n + way, 0) - 1]!;
		expect([d.step!.id, d.machine.state.stop]).toEqual([id, stop]);
		playOut(d);
		expectEnd(d, id);
	});
	it('can hold a transition and let it go on', () => {
		const d = atRest('quiet');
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
		playOut(d);
		expectEnd(d, 'pages');
	});
	it('see whole drives even if they press Next while these appear', () => {
		const d = new Director(1440, 900);
		goTo(d, 'people');
		run(d, 0.8);
		d.machine.next();
		settle(d);
		expect(d.exhibit.opacity).toBe(1);
	});
});

describe('playing it again', () => {
	it.each(SCENES.map((s) => s.id))('%s begins where it began and ends where it ended', (id) => {
		const d = atRest(id);
		d.machine.replay();
		expect(roughness(d, 3), id).toBeLessThan(JERK);
		settle(d);
		expectEnd(d, id);
	});
	it('starts the part over from anywhere in it', () => {
		const first = atRest('people');
		for (const id of ['pages', 'crawlers', 'return']) {
			const d = atRest(id);
			goTo(d, 'people');
			expect(d.step!.id).toBe('people');
			playOut(d);
			expectEnd(d, 'people', `people after ${id}`);
			expect(d.exhibit.field).toEqual(first.exhibit.field);
		}
	});
	it('starts the whole tour over, and comes to the same pictures again', () => {
		const d = atRest('return');
		d.machine.start();
		settle(d);
		expectEnd(d, 'traffic');
		while (d.step!.id !== 'crawlers') {
			forward(d);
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
		for (const { id } of SCENES.slice(1)) {
			const d = atRest('people');
			while (d.step!.id !== id) forward(d);
			check(d);
		}
		for (const { id } of SCENES.slice(0, -1)) {
			const d = atRest('crawlers');
			while (d.step!.id !== id) back(d);
			check(d);
		}
	});
	it('changes nothing in a picture that was played again', () => {
		const d = atRest('connections');
		d.machine.replay();
		settle(d);
		const before = copy(d.exhibit.field);
		d.release();
		run(d, 1);
		expect(apart(d.exhibit.field, before)).toBeLessThan(1e-4);
	});
	it('comes back to the exact picture, whatever was done in between', () => {
		const detours: ((d: Director) => void)[] = [
			(d) => d.look({ by: 'files', focus: ['bots'] }),
			(d) => (d.look({ by: 'crawlers' }), settle(d), d.regroup()),
			(d) => (d.take(), d.controls.drag(220, -60, 0.016, d.pose), d.controls.zoom(0.5)),
			(d) => d.visit('earth'),
			(d) => (d.visit('system'), settle(d), d.visit('users'))
		];
		for (const { id } of SCENES)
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
		const d = atRest('quiet');
		d.machine.next();
		playTo(d, 7);
		d.release();
		run(d, 1);
		d.machine.resume();
		expect(roughness(d, 4)).toBeLessThan(JERK);
	});
	it('names only drives that are there', () => {
		for (const { id, duration } of SCENES.filter((s) => s.id !== 'counting'))
			for (const share of [0.05, 0.3, 0.6, 1]) {
				const d = atRest(id);
				goTo(d, id);
				playTo(d, duration * share);
				d.release();
				d.advance(1 / 60);
				const there = seen(d.exhibit.field);
				for (const g of d.exhibit.tags)
					expect(
						g.units.every((u) => there.has(u)),
						`${g.plate} ${g.id} at ${share} of ${id}`
					).toBe(true);
			}
	});
	it('names no drives of the second table before they have arrived', () => {
		const d = atRest('pages');
		d.machine.next();
		d.advance(1 / 60);
		d.release();
		run(d, 1);
		const there = seen(d.exhibit.field);
		const missing = d.exhibit.tags.filter((g) => !g.units.some((u) => there.has(u)));
		expect(missing.map((g) => `${g.plate} ${g.id}`)).toEqual([]);
	});
	it('keeps labels off groups that are still changing colour', () => {
		const d = atRest('quiet');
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
		{ by: 'connections' },
		{ by: 'pages' },
		{ by: 'both' },
		{ by: 'sims' },
		{ by: 'files' }
	];
	const arranged = (d: Director, look: Look, message: string) => {
		expect(d.exhibit.look, message).toEqual(look);
		expect(apart(d.exhibit.field, users().arrange(look).field), message).toBeLessThan(1e-4);
		expect(d.exhibit.opacity, message).toBe(1);
	};
	it('can be reached from anywhere and end as they should', () => {
		for (const start of [null, 'traffic', 'stack', 'people', 'counting', 'return']) {
			const d = start ? atRest(start) : new Director(1440, 900);
			for (const look of LOOKS) {
				d.look(look);
				settle(d);
				arranged(d, look, `${look.by} from ${start}`);
				expect(d.subject).toBe('plates');
			}
		}
	});
	it('keep the camera still while groups are chosen, and go back to the whole on request', () => {
		const d = atRest('pages');
		d.look({ by: 'pages' });
		settle(d);
		const pose = clonePose(d.pose);
		for (const id of ['people', 'googlebot', 'other-bots']) {
			d.look({ by: 'pages', focus: [id] });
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
		arranged(d, { by: 'pages', focus: ['other-bots'] }, 'the choice is kept');
	});
	it('form their groups again and again without wearing out', () => {
		const next = random(3);
		const d = atRest('counting');
		for (const look of LOOKS) {
			d.look(look);
			run(d, 0.5 + next() * 2);
			for (let i = 0; i < 8; i++) {
				d.regroup();
				run(d, next() * 3);
			}
			settle(d);
			arranged(d, look, `${look.by}`);
		}
	});
	it('show one drive close up and the same table after it', () => {
		const d = atRest('pages');
		d.look({ by: 'connections' });
		settle(d);
		d.recompose();
		settle(d);
		const whole = clonePose(d.pose);
		d.inspect(d.pose.focus.clone());
		settle(d);
		expect(d.pose.dist).toBeLessThan(1);
		arranged(d, { by: 'connections' }, 'close up');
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
		for (const { id, duration, enter, stops } of SCENES) {
			let took = 0;
			for (const k of stops.keys()) {
				d.machine.next();
				expect(busy(d), `${id} ${k}`).toBe(true);
				took += settle(d);
				expectStill(d, `${id} ${k} forwards`);
			}
			// Nothing keeps it awake for longer than the step itself, and setting off and coming to rest at its pictures.
			expect(took, id).toBeLessThan(Math.max(duration, enter) + 1 * (stops.length - 1) + 0.2);
		}
		while (d.step!.id !== SCENES[0]!.id || d.machine.state.stop > 0) {
			d.machine.previous();
			expect(settle(d), d.step!.id).toBeLessThan(2.6);
			expectStill(d, `${d.step!.id} ${d.machine.state.stop} backwards`);
		}
	});
	it('asks for no more frames in free exploration', () => {
		const d = atRest('counting');
		d.release();
		expectStill(d, 'left');
		d.look({ by: 'crawlers' });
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
	it('shows the stops of every step and nothing in between, forwards and backwards', () => {
		const d = calm();
		const cut = vi.fn();
		d.onCut = cut;
		goTo(d, 'people');
		const check = () => {
			const step = d.step!;
			const at = `${step.id} ${d.machine.state.stop}`;
			for (let i = 0; i < 30; i++) {
				d.advance(1 / 30);
				expect(d.exhibit.moving, at).toBe(false);
				expect(d.demonstrating, at).toBe(false);
				expect(d.time, at).toBe(step.stops[d.machine.state.stop]);
				expect(apart(d.exhibit.field, play(step.scene!().act, d.time, makeField())), at).toBe(0);
			}
		};
		let pictures = 0;
		for (const [i, step] of SCENES.entries())
			for (const k of step.stops.keys()) {
				if (i || k) d.machine.next();
				check();
				pictures++;
			}
		expectEnd(d, SCENES.at(-1)!.id);
		for (let i = 1; i < pictures; i++) {
			d.machine.previous();
			check();
		}
		expect([d.step!.id, d.machine.state.stop]).toEqual([SCENES[0]!.id, 0]);
		expect(cut.mock.calls.length).toBeGreaterThanOrEqual(2 * pictures - 2);
	});
	it('changes tables at once', () => {
		const d = calm();
		for (const look of [{ by: 'connections' }, { by: 'both' }, { by: 'sims' }] as const) {
			d.look(look);
			run(d, 0.1);
			expect(busy(d)).toBe(false);
			expect(apart(d.exhibit.field, users().arrange(look).field)).toBeLessThan(1e-4);
		}
	});
	it('forms groups again without moving the drives about', () => {
		const d = calm();
		d.look({ by: 'pages' });
		run(d, 1);
		d.regroup();
		run(d, 0.5);
		expect(d.exhibit.moving).toBe(false);
	});
});

describe('a visitor who takes the camera on the way to a view', () => {
	const arrive = (grab: boolean) => {
		const director = new Director(1440, 900);
		director.open('cable');
		for (let i = 0; i < 60; i++) director.advance(1 / 30);
		if (grab) director.take();
		const held = clonePose(director.pose);
		for (let i = 0; i < 120; i++) director.advance(1 / 30);
		return { director, held };
	};

	it('still sees the scene arrive completely', () => {
		const [there, grabbed] = [arrive(false).director, arrive(true).director];
		expect(grabbed.layers.ocean).toEqual(there.layers.ocean);
		expect(grabbed.world).toEqual(there.world);
		expect(grabbed.transitioning).toBe(false);
	});

	it('keeps the camera that it took', () => {
		const { director, held } = arrive(true);
		expect(director.flying).toBe(false);
		expect(director.pose.dist).toBeCloseTo(held.dist, 6);
		expect(director.pose.focus.distanceTo(held.focus)).toBeLessThan(1e-6);
	});
});
