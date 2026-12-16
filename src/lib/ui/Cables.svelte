<script lang="ts">
	import { CABLES } from '../engine/cables';
	import { type CableDetail, loadDetails } from '../engine/details';
	import type { Experience, Status } from '../engine/experience';
	import CableLabels from './CableLabels.svelte';
	import { type LiveFeed, useTranslator } from './context';
	import Icon from './Icon.svelte';

	let {
		status,
		tour,
		feed,
		browsing = $bindable()
	}: { status: Status; tour: Experience; feed: LiveFeed; browsing: boolean } = $props();
	const t = useTranslator();
	const f = t.format;

	let details = $state.raw<CableDetail[] | null>(null);
	let column: HTMLElement | undefined = $state();
	let heading: HTMLElement | undefined = $state();
	let field: HTMLInputElement | undefined = $state();
	let query = $state('');
	const cable = $derived(CABLES[status.cable]);
	const detail = $derived(details?.[status.cable]);

	$effect(() => {
		// The list can be searched by place, which is also part of the details.
		if ((status.cable >= 0 || browsing) && !details)
			loadDetails().then(
				(all) => (details = all),
				() => {}
			);
	});
	$effect(() => {
		// The new text is read out and the next Tab goes to its controls.
		if (cable) heading?.focus({ preventScroll: true });
	});
	$effect(() => {
		if (browsing) field?.focus({ preventScroll: true });
	});

	const sorted = CABLES.toSorted((a, b) => a.name.localeCompare(b.name, t.locale, { numeric: true }));
	const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase(t.locale);
	/** What a cable can be found by: its names, its year and the places where it lands. */
	const entries = $derived(
		sorted.map((cable) => {
			const d = details?.[cable.index];
			const names = fold([cable.name, d?.name, ...(d?.aliases ?? []), cable.year].join(' '));
			return { cable, names, places: fold(d?.landings.map(([place]) => place).join(' ') ?? '') };
		})
	);
	const found = $derived.by(() => {
		const words = fold(query).split(/\s+/).filter(Boolean);
		if (!words.length) return sorted;
		const hits = entries.filter((e) => words.every((w) => e.names.includes(w) || e.places.includes(w)));
		// Cables that are called so come before those that only land there.
		const named = (e: (typeof hits)[number]) => words.every((w) => e.names.includes(w));
		return [...hits.filter(named), ...hits.filter((e) => !named(e))].map((e) => e.cable);
	});

	/** "2018-02" in words, "2018" as it is. */
	const monthOf = (date: string) => {
		const [year, month] = date.split('-').map(Number);
		return month ? f.month(year!, month) : String(year);
	};
	const since = $derived.by(() => {
		if (detail?.since) return monthOf(detail.since);
		return cable?.year ? String(cable.year) : t.ui('cable.undated');
	});
	const kilometres = (km: number) => f.unit(km, 'kilometer', 'short', Number.isInteger(km) ? 0 : 1);
	const route = $derived(
		!detail
			? null
			: detail.charted > 0.97
				? t.ui('cable.charted')
				: detail.charted > 0.03
					? t.ui('cable.partly', { share: f.percent(detail.charted) })
					: t.ui('cable.computed')
	);

	const towns = $derived(detail?.landings.filter(([, , , kind]) => kind === 'town').length ?? 0);

	function open(index: number) {
		browsing = false;
		tour.select(index);
	}
	function keys(e: KeyboardEvent) {
		if (e.key !== 'Escape') return;
		e.stopPropagation();
		e.preventDefault();
		if (browsing) browsing = false;
		else tour.deselect();
	}
</script>

