<script lang="ts">
	import { Button, Checkbox, Dialog, Select, TextField } from '@msvens/mellow-ui';
	import { PhotoOrder, type Album } from '$lib/api/types';
	import { randomCode } from '$lib/utils';
	import { SORT_OPTIONS } from './albumSort';

	interface AlbumEditDialogProps {
		open: boolean;
		album?: Album;
		onClose: (album?: Album) => void;
	}

	let { open, album, onClose }: AlbumEditDialogProps = $props();

	// Assignable $derived: seeds from the album prop and re-seeds when it changes (switching
	// which album is edited); each control reassigns its value as the user types. An album with
	// a non-empty code is "hidden".
	let name = $derived(album?.name ?? '');
	let description = $derived(album?.description ?? '');
	let hidden = $derived(!!album?.code);
	let code = $derived(album?.code ?? '');
	let orderBy = $derived<PhotoOrder>(album?.orderBy ?? PhotoOrder.None);

	function onHiddenToggle(e: Event & { currentTarget: HTMLInputElement }) {
		if (e.currentTarget.checked && !code) code = randomCode();
	}

	function handleOk() {
		if (album) {
			// Unchecking "hidden" clears the code, republishing the album.
			onClose({ ...album, name, description, code: hidden ? code : '', orderBy });
		} else {
			onClose(undefined);
		}
	}
</script>

<Dialog {open} onclose={() => onClose(undefined)} title="Edit Album">
	<p class="mb-4 text-fg-muted">Change album name or description</p>
	<div class="space-y-3">
		<TextField label="Name" bind:value={name} />
		<TextField label="Description" rows={2} bind:value={description} />
		<Checkbox bind:checked={hidden} label="Hidden — share by link only" onchange={onHiddenToggle} />
		{#if hidden}
			<TextField label="Share code" bind:value={code} />
		{/if}
		<Select label="Sorting" bind:value={orderBy} options={SORT_OPTIONS} />
	</div>

	{#snippet actions()}
		<Button variant="text" onclick={() => onClose(undefined)}>CANCEL</Button>
		<Button variant="text" onclick={handleOk}>OK</Button>
	{/snippet}
</Dialog>
