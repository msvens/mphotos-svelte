<script lang="ts">
	import { innerHeight, innerWidth } from 'svelte/reactivity/window';
	import { photosService } from '$lib/api/services';
	import { BookOpen, ArchiveBox, Folder } from 'svelte-hero-icons';
	import { IconButton, PhotoCarousel, PhotoGrid, toast, Toggle } from '@msvens/mellow-ui';
	import { getAppState } from '$lib/stores/app.svelte';
	import { getPhotoState } from '$lib/stores/photos.svelte';
	import PageSpacing from '$lib/components/layout/PageSpacing.svelte';
	import Section from '$lib/components/layout/Section.svelte';
	import Bio from '$lib/components/home/Bio.svelte';
	import { toPhotoItems, type PhotoItem } from '$lib/components/photo/photoItems';
	import { CARD_RATIO, carouselCards } from '$lib/components/photo/carouselCards';
	import PhotoAlbumsDialog from '$lib/components/photo/PhotoAlbumsDialog.svelte';
	import { createViewport } from '$lib/viewport.svelte';
	import type { PhotoMetadata } from '$lib/api/types';

	const app = getAppState();
	const photoState = getPhotoState();
	const viewport = createViewport();

	/** Fewer photos than this leave the carousel looking empty. */
	const MIN_CAROUSEL_PHOTOS = 8;

	// Fixed on purpose: white on the photo, in every theme.
	const OVERLAY_BUTTON = 'text-white hover:bg-white/20 max-sm:size-6';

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

	let items = $derived(toPhotoItems(photos, '/photo'));
	let carouselItems = $derived(
		items.map((item) => ({ ...item, src: photosService.getPortraitSmallUrl(item.id) }))
	);
	let cards = $derived(
		carouselCards(app.uxConfig.carouselStyle, {
			width: innerWidth.current ?? 0,
			height: innerHeight.current ?? 0,
			phone: viewport.isPhone
		})
	);

	// Not while managing: the owner's album and photostream buttons need the grid.
	let showCarousel = $derived(
		!managing &&
			photos.length >= MIN_CAROUSEL_PHOTOS &&
			(app.uxConfig.photoGallery === 'carousel' ||
				(app.uxConfig.photoGallery === 'carousel-mobile' && viewport.isPhone))
	);

	// Only an owner looking at everything, and only photos outside the stream.
	const isDimmed = ({ id }: PhotoItem) =>
		managing && !showPhotostream && !photoState.streamIds.has(id);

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
{#snippet streamOverlay({ photo }: PhotoItem)}
	{@const inStream = photoState.streamIds.has(photo.id)}
	<!-- Smaller below `sm`: on a phone the tiles are ~120px and full-size buttons hid the photo. -->
	<div class="flex items-center gap-2 sm:gap-1">
		<IconButton
			icon={Folder}
			size="small"
			title="Select albums"
			tooltipPlacement="top"
			onclick={() => openAlbums(photo)}
			class={OVERLAY_BUTTON}
		/>
		<IconButton
			icon={inStream ? BookOpen : ArchiveBox}
			size="small"
			title={inStream ? 'Remove from photostream' : 'Add to photostream'}
			tooltipPlacement="top"
			onclick={() => toggleStream(photo)}
			class={OVERLAY_BUTTON}
		/>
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
						<Toggle bind:checked={showPhotostream} label="Show Photostream" />
					{/if}
					<Toggle bind:checked={photoState.viewAsVisitor} label="View as visitor" />
				</div>
			</Section>
		{/if}

		<Section>
			{#if showCarousel}
				<!-- Undoes <main>'s padding on phones: `carouselCards` leaves the margin. -->
				<div class="max-sm:-mx-4">
					<PhotoCarousel
						photos={carouselItems}
						variant={app.uxConfig.carouselStyle}
						aspectRatio={CARD_RATIO}
						cardSize={cards.height}
						phoneCardSize={cards.height}
						maxCards={cards.maxCards}
						empty="No photos available"
						labels={{
							name: 'Photo carousel',
							start: 'Start rotation',
							pause: 'Pause rotation'
						}}
						bind:current={photoState.carouselPhotoId}
					/>
				</div>
			{:else}
				<PhotoGrid
					photos={items}
					empty="No photos available"
					columns={app.uxConfig.photoGridCols}
					gap={app.uxConfig.photoGridSpacing}
					{isDimmed}
					overlay={managing ? streamOverlay : undefined}
				/>
			{/if}
		</Section>
	</div>
{/if}

{#if albumsPhoto}
	<PhotoAlbumsDialog open={showAlbums} photo={albumsPhoto} onClose={closeAlbums} />
{/if}
