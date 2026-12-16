<script lang="ts">
	/**
	 * A scale of depth at the edge of the picture. It is linear and stands still, so that the height
	 * of the ocean can be seen; a mark travels down it with the camera.
	 */
	import { depthScale } from '../ocean/descent';
	import { makeFrame } from '../tour/frame';
	import { saturate } from '../world/math';
	import { type LiveFeed, useTranslator } from './context';

	const { feed, width, height }: { feed: LiveFeed; width: number; height: number } = $props();
	const t = useTranslator();
	const frame = $derived(makeFrame(width, height));
	/** The marks do not depend on where the camera is. */
	const scale = $derived(depthScale(frame, 0));
	let shown = $state(false);
	let mark: HTMLElement | undefined = $state();
	let value: HTMLElement | undefined = $state();
	let passed: HTMLElement | undefined = $state();

	$effect(() => {
		const { top, bottom, deepest } = scale;
		return feed.read(({ measures: { depth } }) => {
			const any = typeof depth === 'number';
			if (shown !== any) shown = any;
			if (!any || !mark || !value || !passed) return;
			const share = saturate(depth / deepest);
			mark.style.transform = `translateY(${(share * (bottom - top)).toFixed(1)}px)`;
			passed.style.transform = `scaleY(${share.toFixed(4)})`;
			const text = t.format.unit(Math.max(0, Math.round(depth)), 'meter');
			if (value.textContent !== text) value.textContent = text;
		});
	});
</script>

<div
	class="depth"
	class:on={shown}
	aria-hidden="true"
	style:top="{scale.top}px"
	style:height="{scale.bottom - scale.top}px"
	data-testid="depth"
>
	<i class="line"></i>
	<i class="line passed" bind:this={passed}></i>
	{#each scale.marks as { depth, y, named } (depth)}
		<span class="tick" class:named style:top="{y - scale.top}px">
			{#if named}{t.format.number(Math.round(depth))}{/if}
		</span>
	{/each}
	<b bind:this={mark}><span bind:this={value}></span></b>
</div>

<style>
	.depth {
		position: absolute;
		inset-inline-end: calc(var(--edge-r) + 2px);
		width: 1px;
		opacity: 0;
		transition: opacity 0.6s var(--ease);
		pointer-events: none;
		font: 400 12px/1 var(--mono);
		font-variant-numeric: tabular-nums;
		color: var(--ink-2);
	}
	.on {
		opacity: 1;
	}
	.line {
		position: absolute;
		inset: 0;
		background: var(--rule-strong);
	}
	.passed {
		background: var(--ink);
		width: 2px;
		left: -0.5px;
		transform-origin: top;
		transform: scaleY(0);
	}
	.tick {
		position: absolute;
		right: 10px;
		transform: translateY(-50%);
		white-space: nowrap;
	}
	.tick::after {
		content: '';
		position: absolute;
		right: -10px;
		top: 50%;
		width: 5px;
		height: 1px;
		background: var(--rule-strong);
	}
	.tick.named::after {
		width: 7px;
	}
	b {
		position: absolute;
		top: 0;
		left: 0;
		font-weight: 400;
		color: var(--ink);
	}
	/* The depth of the camera, left of the numbers of the scale. */
	b::before {
		content: '';
		position: absolute;
		right: -4px;
		top: -0.5px;
		width: 58px;
		height: 1px;
		background: var(--ink);
	}
	b span {
		position: absolute;
		right: 62px;
		top: 0;
		transform: translateY(-50%);
		font-size: 17px;
		letter-spacing: -0.02em;
		white-space: nowrap;
	}
</style>
