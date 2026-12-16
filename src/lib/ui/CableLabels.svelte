<script lang="ts">
	import type { CableDetail } from '../engine/details';
	import type { LiveFeed } from './context';
	import { labelBox, layoutLabels, type Side } from './labels';

	const { feed, detail, column }: { feed: LiveFeed; detail: CableDetail; column: HTMLElement | undefined } =
		$props();

	/** The end points first, then the others: when space is short these are the ones to keep. */
	const order = $derived(
		detail.landings
			.map((_, i) => i)
			.sort((a, b) => Number(isEnd(b, detail)) - Number(isEnd(a, detail)) || a - b)
	);
	const isEnd = (i: number, d: CableDetail) => i === 0 || i === d.landings.length - 1;
	const elements: HTMLElement[] = $state([]);
	let sizes: { width: number; height: number }[] = [];
	let sides: (Side | null)[] = [];

	$effect(() => {
		sizes = elements.map((el) => ({ width: el.offsetWidth, height: el.offsetHeight }));
		sides = elements.map(() => null);
		const portrait = innerWidth / innerHeight < 0.95;
		const text = column?.getBoundingClientRect();
		const bounds = {
			left: portrait || !text ? 8 : text.right - 24,
			top: 8,
			right: innerWidth - (innerWidth > 700 ? 136 : 8),
			bottom: portrait && text ? text.top + 24 : innerHeight - 64
		};
		return feed.read((live) => {
			if (live.landings.length !== detail.landings.length) return;
			const chosen = layoutLabels(
				order.map((i) => {
					const mark = live.landings[i]!;
					return mark.visible ? { x: mark.x, y: mark.y, ...sizes[i]!, side: sides[i]! } : null;
				}),
				bounds
			);
			order.forEach((i, k) => {
				const el = elements[i];
				if (!el) return;
				const side = chosen[k]!;
				sides[i] = side;
				el.style.opacity = side ? '1' : '0';
				if (!side) return;
				const { left, top } = labelBox({ ...live.landings[i]!, ...sizes[i]!, side }, side);
				el.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
			});
		});
	});
</script>

<!-- The same names are in the list of landings. -->
<div class="labels" aria-hidden="true">
	{#each detail.landings as [place], i (i)}
		<span bind:this={elements[i]} style="opacity: 0">{place.split(',')[0]}</span>
	{/each}
</div>

<style>
	.labels {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
	}
	span {
		position: absolute;
		top: 0;
		left: 0;
		font-size: 12.5px;
		line-height: 1.3;
		white-space: nowrap;
		transition: opacity 0.25s;
		text-shadow:
			0 0 3px var(--paper),
			0 0 3px var(--paper),
			0 0 6px var(--paper);
	}
</style>
