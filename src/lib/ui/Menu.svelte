<script lang="ts">
	import type { Experience, Status } from '../engine/experience';
	import type { UiKey } from '../i18n/types';
	import { useTranslator } from './context';
	import { fade } from './fade';
	import Icon from './Icon.svelte';
	import { guideHref } from './locale-link';
	import { hereIn, type MenuEntry, type MenuLink, ready, TOUR_PARTS, type TourPart } from './menu';

	/**
	 * The way to every place of free exploration (menu.ts): the data first, then the tour part by part,
	 * each with the views it made. On a wide screen the button stands in the top corner beside the way
	 * back into the tour, and the menu opens below it at the side of the picture; on a phone the button is
	 * at the bottom, and the menu is a sheet that rises there.
	 */
	const { status, tour, reduced }: { status: Status; tour: Experience; reduced: boolean } = $props();
	const t = useTranslator();
	const entries = ready();
	const here = $derived(hereIn(status));
	const title = (part: TourPart) => t.ui(`chapter.${part.id}` as UiKey);

	let open = $state(false);
	let button: HTMLButtonElement | undefined = $state();
	let dialog: HTMLDialogElement | undefined = $state();
	let list: HTMLElement | undefined = $state();

	function show() {
		if (!dialog || dialog.open) return;
		open = true;
		dialog.showModal();
		// The keyboard starts where the visitor is.
		const at =
			list?.querySelector<HTMLElement>('.data [aria-current]') ??
			list?.querySelector<HTMLElement>('[aria-current]') ??
			list?.querySelector<HTMLElement>('button');
		at?.focus();
	}
	function close() {
		dialog?.close();
		open = false;
		button?.focus({ preventScroll: true });
	}
	function choose(way: MenuEntry | MenuLink) {
		close();
		way.go?.(tour);
	}
	/** The tour, from the beginning of a part. */
	function play(part: TourPart) {
		close();
		tour.goTo(part.start);
	}

	function keys(e: KeyboardEvent) {
		const all = [...(list?.querySelectorAll<HTMLElement>('button, a[href]') ?? [])];
		const at = all.indexOf(document.activeElement as HTMLElement);
		const go = (i: number) => all[(i + all.length) % all.length]?.focus();
		if (e.key === 'Escape') close();
		else if (e.key === 'ArrowDown') go(at + 1);
		else if (e.key === 'ArrowUp') go(at < 0 ? -1 : at - 1);
		else if (e.key === 'Home') go(0);
		else if (e.key === 'End') go(-1);
		else return;
		// Not also a choice of the picture behind it.
		e.preventDefault();
		e.stopPropagation();
	}
</script>

<button
	class="toggle"
	bind:this={button}
	aria-haspopup="dialog"
	aria-expanded={open}
	aria-controls="menu"
	onclick={() => (open ? close() : show())}
	data-testid="menu"
>
	<Icon name="menu" /><span>{t.ui('menu.title')}</span>
</button>

<!-- A click beside the menu closes it, as Escape does. -->
<dialog
	id="menu"
	class:still={reduced}
	bind:this={dialog}
	aria-labelledby="menu-title"
	onkeydown={keys}
	oncancel={(e) => (e.preventDefault(), close())}
	onclose={() => (open = false)}
	onclick={(e) => e.target === dialog && close()}
	data-testid="menu-panel"
