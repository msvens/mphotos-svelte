<script lang="ts">
	import { Button, Checkbox, Dialog, Select, TextField } from '@msvens/mellow-ui';
	import { PhotoOrder, type Album } from '$lib/api/types';
	import { randomCode } from '$lib/utils';
	import { SORT_OPTIONS } from './albumSort';

	interface AlbumAddDialogProps {
		open: boolean;
		onClose: (album?: Partial<Album>) => void;
	}

	let { open, onClose }: AlbumAddDialogProps = $props();

	let name = $state('');
	let description = $state('');
	let hidden = $state(false);
	let code = $state('');
	let orderBy = $state<PhotoOrder>(PhotoOrder.None);

	function onHiddenToggle(e: Event & { currentTarget: HTMLInputElement }) {
		// Prefill a code the first time it's hidden; don't refill reactively, so it stays editable.
		if (e.currentTarget.checked && !code) code = randomCode();
	}

	function reset() {
		name = '';
		description = '';
		hidden = false;
		code = '';
		orderBy = PhotoOrder.None;
	}

	function handleOk() {
		// An empty code means "public"; only send a code when the album is hidden.
		onClose({ name, description, code: hidden ? code : '', orderBy, coverPic: '' });
		reset();
	}

	function handleClose() {
		onClose(undefined);
		reset();
	}
</script>

<Dialog {open} onclose={handleClose} title="Add Album">
	<p class="mb-4 text-fg-muted">Create album. You can later add photos to it</p>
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
		<Button variant="text" onclick={handleClose}>CANCEL</Button>
		<Button variant="text" onclick={handleOk}>ADD</Button>
	{/snippet}
</Dialog>
