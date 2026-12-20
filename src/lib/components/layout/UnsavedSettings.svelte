<!--
	Reminds the owner, on every page, that they are trying out settings only they can see. Sticky
	rather than fixed, so it doesn't cover the end of the page.
-->
<script lang="ts">
	import { Button, toast } from '@msvens/mellow-ui';
	import { getAppState } from '$lib/stores/app.svelte';

	const app = getAppState();

	let saving = $state(false);

	async function save() {
		saving = true;
		try {
			await app.saveDraft();
			toast.success('Configuration saved successfully');
		} catch (error) {
			console.error('Error saving config:', error);
			toast.error('Failed to save configuration');
		} finally {
			saving = false;
		}
	}
</script>

{#if app.hasDraft}
	<section
		aria-label="Unsaved settings"
		class="sticky bottom-0 z-30 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-line bg-surface px-4 py-2 text-sm text-fg"
	>
		<p>You're trying out changes. Only you can see them.</p>
		<div class="flex gap-2">
			<Button compact variant="outlined" disabled={saving} onclick={() => app.discardDraft()}>
				DISCARD
			</Button>
			<Button compact color="primary" disabled={saving} onclick={save}>
				{saving ? 'SAVING...' : 'SAVE'}
			</Button>
		</div>
	</section>
{/if}
