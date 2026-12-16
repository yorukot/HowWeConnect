<script lang="ts">
	import { CHAINS } from '../physics/facts';
	import { easeInOut } from '../world/math';
	import { SEQUENCE } from '../tour/sequence';
	import type { CueKey } from '../i18n/types';
	import type { Status } from '../engine/experience';
	import { type LiveFeed, useTranslator } from './context';
	import { cueParams } from './values';

	const { status, feed, reduced }: { status: Status; feed: LiveFeed; reduced: boolean } = $props();
	const t = useTranslator();

	/** Row of the text column each cue sits in, and whether it is a sentence or a figure. */
	const LAYOUT: Record<CueKey, { row: number; figure?: 'large' | 'medium' }> = {
		'traffic.lead': { row: 1 },
		'traffic.figure': { row: 2, figure: 'large' },
		'question.figure': { row: 2, figure: 'large' },
		'question.lead': { row: 3 },
		'stack.this': { row: 1 },
		'stack.need': { row: 1 },
		'stack.count': { row: 2, figure: 'medium' },
		'stack.result': { row: 1 },
		'chain.what': { row: 1 },
		'chain.fill': { row: 1 },
		'chain.reach': { row: 1 },
		'chain.just': { row: 2 },
		'multiply.by': { row: 1 },
		'multiply.year': { row: 2 },
		'second.figure': { row: 1, figure: 'large' },
		'second.every': { row: 2 },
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
		'internet.independent': { row: 2 },
		'internet.direct': { row: 1 },
		'internet.shared': { row: 1 },
		'internet.information': { row: 1 },
		'internet.together': { row: 1 },
		'coast.cities': { row: 1 },
		'coast.ocean': { row: 1 },
		'coast.how': { row: 2 },
		'crossing.beneath': { row: 1 },
		'crossing.toucheng': { row: 1 },
		'descent.deep': { row: 1 },
		'descent.expect': { row: 1 },
		'descent.thin': { row: 1 },
		'descent.layers': { row: 1 },
		'light.inside': { row: 1 },
		'light.speed': { row: 1 },
		'light.example': { row: 1 },
		'light.question': { row: 1 },
		'light.multiple': { row: 1 },
		'light.pair': { row: 1 },
		'light.drives': { row: 1 },
		'planet.one': { row: 1 },
		'planet.hundreds': { row: 1 },
		'planet.length': { row: 1 },
		'planet.circle': { row: 1 },
		'records.longest': { row: 1 },
		'records.countries': { row: 1 },
		'above.question': { row: 1 },
		'aloft.crossing': { row: 1 },
		'aloft.height': { row: 2 },
		'aloft.online': { row: 1 },
		'onboard.starts': { row: 1 },
		'onboard.wifi': { row: 2 },
		'radome.antenna': { row: 1 },
		'towers.some': { row: 1 },
		'towers.phone': { row: 1 },
		'towers.ocean': { row: 1 },
		'relay.up': { row: 1 },
		'relay.relays': { row: 1 },
		'gateway.same': { row: 1 },
		'distance.stream': { row: 1 },
		'distance.message': { row: 2 },
		'distance.why': { row: 3 },
		'distance.low': { row: 1 },
		'distance.high': { row: 2 },
		'distance.matters': { row: 1 },
		'distance.latency': { row: 1 },
		'sharing.imagine': { row: 1 },
		'sharing.fast': { row: 1 },
		'sharing.until': { row: 2 },
		'equipment.same': { row: 1 },
		'equipment.matter': { row: 1 },
		'adrift.plane': { row: 1 },
		'adrift.nowhere': { row: 2 },
		'adrift.coast': { row: 1 },
		'adrift.connected': { row: 2 },
		'mountains.fiber': { row: 1 },
		'mountains.towers': { row: 2 },
		'mountains.sky': { row: 3 },
		'ice.even': { row: 1 },
		'together.oceans': { row: 1 },
		'together.clouds': { row: 2 },
		'together.reach': { row: 3 },
		'lookup.aircraft': { row: 1 },
		'lookup.satellite': { row: 2 },
		'lookup.many': { row: 1 },
		'dots.closer': { row: 1 },
		'dots.every': { row: 1 },
		'dots.navigate': { row: 1 },
		'dots.watch': { row: 2 },
		'dots.connect': { row: 3 },
		'dots.single': { row: 1 },
		'heights.far': { row: 1 },
		'heights.closer': { row: 1 },
		'orbits.speed': { row: 1 },
		'orbits.moving': { row: 1 },
		'orbits.still': { row: 2 },
		'cover.small': { row: 1 },
		'cover.leaves': { row: 2 },
		'cover.gaps': { row: 1 },
		'cover.together': { row: 1 },
		'demand.why': { row: 1 },
		'demand.reaching': { row: 1 },
		'demand.serving': { row: 2 },
		'owners.thousands': { row: 1 },
		'owners.who': { row: 2 },
		'spacecraft.always': { row: 1 },
		'spacecraft.other': { row: 2 },
		'lasers.using': { row: 1 },
		'paths.two': { row: 1 },
		'race.which': { row: 1 },
		'race.glass': { row: 1 },
		'race.longer': { row: 1 },
		'race.physics': { row: 1 },
		'race.more': { row: 2 },
		'both.question': { row: 1 },
		'both.reach': { row: 1 },
		'both.carry': { row: 1 },
		'both.share': { row: 1 },
		'both.count': { row: 1 },
		'both.requests': { row: 2 },
		'message.both': { row: 1 },
		'offline.continents': { row: 1 },
		'offline.oceans': { row: 2 },
		'offline.sky': { row: 3 },
		'offline.question': { row: 1 }
	};

	const shown = $derived(new Set(status.mode === 'tour' ? status.cues.split(' ') : []));
	const steps = SEQUENCE.map((step, index) => ({
		id: step.id,
		index,
		cues: step.cues.map((cue) => {
			const key = cue.id as CueKey;
			const { params, count } = cueParams(t, key);
			const text = t.cue(key, params, count);
			const [, before = '', large = '', after = ''] = /^(.*?)\[\[(.*?)\]\](.*)$/s.exec(text) ?? [];
			return { key, text, before, large, after, ...LAYOUT[key] };
		})
	}));
	const spoken = $derived(
		steps[status.index]?.cues
			.filter((c) => shown.has(c.key))
			.map((c) => c.text.replace(/\[\[|\]\]/g, ''))
			.join(' ') ?? ''
	);
	const scene = $derived(
		status.mode === 'tour' && steps[status.index]
			? t.scene(steps[status.index]!.id as Parameters<typeof t.scene>[0])
			: ''
	);

	// The figure of the first step turns into the one of the second: 9.2 falls to 1.
	let morph: HTMLElement | undefined = $state();
	let unit: HTMLElement | undefined = $state();
	const question = SEQUENCE.findIndex((s) => s.id === 'question');
	$effect(() =>
		feed.read((live) => {
			if (!morph || !unit || status.index !== question) return;
			const k = reduced ? 1 : easeInOut((live.time - 0.5) / 1.6);
			const value = CHAINS + (1 - CHAINS) * k;
			const text = k >= 1 ? t.format.decimal(1) : t.format.number(value, 1);
			if (morph.textContent === text) return;
			morph.textContent = text;
			const whole = t.cue('question.figure', { value: text }, k >= 1 ? 1 : value);
			unit.textContent = whole.slice(whole.indexOf(']]') + 2);
		})
	);
