<script lang="ts">
	import type { Experience, Status } from '../engine/experience';
	import type { UiKey } from '../i18n/types';
	import type { Details } from '../space/catalog';
	import { type LiveFeed, useTranslator } from './context';
	import Finder from './Finder.svelte';
	import SkyClock from './SkyClock.svelte';

	/** The satellites of the catalogue: finding one, and what is known about it. */
	let {
		status,
		tour,
		feed,
		details,
		browsing = $bindable()
	}: {
		status: Status;
		tour: Experience;
		feed: LiveFeed;
		details: Details | null;
		browsing: boolean;
	} = $props();
	const t = useTranslator();
	const f = t.format;

	/** Numbers in the catalogue of some that many people have heard of, shown before anything is searched. */
	const KNOWN = [25544, 48274, 20580, 44351, 41836, 49260, 48859, 44714, 43013, 60133, 19548];
	const MOST = 60;
	/** Those that the catalogue calls by letters only, by the name that people know. */
	const PLAIN: ReadonlyMap<number, string> = new Map(
		([25544, 48274, 20580] as const).map((id) => [id, t.ui(`satellite.known.${id}`)])
	);

	let query = $state('');
	const searching = $derived(query.trim() !== '');
	const found = $derived.by(() => {
		if (!details) return [];
		const numbered = (id: number) => details.search(String(id), 1);
		if (!searching) return KNOWN.flatMap(numbered);
		const wanted = query.trim().toLocaleLowerCase(t.locale);
		const plain = [...PLAIN].filter(([, name]) => name.toLocaleLowerCase(t.locale).includes(wanted));
		return [...new Set([...plain.flatMap(([id]) => numbered(id)), ...details.search(query, MOST)])].slice(
			0,
			MOST
		);
	});
	const rows = $derived(
		found.map((index) => {
			const { id, name, launched } = details!.facts(index);
			return { id: index, name: PLAIN.get(id) ?? name, ...(launched ? { aside: launched.slice(0, 4) } : {}) };
		})
	);
	const count = $derived.by(() => {
		if (!details) return t.ui('tour.loading');
		if (!searching) return t.ui('satellite.some');
		if (found.length === MOST) return t.ui('satellite.first', { n: f.number(MOST) });
		return t.ui('satellite.found', { n: f.number(found.length) }, found.length);
	});

	const facts = $derived(details && status.satellite >= 0 ? details.facts(status.satellite) : null);
	const degrees = (value: number, plus: UiKey, minus: UiKey) =>
		t.ui(value < 0 ? minus : plus, { n: f.number(Math.abs(value), 1) });
	/** What never changes. Lines of which nothing is known are left out. */
	const lines = $derived.by(() => {
		if (!facts) return [];
		const all: [UiKey, string | null][] = [
			['satellite.name', PLAIN.has(facts.id) ? facts.name : null],
			['satellite.operator', facts.operator],
			['satellite.network', facts.network && t.ui(`network.${facts.network}`)],
			['satellite.purpose', f.opening(f.list(facts.purposes.map((id) => t.ui(`purpose.${id}`)))) || null],
			['satellite.launched', facts.launched && f.date(facts.launched)],
			['satellite.period', t.ui('satellite.minutes', { n: f.number(facts.period, 1) })],
			['satellite.inclination', t.ui('satellite.degrees', { n: f.number(facts.inclination, 1) })],
			['satellite.number', String(facts.id)],
			['satellite.designator', facts.designator],
			['satellite.measured', f.moment(facts.epoch)]
		];
		return all.flatMap(([key, text]) => (text ? [{ key, text }] : []));
	});

	let height: HTMLElement | undefined = $state();
	let speed: HTMLElement | undefined = $state();
	let below: HTMLElement | undefined = $state();
	$effect(() => {
		const [all, index] = [details, status.satellite];
		if (!all || index < 0) return;
		let shown = NaN;
		return feed.read(({ clock }) => {
			if (clock === shown) return;
			shown = clock;
			const now = all.at(index, clock);
			if (!height || !speed || !below) return;
			height.textContent = now ? f.unit(now.altitude / 1000, 'kilometer') : '–';
			speed.textContent = now ? f.unit(now.speed / 1000, 'kilometer-per-second', 'short', 2) : '–';
			below.textContent = now
				? `${degrees(now.lat, 'satellite.north', 'satellite.south')}, ${degrees(now.lon, 'satellite.east', 'satellite.west')}`
				: '–';
		});
	});

	function open(index: number) {
		browsing = false;
		tour.pickOut(index);
	}
</script>

<Finder
	title={facts ? (PLAIN.get(facts.id) ?? facts.name) : undefined}
	label={t.ui('satellite.find')}
	find={t.ui('satellite.search')}
	{count}
	nothing={details ? t.ui('satellite.none') : t.ui('tour.loading')}
	entries={rows}
	closeLabel={{ list: t.ui('cable.closeList'), one: t.ui('satellite.all') }}
	testid="satellite"
	bind:browsing
	bind:query
	{open}
	close={() => tour.pickOut(-1)}
>
	{#if facts}
		<div class="now">
			<dl>
				<div>
					<dt>{t.ui('satellite.height')}</dt>
					<dd bind:this={height}></dd>
				</div>
				<div>
					<dt>{t.ui('satellite.speed')}</dt>
					<dd bind:this={speed}></dd>
				</div>
			</dl>
			<button
				class="follow"
				aria-pressed={status.following}
				onclick={() => tour.follow(!status.following)}
				data-testid="follow"
			>
				{status.following ? t.ui('satellite.following') : t.ui('satellite.follow')}
			</button>
		</div>
		<dl class="scroll lines">
			<div>
				<dt>{t.ui('satellite.below')}</dt>
				<dd bind:this={below}></dd>
			</div>
			{#each lines as { key, text } (key)}
				<div>
					<dt>{t.ui(key)}</dt>
					<dd>{text}</dd>
				</div>
			{/each}
		</dl>
		<SkyClock {status} {tour} {feed} />
		<p>
			{t.ui(status.close && facts.model ? 'satellite.generic' : 'satellite.lines')}
			{t.ui('satellite.calculated')}
		</p>
	{/if}
</Finder>

<style>
	dl.scroll.lines {
		display: grid;
		gap: 5px;
		min-height: 60px;
		margin-top: 12px;
	}
	.lines div {
		display: grid;
		grid-template-columns: 96px 1fr;
		gap: 12px;
		align-items: baseline;
	}
	.lines.scroll dd {
		margin: 0;
		font: 400 13px/1.4 var(--sans);
		font-variant-numeric: tabular-nums;
		overflow-wrap: anywhere;
		user-select: text;
		-webkit-user-select: text;
	}
	.now {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: flex-end;
		column-gap: 16px;
	}
	.follow {
		min-height: 36px;
		font-size: 13px;
		color: var(--data);
	}
	p {
		margin: 4px 0 0;
		font-size: 12.5px;
		line-height: 1.5;
		color: var(--ink-2);
	}
	@media (max-aspect-ratio: 95/100) {
		.follow {
			min-height: 44px;
		}
	}
</style>
