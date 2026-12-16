<script lang="ts">
	import type { Experience } from '../engine/experience';
	import { type LiveFeed, useTranslator } from './context';
	import Icon from './Icon.svelte';

	const { feed, tour, buttons }: { feed: LiveFeed; tour: Experience; buttons: boolean } = $props();
	const t = useTranslator();
	let bar: HTMLElement | undefined = $state();
	let text: HTMLElement | undefined = $state();

	$effect(() =>
		feed.read(({ metresPerPixel }) => {
			if (!bar || !text) return;
			// The longest 1–2–5 length that fits in the space.
			const room = metresPerPixel * 118;
			const decade = 10 ** Math.floor(Math.log10(room));
			const length = room >= 5 * decade ? 5 * decade : room >= 2 * decade ? 2 * decade : decade;
			bar.style.width = `${(length / metresPerPixel).toFixed(1)}px`;
			const label = t.format.round(length);
			if (text.textContent !== label) text.textContent = label;
		})
	);
</script>

<div class="scale">
	{#if buttons}
		<button onclick={() => tour.zoom(0.45)} aria-label={t.ui('explore.zoomOut')}>
			<Icon name="minus" />
		</button>
	{/if}
	<div class="measure" role="img" aria-label={t.ui('scale.label')}>
		<span bind:this={text}></span>
		<i bind:this={bar}></i>
	</div>
	{#if buttons}
		<button onclick={() => tour.zoom(-0.45)} aria-label={t.ui('explore.zoomIn')}><Icon name="plus" /></button>
	{/if}
</div>

<style>
	.scale {
		position: absolute;
		inset-inline-end: calc(var(--edge-r) - 12px);
		bottom: calc(var(--edge-b) - 1px);
		display: flex;
		align-items: center;
	}
	.measure {
		width: 120px;
		margin-inline: 12px;
		display: grid;
		justify-items: end;
		gap: 4px;
		font: 400 12px/1 var(--mono);
		color: var(--ink-2);
	}
	i {
		display: block;
		height: 5px;
		border: 1px solid var(--ink-2);
		border-top: 0;
	}
	button {
		width: 40px;
		height: 44px;
		display: grid;
		place-items: center;
		color: var(--ink-2);
	}
	button:hover {
		color: var(--data);
	}
	.scale:has(button) .measure {
		margin-inline: 4px;
		justify-items: center;
	}
	@media (max-width: 700px) {
		button {
			display: none;
		}
		.measure {
			width: 70px;
			margin-inline: 12px;
			font-size: 11px;
		}
		.scale,
		.scale:has(button) .measure {
			justify-items: end;
		}
		i {
			max-width: 78px;
		}
	}
</style>
