<script lang="ts">
	/**
	 * A scale of depth at the edge of the picture. It is linear and stands still, so that the height
	 * of the ocean can be seen; a mark travels down it with the camera. A number of the scale makes way
	 * while the mark is beside it.
	 */
	import ocean from '../data/ocean.json';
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
	const ticks: HTMLElement[] = $state([]);

	/** Some daylight can still be detected down to this depth. */
	const LAST_LIGHT = ocean.figures['daylight-gone'].value;
	/** Least distance in pixels between the mark and a number of the scale. */
	const APART = 20;
	/** Share of the way down from which the ground comes into the light, and needs the room of that remark. */
	const GROUND = 0.94;
	/** The camera hangs a little over the ground; when it has arrived, the mark stands at its depth. */
	const ARRIVED = 3;

	$effect(() => {
		const { top, bottom, deepest, marks } = scale;
		return feed.read(({ measures }) => {
			let { depth } = measures;
			const any = typeof depth === 'number';
			if (shown !== any) shown = any;
			if (typeof depth !== 'number' || !mark || !value || !passed) return;
			if (deepest - depth < ARRIVED) depth = deepest;
			const share = saturate(depth / deepest);
			mark.style.transform = `translateY(${(share * (bottom - top)).toFixed(1)}px)`;
			passed.style.transform = `scaleY(${share.toFixed(4)})`;
			const y = top + share * (bottom - top);
			marks.forEach((m, i) => {
				const away = Math.abs(m.y - y) < APART;
				const el = ticks[i];
				if (el && el.classList.contains('away') !== away) el.classList.toggle('away', away);
				if (el) el.classList.toggle('reached', depth >= m.depth && share < GROUND);
			});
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
	{#each scale.marks as { depth, y, named }, i (depth)}
		<span class="tick" class:named style:top="{y - scale.top}px" bind:this={ticks[i]}>
			{#if named}<span>
					{#if depth === LAST_LIGHT}<em>{t.ui('depth.light')}</em>{/if}
					{t.format.number(Math.round(depth))}
				</span>{/if}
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
		font: 400 12px/1 var(--sans);
		font-variant-numeric: tabular-nums;
		color: var(--ink-2);
	}
	/* On the blue just below the surface dark numbers could not be read, so it waits for the light ones. */
	:global(.scene.deep) .on {
		opacity: 1;
	}
	.depth::before {
		content: '';
		position: absolute;
		/* From the top of the window to its bottom: a piece of it would look like a stain in the water. */
		inset-block: -100vh;
		right: calc(-2px - var(--edge-r));
		width: calc(var(--edge-r) + 170px);
		background: linear-gradient(to left, rgb(8 18 24 / 0.68) 24%, rgb(8 18 24 / 0.3) 58%, rgb(8 18 24 / 0));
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
	.tick > span {
		transition: opacity 0.25s;
	}
	.tick:global(.away) > span {
		opacity: 0;
	}
	/* It says something only when the camera has come there. */
	em {
		margin-right: 0.7em;
		font-family: var(--sans);
		font-style: normal;
		opacity: 0;
		transition: opacity 0.8s;
	}
	.tick:global(.reached) em {
		opacity: 1;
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
