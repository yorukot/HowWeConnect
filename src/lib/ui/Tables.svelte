<script lang="ts">
	import type { Experience, Status } from '../engine/experience';
	import type { UnitGroup } from '../stats/plate';
	import type { Look } from '../tour/looks';
	import { useTranslator } from './context';
	import Icon from './Icon.svelte';
	import { panelOf } from './tables';

	const { status, tour, look, reduced }: { status: Status; tour: Experience; look: Look; reduced: boolean } =
		$props();
	const t = useTranslator();
	const panel = $derived(panelOf(t, look));
	const focus = $derived(look.focus?.[0]);

	let rows: HTMLElement | undefined = $state();
	let height = $state(0);
	let more = $state(false);
	/** Rows below the edge have to announce themselves: the last one in sight fades. */
	const measure = () =>
		(more = rows !== undefined && rows.scrollHeight - rows.scrollTop - rows.clientHeight > 4);
	$effect(() => {
		void [panel, focus, height];
		measure();
	});

	const pickOut = (id: string | null) =>
		tour.look({ ...look, focus: id === null || id === focus ? [] : [id] });
	const inspect = () => {
		const groups = tour.groups;
		const group: UnitGroup | undefined = groups.find((g) => g.id === focus) ?? groups[0];
		if (group) tour.inspect(group);
	};
	function keys(e: KeyboardEvent) {
		if (e.key !== 'Escape' || !focus) return;
		e.stopPropagation();
		e.preventDefault();
		pickOut(null);
	}
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section class="column" aria-label={t.ui(panel.title)} onkeydown={keys} data-testid="tables">
	<div class="choice" role="group" aria-label={t.ui(panel.asks)}>
		{#each panel.tables as { label, on, look } (label)}
			<button aria-pressed={on} onclick={() => tour.look(look)}>{t.ui(label)}</button>
		{/each}
	</div>
	{#if panel.variants.length > 1}
		<div class="choice small" role="group" aria-label={t.ui(panel.differ)}>
			{#each panel.variants as { label, on, look } (label)}
				<button aria-pressed={on} onclick={() => tour.look(look)}>{t.ui(label)}</button>
			{/each}
		</div>
	{/if}
	{#if panel.about}<p class="about">{panel.about}</p>{/if}
	{#if panel.rows.length}
		<div class="rows" class:more bind:this={rows} bind:clientHeight={height} onscroll={measure}>
			<table>
				<caption class="visually-hidden">
					{[...panel.tables, ...panel.variants]
						.filter((o) => o.on)
						.map((o) => `${t.ui(o.label)}. `)
						.join('')}{t.ui(panel.caption)}
				</caption>
				<thead class:visually-hidden={panel.columns.length < 2}>
					<tr>
						<th scope="col"><span class="visually-hidden">{t.ui('table.group')}</span></th>
						{#each panel.columns as { id, label } (id)}<th scope="col">{t.ui(label)}</th>{/each}
					</tr>
				</thead>
				<tbody>
					{#each panel.rows as { id, name, apps, shares, printed, notes } (id)}
						<tr class:chosen={focus === id} class:rest={focus !== undefined && focus !== id}>
							<th scope="row">
								{#if panel.pick}
									<button aria-pressed={focus === id} onclick={() => pickOut(id)}>{name}</button>
								{:else}
									<span>{name}</span>
								{/if}
								{#if focus === id || !panel.pick}
									{#each notes as line (line)}<p>{line}</p>{/each}
								{:else if apps && apps !== name}
									<p>{apps}</p>
								{/if}
							</th>
							{#each shares as share, i (i)}
								<td title={share === null ? t.ui(panel.unlisted) : undefined}>
									<span aria-hidden={share === null}>{printed[i]}</span>
									{#if share === null}<span class="visually-hidden">{t.ui(panel.unlisted)}</span>{/if}
								</td>
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
	<div class="tools">
		{#if panel.pick}
			{#if !reduced}
				<button onclick={tour.regroup} disabled={status.flying}>
					<Icon name="replay" />{t.ui('table.regroup')}
				</button>
			{/if}
			<button onclick={inspect}>{t.ui('table.inspect')}</button>
		{/if}
		<button onclick={tour.recompose}>{t.ui(panel.whole)}</button>
	</div>
</section>

<style>
	.column {
		position: absolute;
		z-index: 1;
		inset-block: 0;
		inset-inline-start: 0;
		width: 372px;
		padding: clamp(96px, 15vh, 150px) 48px 76px var(--edge-l);
		display: flex;
		flex-direction: column;
		animation: arrive 0.45s var(--ease);
		pointer-events: none;
		text-shadow: 0 0 6px var(--paper);
	}
	/* Only the rows give way where there is little room, however long the words above them are. */
	.column > * {
		pointer-events: auto;
		flex: none;
	}
	@keyframes arrive {
		from {
			opacity: 0;
		}
	}
	.choice {
		display: flex;
		flex-wrap: wrap;
		column-gap: 14px;
	}
	.choice button {
		min-height: 40px;
		font-size: 14px;
		color: var(--ink-2);
		white-space: nowrap;
		border-bottom: 1px solid transparent;
	}
	.choice.small {
		margin-top: -4px;
		min-height: 36px;
	}
	.choice.small button {
		min-height: 36px;
		font-size: 13px;
	}
	.choice button:hover {
		color: var(--data);
	}
	.choice [aria-pressed='true'] {
		color: var(--ink);
		text-decoration: underline;
		text-decoration-thickness: 1px;
		text-underline-offset: 6px;
	}
	.column > .rows {
		flex: 0 1 auto;
		min-height: 96px;
	}
	.rows {
		margin-top: 10px;
		overflow-y: auto;
		overscroll-behavior: contain;
		scrollbar-width: thin;
		scrollbar-color: var(--rule) transparent;
		padding-bottom: 16px;
	}
	.more {
		mask-image: linear-gradient(to top, transparent, black 44px);
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 14px;
	}
	th {
		font-weight: 400;
		text-align: start;
		padding: 0;
		vertical-align: top;
	}
	thead th {
		font-size: 12px;
		color: var(--ink-2);
		text-align: end;
		padding: 2px 0 4px 10px;
	}
	th button,
	th > span:not(:global(.visually-hidden)) {
		display: flex;
		align-items: center;
		min-height: 31px;
		text-align: start;
		width: 100%;
		/* Long words of other languages give way, not the columns of numbers. */
		overflow-wrap: anywhere;
	}
	.about {
		margin: 2px 0 4px;
		max-width: 300px;
		font-size: 13px;
		line-height: 1.45;
		text-wrap: balance;
		color: var(--ink-2);
	}
	th p {
		margin: -3px 0 8px;
		font-size: 12.5px;
		line-height: 1.45;
		text-wrap: balance;
		color: var(--ink-2);
	}
	td {
		width: 4.6em;
		text-align: end;
		vertical-align: top;
		font: 400 13px/31px var(--sans);
		font-variant-numeric: tabular-nums;
	}
	.rest {
		color: var(--ink-2);
	}
	.chosen button,
	.chosen td {
		color: var(--data);
	}
	th button:hover {
		color: var(--data);
	}
	.tools {
		display: flex;
		width: max-content;
		/* As wide as the space that the names in the picture leave (`bounds` in Tags.svelte). */
		max-width: calc(326px - var(--edge-l));
		flex-wrap: wrap;
		column-gap: 18px;
		margin-top: 6px;
	}
	.tools button {
		min-height: 40px;
		display: inline-flex;
		align-items: center;
		gap: 4px;
		font-size: 13px;
		color: var(--ink-2);
	}
	.tools button:hover:not(:disabled) {
		color: var(--data);
	}
	@media (max-aspect-ratio: 95/100) {
		.column {
			inset-block: auto 0;
			inset-inline: 0;
			width: auto;
			height: 47dvh;
			padding: 30px var(--edge-r) calc(var(--edge-b) + 50px) var(--edge-l);
		}
		.tools {
			max-width: 100%;
		}
		.choice,
		.choice.small,
		.choice button,
		.choice.small button,
		.tools button {
			min-height: 44px;
		}
		.choice.small {
			margin-top: -14px;
		}
		.rows {
			margin-top: 0;
		}
		th button,
		th > span:not(:global(.visually-hidden)) {
			min-height: 44px;
		}
		td {
			line-height: 44px;
		}
	}
	@media (max-height: 520px) and (min-aspect-ratio: 95/100) {
		.column {
			padding-top: 52px;
			padding-bottom: 46px;
			padding-inline-end: 22px;
			width: 330px;
		}
		.tools {
			max-width: calc(298px - var(--edge-l));
			margin-top: 2px;
		}
		.choice {
			column-gap: 10px;
		}
		.choice button,
		.choice.small button,
		.tools button {
			min-height: 32px;
			font-size: 13px;
		}
		.choice.small {
			min-height: 32px;
		}
		.about {
			max-width: none;
		}
		.rows {
			margin-top: 4px;
			padding-bottom: 8px;
		}
		.column > .rows {
			min-height: 62px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.column {
			animation: none;
		}
	}
</style>
