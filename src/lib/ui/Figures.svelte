<script lang="ts">
	/** The numbers that a step or a view counts while it plays, below its text. */
	import space from '../data/space.json';
	import type { Figure } from '../tour/figures';
	import { type LiveFeed, useTranslator } from './context';
	import { sentencesEnd } from './sentences';

	const {
		feed,
		cues = '',
		below = false,
		room = []
	}: {
		feed: LiveFeed;
		/** The sentences on show, which the numbers stay below. */
		cues?: string;
		/** They follow the list of views, instead of standing below the sentences of the tour. */
		below?: boolean;
		/** All sets of numbers that this place may have to hold. They take their room before they come. */
		room?: readonly (readonly Figure[])[];
	} = $props();
	const t = useTranslator();
	/** For remarks that say of which day a count is. */
	const params = {
		date: t.format.date(space.catalog.date),
		active: t.format.number(space.catalog.active)
	};
	/** What is on show. Labels seldom change, so only they pass through the state of the component. */
	let rows = $state.raw<readonly Figure[]>([]);
	let shown = $state(false);
	const values: HTMLElement[] = $state([]);

	function written({ value, unit, digits = 0, atLeast }: Figure): string {
		const number = t.format.number(value, digits) + (atLeast ? '+' : '');
		if (unit === 'count') return number;
		if (unit === 'year') return t.format.year(value);
		if (unit === 'terabits' || unit === 'megabits') return t.ui(`unit.${unit}`, { value: number });
		const text = t.format.unit(value, unit, 'short', digits);
		return atLeast ? text.replace(t.format.number(value, digits), number) : text;
	}

	/** Where the last sentence ends. Longer ones push the numbers down. */
	let text = $state(0);
	let width = $state(0);
	$effect(() => {
		void cues;
		void width;
		if (!below) text = sentencesEnd();
	});

	const alike = (a: readonly Figure[], b: readonly Figure[]) =>
		a.length === b.length &&
		a.every((f, i) => (['label', 'note', 'remark'] as const).every((key) => f[key] === b[i]![key]));

	$effect(() =>
		feed.read(({ measures: { figures = [] } }) => {
			const any = figures.length > 0;
			if (shown !== any) shown = any;
			// The last numbers stay while they fade.
			if (!any) return;
			if (!alike(rows, figures)) rows = figures;
			for (const [i, figure] of figures.entries()) {
				const el = values[i];
				const text = written(figure);
				if (el && el.textContent !== text) el.textContent = text;
			}
		})
	);
</script>

<svelte:window bind:innerWidth={width} />

<dl
	class="figures"
	style:--text="{Math.round(text)}px"
	class:on={shown}
	class:below
	aria-hidden="true"
	data-testid="figures"
>
	{#each rows as row, i (row.label)}
		<div>
			<dt>{t.ui(row.label)}</dt>
			<dd bind:this={values[i]}>{written(row)}</dd>
			{#if row.note}<dd class="note">{t.ui(row.note, params)}</dd>{/if}
			{#if row.remark}<dd class="note">{t.ui(row.remark)}</dd>{/if}
		</div>
	{/each}
</dl>
{#each room as set, n (n)}
	<dl class="figures below held" aria-hidden="true">
		{#each set as row (row.label)}
			<div>
				<dt>{t.ui(row.label)}</dt>
				<dd>{written(row)}</dd>
				{#if row.note}<dd class="note">{t.ui(row.note, params)}</dd>{/if}
			</div>
		{/each}
	</dl>
{/each}

<style>
	.figures {
		position: absolute;
		inset-inline-start: var(--edge-l);
		top: max(clamp(112px, 23vh, 260px) + clamp(150px, 13vw, 210px), var(--text) + 20px);
		/* Narrower than the sentences: a remark of several lines must not reach into the picture. */
		max-width: min(300px, 21vw);
		margin: 0;
		display: grid;
		gap: 14px;
		opacity: 0;
		visibility: hidden;
		transition:
			opacity 0.5s var(--ease),
			top 0.4s var(--ease),
			visibility 0s 0.5s;
		pointer-events: none;
		text-shadow: 0 0 8px var(--paper);
	}
	.below {
		position: static;
		flex: none;
		max-width: none;
		margin-top: 14px;
	}
	.below {
		grid-area: 1 / 1;
	}
	/* Numbers that are gone leave their room at once, unless it is held for the next ones. */
	.below:not(.on, .held) {
		position: absolute;
	}
	.on {
		opacity: 1;
		visibility: visible;
		transition-delay: 0s;
	}
	dt {
		font-size: 13px;
		line-height: 1.3;
		color: var(--ink-2);
	}
	dd {
		margin: 2px 0 0;
		font: var(--display-weight) 21px/1.25 var(--serif);
		font-variant-numeric: tabular-nums;
		letter-spacing: -0.02em;
		min-height: 1.25em;
	}
	dd.note {
		font: 400 13px/1.35 var(--sans);
		letter-spacing: 0;
		color: var(--ink-2);
		min-height: 0;
	}
	@media (max-aspect-ratio: 95/100) {
		.figures {
			top: max(var(--edge-t) + 66px + clamp(120px, 32vw, 200px), var(--text) + 16px);
			display: flex;
			flex-wrap: wrap;
			gap: 8px 26px;
			max-width: none;
			inset-inline-end: var(--edge-r);
		}
		/* They lie on the picture here, on the paper of the names but without its edges. In the dark they need none. */
		.figures {
			isolation: isolate;
		}
		.figures > div {
			position: relative;
		}
		:global(.scene:not(.deep, .dusk)) .figures > div::before {
			content: '';
			position: absolute;
			inset: -7px -13px;
			z-index: -1;
			background: var(--paper);
			filter: blur(8px);
		}
		dd {
			font-size: clamp(16px, 4.4vw, 21px);
		}
		/* The list is below the picture; its numbers stay above, in the corner of the picture. */
		.below {
			position: fixed;
			top: calc(var(--edge-t) + 72px);
			margin: 0;
		}
		.held {
			display: none;
		}
	}
	@media (max-height: 820px) and (min-aspect-ratio: 95/100) {
		.below {
			display: flex;
			gap: 24px;
		}
	}
	@media (max-height: 480px) and (min-aspect-ratio: 95/100) {
		.figures {
			top: auto;
			/* Above the strip that shows how far the tour is. */
			bottom: calc(var(--edge-b) + 69px);
			display: flex;
			max-width: 36vw;
			gap: 28px;
		}
		.below {
			bottom: auto;
		}
		dd {
			font-size: 16px;
		}
	}
	/* On a large screen the picture grows, and the words in it grow with it. */
	@media (min-width: 1800px) and (min-height: 950px) {
		dt,
		dd.note {
			font-size: 15px;
		}
		dd {
			font-size: 24px;
		}
	}
</style>
