<script lang="ts">
	import type { Experience, Status } from '../engine/experience';
	import { wallClock } from '../earth/home';
	import {
		EARTH_LAYERS,
		type EarthLayer,
		isOn,
		type LayerSet,
		onIn,
		readChoices,
		switching
	} from '../earth/layers';
	import AtlasLegend from './AtlasLegend.svelte';
	import { legendParams } from '../earth/legend';
	import { type LiveFeed, useTranslator } from './context';
	import SkyClock from './SkyClock.svelte';

	/**
	 * The switches of the Earth home, and under each layer that is on what its marks mean. On a tall
	 * screen the switches stand below the globe and the meanings above it: `part` says which of the two
	 * this is. Each is complete where it is shown, and not there where it is not.
	 */
	let {
		status,
		tour,
		feed,
		part = 'switches',
		search = () => {},
		list = $bindable(),
		seek = $bindable()
	}: {
		status: Status;
		tour: Experience;
		feed: LiveFeed;
		part?: 'switches' | 'meanings';
		/** Opens the list of what a layer shows, by the id of the layer. */
		search?: (id: string) => void;
		/** The button that opens the list of cables, to which the keyboard returns from one cable. */
		list?: HTMLButtonElement | undefined;
		/** The button that opens the list of satellites, to which the keyboard returns from one satellite. */
		seek?: HTMLButtonElement | undefined;
	} = $props();
	const t = useTranslator();
	const f = t.format;

	const chosen = $derived(readChoices(status.choices));
	const on = $derived(onIn(chosen));
	const overlays = EARTH_LAYERS.filter(({ kind }) => kind === 'overlay');
	const sets: readonly {
		set: LayerSet;
		members: EarthLayer[];
		groups: { group: EarthLayer['group']; members: EarthLayer[] }[];
	}[] = [...new Map(EARTH_LAYERS.flatMap(({ set }) => (set ? [[set.id, set] as const] : []))).values()].map(
		(set) => {
			const members = EARTH_LAYERS.filter((layer) => layer.set?.id === set.id);
			// The colourings of a set under their headings, in their order.
			const groups = [...new Set(members.map((layer) => layer.group))].map((group) => ({
				group,
				members: members.filter((layer) => layer.group === group)
			}));
			return { set, members, groups };
		}
	);

	/** The light of now says when now is. */
	let now = $state(wallClock.now());
	$effect(() => {
		const timer = setInterval(() => (now = wallClock.now()), 15_000);
		return () => clearInterval(timer);
	});

	const lit = $derived(EARTH_LAYERS.filter((layer) => layer.legend && isOn(chosen, layer)));
	/** Above the globe of a tall screen there is room for two notes; more are said in one line each. */
	const brief = $derived(part === 'meanings' && lit.length > 2);
	const meaning = (layer: EarthLayer) => {
		const legend = layer.legend?.(on);
		const key = (brief && legend?.brief) || legend?.note;
		const note = key && t.ui(key, legendParams(key, f, now));
		return { note, ramp: legend?.ramp, atlas: legend?.atlas, years: legend?.years };
	};
	const pickFrom = (set: LayerSet, members: EarthLayer[], index: number) => {
		const layer = members[index - 1];
		tour.choose(...(layer ? switching(layer, true) : ([set.id, 0] as const)));
	};
	const flip = (layer: EarthLayer) => tour.choose(...switching(layer, !isOn(chosen, layer)));
</script>

