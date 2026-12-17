import { asset } from '$app/paths';
import {
	NeutralToneMapping,
	PCFShadowMap,
	Scene,
	SRGBColorSpace,
	type Texture,
	Vector3,
	WebGLRenderer
} from 'three';
import { aloneOf, type Remote, REMOTE_STILL } from '../remote/state';
import { hidesMap, sunOf } from '../remote/surroundings';
import { BLOCK_BEARING, SITE, sightline } from '../world/layout';
import { lerp, smoothstep } from '../world/math';
import type { Pose } from '../world/pose';
import { standsTall, type World } from '../world/state';
import { Blocklets } from './actors/blocklets';
import { firstBlock } from './actors/blocks';
import { People } from './actors/people';
import { Population } from './actors/catalogue';
import { Clouds } from './actors/clouds';
import { Coast, COAST_FRAME, COAST_SUN } from './actors/coast';
import { Coverage } from './actors/coverage';
import { Crowd } from './actors/crowd';
import { Drives } from './actors/drives';
import { Earth } from './actors/earth';
import { FarAircraft } from './actors/far-aircraft';
import { type FiberAnchor, FiberLight } from './actors/fiber';
import { NetworkTable, TABLE_LIGHT } from './actors/interconnect';
import { Orbiters } from './actors/heights';
import { Links, type LinksAnchor } from './actors/links';
import type { Landing } from './actors/landing';
import { Moon } from './actors/moon';
import { Network } from './actors/network';
import { type PackageId, Quarter, QUARTER_LIGHT } from './actors/quarter';
import { References } from './actors/references';
import type { RemoteAnchorId, RemotePackage, RemoteScene } from './actors/remote';
import { Satellites } from './actors/satellites';
import { Sea } from './actors/sea';
import { loadSeabed, Seabed } from './actors/seabed';
import { SignalLines } from './actors/signal';
import { Sky } from './actors/sky';
import { Heavens } from './actors/space';
import { Spacecraft } from './actors/spacecraft';
import { Stationary } from './actors/stationary';
import { Store } from './actors/store';
import { type AnchorId, Subsea } from './actors/subsea';
import { Thread } from './actors/thread';
import { Units } from './actors/units';
import { Water } from './actors/water';
import { Waves } from './actors/waves';
import { WebMap } from './actors/webmap';
import { nameOf } from '../stats/crowd';
import type { Field } from '../stats/field';
import { fromFloor } from '../stats/floor';
import { users } from '../tour/users';
import { QUARTER } from '../travel/place';
import type { Layers } from '../world/layers';
import { coversMap } from '../ocean/optics';
import { theWay, WAY } from '../ocean/way';
import { learn } from '../ocean/world';
import { type AnchorId as CraftAnchor, craftPlace, newPlace } from '../space/craft-views';
import { loadSky, type ModelKind, type Sky as Catalogue, SKY_FILE } from '../space/catalog';
import { type Guest, guestAt, newGuest } from '../space/guest';
import { loadPeople, PEOPLE_FILE } from '../space/people';
import { type Space, SPACE_STILL } from '../space/state';
import type { DivideScene } from './actors/divide';
import type { DividePart } from '../divide/state';
import { AssetCache } from './assets';
import { loadDetails } from './details';
import { disposeModel, loadModel, type Model } from './models';
import { color } from './palette';
import { TIERS, type Tier, type TierSpec } from './quality';
import { loadNature, type NatureMaps } from './shaders/cover';
import { type Daylight, sunDirection } from './shaders/space';
import { airUniforms, setAir } from './shaders/haze';
import { setWater, submerge, waterUniforms } from './shaders/water';
import { EARTH_RADIUS } from '../physics/facts';
import { Studio } from './studio';
import { loadMap } from './textures';
import { View } from './view';

/** Groups of assets that are fetched together, when they are first needed. */
export const PACKS = [
	'site',
	'moon',
	'units',
	'users',
	'maps',
	'home',
	'town',
	'exchange',
	'cables',
	'sea',
	'deep',
	'landing',
	'nature',
	'remote',
	'aircraft',
	'aircabin',
	'antennas',
	'relays',
	'ship',
	'mountain',
	'ice',
	'space',
	'orbiters',
	'craft',
	'stationary',
	// Part 08, one pack for each of its drawings (`actors/divide.ts`).
	'divide-humanity',
	'divide-atlas',
	'divide-downloads',
	'divide-money',
	'divide-graph',
	'divide-addresses',
	'divide-ending'
] as const;
export type Pack = (typeof PACKS)[number];

