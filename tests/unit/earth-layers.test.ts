import { afterEach, describe, expect, it } from 'vitest';
import { Director } from '#lib/engine/director.ts';
import { BARE, composeHome, HOME, homeView, isHome, wallClock } from '#lib/earth/home.ts';
import {
	catalogOf,
	EARTH_LAYERS,
	type EarthLayer,
	initialLayers,
	isOn,
	layerChoices,
	layersOn,
	layersSeen,
	onIn,
	packsOf,
	paintLayers,
	type Picture,
	switching
} from '#lib/earth/layers.ts';
import { legendParams } from '#lib/earth/legend.ts';
import { en } from '#lib/i18n/locales/en/index.ts';
import { Translator } from '#lib/i18n/translator.ts';
import { isTopic } from '#lib/tour/explore.ts';
import { makeFrame } from '#lib/tour/frame.ts';
import { SEQUENCE } from '#lib/tour/sequence.ts';
import { EPOCH, NOTHING } from '#lib/tour/space.ts';
import { REST } from '#lib/world/state.ts';

const english = new Translator('en', 'ltr', en);
const FRAME = makeFrame(1440, 900);
const picture = (): Picture => ({ world: { ...BARE }, layers: {} });

/** Two overlays and a set of two colourings, as Part 08 will add them. */
const SET = { id: 'colour', name: 'layer.group', none: 'layer.missing' } as const;
const fake = (id: string, kind: EarthLayer['kind'], more: Partial<EarthLayer> = {}): EarthLayer => ({
	id,
	kind,
	name: 'layer.cables',
	initial: false,
	packs: [],
	paint: ({ world }) => void (world[id === 'b' ? 'haze' : 'activity'] = 1),
	seen: ({ world }) => world[id === 'b' ? 'haze' : 'activity'] > 0.5,
	...(kind === 'colouring' && { set: SET }),
	...more
});
const FAKE = [
	fake('a', 'overlay', { initial: true, packs: ['space'] }),
	fake('x', 'overlay', { packs: ['space', 'moon'], catalog: true }),
	fake('b', 'colouring', { packs: ['users'] }),
	fake('c', 'colouring', { initial: true })
];
const [, x, b, c] = FAKE as [EarthLayer, EarthLayer, EarthLayer, EarthLayer];

/** Plays until the camera has arrived. */
function settle(d: Director): void {
	for (let i = 0; i < 4000 && d.flying; i++) d.advance(1 / 30);
	expect(d.flying).toBe(false);
}

