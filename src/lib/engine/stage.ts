import {
	NeutralToneMapping,
	PCFShadowMap,
	Scene,
	SRGBColorSpace,
	type Texture,
	Vector3,
	WebGLRenderer
} from 'three';
import { hidesMap, sunOf } from '../remote/surroundings';
import { BLOCK_BEARING, RULER, SITE, sightline } from '../world/layout';
import type { Pose } from '../world/pose';
import type { World } from '../world/state';
import { Blocklets } from './actors/blocklets';
import { Chain } from './actors/chain';
import { Clouds } from './actors/clouds';
import { Coast } from './actors/coast';
import { Crowd } from './actors/crowd';
import { Drives } from './actors/drives';
import { Earth } from './actors/earth';
import { FarAircraft } from './actors/far-aircraft';
import { type FiberAnchor, FiberLight } from './actors/fiber';
import { Moon } from './actors/moon';
import { Network } from './actors/network';
import { type PackageId, Quarter, QUARTER_LIGHT } from './actors/quarter';
import { References } from './actors/references';
import { Satellites } from './actors/satellites';
import { Sea } from './actors/sea';
import { loadSeabed, Seabed } from './actors/seabed';
import { SignalLines } from './actors/signal';
import { Sky } from './actors/sky';
import { Store } from './actors/store';
import { type AnchorId, Subsea } from './actors/subsea';
import { Units } from './actors/units';
import { Water } from './actors/water';
import { Waves } from './actors/waves';
import { WebMap } from './actors/webmap';
import type { Field } from '../stats/field';
import { users } from '../tour/users';
import { QUARTER } from '../travel/place';
import type { Layers } from '../world/layers';
import { theWay, WAY } from '../ocean/way';
import { learn } from '../ocean/world';
import { AssetCache } from './assets';
import { loadDetails } from './details';
import { disposeModel, loadModel, type Model } from './models';
import { color } from './palette';
import { TIERS, type Tier, type TierSpec } from './quality';
import { loadNature } from './shaders/cover';
import { airUniforms, setAir } from './shaders/haze';
import { setWater, submerge, waterUniforms } from './shaders/water';
import { Studio } from './studio';
import { loadMap } from './textures';
import { View } from './view';

/** Groups of assets that are fetched together, when they are first needed. */
export const PACKS = [
	'site',
	'chain',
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
	'nature',
	'space'
] as const;
export type Pack = (typeof PACKS)[number];

export interface RenderStats {
	calls: number;
	triangles: number;
	geometries: number;
	textures: number;
	programs: number;
}