/** Packs of Part 06 that are one model each, and the name of the model. */
const REMOTE_MODELS: Partial<Record<Pack, RemotePackage>> = {
	aircraft: 'aircraft',
	aircabin: 'aircabin',
	antennas: 'antennas',
	relays: 'space',
	ship: 'ship',
	mountain: 'mountain',
	ice: 'ice'
};

export interface RenderStats {
	calls: number;
	triangles: number;
	geometries: number;
	textures: number;
	programs: number;
}

const PAPER = color('paper');
/** Packs with the models that stand for satellites of the catalogue. */
const MODELS: Record<ModelKind, Pack> = { low: 'craft', high: 'stationary' };
/** Metres across, both of them. */
const MODEL_SIZE: Record<ModelKind, number> = { low: 35, high: 40 };
/** Seconds in which a model that has just been loaded appears. */
const APPEARS_S = 0.5;

/** Metres from the middle of the Earth above which a thing is in the air or in space. */
const ALOFT = EARTH_RADIUS + 5000;

/** Owns the renderer, both layers of the world and everything drawn in them. */
export class Stage {
	readonly view = new View();
	readonly renderer: WebGLRenderer;
	readonly satellites: Satellites;
	readonly #far = new Scene();
	readonly #near = new Scene();
	readonly #earth: Earth;
	readonly #network: Network;
	readonly #moon: Moon;
	readonly #aircraft: FarAircraft;
	readonly #cache = new AssetCache();
	readonly #owned: { dispose(): void }[] = [];
	readonly #models: Model[] = [];
	#studio: Studio | null = null;
	#drives: Drives | null = null;
	#references: References | null = null;
	#units: Units | null = null;
	#crowd: Crowd | null = null;
	#blocklets: Blocklets | null = null;
	#quarter: Quarter | null = null;
	#signals: SignalLines | null = null;
	#waves: Waves | null = null;
	#webmap: WebMap | null = null;
	#table: NetworkTable | null = null;
	#coast: Coast | null = null;
	/** Where the sea and the cable lie, and what everything under water is told about the water. */
	readonly #way = theWay();
	#stand = this.#way.place();
	readonly #sea = waterUniforms();
	#water: Water | null = null;
	#thread: Thread | null = null;
	#seabed: Seabed | null = null;
	/** The station where the cable comes ashore. */
	#landing: Landing | null = null;
	#subsea: Subsea | null = null;
	#fiber: FiberLight | null = null;
	#store: Store | null = null;
	/** Air of the open sky, and what it is made of. Materials of Part 06 take it with `wearAir`. */
	readonly #air = airUniforms();
	readonly #sun = new Vector3();
	#nature: { sky: Sky; sea: Sea; clouds: Clouds } | null = null;
	#natureMaps: NatureMaps | null = null;
	/** Aircraft, ship, cabin and station with their antennas, satellites and signals, and their state for the names. */
	#remote: RemoteScene | null = null;
	#divide: DivideScene | null = null;
	#remoteAnchor: typeof import('./actors/remote').remoteAnchor | null = null;
	#elsewhere: Remote = REMOTE_STILL;
	/** The Earth in dark space, and every satellite of the catalogue. */
	#heavens: Heavens | null = null;
	#catalogue: Catalogue | null = null;
	#population: Population | null = null;
	#coverage: Coverage | null = null;
	/** One point for every million people. */
	#people: People | null = null;
	/** Heights and orbits with their machines, one spacecraft from close by, and light between satellites. */
	#orbiters: Orbiters | null = null;
	#craft: Spacecraft | null = null;
	readonly #craftPlace = newPlace();
	/** The satellite beside which the camera is, the model for it, and how far that has appeared. */
	#stationary: Stationary | null = null;
	readonly #guest = newGuest();
	readonly #asked = newGuest();
	#invited = -1;
	#appeared = 0;
	#links: Links | null = null;
	/** What the detailed drive and the strip around a stack are drawn with, for the units to share. */
	#hdd: { model: Model; side: Texture; top: Texture } | null = null;
	#unit: Model | null = null;
	#ready = new Set<Pack>();
	#spec: TierSpec;
	#disposed = false;

