<script lang="ts">
	import type { Experience, Status } from '../engine/experience';
	import type { UiKey } from '../i18n/types';
	import { TOPICS, type TopicId, viewOfId } from '../tour/explore';
	import { useTranslator } from './context';
	import Icon from './Icon.svelte';

	/** The views of one topic: what is there to see, and what can be changed in the one on show. */
	const { status, tour, topic }: { status: Status; tour: Experience; topic: TopicId } = $props();
	const t = useTranslator();
	const key = (name: string) => name as UiKey;
	const view = $derived(viewOfId(status.view)?.view);
	const chosen = $derived(
		Object.fromEntries(status.choices.split(' ').map((pair) => pair.split(':') as [string, string]))
	);

	function keys(e: KeyboardEvent) {
		if (e.key !== 'Escape' || !status.deeper) return;
		e.stopPropagation();
		e.preventDefault();
		tour.back();
	}
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section class="views" aria-label={t.ui(key(`explore.${topic}`))} onkeydown={keys} data-testid="views">
	<div class="lists">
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
		<p class="about" aria-live="polite">{t.ui(key(`view.${view.id}.about`))}</p>
		<div class="tools">
			{#if status.deeper}
				<button onclick={tour.back}><Icon name="previous" />{t.ui('views.back')}</button>
			{/if}
			{#each view.choices ?? [] as { id, values } (id)}
				<div class="choice" role="group" aria-label={t.ui(key(`choice.${id}`))}>
					{#each values as value (value)}
						<button aria-pressed={chosen[id] === String(value)} onclick={() => tour.choose(id, value)}>
							{t.ui(key(`choice.${id}.${value}`))}
						</button>
					{/each}
				</div>
			{/each}
			{#if view.plays}
				<button onclick={tour.replayView} disabled={!status.played}>
					<Icon name="replay" />{t.ui('views.replay')}
				</button>
			{/if}
		</div>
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
		gap: 14px;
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
			display: flex;
			flex: none;
			gap: 26px;
			overflow-x: auto;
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
		.tools {
			margin-inline: var(--edge-l) var(--edge-r);
		}
		.about {
			margin-top: 6px;
			max-width: 46ch;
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
			overflow-y: auto;
			scrollbar-width: none;
		}
		.about {
			display: none;
		}
	}
</style>
