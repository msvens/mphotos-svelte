<script lang="ts">
	import { onMount } from 'svelte';
	import { Button, ConfirmDialog, toast } from '@msvens/mellow-ui';
	import { photosService } from '$lib/api/services';

	let photoCount = $state(0);
	let openDeleteDialog = $state(false);

	onMount(async () => {
		try {
			// `length` is a field on PhotoList, not an array length.
			photoCount = (await photosService.getPhotos()).length;
		} catch (e) {
			console.error('Error fetching photo count:', e);
		}
	});

	// ConfirmDialog stays open while this runs, and also after a failure, as it is rethrown.
	async function handleDeleteAll() {
		try {
			const result = await photosService.deletePhotos(true);
			toast.success(`Successfully deleted ${result.length} photos`);
			photoCount = 0;
		} catch (error) {
			toast.error('Failed to delete photos');
			throw error;
		}
	}
</script>

<div class="space-y-6">
	<div class="space-y-4">
		<h3 class="text-lg font-medium text-fg">Delete All Photos</h3>
		<p class="text-sm text-fg">
			<strong>Warning!</strong> This action removes all photos from the service and deletes all physical
			copies from the server. This operation cannot be undone.
		</p>
		<p class="text-sm text-fg-muted">
			Total photos in service: <strong>{photoCount}</strong>
		</p>
		<Button
			onclick={() => (openDeleteDialog = true)}
			variant="outlined"
			color="error"
			disabled={photoCount === 0}
		>
			DELETE ALL PHOTOS
		</Button>
	</div>

	<ConfirmDialog
		bind:open={openDeleteDialog}
		title="Delete All Photos?"
		confirmLabel="DELETE ALL"
		busyLabel="DELETING..."
		cancelLabel="CANCEL"
		color="error"
		onconfirm={handleDeleteAll}
	>
		<p class="text-sm text-fg">
			Are you sure you want to delete all <strong>{photoCount}</strong> photos? This will remove all image
			data from the server and cannot be undone.
		</p>
	</ConfirmDialog>
</div>
