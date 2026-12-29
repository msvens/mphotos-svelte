<script lang="ts">
	import { Button, Notice, TextField, toast } from '@msvens/mellow-ui';
	import { getAppState } from '$lib/stores/app.svelte';
	import { userService } from '$lib/api/services';
	import Divider from '$lib/components/ui/Divider.svelte';
	import ProfileIcon from '$lib/components/ui/ProfileIcon.svelte';

	const app = getAppState();

	// Seeded once, like `useState(initial)`. The page's loading gate guarantees
	// `app.user` is populated before this component mounts.
	let name = $state(app.user.name);
	let bio = $state(app.user.bio);
	let pic = $state(app.user.pic);

	// Track *which* URL failed to load rather than a bare "is broken" flag: that makes
	// the error a derivation of the current picture, so it clears by itself when the
	// picture changes — no reset bookkeeping.
	let brokenPic = $state<string | null>(null);
	let picError = $derived(brokenPic !== null && brokenPic === app.user.pic);

	async function handleSubmit() {
		try {
			await userService.updateUser(name, bio, pic);
			await app.refreshAuth(); // Refresh user data in context
			toast.success('Profile updated successfully');
		} catch (error) {
			console.error('Error updating profile:', error);
			toast.error('Failed to update profile');
		}
	}
</script>

<div class="space-y-8">
	<div class="text-center">
		<h1 class="mb-4 text-2xl font-light">Profile</h1>
		<p class="text-fg-muted">Edit your profile information</p>
	</div>

	<Divider />

	<div class="space-y-6">
		<TextField label="Name" bind:value={name} placeholder="Your name" />

		<div>
			<TextField label="Profile Picture" bind:value={pic} placeholder="Profile picture URL" />

			{#if picError}
				<Notice tone="error" class="mt-2">
					Your profile picture is broken or the photo has been deleted
				</Notice>
			{/if}

			<!-- Preview shows the *saved* picture, not the URL being typed. -->
			<div class="mt-3 flex items-center gap-4">
				<span class="text-sm text-fg-muted">Current picture:</span>
				{#if app.user.pic && !picError}
					<img
						src={app.user.pic}
						alt="Profile preview"
						onerror={() => (brokenPic = app.user.pic)}
						class="h-16 w-16 rounded-full object-cover"
					/>
				{:else}
					<ProfileIcon class="h-16 w-16 text-fg-muted" />
				{/if}
			</div>
		</div>

		<TextField label="Bio" rows={4} bind:value={bio} placeholder="Tell us about yourself" />

		<Button onclick={handleSubmit} class="h-12 px-8">UPDATE PROFILE</Button>
	</div>
</div>
