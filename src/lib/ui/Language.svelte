<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { DEFAULT_LOCALE, LOCALES } from '../i18n/registry';
	import type { LocaleDefinition } from '../i18n/types';
	import { useTranslator } from './context';
	import Icon from './Icon.svelte';
	import { prefs } from './prefs.svelte';

	/**
	 * The languages of the site, always at hand beside its name. Another one is put in place on the
	 * same page: the tour, the view and the camera stay where they are.
	 */
	const t = useTranslator();
	const current = $derived(LOCALES.find((l) => l.code === t.locale) ?? LOCALES[0]!);
	let open = $state(false);
	let button: HTMLButtonElement | undefined = $state();
	let list: HTMLUListElement | undefined = $state();

	/** The address of the page in another language; what follows the path is kept. */
	const href = ({ code }: LocaleDefinition) => {
		const path = resolve('/[[locale=locale]]', code === DEFAULT_LOCALE ? {} : { locale: code });
		return `${path.replace(/\/?$/, '/')}${page.url.search}${page.url.hash}`;
	};

	function choose(e: MouseEvent, locale: LocaleDefinition) {
		// A new tab or window is the browser's business.
		if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
		e.preventDefault();
		prefs.locale = locale.code;
		prefs.save();
		open = false;
		button?.focus({ preventScroll: true });
		if (locale.code !== t.locale) void goto(href(locale), { reset: false });
	}

	function toggle() {
		open = !open;
	}

	$effect(() => {
		// The list opens at the language on show, for keys and for screen readers alike.
		if (open) list?.querySelector<HTMLElement>('[aria-current]')?.focus({ preventScroll: true });
	});

	function keys(e: KeyboardEvent) {
		if (!open) return;
		const links = [...(list?.querySelectorAll<HTMLElement>('a') ?? [])];
		const at = links.indexOf(document.activeElement as HTMLElement);
		const go = (i: number) => links[(i + links.length) % links.length]?.focus();
		if (e.key === 'Escape') {
			open = false;
			button?.focus();
		} else if (e.key === 'ArrowDown') go(at + 1);
		else if (e.key === 'ArrowUp') go(at < 0 ? -1 : at - 1);
		else if (e.key === 'Home') go(0);
		else if (e.key === 'End') go(-1);
		else return;
		// Not also a step of the tour.
		e.preventDefault();
		e.stopPropagation();
	}

	/** Leaving the menu with the keyboard or the pointer closes it. */
	function away(e: FocusEvent) {
		const to = e.relatedTarget as Node | null;
		if (open && to && !(e.currentTarget as HTMLElement).contains(to)) open = false;
	}
	function outside(e: PointerEvent) {
		if (open && !(e.target as Element).closest?.('.language')) open = false;
	}
</script>

<svelte:window onpointerdown={outside} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="language" onkeydown={keys} onfocusout={away}>
	<button
		bind:this={button}
		aria-expanded={open}
		aria-controls="languages"
		onclick={toggle}
		data-testid="language"
	>
		<Icon name="globe" />
		<span class="visually-hidden">{current.word}: </span><span class="name">{current.name}</span>
	</button>
	{#if open}
		<ul id="languages" bind:this={list}>
			{#each LOCALES as locale (locale.code)}
				<li>
					<a
						href={href(locale)}
						hreflang={locale.code}
						lang={locale.code}
						aria-current={locale.code === current.code ? 'true' : undefined}
						onclick={(e) => choose(e, locale)}
					>
						{locale.name}
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.language {
		position: relative;
		pointer-events: auto;
	}
	button {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		min-height: 44px;
		margin-block: -12px;
		padding: 0 6px;
		font-size: 14px;
		color: var(--ink-2);
		white-space: nowrap;
		transition: opacity 0.2s;
	}
	button :global(svg) {
		width: 16px;
		height: 16px;
		flex: none;
	}
	button:hover,
	[aria-expanded='true'] {
		color: var(--data);
	}
	ul {
		position: absolute;
		z-index: 4;
		top: calc(100% + 14px);
		inset-inline-start: -4px;
		max-height: calc(100dvh - var(--edge-t) - 64px);
		overflow-y: auto;
		margin: 0;
		padding: 6px 0;
		list-style: none;
		background: var(--paper);
		border: 1px solid var(--rule);
		text-shadow: none;
		animation: arrive 0.18s var(--ease);
	}
	@keyframes arrive {
		from {
			opacity: 0;
			translate: 0 -4px;
		}
	}
	a {
		display: flex;
		align-items: center;
		min-height: 34px;
		padding: 0 18px 0 10px;
		font-size: 14px;
		line-height: 1.2;
		white-space: nowrap;
		color: var(--ink-2);
		text-decoration: none;
	}
	a:hover {
		color: var(--data);
	}
	/* Each name in its own letters, also where the page is in another language (fonts.css). */
	:is(a, .name):lang(zh-Hant) {
		font-family: 'HWC Names TC', var(--sans);
	}
	:is(a, .name):lang(ja) {
		font-family: 'HWC Names JP', var(--sans);
	}
	a:focus-visible {
		outline-offset: -2px;
	}
	a[aria-current] {
		color: var(--ink);
		text-decoration: underline;
		text-decoration-thickness: 1px;
		text-decoration-color: var(--rule-strong);
		text-underline-offset: 5px;
	}
	/* On a phone held upright only the globe is seen; the name of the language is still said. */
	@media (max-width: 700px) and (max-aspect-ratio: 95/100) {
		button {
			min-width: 44px;
			justify-content: center;
			padding: 0;
		}
		.name {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}
		ul {
			inset-inline-start: 6px;
		}
	}
	@media (pointer: coarse) {
		a {
			min-height: 42px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		ul {
			animation: none;
		}
	}
</style>
