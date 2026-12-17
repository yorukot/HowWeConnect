<script lang="ts">
	import sources from '../data/sources.json';
	import { interpolate } from '../i18n/translator';
	import type { InfoSection } from '../i18n/types';
	import { useTranslator } from './context';
	import RichText from './RichText.svelte';
	import { infoParams } from './values';

	const {
		sections,
		topic,
		contents = false
	}: { sections: readonly InfoSection[]; topic?: string; contents?: boolean } = $props();
	const t = useTranslator();
	const params = infoParams(t);
	const fill = (text: string) => interpolate(text, params);
	interface Source {
		title: string;
		publisher: string;
		url: string;
		published: string | null;
		retrieved: string;
	}
	const records: Record<string, Source> = sources;
	/** When we read a source that bears no date, "2026-12-16" in words. */
	const monthOf = (date: string) => {
		const [year, month] = date.split('-').map(Number);
		return t.format.month(year!, month!);
	};
</script>

{#each sections as section (section.id)}
	<section aria-labelledby={section.id}>
		<h2 id={section.id} tabindex="-1">{section.title}</h2>
		{#each section.blocks as block, i (i)}
			{#if 'p' in block}
				<p><RichText text={fill(block.p)} /></p>
			{:else if 'h' in block}
				<h3 id={block.id} tabindex="-1" class:topic={block.id !== undefined && block.id === topic}>
					{block.h}
				</h3>
			{:else if 'list' in block}
				<ul>
					{#each block.list as item, k (k)}<li><RichText text={fill(item)} /></li>{/each}
				</ul>
			{:else if 'table' in block}
				<dl>
					{#each block.table as [label, value], k (k)}
						<div>
							<dt>{fill(label)}</dt>
							<dd>{fill(value)}</dd>
						</div>
					{/each}
				</dl>
			{:else}
				<ol>
					{#each block.sources as id (id)}
						{@const record = records[id]!}
						<li id="source-{id}" tabindex="-1">
							<a href={record.url} target="_blank" rel="noreferrer">{record.title}</a>
							<span>
								{record.publisher}, {record.published
									? record.published.slice(0, 4)
									: t.ui('info.read', { date: monthOf(record.retrieved) })}
							</span>
						</li>
					{/each}
				</ol>
			{/if}
		{/each}
		{#if contents}
			<a class="contents" href="#contents">↑ {t.ui('info.contents')}</a>
		{/if}
	</section>
{/each}

<style>
	section {
		padding-top: 8px;
		margin-bottom: 44px;
	}
	h2 {
		font: var(--display-weight) 31px/1.15 var(--serif);
		margin: 0 0 14px;
		scroll-margin-top: 24px;
	}
	h3 {
		font-size: 19px;
		line-height: 1.4;
		margin: 26px 0 8px;
		scroll-margin-top: 24px;
	}
	h2:focus,
	h3:focus,
	li:focus {
		outline: none;
	}
	.topic {
		text-decoration: underline;
		text-decoration-color: var(--data);
		text-decoration-thickness: 2px;
		text-underline-offset: 5px;
	}
	p,
	li {
		font-family: var(--serif);
		font-weight: var(--text-weight);
		max-width: 62ch;
		text-wrap: pretty;
	}
	p {
		margin: 0 0 12px;
	}
	ul,
	ol {
		margin: 0 0 12px;
		padding: 0;
		list-style: none;
	}
	ul li {
		position: relative;
		padding-inline-start: 18px;
		margin-bottom: 8px;
	}
	ul li::before {
		content: '';
		position: absolute;
		inset-inline-start: 0;
		top: 0.74em;
		width: 9px;
		height: 1px;
		background: var(--ink-2);
	}
	ol li {
		padding: 7px 0;
		border-bottom: 1px solid var(--rule);
		scroll-margin-top: 80px;
	}
	ol li:target {
		box-shadow:
			-12px 0 0 var(--paper),
			-14px 0 0 var(--data);
	}
	ol span {
		display: block;
		font-size: 13px;
		color: var(--ink-2);
	}
	a {
		text-decoration-color: var(--rule-strong);
		text-underline-offset: 3px;
		overflow-wrap: anywhere;
	}
	a:hover {
		color: var(--data);
	}
	.contents {
		display: inline-block;
		padding-block: 10px;
		color: var(--data);
		font-size: 15px;
	}
	dl {
		margin: 0 0 14px;
	}
	dl div {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0 24px;
		padding: 7px 0;
		border-bottom: 1px solid var(--rule);
	}
	dt {
		color: var(--ink-2);
	}
	dd {
		margin: 0;
		margin-inline-start: auto;
		font: 400 14px/1.6 var(--sans);
		font-variant-numeric: tabular-nums;
		text-align: end;
	}
</style>
