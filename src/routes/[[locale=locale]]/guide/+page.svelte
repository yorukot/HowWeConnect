<script lang="ts">
	import { asset } from '$app/paths';
	import { Translator } from '#lib/i18n/translator.ts';
	import LocaleLinks from '#lib/ui/LocaleLinks.svelte';
	import { provideTranslator } from '#lib/ui/context.ts';
	import { localeHref } from '#lib/ui/locale-link.ts';
	import Fallback from '#lib/ui/Fallback.svelte';
	import PageHead from '#lib/ui/PageHead.svelte';
	import '#lib/ui/global.css';
	import type { PageProps } from './$types';

	const { data }: PageProps = $props();
	// svelte-ignore state_referenced_locally
	const t = provideTranslator(new Translator(data.code, data.dir, data.catalog));
	const tour = localeHref(t.locale);
	const number = (index: number) => String(index + 1).padStart(2, '0');

	// Use the same note targets as the 3D scenes, with each edition's own heading text.
	const headings: Record<string, string> = {};
	for (const section of t.info) {
		headings[section.id] = section.title;
		for (const block of section.blocks) {
			if ('h' in block && block.id) headings[block.id] = block.h;
		}
	}
</script>

<PageHead edition="guide" />
<Fallback notice={false}>
	{#snippet intro()}
		<header>
			<a class="site-title" href={tour} lang="en">
				<img src={asset('favicon.svg')} width="26" height="26" alt="" />
				{t.ui('site.title')}
			</a>
			<LocaleLinks guide />
		</header>
		<h1>{t.ui('guide.title')}</h1>
		<p>{t.ui('guide.intro')}</p>
		<a href={tour}>{t.ui('guide.view')} ↗</a>
	{/snippet}
	{#snippet chapter(id, index, step)}
		<div class="chapter" id="chapter-{id}">
			<a href="#contents" aria-label={t.ui('info.contents')}>{number(index)} ↑</a>
			<a
				href="{tour}?step={step}#step-{step}"
				aria-label={t.ui('tour.part', { n: index + 1, title: t.ui(`chapter.${id}`) })}
			>
				{t.ui('guide.view')} ↗
			</a>
		</div>
		<h2>{t.ui(`chapter.${id}`)}</h2>
	{/snippet}
	{#snippet related(topic)}
		{#if headings[topic]}
			<a class="related" href="#{topic}">{headings[topic]} ↓</a>
		{/if}
	{/snippet}
</Fallback>

<style>
	header,
	.chapter {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
		flex-wrap: wrap;
		font-size: 15px;
	}
	a {
		color: var(--data);
		text-decoration: none;
		text-underline-offset: 4px;
	}
	a:hover {
		text-decoration: underline;
	}
	header {
		border-bottom: 1px solid var(--rule);
		padding-block-end: 16px;
	}
	header a {
		color: var(--ink-2);
	}
	.site-title {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 22px;
		color: var(--ink);
	}
	h1,
	h2 {
		text-wrap: balance;
		line-height: 1.15;
	}
	h1 {
		font-size: clamp(38px, 7vw, 62px);
		margin: 48px 0 20px;
	}
	h2 {
		font-size: clamp(32px, 5vw, 42px);
		margin: 18px 0 28px;
	}
	p {
		font: var(--text-weight) 21px/1.5 var(--serif);
		margin: 0 0 12px;
	}
	.related {
		font-size: 15px;
		text-underline-offset: 3px;
	}
	.chapter {
		border-top: 1px solid var(--rule-strong);
		padding-top: 12px;
		margin-top: 56px;
		scroll-margin-top: 24px;
	}
</style>
