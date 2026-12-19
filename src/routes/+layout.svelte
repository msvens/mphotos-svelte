<script lang="ts">
	import { onMount } from 'svelte';
	import './layout.css';
	import { preventFieldZoom, Toaster } from '@msvens/mellow-ui';
	import favicon from '$lib/assets/favicon.svg';
	import { setAppState } from '$lib/stores/app.svelte';
	import { setPhotoState } from '$lib/stores/photos.svelte';
	import { theme } from '$lib/stores/theme';
	import Navbar from '$lib/components/layout/Navbar.svelte';
	import Footer from '$lib/components/layout/Footer.svelte';

	let { children } = $props();

	const app = setAppState();
	setPhotoState();

	onMount(() => {
		app.init();
		preventFieldZoom();
		return theme.init();
	});
</script>

<svelte:head><link rel="icon" href={favicon} /></svelte:head>

<!--
	--nav-height mirrors Navbar's box model (py-* + h-* row + 1px border): 65px normal,
	49px dense. The sticky nav clears content itself; this var is only for the two overlays
	that still need the number — the mobile drawer and the deck's min-height.
-->
<div
	class="flex min-h-screen flex-col"
	style="--nav-height: {app.uxConfig.denseTopBar ? '49px' : '65px'}"
>
	<Navbar />
	<div class="flex-grow">
		<main class="mx-auto w-full px-4">
			{@render children()}
		</main>
	</div>
	<Footer />
</div>

<Toaster />