const PAPER = color('paper');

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
	#chain: Chain | null = null;
	#units: Units | null = null;
	#crowd: Crowd | null = null;
	#blocklets: Blocklets | null = null;
	#quarter: Quarter | null = null;
	#signals: SignalLines | null = null;
	#waves: Waves | null = null;
	#webmap: WebMap | null = null;
	#coast: Coast | null = null;
	/** Where the sea and the cable lie, and what everything under water is told about the water. */
	readonly #way = theWay();
	#stand = this.#way.place();
	readonly #sea = waterUniforms();
	#water: Water | null = null;
	#seabed: Seabed | null = null;
	#subsea: Subsea | null = null;
	#fiber: FiberLight | null = null;
	#store: Store | null = null;
	/** Air of the open sky, and what it is made of. Materials of Part 06 take it with `wearAir`. */
	readonly #air = airUniforms();
	readonly #sun = new Vector3();
	#nature: { sky: Sky; sea: Sea; clouds: Clouds } | null = null;
	/** The Earth in dark space, and every satellite of the catalogue. */
	#heavens: Heavens | null = null;
	#population: Population | null = null;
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
			if (pack === 'site') await this.#loadSite();
			else if (pack === 'chain') await this.#loadChain();
			else if (pack === 'units') await this.#loadUnits();
			else if (pack === 'users') await this.#loadUsers();
			else if (pack === 'maps') await this.#loadMaps();
			else if (pack === 'home') await this.#loadQuarter(['home', 'devices']);
			else if (pack === 'town') await this.#loadQuarter(['street', 'city', 'cell']);
			else if (pack === 'exchange') await this.#loadQuarter(['exchange']);
			else if (pack === 'cables') await this.#loadCables();
			else if (pack === 'sea') await this.#loadSea();
			else if (pack === 'deep') await this.#loadDeep();
			else if (pack === 'nature') await this.#loadNature();
			else if (pack === 'space') await this.#loadSpace();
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

	async #loadChain(): Promise<void> {
		const usb = await this.#model('usb');
		this.#ensureStudio();
		this.#chain = new Chain(this.#near, usb, this.#spec.triangles);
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

	/** Finer maps of Taiwan and Taipei, the networks above them, and the beach where they end. */
	async #loadMaps(): Promise<void> {
		this.#webmap ??= new WebMap(this.#far, this.#spec, this.onChange);
		const [coast] = await Promise.all([
			this.#model('coast-1k'),
			this.#webmap.load(),
			this.#earth.loadRegion()
		]);
		this.#coast ??= new Coast(this.#near, this.#spec);
		this.#coast.setModel(coast);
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

	/** Sky, clouds and open sea. */
	async #loadNature(): Promise<void> {
		const maps = await loadNature(this.#spec);
		this.#owned.push(maps);
		if (this.#disposed) throw new Error('stage disposed');
		this.#ensureStudio();
		this.#nature = {
			sky: new Sky(this.#near, this.#air, maps),
			sea: new Sea(this.#near, this.#spec, this.#air, maps),
			clouds: new Clouds(this.#near, this.#spec, this.#air, maps)
		};
		this.#owned.push(this.#nature.sky, this.#nature.sea, this.#nature.clouds);
	}

	/** All satellites on their orbits, and the night around the Earth. */
	async #loadSpace(): Promise<void> {
		const sky = await loadSky(asset(SKY_FILE));
		if (this.#disposed) throw new Error('stage disposed');
		this.#heavens = new Heavens(this.#far, sky.epoch);
		this.#population = new Population(this.#far, this.#spec);
		this.#population.set(sky.elements);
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
	}

	#focus = new Vector3();
	readonly #siteLight = (() => {
		const s = sightline(BLOCK_BEARING);
		const dir = (d: { east: number; north: number }) =>
			new Vector3().addScaledVector(SITE.east, d.east).addScaledVector(SITE.north, d.north);
		return { right: dir(s.right), up: SITE.up, toward: dir(s.away).negate() };
	})();
	readonly #deepLight = { right: WAY.right, up: WAY.up, toward: WAY.along.clone().negate() };

	/** The sea, the cable in it and the drives beside it. */
	#updateOcean({ water, subsea, fiber, store }: Layers['ocean'], time: number): void {
		const { view } = this;
		setWater(this.#sea, view, water, time);
		this.#water?.update(view, water, time);
		// The cable is drawn by its own actor where it is seen from near.
		this.#seabed?.gap.set(subsea.presence > 0.5 ? -55 : 0, subsea.presence > 0.5 ? 55 : 0);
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
	}

	readonly #chainLight = { right: RULER.along, up: RULER.back, toward: RULER.up.clone().negate() };

	render(
		pose: Pose,
		world: World,
		{ travel, web, ocean, air, space }: Layers,
		dt: number,
		time: number,
		field: Field,
		opacity: number
	): void {
		const { view, renderer } = this;
		view.update(pose);
		const atChain = pose.focus.distanceTo(RULER.origin) < pose.focus.distanceTo(SITE.origin);
		const atHome = pose.focus.distanceTo(QUARTER.origin) < pose.focus.distanceTo(SITE.origin);
		const orbit = pose.focus.lengthSq() < 1;
		// The Sun first: everything that it shines on takes its light.
		this.#heavens?.update(view, space);
		const light = this.#heavens?.light;
		renderer.setClearColor(this.#heavens?.background ?? PAPER, 1);
		this.#earth.update(view, world.graticule, dt, orbit, light);
		if (light) this.#population?.update(view, space.sky, space.clock, light);
		this.#network.update(view, world.activity, time, dt, orbit, ocean.globe);
		this.#aircraft.update(view, ocean.aircraft, ocean.flown);
		this.satellites.update(view, world.satellites * (1 - this.#network.focus), time);
		this.#moon.update(view, light);
		this.#drives?.update(view, world.drives, world.drivesOpacity, world);
		const whole = this.#blocklets?.update(view, field, world.split, world.lit, opacity) ?? field;
		this.#units?.update(view, opacity > 0 ? whole : null, opacity);
		this.#crowd?.update(view, world.crowd, world.offline, users().online);
		this.#references?.update(view, world.references, world.blocks > 0.001);
		this.#chain?.update(view, world.sticks, world.cap, world.chains, world.sticksOpacity);
		this.#quarter?.update(view, travel);
		this.#signals?.update(view, travel);
		this.#waves?.update(view, travel);
		this.#webmap?.update(view, web, dt);
		this.#coast?.update(view, web);
		this.#updateOcean(ocean, time);
		setAir(this.#air, view, air);
		this.#nature?.sky.update(view, air, time);
		this.#nature?.sea.update(view, air, time);
		this.#nature?.clouds.update(view, air, time);
		const atDeep = ocean.subsea.presence > 0.002 && pose.focus.distanceTo(this.#stand.origin) < 1000;
		const onGround = !atChain && !atHome && !atDeep && view.dist < 2500;
		this.#studio?.update(
			view,
			this.#focus.copy(pose.focus),
			atDeep ? this.#deepLight : atChain ? this.#chainLight : atHome ? QUARTER_LIGHT : this.#siteLight,
			atDeep
				? ocean.water.paper > 0.9
					? this.#stand
					: null
				: onGround
					? { origin: SITE.origin, quat: SITE.quat }
					: null,
			sunOf(air, this.#sun),
			this.#nature ? this.#air.uAirNatural.value : 0
		);

		renderer.info.reset();
		renderer.clear();
		// Under water and on its paper, nothing of the globe can be seen.
		const covered = this.#nature !== null && hidesMap(air, view.altitude);
		if (!covered && (!this.#water || ocean.water.presence < 0.999)) renderer.render(this.#far, view.far);
		if (this.#near.children.some((o) => o.visible && ('isMesh' in o || 'isGroup' in o))) {
			renderer.clearDepth();
			renderer.render(this.#near, view.near);
		}
	}

	/** Where a part of something is that moves or opens, as `thing:part`. False while it is not there. */
	anchor(name: string, out: Vector3): boolean {
		const [thing = '', part = ''] = name.split(':');
		return this.#anchors[thing]?.(part, out) ?? false;
	}
	readonly #anchors: Record<string, (part: string, out: Vector3) => boolean> = {
		cable: (part, out) => this.#subsea !== null && !!this.#subsea.anchor(part as AnchorId, out),
		fiber: (part, out) => this.#fiber !== null && !!this.#fiber.anchor(part as FiberAnchor, out),
		store: (_, out) => this.#store !== null && !!this.#store.anchor(out)
	};

	/** The satellite under the pointer, its place in the catalogue, or −1. */
	satelliteAt(x: number, y: number, reach: number): number {
		return this.#population?.pick(this.view, x, y, reach) ?? -1;
	}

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
		return this.#network.fading || this.#earth.fading || (this.#webmap?.fading ?? false);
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
		this.#network.dispose();
		this.satellites.dispose();
		this.#moon.dispose();
		this.#aircraft.dispose();
		this.#drives?.dispose();
		this.#references?.dispose();
		this.#chain?.dispose();
		this.#units?.dispose();
		this.#crowd?.dispose();
		this.#blocklets?.dispose();
		this.#quarter?.dispose();
		this.#signals?.dispose();
		this.#waves?.dispose();
		this.#webmap?.dispose();
		this.#coast?.dispose();
		this.#water?.dispose();
		this.#seabed?.dispose();
		this.#subsea?.dispose();
		this.#fiber?.dispose();
		this.#store?.dispose();
		this.#heavens?.dispose();
		this.#population?.dispose();
		this.#studio?.dispose();
		for (const model of this.#models) disposeModel(model);
		for (const o of this.#owned) o.dispose();
		this.renderer.dispose();
	}
}
