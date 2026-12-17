<script lang="ts">
	import { SvelteMap } from 'svelte/reactivity';
	import type { AtlasLayerId, Regions } from '../divide/atlas';
	import {
		between,
		COUNTRY,
		COUNTRY_LAYERS,
		type CountryLayer,
		loadCountryLayer,
		loadProfile,
		loadRaster,
		METRICS,
		type MetricId,
		type Profile,
		PROFILE_LAYERS,
		type Raster,
		readCountry,
		readLayer,
		type Reading,
		regionAt,
		regionsReady,
		VERSUS,
		YEAR,
		adoptionOf
	} from '../earth/atlas';
	import { isOn, readChoices } from '../earth/layers';
	import type { Experience, Status } from '../engine/experience';
	import type { UiKey } from '../i18n/types';
	import { missingText, regionName, searchRegions, valueText, whenOf } from './atlas-text';
	import { useTranslator } from './context';
	import Finder from './Finder.svelte';

	/**
	 * The countries of the Internet Atlas: a list to find one, the profile of the one picked out, and two
	 * side by side. Which are picked out are choices of the Earth home (`earth/atlas.ts`), so the globe
	 * outlines them and they stay picked out when the visitor comes back.
	 */
	let {
		status,
		tour,
		open = $bindable(false),
		browsing = $bindable(false)
	}: {
		status: Status;
		tour: Experience;
		/** The column stands beside the globe. */
		open?: boolean;
		browsing?: boolean;
	} = $props();
	const t = useTranslator();
	const f = t.format;

	const chosen = $derived(readChoices(status.choices));
	const country = $derived(chosen[COUNTRY] ?? 0);
	const versus = $derived(chosen[VERSUS] ?? 0);
	const colouring = $derived(COUNTRY_LAYERS.find((layer) => isOn(chosen, layer)));
	/** The layer of the atlas on show, in its year. */
	const shownId = $derived<AtlasLayerId | null>(
		colouring
			? colouring.id === 'adoption'
				? adoptionOf(chosen[YEAR] ?? 0)
				: (colouring.id as AtlasLayerId)
			: null
	);

	let regions = $state.raw<Regions | null>(null);
	let raster: Raster | null = null;
	let profile = $state.raw<Profile | null>(null);
	const layers = new SvelteMap<AtlasLayerId, CountryLayer>();
	const want = (id: AtlasLayerId) => {
		if (layers.has(id)) return;
		loadCountryLayer(id).then(
			(layer) => layers.set(id, layer),
			() => {}
		);
	};
	$effect(() => {
		regionsReady().then(
			(r) => (regions = r),
			() => {}
		);
		loadRaster().then(
			(r) => (raster = r),
			() => {}
		);
	});
	$effect(() => {
		if (shownId) want(shownId);
	});
	$effect(() => {
		if (!country && !browsing) return;
		for (const id of PROFILE_LAYERS) want(id);
		loadProfile().then(
			(p) => (profile = p),
			() => {}
		);
	});

	const regionOf = (n: number) => (n > 0 ? regions?.regions[n - 1] : undefined);
	const nameOf = (n: number) => {
		const region = regionOf(n);
		return region ? regionName(t, region) : '';
	};

	/** Choosing a second country to compare with: the next country picked is that one. */
	let picking = $state(false);
	let more = $state(false);
	$effect(() => {
		if (!browsing) picking = false;
	});

	const title = $derived.by(() => {
		if (!country || !regions) return undefined;
		const a = nameOf(country);
		return versus ? t.ui('atlas.compare.both', { a, b: nameOf(versus) }) : a;
	});
	$effect(() => {
		open = !!colouring && (browsing || !!title);
	});

	// ── The list ──
	let query = $state('');
	const rows = $derived(
		(regions?.regions ?? [])
			.map((region, i) => ({ id: i + 1, name: regionName(t, region), region }))
			.toSorted((a, b) => a.name.localeCompare(b.name, t.locale))
	);
	const found = $derived(searchRegions(rows, query, t.locale));
	const shownLayer = $derived(shownId ? layers.get(shownId) : undefined);
	const aside = (key: string) => {
		if (!shownLayer || !colouring) return undefined;
		const reading = readLayer(colouring.id as MetricId, shownLayer, key);
		return reading.value === null ? undefined : valueText(t, reading);
	};
	const entries = $derived(
		found
			.filter(({ id }) => !(picking && id === country))
			.map(({ id, name, region }) => {
				const text = aside(region.key);
				return { id, name, ...(text ? { aside: text } : { unseen: t.ui('atlas.none') }) };
			})
	);

	// ── Picking ──
	async function face(a: number, b = 0) {
		const extra = profile ?? (await loadProfile().catch(() => null));
		const [p, q] = [a, b].map((n) => {
			const key = regionOf(n)?.key;
			return key ? extra?.centres[key] : undefined;
		});
		const at = p && q ? between(p, q) : p;
		if (at) tour.face(at[0], at[1]);
	}
	/** Picks out a country: the first, or the one to compare with. `turn`: the globe turns to it. */
	function choose(n: number, turn: boolean) {
		browsing = false;
		query = '';
		if (picking && country && n !== country) {
			picking = false;
			tour.choose(VERSUS, n);
			void face(country, n);
			return;
		}
		picking = false;
		if (n !== country) tour.choose(COUNTRY, n);
		if (versus) tour.choose(VERSUS, 0);
		if (turn) void face(n);
	}
	function close() {
		picking = more = false;
		if (versus) tour.choose(VERSUS, 0);
		if (country) tour.choose(COUNTRY, 0);
	}
	function compare() {
		picking = true;
		browsing = true;
	}
	const stop = () => tour.choose(VERSUS, 0);

	/** The region under a point of the window, if a layer of countries is on. */
	function regionUnder(x: number, y: number, reach: number): number {
		if (!colouring || !raster || !regions) return 0;
		const ground = tour.groundAt(x, y);
		return ground ? regionAt(raster, ground.lat, ground.lon, reach) : 0;
	}

	/** A short tip for the country under the pointer: its name and its value. */
	export function tipAt(x: number, y: number): { title: string; detail: string } | null {
		const n = regionUnder(x, y, 0);
		const region = regionOf(n);
		if (!region || !colouring) return null;
		const reading = shownLayer && readLayer(colouring.id as MetricId, shownLayer, region.key);
		const detail = !reading
			? ''
			: reading.value === null
				? missingText(t, reading)
				: `${valueText(t, reading)}${reading.mark ? '*' : ''} · ${whenOf(t, reading)}`;
		return { title: regionName(t, region), detail };
	}

	/** A click or tap on the globe: picks out the country there. True if it was meant for a country. */
	export function tapAt(x: number, y: number, touch: boolean): boolean {
		const n = regionUnder(x, y, touch ? 3 : 1);
		if (!colouring) return false;
		if (!n) {
			// Beside every country: the column closes, unless a second one is being chosen.
			if (country && !picking) close();
			return !!country;
		}
		// On a wide window the globe turns only if the country would be under the column. On a tall one
		// the column covers the lower half, so the globe always moves into the upper one.
		const portrait = innerWidth / innerHeight < 0.95;
		choose(n, portrait || x < 400);
		return true;
	}

	// ── The profile ──
	const readings = $derived(
		country && regionOf(country) ? readCountry(regionOf(country)!.key, layers, profile) : []
	);
	const others = $derived(
		versus && regionOf(versus) ? readCountry(regionOf(versus)!.key, layers, profile) : []
	);
	const NAMES = Object.fromEntries(METRICS.map((m) => [m.id, m.name])) as Record<MetricId, UiKey>;
	const FIRST = new Set<MetricId>(METRICS.filter((m) => 'first' in m).map((m) => m.id));
	const marks = $derived([...new Set([...readings, ...others].flatMap((r) => (r.mark ? [r.mark] : [])))]);
	const moreId = `atlas-more-${Math.random().toString(36).slice(2, 8)}`;
