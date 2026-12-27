<script lang="ts">
	import { Button, ConfirmDialog, toast } from '@msvens/mellow-ui';
	import { albumsService } from '$lib/api/services';
	import { getAppState } from '$lib/stores/app.svelte';
	import type { Album } from '$lib/api/types';
	import AlbumCard from './AlbumCard.svelte';
	import AlbumAddDialog from './AlbumAddDialog.svelte';
	import AlbumEditDialog from './AlbumEditDialog.svelte';
	import { copyAlbumLink } from './albumShare';

	interface AlbumGridProps {
		albums: Album[];
		/** Called after a create/update/delete so the parent can refetch. */
		onChanged?: () => void;
	}

	let { albums, onChanged }: AlbumGridProps = $props();

	const app = getAppState();

	let showAdd = $state(false);
	let showEdit = $state(false);
	let selected = $state<Album | undefined>(undefined);

	async function closeAdd(data?: Partial<Album>) {
		showAdd = false;
		if (!data) return;
		try {
			await albumsService.createAlbum(data.name ?? '', data.description ?? '', data.coverPic ?? '');
			onChanged?.();
		} catch (e) {
			console.error('Error creating album:', e);
			toast.error('Failed to create album');
		}
	}

	async function closeEdit(album?: Album) {
		showEdit = false;
		if (!album) return;
		try {
			await albumsService.updateAlbum(album);
			onChanged?.();
		} catch (e) {
			console.error('Error updating album:', e);
			toast.error('Failed to update album');
		}
	}

	let pendingDelete = $state<Album>();

	// ConfirmDialog stays open while this runs, and also after a failure, as it is rethrown.
	async function confirmDelete() {
		if (!pendingDelete) return;
		try {
			await albumsService.deleteAlbum(pendingDelete.id);
			pendingDelete = undefined;
			onChanged?.();
		} catch (e) {
			toast.error('Failed to delete album');
			throw e;
		}
	}

	async function shareAlbum(album: Album) {
		try {
			await copyAlbumLink(album);
			toast.success('Link copied');
		} catch (e) {
			console.error('Error copying album link:', e);
			toast.error('Failed to copy link');
		}
	}

	function openEdit(album: Album) {
		selected = album;
		showEdit = true;
	}
</script>

<div class="grid grid-cols-2 gap-4 md:grid-cols-3">
	{#if app.isUser}
		<div class="flex flex-col overflow-hidden rounded bg-white dark:bg-gray-800">
			<img src="/photo-album.jpg" alt="Add album" class="h-48 w-full object-cover" />
			<div class="flex flex-grow flex-col justify-between p-4">
				<p class="mb-4 text-sm text-gray-600 dark:text-gray-400">
					Create a new Photo album. Afterwards you can add photos to it from the photo view.
				</p>
				<div>
					<Button variant="text" onclick={() => (showAdd = true)}>ADD ALBUM</Button>
				</div>
			</div>
		</div>
	{/if}
	{#each albums as album (album.id)}
		<AlbumCard
			{album}
			onEdit={app.isUser ? () => openEdit(album) : undefined}
			onDelete={app.isUser ? () => (pendingDelete = album) : undefined}
			onShare={app.isUser ? () => shareAlbum(album) : undefined}
		/>
	{/each}
</div>

{#if app.isUser}
	<AlbumAddDialog open={showAdd} onClose={closeAdd} />
	<AlbumEditDialog open={showEdit} album={selected} onClose={closeEdit} />
	<ConfirmDialog
		open={pendingDelete !== undefined}
		title={pendingDelete ? `Delete album "${pendingDelete.name}"?` : ''}
		confirmLabel="DELETE"
		busyLabel="DELETING..."
		cancelLabel="CANCEL"
		color="error"
		onconfirm={confirmDelete}
		oncancel={() => (pendingDelete = undefined)}
	>
		Deleting an album will not remove the associated images.
	</ConfirmDialog>
{/if}
