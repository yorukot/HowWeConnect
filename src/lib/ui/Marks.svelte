<script lang="ts">
	import type { UiKey } from '../i18n/types';
	import type { Live } from '../engine/experience';
	import { type LiveFeed, useTranslator } from './context';
	import { type Box, meet } from './labels';

	/** Names on small poles above the things they belong to, in the neighbourhood and on its maps. */
	const {
		feed,
		cues,
		prefix = 'travel',
		lit = null,
		enter
	}: {
		feed: LiveFeed;
		cues: string;
		/** Group of the texts that hold the names. */
		prefix?: string;
		/** The name whose thing is under the pointer. */
		lit?: string | null;
		/** The names can be chosen, and lead somewhere. */
		enter?: (id: string) => void;
	} = $props();
	const t = useTranslator();

	/** Height of a pole, and the least distance from the edge of the window. */
	const POLE = 34;
	const EDGE = 12;
	/** Share of a wide window that is clear paper behind the sentences. */
	const COLUMN = 0.24;

	let ids = $state.raw<string[]>([]);
	const elements: Record<string, HTMLElement> = $state({});
	let width = $state(0);
	let height = $state(0);

	/** Where the sentences stand, which a name may not cover. */
	let text: Box[] = [];
	$effect(() => {
		void cues;
		void width;
		text = [...document.querySelectorAll('[data-caption].on')].map((el) => {
			const range = document.createRange();
			range.selectNodeContents(el);
			return range.getBoundingClientRect();
		});
		if (feed.last) place(feed.last);
	});

	function place({ marks }: Live) {
		const now = marks.map((m) => m.id);
		if (now.join() !== ids.join()) ids = now;
		const taken: Box[] = [...text];
		for (const { id, x, y, visible } of marks) {
			const el = elements[id];
			if (!el) continue;
			const name = el.lastElementChild as HTMLElement;
			const [w, h] = [name.offsetWidth, name.offsetHeight];
			const free = (pole: number): Box | null => {
				const left = Math.min(Math.max(x - 10, EDGE), width - w - EDGE);
				const box = { left, top: y - pole - h, right: left + w, bottom: y - pole };
				return box.top > 56 && !taken.some((b) => meet(b, box)) ? box : null;
			};
			const start = width > height ? width * COLUMN : EDGE;
			const inside = visible && x > start && x < width - EDGE && y > 60 && y < height - 60;
			const pole = inside ? [1, 1.7, 2.6].map((k) => k * POLE).find((p) => free(p)) : undefined;
			el.style.opacity = pole ? '1' : '0';
			if (!pole) continue;
			const box = free(pole)!;
			taken.push(box);
			el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
			el.style.setProperty('--pole', `${pole}px`);
			el.style.setProperty('--dx', `${(box.left - x).toFixed(1)}px`);
		}
	}
	$effect(() => feed.read(place));
	$effect(() => {
		void ids;
		if (feed.last) place(feed.last);
	});
</script>

<div class="marks" aria-hidden={!enter} bind:clientWidth={width} bind:clientHeight={height}>
	{#each ids as id (id)}
		<div class="mark" bind:this={elements[id]} style="opacity: 0">
			{#if enter}
				<button class:lit={lit === id} onclick={() => enter(id)}>{t.ui(`${prefix}.${id}` as UiKey)}</button>
			{:else}
				<span>{t.ui(`${prefix}.${id}` as UiKey)}</span>
			{/if}
		</div>
	{/each}
</div>

<style>
	.marks {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
	}
	.mark {
		position: absolute;
		top: 0;
		left: 0;
		transition: opacity 0.5s;
	}
	.mark::before {
		content: '';
		position: absolute;
		left: 0;
		bottom: 0;
		width: 1px;
		height: var(--pole, 34px);
		background: var(--ink);
		opacity: 0.6;
	}
	.mark::after {
		content: '';
		position: absolute;
		left: -2px;
		top: -2.5px;
		width: 5px;
		height: 5px;
		border-radius: 50%;
		background: var(--ink);
	}
	.mark > :last-child {
		position: absolute;
		left: var(--dx, -10px);
		bottom: var(--pole, 34px);
		padding: 2px 8px 3px;
		font-size: 13px;
		line-height: 1.35;
		white-space: nowrap;
		background: var(--paper);
	}
	button {
		pointer-events: auto;
		transition: color 0.2s;
	}
	/* A finger needs more than the size of the word. */
	button::after {
		content: '';
		position: absolute;
		inset: -10px -4px;
	}
	button:hover,
	button.lit {
		color: var(--data);
	}
	@media (max-width: 700px), (max-height: 480px) {
		.mark > :last-child {
			font-size: 12px;
			padding: 1px 6px 2px;
		}
	}
</style>
