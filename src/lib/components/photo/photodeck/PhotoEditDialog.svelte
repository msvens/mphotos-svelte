<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { Button, Select, TextField, type SelectOption } from '@msvens/mellow-ui';
	import { photosService, albumsService } from '$lib/api/services';
	import { getToastState } from '$lib/stores/toast.svelte';
	import type { PhotoMetadata, Album } from '$lib/api/types';
	import Dialog from '$lib/components/ui/Dialog.svelte';

	interface PhotoEditDialogProps {
		open: boolean;
		photo: PhotoMetadata;
		/** `albumsChanged` lets the caller refresh photostream membership, which lives in a store. */
		onClose: (updated?: PhotoMetadata, albumsChanged?: boolean) => void;
	}

	let { open, photo, onClose }: PhotoEditDialogProps = $props();

	const toast = getToastState();

	let albums = $state<Album[]>([]);
	let title = $state('');
	let keywords = $state('');
	let description = $state('');
	let selectedAlbumIds = $state<string[]>([]);
	let photoChanged = $state(false);
	let albumChanged = $state(false);
	let saving = $state(false);
	/** Footer is asking "Discard unsaved changes?" after a close attempt on a dirty form. */
	let confirmingDiscard = $state(false);
	let dirty = $derived(photoChanged || albumChanged);

	let albumOptions = $derived<SelectOption<string>[]>(
		albums.map((a) => ({ value: a.id, label: a.name }))
	);

	onMount(async () => {
		try {
			albums = await albumsService.getAlbums();
		} catch (e) {
			console.error('Error fetching albums:', e);
		}
	});

	// Seed the form when the dialog opens — not on every `photo` change, so navigating the
	// deck behind a closed dialog doesn't reset in-progress edits.
	$effect(() => {
		if (!open) return;
		untrack(() => {
			title = photo.title;
			// Space after each comma for readability; the service trims on save.
			keywords = photo.keywords.replace(/,(?!\s)/g, ', ');
			description = photo.description;
			photoChanged = false;
			albumChanged = false;
			confirmingDiscard = false;
			void loadAlbums();
		});
	});

	async function loadAlbums() {
		try {
			const current = await photosService.getPhotoAlbums(photo.id);
			selectedAlbumIds = current.map((a) => a.id);
		} catch (e) {
			console.error('Error fetching photo albums:', e);
			selectedAlbumIds = [];
		}
	}

	function onAlbumChange(ids: string[]) {
		selectedAlbumIds = ids;
		albumChanged = true;
	}

	// Backdrop, Escape and CANCEL all land here. A dirty form asks first: closing used to drop
	// edits silently, e.g. a backdrop click meant only to dismiss the open album list.
	function requestClose() {
		if (saving) return;
		if (dirty) confirmingDiscard = true;
		else onClose();
	}

	async function handleSave() {
		if (!albumChanged && !photoChanged) {
			onClose();
			return;
		}
		saving = true;
		try {
			let updated = photo;
			if (albumChanged) {
				try {
					await photosService.setPhotoAlbums(photo.id, selectedAlbumIds);
				} catch (e) {
					// Clearing all albums still succeeds server-side, but the empty `IN (?)`
					// makes the call reject. Swallow only that; re-throw anything else.
					const msg = e instanceof Error ? e.message : String(e);
					if (!msg.includes('empty slice')) throw e;
				}
			}
			if (photoChanged) {
				updated = await photosService.updatePhoto(photo.id, title, description, keywords);
			}
			toast.success('Photo updated successfully');
			onClose(updated, albumChanged);
		} catch (e) {
			console.error('Error updating photo:', e);
			const msg = e instanceof Error ? e.message : JSON.stringify(e);
			toast.error(`Failed to update photo: ${msg}`);
		} finally {
			saving = false;
		}
	}
</script>

<Dialog {open} onClose={requestClose} maxWidth="lg" title="Edit Photo">
	<div class="space-y-4">
		<TextField label="Title" bind:value={title} oninput={() => (photoChanged = true)} />

		<TextField
			label="Keywords"
			bind:value={keywords}
			placeholder="Comma separated"
			oninput={() => (photoChanged = true)}
		/>

		<TextField
			label="Description"
			rows={2}
			bind:value={description}
			oninput={() => (photoChanged = true)}
		/>

		<Select
			multiple
			label="Albums"
			options={albumOptions}
			value={selectedAlbumIds}
			onchange={onAlbumChange}
			placeholder="Select albums..."
		/>
	</div>

	{#snippet actions()}
		{#if confirmingDiscard}
			<span class="mr-auto self-center text-sm text-gray-900 dark:text-white">
				Discard unsaved changes?
			</span>
			<Button variant="text" onclick={() => (confirmingDiscard = false)}>KEEP EDITING</Button>
			<Button variant="contained" color="error" onclick={() => onClose()}>DISCARD</Button>
		{:else}
			<Button variant="text" onclick={requestClose}>CANCEL</Button>
			<!-- The primary action, filled so it stands out from CANCEL. -->
			<Button variant="contained" color="primary" onclick={handleSave} disabled={saving}>
				{saving ? 'SAVING...' : 'SAVE'}
			</Button>
		{/if}
	{/snippet}
</Dialog>
