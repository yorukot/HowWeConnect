<script lang="ts">
	import { asset } from '$app/paths';
	import { DEFAULT_LOCALE, LOCALES } from '#lib/i18n/registry.ts';
	import { Translator } from '#lib/i18n/translator.ts';
	import { provideTranslator } from '#lib/ui/context.ts';
	import Fallback from '#lib/ui/Fallback.svelte';
	import Scene from '#lib/ui/Scene.svelte';
	import '#lib/ui/global.css';
	import type { PageProps } from './$types';

	const { data }: PageProps = $props();
	// svelte-ignore state_referenced_locally
	const t = provideTranslator(new Translator(data.code, data.dir, data.catalog));
	// Another language is chosen in place: the same page, with the picture where it was.
	$effect.pre(() => {
		t.change(data.code, data.dir, data.catalog);
		document.documentElement.lang = data.code;
		document.documentElement.dir = data.dir;
	});

	/**
	 * The root address opens in the language chosen last, before anything is drawn. Only the menu
	 * stores a choice; the language of the browser is not asked.
	 */
	const remembered =
		`<script>try{var c=JSON.parse(localStorage.getItem('how-we-connect')||'{}').locale;if(${JSON.stringify(
			LOCALES.filter((l) => l.code !== DEFAULT_LOCALE).map((l) => l.code)
		)}.indexOf(c)>=0)location.replace(c+'/'+location.search+location.hash)}catch(e){}<` + `/script>`;
</script>

<svelte:head>
	{#if data.code === DEFAULT_LOCALE}
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- a fixed text, written here -->
		{@html remembered}
	{/if}
	{#if data.fonts}
		<link rel="stylesheet" href={asset(`fonts/${data.code}/fonts.css` as Parameters<typeof asset>[0])} />
	{/if}
	<title>{t.ui('site.title')}</title>
	<meta name="description" content={t.ui('site.description')} />
	<meta property="og:title" content={t.ui('site.title')} />
	<meta property="og:description" content={t.ui('site.description')} />
</svelte:head>

<Scene />

<!-- Without scripts the scene stays empty, and the same story is told as an article over it. -->
<noscript>
	<div class="plain"><Fallback notice={false} /></div>
</noscript>

<style>
	.plain {
		position: relative;
		min-height: 100vh;
		background: var(--paper);
	}
</style>
