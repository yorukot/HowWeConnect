<script lang="ts">
	import { HDD, HDD_YEAR } from '../physics/facts';
	import type { Status } from '../engine/experience';
	import { type LiveFeed, useTranslator } from './context';
	import { sentencesEnd } from './sentences';

	const { status, feed }: { status: Status; feed: LiveFeed } = $props();
	const t = useTranslator();
	let count: HTMLElement | undefined = $state();
	let height: HTMLElement | undefined = $state();
	/** Where the last sentence ends. Longer ones push the numbers down. */
	let text = $state(0);
	let width = $state(0);
	$effect(() => {
		void status.cues;
		void width;
		text = sentencesEnd();
	});

	$effect(() =>
		feed.read((live) => {
			if (!count || !height || !status.readout) return;
			const n = Math.min(HDD_YEAR, Math.floor(10 ** live.drives * (1 + 1e-12) + 1e-6));
			const number = t.format.number(n);
			if (count.textContent !== number) {
				count.textContent = number;
				height.textContent = t.format.length(n * HDD.height);
			}
		})
	);
</script>

<svelte:window bind:innerWidth={width} />

<dl class="readout" style:--text="{Math.round(text)}px" class:on={status.readout} aria-hidden="true">
	<div>
		<dt>{t.ui('readout.drives')}</dt>
		<dd bind:this={count}></dd>
	</div>
	<div>
		<dt>{t.ui('readout.height')}</dt>
		<dd bind:this={height}></dd>
	</div>
</dl>

<style>
	.readout {
		position: absolute;
		inset-inline-start: var(--edge-l);
		top: max(clamp(112px, 23vh, 260px) + clamp(150px, 13vw, 210px), var(--text) + 20px);
		margin: 0;
		display: grid;
		gap: 14px;
		opacity: 0;
		visibility: hidden;
		transition:
			opacity 0.5s var(--ease),
			top 0.4s var(--ease),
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
		font: var(--display-weight) 21px/1.25 var(--serif);
		font-variant-numeric: tabular-nums;
		letter-spacing: -0.02em;
		min-height: 1.25em;
	}
	@media (max-aspect-ratio: 95/100) {
		.readout {
			top: max(var(--edge-t) + 66px + clamp(120px, 32vw, 200px), var(--text) + 16px);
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
			bottom: calc(var(--edge-b) + 69px);
			display: flex;
			gap: 28px;
		}
		dd {
			font-size: 16px;
		}
	}
	/* On a large screen the picture grows, and the words in it grow with it. */
	@media (min-width: 1800px) and (min-height: 950px) {
		dt {
			font-size: 15px;
		}
		dd {
			font-size: 24px;
		}
	}
</style>
