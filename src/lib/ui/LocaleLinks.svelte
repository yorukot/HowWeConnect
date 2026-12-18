<script lang="ts">
	import { page } from '$app/state';
	import { findLocale, LOCALES } from '../i18n/registry';
	import { useTranslator } from './context';
	import { guideHref, localeHref } from './locale-link';

	const { guide = false }: { guide?: boolean } = $props();
	const t = useTranslator();
</script>

<nav aria-label={findLocale(t.locale)?.word} data-language-links data-sveltekit-reload>
	{#each LOCALES as locale (locale.code)}
		<a
			href={guide
				? guideHref(locale.code)
				: localeHref(locale.code, import.meta.env.SSR ? undefined : page.url)}
			lang={locale.code}
			hreflang={locale.code}
			aria-current={locale.code === t.locale ? 'page' : undefined}
		>
			{locale.name}
		</a>
	{/each}
</nav>

<style>
	nav {
		display: flex;
		flex-wrap: wrap;
		gap: 0 16px;
		font-size: 15px;
	}
	a {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
		color: var(--ink-2);
		text-decoration: none;
		text-underline-offset: 4px;
	}
	a:hover,
	[aria-current] {
		text-decoration: underline;
		color: var(--ink);
	}
	a:lang(zh-Hant) {
		font-family: 'HWC Names TC', var(--sans);
	}
	a:lang(ja) {
		font-family: 'HWC Names JP', var(--sans);
	}
</style>
