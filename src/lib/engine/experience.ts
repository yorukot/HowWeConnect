import { Vector3 } from 'three';
import { metresPerPixel } from '../world/pose';
import { EARTH_RADIUS } from '../physics/facts';
import { presentRemote } from '../remote/state';
import { inQuarter } from '../travel/place';
import { geoToUnit } from '../world/math';
import { COUNTER_AT, SEQUENCE, type SubjectId } from '../tour/sequence';
import { annotate, type Note } from './annotations';
import { CABLES } from './cables';
import { asset } from '$app/paths';
import { type Details, DETAILS_FILE, loadDetails as loadFacts } from '../space/catalog';
import type { Pace } from '../space/watch';
import { loadDetails } from './details';
import { cablePose } from './framing';
import { firstView, isTopic, type TopicId, viewOfId } from '../tour/explore';
import { Director, type Place } from './director';
import { pick, type Pick } from './picking';
import { COUNTRY_SET, facePose, groundAt } from '../earth/atlas';
import { networkAt } from '../divide/graph-explore';
import { NETWORK_MAP, NETWORK_PICK } from '../tour/network-explore';
import { DYE, UNIT } from '../stats/field';
import { fromFloor } from '../stats/floor';
import type { UnitGroup } from '../stats/plate';
import type { UiKey } from '../i18n/types';
import type { Measures } from '../tour/figures';
import type { Flat, Side, Where } from '../tour/step';
import { canPick, isUsers, type Look } from '../tour/looks';
import type { Box } from '../ui/labels';
import { type Anchor, makeAnchor } from './actors/units';
import { AdaptiveQuality, initialTier, type QualitySetting, type Tier } from './quality';
import { FrameScheduler } from './scheduler';
import { type Pack, PACKS, type RenderStats, Stage } from './stage';

export { CABLES };

/** The discrete facts the interface needs; it changes a few times per step, not per frame. */
export interface Status {
	ready: boolean;
	mode: 'explore' | 'tour';
	/** Current step, or −1 if the tour has not been started. */
	index: number;
	/** The finished picture of the step that the tour shows or is on its way to. */
	stop: number;
	paused: boolean;
	autoplay: boolean;
	/** That picture is there, and the tour waits. */
	settled: boolean;
	/** Ids of the texts on show. */
	cues: string;
	/** Whether the height of the stack and its drives are counted beside it. */
	readout: boolean;
	/** The session counter has been introduced and belongs to this view. */
	counter: boolean;
	subject: SubjectId;
	/** Index of the cable being looked at, or −1. */
	cable: number;
	/** The table of the hundred drives chosen in free exploration. */
	look: Look | null;
	/** The topic and the view of it that are being explored, if any. */
	topic: TopicId | null;
	view: string;
	/** What has been chosen in that view, as `name:value` pairs. */
	choices: string;
	/** The points of the view are satellites that can be chosen: which one is, how time runs, and whether the camera goes with it. */
	catalog: boolean;
	satellite: number;
	pace: Pace;
	following: boolean;
	/** The camera is so near to it that its orbit is out of the picture, and a model may stand there. */
	close: boolean;
	/** There is a wider view to go back to. */
	deeper: boolean;
	/** What happens in the view has come to its end. */
	played: boolean;
	flying: boolean;
	/** The picture is so dark that text on it has to be light; `night` if that is the dark of space. */
	deep: boolean;
	night: boolean;
	/** Between paper and the dark of space: a piece of paper would stand out. */
	dusk: boolean;
	/** Waiting for assets of the next scene. */
	waiting: boolean;
	failed: boolean;
	tier: Tier;
	quality: QualitySetting;
	lost: boolean;
}

/** Where a landing of the chosen cable is on screen. */
export interface Mark {
	x: number;
	y: number;
	visible: boolean;
}

/** Where the name of a group of drives belongs. */
export interface Tag {
	readonly group: UnitGroup;
	/** A point on the edge of the group, and the direction in which its name stands outside it. */
	x: number;
	y: number;
	dx: number;
	dy: number;
	/** Middle of the group. */
	cx: number;
	cy: number;
	/** Pixels from the point to the outermost drive in that direction. */
	reach: number;
	/** Box around all its drives. */
	box: Box;
}

