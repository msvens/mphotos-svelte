<script lang="ts">
	import { Icon, BookOpen, ArchiveBox, Folder } from 'svelte-hero-icons';
	import { getAppState } from '$lib/stores/app.svelte';
	import { getPhotoState } from '$lib/stores/photos.svelte';
	import { getToastState } from '$lib/stores/toast.svelte';
	import PageSpacing from '$lib/components/layout/PageSpacing.svelte';
	import Section from '$lib/components/layout/Section.svelte';
	import Bio from '$lib/components/home/Bio.svelte';
	import PhotoGrid from '$lib/components/photo/PhotoGrid.svelte';
	import PhotoCarousel from '$lib/components/photo/carousel/PhotoCarousel.svelte';
	import PhotoAlbumsDialog from '$lib/components/photo/PhotoAlbumsDialog.svelte';
	import ToggleSwitch from '$lib/components/ui/ToggleSwitch.svelte';
	import Tooltip from '$lib/components/ui/Tooltip.svelte';
	import { createViewport } from '$lib/viewport.svelte';
	import type { PhotoMetadata } from '$lib/api/types';

	const app = getAppState();
	const photoState = getPhotoState();
	const toast = getToastState();
	const viewport = createViewport();

	/** Fewer photos than this leave the carousel looking empty. */
	const MIN_CAROUSEL_PHOTOS = 8;

	/** Owner only. Off shows every photo; on narrows to the photostream album. */
	let showPhotostream = $state(false);

	// Album-picker dialog for a single photo, opened from the grid overlay. The dialog stays
	// mounted once first opened (photo swaps behind it), so its album list loads only once.
	let albumsPhoto = $state<PhotoMetadata | undefined>(undefined);
	let showAlbums = $state(false);

	function openAlbums(photo: PhotoMetadata) {
		albumsPhoto = photo;
		showAlbums = true;
	}

	// The route owns the fetch — the store is state + actions only. `load` dedupes, so
	// re-running this costs nothing.
	$effect(() => {
		if (app.loading) return;
		void photoState.load(app.isUser, app.user.photoStreamAlbumId);
	});

	let hasStream = $derived(app.isUser && app.user.photoStreamAlbumId !== '');
	let asVisitor = $derived(hasStream && photoState.viewAsVisitor);
	/** The owner with their controls, as opposed to a visitor or the owner viewing as one. */
	let managing = $derived(app.isUser && !asVisitor);

	// Everything is already in memory, so flipping a switch never refetches.
	let photos = $derived.by(() => {
		// Filtered rather than `streamPhotos`: that comes in the album's own order, while the
		// server gives visitors the stream in the main list's order.
		if (asVisitor) return photoState.photos.filter((p) => photoState.streamIds.has(p.id));
		return showPhotostream ? photoState.streamPhotos : photoState.photos;
	});

	// Not while managing: the owner's album and photostream buttons need the grid.
	let showCarousel = $derived(
		!managing &&
			photos.length >= MIN_CAROUSEL_PHOTOS &&
			(app.uxConfig.photoGallery === 'carousel' ||
				(app.uxConfig.photoGallery === 'carousel-mobile' && viewport.isPhone))
	);

	// Only an owner looking at everything, and only photos outside the stream.
	const dimPhoto = (photo: PhotoMetadata) =>
		managing && !showPhotostream && !photoState.streamIds.has(photo.id);

	// The photostream is itself an album, so the picker is a second way to change membership.
	// It writes straight through `setPhotoAlbums`, bypassing `setInStream` and leaving
	// `streamIds` stale — refetch so dimming reflects the change without a reload.
	function closeAlbums(changed?: boolean) {
		showAlbums = false;
		if (changed) void photoState.load(app.isUser, app.user.photoStreamAlbumId, true);
	}

	async function toggleStream(photo: PhotoMetadata) {
		const albumId = app.user.photoStreamAlbumId;
		if (!albumId) return;
		try {
			await photoState.setInStream(albumId, photo, !photoState.streamIds.has(photo.id));
		} catch (e) {
			console.error('Error toggling photostream:', e);
			toast.error('Failed to update photostream');
		}
	}
</script>

<!-- Declared out here rather than inline: an `{#if app.isUser}` inside the snippet would
     still render the overlay's dark bar for guests. -->
{#snippet streamOverlay(photo: PhotoMetadata)}
	{@const inStream = photoState.streamIds.has(photo.id)}
	<!-- Smaller below `sm`: on a phone the tiles are ~120px and full-size icons hid the photo. -->
	<div class="flex items-center gap-3 sm:gap-2">
		<Tooltip title="Select albums" placement="top">
			<button onclick={() => openAlbums(photo)} aria-label="Select albums" class="cursor-pointer">
				<Icon src={Folder} class="h-4 w-4 text-white sm:h-6 sm:w-6" />
			</button>
		</Tooltip>
		<Tooltip title={inStream ? 'Remove from photostream' : 'Add to photostream'} placement="top">
			<button
				onclick={() => toggleStream(photo)}
				aria-label={inStream ? 'Remove from photostream' : 'Add to photostream'}
				class="cursor-pointer"
			>
				<Icon src={inStream ? BookOpen : ArchiveBox} class="h-4 w-4 text-white sm:h-6 sm:w-6" />
			</button>
		</Tooltip>
	</div>
{/snippet}

<PageSpacing />

{#if app.loading}
	<div class="flex min-h-screen items-center justify-center">Loading...</div>
{:else}
	<div class="mx-auto max-w-[1024px]">
		{#if app.uxConfig.showBio}
			<Section showDivider>
				<Bio showAccount={managing} />
			</Section>
		{/if}

		{#if hasStream}
			<Section>
				<div class="flex flex-wrap justify-center gap-x-8 gap-y-3">
					{#if managing}
						<ToggleSwitch bind:checked={showPhotostream} label="Show Photostream" />
					{/if}
					<ToggleSwitch bind:checked={photoState.viewAsVisitor} label="View as visitor" />
				</div>
			</Section>
		{/if}

		<Section>
			{#if showCarousel}
				<!-- Undoes <main>'s padding on phones, so the ring runs to the edges of the screen. -->
				<div class="max-sm:-mx-4">
					<PhotoCarousel {photos} linkTo="/photo" cardStyle={app.uxConfig.carouselStyle} />
				</div>
			{:else}
				<PhotoGrid
					{photos}
					columns={app.uxConfig.photoGridCols}
					spacing={app.uxConfig.photoGridSpacing}
					linkTo="/photo"
					{dimPhoto}
					overlay={managing ? streamOverlay : undefined}
				/>
			{/if}
		</Section>
	</div>
{/if}

{#if albumsPhoto}
	<PhotoAlbumsDialog open={showAlbums} photo={albumsPhoto} onClose={closeAlbums} />
{/if}
