<script lang="ts">
	import { onMount } from 'svelte';
	import { asset } from '$app/paths';
	import { page } from '$app/state';
	import { LOCALES } from '../i18n/registry';
	import type { UiKey } from '../i18n/types';
	import { useTranslator } from './context';
	import Icon from './Icon.svelte';
	import { chooseLocale, guideHref, localeHref } from './locale-link';
	import { rememberWelcome, shouldWelcome } from './welcome';

	/**
	 * The first visit begins here, over the opening picture: the languages, the way into the tour, the
	 * way to look around freely, and where the numbers come from. Shown once (welcome.ts).
	 */
	const {
		onclose,
		help,
		reduced
	}: {
		/** How the visitor goes on: into the tour, or freely. Escape and a click beside it are the latter. */
		onclose: (how: 'tour' | 'explore') => void;
		/** The button that opens the notes, pointed out once when the welcome is gone. */
		help?: HTMLElement;
		reduced: boolean;
	} = $props();
	const t = useTranslator();
	const current = $derived(LOCALES.find((l) => l.code === t.locale) ?? LOCALES[0]!);
	/** A text that is not translated yet is English, and is read as English. */
	const lang = (key: UiKey) => (key in t.catalog.ui ? undefined : 'en');
	/** The sentence about the notes, before and after its question mark. */
	const sources = $derived(t.ui('welcome.sources').split('{icon}'));
	const store = () => localStorage;

	// Prerender the introduction and language links in a closed dialog. Only the
	// browser knows whether it should open for this visit or be removed.
	let shown = $state<boolean>();
	let dialog: HTMLDialogElement | undefined = $state();
	let start: HTMLButtonElement | undefined = $state();

	onMount(() => {
		shown = shouldWelcome(location, store);
	});
	$effect(() => {
		if (!shown || !dialog || dialog.open) return;
		dialog.showModal();
		start?.focus();
	});

	function leave(how: 'tour' | 'explore') {
		if (!shown) return;
		shown = false;
		rememberWelcome(store);
		dialog?.close();
		onclose(how);
		point();
	}

	/** Once and calmly, where the sources are: the question mark turns blue for a moment. */
	function point() {
		if (!help?.animate) return;
		const style = getComputedStyle(help);
		const from = style.color;
		const blue = style.getPropertyValue('--data').trim() || '#2454e6';
		const frames: Keyframe[] = reduced
			? [{ color: from }, { color: blue, offset: 0.1 }, { color: blue, offset: 0.8 }, { color: from }]
			: [
					{ color: from, scale: 1 },
					{ color: blue, scale: 1.2, offset: 0.12 },
					{ color: blue, scale: 1, offset: 0.3 },
					{ color: blue, offset: 0.8 },
					{ color: from, scale: 1 }
				];
		// Eased between each two of them, not over the whole.
		for (const frame of frames) frame.easing = 'ease-in-out';
		help.animate(frames, { duration: 2800, delay: 500 });
	}
</script>

