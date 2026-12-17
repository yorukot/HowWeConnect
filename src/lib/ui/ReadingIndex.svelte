<script lang="ts">
	import { asset } from '$app/paths';
	import { CHAPTERS } from '../tour/sequence';
	import { useTranslator } from './context';

	const t = useTranslator();
</script>

<div id="contents">
	<nav aria-label={t.ui('info.contents')}>
		{#each CHAPTERS as part, i (part.id)}
			<a href="#chapter-{part.id}">
				<span>{String(i + 1).padStart(2, '0')}</span>{t.ui(`chapter.${part.id}`)}
			</a>
		{/each}
		{#each t.info.filter(({ id }) => id === 'sources' || id === 'methodology') as section (section.id)}
			<a href="#{section.id}">{section.title}</a>
		{/each}
	</nav>
	<img
		src={asset('assets/earth.webp' as Parameters<typeof asset>[0])}
		width="1200"
		height="1200"
		fetchpriority="high"
		alt={t.ui('fallback.image')}
	/>
</div>
<details>
	<summary>{t.ui('info.title')}</summary>
	<nav aria-label={t.ui('info.title')}>
		{#each t.info as section (section.id)}
			<a href="#{section.id}">{section.title}</a>
		{/each}
	</nav>
</details>

<style>
	#contents {
		display: grid;
		grid-template-columns: 1fr 1fr;
		align-items: center;
		margin-top: 28px;
		scroll-margin-top: 24px;
		font-size: 16px;
	}
	img {
		width: 100%;
		height: auto;
	}
	details {
		border-block: 1px solid var(--rule);
		margin-block: 16px 48px;
		font-size: 16px;
	}
	summary {
		cursor: pointer;
		padding: 12px 0;
	}
	details nav {
		columns: 2;
		padding-bottom: 12px;
	}
	a {
		display: flex;
		break-inside: avoid;
		padding: 5px 0;
		color: var(--data);
		text-decoration: none;
	}
	a:hover {
		text-decoration: underline;
		text-underline-offset: 4px;
	}
	span {
		color: var(--ink-2);
		margin-inline-end: 14px;
		font-variant-numeric: tabular-nums;
	}
	@media (max-width: 560px) {
		#contents {
			grid-template-columns: 1fr;
		}
		details nav {
			columns: 1;
		}
	}
</style>
