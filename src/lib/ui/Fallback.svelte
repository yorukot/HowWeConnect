<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { HDD, HDD_COUNT, HDD_YEAR } from '../physics/facts';
	import type { CueKey } from '../i18n/types';
	import { CHAPTERS, SEQUENCE, type ChapterId } from '../tour/sequence';
	import { useTranslator } from './context';
	import { guideHref } from './locale-link';
	import Masthead from './Masthead.svelte';
	import LocaleLinks from './LocaleLinks.svelte';
	import ReadingIndex from './ReadingIndex.svelte';
	import InfoContent from './InfoContent.svelte';
	import { cueParams } from './values';

	/** The guide and the fallback share the same transcript, calculations and source list. */
	const {
		notice = true,
		intro,
		chapter,
		related
	}: {
		notice?: boolean;
		intro?: Snippet;
		chapter?: Snippet<[ChapterId, number, string]>;
		related?: Snippet<[string]>;
	} = $props();
	const t = useTranslator();
	// The browser looked for the place in the address before this page was there.
	onMount(() => {
		const step = new URLSearchParams(location.search).get('step');
		const target = location.hash ? decodeURIComponent(location.hash.slice(1)) : step && `step-${step}`;
		if (target) document.getElementById(target)?.scrollIntoView();
	});
	const f = t.format;
	const steps = SEQUENCE.filter((s) => s.cues.length).map((step) => ({
		id: step.id,
		chapter: step.chapter,
		topic: step.topic,
		lines: step.cues
			// The live session timer would always report zero in static HTML.
			.filter((c) => step.id !== 'ending-since' && c.id !== 'question.figure' && c.id !== 'stack.count')
			.map((cue) => {
				const { params, count } = cueParams(t, cue.id as CueKey);
				return t.cue(cue.id as CueKey, params, count).replace(/\[\[|\]\]/g, '');
			}),
		scene: t.scene(step.id as Parameters<typeof t.scene>[0])
	}));
	const tables: Record<string, [string, string][]> = {
		stack: [
			[t.ui('readout.drives'), f.number(HDD_COUNT)],
			[t.ui('readout.height'), f.length(HDD_COUNT * HDD.height)]
		],
		multiply: [
			[t.ui('readout.drives'), f.number(HDD_YEAR)],
			[t.ui('readout.height'), f.length(HDD_YEAR * HDD.height)]
		]
	};
</script>

<main class="fallback" class:guide={!!intro}>
	{#if intro}
		{@render intro()}
	{:else}
		<Masthead />
		<LocaleLinks />
		{#if notice}
			<p class="notice"><strong>{t.ui('fallback.title')}.</strong> {t.ui('fallback.body')}</p>
		{/if}
		<a class="read" href={guideHref(t.locale)} data-sveltekit-reload>{t.ui('guide.read')}</a>
	{/if}
	<ReadingIndex />
	{#each CHAPTERS as part, index (part.id)}
		{@const scenes = steps.filter((s) => s.chapter === part.id)}
		{#if chapter}
			{@render chapter(part.id, index, SEQUENCE[part.start]!.id)}
		{:else}
			<h2 class="part" id="chapter-{part.id}">{t.ui(`chapter.${part.id}`)}</h2>
		{/if}
		{#each scenes as step, n (step.id)}
			<section id="step-{step.id}">
				{#each step.lines as line, i (i)}
					<svelte:element this={i || chapter ? 'p' : 'h3'} class="line">{line}</svelte:element>
				{/each}
				<p class="scene">{step.scene}</p>
				{#if tables[step.id]}
					<dl>
						{#each tables[step.id]! as [label, value] (label)}<div>
								<dt>{label}</dt>
								<dd>{value}</dd>
							</div>{/each}
					</dl>
				{/if}
				{#if scenes[n + 1]?.topic !== step.topic}
					{@render related?.(step.topic)}
				{/if}
			</section>
		{/each}
	{/each}
	<hr />
	<InfoContent sections={t.info} contents />
</main>

<style>
	.fallback {
		max-width: 680px;
		margin: 0 auto;
		padding: 28px 24px 96px;
		overflow-wrap: anywhere;
	}
	.guide {
		font-size: 17px;
	}
	.guide .line {
		font-size: 22px;
		line-height: 1.45;
	}
	.guide section {
		margin-bottom: 32px;
	}
	.guide .scene {
		border-inline-start: 1px solid var(--rule-strong);
		padding-inline-start: 16px;
		font: 15px/1.6 var(--sans);
	}
	.fallback > :global(.brand) {
		margin-bottom: 20px;
	}
	p {
		font-family: var(--serif);
		font-weight: var(--text-weight);
	}
	.notice strong {
		font-weight: var(--display-weight);
	}
	.notice {
		border-top: 1px solid var(--rule);
		border-bottom: 1px solid var(--rule);
		padding: 12px 0;
		margin: 0;
	}
	.read {
		display: inline-block;
		margin-top: 16px;
		color: var(--data);
		text-underline-offset: 3px;
	}
	.part {
		border-top: 1px solid var(--rule-strong);
		padding-top: 12px;
		font-size: 36px;
		scroll-margin-top: 24px;
	}
	section {
		margin-bottom: 48px;
		scroll-margin-top: 24px;
	}
	.line {
		font-size: 32px;
		line-height: 1.18;
		margin: 0 0 8px;
		text-wrap: balance;
	}
	.scene {
		color: var(--ink-2);
		margin: 12px 0;
	}
	dl div {
		display: flex;
		justify-content: space-between;
		border-bottom: 1px solid var(--rule);
		padding: 6px 0;
	}
	dd {
		margin: 0;
		font-variant-numeric: tabular-nums;
	}
	hr {
		border: 0;
		border-top: 1px solid var(--rule);
		margin: 64px 0 40px;
	}
</style>
