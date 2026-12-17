<script lang="ts">
	import { SEQUENCE } from '../tour/sequence';
	import type { CueKey } from '../i18n/types';
	import type { Status } from '../engine/experience';
	import { useTranslator } from './context';
	import { cueParams } from './values';
	import { DIVIDE_LAYOUT, type Layout } from './layouts';

	const {
		status,
		live
	}: {
		status: Status;
		/** The text of a cue that changes while it is on show (`Layout.live`), as it reads now. */
		live?: (key: CueKey) => string;
	} = $props();
	const t = useTranslator();

	/** Row of the text column each cue sits in, and whether it is a sentence or a figure. */
	const LAYOUT: Record<CueKey, Layout> = {
		'traffic.lead': { row: 1 },
		'traffic.figure': { row: 2, figure: 'large' },
		'question.lead': { row: 1 },
		'stack.this': { row: 1 },
		'stack.need': { row: 1 },
		'stack.count': { row: 2, figure: 'medium' },
		'stack.result': { row: 1 },
		'stack.just': { row: 2 },
		'multiply.by': { row: 1 },
		'multiply.year': { row: 2 },
		'second.every': { row: 1 },
		'second.figure': { row: 2, figure: 'large', wide: true },
		'sample.question': { row: 1 },
		'sample.imagine': { row: 1 },
		'sample.unit': { row: 2 },
		'streaming.most': { row: 1 },
		'streaming.share': { row: 2, figure: 'large' },
		'streaming.demand': { row: 3 },
		'remaining.question': { row: 1 },
		'remaining.messaging': { row: 2 },
		'apps.question': { row: 1 },
		'apps.largest': { row: 1 },
		'apps.share': { row: 2, figure: 'large' },
		'companies.same': { row: 1 },
		'companies.largest': { row: 1 },
		'companies.share': { row: 2, figure: 'large' },
		'networks.home': { row: 1 },
		'networks.netflix': { row: 1 },
		'networks.social': { row: 1 },
		'asking.seen': { row: 1 },
		'asking.who': { row: 2 },
		'people.imagine': { row: 1 },
		'people.online': { row: 2 },
		'people.offline': { row: 3 },
		'connections.alone': { row: 1 },
		'connections.unit': { row: 1 },
		'connections.machines': { row: 2 },
		'quiet.question': { row: 1 },
		'quiet.cards': { row: 1 },
		'quiet.thousand': { row: 1 },
		'quiet.data': { row: 2 },
		'pages.another': { row: 1 },
		'pages.unit': { row: 1 },
		'pages.bots': { row: 2 },
		'pages.share': { row: 3, figure: 'large' },
		'counting.depends': { row: 1 },
		'counting.files': { row: 2 },
		'crawlers.question': { row: 1 },
		'crawlers.training': { row: 1 },
		'crawlers.asked': { row: 2 },
		'return.how': { row: 1 },
		'connect.lead': { row: 1 },
		'local.ethernet': { row: 1 },
		'local.wifi': { row: 1 },
		'local.shared': { row: 1 },
		'cellular.another': { row: 1 },
		'cellular.station': { row: 1 },
		'cellular.physical': { row: 1 },
		'provider.lead': { row: 1 },
		'internet.single': { row: 1 },
		'internet.independent': { row: 1 },
		'internet.direct': { row: 1 },
		'internet.pairs': { row: 1 },
		'internet.shared': { row: 1 },
		'internet.each': { row: 1 },
		'internet.together': { row: 1 },
		'coast.cities': { row: 1 },
		'coast.ocean': { row: 1 },
		'coast.how': { row: 2 },
		'crossing.beneath': { row: 1 },
		'crossing.toucheng': { row: 1 },
		'crossing.station': { row: 1 },
		'crossing.chamber': { row: 1 },
		'descent.deep': { row: 1 },
		'descent.expect': { row: 1 },
		'descent.thin': { row: 1 },
		'descent.layers': { row: 1 },
		'light.inside': { row: 1 },
		'light.speed': { row: 1 },
		'light.example': { row: 1 },
		'capacity.question': { row: 1 },
		'capacity.multiple': { row: 1 },
		'capacity.pair': { row: 1 },
		'capacity.drives': { row: 1 },
		'planet.one': { row: 1 },
		'planet.hundreds': { row: 1 },
		'planet.length': { row: 1 },
		'planet.circle': { row: 1 },
		'records.longest': { row: 1 },
		'records.countries': { row: 1 },
		'above.question': { row: 1 },
		'aloft.online': { row: 1 },
		'onboard.wifi': { row: 1 },
		'radome.antenna': { row: 1 },
		'towers.some': { row: 1 },
		'towers.phone': { row: 1 },
		'towers.ocean': { row: 1 },
		'relay.relays': { row: 1 },
		'gateway.same': { row: 1 },
		'distance.why': { row: 1 },
		'distance.low': { row: 1 },
		'distance.high': { row: 2 },
		'distance.matters': { row: 1 },
		'distance.latency': { row: 2 },
		'adrift.coast': { row: 1 },
		'mountains.sky': { row: 1 },
		'ice.even': { row: 1 },
		'together.reach': { row: 1 },
		'lookup.aircraft': { row: 1 },
		'lookup.satellite': { row: 2 },
		'lookup.many': { row: 1 },
		'dots.closer': { row: 1 },
		'dots.every': { row: 1 },
		'dots.navigate': { row: 1 },
		'dots.watch': { row: 2 },
		'dots.connect': { row: 3 },
		'heights.far': { row: 1 },
		'heights.closer': { row: 1 },
		'orbits.coverage': { row: 1 },
		'orbits.height': { row: 2 },
		'cover.small': { row: 1 },
		'cover.gaps': { row: 1 },
		'cover.together': { row: 1 },
		'demand.why': { row: 1 },
		'demand.reaching': { row: 1 },
		'demand.serving': { row: 2 },
		'owners.thousands': { row: 1 },
		'owners.who': { row: 2 },
		'spacecraft.always': { row: 1 },
		'spacecraft.other': { row: 1 },
		'lasers.using': { row: 1 },
		'paths.two': { row: 1 },
		'race.which': { row: 1 },
		'race.glass': { row: 1 },
		'race.longer': { row: 1 },
		'race.real': { row: 2 },
		'race.answer': { row: 1 },
		'race.physics': { row: 2 },
		'race.more': { row: 3 },
		'both.question': { row: 1 },
		'both.reach': { row: 1 },
		'both.carry': { row: 1 },
		'both.share': { row: 1 },
		'both.count': { row: 1 },
		'both.requests': { row: 1 },
		'message.both': { row: 1 },
		'offline.routes': { row: 1 },
		'offline.question': { row: 1 },
		// Part 08, one file for each scene in `layouts/`.
		...DIVIDE_LAYOUT
	};

	/** A text with its figure set apart: what comes before `[[`, the figure, and what follows `]]`. */
	const parts = (text: string) => {
		// A number stays on the line of the word that counts it: "about 2 billion", never "2 / billion".
		text = text.replace(/(\d) (?=\p{L})/gu, '$1\u00a0');
		const [, before = '', large = '', after = ''] = /^(.*?)\[\[(.*?)\]\](.*)$/s.exec(text) ?? [];
		return { before, large, after };
	};

	const shown = $derived(new Set(status.mode === 'tour' ? status.cues.split(' ') : []));
	const steps = SEQUENCE.map((step, index) => ({
		id: step.id,
		index,
		cues: step.cues.map((cue) => {
			const key = cue.id as CueKey;
			const { params, count } = cueParams(t, key);
			const text = t.cue(key, params, count);
			return { key, text, ...parts(text), ...LAYOUT[key] };
		})
	}));
	// Said once as they appear; the numbers that keep running are not read out again and again.
	const spoken = $derived(
		steps[status.index]?.cues
			.filter((c) => shown.has(c.key))
			.map((c) => (c.live && live ? live(c.key) : c.text).replace(/\[\[|\]\]/g, ''))
			.join(' ') ?? ''
	);

	/** What the changing cues on show read now, written some times a second. */
	let running: Partial<Record<CueKey, ReturnType<typeof parts> & { text: string }>> = $state({});
	$effect(() => {
		const keys = live ? (steps[status.index]?.cues.filter((c) => c.live && shown.has(c.key)) ?? []) : [];
		if (!live || !keys.length) return;
		const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
		const write = () => {
			const next: typeof running = {};
			for (const { key } of keys) {
				const text = live(key);
				next[key] = { text, ...parts(text) };
			}
			running = next;
		};
		let timer = 0;
		const run = () => {
			clearInterval(timer);
			if (document.hidden) return;
			write();
			timer = window.setInterval(write, quiet ? 1000 : 1000 / 12);
		};
		run();
		document.addEventListener('visibilitychange', run);
		return () => {
			clearInterval(timer);
			document.removeEventListener('visibilitychange', run);
		};
	});
	const scene = $derived(
		status.mode === 'tour' && steps[status.index]
			? t.scene(steps[status.index]!.id as Parameters<typeof t.scene>[0])
			: ''
	);
