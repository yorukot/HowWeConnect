<script lang="ts">
	import type { Live, Name } from '../engine/experience';
	import { type LiveFeed, useTranslator } from './context';
	import { type Box, meet } from './labels';
	import { nameParams } from './values';

	/** Names on small poles above the things they belong to, in the neighbourhood and on its maps. */
	const {
		feed,
		cues,
		lit = null,
		enter
	}: {
		feed: LiveFeed;
		cues: string;
		/** The name whose thing is under the pointer. */
		lit?: string | null;
		/** The names can be chosen, and lead somewhere. */
		enter?: (id: string) => void;
	} = $props();
	const t = useTranslator();
	const params = nameParams(t);

	/** Height of a pole, and the least distance from the edge of the window. */
	const POLE = 34;
	const EDGE = 12;
	/** Least height of the pole of a name that has a place of its own in wide windows. */
	const tallPole = () => Math.min(0.155 * width, 92);
	/** Least length of a line to a name beside its thing: it leads out of the thing first. */
	const line = () => Math.min(Math.max(POLE, 0.1 * width), 150);
	/** Share of a wide window that is clear paper behind the sentences. */
	const COLUMN = 0.24;

	let names = $state.raw<readonly Name[]>([]);
	const elements: Record<string, HTMLElement> = $state({});
	let width = $state(0);
	let height = $state(0);

	/** Where the sentences stand, which a name may not cover. */
	let text: Box[] = [];
	$effect(() => {
		void cues;
		void width;
		text = [...document.querySelectorAll('[data-caption].on')].map((el) => {
			const range = document.createRange();
			range.selectNodeContents(el);
			return range.getBoundingClientRect();
		});
		if (feed.last) place(feed.last);
	});

	const keysOf = (list: readonly Name[]) => list.map((m) => `${m.text} ${m.flat} ${m.side}`).join();
	/** A name that is given twice lies flat in a wide window, and is on its pole in a tall one. */
	const twice = (list: readonly Name[], { text, flat }: Name) =>
		list.some((m) => m.text === text && !m.flat !== !flat);
	/** Names that found no room when it was their turn, and may choose before the others since then. */
	let first: readonly string[] = [];
	function place({ marks: all }: Live) {
		const tall = height > width;
		const marks = all.filter((m) => (m.on ? (m.on === 'tall') === tall : !m.flat === tall || !twice(all, m)));
		if (keysOf(marks) !== keysOf(names)) {
			names = marks;
			first = [];
		}
		const ranked = (before: readonly string[]) =>
			[...marks].sort((a, b) => Number(before.includes(b.text)) - Number(before.includes(a.text)));
		let best = arrange(ranked(first), all);
		if (best.lost.length) {
			const before = [...best.lost, ...first];
			const other = arrange(ranked(before), all);
			if (other.lost.length < best.lost.length) [best, first] = [other, before];
		}
		for (const write of best.writes) write();
	}
	/** Finds a place for one name after the other, and says which found none. */
	function arrange(marks: Live['marks'], all: Live['marks']) {
		const writes: (() => void)[] = [];
		const lost: string[] = [];
		// On a phone on its side there is little room above things: names stand closer to them there.
		const low = height < 480;
		const ceiling = low ? 42 : 56;
		const taken: Box[] = [...text];
		/** Poles and lines: they may cross each other, but none may run through a name. */
		const sticks: Box[] = [];
		/** A name that fades stays with its thing until it is gone. */
		const follow = (el: HTMLElement, x: number, y: number) => {
			if (x || y) el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
		};
		const clear = (box: Box, stick: Box) =>
			![...taken, ...sticks].some((b) => meet(b, box)) && !taken.some((b) => meet(b, stick));
		for (const mark of marks) {
			const { text: key, x, y, visible, flat } = mark;
			const el = elements[key];
			if (!el) continue;
			const name = el.lastElementChild as HTMLElement;
			const [w, h] = [name.offsetWidth, name.offsetHeight];
			const upright = (pole: number): Box => ({
				left: x - 2,
				right: x + 2,
				top: Math.min(y - pole, y) + 1,
				bottom: Math.max(y - pole, y) - 1
			});
			/** The room at the end of a pole that stands, or hangs if its length is negative. */
			const free = (pole: number): Box | null => {
				const left = Math.min(Math.max(x - 10, EDGE), width - w - EDGE);
				const top = pole > 0 ? y - pole - h : y - pole;
				const box = { left, top, right: left + w, bottom: top + h };
				return top > ceiling && box.bottom < height - 60 && clear(box, upright(pole)) ? box : null;
			};
			if (flat) {
				// A remark about the whole picture moves up where its place is below the window.
				// Another one gives way a little to the buttons above it, and stays on its thing.
				const at = mark.id.startsWith('illustrative')
					? Math.min(y, height - 58 - h / 2)
					: y + Math.min(Math.max(43 + h / 2 - y, 0), 16);
				const box = { left: x - w / 2, top: at - h / 2, right: x + w / 2, bottom: at + h / 2 };
				const inside =
					box.left > EDGE / 2 && box.right < width - EDGE / 2 && box.top > 42 && box.bottom < height - 56;
				const shown = visible && inside && !taken.some((b) => meet(b, box));
				if (shown) taken.push(box);
				writes.push(() => {
					el.style.opacity = shown ? '1' : '0';
					el.style.transform = `translate(${x.toFixed(1)}px, ${at.toFixed(1)}px)`;
				});
				continue;
			}
			const start = width > height ? width * COLUMN : EDGE;
			const inside = visible && x > start && x < width - EDGE && y > 8 && y < height - 60;
			if (mark.side && mark.side !== 'below') {
				const level = (length: number): Box => ({
					left: Math.min(x, x + length) + 1,
					right: Math.max(x, x + length) - 1,
					top: y - 2,
					bottom: y + 2
				});
				/** The room at the end of a line to the right, or to the left if its length is negative. */
				const beside = (length: number): Box | null => {
					const left = length > 0 ? x + length : x + length - w;
					const box = { left, top: y - h / 2, right: left + w, bottom: y + h / 2 };
					const within = box.left >= EDGE && box.right <= width - EDGE && box.top > ceiling;
					return within && box.bottom < height - 60 && clear(box, level(length)) ? box : null;
				};
				// Like poles, lines change sides only if they must, and get shorter before that.
				const turned = el.classList.contains('turned');
				const way = (mark.side === 'left') === turned ? 1 : -1;
				const sides = [way, 1.7 * way, 0.6 * way, 0.3 * way, -way, -1.7 * way, -0.6 * way, -0.3 * way];
				const length = inside
					? sides.map((k) => k * line() * (mark.reach ?? 1)).find((l) => beside(l))
					: undefined;
				writes.push(() => (el.style.opacity = length ? '1' : '0'));
				if (!length) {
					writes.push(() => follow(el, x, y));
					if (inside) lost.push(key);
					continue;
				}
				taken.push(beside(length)!);
				sticks.push(level(length));
				writes.push(() => {
					el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
					el.classList.toggle('turned', length > 0 === (mark.side === 'left'));
					el.classList.toggle('leftward', length < 0);
					el.style.setProperty('--pole', `${Math.abs(length).toFixed(1)}px`);
				});
				continue;
			}
			// A long pole leads out of a thing, which is as large as the window allows.
			const reach = Math.max(1, (mark.reach ?? 1) * Math.min(1, height / 900));
			const least = (twice(all, mark) ? Math.max(POLE, tallPole()) : POLE) * reach;
			// Names stand above their things, and hang where there is no room. They change sides only if they must.
			const ways = low ? [1, 1.7, 2.6, 0.5, -1.7, -1] : [1, 1.7, 2.6, -1, -1.7];
			if (mark.side === 'below' || el.classList.contains('hangs'))
				ways.sort((a, b) => Math.sign(a) - Math.sign(b));
			const pole = inside ? ways.map((k) => k * least).find((p) => free(p)) : undefined;
			writes.push(() => (el.style.opacity = pole ? '1' : '0'));
			if (!pole) {
				writes.push(() => follow(el, x, y));
				if (inside) lost.push(key);
				continue;
			}
			const box = free(pole)!;
			taken.push(box);
			sticks.push(upright(pole));
			writes.push(() => {
				el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
				el.classList.toggle('hangs', pole < 0);
				el.style.setProperty('--pole', `${Math.abs(pole)}px`);
				el.style.setProperty('--dx', `${(box.left - x).toFixed(1)}px`);
			});
		}
		return { writes, lost };
	}
	$effect(() => feed.read(place));
	$effect(() => {
		void names;
		if (feed.last) place(feed.last);
	});
