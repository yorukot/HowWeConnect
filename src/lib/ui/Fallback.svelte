<script lang="ts">
	import { asset } from '$app/paths';
	import { onMount } from 'svelte';
	import { HDD, HDD_COUNT, HDD_YEAR } from '../physics/facts';
	import type { CueKey } from '../i18n/types';
	import { SEQUENCE } from '../tour/sequence';
	import { useTranslator } from './context';
	import InfoContent from './InfoContent.svelte';
	import { cueParams } from './values';

	/** The whole sequence as a plain article, for devices without WebGL or without scripts. */
	const { notice = true }: { notice?: boolean } = $props();
	const t = useTranslator();
	// The browser looked for the place in the address before this page was there.
	onMount(() => document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView());
	const f = t.format;
	const steps = SEQUENCE.filter((s) => s.cues.length).map((step) => ({
		id: step.id,
		lines: step.cues
			.filter((c) => c.id !== 'question.figure' && c.id !== 'stack.count')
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

<main class="fallback">
	<h1>{t.ui('site.title')}</h1>
	{#if notice}
		<p class="notice"><strong>{t.ui('fallback.title')}.</strong> {t.ui('fallback.body')}</p>
	{/if}
	<img
		src={asset('assets/earth.webp' as Parameters<typeof asset>[0])}
		alt={t.ui('fallback.image')}
		width="1200"
		height="1200"
	/>
	{#each steps as step (step.id)}
		<section>
			{#each step.lines as line, i (i)}
				<svelte:element this={i ? 'p' : 'h2'} class="line">{line}</svelte:element>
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
		</section>
	{/each}
	<hr />
	<InfoContent sections={t.info} />
</main>

<style>
	.fallback {
		max-width: 680px;
		margin: 0 auto;
		padding: 28px 24px 96px;
	}
	h1 {
		font-size: 15px;
		font-weight: 560;
		margin: 0 0 20px;
	}
	.notice {
		border-top: 1px solid var(--rule);
		border-bottom: 1px solid var(--rule);
		padding: 12px 0;
		margin: 0;
	}
	img {
		display: block;
		width: 100%;
		height: auto;
		margin: 8px 0 24px;
	}
	section {
		margin-bottom: 48px;
	}
	.line {
		font: 400 32px/1.18 var(--serif);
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
		font-family: var(--mono);
	}
	hr {
		border: 0;
		border-top: 1px solid var(--rule);
		margin: 64px 0 40px;
	}
</style>
