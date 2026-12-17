<script lang="ts">
	import type { Experience, Status } from '../engine/experience';
	import type { UiKey } from '../i18n/types';
	import { aboutKey, choicesFor, TOPICS, type TopicId, viewOfId } from '../tour/explore';
	import { type LiveFeed, useTranslator } from './context';
	import Figures from './Figures.svelte';
	import { fade } from './fade';
	import Icon from './Icon.svelte';
	import SkyClock from './SkyClock.svelte';

	/** The views of one topic: what is there to see, and what can be changed in the one on show. */
	const {
		status,
		tour,
		topic,
		feed,
		reduced,
		find
	}: {
		status: Status;
		tour: Experience;
		topic: TopicId;
		feed: LiveFeed;
		reduced: boolean;
		find: () => void;
	} = $props();
	const t = useTranslator();
	const key = (name: string) => name as UiKey;
	const view = $derived(viewOfId(status.view)?.view);
	const chosen = $derived(
		Object.fromEntries(status.choices.split(' ').map((pair) => pair.split(':') as [string, string]))
	);

	const made = $derived(Object.fromEntries(Object.entries(chosen).map(([id, value]) => [id, Number(value)])));
	const about = $derived(view ? aboutKey(view, made) : '');
	/** What one click more can say here. It takes its room now, so that no choice slides away from the pointer. */
	const next = $derived(
		(view?.choices ?? []).flatMap(({ id, values }) => values.map((value) => ({ ...made, [id]: value })))
	);
	const others = $derived(
		[...new Set(next.map((one) => aboutKey(view!, one)))].filter((key) => key !== about)
	);
	/** The same for the numbers: every set of labels and remarks once. */
	const room = $derived.by(() => {
		const all = [made, ...next]
			.map((one) => view?.measures?.(view.plays ?? 0, choicesFor(view, one)).figures ?? [])
			.filter((set) => set.length);
		const words = all.map((set) => set.map(({ label, note }) => `${label} ${note}`).join());
		return all.filter((_, i) => words.indexOf(words[i]!) === i);
	});

	let lists: HTMLElement | undefined = $state();
	/** A view can also be opened in the picture. The list then moves until its name can be read. */
	$effect(() => {
		void status.view;
		const current = lists?.querySelector<HTMLElement>('[aria-current]');
		if (!lists || !current) return;
		const [box, own] = [lists.getBoundingClientRect(), current.getBoundingClientRect()];
		lists.scrollBy({
			left: lists.scrollWidth > box.width ? (own.left + own.right - box.left - box.right) / 2 : 0,
			top: own.top < box.top ? own.top - box.top : Math.max(0, own.bottom - box.bottom),
			behavior: reduced ? 'auto' : 'smooth'
		});
	});

	function keys(e: KeyboardEvent) {
		if (e.key !== 'Escape' || !status.deeper) return;
		e.stopPropagation();
		e.preventDefault();
		tour.back();
	}
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section
	class="views"
	class:catalog={status.catalog}
	aria-label={t.ui(key(`explore.${topic}`))}
	onkeydown={keys}
	data-testid="views"
