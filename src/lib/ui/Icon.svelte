<script lang="ts" module>
	const PATHS = {
		previous: 'M11.5 4.5 6 10l5.5 5.5',
		next: 'M8.5 4.5 14 10l-5.5 5.5',
		pause: 'M7.2 5v10M12.8 5v10',
		play: 'M7 4.8v10.4l8.2-5.2z',
		replay: 'M4.6 10.4a5.6 5.6 0 1 0 1.7-4.4M6.4 2.9v3.3h3.3',
		close: 'm5 5 10 10M15 5 5 15',
		plus: 'M10 5v10M5 10h10',
		minus: 'M5 10h10',
		menu: 'M4 6h12M4 10h12M4 14h12',
		question: 'M7.5 7.8a2.5 2.5 0 1 1 3.7 2.2c-.8.4-1.2.9-1.2 1.8M10 14.3v.2',
		globe:
			'M3 10a7 7 0 1 0 14 0a7 7 0 1 0-14 0M3.4 7.6h13.2M3.4 12.4h13.2M10 3c-2.4 2.2-3.2 4.4-3.2 7s.8 4.8 3.2 7c2.4-2.2 3.2-4.4 3.2-7s-.8-4.8-3.2-7'
	} as const;
	export type IconName = keyof typeof PATHS;
</script>

<script lang="ts">
	const { name, ring = false }: { name: IconName; ring?: boolean } = $props();
</script>

<svg
	viewBox="0 0 20 20"
	width="20"
	height="20"
	aria-hidden="true"
	class:mirror={name === 'previous' || name === 'next'}
>
	{#if ring}<circle cx="10" cy="10" r="8.8" />{/if}
	<path d={PATHS[name]} />
</svg>

<style>
	svg {
		display: block;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.35;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	:global([dir='rtl']) .mirror {
		transform: scaleX(-1);
	}
</style>
