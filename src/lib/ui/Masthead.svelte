<script lang="ts">
	import { asset } from '$app/paths';
	import { useTranslator } from './context';

	const t = useTranslator();
</script>

<div class="brand">
	<h1 class="site-title" lang="en">
		<img src={asset('favicon.svg')} width="24" height="24" alt="" />
		<span>{t.ui('site.title')}</span>
	</h1>
	<a href="https://github.com/yorukot/HowWeConnect" target="_blank" rel="noopener noreferrer" lang="en">
		{t.ui('site.github')}
		<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" aria-hidden="true">
			<path d="M2 10 10 2M3 2h7v7" stroke-width="1.25" />
		</svg>
	</a>
</div>

<style>
	.brand {
		display: flex;
		flex: 1;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		white-space: nowrap;
	}
	h1 {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0;
		font-size: 18px;
		line-height: 1.2;
	}
	/* Centre the visible capitals of the wordmark against the logo. */
	h1 span {
		text-box: trim-both cap alphabetic;
	}
	@supports not (text-box: trim-both cap alphabetic) {
		h1 span {
			translate: 0 0.13em;
		}
	}
	@media (min-width: 701px) and (min-height: 481px) {
		:global(.masthead) h1::after {
			content: '';
			height: 16px;
			margin-inline-start: 8px;
			border-inline-end: 1px solid var(--rule);
		}
	}
	a {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		min-height: 44px;
		margin-block: -12px;
		pointer-events: auto;
		color: var(--ink-2);
		font-size: 14px;
		line-height: 20px;
		text-decoration: none;
	}
	a:hover,
	a:focus-visible {
		color: var(--data);
	}
	@media (max-width: 700px), (max-height: 480px) {
		.brand {
			gap: 10px;
		}
		img {
			width: 20px;
			height: 20px;
		}
		h1 {
			gap: 6px;
			font-size: 16px;
		}
	}
	@media (max-width: 559px) and (aspect-ratio > 95/100) {
		:global(.masthead) h1 span {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
	}
</style>
