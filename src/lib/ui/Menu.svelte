<script lang="ts">
	import type { Experience, Status } from '../engine/experience';
	import { useTranslator } from './context';
	import Icon from './Icon.svelte';
	import { hereIn, MENU_GROUPS, type MenuEntry, ready } from './menu';

	/**
	 * The way to every place of free exploration (menu.ts). On a wide screen the button stands in the
	 * top corner beside the way back into the tour, and the menu opens below it at the side of the
	 * picture; on a phone the button is at the bottom, and the menu is a sheet that rises there.
	 */
	const { status, tour, reduced }: { status: Status; tour: Experience; reduced: boolean } = $props();
	const t = useTranslator();
	const groups = MENU_GROUPS.map((group) => ({
		...group,
		entries: ready().filter((entry) => entry.group === group.id)
	})).filter(({ entries }) => entries.length);
	const here = $derived(hereIn(status));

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
			list?.querySelector<HTMLElement>('[aria-current]') ?? list?.querySelector<HTMLElement>('button');
		at?.focus();
	}
	function close() {
		dialog?.close();
		open = false;
		button?.focus({ preventScroll: true });
	}
	function choose(entry: MenuEntry) {
		close();
		entry.go?.(tour);
	}

	function keys(e: KeyboardEvent) {
		const entries = [...(list?.querySelectorAll<HTMLElement>('[data-place]') ?? [])];
		const at = entries.indexOf(document.activeElement as HTMLElement);
		const go = (i: number) => entries[(i + entries.length) % entries.length]?.focus();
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
	<nav bind:this={list} aria-label={t.ui('explore.places')}>
		{#each groups as { id: group, name, entries } (group)}
			<h3 id="menu-{group}">{t.ui(name)}</h3>
			<ul class={group} aria-labelledby="menu-{group}">
				{#each entries as entry (entry.id)}
					<li>
						<button
							data-place={entry.id}
							aria-current={here === entry.id ? 'location' : undefined}
							aria-labelledby="menu-{entry.id}"
							aria-describedby={entry.about ? `menu-${entry.id}-about` : undefined}
							onclick={() => choose(entry)}
						>
							<span class="name" id="menu-{entry.id}">{t.ui(entry.name)}</span>
							{#if entry.about}
								<span class="about" id="menu-{entry.id}-about">{t.ui(entry.about)}</span>
							{/if}
						</button>
					</li>
				{/each}
			</ul>
		{/each}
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
		width: 340px;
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
		font-size: 15px;
		font-weight: 560;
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
		padding: 0 20px 16px;
	}
	h3 {
		margin: 6px 0 2px;
		font-size: 12px;
		font-weight: 400;
		color: var(--ink-2);
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.data button {
		display: grid;
		justify-items: start;
		gap: 1px;
		width: 100%;
		padding: 8px 0;
		text-align: start;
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
	/* The places of the tour: smaller, in two columns below a line. */
	.tour {
		display: grid;
		grid-template-columns: 1fr 1fr;
		column-gap: 16px;
	}
	h3:not(:first-child) {
		margin-top: 10px;
		padding-top: 12px;
		border-top: 1px solid var(--rule);
	}
	.tour button {
		display: flex;
		align-items: center;
		width: 100%;
		min-height: 34px;
		text-align: start;
	}
	.tour .name {
		font-size: 14px;
		color: var(--ink-2);
	}
	@media (hover: hover) {
		li button:hover .name {
			color: var(--data);
		}
	}
	[aria-current] .name {
		text-decoration: underline;
		text-decoration-thickness: 1px;
		text-decoration-color: var(--rule-strong);
		text-underline-offset: 5px;
	}
	.tour [aria-current] .name {
		color: var(--ink);
	}
	li button:focus-visible {
		outline-offset: 1px;
	}
	@media (pointer: coarse), (max-width: 700px) {
		.tour button {
			min-height: 44px;
		}
	}

	/* On a phone the button stands in the bottom corner, and the menu is a sheet that rises there. */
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
