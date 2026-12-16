<script lang="ts">
	import type { Experience, Status } from '../engine/experience';
	import { CHAPTERS, SEQUENCE } from '../tour/sequence';
	import { useTranslator } from './context';
	import Icon from './Icon.svelte';

	const { status, tour }: { status: Status; tour: Experience } = $props();
	const t = useTranslator();
	const last = $derived(status.index === SEQUENCE.length - 1);
	/** Nothing follows: from here one can only go back, begin again or look around. */
	const over = $derived(last && status.settled);
	const chapter = $derived(SEQUENCE[status.index]?.chapter);
	const moving = $derived(!status.settled && !status.paused);
</script>

<div class="bar" class:over={status.mode === 'tour' && over} role="group" aria-label={t.ui('tour.controls')}>
	{#if status.mode === 'tour'}
		<!-- A dash for every step of the part on show and a line for each other part, which begins it. -->
		<nav class="parts" aria-label={t.ui('tour.parts')}>
			{#each CHAPTERS as { id, start, count }, n (id)}
				<button
					class="part"
					aria-current={id === chapter ? 'step' : undefined}
					aria-label={t.ui('tour.part', { n: n + 1, title: t.ui(`chapter.${id}`) })}
					onclick={() => tour.goTo(start)}
				>
					{#if id === chapter}
						{#each { length: count }, k (k)}
							<span class:past={start + k < status.index} class:now={start + k === status.index}></span>
						{/each}
					{:else}
						<span class="whole" class:past={start < status.index}></span>
					{/if}
					<em aria-hidden="true">{t.ui(`chapter.${id}`)}</em>
				</button>
			{/each}
		</nav>
		<p class="visually-hidden">
			{t.ui('tour.progress', { step: status.index + 1, total: SEQUENCE.length })}
		</p>
		<div class="row">
			<button class="text" onclick={tour.previous} disabled={status.index === 0}>
				<Icon name="previous" /><span class="word">{t.ui('tour.previous')}</span>
			</button>
			{#if over}
				<button class="text" onclick={() => tour.goTo(CHAPTERS.at(-1)!.start)}>
					<Icon name="replay" />{t.ui('tour.replayPart')}
				</button>
				<button class="text" onclick={tour.start}><Icon name="replay" />{t.ui('tour.replay')}</button>
				<button class="text" onclick={() => tour.visit('earth')}>{t.ui('tour.toEarth')}</button>
				<button class="text strong" onclick={tour.exit}>{t.ui('tour.continue')}</button>
			{:else}
				{#if status.settled}
					<button
						class="icon"
						onclick={tour.replay}
						aria-label={t.ui('tour.replayStep')}
						title={t.ui('tour.replayStep')}
					>
						<Icon name="replay" />
					</button>
				{:else}
					<button
						class="icon"
						onclick={tour.togglePause}
						aria-label={t.ui(moving ? 'tour.pause' : 'tour.play')}
					>
						<Icon name={moving ? 'pause' : 'play'} />
					</button>
				{/if}
				{#if !last}
					<button class="text strong" onclick={tour.next} data-testid="next">
						{t.ui('tour.next')}<Icon name="next" />
					</button>
				{/if}
			{/if}
		</div>
	{/if}
</div>

<!-- Into free exploration and back again, at the same place. -->
{#if status.mode === 'tour' && !over}
	<div class="side">
		<button
			class="text quiet auto"
			role="switch"
			aria-checked={status.autoplay}
			onclick={() => tour.setAutoplay(!status.autoplay)}
		>
			<span class="switch"></span>{t.ui('tour.autoplay')}
		</button>
		<button class="text quiet" onclick={tour.exit} data-testid="exit">{t.ui('tour.exit')}</button>
	</div>
{:else if status.mode === 'explore' && status.index >= 0}
	<div class="side">
		<button class="text strong" onclick={tour.resume} data-testid="resume">
			{t.ui('tour.resume')}<Icon name="next" />
		</button>
	</div>
{/if}

<style>
	.bar {
		position: absolute;
		bottom: var(--edge-b);
		left: 50%;
		transform: translateX(-50%);
		display: grid;
		justify-items: center;
		gap: 2px;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.parts {
		display: flex;
		gap: 14px;
	}
	.part {
		position: relative;
		display: flex;
		gap: 4px;
		min-height: 26px;
		margin-bottom: -12px;
	}
	/* Room for a finger above the line; below it are the larger buttons. */
	@media (pointer: coarse) {
		.part {
			min-height: 44px;
		}
	}
	.part span {
		width: 18px;
		height: 2px;
		background: var(--rule);
		transition: background 0.4s;
	}
	.part .whole {
		width: 34px;
	}
	.part .past {
		background: var(--rule-strong);
	}
	.part .now {
		background: var(--ink);
	}
	.part:hover span {
		background: var(--data);
	}
	.part em {
		position: absolute;
		bottom: calc(100% - 4px);
		left: 50%;
		translate: -50% 0;
		font-style: normal;
		font-size: 13px;
		white-space: nowrap;
		color: var(--ink-2);
		text-shadow: 0 0 6px var(--paper);
		opacity: 0;
		transition: opacity 0.2s;
		pointer-events: none;
	}
	.part:hover em,
	.part:focus-visible em {
		opacity: 1;
	}
	button {
		min-height: 44px;
		min-width: 44px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 5px;
		border-radius: 2px;
		font-size: 15px;
		transition:
			color 0.2s,
			opacity 0.2s;
	}
	button:hover:not(:disabled) {
		color: var(--data);
	}
	button:disabled {
		opacity: 0.32;
		cursor: default;
	}
	.text {
		white-space: nowrap;
		padding: 0 10px;
	}
	.strong {
		font-weight: 560;
	}
	.side {
		position: absolute;
		top: calc(var(--edge-t) - 12px);
		inset-inline-end: calc(var(--edge-r) - 10px);
		display: flex;
		gap: 8px;
	}
	.quiet {
		font-size: 14px;
		color: var(--ink-2);
	}
	.switch {
		width: 24px;
		height: 13px;
		border: 1.2px solid currentColor;
		border-radius: 7px;
		position: relative;
		margin-inline-end: 3px;
	}
	.switch::after {
		content: '';
		position: absolute;
		inset-block: 2px;
		inset-inline-start: 2px;
		width: 6.6px;
		border-radius: 50%;
		background: currentColor;
		transition: transform 0.2s;
	}
	[aria-checked='true'] .switch {
		background: var(--ink);
		border-color: var(--ink);
	}
	[aria-checked='true'] .switch::after {
		background: var(--paper);
		transform: translateX(11px);
	}
	@media (max-width: 560px) {
		.parts {
			gap: 10px;
		}
		.part {
			gap: 3px;
		}
		.part span {
			width: clamp(6px, 2.1vw, 16px);
		}
		.part .whole {
			width: 24px;
		}
	}
	@media (max-width: 420px) {
		.row {
			gap: 0;
		}
		.word {
			display: none;
		}
		.text {
			padding: 0 7px;
		}
		.side {
			gap: 0;
			inset-inline-end: calc(var(--edge-r) - 7px);
		}
		/* Four ways on need two lines, beside the question mark. */
		.bar.over {
			left: auto;
			inset-inline: calc(var(--edge-l) + 40px) calc(var(--edge-r) - 7px);
			transform: none;
			justify-items: end;
		}
		.over .row {
			flex-wrap: wrap;
			justify-content: flex-end;
		}
	}
	@media (max-width: 359px) {
		.text {
			font-size: 13px;
			padding: 0 4px;
		}
		.side {
			top: calc(var(--edge-t) + 14px);
		}
	}
</style>
