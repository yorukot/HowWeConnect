<script lang="ts">
	import { SOON } from '../tour/soon';
	import type { Place } from '../engine/director';
	import type { Experience, Status } from '../engine/experience';
	import { isUsers } from '../tour/looks';
	import { useTranslator } from './context';

	const {
		status,
		tour,
		reduced,
		row = false,
		low = false
	}: {
		status: Status;
		tour: Experience;
		reduced: boolean;
		/** One line at the bottom instead of a column at the side. */
		row?: boolean;
		/** Below a table that takes the lower half of a phone. */
		low?: boolean;
	} = $props();
	const t = useTranslator();
	const places: Place[] = [
		'system',
		'earth',
		'plates',
		'users',
		'travel',
		...(SOON ? (['ocean'] as const) : []),
		'drive',
		'chain'
	];
	/** The drives are one subject, but tell of two things. */
	const here = $derived(status.topic ?? (status.look && isUsers(status.look) ? 'users' : status.subject));

	let nav: HTMLElement | undefined = $state();
	/** Width of the line, which changes when a table opens above it. */
	let room = $state(0);
	$effect(() => {
		// Where the list is longer than its line, the current place is in the middle.
		const current = nav?.querySelector<HTMLElement>(`[data-place="${here}"]`);
		if (nav && current && room && nav.scrollWidth > nav.clientWidth)
			nav.scrollTo({
				left: current.offsetLeft - (nav.clientWidth - current.offsetWidth) / 2,
				behavior: reduced ? 'instant' : 'smooth'
			});
	});
</script>

<!-- From the largest to the smallest thing that can be explored. -->
<nav
	class="places"
	class:row
	class:low
	bind:this={nav}
	bind:clientWidth={room}
	aria-label={t.ui('explore.places')}
>
	{#each places as place (place)}
		<button
			data-place={place}
			aria-current={here === place ? 'location' : undefined}
			onclick={() => tour.visit(place)}
		>
			{t.ui(`explore.${place}` as 'explore.earth')}
		</button>
	{/each}
</nav>

<style>
	.places {
		position: absolute;
		inset-inline-end: var(--edge-r);
		top: 50%;
		transform: translateY(-50%);
		display: grid;
		justify-items: end;
	}
	button {
		position: relative;
		min-height: 40px;
		padding: 0 30px 0 12px;
		font-size: 13px;
		color: var(--ink-2);
		transition: color 0.2s;
		text-shadow: 0 0 6px var(--paper);
	}
	button::after {
		content: '';
		position: absolute;
		inset-inline-end: 0;
		top: 50%;
		width: 12px;
		height: 1px;
		background: var(--rule-strong);
		transition: width 0.25s var(--ease);
	}
	button::before {
		content: '';
		position: absolute;
		inset-inline-end: 0;
		top: 0;
		bottom: 0;
		width: 1px;
		background: var(--rule);
	}
	button:first-child::before {
		top: 50%;
	}
	button:last-child::before {
		bottom: 50%;
	}
	button:hover,
	[aria-current] {
		color: var(--ink);
	}
	button:hover::after,
	[aria-current]::after {
		width: 20px;
		background: var(--ink);
	}
	/* One line at the bottom, between the buttons of both corners. If it is too long it can be pushed along. */
	.row {
		z-index: 2;
		top: auto;
		bottom: calc(var(--edge-b) - 8px);
		inset-inline: calc(var(--edge-l) + 34px) calc(var(--edge-r) + 206px);
		transform: none;
		display: flex;
		justify-content: safe center;
		overflow-x: auto;
		scrollbar-width: none;
		mask-image: linear-gradient(to right, transparent, black 16px calc(100% - 24px), transparent);
		padding-inline: 12px 18px;
	}
	.row button {
		flex: none;
		padding: 0 9px;
	}
	.row button::before {
		display: none;
	}
	.row button::after {
		inset-inline: 9px;
		top: auto;
		bottom: 8px;
		width: auto;
		opacity: 0;
	}
	.row [aria-current]::after {
		opacity: 1;
	}
	@media (max-width: 1023px), (max-height: 520px), (pointer: coarse) {
		.row button {
			min-height: 44px;
		}
	}
	@media (max-width: 700px) {
		.row {
			inset-inline: calc(var(--edge-l) - 18px) 0;
			bottom: calc(var(--edge-b) + 46px);
		}
		/* Between the question mark and the edge, below a table. */
		.row.low {
			inset-inline-start: calc(var(--edge-l) + 34px);
			bottom: var(--edge-b);
		}
	}
</style>
