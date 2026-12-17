<script lang="ts">
	import { asset } from '$app/paths';
	import { tick } from 'svelte';
	import shape from '../data/divide-shape.json';
	import { GraphExplorer, type NetworkInfo, type Neighbour } from '../divide/graph-explore';
	import { loaded, loadNames, loadTopology, TOPOLOGY_FILES } from '../divide/topology';
	import type { Experience, Status } from '../engine/experience';
	import { NETWORK_PICK } from '../tour/network-explore';
	import { useTranslator } from './context';
	import Finder from './Finder.svelte';

	/**
	 * The map of networks in Explore: a list to find one network by its AS number or AS name, and what
	 * is known about the one chosen. Which one is chosen is the pick of the view (`network-explore.ts`),
	 * so that the graph shows it with its links. Only the AS names of the registries are shown, and the
	 * organization only of the few networks of the tour whose organization was checked by hand.
	 */
	let {
		status,
		tour,
		browsing = $bindable(false),
		open = $bindable(false)
	}: { status: Status; tour: Experience; browsing?: boolean; open?: boolean } = $props();
	const t = useTranslator();
	const f = t.format;

	const row = $derived.by(() => {
		const pair = status.choices.split(' ').find((p) => p.startsWith(`${NETWORK_PICK}:`));
		return pair ? Number(pair.slice(NETWORK_PICK.length + 1)) : -1;
	});

	let explorer = $state.raw<GraphExplorer | null>(null);
	$effect(() => {
		if (explorer) return;
		Promise.all([
			loadTopology(asset(TOPOLOGY_FILES.nodes), asset(TOPOLOGY_FILES.links)),
			loadNames(asset(TOPOLOGY_FILES.names))
		]).then(
			([topology, names]) => (explorer ??= new GraphExplorer(topology, names)),
			() => {}
		);
	});

	const info = $derived<NetworkInfo | null>(
		explorer && row >= 0 && row < explorer.nodes.count ? explorer.info(row) : null
	);
	const neighbours = $derived<Neighbour[]>(explorer && info ? explorer.neighbours(info.row) : []);
	const path = $derived(explorer && info ? explorer.pathFromGoogle(info.row) : null);
	$effect(() => {
		open = browsing || info !== null;
	});

	// ── The list ──
	let query = $state('');
	/** "AS name · AS number", or the number alone where the registry gives no name. */
	const label = (r: number) => {
		const asn = explorer?.nodes.asn[r] ?? loaded.topology?.nodes.asn[r];
		const name = explorer?.name(r) ?? loaded.names?.[r] ?? '';
		return name ? `${name} · AS${asn}` : `AS${asn}`;
	};
	/** Without a query, the networks that the tour names. */
	const rows = $derived.by(() => {
		if (!explorer) return [];
		if (!query.trim()) return shape.named.map((n) => explorer!.rowOf(n.asn)).filter((r) => r >= 0);
		return explorer.search(query, 40);
	});
	const entries = $derived(
		rows.map((r) => {
			const code = explorer!.nodes.countries[explorer!.nodes.country[r]!] ?? '';
			return { id: r, name: label(r), ...(code ? { aside: code } : {}) };
		})
	);

	/** From the list or the panel: the network is chosen and the camera goes to it. */
	function choose(r: number) {
		browsing = false;
		query = '';
		tour.pickNetwork(r, true);
	}
	/** Lets the network go; the keyboard goes on at the button that finds one. */
	async function close() {
		tour.pickNetwork(-1);
		for (let i = 0; i < 4; i++) {
			await tick();
			const button = document.querySelector<HTMLElement>('[data-testid="find-network"]');
			if (button) return button.focus({ preventScroll: true });
			await new Promise((done) => requestAnimationFrame(done));
		}
	}
	/** Escape lets the chosen network go from wherever the focus is, unless something else took it. */
	function escape(e: KeyboardEvent) {
		if (e.key !== 'Escape' || e.defaultPrevented || browsing || row < 0 || status.mode !== 'explore') return;
		e.preventDefault();
		void close();
	}

	/** A short tip for the network under the pointer: its AS name and number. */
	export function tipAt(x: number, y: number, touch: boolean): { title: string; detail: string } | null {
		const r = tour.networkAt(x, y, touch ? 18 : 8);
		return r < 0 || !loaded.topology ? null : { title: label(r), detail: '' };
	}
	/** A click or tap on the picture: chooses the network there, or lets the chosen one go beside it. */
	export function tapAt(x: number, y: number, touch: boolean): void {
		const r = tour.networkAt(x, y, touch ? 18 : 8);
		if (r >= 0) {
			browsing = false;
			tour.pickNetwork(r);
		} else if (row >= 0) tour.pickNetwork(-1);
	}

	const relation = { provider: 'network.provider', customer: 'network.customer', peer: 'network.peer' } as const;
	const LISTED = 40;
