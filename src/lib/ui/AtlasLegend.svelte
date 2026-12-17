<script lang="ts">
	import { type AtlasLayerId, legendOf } from '../divide/atlas';
	import { type CountryLayer, loadCountryLayer } from '../earth/atlas';
	import type { UiKey } from '../i18n/types';
	import { useTranslator } from './context';
	import { whenText } from './atlas-text';

	/**
	 * What the colors of the countries mean: the classes of a layer of the atlas, the patterns for too
	 * few and for no data, its period, source and license. Read from the file of the layer, as the
	 * drawing reads it. `part`: all of it; `brief`, the lines above the globe of a tall screen; `years`,
	 * only the slider over the years, which stands with the switches there.
	 */
	let {
		id,
		dark = false,
		part = 'full',
		years,
		year = 0,
		choose
	}: {
		id: AtlasLayerId;
		dark?: boolean;
		part?: 'full' | 'brief' | 'years';
		/** A slider over the years of the layer, and the year on show (0 for the latest of each country). */
		years?: { first: number; last: number };
		year?: number;
		choose?: (year: number) => void;
	} = $props();
	const t = useTranslator();
	const f = t.format;

	let layer = $state.raw<CountryLayer | null>(null);
	$effect(() => {
		let live = true;
		loadCountryLayer(id).then(
			(loaded) => live && (layer = loaded),
			() => {}
		);
		return () => void (live = false);
	});
	const legend = $derived(layer && legendOf(layer, dark));
	const few = $derived(layer ? Object.values(layer.states).includes('few') : false);
	/** Numbers at the boundaries of the classes, the last with its unit. */
	const tick = (value: number, last: boolean) => {
		const digits = value < 0.1 ? 2 : value < 1 ? 1 : 0;
		const text = f.decimal(value, digits);
		return last && layer ? t.ui(layer.legend.unit as UiKey, { value: text }) : text;
	};
	const SOURCES: Record<string, UiKey> = {
		adoption: 'atlas.source.adoption',
		coverage: 'atlas.source.coverage',
		speed: 'atlas.source.speed',
		ipv6: 'atlas.source.ipv6',
		ipv4: 'atlas.source.ipv4'
	};
	const source = $derived(SOURCES[id.split('-')[0]!]);
	/** Of a layer whose countries have values of different years, the latest of each is shown. */
	const period = $derived(
		layer && (year ? f.year(year) : layer.years ? t.ui('atlas.year.latestValue') : whenText(t, layer.period))
	);

	/** The slider moves the year as it is dragged; the picture follows. */
	let dragged = $state<number | null>(null);
	const shown = $derived(dragged ?? (year || years?.last || 0));
	const brief = $derived(part === 'brief');
</script>

