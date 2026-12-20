<script lang="ts">
	import { onMount } from 'svelte';
	import {
		RadioGroup,
		Select,
		TextField,
		Toggle,
		type RadioOption,
		type SelectOption
	} from '@msvens/mellow-ui';
	import { albumsService } from '$lib/api/services';
	import { getAppState } from '$lib/stores/app.svelte';
	import { getPhotoState } from '$lib/stores/photos.svelte';
	import { Colors } from '$lib/colors';
	import type { Album, UXConfig } from '$lib/api/types';

	const app = getAppState();
	const photoState = getPhotoState();

	const MIN_COLS = 1;
	const MAX_COLS = 12;

	const gridSpacings: SelectOption<number>[] = [
		{ value: 0, label: 'None' },
		{ value: 5, label: 'Thin' },
		{ value: 10, label: 'Normal' },
		{ value: 15, label: 'Thick' }
	];

	const backgrounds: RadioOption<UXConfig['photoBackgroundColor']>[] = [
		{ value: Colors.White, label: 'White' },
		{ value: Colors.Light, label: 'Light' },
		{ value: Colors.Grey, label: 'Grey' },
		{ value: Colors.Dark, label: 'Dark' },
		{ value: Colors.Black, label: 'Black' }
	];

	const borderOptions: RadioOption<UXConfig['photoBorders']>[] = [
		{ value: 'none', label: 'None' },
		{ value: 'left-right', label: 'Left-Right' },
		{ value: 'all', label: 'All' }
	];

	const galleryOptions: RadioOption<UXConfig['photoGallery']>[] = [
		{ value: 'grid', label: 'Grid' },
		{ value: 'carousel', label: 'Carousel' },
		{ value: 'carousel-mobile', label: 'Carousel on mobile only' }
	];

	const carouselOptions: RadioOption<UXConfig['carouselStyle']>[] = [
		{ value: 'flip', label: 'Flipping cards' },
		{ value: 'full', label: 'Full cards' }
	];

	// A local copy, as the field may be empty or out of range while typing. It follows the config
	// again as soon as that changes.
	let cols: number | undefined = $derived(app.uxConfig.photoGridCols);

	function setCols(input: number | undefined) {
		cols = input;
		if (input === undefined || !Number.isFinite(input)) return;
		app.tryOut({ photoGridCols: Math.min(MAX_COLS, Math.max(MIN_COLS, Math.round(input))) });
	}

	/** Only visitors get the carousel, so show the owner the landing page as one. */
	function tryGallery(changes: Pick<Partial<UXConfig>, 'photoGallery' | 'carouselStyle'>) {
		app.tryOut(changes);
		photoState.viewAsVisitor = true;
	}

	let albums = $state<Album[]>([]);

	let albumOptions = $derived(albums.map((a) => ({ value: a.id, label: a.name })));

	onMount(async () => {
		try {
			albums = await albumsService.getAlbums();
		} catch (e) {
			console.error('Error fetching albums:', e);
		}
	});
</script>

<div class="max-w-2xl space-y-6">
	<p class="text-sm text-gray-600 dark:text-gray-400">
		Changes show right away, but only to you, until you save them. The photostream album changes
		when you save.
	</p>

	<TextField
		id="cols"
		label="Grid Columns"
		bind:value={() => cols, setCols}
		onblur={() => (cols = app.uxConfig.photoGridCols)}
		type="number"
		min={MIN_COLS}
		max={MAX_COLS}
		step="1"
	/>

	<Select
		id="gridSpacing"
		label="Grid Spacing"
		bind:value={
			() => app.uxConfig.photoGridSpacing, (photoGridSpacing) => app.tryOut({ photoGridSpacing })
		}
		options={gridSpacings}
	/>

	<Select
		id="photoStreamAlbum"
		label="Photostream Album"
		bind:value={
			() => app.chosenPhotostream, (photoStreamAlbumId) => app.tryOut({ photoStreamAlbumId })
		}
		options={albumOptions}
		placeholder="Select an album..."
	/>

	<div class="grid grid-cols-3 gap-4 py-4">
		<Toggle
			bind:checked={() => app.uxConfig.showBio, (showBio) => app.tryOut({ showBio })}
			label="Show Bio"
		/>
		<Toggle
			bind:checked={() => app.uxConfig.denseTopBar, (denseTopBar) => app.tryOut({ denseTopBar })}
			label="Dense Topbar"
		/>
		<Toggle
			bind:checked={
				() => app.uxConfig.denseBottomBar, (denseBottomBar) => app.tryOut({ denseBottomBar })
			}
			label="Dense Bottombar"
		/>
	</div>

	<div class="grid grid-cols-3 gap-8 py-4">
		<RadioGroup
			label="Photo Background"
			bind:value={
				() => app.uxConfig.photoBackgroundColor,
				(photoBackgroundColor) => app.tryOut({ photoBackgroundColor })
			}
			options={backgrounds}
		/>
		<RadioGroup
			label="Photo Borders"
			bind:value={() => app.uxConfig.photoBorders, (photoBorders) => app.tryOut({ photoBorders })}
			options={borderOptions}
		/>
	</div>

	<div>
		<div class="flex flex-wrap gap-x-12 gap-y-6">
			<RadioGroup
				label="Landing Page Gallery"
				bind:value={() => app.uxConfig.photoGallery, (photoGallery) => tryGallery({ photoGallery })}
				options={galleryOptions}
			/>
			<RadioGroup
				label="Carousel Style"
				bind:value={
					() => app.uxConfig.carouselStyle, (carouselStyle) => tryGallery({ carouselStyle })
				}
				options={carouselOptions}
				disabled={app.uxConfig.photoGallery === 'grid'}
			/>
		</div>
		<p class="mt-2 text-sm text-gray-600 dark:text-gray-400">
			Shown to visitors. Changing it turns on “View as visitor” on the landing page.
		</p>
	</div>
</div>
