<script lang="ts">
	import { HDD, HDD_COUNT, USB, USB_COUNT } from '../physics/facts';
	import type { Status } from '../engine/experience';
	import { type LiveFeed, useTranslator } from './context';

	const { status, feed }: { status: Status; feed: LiveFeed } = $props();
	const t = useTranslator();
	let count: HTMLElement | undefined = $state();
	let length: HTMLElement | undefined = $state();
	/** Keeps its last kind while fading out. */
	let kind = $state<'stack' | 'chain'>('stack');
	$effect(() => {
		if (status.readout) kind = status.readout;
	});

	$effect(() => {
		const stack = kind === 'stack';
		const size = stack ? HDD.height : USB.length;
		const all = stack ? HDD_COUNT : USB_COUNT;
		return feed.read((live) => {
			if (!count || !length || !status.readout) return;
			const n = Math.min(all, Math.floor(10 ** (stack ? live.drives : live.sticks) * (1 + 1e-12) + 1e-6));
			const number = t.format.number(n);
			if (count.textContent !== number) {
				count.textContent = number;
				length.textContent = t.format.length(n * size);
			}
		});
	});
</script>

<dl class="readout" class:on={status.readout !== ''} aria-hidden="true">
	<div>
		<dt>{t.ui(kind === 'stack' ? 'readout.drives' : 'readout.sticks')}</dt>
		<dd bind:this={count}></dd>
	</div>
	<div>
		<dt>{t.ui(kind === 'stack' ? 'readout.height' : 'readout.length')}</dt>
		<dd bind:this={length}></dd>
	</div>
</dl>

<style>
	.readout {
		position: absolute;
		inset-inline-start: var(--edge-l);
		top: calc(clamp(112px, 23vh, 260px) + clamp(150px, 13vw, 210px));
		margin: 0;
		display: grid;
		gap: 14px;
		opacity: 0;
		visibility: hidden;
		transition:
			opacity 0.5s var(--ease),
			visibility 0s 0.5s;
		pointer-events: none;
		text-shadow: 0 0 8px var(--paper);
	}
	.on {
		opacity: 1;
		visibility: visible;
		transition-delay: 0s;
	}
	dt {
		font-size: 13px;
		line-height: 1.3;
		color: var(--ink-2);
	}
	dd {
		margin: 2px 0 0;
		font: 400 21px/1.25 var(--mono);
		font-variant-numeric: tabular-nums;
		letter-spacing: -0.02em;
		min-height: 1.25em;
	}
	@media (max-aspect-ratio: 95/100) {
		.readout {
			top: calc(var(--edge-t) + 66px + clamp(120px, 32vw, 200px));
			display: flex;
			gap: 26px;
		}
		dd {
			font-size: clamp(16px, 4.4vw, 21px);
		}
	}
	@media (max-height: 480px) and (min-aspect-ratio: 95/100) {
		.readout {
			top: auto;
			bottom: calc(var(--edge-b) + 58px);
			display: flex;
			gap: 28px;
		}
		dd {
			font-size: 16px;
		}
	}
</style>
