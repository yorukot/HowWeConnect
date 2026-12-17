<script lang="ts">
	import { tick } from 'svelte';
	import type { QualitySetting } from '../engine/quality';
	import { useTranslator } from './context';
	import Icon from './Icon.svelte';
	import InfoContent from './InfoContent.svelte';
	import { type MotionSetting, prefs } from './prefs.svelte';

	const { anchor, topic, onclose }: { anchor: string; topic?: string; onclose: () => void } = $props();
	const t = useTranslator();
	let dialog: HTMLDialogElement | undefined = $state();
	let scroller: HTMLElement | undefined = $state();
	let current = $state('about');
	let contents: HTMLElement | undefined = $state();
	$effect(() => {
		// On narrow screens the contents are one line, which keeps up with the text.
		const at = contents?.querySelector<HTMLElement>(`[href="#${CSS.escape(current)}"]:not(.scene)`);
		if (contents && at && contents.scrollWidth > contents.clientWidth)
			contents.scrollTo({ left: at.offsetLeft - (contents.clientWidth - at.offsetWidth) / 2 });
	});

	$effect(() => {
		const el = dialog;
		if (!el) return;
		el.showModal();
		return () => el.close();
	});

	$effect(() => {
		const id = anchor;
		void tick().then(() => {
			const target = scroller?.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
			if (!target || !scroller) return;
			target.scrollIntoView({ block: 'start' });
			target.focus({ preventScroll: true });
		});
	});

	function follow() {
		if (!scroller) return;
		const line = scroller.getBoundingClientRect().top + 90;
		for (const h of scroller.querySelectorAll('h2'))
			if (h.getBoundingClientRect().top <= line) current = h.id;
		// At the very end the last section may be too short to reach the line.
		if (scroller.scrollTop + scroller.clientHeight > scroller.scrollHeight - 4) current = t.info.at(-1)!.id;
	}
	const qualities: QualitySetting[] = ['auto', 'low', 'medium', 'high'];
	const motions: [MotionSetting, 'display.motionSystem' | 'display.motionReduced' | 'display.motionFull'][] =
		[
			['system', 'display.motionSystem'],
			['reduced', 'display.motionReduced'],
			['full', 'display.motionFull']
		];
</script>

<dialog
	bind:this={dialog}
	aria-labelledby="info-title"
	oncancel={(e) => (e.preventDefault(), onclose())}
	onclick={(e) => e.target === dialog && onclose()}
>
	<div class="sheet">
		<header>
			<h1 id="info-title">{t.ui('info.title')}</h1>
			<button class="close" onclick={onclose} aria-label={t.ui('info.close')}><Icon name="close" /></button>
		</header>
		<nav bind:this={contents} aria-label={t.ui('info.contents')}>
			{#if topic}<a class="scene" href="#{topic}">{t.ui('info.current')}</a>{/if}
			<a href="#display" aria-current={current === 'display' ? 'true' : undefined}>{t.ui('display.title')}</a>
			{#each t.info as section (section.id)}
				<a href="#{section.id}" aria-current={current === section.id ? 'true' : undefined}>{section.title}</a>
			{/each}
		</nav>
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div
			class="content"
			bind:this={scroller}
			onscroll={follow}
			tabindex="0"
			role="region"
			aria-labelledby="info-title"
		>
			<section class="display" aria-labelledby="display">
				<h2 id="display" tabindex="-1">{t.ui('display.title')}</h2>
				<fieldset>
					<legend>{t.ui('display.quality')}</legend>
					{#each qualities as q (q)}
						<label><input type="radio" bind:group={prefs.quality} value={q} />{t.ui(`display.${q}`)}</label>
					{/each}
				</fieldset>
				<fieldset>
					<legend>{t.ui('display.motion')}</legend>
					{#each motions as [value, key] (value)}
						<label><input type="radio" bind:group={prefs.motion} {value} />{t.ui(key)}</label>
					{/each}
				</fieldset>
			</section>
			<InfoContent sections={t.info} {topic} />
		</div>
	</div>
</dialog>

<style>
	dialog {
		margin: 0;
		padding: 0;
		border: 0;
		width: min(860px, 100vw);
		max-width: none;
		height: 100dvh;
		max-height: none;
		background: var(--paper);
		color: var(--ink);
		border-inline-end: 1px solid var(--rule);
	}
	dialog::backdrop {
		background: rgb(246 245 241 / 0.55);
	}
	dialog[open] {
		animation: arrive 0.32s var(--ease);
	}
	@keyframes arrive {
		from {
			opacity: 0;
			translate: -24px 0;
		}
	}
	.sheet {
		height: 100%;
		display: grid;
		grid-template: auto 1fr / 214px 1fr;
	}
	header {
		grid-column: 1 / -1;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: calc(var(--edge-t) - 8px) 20px 12px var(--edge-l);
	}
	h1 {
		font-size: 15px;
		font-weight: 560;
		margin: 0;
	}
	.close {
		width: 44px;
		height: 44px;
		display: grid;
		place-items: center;
	}
	.close:hover {
		color: var(--data);
	}
	nav {
		padding: 6px 16px 24px var(--edge-l);
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		overflow-y: auto;
	}
	nav a {
		min-height: 36px;
		display: flex;
		align-items: center;
		font-size: 14px;
		line-height: 1.3;
		color: var(--ink-2);
		text-decoration: none;
	}
	nav a:hover,
	nav a[aria-current] {
		color: var(--ink);
	}
	nav a[aria-current] {
		text-decoration: underline;
		text-decoration-color: var(--rule-strong);
		text-underline-offset: 4px;
	}
	nav .scene {
		color: var(--data);
	}
	.content {
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 0 max(36px, var(--edge-r)) calc(40px + var(--edge-b)) 20px;
	}
	.content:focus-visible {
		outline-offset: -3px;
	}
	.display h2 {
		font: 400 31px/1.15 var(--serif);
		margin: 0 0 14px;
		scroll-margin-top: 24px;
	}
	.display h2:focus {
		outline: none;
	}
	fieldset {
		border: 0;
		margin: 0 0 14px;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0 22px;
	}
	legend {
		padding: 0;
		font-size: 14px;
		color: var(--ink-2);
	}
	label {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 44px;
	}
	input {
		accent-color: var(--data);
		width: 16px;
		height: 16px;
		margin: 0;
	}
	@media (max-width: 700px) {
		dialog {
			border: 0;
		}
		.sheet {
			grid-template: auto auto 1fr / 1fr;
		}
		nav {
			flex-direction: row;
			gap: 18px;
			overflow: auto hidden;
			padding: 0 var(--edge-r) 0 var(--edge-l);
			border-bottom: 1px solid var(--rule);
			scrollbar-width: none;
		}
		nav a {
			flex: none;
			min-height: 44px;
		}
		.content {
			padding: 20px var(--edge-r) calc(40px + var(--edge-b)) var(--edge-l);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		dialog[open] {
			animation: none;
		}
	}
</style>
