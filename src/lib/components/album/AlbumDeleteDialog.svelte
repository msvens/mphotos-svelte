<script lang="ts">
	import { Button, Dialog } from '@msvens/mellow-ui';
	import type { Album } from '$lib/api/types';

	interface AlbumDeleteDialogProps {
		open: boolean;
		album?: Album;
		onClose: (album?: Album) => void;
	}

	let { open, album, onClose }: AlbumDeleteDialogProps = $props();
</script>

<Dialog {open} onclose={() => onClose(undefined)} title="Delete Album">
	<p class="text-fg-muted">Deleting an album will not remove the associated images</p>

	{#snippet actions()}
		<Button variant="text" onclick={() => onClose(undefined)}>CANCEL</Button>
		<Button variant="text" onclick={() => onClose(album)}>DELETE</Button>
	{/snippet}
</Dialog>
