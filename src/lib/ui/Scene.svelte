<script lang="ts">
	import { onMount } from 'svelte';
	import { asset } from '$app/paths';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import type { Component, ComponentProps } from 'svelte';
	import type { Experience, Status } from '../engine/experience';
	import type CablesView from './Cables.svelte';
	import type { Pick } from '../engine/picking';
	import { SessionClock } from '../physics/session';
	import { canPick, isUsers } from '../tour/looks';
	import { SEQUENCE } from '../tour/sequence';
	import Captions from './Captions.svelte';
	import { LiveFeed, useTranslator } from './context';
	import Counter from './Counter.svelte';
	import Depth from './Depth.svelte';
	import Fallback from './Fallback.svelte';
	import Figures from './Figures.svelte';
	import Icon from './Icon.svelte';
	import InfoPanel from './InfoPanel.svelte';
	import Marks from './Marks.svelte';
	import Notes from './Notes.svelte';
	import Places from './Places.svelte';
	import { attachPointer } from './pointer';
	import { prefs } from './prefs.svelte';
	import Readout from './Readout.svelte';
	import ScaleBar from './ScaleBar.svelte';
	import Tables from './Tables.svelte';
	import Views from './Views.svelte';
	import Tags from './Tags.svelte';
	import TourBar from './TourBar.svelte';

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
	let tip = $state.raw<{ pick: Pick; x: number; y: number } | null>(null);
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
		const bySubject = {
			earth: 'traffic',
			drive: 'stack',
			chain: 'chain',
			system: 'chain',
			blocks: 'second',
			plates: 'online',
			quarter: 'travel',
			cable: 'ocean'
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

	onMount(() => {
		clock = new SessionClock();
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
						words: { mobile: t.ui('travel.screen') },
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
		if (status.mode !== 'tour') return;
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
		if (explored) return void (doorway = tour.doorAt(e.clientX, e.clientY, 44));
		const pick = tour.pickAt(e.clientX, e.clientY, e.pointerType === 'mouse' ? 11 : 24);
		tour.hover(pick?.kind === 'cable' ? pick.index : -1);
		tip =
			pick && !(pick.kind === 'cable' && pick.index === status?.cable)
				? { pick, x: e.clientX, y: e.clientY }
				: null;
	}
	/** A click on a cable opens it; a click beside it goes back to all of them. */
	function tap(e: PointerEvent) {
		if (!tour || !status) return;
		if (explored) {
			const door = tour.doorAt(e.clientX, e.clientY, 44);
			doorway = null;
			if (door) tour.open(door, true);
			return;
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
	}
	/** The group of drives under the pointer. */
	let group = $state<string | null>(null);
	let browsing = $state(false);
	const exploring = $derived(status?.mode === 'explore');
	/** The topic whose views are being explored. */
	const explored = $derived(exploring ? (status?.topic ?? null) : null);
	let doorway = $state<string | null>(null);
	const onGlobe = $derived(exploring && status?.subject === 'earth' && !explored);
	const atTables = $derived(exploring && status?.subject === 'plates');
	$effect(() => {
		if (!onGlobe) browsing = false;
	});
	const tipText = $derived.by(() => {
		if (!tip) return null;
		const { pick } = tip;
		if (pick.kind === 'hub') return { title: pick.city, detail: t.ui('pick.hub') };
		if (pick.kind === 'satellite')
			return { title: t.ui('pick.satellite'), detail: t.ui(`pick.${pick.shell}`) };
		return {
			title: pick.name,
			detail: pick.year ? t.ui('pick.cable', { year: String(pick.year) }) : t.ui('pick.undated')
		};
	});

	let slow = $state(false);
	$effect(() => {
		if (!status?.waiting) {
			slow = false;
			return;
		}
		const timer = setTimeout(() => (slow = true), 500);
		return () => clearTimeout(timer);
	});
	/** Too narrow for the closing buttons and the scale bar side by side. */
	let windowWidth = $state(1200);
	let windowHeight = $state(800);
	let tipWidth = $state(220);
	const narrow = $derived(windowWidth < 560);
	const portrait = $derived(windowWidth / windowHeight < 0.95);
</script>

<svelte:window onkeydown={keys} bind:innerWidth={windowWidth} bind:innerHeight={windowHeight} />

{#if supported}
	<main class="scene" class:ready={status?.ready} class:deep={status?.deep}>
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
			onpointermove={hover}
			onpointerdown={hover}
			onpointerleave={() => ((tip = group = doorway = null), tour?.hover(-1))}
			onwheel={() => (tip = null)}
		></canvas>

		{#if explored || ['plates', 'drive', 'quarter'].includes(status?.subject ?? '')}
			<div
				class="rim"
				class:beneath={!exploring && status?.subject !== 'quarter'}
				class:table={atTables}
				class:views={explored !== null}
			></div>
		{/if}
		{#if status?.subject === 'cable' && !exploring}
			<div class="rim beside" class:off={status.deep}></div>
		{/if}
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

		{#if status?.mode === 'tour' && SEQUENCE[status.index]?.marks}
			<Marks {feed} cues={status.cues} prefix={SEQUENCE[status.index]?.chapter} />
		{:else if explored && tour}
			<Marks {feed} cues="" prefix="view" lit={doorway} enter={(id) => tour?.open(id, true)} />
		{/if}

		<header class:aside={browsing || (status?.cable ?? -1) >= 0}>
			<h1>{t.ui('site.title')}</h1>
			{#if !status || (exploring && status.index < 0)}
				<button class="start" onclick={() => tour?.start()} disabled={!status?.ready} data-testid="start">
					{t.ui('tour.start')}<Icon name="next" />
				</button>
			{/if}
			{#if onGlobe && status?.ready && !browsing}
				<button class="start quiet" onclick={() => (browsing = true)} data-testid="cables">
					{t.ui('cable.all')}
				</button>
			{/if}
		</header>

		{#if status && tour && clock}
			<Captions {status} {feed} {reduced} />
			<Readout {status} {feed} />
			<Figures {feed} />
			<Depth {feed} width={windowWidth} height={windowHeight} />
			<div
				class="counter"
				class:beneath={!exploring && ['second', 'sample'].includes(SEQUENCE[status.index]?.id ?? '')}
			>
				<Counter {clock} visible={status.counter} quiet={reduced} />
			</div>
			<TourBar {status} {tour} />
			{#if Cables && onGlobe && status.ready}
				<Cables {status} {tour} {feed} bind:browsing />
			{/if}
			{#if atTables && status.look}
				<Tables {status} {tour} look={status.look} {reduced} />
			{/if}
			{#if explored}
				<Views {status} {tour} topic={explored} />
			{/if}
			{#if exploring && status.ready && !(portrait && (browsing || status.cable >= 0))}
				<Places
					{status}
					{tour}
					{reduced}
					row={windowWidth <= 700 || atTables || explored !== null}
					low={portrait && (atTables || explored !== null)}
				/>
			{/if}
			{#if status.ready && !(narrow && !exploring && status.index === SEQUENCE.length - 1) && !(windowWidth <= 700 && (atTables || explored !== null))}
				<ScaleBar {feed} {tour} buttons={exploring} />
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

		{#if tip && tipText}
			<!-- Beside the pointer, and always within the window. -->
			<div
				class="tip"
				bind:clientWidth={tipWidth}
				style:translate="{Math.max(8, Math.min(tip.x + 16, windowWidth - tipWidth - 10))}px {Math.max(
					64,
					tip.y - 8
				)}px"
			>
				<strong>{tipText.title}</strong>{tipText.detail}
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
		transition: opacity 0.6s;
		animation: arrive 0.8s;
	}
	@keyframes arrive {
		from {
			opacity: 0;
		}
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
		transition: color 0.2s;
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
			--low: calc(37dvh + 14px);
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
			bottom: calc(var(--edge-b) + 60px);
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
