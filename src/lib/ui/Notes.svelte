<script lang="ts">
	import {
		BUILDING,
		CRUISE_ALTITUDE,
		HDD_STACK,
		ISS_ALTITUDE,
		LOW_ORBIT_LIMIT,
		MOON_DISTANCE,
		PERSON,
		TAIPEI_101
	} from '../physics/facts';
	import type { NoteId } from '../engine/annotations';
	import { type LiveFeed, useTranslator } from './context';

	const { feed }: { feed: LiveFeed } = $props();
	const t = useTranslator();
	const f = t.format;
	const m = (metres: number, digits = 0) => f.unit(metres, 'meter', 'short', digits);
	const km = (metres: number) => f.unit(metres / 1000, 'kilometer');

	const notes: { id: NoteId; name: string; value: string }[] = [
		{ id: 'person', name: t.ui('note.person'), value: m(PERSON, 2) },
		{ id: 'building', name: t.ui('note.building'), value: m(BUILDING) },
		{ id: 'tower', name: t.ui('note.tower'), value: m(TAIPEI_101) },
		{ id: 'airliner', name: t.ui('note.airliner'), value: km(CRUISE_ALTITUDE) },
		{ id: 'station', name: t.ui('note.station'), value: km(ISS_ALTITUDE) },
		{ id: 'orbit', name: t.ui('note.orbit'), value: km(LOW_ORBIT_LIMIT) },
		{ id: 'zettabyte', name: t.ui('note.zettabyte'), value: km(HDD_STACK) },
		{ id: 'earth', name: t.ui('note.earth'), value: '' },
		{ id: 'moon', name: t.ui('note.moon'), value: km(MOON_DISTANCE) }
	];
	const elements: Partial<Record<NoteId, HTMLElement>> = $state({});

	$effect(() =>
		feed.read((live) => {
			for (const note of live.notes) {
				const el = elements[note.id];
				if (!el) continue;
				const opacity = note.opacity < 0.02 ? '0' : note.opacity.toFixed(2);
				if (el.style.opacity !== opacity) el.style.opacity = opacity;
				if (opacity === '0') continue;
				if (el.dataset.placement !== note.placement) el.dataset.placement = note.placement;
				const width = (el.firstElementChild as HTMLElement).offsetWidth;
				let { x, y } = note;
				if (note.placement === 'side') {
					// Near the edge of the window the label moves to the other side of its subject.
					const flip = note.left || x + note.radius + width + 40 > innerWidth;
					el.classList.toggle('flip', flip);
					x += flip ? -note.radius : note.radius;
				} else {
					y += note.placement === 'above' ? -note.radius - 8 : 9;
					if (note.placement === 'above')
						x = Math.min(Math.max(x, width / 2 + 12), innerWidth - width / 2 - 12);
				}
				el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
			}
		})
	);
</script>

<div class="notes" aria-hidden="true">
	{#each notes as note (note.id)}
		<div class="note" data-placement="side" bind:this={elements[note.id]} style="opacity: 0">
			<span class="text">
				{#if note.name}<span class="name">{note.name}</span>{/if}
				{#if note.value}<span class="value">{note.value}</span>{/if}
			</span>
		</div>
	{/each}
</div>

<style>
	.notes {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
	}
	.note {
		position: absolute;
		top: 0;
		left: 0;
		will-change: transform;
		font-size: 13px;
		line-height: 1.35;
		white-space: nowrap;
		text-shadow:
			0 0 4px var(--paper),
			0 0 8px var(--paper);
	}
	.text {
		position: absolute;
		display: grid;
	}
	.value {
		font: 400 12.5px/1.4 var(--mono);
		color: var(--ink-2);
	}
	.note:global([data-placement='side']) .text {
		left: 30px;
		top: -9px;
	}
	.note:global([data-placement='side'])::before {
		content: '';
		position: absolute;
		left: 6px;
		top: 0;
		width: 18px;
		height: 1px;
		background: var(--rule-strong);
	}
	.note:global(.flip[data-placement='side']) .text {
		left: auto;
		right: 30px;
		text-align: right;
	}
	.note:global(.flip[data-placement='side'])::before {
		left: -24px;
	}
	.note:global([data-placement='above']) .text {
		transform: translate(-50%, -100%);
		text-align: center;
	}
	.note:global([data-placement='below']) .text {
		transform: translateX(-50%);
		top: 4px;
	}
	.note:global([data-placement='below'])::before {
		content: '';
		position: absolute;
		left: 0;
		top: -15px;
		width: 1px;
		height: 12px;
		background: var(--rule-strong);
	}
	/* On a large screen the picture grows, and the words in it grow with it. */
	@media (min-width: 1800px) and (min-height: 950px) {
		.note {
			font-size: 15px;
		}
		.value {
			font-size: 14px;
		}
	}
</style>