describe('the state of the layers', () => {
	it('is a choice for each overlay and one for each set', () => {
		expect(layerChoices(FAKE)).toEqual([
			{ id: 'a', values: [0, 1], initial: 1 },
			{ id: 'x', values: [0, 1], initial: 0 },
			{ id: 'colour', values: [0, 1, 2], initial: 2 }
		]);
		expect(initialLayers(FAKE)).toEqual({ a: 1, x: 0, colour: 2 });
	});
	it('switches a colouring on alone in its set', () => {
		let state = initialLayers(FAKE);
		expect([isOn(state, b, FAKE), isOn(state, c, FAKE)]).toEqual([false, true]);
		const [id, value] = switching(b, true, FAKE);
		state = { ...state, [id]: value };
		expect([isOn(state, b, FAKE), isOn(state, c, FAKE)]).toEqual([true, false]);
		expect(switching(b, false, FAKE)).toEqual(['colour', 0]);
		expect(switching(x, true, FAKE)).toEqual(['x', 1]);
		expect(layersOn(state, FAKE).map((l) => l.id)).toEqual(['a', 'b']);
	});
	it('wants the packs of what is on, each once, and the catalogue only with its layer', () => {
		const state = { a: 1, x: 1, colour: 1 };
		expect(packsOf(state, FAKE)).toEqual(['space', 'moon', 'users']);
		expect(catalogOf(state, FAKE)).toBe(true);
		expect(catalogOf({ ...state, x: 0 }, FAKE)).toBe(false);
		expect(packsOf({ a: 0, x: 0, colour: 0 }, FAKE)).toEqual([]);
		expect(onIn(state, FAKE)('x')).toBe(true);
		expect(onIn(state, FAKE)('c')).toBe(false);
	});
	it('reads the switches from a picture, the first colouring of a set that it shows', () => {
		const shown = picture();
		shown.world.activity = 1;
		shown.world.haze = 1;
		// Both a and x read the activity in this fake registry.
		expect(layersSeen(shown, FAKE)).toEqual({ a: 1, x: 1, colour: 1 });
		expect(layersSeen(picture(), FAKE)).toEqual({ a: 0, x: 0, colour: 0 });
	});
	it('starts with the cables alone', () => {
		// The colourings of the countries are off, and no country is picked out.
		expect(initialLayers()).toEqual({
			cables: 1,
			satellites: 0,
			people: 0,
			daylight: 0,
			atlas: 0,
			country: 0,
			versus: 0,
			year: 0
		});
		expect(packsOf(initialLayers())).toEqual([]);
	});
	it('agrees with what it paints', () => {
		for (const layer of EARTH_LAYERS) {
			const [id, value] = switching(layer, true);
			const state = { ...layerChoices().reduce((all, c) => ({ ...all, [c.id]: 0 }), {}), [id]: value };
			const painted = paintLayers(picture(), state, 0);
			expect(layersSeen(painted), layer.id).toEqual(state);
		}
	});
	it('lights the Earth by the Sun of the moment, without stars beside the satellites', () => {
		const painted = paintLayers(picture(), { daylight: 1 }, 1234);
		expect(painted.layers.space).toMatchObject({ night: 1, clock: 1234, stars: 1 });
		expect(painted.layers.space!.fill).toBeGreaterThan(0);
		expect(paintLayers(picture(), { daylight: 1, satellites: 1 }, 0).layers.space!.stars).toBe(0);
		// What it does not paint stays at rest.
		const { night: _, fill: __, stars: ___, clock: ____, ...rest } = painted.layers.space!;
		const { night: _n, fill: _f, stars: _s, clock: _c, ...still } = structuredClone(NOTHING);
		expect(rest).toEqual(still);
	});
	it('has text for every switch and every legend', () => {
		for (const layer of EARTH_LAYERS) {
			expect(en.ui, layer.id).toHaveProperty([layer.name]);
			if (layer.find) expect(en.ui, layer.id).toHaveProperty([layer.find]);
			for (const on of [() => false, () => true]) {
				const { note, brief } = layer.legend?.(on) ?? {};
				for (const key of [note, brief]) {
					if (!key) continue;
					expect(en.ui, key).toHaveProperty([key]);
					const text = english.ui(key, legendParams(key, english.format, Date.UTC(2026, 11, 17, 9)));
					expect(text, key).not.toMatch(/\{\w+\}/);
				}
				// A brief note is one line on a phone.
				if (brief)
					expect(english.ui(brief, legendParams(brief, english.format, 0)).length, brief).toBeLessThan(58);
			}
		}
		expect(en.ui).toHaveProperty(['layer.group']);
	});
});

describe('the Earth home', () => {
	afterEach(() => void (wallClock.now = () => Date.now()));

	it('is one view while what it loads stays the same', () => {
		const plain = homeView({ cables: 1 });
		expect(isHome(plain)).toBe(true);
		expect(homeView({ cables: 0 })).toBe(plain);
		expect(plain.catalog).toBeUndefined();
		expect(plain.packs).toEqual([]);
		const sky = homeView({ cables: 1, satellites: 1 });
		expect(sky).not.toBe(plain);
		expect([sky.catalog, sky.packs]).toEqual([true, ['space']]);
		expect(homeView({ people: 1 }).catalog).toBeUndefined();
	});
	it('follows the clock of the visitor while the light is on, and the watch with the satellites', () => {
		wallClock.now = () => EPOCH + 3600_000;
		const lit = composeHome(FRAME, { cables: 1, daylight: 1 });
		expect(lit.space?.clock).toBe(3600);
		expect(homeView({ daylight: 1 }).runs?.({ daylight: 1 })).toBeGreaterThan(0);
		expect(homeView({ daylight: 0 }).runs?.({ daylight: 0 })).toBe(0);
		expect(composeHome(FRAME, { daylight: 1, satellites: 1 }).space?.clock).toBe(0);
		expect(homeView({ satellites: 1 }).runs?.({ daylight: 1, satellites: 1 })).toBe(0);
	});
	it('hides the cables and the satellites of the first part when asked', () => {
		const bare = composeHome(FRAME, { cables: 0 });
		expect([bare.world.activity, bare.world.satellites]).toEqual([0, 0]);
		expect(composeHome(FRAME, initialLayers()).world.activity).toBe(REST.activity);
	});
});

