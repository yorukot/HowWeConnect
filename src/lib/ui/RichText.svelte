<script lang="ts">
	import { asset } from '$app/paths';

	const { text }: { text: string } = $props();

	interface Piece {
		text: string;
		href?: string;
		external?: boolean;
	}
	const address = (target: string) => {
		if (target.startsWith('source:')) return `#source-${target.slice(7)}`;
		if (target.startsWith('asset:')) return asset(target.slice(6) as Parameters<typeof asset>[0]);
		return target;
	};
	/** Splits out [label](target) links; everything else is plain text. */
	const pieces = $derived.by(() => {
		const out: Piece[] = [];
		let last = 0;
		for (const match of text.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)) {
			out.push({ text: text.slice(last, match.index) });
			const target = match[2]!;
			out.push({ text: match[1]!, href: address(target), external: !/^(source:|#)/.test(target) });
			last = match.index + match[0].length;
		}
		out.push({ text: text.slice(last) });
		return out;
	});
</script>

{#each pieces as piece, i (i)}{#if piece.href}<a
			href={piece.href}
			target={piece.external ? '_blank' : undefined}
			rel={piece.external ? 'noreferrer' : undefined}
		>
			{piece.text}
		</a>{:else}{piece.text}{/if}{/each}