</script>

<div class="captions" aria-hidden="true">
	{#each steps as step (step.id)}
		<div class="step" class:current={status.mode === 'tour' && step.index === status.index}>
			{#if step.id === 'question'}
				<!-- Holds the space of the sentence above, so the figure stays where it was. -->
				<p class="line ghost" style:grid-row={1}>{steps[0]!.cues[0]!.text}</p>
			{/if}
			{#each step.cues as cue (cue.key)}
				<p
					class={['line', cue.figure, cue.key === 'question.figure' && 'instant']}
					class:on={step.index === status.index && shown.has(cue.key)}
					data-caption
					style:grid-row={cue.row}
				>
					{#if cue.key === 'question.figure'}
						<span class="value" bind:this={morph}>{cue.large}</span><span class="unit" bind:this={unit}>
							{cue.after}
						</span>
					{:else if cue.large}
						{cue.before}<span class="value">{cue.large}</span><span class="unit">{cue.after}</span>
					{:else}
						{cue.text}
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
		width: min(400px, 34vw);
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
		font: 400 clamp(26px, 2.35vw, 38px) / 1.16 var(--serif);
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
	.ghost {
		visibility: hidden;
	}
	.instant {
		transition: none;
	}
	.large,
	.medium {
		white-space: nowrap;
		margin-top: 0.1em;
	}
	.large .value {
		font-size: clamp(92px, 9.4vw, 168px);
		line-height: 0.92;
		letter-spacing: -0.035em;
	}
	.medium .value {
		font-size: clamp(44px, 4vw, 66px);
		line-height: 1;
		letter-spacing: -0.02em;
		color: var(--data);
	}
	.large .unit {
		margin-inline-start: 0.14em;
	}

	@media (max-aspect-ratio: 95/100) {
		.captions {
			top: calc(var(--edge-t) + 66px);
			inset-inline: var(--edge-l) var(--edge-r);
			width: auto;
			max-width: 620px;
		}
		.line {
			font-size: clamp(25px, 6.6vw, 42px);
		}
		.large .value {
			font-size: clamp(84px, 23vw, 168px);
		}
		.medium .value {
			font-size: clamp(42px, 11vw, 76px);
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
	}
	@media (prefers-reduced-motion: reduce) {
		.line {
			transform: none;
		}
	}
</style>