>
	<header>
		<h2 id="menu-title">{t.ui('menu.title')}</h2>
		<button class="close" onclick={close} aria-label={t.ui('menu.close')} title={t.ui('menu.close')}>
			<Icon name="close" />
		</button>
	</header>
	<nav bind:this={list} aria-label={t.ui('explore.places')} {@attach fade}>
		<h3 id="menu-data">{t.ui('menu.data')}</h3>
		<ul class="data" aria-labelledby="menu-data">
			{#each entries as entry (entry.id)}
				<li>
					<button
						data-place={entry.id}
						aria-current={here === entry.id ? 'location' : undefined}
						aria-labelledby="menu-{entry.id}"
						aria-describedby="menu-{entry.id}-about"
						onclick={() => choose(entry)}
					>
						<span class="name" id="menu-{entry.id}">{t.ui(entry.name)}</span>
						<span class="about" id="menu-{entry.id}-about">{t.ui(entry.about)}</span>
					</button>
				</li>
			{/each}
		</ul>

		<h3 id="menu-tour">{t.ui('menu.tour')}</h3>
		<p class="hint">{t.ui('menu.tour.about')}</p>
		<ol class="parts" aria-labelledby="menu-tour">
			{#each TOUR_PARTS as part (part.id)}
				<li>
					<button
						class="part"
						data-part={part.id}
						aria-label={t.ui('tour.part', { n: part.n, title: title(part) })}
						onclick={() => play(part)}
					>
						<span class="n">{t.format.number(part.n)}</span>
						<span class="title" id="menu-part-{part.id}">{title(part)}</span>
						<Icon name="play" />
					</button>
					{#if part.links.length}
						<ul class="links" aria-labelledby="menu-part-{part.id}" {@attach fade}>
							{#each part.links as link (link.id)}
								<li>
									<button
										data-view={link.id}
										data-place={link.place}
										aria-current={link.here(status) ? 'location' : undefined}
										onclick={() => choose(link)}
									>
										{t.ui(link.name)}
									</button>
								</li>
							{/each}
						</ul>
					{/if}
				</li>
			{/each}
		</ol>
		<a class="guide" href={guideHref(t.locale)} data-sveltekit-reload>{t.ui('guide.read')}</a>
	</nav>
</dialog>

<style>
	.toggle {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		min-height: 44px;
		padding: 0 10px;
		font-size: 15px;
		color: var(--ink);
		white-space: nowrap;
		text-shadow: 0 0 6px var(--paper);
		pointer-events: auto;
	}
	.toggle :global(svg) {
		width: 18px;
		height: 18px;
		flex: none;
	}
	.toggle:hover,
	.toggle[aria-expanded='true'] {
		color: var(--data);
	}

	/* Below the button, at the side of the picture, and above the buttons of the bottom corner. */
	dialog {
		--top: calc(var(--edge-t) + 38px);
		position: fixed;
		inset: var(--top) calc(var(--edge-r) - 14px) auto auto;
		width: 360px;
		max-width: calc(100vw - var(--edge-l) - var(--edge-r));
		max-height: calc(100dvh - var(--top) - var(--edge-b) - 60px);
		margin: 0;
		padding: 0;
		background: var(--paper);
		color: var(--ink);
		border: 1px solid var(--rule);
		box-shadow: 0 10px 30px rgb(23 25 24 / 0.08);
		overflow: hidden;
	}
	:global([dir='rtl']) dialog {
		inset: var(--top) auto auto calc(var(--edge-l) - 14px);
	}
	/* Nothing is veiled: the menu closes as soon as the picture is touched. */
	dialog::backdrop {
		background: transparent;
	}
	dialog[open] {
		display: flex;
		flex-direction: column;
		animation: arrive 0.2s var(--ease);
	}
	/* Only a move: where the picture keeps a slow device busy, the menu is there before the move begins. */
	@keyframes arrive {
		from {
			translate: 0 -6px;
		}
	}
	header {
		flex: none;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 6px 6px 0 20px;
	}
	h2 {
		margin: 0;
		font-size: 19px;
	}
	.close {
		width: 44px;
		height: 44px;
		display: grid;
		place-items: center;
		color: var(--ink-2);
	}
	.close:hover {
		color: var(--data);
	}
	nav {
		flex: 0 1 auto;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		scrollbar-width: thin;
		padding: 0 20px 16px;
	}
	/* More follows below, or lies above. */
	nav:global([data-more]) {
		mask-image: linear-gradient(to bottom, black calc(100% - 36px), transparent);
	}
	nav:global([data-past]) {
		mask-image: linear-gradient(to bottom, transparent, black 24px);
	}
	nav:global([data-past][data-more]) {
		mask-image: linear-gradient(to bottom, transparent, black 24px, black calc(100% - 36px), transparent);
	}
	h3 {
		margin: 6px 0 2px;
		font-size: 12px;
		font-family: var(--sans);
		font-weight: 400;
		color: var(--ink-2);
	}
	ul,
	ol {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	button {
		text-align: start;
	}
	@media (hover: hover) {
		button:hover :is(.name, .title),
		.links button:hover {
			color: var(--data);
		}
	}
	li button:focus-visible {
		outline-offset: 1px;
	}
	[aria-current] .name,
	.links [aria-current] {
		color: var(--ink);
		text-decoration: underline;
		text-decoration-thickness: 1px;
		text-decoration-color: var(--rule-strong);
		text-underline-offset: 5px;
	}

	/* The data: a name and what can be done there. */
	.data button {
		display: grid;
		justify-items: start;
		gap: 1px;
		width: 100%;
		padding: 8px 0;
	}
	.name {
		font-size: 15px;
		line-height: 1.35;
		color: var(--ink);
	}
	.about {
		font-size: 13px;
		line-height: 1.4;
		color: var(--ink-2);
		text-wrap: pretty;
	}

	/* The tour below a line: each part plays it from there, and its views follow in smaller letters. */
	#menu-tour {
		margin-top: 10px;
		padding-top: 12px;
		border-top: 1px solid var(--rule);
	}
	.hint {
		margin: 0 0 4px;
		font-size: 12.5px;
		line-height: 1.4;
		color: var(--ink-2);
	}
	.parts > li + li {
		margin-top: 2px;
	}
	.part {
		display: grid;
		grid-template-columns: 22px auto 14px;
		align-items: center;
		column-gap: 4px;
		min-height: 34px;
		padding-block: 3px;
	}
	.n {
		font: 400 11.5px/1 var(--sans);
		color: var(--ink-2);
	}
	.title {
		font-size: 14.5px;
		line-height: 1.3;
		color: var(--ink);
	}
	.part :global(svg) {
		width: 13px;
		height: 13px;
		color: var(--ink-2);
		opacity: 0.7;
	}
	.part:hover :global(svg) {
		color: var(--data);
		opacity: 1;
	}
	.links {
		display: flex;
		flex-wrap: wrap;
		column-gap: 12px;
		margin: -2px 0 4px 26px;
	}
	.links button {
		min-height: 26px;
		font-size: 13px;
		line-height: 1.3;
		color: var(--ink-2);
		white-space: nowrap;
	}
	.guide {
		display: flex;
		align-items: center;
		min-height: 44px;
		margin-top: 12px;
		border-top: 1px solid var(--rule);
		color: var(--ink-2);
		font-size: 13px;
		text-underline-offset: 4px;
		text-decoration-color: var(--rule-strong);
	}
	.guide:hover,
	.guide:focus-visible {
		color: var(--data);
		text-decoration-color: currentColor;
	}
	@media (pointer: coarse) {
		.part {
			min-height: 44px;
		}
		.links button {
			min-height: 36px;
		}
	}

	/*
	 * On a phone the button stands in the bottom corner, and the menu is a sheet that rises there. The
	 * views of a part are one line that can be pushed along.
	 */
	@media (max-width: 700px) {
		.toggle {
			position: fixed;
			z-index: 2;
			bottom: var(--edge-b);
			inset-inline-end: calc(var(--edge-r) - 10px);
		}
		dialog,
		:global([dir='rtl']) dialog {
			inset: auto 0 0;
			width: 100%;
			max-width: none;
			max-height: min(86dvh, 720px);
			border-width: 1px 0 0;
			box-shadow: 0 -10px 30px rgb(23 25 24 / 0.08);
		}
		dialog::backdrop {
			background: rgb(23 25 24 / 0.08);
		}
		dialog[open] {
			animation-name: rise;
			animation-duration: 0.26s;
		}
		@keyframes rise {
			from {
				translate: 0 32px;
			}
		}
		header {
			padding: 8px calc(var(--edge-r) - 12px) 0 var(--edge-l);
		}
		nav {
			padding: 0 var(--edge-r) calc(var(--edge-b) + 12px) var(--edge-l);
		}
		.part {
			min-height: 44px;
		}
		.links {
			flex-wrap: nowrap;
			overflow: auto hidden;
			scrollbar-width: none;
			margin-inline-end: calc(-1 * var(--edge-r));
			padding-inline-end: var(--edge-r);
		}
		.links:global([data-more]) {
			mask-image: linear-gradient(to right, black calc(100% - 44px), transparent);
		}
		.links button {
			min-height: 40px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		dialog[open] {
			animation: none;
		}
	}
	dialog.still[open] {
		animation: none;
	}
</style>