{#snippet legend(layer: EarthLayer)}
	{@const { note, ramp, atlas, years } = meaning(layer)}
	{#if note}<p class="note">{note}</p>{/if}
	{#if atlas}
		<AtlasLegend
			id={atlas}
			dark={status.night}
			part={part === 'meanings' ? 'brief' : 'full'}
			{years}
			year={years ? (chosen[years.choice] ?? 0) : 0}
			choose={years && ((year) => tour.choose(years.choice, year))}
		/>
	{/if}
	{#if ramp}
		<div class="ramp">
			<span class="from">{f.unit(ramp.from.value, ramp.from.unit)}</span>
			<i style:background="linear-gradient(to right, {ramp.colours.join(', ')})"></i>
			<span>{f.unit(ramp.to.value, ramp.to.unit)}</span>
			<span class="missing"><i style:background={ramp.missing}></i>{t.ui('layer.missing')}</span>
		</div>
	{/if}
{/snippet}

{#if part === 'meanings'}
	{#if lit.length}
		<div class="meanings" class:brief>
			{#each lit as layer (layer.id)}
				{@render legend(layer)}
			{/each}
		</div>
	{/if}
{:else}
	<section class="layers" aria-label={t.ui('layer.group')} data-testid="layers">
		{#each overlays as layer (layer.id)}
			{@const shown = isOn(chosen, layer)}
			<div class="layer">
				<button
					class="switch"
					role="switch"
					aria-checked={shown}
					data-layer={layer.id}
					onclick={() => flip(layer)}
				>
					<span class="track" aria-hidden="true"></span>{t.ui(layer.name)}
				</button>
				{#if shown}
					{#if layer.legend}<div class="legend">{@render legend(layer)}</div>{/if}
					{#if layer.find && layer.id === 'cables'}
						<button class="find" bind:this={list} onclick={() => search(layer.id)} data-testid="cables">
							{t.ui(layer.find)}
						</button>
					{:else if layer.find && layer.catalog && status.catalog}
						<button
							class="find"
							bind:this={seek}
							onclick={() => search(layer.id)}
							data-testid="find-{layer.id}"
						>
							{t.ui(layer.find)}
						</button>
					{:else if layer.find && !layer.catalog}
						<button class="find" onclick={() => search(layer.id)} data-testid="find-{layer.id}">
							{t.ui(layer.find)}
						</button>
					{/if}
					{#if layer.catalog && status.catalog}
						<div class="time"><SkyClock {status} {tour} {feed} /></div>
					{/if}
				{/if}
			</div>
		{/each}
		{#each sets as { set, members, groups } (set.id)}
			{@const value = chosen[set.id] ?? 0}
			<label class="set" class:empty={!value}>
				<span class="name">{t.ui(set.name)}</span>
				<select
					{value}
					onchange={(e) => pickFrom(set, members, Number(e.currentTarget.value))}
					aria-label={t.ui(set.name)}
					data-set={set.id}
				>
					<option value={0}>{t.ui(set.none)}</option>
					{#each groups as { group, members: listed } (group)}
						{#if group}
							<optgroup label={t.ui(group)}>
								<legend>{t.ui(group)}</legend>
								{#each listed as layer (layer.id)}
									<option value={members.indexOf(layer) + 1}>{t.ui(layer.name)}</option>
								{/each}
							</optgroup>
						{:else}
							{#each listed as layer (layer.id)}
								<option value={members.indexOf(layer) + 1}>{t.ui(layer.name)}</option>
							{/each}
						{/if}
					{/each}
				</select>
			</label>
			{#each members.filter((layer) => isOn(chosen, layer)) as layer (layer.id)}
				{@const years = layer.legend?.(on).years}
				<div class="legend">{@render legend(layer)}</div>
				{#if layer.find}
					<button class="find" onclick={() => search(layer.id)} data-testid="find-countries">
						{t.ui(layer.find)}
					</button>
				{/if}
				{#if years}
					<!-- On a tall screen the slider stands with the switches; its legend is above the globe. -->
					<div class="only-tall">
						<AtlasLegend
							id={layer.legend?.(on).atlas ?? 'adoption'}
							part="years"
							{years}
							year={chosen[years.choice] ?? 0}
							choose={(year) => tour.choose(years.choice, year)}
						/>
					</div>
				{/if}
			{/each}
		{/each}
	</section>
{/if}

<style>
	/* Above the question mark, so that the corner of the title stays free for what is counted there. */
	.layers {
		position: absolute;
		z-index: 2;
		inset-inline-start: var(--edge-l);
		bottom: calc(var(--edge-b) + 54px);
		max-width: 290px;
		display: grid;
		justify-items: start;
		text-shadow: 0 0 6px var(--paper);
		animation: arrive 0.45s var(--ease);
	}
	@keyframes arrive {
		from {
			opacity: 0;
		}
	}
	.layer {
		display: grid;
		justify-items: start;
	}
	button {
		display: inline-flex;
		align-items: center;
		min-height: 32px;
		font-size: 14px;
		color: var(--ink-2);
		white-space: nowrap;
	}
	/* A finger leaves no hover behind. */
	@media (hover: hover) {
		button:hover {
			color: var(--data);
		}
		.find:hover {
			text-decoration: underline;
			text-underline-offset: 3px;
		}
	}
	.switch {
		gap: 9px;
	}
	[aria-checked='true'] {
		color: var(--ink);
	}
	/* A small switch, as the one for playing the tour by itself. */
	.track {
		flex: none;
		position: relative;
		width: 24px;
		height: 13px;
		border: 1.2px solid currentColor;
		border-radius: 7px;
	}
	.track::after {
		content: '';
		position: absolute;
		inset-block: 2px;
		inset-inline-start: 2px;
		width: 6.6px;
		border-radius: 50%;
		background: currentColor;
		transition: translate 0.2s;
	}
	[aria-checked='true'] .track {
		background: var(--ink);
		border-color: var(--ink);
	}
	[aria-checked='true'] .track::after {
		background: var(--paper);
		translate: 11px 0;
	}
	:global([dir='rtl']) [aria-checked='true'] .track::after {
		translate: -11px 0;
	}
	/* What belongs to a layer stands in from the switch, under its name. */
	.legend,
	.find,
	.time {
		margin-inline-start: 33px;
	}
	.find {
		min-height: 28px;
		font-size: 13px;
		color: var(--data);
	}
	.note {
		max-width: 250px;
		margin: 0 0 2px;
		font-size: 12.5px;
		line-height: 1.45;
		color: var(--ink-2);
		text-wrap: pretty;
	}
	.time {
		width: 250px;
		margin-bottom: 4px;
	}
	.time :global(.clock) {
		margin-top: 0;
	}
	.ramp {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		column-gap: 6px;
		font: 400 11.5px/1.6 var(--sans);
		color: var(--ink-2);
	}
	.ramp i {
		display: inline-block;
		width: 90px;
		height: 7px;
	}
	.ramp .missing {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		margin-inline-start: 8px;
		font-family: var(--sans);
	}
	.ramp .missing i {
		width: 9px;
		height: 9px;
	}
	.set {
		display: flex;
		align-items: center;
		column-gap: 9px;
		margin-top: 4px;
		font-size: 14px;
		color: var(--ink-2);
		max-width: 100%;
	}
	.name {
		white-space: nowrap;
	}
	select {
		min-width: 0;
		max-width: 220px;
		min-height: 32px;
		padding: 3px 4px;
		font: 400 13px/1.35 var(--sans);
		color: var(--ink);
		background: transparent;
		border: 0;
		border-bottom: 1px solid var(--rule-strong);
		border-radius: 0;
	}
	select:focus-visible {
		outline: 2px solid var(--data);
		outline-offset: 1px;
	}
	/* Keep the native select, including its keyboard controls and system picker on older browsers. */
	@supports (appearance: base-select) and selector(::picker(select)) {
		.set {
			anchor-name: --layer-set;
		}
		select,
		select::picker(select) {
			appearance: base-select;
		}
		select {
			align-items: center;
			justify-content: space-between;
			gap: 6px;
			min-width: 6em;
			padding-inline-end: 6px;
			text-wrap: balance;
		}
		select::picker-icon {
			content: '';
			flex: none;
			width: 7px;
			height: 7px;
			border: solid currentColor;
			border-width: 0 1.5px 1.5px 0;
			transform: translateY(-2px) rotate(45deg);
		}
		select:open::picker-icon {
			transform: translateY(2px) rotate(225deg);
		}
		select:is(:hover, :open) {
			color: var(--data);
			border-color: currentColor;
		}
		select::picker(select) {
			position-anchor: --layer-set;
			position-area: block-start span-inline-end;
			position-try-fallbacks: flip-block;
			position-try-order: most-block-size;
			width: 288px;
			max-width: calc(100vw - var(--edge-l) - var(--edge-r));
			max-height: calc(100% - 22px);
			margin-block: 6px;
			padding: 6px;
			scroll-padding-block: 6px;
			overscroll-behavior: contain;
			scrollbar-width: thin;
			text-shadow: none;
			color: var(--ink);
			background: var(--paper);
			border: 1px solid var(--rule);
			border-radius: 8px;
			box-shadow:
				0 12px 36px rgb(23 25 24 / 14%),
				0 2px 6px rgb(23 25 24 / 6%);
		}
		optgroup {
			margin-top: 4px;
		}
		legend {
			display: flex;
			align-items: center;
			gap: 10px;
			width: 100%;
			padding: 8px 10px 5px;
			font: 400 12px/1.4 var(--sans);
			letter-spacing: 0.04em;
			color: var(--ink-2);
		}
		legend::after {
			content: '';
			flex: 1;
			height: 1px;
			background: var(--rule);
		}
		option {
			display: flex;
			align-items: center;
			gap: 6px;
			min-height: 34px;
			padding-block: 5px;
			padding-inline: 10px 15px;
			border-radius: 4px;
			font: 400 14px/1.35 var(--sans);
			color: var(--ink);
			background: transparent;
		}
		@media (hover: hover) {
			option:hover {
				background: var(--paper-2);
			}
		}
		option:checked {
			color: var(--data);
			background: color-mix(in srgb, var(--data) 9%, transparent);
		}
		option::checkmark {
			content: '';
			order: 1;
			flex: none;
			margin-inline-start: auto;
			width: 6px;
			height: 11px;
			border: solid currentColor;
			border-width: 0 2px 2px 0;
			transform: translateY(-1px) rotate(45deg);
		}
		option:focus-visible {
			outline: 1px solid var(--data);
			outline-offset: -1px;
		}
		@media (pointer: coarse) {
			option {
				min-height: 44px;
			}
		}
		@media (max-aspect-ratio: 95/100) {
			select::picker(select) {
				position-area: block-start span-all;
				justify-self: center;
				width: 320px;
			}
		}
	}
	.only-tall {
		display: none;
	}
	/* Above the globe on a tall screen, where the sentence about the place stood. */
	.meanings {
		display: none;
		max-width: 46ch;
		margin-top: 2px;
		text-shadow: 0 0 6px var(--paper);
	}
	.meanings .note {
		max-width: none;
		margin-bottom: 4px;
		font-size: 13px;
	}
	.meanings.brief .note {
		margin-bottom: 1px;
		font-size: 12.5px;
		line-height: 1.4;
	}
	@media (pointer: coarse) {
		button {
			min-height: 44px;
		}
	}
	/* A low window: closer lines, and the moment without its slider, which the column of a satellite has. */
	@media (max-height: 800px) and (min-aspect-ratio: 95/100) and (pointer: fine) {
		button {
			min-height: 28px;
		}
		.find {
			min-height: 24px;
		}
		.note {
			line-height: 1.35;
		}
		.time :global(.paces button) {
			min-height: 28px;
		}
		.time :global(input) {
			display: none;
		}
	}
	/* A phone on its side has room for the names only. */
	@media (max-height: 520px) and (min-aspect-ratio: 95/100) {
		.legend {
			display: none;
		}
		.layers {
			bottom: calc(var(--edge-b) + 44px);
		}
	}
	/* On tall screens the switches are one block below the globe, whose meanings stand above it. */
	@media (max-aspect-ratio: 95/100) {
		.meanings {
			display: block;
		}
		.layers {
			inset-inline-end: var(--edge-r);
			bottom: calc(var(--edge-b) + 98px);
			max-width: none;
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			column-gap: 16px;
		}
		.layer {
			display: contents;
		}
		.legend {
			display: none;
		}
		.only-tall {
			display: block;
			flex-basis: 100%;
		}
		button,
		select {
			min-height: 44px;
		}
		.set {
			margin-top: 0;
		}
		/* With no layer selected, "None" alone would not say what can be chosen. */
		.set:not(.empty) .name {
			display: none;
		}
		.find {
			margin-inline-start: -6px;
		}
		.time {
			order: -1;
			flex-basis: 100%;
			width: auto;
			margin: 0;
			/* It may stand over the lowest satellites of the cloud. */
			text-shadow:
				0 0 3px var(--paper),
				0 0 6px var(--paper),
				0 0 10px var(--paper);
		}
		/* The moment and its speeds only: the globe needs the height. The column of a satellite has the slider. */
		.time :global(input) {
			display: none;
		}
	}
	/* On the narrowest phones they still share one line. */
	@media (max-aspect-ratio: 95/100) and (max-width: 380px) {
		.time :global(.moment) {
			font-size: 12px;
		}
		.time :global(.paces button) {
			min-width: 28px;
		}
	}
</style>
