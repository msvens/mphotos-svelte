<script module lang="ts">
	import type { GuestReaction } from '$lib/api/types';

	/** Exported for testing — the wording is fiddly and worth pinning down directly. */
	export function getLikesText(likesPhoto: boolean, guests: GuestReaction[]): string {
		if (guests.length === 0) {
			return 'Be the first to like this picture';
		}

		if (likesPhoto) {
			switch (guests.length) {
				case 1:
					return 'Liked by you';
				case 2:
					return `liked by you and ${guests.length - 1} other`;
				default:
					return `liked by you and ${guests.length - 1} others`;
			}
		} else {
			switch (guests.length) {
				case 1:
					return `Liked by ${guests[0].name}`;
				case 2:
					return `liked by ${guests[0].name} and ${guests.length - 1} other`;
				default:
					return `liked by ${guests[0].name} and ${guests.length - 1} others`;
			}
		}
	}
</script>

<script lang="ts">
	import { Icon, Heart } from 'svelte-hero-icons';
	import { IconButton } from '@msvens/mellow-ui';
	import { guestsService } from '$lib/api/services';
	import { ApiError } from '$lib/api/client';
	import { getAppState } from '$lib/stores/app.svelte';
	import GuestSignInDialog from '$lib/components/guest/GuestSignInDialog.svelte';

	interface PhotoLikesProps {
		photoId: string;
	}

	let { photoId }: PhotoLikesProps = $props();

	const app = getAppState();

	let likesPhoto = $state(false);
	let guests = $state<GuestReaction[]>([]);
	let showSignIn = $state(false);
	let isLoading = $state(false);

	let likesText = $derived(getLikesText(likesPhoto, guests));

	/** Whether *this* visitor has liked the photo. */
	$effect(() => {
		if (!photoId) return;
		if (!app.isGuest) {
			likesPhoto = false;
			return;
		}
		let cancelled = false;
		guestsService
			.getGuestLike(photoId)
			.then((hasLiked) => {
				if (!cancelled) likesPhoto = hasLiked;
			})
			.catch((e) => {
				console.error('Error loading guest like:', e);
				if (!cancelled) likesPhoto = false;
			});
		return () => (cancelled = true);
	});

	// Everyone who liked it. Keyed on the photo alone — the React version also listed
	// `likesPhoto` as a dependency to refresh after a like, which made it run twice on
	// mount. `refreshLikes()` after a successful toggle does that job explicitly.
	$effect(() => {
		if (!photoId) return;
		let cancelled = false;
		guestsService
			.getPhotoLikes(photoId)
			.then((likes) => {
				if (!cancelled) guests = likes;
			})
			.catch((e) => {
				console.error('Error loading photo likes:', e);
				if (!cancelled) guests = [];
			});
		return () => (cancelled = true);
	});

	async function refreshLikes() {
		try {
			guests = await guestsService.getPhotoLikes(photoId);
		} catch (e) {
			console.error('Error loading photo likes:', e);
		}
	}

	async function handleLikeClick() {
		if (isLoading) return;
		// Liking requires a signed-in guest; anyone else gets the sign-in dialog.
		if (!app.isGuest) {
			showSignIn = true;
			return;
		}

		isLoading = true;
		try {
			if (likesPhoto) {
				await guestsService.unlikePhoto(photoId);
				likesPhoto = false;
			} else {
				await guestsService.likePhoto(photoId);
				likesPhoto = true;
			}
			await refreshLikes();
		} catch (e) {
			if (e instanceof ApiError && e.status === 401) {
				// The 30-day guest session lapsed — reflect that and prompt a fresh code login.
				await app.refreshGuest();
				showSignIn = true;
			} else {
				console.error('Error toggling like:', e);
			}
		} finally {
			isLoading = false;
		}
	}

	async function closeSignIn(signedIn?: boolean) {
		showSignIn = false;
		if (signedIn) {
			await app.refreshGuest();
			await refreshLikes();
		}
	}
</script>

<div class="flex items-center gap-1">
	<!-- The red of a liked heart is the heart's own, the same in every theme. -->
	<IconButton
		title={likesPhoto ? 'Unlike photo' : 'Like photo'}
		tooltipPlacement="top"
		onclick={handleLikeClick}
		disabled={isLoading}
		class="-ml-2 {likesPhoto ? 'text-[#b5043c]' : 'text-fg'}"
	>
		<Icon src={Heart} solid={likesPhoto} class="h-6 w-6" aria-hidden="true" />
	</IconButton>
	<span class="text-sm text-fg">{likesText}</span>
</div>

{#if showSignIn}
	<GuestSignInDialog onClose={closeSignIn} />
{/if}
