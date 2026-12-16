<script lang="ts">
	/** The numbers that a step or a view counts while it plays, below its text. */
	import type { Figure } from '../tour/figures';
	import { type LiveFeed, useTranslator } from './context';

	const { feed }: { feed: LiveFeed } = $props();
	const t = useTranslator();
	/** What is on show. Labels seldom change, so only they pass through the state of the component. */
	let rows = $state.raw<readonly Figure[]>([]);
	let shown = $state(false);
	const values: HTMLElement[] = $state([]);

	function written({ value, unit, digits = 0, atLeast }: Figure): string {
		const number = t.format.number(value, digits) + (atLeast ? '+' : '');
		if (unit === 'count') return number;
		if (unit === 'terabits' || unit === 'megabits') return t.ui(`unit.${unit}`, { value: number });
		const text = t.format.unit(value, unit, 'short', digits);
		return atLeast ? text.replace(t.format.number(value, digits), number) : text;
	}

	const alike = (a: readonly Figure[], b: readonly Figure[]) =>
		a.length === b.length && a.every((f, i) => f.label === b[i]!.label && f.note === b[i]!.note);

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

<dl class="figures" class:on={shown} aria-hidden="true" data-testid="figures">
	{#each rows as row, i (row.label)}
		<div>
			<dt>{t.ui(row.label)}</dt>
			<dd bind:this={values[i]}>{written(row)}</dd>
			{#if row.note}<dd class="note">{t.ui(row.note)}</dd>{/if}
		</div>
	{/each}
</dl>

<style>
	.figures {
		position: absolute;
		inset-inline-start: var(--edge-l);
		top: calc(clamp(112px, 23vh, 260px) + clamp(150px, 13vw, 210px));
		margin: 0;
		display: grid;
		gap: 14px;
		opacity: 0;
		visibility: hidden;
		transition:
			opacity 0.5s var(--ease),
			visibility 0s 0.5s;
		pointer-events: none;
		text-shadow: 0 0 8px var(--paper);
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
		font: 400 21px/1.25 var(--mono);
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
			top: calc(var(--edge-t) + 66px + clamp(120px, 32vw, 200px));
			display: flex;
			gap: 26px;
		}
		dd {
			font-size: clamp(16px, 4.4vw, 21px);
		}
	}
	@media (max-height: 480px) and (min-aspect-ratio: 95/100) {
		.figures {
			top: auto;
			bottom: calc(var(--edge-b) + 58px);
			display: flex;
			gap: 28px;
		}
		dd {
			font-size: 16px;
		}
	}
</style>
