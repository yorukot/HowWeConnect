<script lang="ts">
	import type { Experience } from '../engine/experience';
	import { type LiveFeed, useTranslator } from './context';
	import Icon from './Icon.svelte';

	const {
		feed,
		tour,
		buttons,
		part
	}: { feed: LiveFeed; tour: Experience; buttons: boolean; part: string | null } = $props();
	const t = useTranslator();
	let bar: HTMLElement | undefined = $state();
	let text: HTMLElement | undefined = $state();
	/** Metres in a pixel between which coasts, streets or cables from OpenStreetMap can be seen. */
	const MAP = [1.5, 40_000] as const;
	let onMap = $state(false);

	$effect(() =>
		feed.read(({ metresPerPixel, earth }) => {
			if (!bar || !text) return;
			onMap = earth && metresPerPixel > MAP[0] && metresPerPixel < MAP[1];
			bar.parentElement!.style.visibility = metresPerPixel > 0 ? '' : 'hidden';
			if (!(metresPerPixel > 0)) return;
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

<!-- The licence asks for this beside the map. It leaves after a while; the notes have all credits. -->
{#if onMap}
	{#key part}
		<a
			class="credit"
			class:up={buttons}
			href="https://www.openstreetmap.org/copyright"
			target="_blank"
			rel="noopener"
		>
			{t.ui('scale.credit')}
		</a>
	{/key}
{/if}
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
		font: 400 12px/1 var(--sans);
		color: var(--ink-2);
	}
	.credit {
		position: absolute;
		inset-inline-end: var(--edge-r);
		bottom: calc(var(--edge-b) + 38px);
		/* As high as a finger needs; most of it above, where nothing else is. */
		padding-block: 22px 6px;
		font-size: 11.5px;
		line-height: 1.4;
		color: var(--ink-2);
		text-decoration: none;
		text-shadow: 0 0 5px var(--paper);
		animation: leave 10s forwards;
	}
	.credit:hover {
		color: var(--data);
	}
	.credit:focus-visible {
		opacity: 1;
	}
	@keyframes leave {
		0%,
		92% {
			opacity: 1;
			visibility: visible;
		}
		100% {
			opacity: 0;
			visibility: hidden;
		}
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
	/* The line of the parts is as wide as the window there. */
	/* In the tour, above the line of its parts, which can reach this corner at any width. */
	.credit:not(.up) {
		bottom: calc(var(--edge-b) + 68px);
	}
	@media (pointer: coarse) {
		.credit:not(.up) {
			bottom: calc(var(--edge-b) + 80px);
		}
	}
	@media (max-width: 700px) {
		button {
			display: none;
		}
		/* Never in the way of a finger. */
		.credit {
			pointer-events: none;
		}
		.credit.up {
			bottom: calc(var(--edge-b) + 82px);
		}
		.scale:has(button) {
			bottom: calc(var(--edge-b) + 42px);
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