>
	<div class="lists" bind:this={lists} {@attach fade}>
		{#each TOPICS[topic].groups as { id, views } (id)}
			<div class="group" role="group" aria-labelledby="views-{id}">
				<h2 id="views-{id}">{t.ui(key(`views.${id}`))}</h2>
				{#each views as { id } (id)}
					<button aria-current={status.view === id ? 'true' : undefined} onclick={() => tour.open(id)}>
						{t.ui(key(`view.${id}`))}
					</button>
				{/each}
			</div>
		{/each}
	</div>
	{#if view}
		<div class="room">
			<p class="about" aria-live="polite">{t.ui(key(about))}</p>
			{#each others as other (other)}
				<p class="about" aria-hidden="true">{t.ui(key(other))}</p>
			{/each}
		</div>
		<div class="tools">
			{#if status.deeper}
				<button onclick={tour.back}><Icon name="previous" />{t.ui('views.back')}</button>
			{/if}
			{#each view.choices ?? [] as { id, values } (id)}
				<div class="choice" role="group" aria-label={t.ui(key(`choice.${id}`))} {@attach fade}>
					{#each values as value (value)}
						<button aria-pressed={chosen[id] === String(value)} onclick={() => tour.choose(id, value)}>
							{t.ui(key(`choice.${id}.${value}`))}
						</button>
					{/each}
				</div>
			{/each}
			{#if status.catalog}
				<button onclick={find} data-testid="find-satellite">{t.ui('satellite.find')}</button>
			{:else if topic === 'networks'}
				<button onclick={find} data-testid="find-network">{t.ui('network.find')}</button>
			{/if}
			{#if view.plays}
				<button onclick={tour.replayView} disabled={!status.played}>
					<Icon name="replay" />{t.ui('views.replay')}
				</button>
			{/if}
		</div>
		{#if status.catalog}
			<div class="time"><SkyClock {status} {tour} {feed} line /></div>
		{/if}
		<div class="numbers" {@attach fade}><Figures {feed} below {room} /></div>
	{/if}
</section>

<style>
	.views {
		position: absolute;
		z-index: 1;
		inset-block: 0;
		inset-inline-start: 0;
		width: 330px;
		padding: clamp(88px, 13vh, 130px) 24px 76px var(--edge-l);
		display: flex;
		flex-direction: column;
		pointer-events: none;
		text-shadow: 0 0 6px var(--paper);
		animation: arrive 0.45s var(--ease);
	}
	.views > * {
		pointer-events: auto;
	}
	/* In a low window the list can be pushed along, and what belongs to the chosen view stays. */
	.lists {
		flex-shrink: 100000;
		min-height: 120px;
		overflow-y: auto;
		scrollbar-width: none;
	}
	.lists:global([data-more]),
	.numbers:global([data-more]),
	.choice:global([data-more]) {
		mask-image: linear-gradient(to var(--on, bottom), black calc(100% - 44px), transparent);
	}
	.lists:global([data-past]) {
		mask-image: linear-gradient(
			to bottom,
			transparent,
			black 28px,
			black calc(100% - var(--end, 0px)),
			transparent
		);
	}
	.lists:global([data-past][data-more]) {
		--end: 44px;
	}
	@keyframes arrive {
		from {
			opacity: 0;
		}
	}
	.group + .group {
		margin-top: 12px;
	}
	.group {
		display: grid;
		justify-items: start;
	}
	h2 {
		margin: 0 0 2px;
		font-size: 12px;
		font-family: var(--sans);
		font-weight: 400;
		color: var(--ink-2);
	}
	button {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		min-height: 30px;
		font-size: 15px;
		color: var(--ink-2);
		white-space: nowrap;
		transition: color 0.2s;
	}
	button:hover:not(:disabled) {
		color: var(--data);
	}
	button:disabled {
		opacity: 0.4;
	}
	[aria-current='true'],
	[aria-pressed='true'] {
		color: var(--ink);
		text-decoration: underline;
		text-decoration-thickness: 1px;
		text-underline-offset: 6px;
	}
	.room,
	.numbers {
		flex: none;
		display: grid;
	}
	/* Where the list cannot give way any more, the numbers can be pushed along too. */
	.numbers {
		flex: 0 1 auto;
		min-height: 0;
		overflow: hidden auto;
		scrollbar-width: none;
	}
	.room > * {
		grid-area: 1 / 1;
	}
	.room > [aria-hidden] {
		visibility: hidden;
	}
	/* Below the Earth, in the middle of what the list leaves free. */
	.time {
		position: fixed;
		inset-inline: 330px 0;
		bottom: calc(var(--edge-b) + 58px);
		width: min(400px, 100vw - 330px - 2 * var(--edge-r));
		margin-inline: auto;
		isolation: isolate;
	}
	/* No satellite shines through the numbers. */
	.time::before {
		content: '';
		position: absolute;
		inset: -6px -22px 4px;
		z-index: -1;
		background: var(--paper);
		filter: blur(9px);
	}
	.about {
		margin: 18px 0 2px;
		max-width: 270px;
		font-size: 13px;
		line-height: 1.5;
		color: var(--ink-2);
		text-wrap: pretty;
	}
	.tools {
		display: flex;
		flex-wrap: wrap;
		column-gap: 18px;
	}
	.tools button {
		min-height: 36px;
		font-size: 13px;
	}
	.choice {
		display: flex;
		flex-wrap: wrap;
		column-gap: 14px;
	}
	@media (max-height: 950px) and (min-aspect-ratio: 95/100) {
		.group button {
			min-height: 28px;
		}
	}
	/* On tall windows the picture is above, and all names are in one line that can be pushed along. */
	@media (max-aspect-ratio: 95/100) {
		.views {
			inset-block: auto 0;
			inset-inline: 0;
			width: auto;
			height: 37dvh;
			padding: 12px 0 calc(var(--edge-b) + 50px);
		}
		.lists {
			--on: right;
			display: flex;
			flex: none;
			min-height: 0;
			gap: 26px;
			overflow: auto hidden;
			scrollbar-width: none;
			padding-inline: var(--edge-l) var(--edge-r);
		}
		.group + .group {
			margin: 0;
		}
		.group {
			display: flex;
			align-items: center;
			gap: 18px;
		}
		h2 {
			display: none;
		}
		button,
		.tools button {
			min-height: 44px;
		}
		.about,
		.time,
		.tools {
			margin-inline: var(--edge-l) var(--edge-r);
		}
		.about {
			margin-top: 6px;
			max-width: 46ch;
		}
		.time {
			position: static;
			width: auto;
		}
		.time::before {
			content: none;
		}
		/* Each row of choices is one line that can be pushed along, so that a finger finds all of them. */
		.choice {
			--on: right;
			max-width: 100%;
			flex-wrap: nowrap;
			overflow: auto hidden;
			scrollbar-width: none;
		}
		/* The time needs more room. */
		.catalog {
			height: 42dvh;
		}
	}
	/* A phone on its side has room for the names only. */
	@media (max-height: 520px) and (min-aspect-ratio: 95/100) {
		.views {
			width: 300px;
			padding-top: 50px;
			padding-bottom: 60px;
		}
		.lists {
			min-height: 0;
		}
		.about {
			display: none;
		}
	}
</style>
