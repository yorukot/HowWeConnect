<script lang="ts">
	import ocean from '../data/ocean.json';
	import { CABLES } from '../engine/cables';
	import { type CableDetail, loadDetails } from '../engine/details';
	import type { Experience, Status } from '../engine/experience';
	import CableLabels from './CableLabels.svelte';
	import { indexCables, searchCables } from './cable-search';
	import { type LiveFeed, useTranslator } from './context';
	import Finder from './Finder.svelte';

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

	const sorted = CABLES.toSorted((a, b) => a.name.localeCompare(b.name, t.locale, { numeric: true }));
	const entries = $derived(
		indexCables(sorted, details, {
			locale: t.locale,
			region: (code) => f.region(code),
			called: t.ui('cable.called')
		})
	);
	const found = $derived(searchCables(entries, query, t.locale));

	/** How many cables there are depends on what one counts as one, so others are named beside ours. */
	const counted = {
		a: f.number(ocean.figures.systems.value),
		b: f.number(ocean.figures['systems-elsewhere'].value)
	};
	const rows = $derived(
		found.map(({ index, name, year }) => ({
			id: index,
			name,
			...(year ? { aside: f.year(year) } : { unseen: t.ui('cable.undated') })
		}))
	);

	/** "2018-02" in words, "2018" as it is. */
	const monthOf = (date: string) => {
		const [year, month] = date.split('-').map(Number);
		return month ? f.month(year!, month) : f.year(year!);
	};
	const since = $derived.by(() => {
		if (detail?.since) return monthOf(detail.since);
		return cable?.year ? f.year(cable.year) : t.ui('cable.undated');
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

	/** The published length is that of other parts than the line shows, or of more of them. */
	const apart = $derived.by(() => {
		if (!detail?.lengthKm) return false;
		const share = detail.drawnKm / detail.lengthKm;
		return share < 0.8 || share > 1.15;
	});

	const towns = $derived(detail?.landings.filter(([, , , kind]) => kind === 'town').length ?? 0);

	function open(index: number) {
		browsing = false;
		tour.select(index);
	}
</script>

<Finder
	title={cable?.name}
	label={t.ui('cable.all')}
	find={t.ui('cable.find')}
	count={t.ui('cable.count', { n: f.number(found.length) }, found.length)}
	entries={rows}
	nothing={t.ui('cable.none')}
	note={t.ui('cable.counted', counted)}
	closeLabel={{ list: t.ui('cable.closeList'), one: t.ui('cable.close') }}
	testid="cable"
	bind:browsing
	bind:query
	bind:column
	{open}
	hover={(index) => tour.hover(index)}
	close={tour.deselect}
>
	{#if cable}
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
				{#if apart}
					<div>
						<dt>{t.ui('cable.drawn')}</dt>
						<dd>{kilometres(detail.drawnKm)}</dd>
					</div>
				{/if}
			{/if}
		</dl>
		{#if detail}
			<h3>{t.ui('cable.landings', { n: f.number(detail.landings.length) }, detail.landings.length)}</h3>
			<ul class="scroll landings">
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
				{#if !detail.lengthKm}{t.ui('cable.unstated')}{/if}
				{#if detail.joins}{t.ui('cable.joins')}{/if}
				{#if detail.sections?.some((s) => s.lines)}{t.ui('cable.partial')}{/if}
				{#if detail.until}{t.ui('cable.retiring', { month: monthOf(detail.until) })}{/if}
				{#if detail.confidence === 'low'}{t.ui('cable.doubtful')}{/if}
				<a href={detail.source} target="_blank" rel="noreferrer">{t.ui('cable.source')}</a>
			</p>
		{/if}
	{/if}
</Finder>
{#if cable && detail && !browsing}
	{#key status.cable}
		<CableLabels {feed} {detail} {column} />
	{/key}
{/if}

<style>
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
	@media (max-aspect-ratio: 95/100), (max-height: 520px) {
		.route {
			margin-top: 0;
		}
	}
</style>