</script>

<svelte:window onkeydown={escape} />

<Finder
	title={info ? label(info.row) : undefined}
	label={t.ui('network.list')}
	find={t.ui('network.search')}
	count={t.ui('network.count', { n: f.number(entries.length) }, entries.length)}
	{entries}
	nothing={t.ui('network.nothing')}
	note={t.ui('network.some')}
	closeLabel={{ list: t.ui('network.closeList'), one: t.ui('network.close') }}
	testid="network"
	bind:browsing
	bind:query
	open={choose}
	{close}
>
	{#if info}
		<div class="network">
			<dl>
				<div>
					<dt>{t.ui('network.number')}</dt>
					<dd>AS{info.asn}</dd>
				</div>
				<div>
					<dt>{t.ui('network.country')}</dt>
					<dd>{info.country ? f.region(info.country) : t.ui('network.country.none')}</dd>
				</div>
				{#if info.organisation}
					<div>
						<dt>{t.ui('network.organization')}</dt>
						<dd>{info.organisation}</dd>
					</div>
				{/if}
			</dl>
			<p class="foot">{t.ui('network.country.note')}</p>
			{#if info.google}<p class="foot">{t.ui('network.google')}</p>{/if}
			<h3>{t.ui('network.links')}</h3>
			<p class="foot" data-testid="network-shown">
				{t.ui('network.counts', {
					providers: f.number(info.providers),
					customers: f.number(info.customers),
					peers: f.number(info.peers)
				})}
				{t.ui('network.shown', { shown: f.number(info.shown), all: f.number(info.neighbours) })}
			</p>
			{#if neighbours.length}
				<ul class="scroll neighbours">
					{#each neighbours.slice(0, LISTED) as n (n.row)}
						<li>
							<button onclick={() => choose(n.row)}>
								<span>{label(n.row)}</span>
								<span class="aside">{t.ui(relation[n.relation])}</span>
							</button>
						</li>
					{/each}
				</ul>
			{/if}
			{#if path}
				<h3>{t.ui('network.path')}</h3>
				{#if info.row === 0}
					<p class="foot">{t.ui('network.path.self')}</p>
				{:else if path.rows.length}
					<ol class="path">
						{#each path.rows as r (r)}
							<li><button onclick={() => choose(r)} title={label(r)}>AS{explorer?.nodes.asn[r]}</button></li>
						{/each}
					</ol>
					{#if !path.shortest}<p class="foot">{t.ui('network.path.longer')}</p>{/if}
				{:else}
					<p class="foot">{t.ui('network.path.none')}</p>
				{/if}
				<p class="foot">{t.ui('network.path.note')}</p>
			{/if}
			<p class="foot">
				{t.ui('network.snapshot', { date: f.date(info.snapshot) })}
				<a href="#divide-shape">{t.ui('network.notes')}</a> ·
				<a href="#credits">{t.ui('network.credits')}</a>
			</p>
		</div>
	{/if}
</Finder>

<style>
	.network {
		min-height: 0;
		display: flex;
		flex-direction: column;
	}
	.network dl {
		margin-top: 10px;
	}
	h3 {
		margin: 14px 0 2px;
		font-size: 13px;
		font-weight: 560;
	}
	.foot {
		margin: 4px 0 0;
		font-size: 12px;
		line-height: 1.45;
		color: var(--ink-2);
	}
	.foot a {
		color: var(--data);
		text-underline-offset: 3px;
	}
	.neighbours {
		min-height: 60px;
		max-height: 26vh;
		margin-top: 4px;
		font-size: 13px;
	}
	.neighbours button {
		width: 100%;
		min-height: 28px;
		display: flex;
		justify-content: space-between;
		gap: 10px;
		text-align: start;
	}
	.neighbours span:first-child {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.aside {
		flex: none;
		font-size: 12px;
		color: var(--ink-2);
	}
	@media (hover: hover) {
		.neighbours button:hover,
		.path button:hover {
			color: var(--data);
		}
	}
	.path {
		display: flex;
		flex-wrap: wrap;
		gap: 2px 6px;
		margin: 0;
		padding: 0;
		list-style: none;
		font: 400 13px/1.5 var(--mono);
	}
	.path li + li::before {
		content: '→ ';
		color: var(--ink-2);
	}
	@media (pointer: coarse) {
		.neighbours button {
			min-height: 44px;
		}
	}
</style>