{#if shown !== false}
	<!-- A click beside it, like Escape, is a choice to look around freely. Nothing is lost by either. -->
	<dialog
		bind:this={dialog}
		class:still={reduced}
		lang={t.locale}
		aria-labelledby="welcome-title"
		aria-describedby="welcome-about welcome-notes"
		oncancel={(e) => (e.preventDefault(), leave('explore'))}
		onclose={() => leave('explore')}
		onclick={(e) => e.target === dialog && leave('explore')}
		data-testid="welcome"
	>
		<div class="card">
			<div class="languages" role="group" aria-label={current.word}>
				<Icon name="globe" />
				<ul>
					{#each LOCALES as locale (locale.code)}
						<li>
							<a
								href={localeHref(locale.code, shown ? page.url : undefined)}
								hreflang={locale.code}
								lang={locale.code}
								aria-current={locale.code === current.code ? 'true' : undefined}
								onclick={(e) => chooseLocale(e, locale.code, t.locale, page.url)}
							>
								{locale.name}
							</a>
						</li>
					{/each}
				</ul>
			</div>
			<h2 id="welcome-title" class="site-title" lang="en">
				<img src={asset('favicon.svg')} width="48" height="48" alt="" />
				{t.ui('site.title')}
			</h2>
			<p id="welcome-about" class="about" lang={lang('site.description')}>
				{t.ui('site.description')}
				<a class="guide" href={guideHref(t.locale)} data-sveltekit-reload>{t.ui('guide.read')}</a>
			</p>
			<div id="welcome-notes" class="notes">
				<!-- For those who hear it, the question mark is the name of the button. -->
				<p lang={lang('welcome.sources')}>
					{sources[0]}
					{#if sources.length > 1}
						<span class="mark"><Icon name="question" ring /></span>
						<span class="visually-hidden" lang={lang('info.open')}>{t.ui('info.open')}</span>
						{sources[1]}
					{/if}
				</p>
				<p lang={lang('welcome.estimates')}>{t.ui('welcome.estimates')}</p>
			</div>
			<div class="actions">
				<button
					class="primary"
					bind:this={start}
					onclick={() => leave('tour')}
					lang={lang('welcome.start')}
					data-testid="welcome-start"
				>
					{t.ui('welcome.start')}<Icon name="next" />
				</button>
				<button
					class="secondary"
					onclick={() => leave('explore')}
					lang={lang('welcome.explore')}
					data-testid="welcome-explore"
				>
					{t.ui('welcome.explore')}
				</button>
			</div>
		</div>
	</dialog>
{/if}

<style>
	/* In the middle of the window; the opening picture stays in sight behind a veil of paper. */
	dialog {
		width: min(540px, 100vw - 24px);
		max-width: none;
		max-height: calc(100dvh - 24px);
		margin: auto;
		padding: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		background: var(--paper);
		color: var(--ink);
		border: 1px solid var(--rule);
		box-shadow: 0 24px 64px rgb(23 25 24 / 0.12);
	}
	dialog::backdrop {
		background: rgb(246 245 241 / 0.5);
	}
	dialog[open] {
		animation: arrive 0.4s var(--ease);
	}
	dialog[open]::backdrop {
		animation: fade 0.4s var(--ease);
	}
	@keyframes arrive {
		from {
			opacity: 0;
			translate: 0 10px;
		}
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
	}
	.card {
		display: grid;
		grid-template-areas: 'languages' 'title' 'about' 'notes' 'actions';
		padding: 18px 36px 32px;
	}

	.languages {
		grid-area: languages;
		display: flex;
		align-items: center;
		margin: 0 0 18px -6px;
		color: var(--ink-2);
	}
	.languages > :global(svg) {
		width: 16px;
		height: 16px;
		flex: none;
		margin-inline: 6px 2px;
	}
	ul {
		display: flex;
		flex-wrap: wrap;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.languages a {
		display: flex;
		align-items: center;
		min-height: 44px;
		padding: 0 8px;
		font-size: 14px;
		line-height: 1.2;
		white-space: nowrap;
		color: var(--ink-2);
		text-decoration: none;
	}
	a:hover {
		color: var(--data);
	}
	a[aria-current] {
		color: var(--ink);
		text-decoration: underline;
		text-decoration-thickness: 1px;
		text-decoration-color: var(--rule-strong);
		text-underline-offset: 5px;
	}
	a:focus-visible {
		outline-offset: -2px;
	}
	/* Each name in its own letters, as in the menu of languages (Language.svelte). */
	.languages a:lang(zh-Hant) {
		font-family: 'HWC Names TC', var(--sans);
	}
	.languages a:lang(ja) {
		font-family: 'HWC Names JP', var(--sans);
	}

	h2 {
		grid-area: title;
		display: flex;
		align-items: center;
		gap: 0.3em;
		margin: 0;
		font-size: 48px;
		line-height: 1.05;
		letter-spacing: -0.01em;
	}
	h2 img {
		width: 1em;
		height: 1em;
	}
	.about {
		grid-area: about;
		margin: 10px 0 0;
		font-size: 17px;
		line-height: 1.45;
		text-wrap: pretty;
	}
	.guide {
		display: inline-block;
		color: var(--data);
		text-underline-offset: 3px;
	}
	/* Japanese lines break between phrases where the browser can (scripts.css). */
	.about:lang(ja) {
		word-break: auto-phrase;
	}
	.notes {
		grid-area: notes;
		display: grid;
		gap: 8px;
		margin-top: 22px;
		padding-top: 18px;
		border-top: 1px solid var(--rule);
		font-size: 14px;
		line-height: 1.5;
		color: var(--ink-2);
	}
	.notes p {
		font-family: var(--serif);
		font-weight: var(--text-weight);
		margin: 0;
		text-wrap: pretty;
	}
	/* Use the same CJK face as the controls until the reader starts the tour. */
	dialog:is(:lang(zh), :lang(ja)) :is(.about, .notes p) {
		font-family: var(--sans);
	}
	/* The same question mark as the button in the corner, at the size of the text. */
	.mark {
		display: inline-block;
		margin-inline: 1px;
		vertical-align: -4px;
		color: var(--ink);
	}
	.mark :global(svg) {
		width: 19px;
		height: 19px;
	}

	.actions {
		grid-area: actions;
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		margin-top: 28px;
	}
	.actions button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 4px;
		min-height: 48px;
		padding: 0 22px;
		border-radius: 2px;
		font-size: 16px;
		white-space: nowrap;
	}
	.primary {
		padding-inline-end: 16px;
		background: var(--data);
		color: #fff;
	}
	.primary:hover {
		background: color-mix(in srgb, var(--data) 84%, #000);
	}
	.secondary {
		border: 1px solid var(--rule-strong);
		color: var(--ink);
	}
	.secondary:hover {
		color: var(--data);
		border-color: currentColor;
	}

	/* A phone upright: the buttons are as wide as the card, the way into the tour on top. */
	@media (max-width: 560px) {
		.card {
			padding: 12px clamp(14px, 5.5vw, 22px) 22px;
		}
		.languages {
			margin-bottom: 12px;
		}
		h2 {
			font-size: min(40px, 8.5vw);
		}
		.about {
			font-size: 16px;
		}
		.notes {
			margin-top: 18px;
			padding-top: 14px;
			font-size: 13.5px;
		}
		.actions {
			flex-direction: column;
			margin-top: 22px;
		}
	}
	@media (max-width: 359px) {
		.languages {
			margin-bottom: 4px;
		}
		.actions {
			margin-top: 14px;
		}
	}
	/* A phone on its side: the notes beside the name, and the buttons below both. */
	@media (max-height: 520px) and (min-aspect-ratio: 95/100) {
		dialog {
			width: min(800px, 100vw - 24px);
		}
		.card {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
			grid-template-rows: auto auto 1fr auto;
			grid-template-areas: 'languages languages' 'title notes' 'about notes' 'actions actions';
			column-gap: 32px;
			padding: 6px 28px 20px;
		}
		.languages {
			margin-bottom: 4px;
		}
		h2 {
			font-size: 36px;
		}
		.about {
			font-size: 15px;
		}
		.notes {
			align-self: start;
			margin-top: 4px;
			padding: 0 0 0 20px;
			border-top: 0;
			border-inline-start: 1px solid var(--rule);
			font-size: 13.5px;
		}
		.actions {
			margin-top: 18px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		dialog[open],
		dialog[open]::backdrop {
			animation: none;
		}
	}
	dialog.still[open],
	dialog.still[open]::backdrop {
		animation: none;
	}
</style>