describe('free exploration', () => {
	it('starts at the Earth home, of no topic', () => {
		const d = new Director(1440, 900);
		expect(d.view?.id).toBe(HOME);
		expect(d.topic).toBeNull();
		expect(d.choices).toEqual(initialLayers());
		expect(d.held).toBe(false);
		expect(d.world.activity).toBe(REST.activity);
		expect(d.world.satellites).toBe(0);
	});
	it('switches layers without stopping the globe, and keeps them while the visitor is away', () => {
		const d = new Director(1440, 900);
		d.choose('satellites', 1);
		d.choose('cables', 0);
		expect(d.held).toBe(false);
		expect(d.view?.catalog).toBe(true);
		settle(d);
		expect(d.world.activity).toBe(0);
		expect(d.layers.space.sky.presence).toBeCloseTo(1, 6);
		d.open('metro');
		settle(d);
		expect(d.topic).not.toBeNull();
		d.visit('earth');
		expect([d.view?.id, d.topic]).toEqual([HOME, null]);
		expect(d.choices).toMatchObject({ cables: 0, satellites: 1 });
		settle(d);
		expect(d.layers.space.sky.presence).toBeCloseTo(1, 6);
		d.choose('satellites', 0);
		settle(d);
		expect(d.view?.catalog).toBeUndefined();
		expect(d.layers.space.sky.presence).toBeCloseTo(0, 6);
	});
	it('frames an untouched globe of a phone smaller for the cloud of satellites, as it is turned', () => {
		const d = new Director(390, 844);
		for (let i = 0; i < 30; i++) d.advance(1 / 30);
		const { dist } = d.pose;
		const turn = d.pose.quat.clone();
		d.choose('satellites', 1);
		settle(d);
		expect(d.pose.dist).toBeGreaterThan(dist * 1.15);
		expect(d.pose.quat.angleTo(turn)).toBeLessThan(0.02);
		// Whoever has moved the camera keeps it.
		d.held = true;
		const kept = d.pose.dist;
		d.choose('satellites', 0);
		settle(d);
		expect(d.pose.dist).toBeCloseTo(kept, 0);
		// A wide window has room for the cloud as it is.
		const wide = new Director(1440, 900);
		const before = wide.pose.dist;
		wide.choose('satellites', 1);
		settle(wide);
		expect(wide.pose.dist).toBeCloseTo(before, 0);
	});
	it('goes home when a cable is shown, with the layers that are on', () => {
		const d = new Director(1440, 900);
		d.choose('people', 1);
		d.visit('drive');
		settle(d);
		d.show(d.pose);
		expect([d.view?.id, d.topic, d.choices.people]).toEqual([HOME, null, 1]);
	});
	it('makes a picture of the Earth that the tour leaves the Earth home', () => {
		const step = SEQUENCE.find((s) => !s.scene && !s.view && !isTopic(s.chapter) && s.subject(0) === 'earth');
		expect(step, 'a step that shows only the Earth').toBeDefined();
		const d = new Director(1440, 900);
		d.machine.go(SEQUENCE.indexOf(step!));
		for (let i = 0; i < 600; i++) d.advance(1 / 30);
		const before = { world: { ...d.world }, pose: d.pose.dist };
		// The first part shows a few satellites, which are not those of the switch.
		expect(before.world.satellites).toBeGreaterThan(0.5);
		d.release();
		expect([d.view?.id, d.topic]).toEqual([HOME, null]);
		expect(d.choices).toEqual(layersSeen({ world: before.world, layers: d.layers }));
		expect(d.choices.satellites).toBe(0);
		// The camera stays; what the switches do not show fades, and the visitor can turn the globe meanwhile.
		expect(d.flying).toBe(false);
		for (let i = 0; i < 60; i++) d.advance(1 / 30);
		expect(d.pose.dist).toBeCloseTo(before.pose, 0);
		expect(d.world.satellites).toBe(0);
		expect(d.world.activity).toBe(d.choices.cables ? REST.activity : 0);
		expect(layersSeen({ world: d.world, layers: d.layers })).toEqual(d.choices);
	});
	it('does the same when the visitor takes the camera from the tour', () => {
		const step = SEQUENCE.find((s) => !s.scene && !s.view && !isTopic(s.chapter) && s.subject(0) === 'earth');
		const d = new Director(1440, 900);
		d.machine.go(SEQUENCE.indexOf(step!));
		for (let i = 0; i < 600; i++) d.advance(1 / 30);
		d.take();
		expect([d.view?.id, d.topic]).toEqual([HOME, null]);
		for (let i = 0; i < 60; i++) d.advance(1 / 30);
		expect(d.world.satellites).toBe(0);
	});
	it('leaves a scene of the tour as it was, not at the home', () => {
		const step = SEQUENCE.find((s) => s.scene);
		const d = new Director(1440, 900);
		d.machine.go(SEQUENCE.indexOf(step!));
		for (let i = 0; i < 300; i++) d.advance(1 / 30);
		d.release();
		expect(isHome(d.view)).toBe(false);
	});
});