export interface Name extends Mark {
	id: string;
	/**
	 * The text of the name. It comes with the place, because the interface may draw a frame once more
	 * after the scene that it belonged to has been left.
	 */
	text: UiKey;
	/** It can be chosen and leads to another view. */
	door: boolean;
	/** It stands on its thing, not on a pole above it. */
	flat?: Flat;
	/** It stands beside its thing, at the end of a line to this side, so many times as long as usual. */
	side?: Side;
	reach?: number;
	/** It belongs only to windows of this shape. */
	on?: 'wide' | 'tall';
}

/** Figures that change continuously, read by the overlay every frame. */
export interface Live {
	notes: Note[];
	tags: Tag[];
	/** Where the drives are on screen while any of their groups has a name; null for absent ones. */
	drivesAt: (Box | null)[];
	/** One for each landing of the chosen cable, in the order of its details. */
	landings: Mark[];
	/** Names of things that are on show, and where the things are. */
	marks: Name[];
	drives: number;
	/** 0 where the picture is a diagram. */
	metresPerPixel: number;
	/** Some of the Earth is in the picture. */
	earth: boolean;
	time: number;
	/** Numbers beside the scene. */
	measures: Measures;
	/** The time on show in a view of the catalogue: seconds after its epoch. */
	clock: number;
}

export interface ExperienceOptions {
	canvas: HTMLCanvasElement;
	reduced: boolean;
	mobile: boolean;
	quality: QualitySetting;
	/** Words that are part of the picture. */
	words: { mobile: string };
	onStatus(status: Status): void;
	onLive(live: Live): void;
	/** The picture is about to change abruptly: cover it, then call back. */
	onCut(proceed: () => void): void;
}

