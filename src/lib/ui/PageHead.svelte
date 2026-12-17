<script lang="ts">
	import { asset } from '$app/paths';
	import { DEFAULT_LOCALE, findLocale, LOCALES } from '../i18n/registry';
	import { jsonLd, pageUrl, SITE_URL, type Edition } from '../seo';
	import { CHAPTERS } from '../tour/sequence';
	import { useTranslator } from './context';

	const { edition }: { edition: Edition } = $props();
	const t = useTranslator();
	const locale = $derived(findLocale(t.locale)!);
	const name = $derived(t.ui('site.title'));
	const title = $derived(`${t.ui(edition === 'guide' ? 'guide.title' : 'site.topic')} | ${name}`);
	const description = $derived(t.ui(edition === 'guide' ? 'guide.intro' : 'site.description'));
	const url = $derived(pageUrl(t.locale, edition));
	const image = $derived(new URL(`share/${edition}-${t.locale}.jpg`, SITE_URL).href);
	const graph = $derived({
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'WebSite',
				'@id': SITE_URL + '#website',
				url: SITE_URL,
				name,
				inLanguage: LOCALES.map((l) => l.code)
			},
			{
				'@type': 'WebPage',
				'@id': url + '#webpage',
				url,
				name: title,
				description,
				inLanguage: t.locale,
				isPartOf: { '@id': SITE_URL + '#website' },
				hasPart:
					edition === 'guide'
						? CHAPTERS.map(({ id }, index) => ({
								'@type': 'WebPageElement',
								url: url + '#chapter-' + id,
								name: t.ui(`chapter.${id}`),
								position: index + 1
							}))
						: undefined,
				primaryImageOfPage: {
					'@type': 'ImageObject',
					url: new URL('assets/earth.webp', SITE_URL).href,
					width: 1200,
					height: 1200
				}
			}
		]
	});
</script>

<svelte:head>
	<link
		rel="preload"
		as="image"
		href={asset('assets/earth.webp' as Parameters<typeof asset>[0])}
		fetchpriority="high"
	/>
	<link rel="icon" href={asset('apple-touch-icon.png')} type="image/png" sizes="180x180" />
	<link rel="icon" href={asset('favicon.svg')} type="image/svg+xml" sizes="any" />
	<link rel="apple-touch-icon" href={asset('apple-touch-icon.png')} sizes="180x180" />
	<title>{title}</title>
	<meta name="description" content={description} />
	<meta name="robots" content="max-image-preview:large" />
	<link rel="canonical" href={url} />
	{#each LOCALES as other (other.code)}
		<link rel="alternate" hreflang={other.code} href={pageUrl(other.code, edition)} />
	{/each}
	<link rel="alternate" hreflang="x-default" href={pageUrl(DEFAULT_LOCALE, edition)} />

	<meta property="og:type" content="website" />
	<meta property="og:site_name" content={name} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={url} />
	<meta property="og:locale" content={locale.ogLocale} />
	{#each LOCALES as other (other.code)}
		{#if other.code !== t.locale}
			<meta property="og:locale:alternate" content={other.ogLocale} />
		{/if}
	{/each}
	<meta property="og:image" content={image} />
	<meta property="og:image:type" content="image/jpeg" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content={t.ui('site.preview')} />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={title} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={image} />
	<meta name="twitter:image:alt" content={t.ui('site.preview')} />
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- JSON with every less-than sign escaped -->
	{@html jsonLd(graph)}
	{#if locale.fonts}
		<link rel="stylesheet" href={asset(`fonts/${locale.code}/fonts.css` as Parameters<typeof asset>[0])} />
	{/if}
</svelte:head>