</script>

{#snippet value(r: Reading)}
	{#if r.value === null}
		<span class="missing">{missingText(t, r)}</span>
	{:else}
		<span class="value">
			{valueText(t, r)}{#if r.mark}<sup>*</sup>{/if}
		</span>
		<span class="when">{whenOf(t, r)}</span>
	{/if}
{/snippet}

{#snippet single(list: Reading[])}
	<dl class="metrics">
		{#each list as r (r.metric)}
			<div class="row">
				<dt>{t.ui(NAMES[r.metric])}</dt>
				<dd>
					{@render value(r)}
					{#if r.detail}
						<small class="detail">
							{t.ui('atlas.working.detail', {
								gigabytes: f.number(r.detail.gigabytes),
								prices: whenOf(t, { ...r, when: r.detail.prices }),
								wages: f.year(r.detail.wages)
							})}
						</small>
					{/if}
				</dd>
			</div>
		{/each}
	</dl>
{/snippet}

{#snippet pair(rows: [Reading, Reading][])}
	<!-- A table to screen readers; on the screen each measure stands above its two values. -->
	<div
		class="pair"
		role="table"
		aria-label={t.ui('atlas.compare.caption', { a: nameOf(country), b: nameOf(versus) })}
	>
		<div class="names" role="row">
			<span class="visually-hidden" role="columnheader">{t.ui('atlas.measure')}</span>
			<span role="columnheader">{nameOf(country)}</span>
			<span role="columnheader">{nameOf(versus)}</span>
		</div>
		{#each rows as [a, b] (a.metric)}
			<div class="measure" role="row">
				<span class="metric" role="rowheader">{t.ui(NAMES[a.metric])}</span>
				<span class="cell" role="cell">{@render value(a)}</span>
				<span class="cell" role="cell">{@render value(b)}</span>
			</div>
		{/each}
	</div>
{/snippet}

{#if colouring}
	<Finder
		{title}
		label={picking ? t.ui('atlas.compare.pick', { name: nameOf(country) }) : t.ui('atlas.list')}
		find={t.ui('atlas.search')}
		count={t.ui('atlas.count', { n: f.number(entries.length) }, entries.length)}
		{entries}
		nothing={t.ui('atlas.nothing')}
		note={picking ? t.ui('atlas.compare.pick', { name: nameOf(country) }) : undefined}
		closeLabel={{ list: t.ui('atlas.closeList'), one: t.ui('atlas.close') }}
		testid="country"
		bind:browsing
		bind:query
		open={(id) => choose(id, true)}
		{close}
	>
		{#if country && readings.length}
			<!-- The working time was worked out for a few economies only; elsewhere it is not mentioned. -->
			{@const shownRows = readings.filter(
				(r, i) =>
					(more || FIRST.has(r.metric)) &&
					(r.metric !== 'working-time' || r.value !== null || (versus && others[i]?.value != null))
			)}
			<div class="profile" id={moreId}>
				{#if versus && others.length}
					{@render pair(shownRows.map((r) => [r, others[readings.indexOf(r)]!] as [Reading, Reading]))}
				{:else}
					{@render single(shownRows)}
				{/if}
				<button class="link" aria-expanded={more} aria-controls={moreId} onclick={() => (more = !more)}>
					{more ? t.ui('atlas.fewer') : t.ui('atlas.more')}
				</button>
				{#each marks as mark (mark)}
					<p class="foot">{t.ui('atlas.mark', { mark: t.ui(mark as UiKey) })}</p>
				{/each}
				<div class="actions">
					{#if versus}
						<button class="link" onclick={stop} data-testid="stop-comparing">
							{t.ui('atlas.compare.stop')}
						</button>
					{:else}
						<button class="link" onclick={compare} data-testid="compare">{t.ui('atlas.compare')}</button>
					{/if}
				</div>
				<p class="foot">
					{#if more}{t.ui('atlas.prices')}{/if}
					<a href="#divide-atlas">{t.ui('atlas.notes')}</a>
				</p>
			</div>
		{/if}
	</Finder>
{/if}

<style>
	.profile {
		min-height: 0;
		margin-top: 12px;
		padding-bottom: 12px;
		overflow-y: auto;
		overscroll-behavior: contain;
		scrollbar-width: thin;
		scrollbar-color: var(--rule) transparent;
	}
	/* Stronger than the facts of a cable, which stand side by side. */
	.profile .metrics {
		display: grid;
		gap: 0;
		margin: 0;
	}
	.row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: baseline;
		column-gap: 12px;
		padding: 5px 0;
		border-bottom: 1px solid var(--rule);
	}
	.row dt {
		font-size: 13px;
		line-height: 1.35;
		color: var(--ink-2);
	}
	.row dd {
		margin: 0;
		display: grid;
		justify-items: end;
		text-align: end;
	}
	.value {
		font: 400 14px/1.4 var(--sans);
		font-variant-numeric: tabular-nums;
		color: var(--ink);
		white-space: nowrap;
	}
	.when,
	.missing,
	.detail {
		font-size: 11.5px;
		line-height: 1.35;
		color: var(--ink-2);
	}
	.missing {
		max-width: 150px;
		font-size: 12px;
	}
	.detail {
		max-width: 170px;
		margin-top: 2px;
	}
	sup {
		line-height: 0;
	}
	.names,
	.measure {
		display: grid;
		grid-template-columns: 1fr 1fr;
		column-gap: 14px;
	}
	.names {
		padding-bottom: 4px;
		font-size: 13px;
		color: var(--ink);
		border-bottom: 1px solid var(--rule-strong);
	}
	.measure {
		padding: 5px 0 6px;
		border-bottom: 1px solid var(--rule);
	}
	.metric {
		grid-column: 1 / -1;
		font-size: 12.5px;
		line-height: 1.35;
		color: var(--ink-2);
	}
	.cell {
		display: grid;
		justify-items: start;
		align-content: start;
	}
	.link {
		min-height: 32px;
		font-size: 13px;
		color: var(--data);
	}
	@media (hover: hover) {
		.link:hover {
			text-decoration: underline;
			text-underline-offset: 3px;
		}
	}
	.actions {
		margin-top: 2px;
	}
	.foot {
		max-width: 290px;
		margin: 6px 0 0;
		font-size: 11.5px;
		line-height: 1.45;
		color: var(--ink-2);
	}
	.foot a {
		color: var(--data);
		text-underline-offset: 3px;
	}
	@media (pointer: coarse) {
		.link {
			min-height: 44px;
		}
	}
</style>
