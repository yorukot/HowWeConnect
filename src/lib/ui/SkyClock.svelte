<script lang="ts">
	import type { Experience, Status } from '../engine/experience';
	import { PACES } from '../space/watch';
	import { type LiveFeed, useTranslator } from './context';

	/** The calculated time in the views of the satellites: which moment is on show, and how it runs. */
	const {
		status,
		tour,
		feed,
		line = false
	}: {
		status: Status;
		tour: Experience;
		feed: LiveFeed;
		/** The moment and the speeds side by side, as a line of time below the picture. */
		line?: boolean;
	} = $props();
	const t = useTranslator();
	const f = t.format;

	let text: HTMLElement | undefined = $state();
	let slider: HTMLInputElement | undefined = $state();
	const catalogue = $derived(status.waiting ? null : tour.catalogue);

	$effect(() => {
		const about = catalogue;
		if (!about) return;
		let shown = NaN;
		return feed.read(({ clock }) => {
			const minute = Math.floor((about.epoch / 1000 + clock) / 60);
			if (minute === shown) return;
			shown = minute;
			const moment = f.moment(minute * 60_000);
			if (text) text.textContent = moment;
			if (!slider) return;
			slider.value = String(clock);
			slider.setAttribute('aria-valuetext', moment);
		});
	});
</script>

<div class="clock" class:line role="group" aria-label={t.ui('clock.label')}>
	<span class="moment" bind:this={text}></span>
	<div class="paces">
		{#each PACES as pace (pace)}
			<button
				aria-pressed={status.pace === pace}
				aria-label={t.ui(`clock.${pace}.label`)}
				title={t.ui(`clock.${pace}.label`)}
				onclick={() => tour.run(pace)}
			>
				{pace ? t.ui('clock.times', { n: f.number(pace) }) : t.ui('clock.0')}
			</button>
		{/each}
	</div>
	{#if catalogue}
		<input
			type="range"
			bind:this={slider}
			min={-catalogue.window}
			max={catalogue.window}
			step="60"
			aria-label={t.ui('clock.seek')}
			oninput={(e) => tour.seek(Number(e.currentTarget.value))}
		/>
	{/if}
</div>

<style>
	.clock {
		width: 100%;
		max-width: 272px;
		margin-top: 12px;
		font-size: 13px;
	}
	.moment {
		display: block;
		min-height: 1.5em;
		font: 400 13px/1.5 var(--sans);
		font-variant-numeric: tabular-nums;
	}
	.paces {
		display: flex;
		gap: 16px;
	}
	button {
		min-width: 32px;
		min-height: 36px;
		text-align: start;
		font-size: 13px;
		color: var(--ink-2);
	}
	button:hover {
		color: var(--data);
	}
	button[aria-pressed='true'] {
		color: var(--ink);
		text-decoration: underline;
		text-decoration-thickness: 1px;
		text-underline-offset: 6px;
	}
	/* A hairline with a round mark, and a tall area to take hold of. */
	input {
		display: block;
		width: 100%;
		height: 24px;
		margin: 0;
		appearance: none;
		background: linear-gradient(var(--rule-strong), var(--rule-strong)) center / 100% 1px no-repeat;
		cursor: pointer;
	}
	input::-webkit-slider-thumb {
		appearance: none;
		width: 12px;
		height: 12px;
		border-radius: 50%;
		background: var(--ink);
	}
	input::-moz-range-thumb {
		width: 12px;
		height: 12px;
		border: 0;
		border-radius: 50%;
		background: var(--ink);
	}
	.line {
		max-width: none;
		margin-top: 0;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
	}
	@media (max-aspect-ratio: 95/100) {
		/* The moment and the speeds share a line, so that all of it fits above the places. */
		.clock {
			max-width: none;
			margin-top: 0;
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			justify-content: space-between;
		}
		.paces {
			gap: 6px;
		}
		button {
			min-height: 44px;
		}
		input {
			height: 32px;
		}
	}
</style>
