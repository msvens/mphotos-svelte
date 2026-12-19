<script module lang="ts">
	export type CropGlyph = 'portrait' | 'landscape' | 'square' | 'free' | 'rotate90' | 'rotate5';
</script>

<script lang="ts">
	import { IconButton, type TooltipPlacement } from '@msvens/mellow-ui';

	interface CropIconButtonProps {
		glyph: CropGlyph;
		onclick: () => void;
		title: string;
		tooltipPlacement?: TooltipPlacement;
		background?: string;
		class?: string;
	}

	let { glyph, ...rest }: CropIconButtonProps = $props();
</script>

<IconButton {...rest}>
	<!-- Custom glyphs — heroicons has no crop/rotate icons. Verbatim from the React CropIcons. -->
	<svg
		class="h-6 w-6"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="1.2"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
	>
		{#if glyph === 'portrait'}
			<rect x="7" y="2" width="10" height="20" />
		{:else if glyph === 'landscape'}
			<rect x="2" y="7" width="20" height="10" />
		{:else if glyph === 'square'}
			<rect x="4" y="4" width="16" height="16" />
		{:else if glyph === 'free'}
			<path d="M2 8V2h6M22 8V2h-6M2 16v6h6M22 16v6h-6" />
		{:else if glyph === 'rotate90'}
			<path d="M 20 12 A 8 8 0 1 1 12 4" />
		{:else if glyph === 'rotate5'}
			<path d="M 14.7 4.5 A 8 8 0 1 1 12 4" />
		{/if}
	</svg>
</IconButton>
