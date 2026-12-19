<script lang="ts">
	import { Pencil, Trash, Share } from 'svelte-hero-icons';
	import { IconButton } from '@msvens/mellow-ui';
	import type { Album } from '$lib/api/types';

	interface AlbumCardProps {
		album: Album;
		/** Owner-only: when provided, an edit/delete/share row is shown below the card. */
		onEdit?: () => void;
		onDelete?: () => void;
		onShare?: () => void;
	}

	let { album, onEdit, onDelete, onShare }: AlbumCardProps = $props();

	const FALLBACK = '/photo-album.jpg';

	// A private album (non-empty code) carries its code in the share link so the owner's
	// listing can hand it out; a guest reaches it only via that URL.
	let href = $derived(
		album.code ? `/album/${album.id}?code=${encodeURIComponent(album.code)}` : `/album/${album.id}`
	);

	let failed = $state(false);
	let imgSrc = $derived(failed || !album.coverPic ? FALLBACK : album.coverPic);

	function handleImageError() {
		failed = true;
	}
</script>

<div class="overflow-hidden rounded bg-white dark:bg-gray-800">
	<a
		{href}
		class="block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
	>
		<img
			src={imgSrc}
			alt={album.name}
			onerror={handleImageError}
			class="h-48 w-full object-cover transition-opacity hover:opacity-90"
		/>
		<div class="p-4">
			<h3 class="mb-1 text-lg font-medium text-gray-900 dark:text-white">{album.name}</h3>
			<p class="text-sm text-gray-600 dark:text-gray-400">{album.description}</p>
		</div>
	</a>
	{#if onEdit || onDelete || onShare}
		<div class="flex gap-2 px-4 pb-4">
			{#if onShare}
				<IconButton
					icon={Share}
					size="small"
					title="Copy share link"
					tooltipPlacement="top"
					onclick={onShare}
				/>
			{/if}
			{#if onEdit}
				<IconButton
					icon={Pencil}
					size="small"
					title="Edit album"
					tooltipPlacement="top"
					onclick={onEdit}
				/>
			{/if}
			{#if onDelete}
				<IconButton
					icon={Trash}
					size="small"
					title="Delete album"
					tooltipPlacement="top"
					onclick={onDelete}
				/>
			{/if}
		</div>
	{/if}
</div>
