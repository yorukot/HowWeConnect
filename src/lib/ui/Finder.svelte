<script lang="ts" module>
	export interface Entry {
		id: number;
		name: string;
		/** In small figures at the end of the row, or said to screen readers only. */
		aside?: string;
		unseen?: string;
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';

	/**
	 * A list of many things that can be searched, or what is known about one of them. Both stand in the
	 * same column beside the globe.
	 */
	let {
		title,
		label,
		find,
		count,
		entries,
		nothing,
		note,
		closeLabel,
		testid,
		browsing = $bindable(),
		query = $bindable(),
		column = $bindable(),
		open,
		hover,
		close,
		children
	}: {
		/** Name of the thing that is open, if any. */
		title: string | undefined;
		label: string;
		find: string;
		count: string;
		entries: readonly Entry[];
		/** Said instead of the count when the search finds none. */
		nothing?: string;
		/** What the whole list is, as long as nothing is looked for. */
		note?: string;
		closeLabel: { list: string; one: string };
		testid: string;
		browsing: boolean;
		query: string;
		column?: HTMLElement | undefined;
		open(id: number): void;
		hover?(id: number): void;
		close(): void;
		children: Snippet;
	} = $props();

	let heading: HTMLElement | undefined = $state();
	let field: HTMLInputElement | undefined = $state();
	$effect(() => {
		// The new text is read out and the next Tab goes to its controls.
		if (title) heading?.focus({ preventScroll: true });
	});
	$effect(() => {
		if (!browsing || !field) return;
		field.focus({ preventScroll: true });
		// What was looked for before gives way to the first letter.
		field.select();
	});

	function keys(e: KeyboardEvent) {
		if (e.key !== 'Escape') return;
		e.stopPropagation();
		e.preventDefault();
		if (browsing) browsing = false;
		else close();
	}
</script>

{#if browsing || title}
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<section
		class="column"
		bind:this={column}
		aria-label={browsing ? label : title}
		onkeydown={keys}
		data-testid={testid}
	>
		{#if browsing}
			<div class="head">
				<input
					bind:this={field}
					bind:value={query}
					type="search"
					autocomplete="off"
					spellcheck="false"
					placeholder={find}
					aria-label={find}
				/>
				<button class="close" onclick={() => (browsing = false)} aria-label={closeLabel.list}>
					<Icon name="close" />
				</button>
			</div>
			<p class="count" role="status">{entries.length ? count : (nothing ?? count)}</p>
			{#if note && !query.trim()}<p class="count">{note}</p>{/if}
			<ul class="scroll index">
				{#each entries as { id, name, aside, unseen } (id)}
					<li>
						<button
							onclick={() => open(id)}
							onpointerenter={() => hover?.(id)}
							onpointerleave={() => hover?.(-1)}
							onfocus={() => hover?.(id)}
							onblur={() => hover?.(-1)}
						>
							<span>{name}</span>
							{#if aside}
								<span class="aside">{aside}</span>
							{:else if unseen}
								<span class="visually-hidden">{unseen}</span>
							{/if}
						</button>
					</li>
				{/each}
			</ul>
		{:else}
			<div class="head">
				<h2 bind:this={heading} tabindex="-1">{title}</h2>
				<button class="close" onclick={close} aria-label={closeLabel.one}>
					<Icon name="close" />
				</button>
			</div>
			{@render children()}
		{/if}
	</section>
{/if}

<style>
	/* Paper that fades into the map, so that the text has quiet ground without a box around it. */
	.column {
		position: absolute;
		z-index: 1;
		inset-block: 0;
		inset-inline-start: 0;
		width: 372px;
		padding: clamp(104px, 17vh, 170px) 56px 76px var(--edge-l);
		display: flex;
		flex-direction: column;
		background: linear-gradient(to right, var(--paper) 72%, transparent);
		animation: arrive 0.45s var(--ease);
		pointer-events: none;
	}
	.column > :global(*) {
		pointer-events: auto;
	}
	:global([dir='rtl']) .column {
		background: linear-gradient(to left, var(--paper) 72%, transparent);
	}
	@keyframes arrive {
		from {
			opacity: 0;
		}
	}
	.head {
		display: flex;
		align-items: flex-start;
		gap: 8px;
	}
	h2 {
		flex: 1;
		margin: 0;
		font: var(--display-weight) 32px/1.08 var(--serif);
		letter-spacing: -0.005em;
		text-wrap: balance;
		overflow-wrap: anywhere;
		outline: none;
		user-select: text;
		-webkit-user-select: text;
	}
	.close {
		flex: none;
		width: 44px;
		height: 44px;
		margin: -6px -12px 0 0;
		display: grid;
		place-items: center;
		color: var(--ink-2);
	}
	.close:hover {
		color: var(--data);
	}
	.column :global(dl) {
		display: flex;
		flex-wrap: wrap;
		gap: 8px 28px;
		margin: 16px 0 0;
	}
	.column :global(dt),
	.column :global(h3) {
		font-size: 12.5px;
		font-weight: 400;
		color: var(--ink-2);
	}
	.column :global(dd) {
		margin: 1px 0 0;
		font: 400 14px/1.5 var(--sans);
		font-variant-numeric: tabular-nums;
	}
	.column :global(h3) {
		margin: 20px 0 4px;
	}
	.column :global(.scroll) {
		list-style: none;
		margin: 0;
		padding: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		scrollbar-width: thin;
		scrollbar-color: var(--rule) transparent;
		/* Shows that a long list goes on. */
		mask-image: linear-gradient(to top, transparent, black 28px);
		padding-bottom: 20px;
	}
	input {
		flex: 1;
		min-width: 0;
		height: 40px;
		padding: 0;
		font: 400 16px var(--sans);
		color: var(--ink);
		background: none;
		border: 0;
		border-bottom: 1px solid var(--rule-strong);
		border-radius: 0;
		outline: none;
	}
	input:focus {
		border-bottom-color: var(--data);
		box-shadow: 0 1px 0 var(--data);
	}
	input::placeholder {
		color: var(--ink-2);
	}
	input::-webkit-search-cancel-button {
		display: none;
	}
	.count {
		margin: 10px 0 6px;
		font-size: 12.5px;
		color: var(--ink-2);
	}
	.index li {
		/* Hundreds of rows, of which a few are in view. */
		content-visibility: auto;
		contain-intrinsic-size: auto 34px;
	}
	.index button {
		width: 100%;
		min-height: 34px;
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 14px;
		padding-inline-end: 10px;
		text-align: start;
		font-size: 14px;
		line-height: 1.3;
	}
	.index button:hover {
		color: var(--data);
	}
	.index button:focus-visible {
		outline-offset: -2px;
	}
	.aside {
		font: 400 12.5px var(--sans);
		color: var(--ink-2);
	}
	@media (max-aspect-ratio: 95/100) {
		.column {
			inset-block: auto 0;
			inset-inline: 0;
			width: auto;
			height: 50dvh;
			padding: 42px var(--edge-r) calc(var(--edge-b) + 50px) var(--edge-l);
			background: linear-gradient(to top, var(--paper) 84%, transparent);
		}
		:global([dir='rtl']) .column {
			background: linear-gradient(to top, var(--paper) 84%, transparent);
		}
		h2 {
			font-size: 28px;
		}
		.column :global(dl) {
			margin-top: 8px;
		}
		.column :global(h3) {
			margin-top: 12px;
		}
		.index button {
			min-height: 44px;
		}
	}
	@media (max-height: 520px) and (min-aspect-ratio: 95/100) {
		.column {
			padding-top: 62px;
			padding-bottom: 52px;
		}
		h2 {
			font-size: 24px;
		}
		.column :global(dl) {
			margin-top: 6px;
		}
		.column :global(h3) {
			margin-top: 8px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.column {
			animation: none;
		}
	}
</style>
