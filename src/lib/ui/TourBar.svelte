<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Experience, Status } from '../engine/experience';
	import { CHAPTERS, SEQUENCE } from '../tour/sequence';
	import { useTranslator } from './context';
	import Icon from './Icon.svelte';

	let {
		status,
		tour,
		again = tour.start,
		tight = $bindable(false),
		corner
	}: {
		status: Status;
		tour: Experience;
		/** Start Again at the end of the tour: the first picture, and a journey that begins anew. */
		again?: () => void;
		/** The closing buttons need the room of the scale as well. */
		tight?: boolean;
		/** What follows the way back into the tour in the top corner of free exploration: the menu. */
		corner?: Snippet;
	} = $props();
	const t = useTranslator();
	const stops = $derived(SEQUENCE[status.index]?.stops.length ?? 1);
	const last = $derived(status.index === SEQUENCE.length - 1 && status.stop === stops - 1);
	/** Nothing follows: from here one can only go back, begin again or look around. */
	const over = $derived(last && status.settled);
	const chapter = $derived(SEQUENCE[status.index]?.chapter);
	const moving = $derived((!status.settled || status.autoplay) && !status.paused);

	let main: HTMLButtonElement | undefined = $state();
	let before = '';
	$effect(() => {
		// A button that was pressed is gone with what it began; the keyboard goes on at the one that follows it.
		const now = `${status.mode} ${over}`;
		if (before && before !== now && document.activeElement === document.body)
			main?.focus({ preventScroll: true });
		before = now;
	});

	let row: HTMLElement | undefined = $state();
	let width = $state(0);
	/** What has to stay free at both sides of the middle: the question mark, and the scale. */
	const CORNER = 150;
	$effect(() => {
		// In their own widths, because how long the words are depends on the language.
		const long =
			over && row ? [...row.children].reduce((sum, el) => sum + (el as HTMLElement).offsetWidth + 6, 0) : 0;
		tight = long > 0 && long / 2 + CORNER > width / 2;
	});
</script>

<svelte:window bind:innerWidth={width} />

<div class="bar" class:tight role="group" aria-label={t.ui('tour.controls')}>
	{#if status.mode === 'tour'}
		<!--
			A dash for every step of the part on show, in which the current one is divided into its pictures,
			and a line for each other part, which begins it.
		-->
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
							{#if start + k === status.index}
								<span class="now">
									{#each { length: stops }, n (n)}
										<i class:past={n < status.stop} class:here={n === status.stop}></i>
									{/each}
								</span>
							{:else}
								<span class:past={start + k < status.index}></span>
							{/if}
						{/each}
					{:else}
						<span class="whole" class:past={start < status.index}></span>
					{/if}
					<em aria-hidden="true">{t.ui(`chapter.${id}`)}</em>
				</button>
			{/each}
		</nav>
		<p class="visually-hidden">
			{t.ui('tour.progress', {
				step: status.index + 1,
				total: SEQUENCE.length,
				picture: status.stop + 1,
				pictures: stops
			})}
		</p>
		<div class="row" bind:this={row}>
			<button class="text" onclick={tour.previous} disabled={status.index === 0 && status.stop === 0}>
				<Icon name="previous" /><span class="word">{t.ui('tour.previous')}</span>
			</button>
			{#if over}
				<button class="text" onclick={() => tour.goTo(CHAPTERS.at(-1)!.start)}>
					<Icon name="replay" />{t.ui('tour.replayPart')}
				</button>
				<!-- The two ways on from the end of the tour (SPEC §14.8): again from the beginning, or the Earth as it is. -->
				<button class="text" onclick={again} data-testid="again">{t.ui('ending.again')}</button>
				<button class="text" bind:this={main} onclick={tour.exit} data-testid="explore">
					{t.ui('ending.explore')}
				</button>
			{:else}
				{#if status.settled && !status.autoplay}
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
					<button class="text" bind:this={main} onclick={tour.next} data-testid="next">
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
{:else if status.mode === 'explore' && (status.index >= 0 || corner)}
	<div class="side">
		{#if status.index >= 0}
			<button class="text" bind:this={main} onclick={tour.resume} data-testid="resume">
				{t.ui('tour.resume')}<Icon name="next" />
			</button>
		{/if}
		{@render corner?.()}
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
		display: flex;
		gap: 2px;
		width: auto;
		background: none;
	}
	.now i {
		flex: 1;
		width: 9px;
		background: var(--rule);
		transition: background 0.4s;
	}
	.now .past {
		background: var(--rule-strong);
	}
	.now .here {
		background: var(--ink);
	}
	.part:hover span:not(.now),
	.part:hover i {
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
		/* Not its color, which would lag behind when the interface turns from dark on paper to light on the sea. */
		transition: opacity 0.2s;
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
		flex: none;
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
	/* Where the ways on do not fit into one line, they get two, beside the question mark. */
	.bar.tight {
		left: auto;
		inset-inline: calc(var(--edge-l) + 40px) calc(var(--edge-r) - 7px);
		transform: none;
		/* The line of the parts may begin further to the left, above the question mark. */
		grid-template-columns: minmax(0, 1fr);
		justify-items: end;
	}
	.tight .row {
		flex-wrap: wrap;
		justify-content: flex-end;
	}
	/* Where the dashes of all parts would not fit, the parts share the width of the window. */
	@media (max-width: 900px) {
		.parts {
			width: min(600px, 100vw - var(--edge-l) - var(--edge-r));
			gap: 0;
		}
		.tight .parts {
			margin-inline-end: 7px;
		}
		.part {
			flex: 1 1 0;
			min-width: 0;
			gap: 3px;
			padding: 0 5px;
		}
		.part[aria-current] {
			flex-grow: 4;
		}
		.part span,
		.part .whole {
			flex: 1;
			width: auto;
		}
	}
	@media (max-width: 560px) {
		.part {
			gap: 2px;
			padding: 0 4px;
		}
	}
	@media (max-width: 420px) {
		.row {
			gap: 0;
		}
		/* Still the name of the button for those who hear it. */
		.word {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
		.text {
			padding: 0 7px;
		}
		.side {
			gap: 0;
			inset-inline-end: calc(var(--edge-r) - 7px);
		}
	}
	/* Long translations can share the top row with the masthead by wrapping within each button. */
	@media (max-width: 800px) {
		.side {
			max-width: 264px;
		}
		.side .text {
			white-space: normal;
			line-height: 1.2;
			text-wrap: balance;
		}
	}
	/* On a phone the name of the site and the languages take the first line. */
	@media (max-width: 700px) and (max-aspect-ratio: 95/100) {
		.side {
			top: calc(var(--edge-t) + 32px);
			max-width: calc(100vw - var(--edge-l) - var(--edge-r) + 14px);
		}
	}
	@media (max-width: 359px) {
		.text {
			font-size: 13px;
			padding: 0 4px;
		}
	}
</style>