{#if browsing || cable}
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<section
		class="column"
		bind:this={column}
		aria-label={browsing ? t.ui('cable.all') : cable?.name}
		onkeydown={keys}
		data-testid="cable"
	>
		{#if browsing}
			<div class="head">
				<input
					bind:this={field}
					bind:value={query}
					type="search"
					autocomplete="off"
					spellcheck="false"
					placeholder={t.ui('cable.find')}
					aria-label={t.ui('cable.find')}
				/>
				<button class="close" onclick={() => (browsing = false)} aria-label={t.ui('cable.closeList')}>
					<Icon name="close" />
				</button>
			</div>
			<p class="count" role="status">{t.ui('cable.count', { n: f.number(found.length) }, found.length)}</p>
			<ul class="index">
				{#each found as c (c.id)}
					<li>
						<button
							onclick={() => open(c.index)}
							onpointerenter={() => tour.hover(c.index)}
							onpointerleave={() => tour.hover(-1)}
							onfocus={() => tour.hover(c.index)}
							onblur={() => tour.hover(-1)}
						>
							<span>{c.name}</span>
							{#if c.year}
								<span class="year">{c.year}</span>
							{:else}
								<span class="visually-hidden">{t.ui('cable.undated')}</span>
							{/if}
						</button>
					</li>
				{/each}
			</ul>
		{:else if cable}
			<div class="head">
				<h2 bind:this={heading} tabindex="-1">{cable.name}</h2>
				<button class="close" onclick={tour.deselect} aria-label={t.ui('cable.close')}>
					<Icon name="close" />
				</button>
			</div>
			<dl>
				<div>
					<dt>{t.ui('cable.since')}</dt>
					<dd>{since}</dd>
				</div>
				{#if detail}
					<div>
						<dt>{detail.lengthKm ? t.ui('cable.length') : t.ui('cable.drawn')}</dt>
						<dd>{kilometres(detail.lengthKm ?? detail.drawnKm)}</dd>
					</div>
				{/if}
			</dl>
			{#if detail}
				<h3>{t.ui('cable.landings', { n: f.number(detail.landings.length) }, detail.landings.length)}</h3>
				<ul class="landings">
					{#each detail.landings as [place, , , kind], i (i)}
						{@const [town, ...rest] = place.split(', ')}
						<li>
							{town}{#if kind === 'town' && towns < detail.landings.length}<sup>
									*
								</sup>{/if}{#if rest.length}<span>{rest.join(', ')}</span>{/if}
						</li>
					{/each}
				</ul>
				<p class="route">
					{#if towns === detail.landings.length}
						{t.ui('cable.towns')}
					{:else if towns}
						{t.ui('cable.town')}
					{/if}
					{route}
					{#if detail.joins}{t.ui('cable.joins')}{/if}
					{#if detail.sections?.some((s) => s.lines)}{t.ui('cable.partial')}{/if}
					{#if detail.until}{t.ui('cable.retiring', { month: monthOf(detail.until) })}{/if}
					{#if detail.confidence === 'low'}{t.ui('cable.doubtful')}{/if}
					<a href={detail.source} target="_blank" rel="noreferrer">{t.ui('cable.source')}</a>
				</p>
			{/if}
		{/if}
	</section>
{/if}
{#if cable && detail && !browsing}
	{#key status.cable}
		<CableLabels {feed} {detail} {column} />
	{/key}
{/if}

<style>
	/* Paper that fades into the map, so that the text has quiet ground without a box around it. */
	.column {
		position: absolute;
		z-index: 1;
		inset-block: 0;
		inset-inline-start: 0;
		width: 372px;
		padding: clamp(104px, 17vh, 170px) 56px 76px var(--edge-l);
		display: flex;
		flex-direction: column;
		background: linear-gradient(to right, var(--paper) 72%, rgb(246 245 241 / 0));
		animation: arrive 0.45s var(--ease);
		pointer-events: none;
	}
	.column > * {
		pointer-events: auto;
	}
	:global([dir='rtl']) .column {
		background: linear-gradient(to left, var(--paper) 72%, rgb(246 245 241 / 0));
	}
	@keyframes arrive {
		from {
			opacity: 0;
		}
	}
	.head {
		display: flex;
		align-items: flex-start;
		gap: 8px;
	}
	h2 {
		flex: 1;
		margin: 0;
		font: 400 32px/1.08 var(--serif);
		letter-spacing: -0.005em;
		text-wrap: balance;
		overflow-wrap: anywhere;
		outline: none;
		user-select: text;
		-webkit-user-select: text;
	}
	.close {
		flex: none;
		width: 44px;
		height: 44px;
		margin: -6px -12px 0 0;
		display: grid;
		place-items: center;
		color: var(--ink-2);
	}
	.close:hover {
		color: var(--data);
	}
	dl {
		display: flex;
		gap: 28px;
		margin: 16px 0 0;
	}
	dt,
	h3 {
		font-size: 12.5px;
		font-weight: 400;
		color: var(--ink-2);
	}
	dd {
		margin: 1px 0 0;
		font: 400 14px/1.5 var(--mono);
		font-variant-numeric: tabular-nums;
	}
	h3 {
		margin: 20px 0 4px;
	}
	.landings,
	.index {
		list-style: none;
		margin: 0;
		padding: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		scrollbar-width: thin;
		scrollbar-color: var(--rule) transparent;
		/* Shows that a long list goes on. */
		mask-image: linear-gradient(to top, transparent, black 28px);
		padding-bottom: 20px;
	}
	.landings {
		min-height: 64px;
		font-size: 14px;
		line-height: 1.5;
		user-select: text;
		-webkit-user-select: text;
	}
	.landings li {
		padding: 2.5px 0;
	}
	.landings span {
		margin-inline-start: 7px;
		color: var(--ink-2);
	}
	.landings sup {
		line-height: 0;
		color: var(--ink-2);
	}
	.route {
		margin: 4px 0 0;
		font-size: 12.5px;
		line-height: 1.5;
		color: var(--ink-2);
	}
	.route a {
		color: var(--data);
		white-space: nowrap;
		text-underline-offset: 3px;
	}
	input {
		flex: 1;
		min-width: 0;
		height: 40px;
		padding: 0;
		font: 400 16px var(--sans);
		color: var(--ink);
		background: none;
		border: 0;
		border-bottom: 1px solid var(--rule-strong);
		border-radius: 0;
		outline: none;
	}
	input:focus {
		border-bottom-color: var(--data);
		box-shadow: 0 1px 0 var(--data);
	}
	input::placeholder {
		color: var(--ink-2);
	}
	input::-webkit-search-cancel-button {
		display: none;
	}
	.count {
		margin: 10px 0 6px;
		font-size: 12.5px;
		color: var(--ink-2);
	}
	.index li {
		/* Hundreds of rows, of which a few are in view. */
		content-visibility: auto;
		contain-intrinsic-size: auto 34px;
	}
	.index button {
		width: 100%;
		min-height: 34px;
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 14px;
		padding-inline-end: 10px;
		text-align: start;
		font-size: 14px;
		line-height: 1.3;
	}
	.index button:hover {
		color: var(--data);
	}
	.index button:focus-visible {
		outline-offset: -2px;
	}
	.year {
		font: 400 12.5px var(--mono);
		color: var(--ink-2);
	}
	@media (max-aspect-ratio: 95/100) {
		.column {
			inset-block: auto 0;
			inset-inline: 0;
			width: auto;
			height: 50dvh;
			padding: 42px var(--edge-r) calc(var(--edge-b) + 50px) var(--edge-l);
			background: linear-gradient(to top, var(--paper) 84%, rgb(246 245 241 / 0));
		}
		:global([dir='rtl']) .column {
			background: linear-gradient(to top, var(--paper) 84%, rgb(246 245 241 / 0));
		}
		h2 {
			font-size: 28px;
		}
		dl {
			margin-top: 8px;
		}
		h3 {
			margin-top: 12px;
		}
		.route {
			margin-top: 0;
		}
		.index button {
			min-height: 44px;
		}
	}
	@media (max-height: 520px) and (min-aspect-ratio: 95/100) {
		.column {
			padding-top: 62px;
			padding-bottom: 52px;
		}
		h2 {
			font-size: 24px;
		}
		dl {
			margin-top: 6px;
		}
		h3 {
			margin-top: 8px;
		}
		.route {
			margin-top: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.column {
			animation: none;
		}
	}
</style>
