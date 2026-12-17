<script lang="ts">
	import type { UiKey } from '../i18n/types';
	import { isUsers, type Look } from '../tour/looks';
	import type { Live, Tag } from '../engine/experience';
	import { type LiveFeed, useTranslator } from './context';
	import { around, type Box } from './labels';
	import { placeNames } from './leaders';
	import { shareOf, tagName } from './tables';

	const {
		feed,
		cues,
		hidden = [],
		lit = null,
		look = null,
		users = look !== null && isUsers(look)
	}: {
		feed: LiveFeed;
		cues: string;
		hidden?: readonly string[];
		/** The group under the pointer. */
		lit?: string | null;
		/** The table on show in free exploration, with a panel of its own beside or below the drives. */
		look?: Look | null;
		/** The drives stand for something in the part about people and machines. */
		users?: boolean;
	} = $props();
	const t = useTranslator();

	interface Entry {
		key: string;
		name: string;
		value: string;
		grouped: boolean;
	}
	/** Names change a few times per scene; their places change with every frame. */
	let entries = $state.raw<Entry[]>([]);
	const elements: Record<string, HTMLElement> = $state({});
	const lines: Record<string, SVGPolylineElement> = $state({});
	const chosen = $derived(look && look.by !== 'plain' && look.focus?.length ? look.focus : null);
	const keyOf = ({ group }: Tag) => `${group.network}:${group.id}`;
	const titles: HTMLElement[] = $state([]);
	const titleKeys = $derived<UiKey[]>(users ? ['users.pages', 'users.files'] : ['mix.mobile', 'mix.fixed']);
	let pair = $state(false);
	let width = $state(0);
	let height = $state(0);

	/** Box around the sentences on show, which names keep clear of. */
	let text: Box | null = null;
	$effect(() => {
		void cues;
		void width;
		const boxes = [...document.querySelectorAll('[data-caption].on')].map((el) => {
			const range = document.createRange();
			range.selectNodeContents(el);
			return range.getBoundingClientRect();
		});
		text = boxes.length
			? {
					left: Math.min(...boxes.map((b) => b.left)),
					top: Math.min(...boxes.map((b) => b.top)),
					right: Math.max(...boxes.map((b) => b.right)),
					bottom: Math.max(...boxes.map((b) => b.bottom))
				}
			: null;
		if (feed.last) place(feed.last);
	});

	/** Width of all drives in pixels from which on they can be told apart. */
	const SEEN = 60;
	const area = (b: Box | null | undefined) => (b ? (b.right - b.left) * (b.bottom - b.top) : 0);

	function place(live: Live) {
		// The same group can be named on two grounds at once; the later one counts.
		const latest = new Map(live.tags.map((tag) => [keyOf(tag), tag]));
		const narrow = width / height < 0.95;
		const low = height < 520;
		// Where there is little room, a chosen group is the only one with a name.
		// From far away the drives are a point, and names around it would stand in the middle of something else.
		const square = around(live.drivesAt.filter((b) => b !== null));
		const tags =
			square.right - square.left < SEEN
				? []
				: [...latest.values()].filter(
						({ group: { id } }) => !hidden.includes(id) && !(narrow && chosen && !chosen.includes(id))
					);
		const keys = tags.map(keyOf);
		if (keys.join() !== entries.map((e) => e.key).join())
			entries = tags.map((tag, i) => ({
				key: keys[i]!,
				name: tagName(t, tag.group, users, look),
				value: shareOf(t, tag.group),
				grouped: !users && (tag.group.parts?.length ?? 0) > 1
			}));
		const sizes = keys.map((key) => {
			const el = elements[key];
			return el ? { width: el.offsetWidth, height: el.offsetHeight } : null;
		});
		// With two squares of drives on show, each says which network it stands for.
		const sides = [live.drivesAt.slice(0, 100), live.drivesAt.slice(100)].map((list) =>
			list.some(Boolean) ? around(list) : null
		);
		pair = sides.every(Boolean);
		const bounds = {
			// The table stands beside the drives, or below them.
			left: look && !narrow ? (low ? 306 : 334) : 8,
			top: narrow ? 92 : low ? 44 : 60,
			right: width - 8,
			bottom: narrow && look ? height * 0.54 : height - (low ? (pair ? 86 : 62) : 72)
		};
		// On a narrow screen a square has its title above it, where names stand too.
		const above = (side: Box, el: HTMLElement): Box => ({
			left: Math.max(bounds.left, side.left),
			top: side.top - el.offsetHeight - 6,
			right: Math.max(bounds.left, side.left) + el.offsetWidth,
			bottom: side.top - 6
		});
		const objects = live.drivesAt.filter((b) => b !== null);
		if (pair && narrow) sides.forEach((side, k) => side && titles[k] && objects.push(above(side, titles[k])));
		const known = tags.flatMap((tag, i) => (sizes[i] ? [{ tag, key: keys[i]!, size: sizes[i] }] : []));
		const places = placeNames(
			known.map(({ tag, size }) => ({
				...tag,
				...size,
				group: tag.box,
				fill: tag.group.units.reduce((sum, u) => sum + area(live.drivesAt[u]), 0) / area(tag.box),
				weight: tag.group.units.length + (chosen?.includes(tag.group.id) ? 100 : 0)
			})),
			{
				bounds,
				objects,
				text,
				longest: 0.17 * Math.hypot(width, height),
				crossing: 0.035 * Math.hypot(width, height),
				inside: narrow || (low && pair)
			}
		);
		const names: Box[] = [];
		known.forEach(({ key, size }, i) => {
			const at = places[i];
			const el = elements[key]!;
			const line = lines[key];
			if (!line) return;
			el.style.opacity = at ? '1' : '0';
			line.style.opacity = at?.line.length ? '1' : '0';
			if (!at) return;
			names.push({ left: at.left, top: at.top, right: at.left + size.width, bottom: at.top + size.height });
			el.style.transform = `translate(${at.left.toFixed(1)}px, ${at.top.toFixed(1)}px)`;
			el.classList.toggle('flush', at.flush);
			el.classList.toggle('on', !at.line.length);
			line.setAttribute('points', at.line.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' '));
		});

		if (!pair) return;
		sides.forEach((side, k) => {
			const el = titles[k];
			if (!el || !side) return;
			let { left, top } = above(side, el);
			if (!narrow) {
				// Below its square, clear of the names there.
				const mine = names.filter(
					(n) => n.left < side.right && n.right > side.left && n.bottom >= side.bottom
				);
				left = Math.max(bounds.left, (side.left + side.right - el.offsetWidth) / 2);
				top = Math.min(around([side, ...mine]).bottom + 12, height - 66 - el.offsetHeight);
			}
			el.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
		});
	}
	$effect(() => feed.read(place));
	$effect(() => {
		// New names exist only now; they are measured and placed without waiting for a frame.
		void entries;
		if (feed.last) place(feed.last);
	});
