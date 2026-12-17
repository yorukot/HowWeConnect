<script lang="ts">
	import { BYTES_PER_SECOND } from '../physics/facts';
	import { type SessionClock, transferredGigabytes } from '../physics/session';
	import { useTranslator } from './context';

	const { clock, visible, quiet }: { clock: SessionClock; visible: boolean; quiet: boolean } = $props();
	const t = useTranslator();
	let figure: HTMLElement | undefined = $state();
	let label = $state('');

	/** Terabytes, like the sentence above it: one of them is one hard drive. */
	const amount = () => Math.floor(transferredGigabytes(clock.elapsed(), BYTES_PER_SECOND) / 1000);

	/** One cell per character, so running digits do not push their neighbours around. */
	function write(el: HTMLElement, text: string) {
		while (el.childElementCount > text.length) el.lastElementChild!.remove();
		while (el.childElementCount < text.length) el.append(document.createElement('span'));
		for (let i = 0; i < text.length; i++) {
			const cell = el.children[i] as HTMLElement;
			const char = text[i]!;
			if (cell.textContent === char) continue;
			cell.textContent = char;
			cell.className = /\p{Nd}/u.test(char) ? 'digit' : '';
		}
	}

	$effect(() => {
		if (!visible || !figure) return;
		const el = figure;
		let timer = 0;
		const draw = () => write(el, t.format.unit(amount(), 'terabyte'));
		const run = () => {
			clearInterval(timer);
			if (document.hidden) return;
			draw();
			timer = window.setInterval(draw, quiet ? 1000 : 1000 / 15);
		};
		const tell = () =>
			(label = `${t.ui('counter.before')} ${t.format.unit(amount(), 'terabyte', 'long')} ${t.ui('counter.after')}`);
		tell();
		run();
		document.addEventListener('visibilitychange', run);
		return () => {
			clearInterval(timer);
			document.removeEventListener('visibilitychange', run);
		};
	});
</script>

<div class="counter" class:on={visible} data-testid="counter">
	<div aria-hidden="true">
		<p>{t.ui('counter.before')}</p>
		<p class="figure" bind:this={figure}></p>
		<p>{t.ui('counter.after')}</p>
	</div>
	{#if visible}<p class="visually-hidden">{label}</p>{/if}
</div>

<style>
	.counter {
		opacity: 0;
		visibility: hidden;
		transition:
			opacity 0.8s var(--ease),
			visibility 0s 0.8s;
		pointer-events: none;
	}
	.on {
		opacity: 1;
		visibility: visible;
		transition-delay: 0s;
	}
	p {
		margin: 0;
		font-size: 16px;
		line-height: 1.4;
		max-width: 22em;
		text-shadow: 0 0 8px var(--paper);
	}
	.figure {
		font: var(--display-weight) clamp(38px, 3.6vw, 60px) / 1.15 var(--serif);
		letter-spacing: -0.01em;
		white-space: nowrap;
		min-height: 1.15em;
	}
	.figure :global(.digit) {
		display: inline-block;
		width: 1ch;
		text-align: center;
	}
	@media (max-aspect-ratio: 95/100) {
		.figure {
			font-size: clamp(36px, 10vw, 60px);
		}
	}
	@media (max-height: 480px) and (min-aspect-ratio: 95/100) {
		.figure {
			font-size: 30px;
		}
		p {
			font-size: 14px;
		}
	}
</style>
