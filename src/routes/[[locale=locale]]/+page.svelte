<script lang="ts">
	import { Translator } from '#lib/i18n/translator.ts';
	import { provideTranslator } from '#lib/ui/context.ts';
	import Fallback from '#lib/ui/Fallback.svelte';
	import Scene from '#lib/ui/Scene.svelte';
	import '#lib/ui/global.css';
	import type { PageProps } from './$types';

	const { data }: PageProps = $props();
	// Each locale is a page of its own, so this never changes while the page is open.
	// svelte-ignore state_referenced_locally
	const t = provideTranslator(new Translator(data.code, data.dir, data.catalog));
</script>

<svelte:head>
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
