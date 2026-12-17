<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { asset } from '$app/paths';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import type { Component, ComponentProps } from 'svelte';
	import type { Experience, Status } from '../engine/experience';
	import type CablesView from './Cables.svelte';
	import type { Pick } from '../engine/picking';
	import { BYTES_PER_SECOND, EARTH_RADIUS, HDD, HDD_COUNT, MOON_DISTANCE } from '../physics/facts';
	import { Journey, type Reading, sessionKeeper } from '../physics/journey';
	import { SessionClock } from '../physics/session';
	import type { CueKey } from '../i18n/types';
	import { ENDING_TIMES, measureJourney } from '../tour/divide-ending';
	import { journeyCue } from './journey-text';
	import { TOPICS } from '../tour/explore';
	import { canPick, isUsers } from '../tour/looks';
	import type { Details } from '../space/catalog';
	import { SEQUENCE } from '../tour/sequence';
	import Captions from './Captions.svelte';
	import { LiveFeed, useTranslator } from './context';
	import Counter from './Counter.svelte';
	import Depth from './Depth.svelte';
	import EarthLayers from './EarthLayers.svelte';
	import { HOME } from '../earth/home';
	import { COUNTRY_LAYERS } from '../earth/atlas';
	import Countries from './Countries.svelte';
	import Fallback from './Fallback.svelte';
	import Figures from './Figures.svelte';
	import Icon from './Icon.svelte';
	import Satellites from './Satellites.svelte';
	import InfoPanel from './InfoPanel.svelte';
	import Language from './Language.svelte';
	import Marks from './Marks.svelte';
	import Menu from './Menu.svelte';
	import Notes from './Notes.svelte';
	import { attachPointer } from './pointer';
	import { prefs } from './prefs.svelte';
	import Readout from './Readout.svelte';
	import ScaleBar from './ScaleBar.svelte';
	import { readingTime } from './sentences';
	import Tables from './Tables.svelte';
	import Views from './Views.svelte';
	import NetworkFinder from './NetworkFinder.svelte';
	import Tags from './Tags.svelte';
	import TourBar from './TourBar.svelte';
	import Welcome from './Welcome.svelte';

	const t = useTranslator();
	const feed = new LiveFeed();
	let canvas: HTMLCanvasElement | undefined = $state();
	let tour = $state.raw<Experience | null>(null);
	/** Comes with the engine, which knows the cables. */
	let Cables = $state.raw<Component<ComponentProps<typeof CablesView>, object, 'browsing'> | null>(null);
	let status = $state.raw<Status | null>(null);
	let supported = $state(true);
	let mounted = $state(false);
	let clock = $state.raw<SessionClock | null>(null);
	let systemReduced = $state(false);
	let veiled = $state(false);
	let tip = $state.raw<{ title: string; detail: string; x: number; y: number } | null>(null);
	const reduced = $derived(prefs.motion === 'system' ? systemReduced : prefs.motion === 'reduced');

	// ── Notes panel, addressed by the hash so that every section can be linked to ──
	const anchors: ReadonlySet<string> = new Set([
		'display',
		...t.info.flatMap((s) => [
			s.id,
			...s.blocks.flatMap((b) =>
				'h' in b && b.id ? [b.id] : 'sources' in b ? b.sources.map((id) => `source-${id}`) : []
			)
		])
	]);
	const anchor = $derived(mounted ? decodeURIComponent(page.url.hash.slice(1)) : '');
	const panel = $derived(anchors.has(anchor));
	const topic = $derived.by(() => {
		if (!status) return undefined;
		if (status.mode === 'tour') return SEQUENCE[status.index]?.topic;
		if (status.look && isUsers(status.look)) return 'users';
		if (status.topic) return TOPICS[status.topic].info;
		const bySubject = {
			earth: 'traffic',
			drive: 'stack',
			craft: 'remote-aloft',
			system: 'moon',
			blocks: 'second',
			plates: 'online',
			quarter: 'travel',
			cable: 'ocean',
			place: 'remote-aloft'
		} as const;
		return bySubject[status.subject];
	});
	const closePanel = () => void goto(page.url.pathname + page.url.search, { reset: false });
	let opener: HTMLAnchorElement | undefined = $state();
	let wasOpen = false;
	$effect(() => {
		if (tour) tour.covered = panel;
		if (wasOpen && !panel) opener?.focus({ preventScroll: true });
		wasOpen = panel;
	});

	// ── The visitor's journey, which the end of the tour counts (physics/journey.ts) ──
	let journey: Journey | null = null;
	/** How long, and since when, as the counter at the end shows it. */
	function readingNow(): Reading {
		const reading = journey?.reading() ?? { seconds: 0, since: 'arrival' };
		const live = feed.last;
		// Once the stack has grown, the words say what it shows, and stand still with it.
		if (
			status?.mode === 'tour' &&
			SEQUENCE[status.index]?.id === 'ending-since' &&
			live &&
			live.time >= ENDING_TIMES.grown
		)
			return { ...reading, seconds: (10 ** live.drives * 1e12) / BYTES_PER_SECOND };
		return reading;
	}
	const liveCue = (key: CueKey) => journeyCue(t, key, readingNow());
	/** Start Again: the first picture of the tour, and a journey that begins anew. */
	function again() {
		journey?.restart();
		tour?.startAgain();
	}
	$effect(() => {
		// The journey begins with the first part of the tour, and goes on through all the others.
		if (status?.mode === 'tour' && SEQUENCE[status.index]?.chapter === 'scale') journey?.begin();
	});
	/** The welcome of a first visit chose the tour, which begins as Take a Tour does, once it can. */
	let touring = $state(false);
	$effect(() => {
		if (!touring || !tour || !status?.ready) return;
		touring = false;
		tour.start();
	});

	onMount(() => {
		clock = new SessionClock();
		journey = new Journey({ keeper: sessionKeeper(), visible: document.visibilityState === 'visible' });
		const seen = () => journey?.setVisible(document.visibilityState === 'visible');
		const gone = () => journey?.setVisible(false);
		document.addEventListener('visibilitychange', seen);
		window.addEventListener('pagehide', gone);
		window.addEventListener('pageshow', seen);
		measureJourney(() => journey?.reading().seconds ?? 0);
		prefs.load();
		mounted = true;
		const query = matchMedia('(prefers-reduced-motion: reduce)');
		systemReduced = query.matches;
		const follow = () => (systemReduced = query.matches);
		query.addEventListener('change', follow);

		let stopped = false;
		const probe = document.createElement('canvas').getContext('webgl2');
		probe?.getExtension('WEBGL_lose_context')?.loseContext();
		if (!probe) supported = false;
		else
			void Promise.all([import('../engine/experience'), import('./Cables.svelte')])
				.then(([{ Experience, CABLES }, view]) => {
					if (stopped || !canvas) return;
					Cables = view.default;
					const params = new URLSearchParams(location.search);
					const it = new Experience({
						canvas,
						reduced,
						mobile: matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900,
						quality: prefs.quality,
						words: {
							get mobile() {
								return t.ui('travel.screen');
							}
						},
						onStatus: (s) => (status = s),
						onLive: (live) => feed.emit(live),
						onCut: (proceed) => {
							veiled = true;
							setTimeout(() => {
								proceed();
								veiled = false;
							}, 220);
						}
					});
					tour = it;
					status = it.state;
					// Without motion, a picture that plays on by itself stays until its sentences are read.
					it.director.machine.reading = (index, stop) => readingTime(t, SEQUENCE[index]!, stop);
					if (params.has('inspect')) Object.assign(window, { hwc: it, hwcCables: CABLES });
					const step = SEQUENCE.findIndex((s) => s.id === params.get('step'));
					if (step >= 0) it.goTo(step);
					const cable = params.get('cable');
					if (cable) it.select(CABLES.findIndex((c) => c.id === cable));
				})
				.catch((error: unknown) => {
					console.error(error);
					supported = false;
				});
		return () => {
			stopped = true;
			query.removeEventListener('change', follow);
			document.removeEventListener('visibilitychange', seen);
			window.removeEventListener('pagehide', gone);
			window.removeEventListener('pageshow', seen);
			journey?.save();
			measureJourney(() => 0);
			tour?.dispose();
		};
	});

	$effect(() => {
		if (!canvas) return;
		const detach = attachPointer(canvas, () => tour, tap);
		const observer = new ResizeObserver(([entry]) => {
			const { width, height } = entry!.contentRect;
			tour?.resize(width, height);
		});
		observer.observe(canvas);
		return () => {
			detach();
			observer.disconnect();
		};
	});

	$effect(() => {
		if (!tour) return;
		tour.setReduced(reduced);
	});
	$effect(() => {
		if (!tour) return;
		if (tour.state.quality !== prefs.quality) tour.setQuality(prefs.quality);
	});
	$effect(() => {
		// Reading both makes this run whenever either changes.
		void prefs.quality;
		void prefs.motion;
		if (mounted) prefs.save();
	});

	function keys(e: KeyboardEvent) {
		if (!tour || !status || panel || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
		const onControl = (e.target as Element).closest?.('button, a, input, [tabindex="0"]:not(canvas)');
		if (status.mode !== 'tour') {
			// What was picked out is let go from wherever the focus is.
			if (e.key === 'Escape' && status.cable >= 0) tour.deselect();
			else if (e.key === 'Escape' && status.satellite >= 0) tour.pickOut(-1, false);
			return;
		}
		if (e.key === 'ArrowRight') tour.next();
		else if (e.key === 'ArrowLeft') tour.previous();
		else if (e.key === ' ' && !onControl) tour.next();
		else if (e.key === 'Escape') tour.exit();
		else return;
		e.preventDefault();
	}

	function hover(e: PointerEvent) {
		// A finger covers what it touches; a tap opens cables directly.
		if (!tour || e.buttons) return (tip = null);
		if (atTables) return void (group = tour.groupAt(e.clientX, e.clientY)?.id ?? null);
		if (explored === 'networks') {
			// In the map of networks: the AS name and number of the network under the pointer.
			const near = networks?.tipAt(e.clientX, e.clientY, e.pointerType !== 'mouse');
			tip = near ? { ...near, x: e.clientX, y: e.clientY } : null;
			return void tour.hover(-1);
		}
		if (explored || status?.catalog) {
			doorway = tour.doorAt(e.clientX, e.clientY, 44);
			const index = doorway ? -1 : tour.satelliteAt(e.clientX, e.clientY, 11);
			const name = index >= 0 && index !== status?.satellite && facts?.facts(index).name;
			tip = name ? { title: name, detail: '', x: e.clientX, y: e.clientY } : null;
			// At the Earth home the cables lie below the satellites.
			if (explored || index >= 0) return void tour.hover(-1);
		}
		const pick = tour.pickAt(e.clientX, e.clientY, e.pointerType === 'mouse' ? 11 : 24);
		tour.hover(pick?.kind === 'cable' ? pick.index : -1);
		// At the Earth home, the country under the pointer, while the countries are colored.
		const land = !pick && countries?.tipAt(e.clientX, e.clientY);
		tip =
			pick && !(pick.kind === 'cable' && pick.index === status?.cable)
				? { ...tipOf(pick), x: e.clientX, y: e.clientY }
				: land
					? { ...land, x: e.clientX, y: e.clientY }
					: null;
	}
	/** Where a mouse rests on the picture. The globe turns under it, and with it what the pointer is on. */
	let resting: PointerEvent | null = null;
	let looked = 0;
	$effect(() =>
		feed.read(() => {
			const now = performance.now();
			if (!resting || now - looked < 120) return;
			looked = now;
			hover(resting);
		})
	);
	function rest(e: PointerEvent) {
		resting = e.pointerType === 'mouse' && !e.buttons ? e : null;
		hover(e);
	}
	function leave() {
		resting = null;
		tip = group = doorway = null;
		tour?.hover(-1);
	}
	/** A click on a cable opens it; a click beside it goes back to all of them. */
	function tap(e: PointerEvent) {
		if (!tour || !status) return;
		if (explored === 'networks') {
			tip = null;
			return networks?.tapAt(e.clientX, e.clientY, e.pointerType !== 'mouse');
		}
		if (explored || status.catalog) {
			const door = tour.doorAt(e.clientX, e.clientY, 44);
			doorway = null;
			if (door) return tour.open(door, true);
			const index = status.catalog
				? tour.satelliteAt(e.clientX, e.clientY, e.pointerType === 'mouse' ? 11 : 24)
				: -1;
			tip = null;
			if (index >= 0) {
				searching = browsing = false;
				if (status.cable >= 0) tour.deselect();
				return tour.pickOut(index);
			}
			if (status.satellite >= 0) return tour.pickOut(-1, false);
			// At the Earth home a click beside the satellites may be meant for a cable.
			if (explored) return;
		}
		if (atTables && status.look) {
			// A click on a group brings it forward; another one, or one beside it, lets it go.
			const id = tour.groupAt(e.clientX, e.clientY)?.id;
			const { look } = status;
			if (!canPick(look)) return;
			const same = !id || look.focus?.[0] === id;
			if (id || look.focus?.length) tour.look({ ...look, focus: same ? [] : [id] });
			return;
		}
		const pick = tour.pickAt(e.clientX, e.clientY, e.pointerType === 'mouse' ? 11 : 24);
		if (pick?.kind === 'cable') {
			tip = null;
			browsing = false;
			tour.select(pick.index);
		} else if (!pick && status.cable >= 0) tour.deselect();
		else if (!pick && countries?.tapAt(e.clientX, e.clientY, e.pointerType !== 'mouse')) tip = null;
	}
	/** The group of drives under the pointer. */
	let group = $state<string | null>(null);
	let browsing = $state(false);
	/** Looking for a satellite; what is known about all of them comes with the first view that shows them. */
	let searching = $state(false);
	/** The map of networks: its column, the search in it, and what it can say about the pointer. */
	let networks: NetworkFinder | undefined = $state();
	let networkColumn = $state(false);
	let networkSearching = $state(false);
	let facts = $state.raw<Details | null>(null);
	const exploring = $derived(status?.mode === 'explore');
	/** The topic whose views are being explored. */
	const chapter = $derived(exploring || !status ? null : SEQUENCE[status.index]?.chapter);
	/** The sky, the sea or a room may fill the window right behind the words. */
	const filled = $derived(chapter === 'remote' || chapter === 'ocean');
	const explored = $derived(exploring ? (status?.topic ?? null) : null);
	let doorway = $state<string | null>(null);
	const onGlobe = $derived(exploring && status?.subject === 'earth' && !explored);
	/** The Earth home, where layers can be switched on and off. */
	const home = $derived(exploring && status?.view === HOME);
	/** The column of one satellite, or of the search for one, stands in the place of the list of views. */
	const satelliteOpen = $derived(searching || (facts !== null && (status?.satellite ?? -1) >= 0));
	/** The countries of the Internet Atlas: their column, and their list. */
	let countries: Countries | undefined = $state();
	let countryColumn = $state(false);
	let countryBrowsing = $state(false);
	const countryOpen = $derived(
		countryColumn && home && !browsing && !satelliteOpen && (status?.cable ?? -1) < 0
	);
	/** Its switches step aside for a column. */
	const layered = $derived(
		home && !!status?.ready && !browsing && !satelliteOpen && !countryOpen && (status?.cable ?? -1) < 0
	);
	/** Opens the list of what a layer of the Earth home shows. */
	function find(layer: string) {
		if (layer === 'cables') browsing = true;
		else if (layer === 'satellites') searching = true;
		else if (COUNTRY_LAYERS.some(({ id }) => id === layer)) countryBrowsing = true;
	}
	const atTables = $derived(exploring && status?.subject === 'plates');
	/** One sentence on what is seen at a place that has no list of its own. */
	const about = $derived.by(() => {
		if (!exploring || !status?.ready || explored) return '';
		switch (status.subject) {
			case 'earth':
				// The Earth home says what each of its layers shows.
				return home ? '' : t.ui('explore.earth.about');
			case 'system':
				return t.ui('explore.system.about', {
					distance: t.format.unit(Math.round(MOON_DISTANCE / 1e3), 'kilometer'),
					earths: t.format.number(Math.round(MOON_DISTANCE / (2 * EARTH_RADIUS)))
				});
			case 'drive':
				return t.ui('explore.drive.about', {
					capacity: t.format.unit(Number(HDD.capacity) / 1e12, 'terabyte', 'long'),
					count: t.format.large(HDD_COUNT, 2)
				});
			default:
				return '';
		}
	});
	let list: HTMLButtonElement | undefined = $state();
	/** At the Earth home: the button that opens the list of satellites. */
	let seek: HTMLButtonElement | undefined = $state();
	let skyOpen = false;
	$effect(() => {
		// The same for a satellite, or the search for one, at the Earth home.
		const now = satelliteOpen;
		if (skyOpen && !now && home)
			void tick().then(
				() => document.activeElement === document.body && seek?.focus({ preventScroll: true })
			);
		skyOpen = now;
	});
	let countryShown = false;
	$effect(() => {
		// The same for a country: the keyboard goes on at the button that finds one.
		const now = countryOpen;
		if (countryShown && !now && home)
			void tick().then(
				() =>
					document.activeElement === document.body &&
					document
						.querySelector<HTMLElement>('[data-testid="find-countries"]')
						?.focus({ preventScroll: true })
			);
		countryShown = now;
	});
	let cableOpen = false;
	$effect(() => {
		// The column that had the focus is gone; the keyboard goes on where the cables are listed.
		const now = (status?.cable ?? -1) >= 0;
		// The list may come back only now, with the switches of the Earth home.
		if (cableOpen && !now)
			void tick().then(
				() => document.activeElement === document.body && list?.focus({ preventScroll: true })
			);
		cableOpen = now;
	});
	$effect(() => {
		if (!onGlobe) browsing = false;
		if (!status?.catalog) searching = false;
		if (explored !== 'networks') networkSearching = networkColumn = false;
	});
	$effect(() => {
		if (!status?.catalog || status.waiting || facts) return;
		tour?.satellites().then(
			(all) => (facts = all),
			() => {}
		);
	});
	const tipOf = (pick: Pick) => {
		if (pick.kind === 'hub') return { title: pick.city, detail: t.ui('pick.hub') };
		if (pick.kind === 'satellite')
			return { title: t.ui('pick.satellite'), detail: t.ui(`pick.${pick.shell}`) };
		return {
			title: pick.name,
			detail: pick.year ? t.ui('pick.cable', { year: t.format.year(pick.year) }) : t.ui('pick.undated')
		};
	};

	let slow = $state(false);
	$effect(() => {
		if (!status?.waiting) {
			slow = false;
			return;
		}
		const timer = setTimeout(() => (slow = true), 500);
		return () => clearTimeout(timer);
	});
	let windowWidth = $state(1200);
	let windowHeight = $state(800);
	let tipWidth = $state(220);
	/** The closing buttons take the place of the scale bar. */
	let closing = $state(false);
	const portrait = $derived(windowWidth / windowHeight < 0.95);
</script>

<svelte:window onkeydown={keys} bind:innerWidth={windowWidth} bind:innerHeight={windowHeight} />

{#if supported}
	<main
		class="scene"
		class:ready={status?.ready}
		class:deep={status?.deep}
		class:night={status?.night}
		class:dusk={status?.dusk}
		class:filled
	>
		<img
			class="poster"
			class:gone={status?.ready && !status.lost}
			src={asset('assets/earth.webp' as Parameters<typeof asset>[0])}
			alt=""
			width="1200"
			height="1200"
			fetchpriority="high"
		/>
		<!-- svelte-ignore a11y_no_interactive_element_to_noninteractive_role -->
		<canvas
			bind:this={canvas}
			class:shown={status?.ready && !status.lost}
			class:veiled
			class:pointing={tip !== null || (atTables && group !== null) || doorway !== null}
			tabindex="0"
			role="application"
			aria-label={t.ui('canvas.label')}
			onpointermove={rest}
			onpointerdown={rest}
			onpointerleave={leave}
			onwheel={() => (resting = tip = null)}
		></canvas>

		{#if explored || ['plates', 'drive', 'quarter'].includes(status?.subject ?? '')}
			<div
				class="rim"
				class:beneath={!exploring && status?.subject !== 'quarter'}
				class:table={atTables}
				class:views={explored !== null}
				style:--panel={status?.catalog ? '42dvh' : undefined}
			></div>
		{/if}
		{#if status?.subject === 'cable' && !exploring}
			<div class="rim beside" class:off={status.deep}></div>
		{/if}
		{#if filled}
			<div class="rim soft" class:off={status?.deep}></div>
			<div class="rim under" class:off={!status?.deep}></div>
		{/if}
		<!-- Another language is put in place by making what shows text anew; the picture stays. -->
		{#key t.locale}
			{#if status?.ready && status.cable < 0}
				<Notes {feed} />
			{/if}
			{#if status?.subject === 'plates'}
				<Tags
					{feed}
					cues={status.cues}
					lit={atTables ? group : null}
					look={atTables ? status.look : null}
					users={atTables ? undefined : SEQUENCE[status.index]?.chapter === 'users'}
					hidden={exploring ? ['largest'] : ['largest', 'streaming']}
				/>
			{/if}

			<!-- Names wait for the things they belong to. -->
			{#if status && !status.waiting}
				{#if status.mode === 'tour' && SEQUENCE[status.index]?.marks}
					<Marks {feed} cues={status.cues} />
				{:else if explored && tour}
					<Marks {feed} cues="" lit={doorway} enter={(id) => tour?.open(id, true)} />
				{/if}
			{/if}
		{/key}

		<header class:aside={browsing || satelliteOpen || countryOpen || networkColumn || (status?.cable ?? -1) >= 0}>
			<div class="masthead" class:touring={status?.mode === 'tour'}>
				<h1>{t.ui('site.title')}</h1>
				<Language />
			</div>
			{#if !status || (exploring && status.index < 0)}
				<button class="start" onclick={() => tour?.start()} disabled={!status?.ready} data-testid="start">
					{t.ui('tour.start')}<Icon name="next" />
				</button>
			{/if}
			{#if onGlobe && !home && status?.ready && !browsing}
				<button class="start quiet" bind:this={list} onclick={() => (browsing = true)} data-testid="cables">
					{t.ui('cable.all')}
				</button>
			{/if}
			{#if about && !browsing && (status?.cable ?? -1) < 0}<p class="about">{about}</p>{/if}
			{#if layered && status && tour}<EarthLayers {status} {tour} {feed} part="meanings" />{/if}
		</header>

		{#key t.locale}
			{#if status && tour && clock}
				<Captions {status} live={liveCue} />
				<Readout {status} {feed} />
				{#if !explored}
					<Figures {feed} cues={status.cues} />
				{/if}
				<Depth {feed} width={windowWidth} height={windowHeight} />
				<div
					class="counter"
					class:beneath={!exploring && ['second', 'sample'].includes(SEQUENCE[status.index]?.id ?? '')}
				>
					<Counter {clock} visible={status.counter} quiet={reduced} />
				</div>
				<!-- The menu of Explore stands beside the way back into the tour. -->
				{#snippet menu()}
					{#if status && tour}<Menu {status} {tour} {reduced} />{/if}
				{/snippet}
				<TourBar
					{status}
					{tour}
					{again}
					bind:tight={closing}
					corner={exploring &&
					status.ready &&
					status.cable < 0 &&
					!(portrait && (browsing || satelliteOpen || countryOpen || networkColumn))
						? menu
						: undefined}
				/>
				{#if Cables && onGlobe && status.ready}
					<Cables {status} {tour} {feed} bind:browsing />
				{/if}
				{#if atTables && status.look}
					<Tables {status} {tour} look={status.look} {reduced} />
				{/if}
				{#if explored}
					{#if !satelliteOpen && !networkColumn}
						<Views
							{status}
							{tour}
							{feed}
							{reduced}
							topic={explored}
							find={() => (explored === 'networks' ? (networkSearching = true) : (searching = true))}
						/>
					{/if}
					{#if explored === 'networks'}
						<NetworkFinder
							{status}
							{tour}
							bind:this={networks}
							bind:browsing={networkSearching}
							bind:open={networkColumn}
						/>
					{/if}
					{#if status.catalog}
						<Satellites {status} {tour} {feed} details={facts} bind:browsing={searching} />
					{/if}
				{:else if home && status.catalog}
					<Satellites {status} {tour} {feed} details={facts} bind:browsing={searching} />
				{/if}
				{#if home && status.ready && status.cable < 0 && !satelliteOpen && !browsing}
					<Countries
						{status}
						{tour}
						bind:this={countries}
						bind:open={countryColumn}
						bind:browsing={countryBrowsing}
					/>
				{/if}
				{#if layered}
					<EarthLayers {status} {tour} {feed} bind:list bind:seek search={find} />
				{/if}
				{#if status.ready && !closing && !(windowWidth <= 700 && (atTables || explored !== null))}
					<ScaleBar {feed} {tour} buttons={exploring} part={chapter ?? status.topic} />
				{/if}
				{#if status.failed}
					<p class="notice" role="alert">
						{t.ui('tour.failed')} <button onclick={() => tour?.retry()}>{t.ui('tour.retry')}</button>
					</p>
				{:else if status.lost}
					<p class="notice" role="status">{t.ui('context.lost')}</p>
				{:else if slow}
					<p class="notice" role="status">{t.ui('tour.loading')}</p>
				{/if}
			{/if}
		{/key}

		{#if tip}
			<!-- Beside the pointer, and always within the window. -->
			<div
				class="tip"
				bind:clientWidth={tipWidth}
				style:translate="{Math.max(8, Math.min(tip.x + 16, windowWidth - tipWidth - 10))}px {Math.max(
					64,
					tip.y - 8
				)}px"
			>
				<strong>{tip.title}</strong>{tip.detail}
			</div>
		{/if}

		<a
			class="info"
			href="#{topic ?? 'about'}"
			bind:this={opener}
			aria-label={t.ui('info.open')}
			title={t.ui('info.open')}
			data-testid="info"
		>
			<Icon name="question" ring />
		</a>
	</main>
	{#if panel}
		<InfoPanel {anchor} {topic} onclose={closePanel} />
	{/if}
	<!-- Looking around freely, the keyboard begins at the picture. -->
	<Welcome
		help={opener}
		{reduced}
		onclose={(how) => (how === 'tour' ? (touring = true) : canvas?.focus({ preventScroll: true }))}
	/>
{:else}
	<Fallback />
{/if}

<style>
	.scene {
		position: fixed;
		inset: 0;
		overflow: hidden;
		user-select: none;
		-webkit-user-select: none;
	}
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
		touch-action: none;
		cursor: grab;
		opacity: 0;
		transition: opacity 0.7s var(--ease);
	}
	canvas.shown {
		opacity: 1;
	}
	canvas.veiled {
		opacity: 0;
		transition-duration: 0.2s;
	}
	canvas:global([data-dragging]) {
		cursor: grabbing;
	}
	/* Things seen from close by fade into the paper before they reach text and controls. */
	.rim {
		--high: 104px;
		--low: 124px;
		--side: 0px;
		position: absolute;
		inset: 0;
		pointer-events: none;
		background:
			linear-gradient(
				to bottom,
				color-mix(in srgb, var(--paper) 94%, transparent) calc(var(--high) - 70px),
				transparent var(--high)
			),
			linear-gradient(
				to top,
				color-mix(in srgb, var(--paper) 94%, transparent) calc(var(--low) - 80px),
				transparent var(--low)
			),
			linear-gradient(to right, var(--paper) calc(var(--side) - 90px), transparent var(--side));
	}
	.rim.table {
		--side: 430px;
	}
	.rim.views {
		--side: 400px;
	}
	/* Behind sentences that stand beside a long object. */
	.rim.beside {
		--high: 0px;
		--low: 0px;
		--side: 490px;
		transition: opacity 0.2s;
		animation: arrive 0.8s;
	}
	@keyframes arrive {
		from {
			opacity: 0;
		}
	}
	/* Only behind the words, where a sky or a sea fills the window: its light must stay as it is. */
	.rim.soft {
		--thick: color-mix(in srgb, var(--paper) 74%, transparent);
		--thin: color-mix(in srgb, var(--paper) 40%, transparent);
		--mist: var(--thick), var(--thin) 48%, transparent 100%;
		background:
			radial-gradient(190px 62px at 82px 33px, var(--mist)),
			radial-gradient(270px 66px at calc(100% - 128px) 33px, var(--mist)),
			radial-gradient(330px 84px at 50% calc(100% - 42px), var(--mist)),
			radial-gradient(60px 60px at 34px calc(100% - 38px), var(--mist)),
			radial-gradient(140px 62px at calc(100% - 64px) calc(100% - 34px), var(--mist));
		transition: opacity 0.2s;
		animation: arrive 0.8s;
	}
	/* Under water it is the edge of the picture that grows darker, as through a mask. */
	.rim.under {
		--thick: color-mix(in srgb, var(--paper) 66%, transparent);
		--thin: color-mix(in srgb, var(--paper) 34%, transparent);
		background:
			linear-gradient(to bottom, var(--thick), var(--thin) 56px, transparent 118px),
			linear-gradient(to top, var(--thick), var(--thick) 46px, var(--thin) 84px, transparent 140px);
		transition: opacity 0.3s;
	}
	.rim.off {
		opacity: 0;
	}
	canvas.pointing {
		cursor: pointer;
	}
	canvas:focus-visible {
		outline: 2px solid var(--data);
		outline-offset: -4px;
	}
	/* The same Earth at the same size and place as the first rendered frame. */
	.poster {
		--disc: 76dvh;
		position: absolute;
		left: 50%;
		top: 50%;
		width: calc(var(--disc) / 0.76);
		height: auto;
		max-width: none;
		translate: -50% -50%;
		pointer-events: none;
		transition: opacity 0.3s 0.6s;
	}
	.poster.gone {
		opacity: 0;
	}
	@media (max-aspect-ratio: 95/100) {
		.poster {
			--disc: min(76dvh, 85.9vw);
		}
	}
	header {
		position: absolute;
		z-index: 2;
		top: var(--edge-t);
		inset-inline-start: var(--edge-l);
		pointer-events: none;
	}
	.masthead {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	/*
	 * On a phone held upright the languages are a globe (Language.svelte). In Explore it shares the first
	 * line with the name and the button back into the tour, so that the way into the tour follows right
	 * below. In the tour its own buttons take the second line at the other side (TourBar.svelte), and the
	 * globe goes below the name, beside them.
	 */
	@media (max-width: 700px) and (max-aspect-ratio: 95/100) {
		.masthead {
			gap: 4px;
		}
		.masthead.touring {
			flex-direction: column;
			align-items: flex-start;
			gap: 2px;
		}
		.masthead.touring > :global(.language) {
			margin-inline-start: -14px;
		}
	}
	h1 {
		margin: 0;
		font-size: 15px;
		font-weight: 560;
		line-height: 1.35;
		letter-spacing: -0.005em;
	}
	.start {
		pointer-events: auto;
		display: inline-flex;
		align-items: center;
		gap: 2px;
		min-height: 44px;
		margin-top: -2px;
		font-size: 15px;
		color: var(--data);
		transition: opacity 0.3s;
	}
	.quiet {
		display: flex;
		margin-top: -10px;
		color: var(--ink-2);
	}
	.quiet:hover {
		color: var(--data);
	}
	/* No room for both the buttons and a cable's details on a phone on its side. */
	@media (max-height: 520px) and (min-aspect-ratio: 95/100) {
		header {
			display: flex;
			align-items: center;
			gap: 22px;
			height: 22px;
		}
		.start,
		.quiet {
			margin: 0;
		}
		.aside .start {
			display: none;
		}
	}
	.start:disabled {
		opacity: 0;
	}
	.about {
		margin: 4px 0 0;
		max-width: 250px;
		font-size: 13px;
		line-height: 1.45;
		text-wrap: balance;
		color: var(--ink-2);
		text-shadow: 0 0 6px var(--paper);
	}
	.start:hover {
		text-decoration: underline;
		text-underline-offset: 4px;
	}
	.counter {
		position: absolute;
		inset-inline-start: var(--edge-l);
		top: clamp(112px, 23vh, 260px);
		pointer-events: none;
	}
	.counter.beneath {
		top: calc(clamp(112px, 23vh, 260px) + clamp(230px, 21vw, 360px));
	}
	.info {
		position: absolute;
		z-index: 2;
		inset-inline-start: calc(var(--edge-l) - 11px);
		bottom: var(--edge-b);
		width: 44px;
		height: 44px;
		display: grid;
		place-items: center;
		color: var(--ink-2);
	}
	.info:hover {
		color: var(--data);
	}
	.notice {
		position: absolute;
		bottom: calc(var(--edge-b) + 64px);
		left: 50%;
		translate: -50% 0;
		margin: 0;
		font-size: 14px;
		color: var(--ink-2);
		white-space: nowrap;
	}
	.notice button {
		text-decoration: underline;
		text-underline-offset: 3px;
		min-height: 44px;
	}
	.tip {
		position: absolute;
		top: 0;
		left: 0;
		z-index: 3;
		margin-top: -54px;
		pointer-events: none;
		font-size: 13px;
		line-height: 1.4;
		padding: 6px 10px 7px;
		white-space: nowrap;
		background: var(--paper);
		border: 1px solid var(--rule);
		color: var(--ink-2);
	}
	.tip strong {
		display: block;
		font-weight: 560;
		color: var(--ink);
	}
	@media (max-aspect-ratio: 95/100) {
		/* Sentences stand above the picture there, and tables below it. */
		.rim.beneath {
			--high: 31dvh;
		}
		.rim.beside {
			--high: 37dvh;
			--side: 0px;
		}
		.rim.table {
			--low: calc(47dvh + 14px);
			--side: 0px;
		}
		.rim.views {
			--low: calc(var(--panel, 37dvh) + 14px);
			--side: 0px;
		}
		.counter {
			top: calc(var(--edge-t) + 66px);
		}
		.counter.beneath {
			top: auto;
			bottom: calc(var(--edge-b) + 92px);
		}
	}
	@media (max-height: 520px) {
		.rim {
			--high: 80px;
			--low: 92px;
		}
		.rim.table {
			--side: 390px;
		}
	}
	@media (max-height: 480px) and (min-aspect-ratio: 95/100) {
		.counter {
			top: 64px;
		}
		.counter.beneath {
			top: auto;
			bottom: calc(var(--edge-b) + 69px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		canvas,
		.poster {
			transition-duration: 0.2s;
			transition-delay: 0s;
		}
	}
</style>