</script>

<!-- The same figures are in the table below the picture. -->
<div class="tags" aria-hidden="true" bind:clientWidth={width} bind:clientHeight={height}>
	<svg>
		{#each entries as { key } (key)}
			<polyline bind:this={lines[key]} points="" style="opacity: 0" />
		{/each}
	</svg>
	{#each entries as { key, name, value, grouped } (key)}
		{@const id = key.split(':')[1]!}
		<span
			bind:this={elements[key]}
			class:grouped
			class:lit={lit === id}
			class:rest={chosen && !chosen.includes(id)}
			style="opacity: 0"
		>
			<b>{value}</b><i>{name}</i>
		</span>
	{/each}
	{#each titleKeys as title, i (i)}
		<p bind:this={titles[i]} class:shown={pair}>{t.ui(title)}</p>
	{/each}
</div>

<style>
	.tags {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
	}
	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	polyline {
		fill: none;
		stroke: var(--ink);
		stroke-width: 1;
		stroke-opacity: 0.42;
		transition: opacity 0.4s;
	}
	span {
		position: absolute;
		top: 0;
		left: 0;
		display: flex;
		align-items: baseline;
		gap: 7px;
		white-space: nowrap;
		line-height: 1.12;
		transition: opacity 0.4s;
		text-shadow:
			0 0 4px var(--paper),
			0 0 4px var(--paper),
			0 0 9px var(--paper);
	}
	b {
		font: var(--display-weight) 21px/1.12 var(--serif);
		font-variant-numeric: lining-nums;
	}
	i {
		font-style: normal;
		font-size: 13px;
		color: var(--ink);
	}
	/* A name on the drives themselves is printed on a strip of paper. */
	span:global(.on) {
		padding: 0 5px 1px;
		margin-left: -5px;
		background: var(--paper);
	}
	p {
		position: absolute;
		top: 0;
		left: 0;
		margin: 0;
		font-size: 14px;
		line-height: 1.3;
		white-space: nowrap;
		opacity: 0;
		transition: opacity 0.5s;
		text-shadow: 0 0 6px var(--paper);
	}
	p.shown {
		opacity: 1;
	}
	.rest b,
	.rest i {
		opacity: 0.55;
	}
	.lit i {
		color: var(--ink);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	span:global(.flush) {
		flex-direction: row-reverse;
	}
	@media (max-width: 700px), (max-height: 480px) {
		b {
			font-size: 17px;
		}
		i {
			font-size: 11.5px;
		}
		span {
			gap: 5px;
		}
	}
	@media (max-width: 360px) {
		span.grouped {
			flex-direction: column;
			align-items: center;
			gap: 0;
		}
	}
	/* On a large screen the picture grows, and the words in it grow with it. */
	@media (min-width: 1800px) and (min-height: 950px) {
		b {
			font-size: 24px;
		}
		i {
			font-size: 15px;
		}
		p {
			font-size: 16px;
		}
	}
</style>