{#snippet slider(first: number, last: number, choose: (year: number) => void)}
	<div class="years">
		<button aria-pressed={!year} onclick={() => choose(0)}>{t.ui('atlas.year.latest')}</button>
		<input
			type="range"
			min={first}
			max={last}
			step="1"
			value={shown}
			aria-label={t.ui('atlas.year')}
			aria-valuetext={year
				? t.ui('atlas.year.value', { year: f.year(shown) })
				: t.ui('atlas.year.latestValue')}
			oninput={(e) => {
				dragged = Number(e.currentTarget.value);
				choose(dragged);
			}}
			onchange={() => (dragged = null)}
		/>
		<output class:quiet={!year}>{year ? f.year(shown) : ''}</output>
	</div>
{/snippet}

{#if part === 'years'}
	{#if years && choose}<div class="atlas">{@render slider(years.first, years.last, choose)}</div>{/if}
{:else if legend && layer}
	<div class="atlas" class:brief>
		{#if !brief}<p class="title">{t.ui(legend.title as UiKey)}</p>{/if}
		<div class="classes" role="img" aria-label={t.ui('atlas.legend')}>
			{#each legend.classes as { colour, from }, k (k)}
				<span class="class">
					<i style:background={colour}></i>
					<small>{from === null ? '' : tick(from, k === legend.classes.length - 1)}</small>
				</span>
			{/each}
		</div>
		<!-- What the image says, in words. -->
		<ul class="visually-hidden">
			{#each legend.classes as { from }, k (k)}
				<li>
					{from === null
						? t.ui('atlas.below', { value: tick(legend.stops[0]!, true) })
						: t.ui('atlas.from', { value: tick(from, true) })}
				</li>
			{/each}
		</ul>
		<div class="missing">
			{#if few}<span><i class="few"></i>{t.ui(legend.few as UiKey)}</span>{/if}
			<span><i class="none"></i>{t.ui(legend.none as UiKey)}</span>
		</div>
		{#if years && choose && !brief}
			{@render slider(years.first, years.last, choose)}
		{/if}
		{#if !brief}
			{#if layer.legend.note && id !== 'ipv6'}<p class="note">{t.ui(layer.legend.note as UiKey)}</p>{/if}
			<p class="note small">
				<!-- The note of the speeds names their source already. -->
				{#if source && !layer.legend.note?.startsWith('atlas.speed')}
					{t.ui('atlas.source', { source: t.ui(source) })}.
				{/if}
				{t.ui('atlas.license', { period: period ?? '', license: layer.license.split(' (')[0]! })}.
				<a href="#divide-atlas">{t.ui('atlas.notes')}</a>
			</p>
		{:else}
			<p class="note small">
				{period}{#if source}, {t.ui(source)}{/if}
			</p>
		{/if}
	</div>
{/if}

<style>
	.atlas {
		max-width: 250px;
		font-size: 12.5px;
		color: var(--ink-2);
	}
	.title {
		margin: 0 0 4px;
		line-height: 1.4;
		text-wrap: pretty;
	}
	.classes {
		display: flex;
	}
	.class {
		display: grid;
		width: 36px;
	}
	.class i {
		display: block;
		height: 8px;
	}
	.class small {
		/* The number stands at the boundary where its class begins. */
		margin-inline-start: -2px;
		min-height: 1.5em;
		font: 400 10.5px/1.5 var(--mono);
		white-space: nowrap;
	}
	.missing {
		display: flex;
		flex-wrap: wrap;
		column-gap: 12px;
		margin-top: 1px;
	}
	.missing span {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}
	.missing i {
		width: 12px;
		height: 9px;
		border: 1px solid color-mix(in srgb, var(--ink) 25%, transparent);
	}
	/* As the drawing shows them: dots for too few, lines for none. */
	.few {
		background: radial-gradient(
				circle,
				color-mix(in srgb, var(--ink) 55%, transparent) 0.8px,
				transparent 1.2px
			)
			0 0 / 3.5px 3.5px;
	}
	.none {
		background: repeating-linear-gradient(
			135deg,
			color-mix(in srgb, var(--ink) 50%, transparent) 0 0.8px,
			transparent 0.8px 3.2px
		);
	}
	.note {
		max-width: 250px;
		margin: 4px 0 0;
		line-height: 1.4;
		text-wrap: pretty;
	}
	.small {
		font-size: 11.5px;
	}
	.note a {
		color: var(--data);
		text-underline-offset: 3px;
		white-space: nowrap;
	}
	.years {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-top: 4px;
	}
	.years button {
		min-height: 28px;
		font-size: 12.5px;
		color: var(--ink-2);
	}
	.years [aria-pressed='true'] {
		color: var(--ink);
		text-decoration: underline;
		text-underline-offset: 5px;
	}
	.years input {
		flex: 1;
		min-width: 0;
		accent-color: var(--data);
	}
	.years output {
		min-width: 4ch;
		font: 400 12.5px var(--mono);
		color: var(--ink);
	}
	.brief {
		max-width: none;
	}
	.brief .note {
		margin-top: 0;
	}
	@media (pointer: coarse) {
		.years button {
			min-height: 44px;
		}
	}
</style>
