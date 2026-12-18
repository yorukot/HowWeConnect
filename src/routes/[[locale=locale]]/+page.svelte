<script lang="ts">
	import { Translator } from '#lib/i18n/translator.ts';
	import { provideTranslator } from '#lib/ui/context.ts';
	import Fallback from '#lib/ui/Fallback.svelte';
	import PageHead from '#lib/ui/PageHead.svelte';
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
</script>

<PageHead edition="tour" />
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