/** Connects the director, the stage and the clock to the page. */
export class Experience {
	readonly director: Director;
	readonly quality: AdaptiveQuality;
	readonly #o: ExperienceOptions;
	readonly #scheduler: FrameScheduler;
	#stage: Stage;
	#status: Status;
	#clock = 0;
	#ready = false;
	#failed = false;
	#lost = false;
	/** A change without a journey: wanted, or under way behind a veil. */
	#cut: 'wanted' | 'veiled' | null = null;
	#disposed = false;
	#covered = false;
	readonly #live: Live = {
		notes: [],
		tags: [],
		drivesAt: [],
		landings: [],
		marks: [],
		drives: 0,
		metresPerPixel: 1,
		earth: true,
		time: 0,
		measures: {},
		clock: 0
	};
	readonly #listeners = new AbortController();
	#frameCost = 0;

	constructor(options: ExperienceOptions) {
		this.#o = options;
		const { canvas } = options;
		const rect = canvas.getBoundingClientRect();
		this.director = new Director(rect.width, rect.height);
		// The tour plays on by itself unless the visitor switches that off.
		this.director.machine.wantsAutoplay = true;
		this.director.setReduced(options.reduced);
		this.director.onCut = () => (this.#cut ??= 'wanted');
		this.director.locate = (index, clock, out) => this.#stage.satelliteTo(index, clock, out);
		const tier = options.quality === 'auto' ? initialTier(deviceHints(options.mobile)) : options.quality;
		this.quality = new AdaptiveQuality(tier, (t) => this.#applyTier(t));
		this.quality.setting = options.quality;
		this.#stage = this.#build(tier);
		this.#scheduler = new FrameScheduler((dt, now) => this.#tick(dt, now));
		this.#scheduler.device = options.mobile ? 'mobile' : 'desktop';
		this.#status = this.#describe();

		const signal = this.#listeners.signal;
		document.addEventListener('visibilitychange', () => this.#scheduler.visibilityChanged(), { signal });
		canvas.addEventListener('webglcontextlost', (e) => (e.preventDefault(), this.#contextLost()), { signal });
		canvas.addEventListener('webglcontextrestored', () => void this.#contextRestored(), { signal });
		void this.#open();
	}

	#build(tier: Tier): Stage {
		const stage = new Stage(this.#o.canvas, tier, () => this.#scheduler?.invalidate(), this.#o.words);
		const { width, height } = this.#o.canvas.getBoundingClientRect();
		stage.resize(width, height, devicePixelRatio);
		stage.select(this.#cable);
		return stage;
	}

	async #open(): Promise<void> {
		const stage = this.#stage;
		try {
			await stage.loadGlobe();
		} catch {
			this.#failed = true;
			this.#publish();
			return;
		}
		if (this.#disposed || stage !== this.#stage) return;
		this.#ready = true;
		this.#failed = false;
		this.#scheduler.invalidate();
		this.#refreshLanes();
		const idle = window.requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 600));
		// Finer maps and the next scene follow once the first view is up and running.
		idle(() => {
			if (stage !== this.#stage) return;
			void stage.refine().catch(() => {});
			const saver = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
			if (!saver) setTimeout(() => stage === this.#stage && !this.#disposed && this.#preload('site'), 1800);
		});
	}

	#preload(pack: Pack): void {
		const stage = this.#stage;
		if (stage.has(pack)) return;
		stage
			.load(pack)
			.then(() => (stage === this.#stage && !this.#disposed ? stage.warm() : undefined))
			.then(() => this.#scheduler.invalidate())
			.catch(() => {});
	}

	// ── Commands from the interface ──────────────────────────────────────────

	get state(): Status {
		return this.#status;
	}

	/** The figures of the last frame. */
	get live(): Readonly<Live> {
		return this.#live;
	}

	get stats(): RenderStats & { frames: number; limit: number; frameMs: number; tier: Tier; dpr: number } {
		return {
			...this.#stage.stats(),
			frames: this.#scheduler.frames,
			limit: this.#scheduler.limit,
			frameMs: this.#frameCost,
			tier: this.quality.tier,
			dpr: this.#stage.view.dpr
		};
	}

	start = () => this.#tour(() => this.director.machine.start());
	/** The tour from its beginning, without what its last part had loaded. */
	startAgain = () => {
		this.#stage.releaseDivide();
		this.start();
	};
	next = () => this.#tour(() => this.director.machine.next());
	previous = () => this.#tour(() => this.director.machine.previous());
	replay = () => this.#tour(() => this.director.machine.replay());
	resume = () => this.#tour(() => this.director.machine.resume());
	exit = () => this.#command(() => this.director.release());
	togglePause = () => this.#command(() => this.director.machine.togglePause());
	setAutoplay = (on: boolean) => this.#command(() => this.director.machine.setAutoplay(on));

	/** Tries again after assets could not be loaded. */
	retry = () => {
		this.#failed = false;
		if (!this.#ready) void this.#open();
		this.#after();
	};

	/** Plays a step from its beginning, or shows one of its pictures at once. */
	goTo = (index: number, stop?: number) => this.#tour(() => this.director.machine.go(index, stop));

	visit = (place: Place) => {
		this.#want(
			place === 'drive'
				? ['site']
				: place === 'system'
					? ['moon']
					: place === 'plates'
						? ['site', 'units']
						: place === 'users'
							? ['site', 'units', 'users']
							: isTopic(place)
								? firstView(place).packs
								: []
		);
		this.#command(() => {
			this.#choose(-1);
			this.director.visit(place);
		});
	};

	/** Shows one view of a topic; `inside` if it was entered through a name in the picture. */
	open = (id: string, inside = false) => {
		this.#want(viewOfId(id)?.view.packs ?? []);
		this.#command(() => {
			this.#choose(-1);
			this.director.open(id, inside);
		});
	};
	back = () => this.#command(() => this.director.back());
	choose = (id: string, value: number) => this.#command(() => this.director.choose(id, value));

	/** Opens the map of networks of Explore (`tour/network-explore.ts`), from the tour or from anywhere in Explore. */
	exploreNetwork = () => this.open(NETWORK_MAP);
	/** In the map of networks: chooses one by its row, or none with −1; `go` takes the camera to it. */
	pickNetwork = (row: number, go = false) => this.#command(() => this.director.choose(NETWORK_PICK, row, go));
	/** In the map of networks: the row of the network under a point of the window, or −1. */
	networkAt(x: number, y: number, reach: number): number {
		const { director } = this;
		if (director.topic !== 'networks' || director.flying) return -1;
		return networkAt(this.#stage.view, director.layers.divide.graph, x, y, reach);
	}
	replayView = () => this.#command(() => this.director.replayView());

	#facts: Promise<Details> | null = null;
	/** Names and data of all satellites. They are only loaded when somebody looks at the satellites. */
	satellites = (): Promise<Details> => {
		const sky = this.#stage.catalogue;
		if (!sky) return Promise.reject(new Error('the catalogue is not loaded'));
		return (this.#facts ??= loadFacts(asset(DETAILS_FILE as Parameters<typeof asset>[0]), sky).catch(
			(error: unknown) => {
				this.#facts = null;
				throw error;
			}
		));
	};

	/** Which moment the catalogue is from, and how far around it one can go; null while it is not loaded. */
	get catalogue(): { readonly epoch: number; readonly window: number } | null {
		return this.#stage.catalogue;
	}

	/** Goes to one satellite of the catalogue; −1 lets it go, and `home` then returns to all of them. */
	pickOut = (index: number, home = true) => this.#command(() => this.director.pickOut(index, home));
	follow = (on: boolean) => this.#command(() => (this.director.watch.following = on));
	run = (pace: Pace) => this.#command(() => this.director.watch.run(pace));
	seek = (clock: number) => this.#command(() => this.director.watch.seek(clock));

	/** The satellite under a point of the window, or −1. */
	satelliteAt(x: number, y: number, reach: number): number {
		return this.director.view?.catalog && !this.director.flying ? this.#stage.satelliteAt(x, y, reach) : -1;
	}

	/** The name in the picture that belongs to a point of the window. */
	doorAt(x: number, y: number, reach: number): string | null {
		if (!this.director.doors.length) return null;
		let best = reach;
		let id: string | null = null;
		for (const mark of this.#live.marks) {
			const away = Math.hypot(mark.x - x, mark.y - y);
			if (mark.door && mark.visible && away < best) [best, id] = [away, mark.id];
		}
		return id;
	}

	#cable = -1;
	/** The view of the chosen cable is still the one it was given. */
	#framed = false;
	#landings: Vector3[] = [];

	#choose(index: number): void {
		if (index === this.#cable) return;
		this.#cable = index;
		this.#landings = [];
		this.#live.landings = [];
		this.#stage?.select(index);
		if (index < 0) return;
		void loadDetails().then(
			(details) => {
				if (this.#cable !== index) return;
				this.#landings = details[index]!.landings.map(([, lat, lon]) =>
					geoToUnit(lat, lon).multiplyScalar(EARTH_RADIUS)
				);
				this.#scheduler.invalidate();
			},
			() => {}
		);
	}

	/** Shows one cable from end to end and sets it apart from the others. */
	select = (index: number) => {
		const cable = CABLES[index];
		if (!cable) return;
		this.#command(() => {
			this.hover(-1);
			this.#choose(index);
			this.#framed = true;
			this.director.show(cablePose(this.director.frame, cable.legs, cable.centre));
		});
	};

	/** Returns to all cables without moving the camera. */
	deselect = () => this.#command(() => this.#choose(-1));

	/** Shows one of the tables of the hundred drives. */
	look = (look: Look) => {
		this.#want(isUsers(look) ? ['site', 'units', 'users'] : ['site', 'units']);
		this.#command(() => {
			this.#choose(-1);
			this.director.look(look);
		});
	};

	/** Forms the groups of the chosen table once more. */
	regroup = () => this.#command(() => this.director.regroup());
	/** Shows the whole table again. */
	recompose = () => this.#command(() => this.director.recompose());

	/** Comes close to the drive nearest to the middle of a group. */
	inspect = (group: UnitGroup) => {
		const at = this.#stage.units?.anchor(this.director.exhibit.field, group, this.#anchor).centre;
		if (at) this.#command(() => this.director.inspect(at));
	};

	/** The group of drives under a point of the window. */
	groupAt(x: number, y: number): UnitGroup | null {
		const { units, view } = this.#stage;
		const { exhibit } = this.director;
		if (!units || this.director.subject !== 'plates' || exhibit.moving) return null;
		if (exhibit.look && !canPick(exhibit.look)) return null;
		const hit = units.pick(view, exhibit.field, x, y);
		return (hit && exhibit.groups.find((g) => g.units.includes(hit.unit))) ?? null;
	}

	/** The groups of the table on show, for lists and for the keyboard. */
	get groups(): readonly UnitGroup[] {
		return this.director.exhibit.groups;
	}

	hover(index: number): void {
		if (this.#stage.hover(index)) this.#after();
	}

	/** The information panel is open: hold the tour without changing anything else. */
	set covered(on: boolean) {
		this.#covered = on;
		this.#refreshLanes();
		if (!on) this.#scheduler.invalidate();
	}

	setQuality(setting: QualitySetting): void {
		this.quality.set(setting);
		this.#publish();
	}

	setReduced(on: boolean): void {
		this.director.setReduced(on);
		this.#after();
	}

	/** Anything that belongs to the tour lets go of a chosen cable first. */
	#tour(act: () => void): void {
		this.#command(() => {
			this.#choose(-1);
			act();
		});
	}

	#command(act: () => void): void {
		act();
		this.#after();
	}

	#after(): void {
		this.#refreshLanes();
		this.#scheduler.invalidate();
		this.#publish();
	}

	// ── Pointer, wheel and keyboard, already translated by the interface ─────

	drag(dx: number, dy: number, dt: number): void {
		this.#framed = false;
		if (this.director.machine.state.mode === 'tour' || this.director.flying) this.director.take();
		this.director.held = true;
		this.director.controls.dragging = true;
		this.director.turning();
		this.director.controls.drag(dx, dy, dt, this.director.pose);
		this.#after();
	}

	release(idleMs: number): void {
		this.director.controls.release(idleMs);
		this.#after();
	}

	zoom(amount: number): void {
		this.#framed = false;
		if (this.director.machine.state.mode === 'tour' || this.director.flying) this.director.take();
		this.director.held = true;
		this.director.controls.zoom(amount);
		this.#after();
	}

	nudge(yaw: number, pitch: number): void {
		this.#framed = false;
		this.director.held = true;
		this.director.turning();
		this.director.controls.nudge(yaw, pitch);
		this.#after();
	}

	pickAt(x: number, y: number, reach: number): Pick | null {
		const s = this.director.machine.state;
		if (
			!this.#ready ||
			s.mode === 'tour' ||
			this.director.topic !== null ||
			this.director.controls.subject !== 'earth' ||
			this.director.pose.dist > 1.2e8 ||
			// Hidden cables, and their cities, cannot be chosen.
			this.director.world.activity < 0.05
		)
			return null;
		const few = this.director.world.satellites > 0.05 ? this.#stage.satellites.list : [];
		return pick(this.#stage.view, few, x, y, reach);
	}

	/** At the Earth home: the latitude and longitude under a point of the window, if the Earth is there. */
	groundAt(x: number, y: number): { lat: number; lon: number } | null {
		const s = this.director.machine.state;
		if (!this.#ready || s.mode === 'tour' || this.director.topic !== null) return null;
		return this.director.controls.subject === 'earth' ? groundAt(this.#stage.view, x, y) : null;
	}

	/** At the Earth home: turns the globe to a point, with what is switched on there (`earth/atlas.ts`). */
	face = (lat: number, lon: number) =>
		this.#command(() => this.director.show(facePose(this.director.frame, this.director.pose, lat, lon)));

	/** The Earth home with its countries colored: by Internet use, unless one of their colorings is on already. */
	exploreCountries = () =>
		this.#command(() => {
			this.#choose(-1);
			this.director.visitHome((on) => (on[COUNTRY_SET.id] ? on : { ...on, [COUNTRY_SET.id]: 1 }));
		});

	resize(width: number, height: number): void {
		if (!width || !height) return;
		this.director.resize(width, height);
		this.#stage.resize(width, height, devicePixelRatio);
		const cable = this.#framed ? CABLES[this.#cable] : undefined;
		if (cable) this.director.show(cablePose(this.director.frame, cable.legs, cable.centre));
		this.#after();
	}

	// ── The frame ────────────────────────────────────────────────────────────

	/** Assets the current step shows; true once they are all here. */
	#want(packs: readonly Pack[]): boolean {
		const stage = this.#stage;
		let complete = true;
		for (const pack of packs) {
			if (stage.has(pack)) continue;
			complete = false;
			stage.load(pack).then(
				() => {
					this.#failed = false;
					if (stage === this.#stage && !this.#disposed) this.#after();
				},
				() => {
					if (stage !== this.#stage || this.#disposed) return;
					this.#failed = true;
					this.#publish();
				}
			);
		}
		return complete;
	}

	#waiting = false;

	#tick(dt: number, now: number): void {
		if (!this.#ready || this.#lost) return;
		const started = performance.now();
		const { director } = this;
		const step = director.machine.state.mode === 'tour' ? director.step : null;
		if (step) {
			this.#waiting = !this.#failed && !this.#want(step.packs);
			// The next scene's assets start loading while this one plays.
			const next = SEQUENCE[director.machine.state.index + 1];
			if (next) for (const pack of next.packs) if (!this.#stage.has(pack)) this.#preload(pack);
		} else {
			const view = director.view;
			const waited = this.#waiting;
			this.#waiting = !this.#failed && view !== null && !this.#want(view.packs);
			if (view?.catalog) director.watch.span = this.#stage.catalogue?.window ?? Infinity;
			if (waited && !this.#waiting) this.director.arrived();
		}

		const held = this.#covered || this.#waiting;
		if (this.#cut !== 'veiled' && !held) {
			director.advance(dt);
			if ((this.#cut as string | null) === 'wanted') {
				// Reduced motion: dissolve through the paper instead of travelling.
				this.#cut = 'veiled';
				this.#o.onCut(() => {
					this.#cut = null;
					this.#draw(0);
					this.#after();
				});
				return;
			}
		}
		if (!director.reduced) this.#clock += dt;
		this.#draw(dt);
		this.#frameCost = performance.now() - started;
		const limit = this.#scheduler.limit;
		if (limit >= 30 && dt > 0) this.quality.sample(dt * 1000, 1000 / limit, now);
		this.#refreshLanes();
		this.#publish();
	}

	#draw(dt: number): void {
		const { pose, world, layers, frame, time, exhibit } = this.director;
		this.#stage.render(pose, world, layers, dt, this.#clock, exhibit.field, exhibit.opacity);
		const live = this.#live;
		annotate(this.#stage.view, world, frame.portrait, live.notes);
		// "Earth" and "Moon" belong to the first part. Later ones look from as far, at something else.
		if (presentRemote(layers.remote) || layers.space.night > 0.01)
			for (const note of live.notes) note.opacity = 0;
		const { view } = this.#stage;
		live.landings = this.#landings.map((at) => {
			view.project(at, _p);
			return { x: _p.x, y: _p.y, visible: _p.z > 0 && !view.behindEarth(at) };
		});
		const { marks, doors } = this.director;
		// Those that lead to other views come first, and so find room first.
		const names: typeof marks = [...doors.map(({ to, at }) => ({ id: to, at })), ...marks];
		// The others are those of the part of the tour to which the topic of the view belongs.
		const part = this.director.topic ?? this.director.step?.chapter;
		live.marks = names.map(({ id, at, flat, side, reach, on }, i) => {
			const door = i < doors.length;
			const text = `${door ? 'view' : part}.${id}` as UiKey;
			const name = { id, text, door, flat, side, reach, on };
			_q.set(0, 0, 0);
			const there = this.#where(at, _q);
			// What has just gone may still say where it was, so that its name can fade at its side.
			if (!there && _q.lengthSq() === 0) return { ...name, x: 0, y: 0, visible: false };
			view.project(_q, _p);
			// Near the ground nothing is far enough away to lie behind the horizon.
			const hidden = view.dist > 1e5 && view.behindEarth(_q);
			return { ...name, x: _p.x, y: _p.y, visible: there && _p.z > 0 && !hidden };
		});
		const { tags } = exhibit;
		live.drivesAt = tags.length ? this.#drivesOnScreen() : [];
		live.tags = this.#tags(tags, live.drivesAt);
		live.drives = world.drives;
		// Looking at the globe, the scale is that of the ground in the middle, not of the plane behind it.
		const ground = pose.focus.lengthSq() < 1 && pose.dist > EARTH_RADIUS ? EARTH_RADIUS : 0;
		live.metresPerPixel = metresPerPixel(pose.dist - ground, frame.height);
		// A diagram has no scale, nor has the drawing of light in glass; the opened coast is drawn steeper than it is.
		const { water } = layers.ocean;
		const { presence, quiet } = layers.interconnect;
		const drawn =
			Math.max(presence, quiet) > 0.3 ||
			layers.space.links.lanes > 0.05 ||
			layers.divide.money.presence > 0.3 ||
			layers.divide.addresses.presence > 0.3 ||
			layers.divide.graph.presence > 0.3;
		if (drawn || water.presence * water.cut > 0.05) live.metresPerPixel = 0;
		live.earth = view.earthInSight;
		live.time = time;
		live.measures = this.director.measures;
		live.clock = layers.space.clock;
		this.#o.onLive(live);
	}

	/** Earth-centred metres of the place a name belongs to, or false while it is not there. */
	#where(at: Where, out: Vector3): boolean {
		if (typeof at === 'string') return this.#stage.anchor(at, out);
		if ('lat' in at) geoToUnit(at.lat, at.lon, out).multiplyScalar(EARTH_RADIUS + (at.up ?? 0));
		else inQuarter(...at, out);
		return true;
	}

	readonly #anchor: Anchor = makeAnchor();

	#tags(groups: readonly UnitGroup[], at: readonly (Box | null)[]): Tag[] {
		const { units, view } = this.#stage;
		if (!units) return [];
		return groups.map((group) => {
			const { centre, edge, away, reach } = units.anchor(this.director.exhibit.field, group, this.#anchor);
			view.project(centre, _p);
			const [cx, cy] = [_p.x, _p.y];
			view.project(edge, _p);
			const [x, y] = [_p.x, _p.y];
			view.project(_q.copy(edge).addScaledVector(away, Math.max(0.05, reach)), _p);
			const length = Math.hypot(_p.x - x, _p.y - y) || 1;
			return {
				group,
				x,
				y,
				cx,
				cy,
				dx: (_p.x - x) / length,
				dy: (_p.y - y) / length,
				reach: reach > 0 ? length : 0,
				box: around(group.units.map((u) => at[u]))
			};
		});
	}

	#drivesOnScreen(): (Box | null)[] {
		const { view } = this.#stage;
		const { at, present, dye } = this.director.exhibit.field;
		const out: (Box | null)[] = [];
		for (let i = 0; i < present.length; i++) {
			// A drive that has faded into the paper is as good as absent.
			if (present[i]! < 0.5 || dye[i * DYE + DYE - 1]! > 0.9) {
				out.push(null);
				continue;
			}
			const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
			for (let k = 0; k < 4; k++) {
				fromFloor(
					at[i * 3]! + (k & 1 ? 0.5 : -0.5) * UNIT.width,
					at[i * 3 + 1]! + UNIT.height / 2,
					at[i * 3 + 2]! + (k & 2 ? 0.5 : -0.5) * UNIT.depth,
					_q
				);
				view.project(_q, _p);
				box.left = Math.min(box.left, _p.x);
				box.right = Math.max(box.right, _p.x);
				box.top = Math.min(box.top, _p.y);
				box.bottom = Math.max(box.bottom, _p.y);
			}
			out.push(box);
		}
		return out;
	}

	#refreshLanes(): void {
		const { director } = this;
		const s = this.#scheduler;
		const on = this.#ready && !this.#covered && !this.#lost;
		const watch = director.view?.catalog ? director.watch : null;
		const orbiting =
			(director.subject === 'earth' && director.pose.dist < 1.2e8) ||
			(watch !== null && watch.pace > 0) ||
			director.running;
		const along = watch !== null && watch.following && watch.pace > 1;
		s.setLane(
			'interaction',
			on && (director.controls.active || along) && director.machine.state.mode === 'explore'
		);
		s.setLane(
			'transition',
			on && (director.transitioning || this.#waiting || this.#stage.fading || (watch?.fading ?? false))
		);
		s.setLane('demo', on && director.demonstrating);
		// Satellites and the slow turn of the globe; a still picture needs no frames at all.
		s.setLane('passive', on && orbiting && (!director.reduced || (watch?.pace ?? 0) > 0));
		// Text cues and the rests of automatic playback need the clock.
		s.setLane(
			'decorative',
			on &&
				director.machine.state.mode === 'tour' &&
				(director.machine.animating || director.machine.state.autoplay) &&
				!director.machine.state.paused
		);
	}

	#describe(): Status {
		const { director } = this;
		const { mode, index, stop, paused, autoplay } = director.machine.state;
		const step = director.step;
		const t = director.time;
		const { arriving } = director.machine;
		const cues =
			mode === 'tour' && step && !arriving
				? step.cues.filter((c) => t >= c.from && (c.to === undefined || t < c.to)).map((c) => c.id)
				: [];
		return {
			ready: this.#ready,
			mode,
			index,
			stop,
			paused,
			autoplay,
			settled: mode === 'tour' && !!step && !director.machine.animating && !paused,
			cues: cues.join(' '),
			readout: mode === 'tour' && !arriving && step?.readout !== undefined && t >= step.readout.from,
			counter: this.#counterShown(mode, index, t),
			subject: director.subject,
			cable: this.#cable,
			look: director.exhibit.look,
			topic: director.topic,
			view: director.view?.id ?? '',
			choices: Object.entries(director.choices)
				.map(([id, value]) => `${id}:${value}`)
				.join(' '),
			catalog: director.view?.catalog ?? false,
			satellite: director.view?.catalog ? director.watch.chosen : -1,
			pace: director.watch.pace,
			following: director.watch.following,
			close: director.watch.guest >= 0 && director.pose.dist < 2e4,
			deeper: director.deeper,
			played: !director.flying && !director.demonstrating,
			flying: director.flying,
			deep: Math.max(director.layers.ocean.shade, director.layers.space.night) > 0.5,
			night: director.layers.space.night > 0.5,
			dusk: Math.abs(director.layers.space.night - 0.5) < 0.48,
			waiting: this.#waiting,
			failed: this.#failed,
			tier: this.quality.tier,
			quality: this.quality.setting,
			lost: this.#lost
		};
	}

	#counterKnown = false;

	#counterShown(mode: 'explore' | 'tour', index: number, time: number): boolean {
		if (mode === 'tour') {
			const id = SEQUENCE[index]?.id;
			// It stays for a moment while the next part begins, then withdraws.
			const here = (id === 'second' && time >= COUNTER_AT) || (id === 'sample' && time < 1.2);
			if (here) this.#counterKnown = true;
			return here;
		}
		const { subject, topic } = this.director;
		return this.#counterKnown && subject === 'earth' && topic === null && this.#cable < 0;
	}

	#publish(): void {
		if (this.#disposed) return;
		const next = this.#describe();
		const old = this.#status;
		if (old && (Object.keys(next) as (keyof Status)[]).every((k) => next[k] === old[k])) return;
		this.#status = next;
		this.#o.onStatus(next);
	}

	// ── Quality and recovery ─────────────────────────────────────────────────

	#applyTier(tier: Tier): void {
		this.#stage.setTier(tier);
		const { width, height } = this.#o.canvas.getBoundingClientRect();
		this.#stage.resize(width, height, devicePixelRatio);
		this.#scheduler.invalidate();
		this.#publish();
	}

	#contextLost(): void {
		this.#lost = true;
		this.#refreshLanes();
		this.#publish();
	}

	/** Everything on the GPU is gone; the director still knows exactly where we were. */
	async #contextRestored(): Promise<void> {
		const packs = PACKS.filter((p) => this.#stage.has(p));
		this.#stage.dispose();
		const stage = (this.#stage = this.#build(this.quality.tier));
		try {
			await Promise.all([stage.loadGlobe(), ...packs.map((p) => stage.load(p))]);
		} catch {
			this.#failed = true;
		}
		if (this.#disposed || stage !== this.#stage) return;
		this.#lost = false;
		this.#after();
	}

	dispose(): void {
		this.#disposed = true;
		this.#listeners.abort();
		this.#scheduler.dispose();
		this.#stage.dispose();
	}
}

/** The box around several others. */
export const around = (boxes: readonly (Box | null | undefined)[]): Box =>
	boxes.reduce<Box>(
		(all, b) =>
			b
				? {
						left: Math.min(all.left, b.left),
						top: Math.min(all.top, b.top),
						right: Math.max(all.right, b.right),
						bottom: Math.max(all.bottom, b.bottom)
					}
				: all,
		{ left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity }
	);

const _p = new Vector3();
const _q = new Vector3();

function deviceHints(mobile: boolean) {
	const probe = document.createElement('canvas').getContext('webgl2');
	const info = probe?.getExtension('WEBGL_debug_renderer_info');
	const renderer = probe
		? String(probe.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : probe.RENDERER))
		: '';
	const maxTextureSize = probe ? Number(probe.getParameter(probe.MAX_TEXTURE_SIZE)) : 0;
	probe?.getExtension('WEBGL_lose_context')?.loseContext();
	return {
		mobile,
		cores: navigator.hardwareConcurrency || 4,
		memoryGb: (navigator as { deviceMemory?: number }).deviceMemory ?? 4,
		renderer,
		maxTextureSize
	};
}