</script>

<div class="marks" aria-hidden={!enter} bind:clientWidth={width} bind:clientHeight={height}>
	{#each names as { id, text, flat, side, door } (text)}
		<div
			class={['mark', flat && 'flat', flat, side && side !== 'below' && 'beside']}
			class:note={id.startsWith('illustrative')}
			class:income={id.startsWith('cost-group-')}
			class:lines={id === 'cost-target' || t.ui(text, params).includes('\n')}
			bind:this={elements[text]}
			style="opacity: 0"
		>
			{#if door && enter}
				<button data-over class:lit={lit === id} onclick={() => enter(id)}>{t.ui(text, params)}</button>
			{:else}
				<span>{t.ui(text, params)}</span>
			{/if}
		</div>
	{/each}
</div>

<style>
	.marks {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
	}
	.mark {
		position: absolute;
		top: 0;
		left: 0;
		transition: opacity 0.5s;
	}
	.mark::before {
		content: '';
		position: absolute;
		left: 0;
		bottom: 0;
		width: 1px;
		height: var(--pole, 34px);
		background: var(--ink);
		opacity: 0.6;
	}
	.mark::after {
		content: '';
		position: absolute;
		left: -2px;
		top: -2.5px;
		width: 5px;
		height: 5px;
		border-radius: 50%;
		background: var(--ink);
	}
	.mark > :last-child {
		position: absolute;
		left: var(--dx, -10px);
		bottom: var(--pole, 34px);
		padding: 2px 8px 3px;
		font-size: 13px;
		line-height: 1.35;
		white-space: nowrap;
		background: var(--paper);
	}
	/* The name of the thing, and below it what it does. */
	.lines > :last-child {
		width: max-content;
		white-space: pre;
		line-height: 1.3;
		color: var(--ink-2);
	}
	.lines > :last-child::first-line {
		color: var(--ink);
	}
	.mark:global(.hangs)::before {
		bottom: auto;
		top: 0;
	}
	.mark:global(.hangs) > :last-child {
		bottom: auto;
		top: var(--pole, 34px);
	}
	.beside::before {
		bottom: auto;
		top: 0;
		width: var(--pole, 34px);
		height: 1px;
	}
	.beside:global(.leftward)::before {
		left: auto;
		right: 0;
	}
	.beside > :last-child {
		left: var(--pole, 34px);
		bottom: auto;
		transform: translateY(-50%);
	}
	.beside:global(.leftward) > :last-child {
		left: auto;
		right: var(--pole, 34px);
	}
	.income > :last-child {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.flat::before,
	.flat::after {
		content: none;
	}
	.flat > :last-child {
		left: 0;
		bottom: auto;
		width: max-content;
		padding: 1px 5px 2px;
		font-size: 14px;
		font-weight: 550;
		line-height: 1.2;
		text-align: center;
		border-radius: 2px;
		transform: translate(-50%, -50%);
	}
	.plain > :last-child {
		background: none;
		text-shadow:
			0 0 3px var(--paper),
			0 0 5px var(--paper),
			0 0 8px var(--paper);
	}
	.note > :last-child {
		font-size: 12.5px;
		font-weight: 400;
		color: var(--ink-2);
	}
	/* A drag or a pinch that begins here moves the picture, see `pointer.ts`. */
	button {
		pointer-events: auto;
		touch-action: none;
		transition: color 0.2s;
	}
	/* A finger needs more than the size of the word. */
	button::after {
		content: '';
		position: absolute;
		inset: -10px -4px;
	}
	button:hover,
	button.lit {
		color: var(--data);
	}
	@media (max-width: 700px), (max-height: 480px) {
		.mark > :last-child {
			font-size: 12px;
			padding: 1px 6px 2px;
		}
		/* One word in a line. Chinese and Japanese have no spaces: their names break only at punctuation,
		   never after every character. */
		.flat > :last-child {
			width: min-content;
			padding: 1px 3px;
			font-size: 11.5px;
			line-height: 1.12;
			white-space: normal;
			word-break: keep-all;
		}
		.flat.lines > :last-child {
			width: max-content;
			font-size: 12px;
			line-height: 1.3;
			white-space: pre;
		}
	}
	/* On a large screen the picture grows, and the words in it grow with it. */
	@media (min-width: 1800px) and (min-height: 950px) {
		.mark > :last-child {
			font-size: 15px;
		}
		.flat > :last-child {
			font-size: 16px;
		}
		.note > :last-child {
			font-size: 14px;
		}
	}
</style>