</script>

<div class="captions" aria-hidden="true">
	{#each steps as step (step.id)}
		<div class="step" class:current={status.mode === 'tour' && step.index === status.index}>
			{#each step.cues as cue (cue.key)}
				{@const now = (cue.live && running[cue.key]) || cue}
				<p
					class={['line', cue.figure, cue.wrap && 'wrap', cue.wide && 'wide']}
					class:basis={cue.key === 'apps.share' || cue.key === 'companies.share'}
					class:on={step.index === status.index && shown.has(cue.key)}
					data-caption
					style:grid-row={cue.span ? `${cue.row} / span ${cue.span}` : cue.row}
				>
					{#if now.large}
						{now.before}<span class="value">{now.large}</span><span class="unit">{now.after}</span>
					{:else}
						{now.text}
					{/if}
				</p>
			{/each}
		</div>
	{/each}
</div>
<div class="visually-hidden" aria-live="polite">{spoken}</div>
<p class="visually-hidden" aria-live="polite">{scene}</p>

<style>
	.captions {
		position: absolute;
		top: clamp(112px, 23vh, 260px);
		inset-inline-start: var(--edge-l);
		width: min(max(400px, 27.8vw), 34vw, 540px);
		pointer-events: none;
	}
	.step {
		position: absolute;
		inset: 0 auto auto 0;
		width: 100%;
		display: grid;
		visibility: hidden;
		transition: visibility 0s 0.4s;
	}
	.step.current {
		visibility: visible;
		transition-delay: 0s;
	}
	.line {
		grid-column: 1;
		margin: 0;
		font: var(--text-weight) clamp(26px, 2.35vw, 45px) / 1.16 var(--serif);
		letter-spacing: -0.008em;
		text-wrap: balance;
		opacity: 0;
		transform: translateY(6px);
		transition:
			opacity 0.35s var(--ease),
			transform 0.35s var(--ease);
		align-self: start;
		/* A breath of paper behind the letters where a line passes underneath. */
		text-shadow:
			0 0 6px var(--paper),
			0 0 14px var(--paper),
			0 0 2px var(--paper);
	}
	.line + .line {
		margin-top: 0.55em;
	}
	.step.current .on {
		opacity: 1;
		transform: none;
		transition-duration: 0.7s;
	}
	.line[style*='grid-row: 1'] {
		margin-top: 0;
	}
	.value {
		font-weight: var(--display-weight);
	}
	.large,
	.medium {
		white-space: nowrap;
		margin-top: 0.1em;
	}
	.large .value {
		font-size: clamp(92px, 9.4vw, 180px);
		line-height: 0.92;
		letter-spacing: -0.035em;
	}
	.medium .value {
		font-size: clamp(44px, 4vw, 77px);
		line-height: 1;
		letter-spacing: -0.02em;
		color: var(--data);
	}
	.large .unit {
		margin-inline-start: 0.14em;
	}
	.large.basis .unit {
		display: block;
		margin: 0.6em 0 0;
		font: 400 14px/1.4 var(--sans);
		letter-spacing: normal;
		white-space: normal;
		color: var(--ink-2);
	}
	.wrap {
		white-space: normal;
		text-wrap: balance;
	}
	.title {
		margin-top: 0;
	}
	.title .value {
		display: block;
		font-size: clamp(56px, 5.6vw, 108px);
		line-height: 0.98;
		letter-spacing: -0.03em;
		text-wrap: balance;
	}

	/* In the narrow column beside the picture, scale longer figures and their units together. */
	@media (aspect-ratio > 95/100) and (height > 480px) {
		.wide {
			font-size: clamp(21px, 2vw, 38px);
		}
		.wide.large .value {
			font-size: 3.85em;
		}
		.wide.medium .value {
			font-size: 1.75em;
		}
		.wide.title .value {
			font-size: 2.3em;
		}
	}
	@media (max-aspect-ratio: 95/100) {
		.captions {
			top: calc(var(--edge-t) + 66px);
			inset-inline: var(--edge-l) var(--edge-r);
			width: auto;
			max-width: 620px;
		}
		.line {
			font-size: clamp(21px, 6.6vw, 42px);
		}
		.large .value {
			font-size: clamp(72px, 23vw, 168px);
		}
		.medium .value {
			font-size: clamp(34px, 11vw, 76px);
		}
		.title .value {
			font-size: clamp(42px, 13.5vw, 96px);
		}
		/* Keep the source beside the percentage, above the drives on short portrait screens. */
		.step:has(.basis) .line {
			font-size: clamp(18px, min(6.6vw, 3vh), 42px);
		}
		.large.basis {
			display: flex;
			align-items: center;
			gap: 14px;
		}
		.large.basis .value {
			font-size: clamp(48px, min(19vw, 9vh), 132px);
		}
		.large.basis .unit {
			margin: 0;
			font-size: clamp(12px, 3.5vw, 14px);
			text-wrap: balance;
		}
	}
	@media (max-width: 700px) and (max-aspect-ratio: 95/100) {
		.captions {
			top: calc(var(--edge-t) + 80px);
		}
	}
	@media (max-height: 480px) and (min-aspect-ratio: 95/100) {
		.captions {
			top: 64px;
			width: 36vw;
		}
		.line {
			font-size: 22px;
		}
		.large .value {
			font-size: 72px;
		}
		.medium .value {
			font-size: 34px;
		}
		.title .value {
			font-size: 46px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.line {
			transform: none;
		}
	}
</style>