	constructor(
		canvas: HTMLCanvasElement,
		tier: Tier,
		readonly onChange: () => void,
		/** Words that are part of the picture. */
		readonly words: { mobile: string }
	) {
		this.#spec = TIERS[tier];
		this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
		const r = this.renderer;
		r.outputColorSpace = SRGBColorSpace;
		r.toneMapping = NeutralToneMapping;
		r.toneMappingExposure = 1;
		r.autoClear = false;
		r.info.autoReset = false;
		r.setClearColor(PAPER, 1);
		r.shadowMap.enabled = this.#spec.shadows;
		r.shadowMap.type = PCFShadowMap;
		this.#earth = new Earth(this.#far, this.#spec, onChange);
		this.#network = new Network(this.#far, this.#spec.triangles);
		this.satellites = new Satellites(this.#far);
		this.#aircraft = new FarAircraft(this.#far);
		this.#moon = new Moon(this.#far, this.#spec.maxTexture, onChange);
	}

	/** Resolves when the opening view can be shown in full. */
	async loadGlobe(): Promise<void> {
		await this.#earth.loadGlobe();
	}

	refine(): Promise<void> {
		return this.#earth.refineGlobe();
	}

	has(pack: Pack): boolean {
		return this.#ready.has(pack);
	}

	load(pack: Pack): Promise<void> {
		return this.#cache.get(pack, async () => {
			const remote = REMOTE_MODELS[pack];
			if (remote) await this.#loadRemote(remote);
			else if (pack === 'remote') await this.#loadRemoteScene();
			else if (pack === 'site') await this.#loadSite();
			else if (pack === 'units') await this.#loadUnits();
			else if (pack === 'users') await this.#loadUsers();
			else if (pack === 'maps') await this.#loadMaps();
			else if (pack === 'home') await this.#loadQuarter(['home', 'devices']);
			else if (pack === 'town') await this.#loadQuarter(['street', 'city', 'cell']);
			else if (pack === 'exchange') await this.#loadQuarter(['exchange']);
			else if (pack === 'cables') await this.#loadCables();
			else if (pack === 'sea') await this.#loadSea();
			else if (pack === 'deep') await this.#loadDeep();
			else if (pack === 'landing') await this.#loadLanding();
			else if (pack === 'nature') await this.#loadNature();
			else if (pack === 'space') await this.#loadSpace();
			else if (pack === 'orbiters') await this.#loadOrbiters();
			else if (pack === 'craft') await this.#loadCraft();
			else if (pack === 'stationary') await this.#loadStationary();
			else if (pack.startsWith('divide-')) await this.#loadDivide(pack.slice(7) as DividePart);
			else await this.#moon.load();
			this.#ready.add(pack);
			this.onChange();
		});
	}

	#ensureStudio(): void {
		this.#studio ??= new Studio(
			this.renderer,
			this.#near,
			this.#spec.shadows,
			this.#spec.triangles > 500_000 ? 2048 : 1024
		);
	}

	async #model(name: string): Promise<Model> {
		const model = await loadModel(name);
		this.#models.push(model);
		if (this.#disposed) throw new Error('stage disposed');
		return model;
	}

	async #loadSite(): Promise<void> {
		const fine = this.#spec.maxTexture >= 2048;
		const [hdd, references, side, top] = await Promise.all([
			this.#model(fine ? 'hdd-2k' : 'hdd-1k'),
			this.#model('references'),
			loadMap('stack-side', 2048, { anisotropy: 8, color: true, repeatY: true }),
			loadMap('stack-top', 512, { anisotropy: 4, color: true }),
			this.#earth.loadRegion()
		]);
		this.#owned.push(side, top);
		if (this.#disposed) throw new Error('stage disposed');
		this.#ensureStudio();
		this.#hdd = { model: hdd, side, top };
		this.#drives = new Drives(this.#near, hdd, side, top, this.#spec.triangles);
		this.#references = new References(this.#near, references);
	}

	async #loadUnits(): Promise<void> {
		const [unit] = await Promise.all([this.#model('hdd-unit'), this.load('site')]);
		const { model, side, top } = this.#hdd!;
		this.#unit = unit;
		this.#units = new Units(this.#near, model, unit, side, this.#spec, top);
	}

	/** People, and drives in blocks. */
	async #loadUsers(): Promise<void> {
		const [crowd] = await Promise.all([this.#model('crowd'), this.load('units')]);
		const { model, side } = this.#hdd!;
		this.#crowd = new Crowd(this.#near, crowd, this.#spec);
		this.#blocklets = new Blocklets(this.#near, model, this.#unit!, side, users().lit, this.#spec);
	}

	/** Finer maps of Taiwan and Taipei, and the networks above them. */
	async #loadMaps(): Promise<void> {
		this.#webmap ??= new WebMap(this.#far, this.#spec, this.onChange);
		this.#ensureStudio();
		this.#table ??= new NetworkTable(this.#near, this.#far);
		const [room] = await Promise.all([
			this.#model('interconnect'),
			this.#table.load(this.#spec.maxTexture),
			this.#webmap.load(),
			this.#earth.loadRegion()
		]);
		this.#table.furnish(room);
	}

	/** All cables as an atlas, with what is known about each. */
	async #loadCables(): Promise<void> {
		learn(await loadDetails());
		this.#network.prepare();
	}

	/** The water, and the ground from the beach to the deep place. */
	async #loadSea(): Promise<void> {
		const textures = await loadSeabed(this.renderer, this.#spec);
		if (this.#disposed) throw new Error('stage disposed');
		this.#seabed = new Seabed(this.#near, this.#way, textures, this.#sea, this.#spec);
		this.#water = new Water(this.#near, this.#way, this.#sea, this.#spec);
		this.#thread = new Thread(this.#near, this.#way);
		// Now the ground has its relief, and the cable lies a little higher or lower.
		this.#stand = this.#way.place();
	}

	/** The cable at the deep place, and one of its fibers. */
	async #loadDeep(): Promise<void> {
		const [model] = await Promise.all([
			this.#model(this.#spec.maxTexture >= 2048 ? 'subsea-2k' : 'subsea-1k'),
			this.load('sea')
		]);
		this.#ensureStudio();
		const { origin, quat, ground } = this.#stand;
		this.#subsea = new Subsea(this.#near, model, {
			place: { origin, quat },
			triangles: this.#spec.triangles,
			ground,
			dress: (material) => void submerge(material, this.#sea)
		});
		this.#fiber = new FiberLight(this.#near, model, { triangles: this.#spec.triangles });
	}

	/** The station and the land around it. Its code and its layout come with its model. */
	async #loadLanding(): Promise<void> {
		const [{ Landing }, model, land] = await Promise.all([
			import('./actors/landing'),
			this.#model('landing-1k'),
			this.#model('coast-1k')
		]);
		if (this.#disposed) throw new Error('stage disposed');
		this.#landing = new Landing(this.#near, model, this.#spec);
		this.#coast = new Coast(this.#near, this.#spec);
		this.#coast.setModel(land);
		this.#coast.leaveTrees(this.#landing.taken);
	}

	/** Sky, clouds and open sea. */
	async #loadNature(): Promise<void> {
		const maps = await loadNature(this.#spec);
		this.#owned.push(maps);
		this.#natureMaps = maps;
		if (this.#disposed) throw new Error('stage disposed');
		this.#ensureStudio();
		this.#nature = {
			sky: new Sky(this.#near, this.#air, maps),
			sea: new Sea(this.#near, this.#spec, this.#air, maps),
			clouds: new Clouds(this.#near, this.#spec, this.#air, maps)
		};
		this.#owned.push(this.#nature.sky, this.#nature.sea, this.#nature.clouds);
	}

	/** Lines, marks and signals of "Beyond the reach of cables". Its machines come one by one. */
	async #loadRemoteScene(): Promise<void> {
		this.#refineEarth();
		// Its code comes with it: nothing of it is needed for the first view.
		const [{ remoteAnchor, RemoteScene }] = await Promise.all([
			import('./actors/remote'),
			this.load('nature')
		]);
		if (this.#disposed) throw new Error('stage disposed');
		this.#remoteAnchor = remoteAnchor;
		this.#remote = new RemoteScene(this.#near, this.#spec, this.#air, this.#natureMaps!, this.onChange);
	}

	async #loadRemote(id: RemotePackage): Promise<void> {
		const fine = id === 'aircraft' && this.#spec.maxTexture >= 2048;
		const [model] = await Promise.all([
			this.#model(`${id}-${fine ? '2k' : '1k'}`),
			this.load('remote').then(() => this.#remote!.prepare(id))
		]);
		this.#remote!.add(id, model);
	}

	/** A drawing of Part 08; their code comes when the first of them is needed. */
	async #loadDivide(part: DividePart): Promise<void> {
		if (!this.#divide) {
			const { DivideScene } = await import('./actors/divide');
			if (this.#disposed) throw new Error('stage disposed');
			this.#divide ??= new DivideScene({
				far: this.#far,
				near: this.#near,
				spec: this.#spec,
				onChange: this.onChange
			});
		}
		await this.#divide.prepare(part);
	}

	/**
	 * Lets go of everything that Part 08 drew, as Start Again asks: its drawings come again
	 * when a step needs them.
	 */
	releaseDivide(): void {
		this.#divide?.dispose();
		this.#divide = null;
		for (const pack of PACKS) if (pack.startsWith('divide-')) this.#ready.delete(pack);
		this.#cache.forget('divide-');
		this.onChange();
	}

	/** The finer map of East Asia, for parts that show the Earth but do without it if need be. */
	#refineEarth(): void {
		this.#earth.loadRegion().catch(() => {});
	}

	/** All satellites on their orbits, and the night around the Earth. */
	async #loadSpace(): Promise<void> {
		this.#refineEarth();
		const [sky, people] = await Promise.all([loadSky(asset(SKY_FILE)), loadPeople(asset(PEOPLE_FILE))]);
		if (this.#disposed) throw new Error('stage disposed');
		this.#catalogue = sky;
		this.#heavens = new Heavens(this.#far, sky.epoch);
		this.#population = new Population(this.#far, this.#spec);
		this.#population.set(sky.elements);
		this.#coverage = new Coverage(this.#far, this.#spec);
		this.#people = new People(this.#far);
		this.#people.set(people);
		this.#links = new Links(this.#far, this.#spec);
	}

	/** An airliner, the space station and a navigation satellite, and the Moon behind them. */
	async #loadOrbiters(): Promise<void> {
		const fine = this.#spec.maxTexture >= 2048;
		const [machines, aircraft] = await Promise.all([
			this.#model(fine ? 'orbiters-2k' : 'orbiters-1k'),
			this.#model(fine ? 'aircraft-2k' : 'aircraft-1k'),
			this.load('space'),
			this.load('moon')
		]);
		this.#ensureStudio();
		this.#orbiters = new Orbiters(this.#far, this.#near, this.#spec, this.#heavens!.epoch);
		this.#orbiters.add('orbiters', machines);
		this.#orbiters.add('aircraft', aircraft);
	}

	async #loadCraft(): Promise<void> {
		const [model] = await Promise.all([
			this.#model(this.#spec.maxTexture >= 2048 ? 'spacecraft-2k' : 'spacecraft-1k'),
			this.load('space')
		]);
		this.#ensureStudio();
		this.#craft = new Spacecraft(this.#near, model, this.#spec);
	}

	/** A geostationary satellite. "Beyond the reach of cables" draws the same model with its own light. */
	async #loadStationary(): Promise<void> {
		const [model] = await Promise.all([this.#model('space-1k'), this.load('space')]);
		this.#ensureStudio();
		this.#stationary = new Stationary(this.#near, model, this.#spec);
	}

	/**
	 * The model in the place of the satellite beside which the camera is.
	 * @returns its width in CSS pixels, 0 if there is none
	 */
	#receive(view: View, { sky, clock }: Space, light: Daylight, dt: number): number {
		const index = sky.guest;
		const kind = this.#satellite(index, clock, this.#guest)?.model ?? null;
		const pack = kind && MODELS[kind];
		// Asked for once on every visit: if it cannot be loaded, the point stays.
		if (pack && index !== this.#invited && !this.has(pack)) void this.load(pack).catch(() => {});
		this.#invited = index;
		const here = pack !== null && this.has(pack);
		this.#appeared = here ? Math.min(1, this.#appeared + dt / APPEARS_S) : 0;
		const { place } = this.#guest;
		this.#stationary?.update(view, place, light, here && kind === 'high');
		if (!here) return 0;
		if (kind === 'low') {
			const there = { ...SPACE_STILL.craft, presence: this.#appeared * sky.presence };
			this.#craft!.update(view, there, place, light);
		}
		return MODEL_SIZE[kind!] / view.metresPerPixel(place.origin.distanceTo(view.position));
	}

	/** Parts of the neighbourhood, each in its place as soon as it is here, even if another is missing. */
	async #loadQuarter(ids: readonly PackageId[]): Promise<void> {
		await this.#earth.loadRegion();
		this.#ensureStudio();
		this.#quarter ??= new Quarter(this.#near, this.#spec, this.words.mobile);
		this.#signals ??= new SignalLines(this.#near);
		this.#waves ??= new Waves(this.#near);
		const parts = await Promise.allSettled(
			ids.map(async (id) => {
				this.#quarter!.add(id, await this.#model(id === 'city' ? id : `${id}-1k`));
				this.onChange();
			})
		);
		for (const part of parts) if (part.status === 'rejected') throw part.reason;
	}

	get units(): Units | null {
		return this.#units;
	}

	/** Compiles shaders and uploads textures ahead of the move that first shows them. */
	async warm(): Promise<void> {
		await this.renderer.compileAsync(this.#near, this.view.near);
	}

	resize(width: number, height: number, devicePixelRatio: number): void {
		const dpr = Math.min(devicePixelRatio, this.#spec.maxDpr);
		Object.assign(this.view, { width, height, dpr });
		this.renderer.setPixelRatio(dpr);
		this.renderer.setSize(width, height, false);
	}

	setTier(tier: Tier): void {
		this.#spec = TIERS[tier];
		this.renderer.shadowMap.enabled = this.#spec.shadows;
		if (this.#studio) this.#studio.key.castShadow = this.#spec.shadows;
		if (this.#quarter) this.#quarter.spec = this.#spec;
		if (this.#nature) this.#nature.sea.spec = this.#nature.clouds.spec = this.#spec;
		if (this.#remote) this.#remote.spec = this.#spec;
		if (this.#divide) this.#divide.spec = this.#spec;
	}

	#focus = new Vector3();
	readonly #siteLight = (() => {
		const s = sightline(BLOCK_BEARING);
		const dir = (d: { east: number; north: number }) =>
			new Vector3().addScaledVector(SITE.east, d.east).addScaledVector(SITE.north, d.north);
		return { right: dir(s.right), up: SITE.up, toward: dir(s.away).negate() };
	})();
	readonly #landSun = new Vector3()
		.addScaledVector(COAST_FRAME.east, COAST_SUN[0])
		.addScaledVector(COAST_FRAME.up, COAST_SUN[1])
		.addScaledVector(COAST_FRAME.north, -COAST_SUN[2])
		.normalize();
	readonly #deepLight = { right: WAY.right, up: WAY.up, toward: WAY.along.clone().negate() };

	/** The sea, the cable in it and the drives beside it. */
	/** @returns how much of the sea, or of its paper, lies over the map */
	#updateOcean({ water: wanted, landing, subsea, fiber, store }: Layers['ocean'], time: number): number {
		const { view } = this;
		// Between the sea and the map there is only paper, and how near the map is says how much of it.
		const { presence, paper } = wanted;
		const over = smoothstep(0, 0.15, presence) * coversMap(view.dist);
		const water = { ...wanted, presence: lerp(presence, over, paper) };
		setWater(this.#sea, view, water, time);
		this.#water?.update(view, water, time);
		this.#thread?.update(view, water.thread);
		const land = this.#landing ? landing.presence : 0;
		this.#coast?.update(view, land, this.#sea.uHaze.value);
		this.#landing?.update(view, landing, this.#sea.uHaze.value);
		if (this.#seabed) this.#seabed.land = land;
		// The cable is drawn by its own actor where it is seen from near.
		// From farther away the cable of the sea floor is drawn whole.
		const near = subsea.presence > 0.5 && view.dist < 60 ? 55 : 0;
		this.#seabed?.gap.set(-near, near);
		this.#seabed?.update(view, water, time);
		if (this.#subsea && this.#fiber) {
			// The fiber begins where the cable ends, and what it draws the cable leaves out.
			this.#subsea.stand(subsea);
			this.#fiber.at.origin.copy(this.#subsea.tip.origin);
			this.#fiber.at.quat.copy(this.#subsea.tip.quat);
			this.#fiber.update(view, fiber);
			this.#subsea.without = this.#fiber.taken;
			this.#subsea.update(view, subsea);
		}
		if (this.#hdd && this.#studio && store.presence > 0.002)
			this.#store ??= new Store(this.#near, this.#hdd.model, this.#stand);
		this.#store?.update(view, store);
		return water.presence;
	}

	readonly #up = new Vector3();

	render(
		pose: Pose,
		world: World,
		{ travel, web, interconnect, ocean, remote, air, space, divide }: Layers,
		dt: number,
		time: number,
		field: Field,
		opacity: number
	): void {
		const { view, renderer } = this;
		view.update(pose);
		const atHome = pose.focus.distanceTo(QUARTER.origin) < pose.focus.distanceTo(SITE.origin);
		// Seen from an orbit the whole globe is drawn, also where the camera aims at a place on it.
		const orbit = pose.focus.lengthSq() < 1 || space.cover.presence > 0 || space.night > 0;
		// The Sun first: everything that it shines on takes its light.
		// Close to a spacecraft its shaded side would be black on black.
		const { beside } = space.sky;
		this.#heavens?.update(view, beside > 0 ? { ...space, fill: lerp(space.fill, 1, beside) } : space);
		const light = this.#heavens?.light;
		renderer.setClearColor(this.#heavens?.background ?? PAPER, 1);
		this.#earth.update(view, world.graticule, dt, orbit, light);
		let stands = 0;
		if (light) {
			const place = craftPlace(space.clock, light.sun, this.#craftPlace);
			this.#craft?.update(view, space.craft, place, light);
			stands = this.#receive(view, space, light, dt);
			this.#population?.update(view, space.sky, space.clock, light, stands);
			this.#coverage?.update(view, space.cover, space.clock, light);
			this.#people?.update(view, space.people, light);
			this.#orbiters?.update(view, space.heights, space.clock, light);
			this.#links?.update(view, space.links, space.clock, light);
		}
		this.#divide?.update(view, divide, light, time, dt);
		this.#network.update(view, world.activity, time, dt, orbit, ocean.globe);
		// One mark for both parts: the aircraft that the ocean ends with is the one that is boarded.
		// Among others it has a mark like theirs, which the scene beyond the cables draws.
		const above = Math.max(remote.first, remote.marks) * aloneOf(remote);
		if (above > ocean.aircraft) this.#aircraft.update(view, above, remote.flown);
		else this.#aircraft.update(view, ocean.aircraft, ocean.flown);
		// The few of the first chapter make way for those of the catalogue.
		const few = (1 - space.sky.presence) * (1 - space.cover.presence);
		this.satellites.update(view, world.satellites * (1 - this.#network.focus) * few, time);
		this.#moon.update(view, light, standsTall(world));
		this.#drives?.update(view, world.drives, world.drivesOpacity, world);
		const whole = this.#blocklets?.update(view, field, world.split, world.lit, opacity) ?? field;
		this.#units?.update(view, opacity > 0 ? whole : null, opacity);
		this.#crowd?.update(view, world.crowd, world.offline, users().online);
		this.#references?.update(view, world.references, world.blocks > 0.001);
		this.#quarter?.update(view, travel);
		this.#signals?.update(view, travel);
		this.#waves?.update(view, travel);
		this.#webmap?.update(view, web, dt);
		this.#table?.update(view, interconnect);
		const sea = this.#updateOcean(ocean, time);
		setAir(this.#air, view, air);
		this.#nature?.sky.update(view, air, time);
		// Without the land of Part 06 the sea stays, however much land there should be.
		const below = this.#remote?.sea(view, air) ?? (air.land > 0.99 ? { ...air, land: 0.99 } : air);
		this.#nature?.sea.update(view, below, time);
		this.#nature?.clouds.update(view, air, time);
		this.#elsewhere = remote;
		this.#remote?.update(view, remote, air, time);
		const atDeep = ocean.subsea.presence > 0.002 && pose.focus.distanceTo(this.#stand.origin) < 1000;
		// Machines above the air have the Sun as their lamp, and the Earth below them.
		const aloft =
			light &&
			Math.max(space.heights.line, space.craft.presence, stands) > 0.002 &&
			pose.focus.length() > ALOFT;
		const ashore = this.#landing !== null && ocean.landing.presence > 0.002;
		const onGround = !aloft && !atHome && !atDeep && !ashore && view.dist < 2500;
		this.#studio?.update(
			view,
			this.#focus.copy(pose.focus),
			aloft
				? { right: view.right, up: this.#up.copy(pose.focus).normalize(), toward: view.back }
				: atDeep
					? this.#deepLight
					: this.#table?.shown
						? TABLE_LIGHT
						: atHome
							? QUARTER_LIGHT
							: this.#siteLight,
			atDeep
				? ocean.water.paper > 0.9
					? this.#stand
					: null
				: onGround
					? { origin: SITE.origin, quat: SITE.quat }
					: null,
			aloft ? light.sun : ashore ? this.#landSun : sunOf(air, this.#sun),
			aloft ? light.night : ashore ? 1 : this.#nature ? this.#air.uAirNatural.value : 0
		);

		// In every frame, because it also puts the light back to how it was.
		if (this.#studio) {
			const { key } = this.#studio;
			key.shadow.intensity = 1;
			this.#remote?.light(key, !aloft);
			if (this.#quarter?.group.visible) key.shadow.intensity = this.#quarter.shade;
		}

		renderer.info.reset();
		renderer.clear();
		// Under water and on its paper, nothing of the globe can be seen.
		const covered = this.#nature !== null && hidesMap(air, view.altitude);
		if (!covered && (!this.#water || sea < 0.999)) renderer.render(this.#far, view.far);
		if (this.#near.children.some((o) => o.visible && ('isMesh' in o || 'isGroup' in o))) {
			renderer.clearDepth();
			renderer.render(this.#near, view.near);
		}
	}

	/** Where a part of something is that moves or opens, as `thing:part`. False while it is not there. */
	anchor(name: string, out: Vector3): boolean {
		const cut = name.indexOf(':');
		return this.#anchors[name.slice(0, cut)]?.(name.slice(cut + 1), out) ?? false;
	}
	readonly #anchors: Record<string, (part: string, out: Vector3) => boolean> = {
		blocks: (_, out) => this.#drives !== null && !!firstBlock(out),
		people: (part, out) => !!fromFloor(...nameOf(part as 'online' | 'offline'), out),
		system: (part, out) => this.#network.anchor(part, out),
		cable: (part, out) => this.#subsea !== null && !!this.#subsea.anchor(part as AnchorId, out),
		fiber: (part, out) => this.#fiber !== null && !!this.#fiber.anchor(part as FiberAnchor, out),
		store: (_, out) => this.#store !== null && !!this.#store.anchor(out),
		remote: (part, out) =>
			this.#remote !== null && this.#remoteAnchor!(part as RemoteAnchorId, this.#elsewhere, out),
		table: (part, out) => this.#table?.anchor(part, out) ?? false,
		heights: (part, out) => this.#orbiters?.anchor(part, out) ?? false,
		links: (part, out) => this.#links?.anchor(part as LinksAnchor, out) ?? false,
		spacecraft: (part, out) => this.#craft?.anchor(part as CraftAnchor, out) ?? false
	};

	/** The satellite under the pointer, its place in the catalogue, or −1. */
	satelliteAt(x: number, y: number, reach: number): number {
		return this.#population?.pick(this.view, x, y, reach) ?? -1;
	}

	/** The catalogue of satellites, once the pack `space` is here. */
	get catalogue(): Catalogue | null {
		return this.#catalogue;
	}

	/**
	 * Where a satellite is `clock` seconds after the epoch of the catalogue, and what it is for somebody who
	 * comes close, until the next question. Null while it is not there.
	 */
	satelliteTo(index: number, clock: number, out: Vector3): Guest | null {
		const guest = this.#satellite(index, clock, this.#asked);
		if (guest) out.copy(guest.at);
		return guest;
	}

	#satellite(index: number, clock: number, out: Guest): Guest | null {
		const sky = this.#catalogue;
		if (!sky || index < 0 || index >= sky.count) return null;
		return guestAt(sky, index, clock, sunDirection(sky.epoch / 1000 + clock, this.#sunlight), out);
	}
	readonly #sunlight = new Vector3();

	/** The cable picked out on the globe, or −1. */
	select(cable: number): void {
		this.#network.selected = cable;
	}

	/** The cable under the pointer, or −1. Returns whether that is news. */
	hover(cable: number): boolean {
		const changed = this.#network.hovered !== cable;
		this.#network.hovered = cable;
		return changed;
	}

	/** Something is still fading in or out. */
	get fading(): boolean {
		return (
			this.#network.fading ||
			this.#earth.fading ||
			(this.#webmap?.fading ?? false) ||
			(this.#appeared > 0 && this.#appeared < 1)
		);
	}

	stats(): RenderStats {
		const { render, memory, programs } = this.renderer.info;
		return {
			calls: render.calls,
			triangles: render.triangles,
			geometries: memory.geometries,
			textures: memory.textures,
			programs: programs?.length ?? 0
		};
	}

	dispose(): void {
		this.#disposed = true;
		this.#earth.dispose();
		this.#divide?.dispose();
		this.#network.dispose();
		this.satellites.dispose();
		this.#moon.dispose();
		this.#aircraft.dispose();
		this.#drives?.dispose();
		this.#references?.dispose();
		this.#units?.dispose();
		this.#crowd?.dispose();
		this.#blocklets?.dispose();
		this.#quarter?.dispose();
		this.#signals?.dispose();
		this.#waves?.dispose();
		this.#webmap?.dispose();
		this.#table?.dispose();
		this.#coast?.dispose();
		this.#water?.dispose();
		this.#thread?.dispose();
		this.#seabed?.dispose();
		this.#landing?.dispose();
		this.#subsea?.dispose();
		this.#fiber?.dispose();
		this.#store?.dispose();
		this.#remote?.dispose();
		this.#heavens?.dispose();
		this.#population?.dispose();
		this.#coverage?.dispose();
		this.#people?.dispose();
		this.#orbiters?.dispose();
		this.#links?.dispose();
		this.#craft?.dispose();
		this.#stationary?.dispose();
		this.#studio?.dispose();
		for (const model of this.#models) disposeModel(model);
		for (const o of this.#owned) o.dispose();
		this.renderer.dispose();
	}
}
